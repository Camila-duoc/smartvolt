// ---------------------------------------------------------------------------
// seed.js
// Datos de demostración para probar la app sin marcar asistencias a mano.
// Se cargan solo cuando se llama POST /api/demo/seed o cuando SEED_DEMO=true.
// ---------------------------------------------------------------------------

import { db } from './db.js';

/** Milisegundos UTC para una fecha de noviembre de 2026. */
function ms(dia, hora, minuto = 0) {
  return Date.UTC(2026, 10, dia, hora, minuto);
}

const ASISTENCIAS_DEMO = [
  {
    id: 'A-01', workerId: 'OP-001', siteId: 'FAENA-DEMO-01', timestampMillis: ms(3, 8),
    type: 'CHECK_IN', latitude: -33.3501, longitude: -70.5202, accuracyMeters: 5,
    beaconId: 'BEACON-01', rssi: -60, mockSignal: false, syncState: 'SYNCED'
  },
  {
    id: 'A-02', workerId: 'OP-001', siteId: 'FAENA-DEMO-01', timestampMillis: ms(3, 17),
    type: 'CHECK_OUT', latitude: -33.3501, longitude: -70.5202, accuracyMeters: 6,
    beaconId: 'BEACON-01', rssi: -62, mockSignal: false, syncState: 'SYNCED'
  },
  {
    id: 'A-03', workerId: 'OP-002', siteId: 'FAENA-DEMO-01', timestampMillis: ms(3, 8, 5),
    type: 'CHECK_IN', latitude: -33.3503, longitude: -70.5205, accuracyMeters: 4,
    beaconId: 'BEACON-01', rssi: -58, mockSignal: false, syncState: 'SYNCED'
  },
  {
    id: 'A-04', workerId: 'OP-002', siteId: 'FAENA-DEMO-01', timestampMillis: ms(3, 17, 10),
    type: 'CHECK_OUT', latitude: -33.3503, longitude: -70.5205, accuracyMeters: 5,
    beaconId: 'BEACON-01', rssi: -59, mockSignal: false, syncState: 'SYNCED'
  },
  {
    id: 'A-05', workerId: 'OP-001', siteId: 'FAENA-DEMO-01', timestampMillis: ms(4, 7, 55),
    type: 'CHECK_IN', latitude: -33.3500, longitude: -70.5200, accuracyMeters: 3,
    beaconId: 'BEACON-01', rssi: -55, mockSignal: false, syncState: 'SYNCED'
  },
  {
    id: 'A-06', workerId: 'OP-002', siteId: 'FAENA-DEMO-01', timestampMillis: ms(4, 8, 2),
    type: 'CHECK_IN', latitude: -33.3502, longitude: -70.5204, accuracyMeters: 7,
    beaconId: 'BEACON-01', rssi: -63, mockSignal: false, syncState: 'SYNCED'
  },
  {
    id: 'A-07', workerId: 'OP-001', siteId: 'FAENA-DEMO-01', timestampMillis: ms(4, 17, 5),
    type: 'CHECK_OUT', latitude: -33.3500, longitude: -70.5200, accuracyMeters: 4,
    beaconId: 'BEACON-01', rssi: -57, mockSignal: false, syncState: 'SYNCED'
  }
];

const SOLICITUDES_DEMO = [
  {
    approvalId: 'S-01', workerId: 'OP-001', siteId: 'FAENA-DEMO-01',
    dateMillis: ms(5, 0), authorizedStartMillis: ms(5, 18), authorizedEndMillis: ms(5, 21),
    approverRole: 'CAPATAZ', approverId: 'CAP-001', status: 'PENDIENTE',
    reason: 'Cierre de faena y revisión de equipos',
    decisionNote: null, createdAtMillis: ms(4, 18)
  },
  {
    approvalId: 'S-02', workerId: 'OP-002', siteId: 'FAENA-DEMO-01',
    dateMillis: ms(3, 0), authorizedStartMillis: ms(3, 18), authorizedEndMillis: ms(3, 20),
    approverRole: 'CAPATAZ', approverId: 'CAP-001', status: 'APROBADA',
    reason: 'Apoyo en descarga de materiales',
    decisionNote: 'Aprobado por necesidad operativa', createdAtMillis: ms(2, 16)
  },
  {
    approvalId: 'S-03', workerId: 'OP-001', siteId: 'FAENA-DEMO-01',
    dateMillis: ms(6, 0), authorizedStartMillis: ms(6, 19), authorizedEndMillis: ms(6, 22),
    approverRole: 'ADMIN', approverId: 'ADM-001', status: 'RECHAZADA',
    reason: 'Inventario de bodega',
    decisionNote: 'Sin autorización previa del supervisor', createdAtMillis: ms(5, 12)
  }
];

/**
 * Borra asistencias y solicitudes y vuelve a insertar los datos demo.
 * La faena NO se borra (la app la necesita para operar).
 */
export function sembrarDemo() {
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM asistencias; DELETE FROM solicitudes_horas_extra;');

    const insertarAsistencia = db.prepare(`
      INSERT INTO asistencias
        (id, worker_id, site_id, timestamp_millis, type, latitude, longitude,
         accuracy_meters, beacon_id, rssi, mock_signal, sync_state)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const a of ASISTENCIAS_DEMO) {
      insertarAsistencia.run(
        a.id, a.workerId, a.siteId, a.timestampMillis, a.type, a.latitude, a.longitude,
        a.accuracyMeters, a.beaconId, a.rssi, a.mockSignal ? 1 : 0, a.syncState
      );
    }

    const insertarSolicitud = db.prepare(`
      INSERT INTO solicitudes_horas_extra
        (approval_id, worker_id, site_id, date_millis, authorized_start_millis,
         authorized_end_millis, approver_role, approver_id, status, reason,
         decision_note, created_at_millis)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of SOLICITUDES_DEMO) {
      insertarSolicitud.run(
        s.approvalId, s.workerId, s.siteId, s.dateMillis, s.authorizedStartMillis,
        s.authorizedEndMillis, s.approverRole, s.approverId, s.status, s.reason,
        s.decisionNote, s.createdAtMillis
      );
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return { asistencias: ASISTENCIAS_DEMO.length, solicitudes: SOLICITUDES_DEMO.length };
}
