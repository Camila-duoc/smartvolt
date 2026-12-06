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
    sync_state       TEXT NOT NULL DEFAULT 'SYNCED',
    -- Campos que envía la app y que antes se perdían al sincronizar.
    estado              TEXT NOT NULL DEFAULT 'VALIDA',
    motivo              TEXT NOT NULL DEFAULT '',
    hash_previo         TEXT NOT NULL DEFAULT '',
    hash                TEXT NOT NULL DEFAULT '',
    elapsed_realtime_ms INTEGER NOT NULL DEFAULT 0
  );

  -- Lecturas BLE asociadas a una marca (evidencia antifraude de la app).
  CREATE TABLE IF NOT EXISTS lecturas_ble (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    marca_id       TEXT NOT NULL,
    uuid           TEXT NOT NULL,
    rssi_promedio  INTEGER NOT NULL,
    muestras       INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_lecturas_marca ON lecturas_ble (marca_id);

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

  -- Usuarios reales del sistema (admin, capataces y operarios).
  -- 'id' es el correo/usuario con el que se inicia sesión.
  -- 'codigo' es el ID secuencial legible (ADM-0001, CAP-0001, OP-0001...) que
  -- solo se usa para mostrar/guardar; nunca para autenticarse.
  -- 'capataz_id' guarda el 'id' del capataz al que está asignado un operario.
  CREATE TABLE IF NOT EXISTS usuarios (
    id                 TEXT PRIMARY KEY,
    codigo             TEXT,
    nombre             TEXT NOT NULL DEFAULT '',
    rol                TEXT NOT NULL,
    site_id            TEXT NOT NULL,
    frente_id          TEXT,
    capataz_id         TEXT,
    device_id          TEXT,
    pin                TEXT NOT NULL DEFAULT '1234',
    active             INTEGER NOT NULL DEFAULT 1,
    created_at_millis  INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_usuarios_site ON usuarios (site_id, rol);

  CREATE TABLE IF NOT EXISTS frentes (
    id       TEXT PRIMARY KEY,
    site_id  TEXT NOT NULL,
    name     TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS beacons (
    uuid         TEXT PRIMARY KEY,
    major        INTEGER NOT NULL DEFAULT 0,
    minor        INTEGER NOT NULL DEFAULT 0,
    site_id      TEXT NOT NULL,
    frente_id    TEXT,
    rssi_minimo  INTEGER NOT NULL DEFAULT -80
  );
`);

// Las bases creadas antes de este cambio ya tienen `asistencias` sin las
// columnas nuevas; se agregan una sola vez para no romper instalaciones.
export function asegurarColumnasAsistencias() {
  const columnas = new Set(db.prepare('PRAGMA table_info(asistencias)').all().map((c) => c.name));
  const faltantes = [
    ['estado', "TEXT NOT NULL DEFAULT 'VALIDA'"],
    ['motivo', "TEXT NOT NULL DEFAULT ''"],
    ['hash_previo', "TEXT NOT NULL DEFAULT ''"],
    ['hash', "TEXT NOT NULL DEFAULT ''"],
    ['elapsed_realtime_ms', 'INTEGER NOT NULL DEFAULT 0']
  ];
  for (const [nombre, tipo] of faltantes) {
    if (!columnas.has(nombre)) {
      db.exec(`ALTER TABLE asistencias ADD COLUMN ${nombre} ${tipo}`);
    }
  }
}

asegurarColumnasAsistencias();

// ---------------------------------------------------------------------------
// Usuarios: columnas nuevas para instalaciones que vienen de una versión
// anterior (la tabla ya existía sin `codigo` ni `capataz_id`).
// ---------------------------------------------------------------------------
export function asegurarColumnasUsuarios() {
  const columnas = new Set(db.prepare('PRAGMA table_info(usuarios)').all().map((c) => c.name));
  const faltantes = [
    ['codigo', 'TEXT'],
    ['capataz_id', 'TEXT']
  ];
  for (const [nombre, tipo] of faltantes) {
    if (!columnas.has(nombre)) {
      db.exec(`ALTER TABLE usuarios ADD COLUMN ${nombre} ${tipo}`);
    }
  }
  // El código secuencial debe ser único. SQLite permite varios NULL, así que
  // la restricción no molesta a los registros antiguos que aún no lo tengan.
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_codigo ON usuarios (codigo)');
}

asegurarColumnasUsuarios();

/** Prefijo legible del código según el rol. */
const PREFIJOS_ROL = {
  ADMIN: 'ADM',
  CAPATAZ: 'CAP',
  SUPERVISOR: 'SUP',
  OPERARIO: 'OP'
};

export function prefijoRol(rol) {
  return PREFIJOS_ROL[String(rol ?? '').toUpperCase()] ?? 'USR';
}

/**
 * Calcula el siguiente código secuencial para un rol: OP-0001, OP-0002, ...
 * Se basa en el máximo código existente con ese prefijo, así que no se repite
 * aunque se hayan borrado usuarios intermedios.
 */
export function siguienteCodigo(rol) {
  const prefijo = prefijoRol(rol);
  const filas = db
    .prepare("SELECT codigo FROM usuarios WHERE codigo LIKE ?")
    .all(`${prefijo}-%`);

  let maximo = 0;
  for (const fila of filas) {
    const numero = Number.parseInt(String(fila.codigo).slice(prefijo.length + 1), 10);
    if (Number.isInteger(numero) && numero > maximo) maximo = numero;
  }
  return `${prefijo}-${String(maximo + 1).padStart(4, '0')}`;
}

/** Rellena el código de los usuarios antiguos que todavía no lo tienen. */
export function asegurarCodigosUsuarios() {
  const pendientes = db
    .prepare("SELECT id, rol FROM usuarios WHERE codigo IS NULL OR codigo = '' ORDER BY created_at_millis, id")
    .all();
  if (pendientes.length === 0) return;

  const actualizar = db.prepare('UPDATE usuarios SET codigo = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    for (const usuario of pendientes) {
      actualizar.run(siguienteCodigo(usuario.rol), usuario.id);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

asegurarCodigosUsuarios();

// La app necesita una faena para poder marcar asistencia; si la base está
// vacía creamos la faena base. Es idempotente.
export function asegurarFaenaBase() {
  const existente = db.prepare('SELECT site_id FROM faenas WHERE site_id = ?').get('F01');
  if (existente) return;

  db.prepare(`
    INSERT INTO faenas (site_id, name, address, latitude, longitude, radius_meters, perimeter_version, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'F01',
    'Faena Costanera Norte',
    'Costanera Norte, Santiago',
    -33.418,
    -70.605,
    180,
    1,
    1
  );
}

asegurarFaenaBase();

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
    syncState: fila.sync_state,
    estado: fila.estado,
    motivo: fila.motivo,
    hashPrevio: fila.hash_previo,
    hash: fila.hash,
    elapsedRealtimeMs: fila.elapsed_realtime_ms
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

/** Usuario tal como lo consume la app (incluye su clave de 4 dígitos). */
export function filaAUsuario(fila) {
  return {
    id: fila.id,
    codigo: fila.codigo,
    nombre: fila.nombre,
    rol: fila.rol,
    faenaId: fila.site_id,
    frenteId: fila.frente_id,
    capatazId: fila.capataz_id ?? null,
    deviceId: fila.device_id,
    pin: fila.pin,
    active: fila.active === 1
  };
}

export function filaAFrente(fila) {
  return { id: fila.id, faenaId: fila.site_id, nombre: fila.name };
}

export function filaABeacon(fila) {
  return {
    uuid: fila.uuid,
    major: fila.major,
    minor: fila.minor,
    faenaId: fila.site_id,
    frenteId: fila.frente_id,
    rssiMinimo: fila.rssi_minimo
  };
}
