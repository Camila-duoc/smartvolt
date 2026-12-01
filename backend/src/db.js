// ---------------------------------------------------------------------------
// db.js
// Abre (o crea) la base SQLite y define el esquema.
//
// SQLite guarda todo en un solo archivo. La ruta se toma de DB_PATH para que
// en Docker/Render/Railway apunte al volumen persistente (/data/smartvolt.db)
// y en local quede en backend/data/smartvolt.db.
// ---------------------------------------------------------------------------

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// process.env.DB_PATH puede venir vacío; en ese caso usamos ./data/smartvolt.db.
const rutaBaseDatos = resolve(process.env.DB_PATH || './data/smartvolt.db');

// SQLite no crea carpetas: nos aseguramos de que exista la carpeta padre.
mkdirSync(dirname(rutaBaseDatos), { recursive: true });

// Una única conexión compartida por todos los requests. Para este microservicio
// (bajo volumen y un solo proceso) es suficiente y evita el overhead de pool.
export const db = new DatabaseSync(rutaBaseDatos);

// WAL mejora la concurrencia lectura/escritura; foreign_keys queda activo para
// que las claves foráneas se validen de verdad.
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Esquema idempotente: se puede ejecutar en cada arranque sin borrar datos.
db.exec(`
  CREATE TABLE IF NOT EXISTS faenas (
    site_id           TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    address           TEXT NOT NULL,
    latitude          REAL NOT NULL,
    longitude         REAL NOT NULL,
    radius_meters     REAL NOT NULL,
    perimeter_version INTEGER NOT NULL DEFAULT 1,
    active            INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS asistencias (
    id               TEXT PRIMARY KEY,
    worker_id        TEXT NOT NULL,
    site_id          TEXT NOT NULL,
    timestamp_millis INTEGER NOT NULL,
    type             TEXT NOT NULL,
    latitude         REAL,
    longitude        REAL,
    accuracy_meters  REAL,
    beacon_id        TEXT,
    rssi             INTEGER,
    mock_signal      INTEGER NOT NULL DEFAULT 0,
    sync_state       TEXT NOT NULL DEFAULT 'SYNCED'
  );

  CREATE INDEX IF NOT EXISTS idx_asistencias_site
    ON asistencias (site_id, timestamp_millis DESC);
  CREATE INDEX IF NOT EXISTS idx_asistencias_worker
    ON asistencias (worker_id, timestamp_millis DESC);

  CREATE TABLE IF NOT EXISTS solicitudes_horas_extra (
    approval_id              TEXT PRIMARY KEY,
    worker_id                TEXT NOT NULL,
    site_id                  TEXT NOT NULL,
    date_millis              INTEGER NOT NULL,
    authorized_start_millis  INTEGER NOT NULL,
    authorized_end_millis    INTEGER NOT NULL,
    approver_role            TEXT NOT NULL,
    approver_id              TEXT NOT NULL,
    status                   TEXT NOT NULL DEFAULT 'PENDIENTE',
    reason                   TEXT NOT NULL,
    decision_note            TEXT,
    created_at_millis        INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_solicitudes_site
    ON solicitudes_horas_extra (site_id, created_at_millis DESC);
  CREATE INDEX IF NOT EXISTS idx_solicitudes_worker
    ON solicitudes_horas_extra (worker_id, created_at_millis DESC);
`);

// La app necesita una faena para poder marcar asistencia; si la base está
// vacía creamos la faena de ejemplo. Es idempotente.
export function asegurarFaenaDemo() {
  const existente = db.prepare('SELECT site_id FROM faenas WHERE site_id = ?').get('FAENA-DEMO-01');
  if (existente) return;

  db.prepare(`
    INSERT INTO faenas (site_id, name, address, latitude, longitude, radius_meters, perimeter_version, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'FAENA-DEMO-01',
    'Faena Andes',
    'Camino a Farellones km 12, Lo Barnechea',
    -33.35,
    -70.52,
    300,
    1,
    1
  );
}

asegurarFaenaDemo();

// ---------------------------------------------------------------------------
// Convertidores fila SQL -> objeto JSON.
// SQLite usa snake_case y números 0/1 para booleanos; la API expone camelCase
// y booleanos reales para que el JSON coincida con lo que espera Android.
// ---------------------------------------------------------------------------

export function filaAFaena(fila) {
  return {
    siteId: fila.site_id,
    name: fila.name,
    address: fila.address,
    latitude: fila.latitude,
    longitude: fila.longitude,
    radiusMeters: fila.radius_meters,
    perimeterVersion: fila.perimeter_version,
    active: fila.active === 1
  };
}

export function filaAAsistencia(fila) {
  return {
    id: fila.id,
    workerId: fila.worker_id,
    siteId: fila.site_id,
    timestampMillis: fila.timestamp_millis,
    type: fila.type,
    latitude: fila.latitude,
    longitude: fila.longitude,
    accuracyMeters: fila.accuracy_meters,
    beaconId: fila.beacon_id,
    rssi: fila.rssi,
    mockSignal: fila.mock_signal === 1,
    syncState: fila.sync_state
  };
}

export function filaASolicitud(fila) {
  return {
    approvalId: fila.approval_id,
    workerId: fila.worker_id,
    siteId: fila.site_id,
    dateMillis: fila.date_millis,
    authorizedStartMillis: fila.authorized_start_millis,
    authorizedEndMillis: fila.authorized_end_millis,
    approverRole: fila.approver_role,
    approverId: fila.approver_id,
    status: fila.status,
    reason: fila.reason,
    decisionNote: fila.decision_note,
    createdAtMillis: fila.created_at_millis
  };
}
