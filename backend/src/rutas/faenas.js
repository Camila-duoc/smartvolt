// ---------------------------------------------------------------------------
// /api/faenas/{siteId}
// Una faena es el lugar de trabajo: coordenadas, radio de la geocerca y
// versión del perímetro. La app la descarga al iniciar y la edita el admin.
// ---------------------------------------------------------------------------

import { db, filaAFaena } from '../db.js';
import { ErrorHttp } from '../http.js';
import { validarFaena } from '../validacion.js';

/** GET /api/faenas/{siteId} */
export function obtenerFaena(siteId) {
  const fila = db.prepare('SELECT * FROM faenas WHERE site_id = ?').get(siteId);
  if (!fila) throw new ErrorHttp(404, `No existe la faena ${siteId}`);
  return { estado: 200, cuerpo: filaAFaena(fila) };
}

/**
 * PUT /api/faenas/{siteId}
 * Crea o reemplaza la faena. El siteId manda el path; el cuerpo no puede
 * cambiarlo. La versión del perímetro nunca retrocede: si llega una versión
 * menor, se conserva la guardada para no invalidar geocercas ya descargadas.
 */
export function guardarFaena(siteId, cuerpo) {
  const datos = validarFaena(cuerpo);
  const actual = db.prepare('SELECT * FROM faenas WHERE site_id = ?').get(siteId);

  const version = actual
    ? Math.max(actual.perimeter_version, datos.perimeterVersion ?? actual.perimeter_version)
    : (datos.perimeterVersion ?? 1);

  if (actual) {
    db.prepare(`
      UPDATE faenas
         SET name = ?, address = ?, latitude = ?, longitude = ?,
             radius_meters = ?, perimeter_version = ?, active = ?
       WHERE site_id = ?
    `).run(
      datos.name, datos.address, datos.latitude, datos.longitude,
      datos.radiusMeters, version, datos.active ? 1 : 0, siteId
    );
  } else {
    db.prepare(`
      INSERT INTO faenas
        (site_id, name, address, latitude, longitude, radius_meters, perimeter_version, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      siteId, datos.name, datos.address, datos.latitude, datos.longitude,
      datos.radiusMeters, version, datos.active ? 1 : 0
    );
  }

  const guardada = db.prepare('SELECT * FROM faenas WHERE site_id = ?').get(siteId);
  return { estado: 200, cuerpo: filaAFaena(guardada) };
}
