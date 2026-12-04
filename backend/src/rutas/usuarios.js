// ---------------------------------------------------------------------------
// usuarios.js
// Gestión de usuarios (administrador, capataces y operarios).
//
//   GET  /api/usuarios?siteId=
//   POST /api/v1/usuarios
//
// El administrador de la app crea capataces y operarios desde su panel; esas
// altas llegan por POST y quedan disponibles para el resto de los equipos.
// ---------------------------------------------------------------------------

import { db, filaAUsuario } from '../db.js';
import { ErrorHttp } from '../http.js';

const ROLES_VALIDOS = new Set(['ADMIN', 'CAPATAZ', 'SUPERVISOR', 'OPERARIO']);

export function listarUsuarios({ siteId } = {}) {
  const filas = siteId
    ? db.prepare('SELECT * FROM usuarios WHERE site_id = ? ORDER BY rol, nombre').all(siteId)
    : db.prepare('SELECT * FROM usuarios ORDER BY site_id, rol, nombre').all();
  return { estado: 200, cuerpo: filas.map(filaAUsuario) };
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

  db.prepare(`
    INSERT INTO usuarios
      (id, nombre, rol, site_id, frente_id, device_id, pin, active, created_at_millis)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(id, nombre, rol, faenaId, frenteId, deviceId, pin, Date.now());

  return { estado: 201, cuerpo: { id, nombre, rol, faenaId, frenteId, deviceId, pin } };
}
