// ---------------------------------------------------------------------------
// sincronizacion.js
// Endpoints "v1" que consume la app Android con Retrofit (ver
// `data/remote/Api.kt`). La app trabaja offline: guarda las marcas en Room y
// después las envía en lote cuando hay red. Aquí traducimos ese formato al
// modelo de la base (tabla `asistencias`) para que exista una sola fuente de
// verdad en el servidor.
//
//   POST /api/v1/marcas/lote
//   GET  /api/v1/sincronizacion/configuracion
//
// Si mañana cambia el contrato de la app, solo se modifica este archivo.
// ---------------------------------------------------------------------------

import { db, filaAFaena, filaAUsuario, filaAFrente, filaABeacon } from '../db.js';
import { ErrorHttp } from '../http.js';

/**
 * POST /api/v1/marcas/lote
 * Recibe `{ deviceId, marcas: [...] }` y responde `{ resultados: [...] }`,
 * un resultado por marca para que la app sepa cuáles quedaron sincronizadas.
 *
 * Es IDEMPOTENTE: si la marca ya existe (mismo id) se responde como aceptada
 * en lugar de 409. Esto evita que un reintento de WorkManager marque la marca
 * como fallida por algo que en realidad ya estaba guardado.
 */
export function enviarLote(cuerpo) {
  if (!cuerpo || !Array.isArray(cuerpo.marcas)) {
    throw new ErrorHttp(400, 'El campo "marcas" debe ser una lista');
  }
  if (cuerpo.marcas.length === 0) {
    return { estado: 200, cuerpo: { resultados: [] } };
  }

  const existente = db.prepare('SELECT id FROM asistencias WHERE id = ?');
  const insertar = db.prepare(`
    INSERT INTO asistencias
      (id, worker_id, site_id, timestamp_millis, type, latitude, longitude,
       accuracy_meters, beacon_id, rssi, mock_signal, sync_state,
       estado, motivo, hash_previo, hash, elapsed_realtime_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertarLectura = db.prepare(`
    INSERT INTO lecturas_ble (marca_id, uuid, rssi_promedio, muestras)
    VALUES (?, ?, ?, ?)
  `);

  const resultados = [];

  db.exec('BEGIN');
  try {
    for (const marca of cuerpo.marcas) {
      const id = marca?.id;
      if (typeof id !== 'string' || id.trim() === '') {
        resultados.push({ id: String(id ?? ''), aceptada: false, error: 'La marca no tiene id' });
        continue;
      }

      if (existente.get(id)) {
        resultados.push({ id, aceptada: true, estadoServidor: marca.estadoCliente ?? 'ENVIADA' });
        continue;
      }

      const lectura = Array.isArray(marca.lecturas) ? marca.lecturas[0] : undefined;

      insertar.run(
        id,
        marca.usuarioId ?? 'DESCONOCIDO',
        marca.faenaId ?? 'F01',
        Number(marca.timestampUtc ?? Date.now()),
        marca.tipo ?? 'CHECK_IN',
        marca.lat ?? null,
        marca.lon ?? null,
        marca.accuracy ?? null,
        lectura?.uuid ?? null,
        lectura?.rssiPromedio ?? null,
        0,
        'SYNCED',
        marca.estadoCliente ?? 'VALIDA',
        marca.motivo ?? '',
        marca.hashPrevio ?? '',
        marca.hash ?? '',
        Number(marca.elapsedRealtimeMs ?? 0)
      );

      for (const l of Array.isArray(marca.lecturas) ? marca.lecturas : []) {
        if (!l?.uuid) continue;
        insertarLectura.run(id, l.uuid, Number(l.rssiPromedio ?? 0), Number(l.muestras ?? 0));
      }

      resultados.push({ id, aceptada: true, estadoServidor: 'ENVIADA' });
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return { estado: 200, cuerpo: { resultados } };
}

/**
 * GET /api/v1/sincronizacion/configuracion?desde=
 * La app descarga faenas, frentes, beacons y usuarios para operar offline.
 *
 * `version` sube cuando cambia el perímetro de alguna faena; la app lo usa
 * para decidir si vale la pena volver a sincronizar.
 */
export function obtenerConfiguracion() {
  const faenas = db.prepare('SELECT * FROM faenas ORDER BY site_id').all();
  const frentes = db.prepare('SELECT * FROM frentes ORDER BY site_id, id').all();
  const beacons = db.prepare('SELECT * FROM beacons ORDER BY site_id, uuid').all();
  const usuarios = db.prepare('SELECT * FROM usuarios WHERE active = 1 ORDER BY site_id, rol, nombre').all();
  const version = faenas.reduce(
    (maximo, fila) => Math.max(maximo, Number(fila.perimeter_version) || 1),
    0
  );

  return {
    estado: 200,
    cuerpo: {
      faenas: faenas.map((fila) => {
        const faena = filaAFaena(fila);
        return {
          id: faena.siteId,
          nombre: faena.name,
          tipoPerimetro: 'CIRCULO',
          centroLat: faena.latitude,
          centroLon: faena.longitude,
          radioM: faena.radiusMeters
        };
      }),
      frentes: frentes.map(filaAFrente),
      beacons: beacons.map(filaABeacon),
      usuarios: usuarios.map(filaAUsuario),
      version
    }
  };
}
