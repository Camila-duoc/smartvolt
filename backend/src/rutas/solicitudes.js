// ---------------------------------------------------------------------------
// /api/solicitudes
// Solicitudes de horas extra. El operario crea la solicitud en estado
// PENDIENTE y el capataz/admin la aprueba o rechaza con una nota.
// ---------------------------------------------------------------------------

import { db, filaASolicitud } from '../db.js';
import { ErrorHttp } from '../http.js';
import { validarSolicitud, validarDecision } from '../validacion.js';

/** GET /api/solicitudes?siteId=&workerId= (filtros opcionales). */
export function listarSolicitudes(filtros) {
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
    SELECT * FROM solicitudes_horas_extra ${where} ORDER BY created_at_millis DESC
  `).all(...valores);

  return { estado: 200, cuerpo: filas.map(filaASolicitud) };
}

/** POST /api/solicitudes */
export function crearSolicitud(cuerpo) {
  const s = validarSolicitud(cuerpo);

  const existente = db.prepare('SELECT approval_id FROM solicitudes_horas_extra WHERE approval_id = ?')
    .get(s.approvalId);
  if (existente) {
    throw new ErrorHttp(409, `Ya existe una solicitud con id ${s.approvalId}`);
  }

  db.prepare(`
    INSERT INTO solicitudes_horas_extra
      (approval_id, worker_id, site_id, date_millis, authorized_start_millis,
       authorized_end_millis, approver_role, approver_id, status, reason,
       decision_note, created_at_millis)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    s.approvalId, s.workerId, s.siteId, s.dateMillis, s.authorizedStartMillis,
    s.authorizedEndMillis, s.approverRole, s.approverId, s.status, s.reason,
    s.decisionNote, s.createdAtMillis
  );

  const fila = db.prepare('SELECT * FROM solicitudes_horas_extra WHERE approval_id = ?')
    .get(s.approvalId);
  return { estado: 201, cuerpo: filaASolicitud(fila) };
}

/**
 * PATCH /api/solicitudes/{approvalId}
 * Cambia el estado y guarda quién decidió y por qué. El approverId del cuerpo
 * reemplaza al original para dejar trazabilidad de la decisión.
 */
export function decidirSolicitud(approvalId, cuerpo) {
  const decision = validarDecision(cuerpo);

  const actual = db.prepare('SELECT * FROM solicitudes_horas_extra WHERE approval_id = ?')
    .get(approvalId);
  if (!actual) throw new ErrorHttp(404, `No existe la solicitud ${approvalId}`);

  db.prepare(`
    UPDATE solicitudes_horas_extra
       SET status = ?, approver_id = ?, decision_note = ?
     WHERE approval_id = ?
  `).run(decision.status, decision.approverId, decision.decisionNote, approvalId);

  const fila = db.prepare('SELECT * FROM solicitudes_horas_extra WHERE approval_id = ?')
    .get(approvalId);
  return { estado: 200, cuerpo: filaASolicitud(fila) };
}
