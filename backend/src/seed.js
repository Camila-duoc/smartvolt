// ---------------------------------------------------------------------------
// seed.js
// Datos base reales del sistema: una faena, sus frentes y los tres usuarios
// iniciales (administrador, capataz y operario).
//
// Es IDEMPOTENTE: se ejecuta en cada arranque y sólo inserta lo que falta.
// También elimina los antiguos datos de demostración (faena FAENA-DEMO-01,
// usuarios ADM-/CAP-/SUP-/OP-) para que no queden mezclados con los reales.
// ---------------------------------------------------------------------------

import { db, siguienteCodigo } from './db.js';

export const USUARIOS_BASE = [
  {
    id: 'camila_cerda@gmail.com',
    nombre: 'Camila Cerda',
    rol: 'ADMIN',
    siteId: 'F01',
    frenteId: 'F01-A',
    capatazId: null,
    deviceId: 'DEV-ADMIN',
    pin: '1234'
  },
  {
    id: 'cristopher',
    nombre: 'Cristopher',
    rol: 'CAPATAZ',
    siteId: 'F01',
    frenteId: 'F01-A',
    capatazId: null,
    deviceId: 'DEV-CAPATAZ',
    pin: '2468'
  },
  {
    id: 'alisson',
    nombre: 'Alisson',
    rol: 'OPERARIO',
    siteId: 'F01',
    frenteId: 'F01-A',
    capatazId: 'cristopher',
    deviceId: 'DEV-OPERARIO',
    pin: '1357'
  }
];

const FRENTES_BASE = [
  { id: 'F01-A', siteId: 'F01', nombre: 'Frente A' },
  { id: 'F01-B', siteId: 'F01', nombre: 'Frente B' }
];

/**
 * Elimina los datos de demostración antiguos. No toca los datos reales.
 * Se ejecuta en cada arranque; si ya no hay nada que borrar no hace daño.
 */
export function limpiarDatosDemo() {
  db.exec('BEGIN');
  try {
    db.exec(`
      DELETE FROM asistencias WHERE site_id = 'FAENA-DEMO-01';
      DELETE FROM solicitudes_horas_extra WHERE site_id = 'FAENA-DEMO-01';
      DELETE FROM faenas WHERE site_id = 'FAENA-DEMO-01';
      DELETE FROM usuarios WHERE site_id = 'FAENA-DEMO-01'
        OR id LIKE 'ADM-%' OR id LIKE 'CAP-%' OR id LIKE 'SUP-%' OR id LIKE 'OP-%';
    `);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/**
 * Inserta frentes y usuarios base si aún no existen. Devuelve cuántos usuarios
 * base quedaron en la base al finalizar.
 */
export function sembrarUsuarios() {
  const insertarFrente = db.prepare(`
    INSERT OR IGNORE INTO frentes (id, site_id, name) VALUES (?, ?, ?)
  `);
  for (const f of FRENTES_BASE) insertarFrente.run(f.id, f.siteId, f.nombre);

  const insertarUsuario = db.prepare(`
    INSERT OR IGNORE INTO usuarios
      (id, codigo, nombre, rol, site_id, frente_id, capataz_id, device_id, pin, active, created_at_millis)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  const ahora = Date.now();
  for (const u of USUARIOS_BASE) {
    insertarUsuario.run(
      u.id, siguienteCodigo(u.rol), u.nombre, u.rol, u.siteId, u.frenteId, u.capatazId, u.deviceId, u.pin, ahora
    );
  }

  return db.prepare('SELECT COUNT(*) AS total FROM usuarios').get().total;
}
