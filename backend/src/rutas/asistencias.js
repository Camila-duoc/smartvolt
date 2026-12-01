// ---------------------------------------------------------------------------
// /api/asistencias
// Marcas de entrada/salida creadas por la app. El id lo genera el teléfono
// (UUID) para que el registro funcione offline y luego se sincronice.
// ---------------------------------------------------------------------------

import { db, filaAAsistencia } from '../db.js';
import { ErrorHttp } from '../http.js';
import { validarAsistencia } from '../validacion.js';

/**
 * GET /api/asistencias?siteId=&workerId=
 * Ambos filtros son opcionales. Orden: más reciente primero, que es lo que
 * muestran el historial y el panel del capataz.
 */
export function listarAsistencias(filtros) {
  const condiciones = [];
  const valores = [];

  if (filtros.siteId) {
    condiciones.push('site_id = ?');
    valores.push(filtros.siteId);
  }
  if (filtros.workerId) {
    condiciones.push('worker_id = ?');
    valores.push(filtros.workerId);
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const filas = db.prepare(`
    SELECT * FROM asistencias ${where} ORDER BY timestamp_millis DESC
  `).all(...valores);

  return { estado: 200, cuerpo: filas.map(filaAAsistencia) };
}

/**
 * POST /api/asistencias
 * Inserta una marca. Si el id ya existe devuelve 409: así la app detecta
 * reintentos de sincronización y no duplica registros.
 */
export function crearAsistencia(cuerpo) {
  const a = validarAsistencia(cuerpo);

  const existente = db.prepare('SELECT id FROM asistencias WHERE id = ?').get(a.id);
  if (existente) {
    throw new ErrorHttp(409, `Ya existe una asistencia con id ${a.id}`);
  }

  db.prepare(`
    INSERT INTO asistencias
      (id, worker_id, site_id, timestamp_millis, type, latitude, longitude,
       accuracy_meters, beacon_id, rssi, mock_signal, sync_state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    a.id, a.workerId, a.siteId, a.timestampMillis, a.type, a.latitude, a.longitude,
    a.accuracyMeters, a.beaconId, a.rssi, a.mockSignal ? 1 : 0, a.syncState
  );

  const fila = db.prepare('SELECT * FROM asistencias WHERE id = ?').get(a.id);
  return { estado: 201, cuerpo: filaAAsistencia(fila) };
}
