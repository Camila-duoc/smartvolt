// ---------------------------------------------------------------------------
// usuarios.js
// Gestión de usuarios (administrador, capataces y operarios).
//
//   GET   /api/usuarios?siteId=&capatazId=
//   POST  /api/usuarios
//   PATCH /api/usuarios/{id}
//   POST  /api/v1/usuarios            (alias para Retrofit)
//   PATCH /api/v1/usuarios/{id}       (alias para Retrofit)
//
// El administrador crea capataces y operarios desde su panel; esas altas llegan
// por POST y quedan disponibles para el resto de los equipos.
//
// `id`      -> correo/usuario para iniciar sesión (lo escribe el admin).
// `codigo`  -> ID secuencial generado por el servidor (OP-0001, CAP-0001...).
// `capatazId` -> id del capataz al que se asigna un operario (cuadrilla).
// ---------------------------------------------------------------------------

import { db, filaAUsuario, siguienteCodigo } from '../db.js';
import { ErrorHttp } from '../http.js';

const ROLES_VALIDOS = new Set(['ADMIN', 'CAPATAZ', 'SUPERVISOR', 'OPERARIO']);

/** Lista usuarios, opcionalmente filtrados por faena y/o capataz. */
export function listarUsuarios({ siteId, capatazId } = {}) {
  const condiciones = [];
  const valores = [];

  if (siteId) {
    condiciones.push('site_id = ?');
    valores.push(siteId);
  }
  if (capatazId) {
    condiciones.push('capataz_id = ?');
    valores.push(capatazId);
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const filas = db
    .prepare(`SELECT * FROM usuarios ${where} ORDER BY site_id, rol, nombre, codigo`)
    .all(...valores);
  return { estado: 200, cuerpo: filas.map(filaAUsuario) };
}

/** Devuelve un usuario por su id (correo/usuario) o 404. */
export function obtenerUsuario(id) {
  const fila = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  if (!fila) throw new ErrorHttp(404, `No existe el usuario ${id}`);
  return { estado: 200, cuerpo: filaAUsuario(fila) };
}

/**
 * Valida que `capatazId` corresponda a un capataz de la misma faena.
 * Devuelve null cuando no se asigna capataz.
 */
function validarCapataz(capatazId, faenaId) {
  if (capatazId === undefined || capatazId === null || capatazId === '') return null;

  const idCapataz = String(capatazId).trim();
  const capataz = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(idCapataz);
  if (!capataz) throw new ErrorHttp(400, 'El capataz indicado no existe');
  if (capataz.rol !== 'CAPATAZ') throw new ErrorHttp(400, 'El usuario indicado no es capataz');
  if (faenaId && capataz.site_id !== faenaId) {
    throw new ErrorHttp(400, 'El capataz pertenece a otra faena');
  }
  return capataz.id;
}

export function crearUsuario(datos = {}) {
  const id = String(datos.id ?? '').trim().toLowerCase();
  const nombre = String(datos.nombre ?? '').trim();
  const rol = String(datos.rol ?? '').trim().toUpperCase();
  const faenaId = String(datos.faenaId ?? '').trim();
  const frenteId = datos.frenteId ? String(datos.frenteId).trim() : null;
  const deviceId = datos.deviceId ? String(datos.deviceId).trim() : null;
  const pin = String(datos.pin ?? '').trim();

  if (id.length < 3) throw new ErrorHttp(400, 'El correo o usuario debe tener al menos 3 caracteres');
  if (!nombre) throw new ErrorHttp(400, 'El nombre es obligatorio');
  if (!ROLES_VALIDOS.has(rol)) throw new ErrorHttp(400, 'Rol inválido');
  if (!faenaId) throw new ErrorHttp(400, 'La faena es obligatoria');
  if (!/^\d{4}$/.test(pin)) throw new ErrorHttp(400, 'La clave debe tener 4 dígitos');

  const existente = db.prepare('SELECT id FROM usuarios WHERE id = ?').get(id);
  if (existente) throw new ErrorHttp(409, 'Ya existe un usuario con ese correo o nombre');

  // El ID secuencial lo genera SIEMPRE el servidor; el cliente no lo elige.
  const codigo = siguienteCodigo(rol);
  const capatazId = validarCapataz(datos.capatazId, faenaId);

  db.prepare(`
    INSERT INTO usuarios
      (id, codigo, nombre, rol, site_id, frente_id, capataz_id, device_id, pin, active, created_at_millis)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(id, codigo, nombre, rol, faenaId, frenteId, capatazId, deviceId, pin, Date.now());

  const fila = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  return { estado: 201, cuerpo: filaAUsuario(fila) };
}

/**
 * Actualiza datos editables de un usuario. Se usa, entre otras cosas, para que
 * el administrador asigne un operario a un capataz:
 *
 *   PATCH /api/usuarios/alisson   { "capatazId": "cristopher" }
 *   PATCH /api/usuarios/alisson   { "capatazId": null }
 */
export function actualizarUsuario(id, datos = {}) {
  const actual = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  if (!actual) throw new ErrorHttp(404, `No existe el usuario ${id}`);

  const tiene = (campo) => Object.prototype.hasOwnProperty.call(datos, campo);

  const nombre = tiene('nombre') ? String(datos.nombre ?? '').trim() : actual.nombre;
  if (!nombre) throw new ErrorHttp(400, 'El nombre no puede quedar vacío');

  const pin = tiene('pin') ? String(datos.pin ?? '').trim() : actual.pin;
  if (!/^\d{4}$/.test(pin)) throw new ErrorHttp(400, 'La clave debe tener 4 dígitos');

  const frenteId = tiene('frenteId')
    ? (datos.frenteId ? String(datos.frenteId).trim() : null)
    : actual.frente_id;

  // Sólo un operario puede pertenecer a la cuadrilla de un capataz.
  let capatazId = actual.capataz_id;
  if (tiene('capatazId')) {
    capatazId = validarCapataz(datos.capatazId, actual.site_id);
    if (capatazId !== null && actual.rol !== 'OPERARIO') {
      throw new ErrorHttp(400, 'Sólo los operarios se asignan a un capataz');
    }
  }

  const active = tiene('active')
    ? (datos.active === false || datos.active === 0 || datos.active === '0' || datos.active === 'false' ? 0 : 1)
    : actual.active;

  db.prepare(`
    UPDATE usuarios
       SET nombre = ?, frente_id = ?, capataz_id = ?, pin = ?, active = ?
     WHERE id = ?
  `).run(nombre, frenteId, capatazId, pin, active, id);

  const fila = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  return { estado: 200, cuerpo: filaAUsuario(fila) };
}
