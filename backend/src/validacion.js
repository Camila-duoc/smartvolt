// ---------------------------------------------------------------------------
// validacion.js
// Validaciones de entrada. Centralizarlas evita que cada ruta repita los
// mismos chequeos y garantiza que los errores sean 400 con {"error": "..."}.
// ---------------------------------------------------------------------------

import { ErrorHttp } from './http.js';

/** Texto obligatorio, recortado y con largo máximo. */
export function textoObligatorio(valor, campo, maximo = 200) {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new ErrorHttp(400, `El campo "${campo}" es obligatorio`);
  }
  const limpio = valor.trim();
  if (limpio.length > maximo) {
    throw new ErrorHttp(400, `El campo "${campo}" supera ${maximo} caracteres`);
  }
  return limpio;
}

/** Texto opcional: undefined/null/'' se convierten en null. */
export function textoOpcional(valor, campo, maximo = 500) {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string') {
    throw new ErrorHttp(400, `El campo "${campo}" debe ser texto`);
  }
  const limpio = valor.trim();
  if (limpio.length > maximo) {
    throw new ErrorHttp(400, `El campo "${campo}" supera ${maximo} caracteres`);
  }
  return limpio === '' ? null : limpio;
}

/** Número obligatorio (acepta strings numéricos, útil para query params). */
export function numeroObligatorio(valor, campo) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) {
    throw new ErrorHttp(400, `El campo "${campo}" debe ser numérico`);
  }
  return numero;
}

/** Entero obligatorio (milisegundos, ids numéricos, etc.). */
export function enteroObligatorio(valor, campo) {
  const numero = Number(valor);
  if (!Number.isInteger(numero)) {
    throw new ErrorHttp(400, `El campo "${campo}" debe ser entero`);
  }
  return numero;
}

/** Número opcional: null si no viene. */
export function numeroOpcional(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return null;
  return numeroObligatorio(valor, campo);
}

/** Entero opcional: null si no viene. */
export function enteroOpcional(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return null;
  return enteroObligatorio(valor, campo);
}

/** Booleano opcional, con valor por defecto. */
export function booleanoOpcional(valor, porDefecto = false) {
  if (valor === undefined || valor === null) return porDefecto;
  if (typeof valor === 'boolean') return valor;
  if (valor === 1 || valor === '1' || valor === 'true') return true;
  if (valor === 0 || valor === '0' || valor === 'false') return false;
  throw new ErrorHttp(400, 'Se esperaba un booleano');
}

// ---------------------------------------------------------------------------
// Validadores por recurso. Devuelven un objeto "normalizado" listo para SQL.
// ---------------------------------------------------------------------------

export function validarFaena(cuerpo) {
  return {
    name: textoObligatorio(cuerpo.name, 'name'),
    address: textoObligatorio(cuerpo.address, 'address', 300),
    latitude: numeroObligatorio(cuerpo.latitude, 'latitude'),
    longitude: numeroObligatorio(cuerpo.longitude, 'longitude'),
    radiusMeters: numeroObligatorio(cuerpo.radiusMeters, 'radiusMeters'),
    perimeterVersion: enteroOpcional(cuerpo.perimeterVersion, 'perimeterVersion'),
    active: booleanoOpcional(cuerpo.active, true)
  };
}

export function validarAsistencia(cuerpo) {
  return {
    id: textoObligatorio(cuerpo.id, 'id', 100),
    workerId: textoObligatorio(cuerpo.workerId, 'workerId', 100),
    siteId: textoObligatorio(cuerpo.siteId, 'siteId', 100),
    timestampMillis: enteroObligatorio(cuerpo.timestampMillis, 'timestampMillis'),
    type: textoObligatorio(cuerpo.type, 'type', 40),
    latitude: numeroOpcional(cuerpo.latitude, 'latitude'),
    longitude: numeroOpcional(cuerpo.longitude, 'longitude'),
    accuracyMeters: numeroOpcional(cuerpo.accuracyMeters, 'accuracyMeters'),
    beaconId: textoOpcional(cuerpo.beaconId, 'beaconId', 100),
    rssi: enteroOpcional(cuerpo.rssi, 'rssi'),
    mockSignal: booleanoOpcional(cuerpo.mockSignal, false),
    syncState: textoOpcional(cuerpo.syncState, 'syncState', 40) || 'SYNCED'
  };
}

const ESTADOS_SOLICITUD = ['PENDIENTE', 'APROBADA', 'RECHAZADA', 'CANCELADA'];

export function validarSolicitud(cuerpo) {
  const estado = textoOpcional(cuerpo.status, 'status', 20) || 'PENDIENTE';
  if (!ESTADOS_SOLICITUD.includes(estado)) {
    throw new ErrorHttp(400, `Estado inválido. Use: ${ESTADOS_SOLICITUD.join(', ')}`);
  }

  return {
    approvalId: textoObligatorio(cuerpo.approvalId, 'approvalId', 100),
    workerId: textoObligatorio(cuerpo.workerId, 'workerId', 100),
    siteId: textoObligatorio(cuerpo.siteId, 'siteId', 100),
    dateMillis: enteroObligatorio(cuerpo.dateMillis, 'dateMillis'),
    authorizedStartMillis: enteroObligatorio(cuerpo.authorizedStartMillis, 'authorizedStartMillis'),
    authorizedEndMillis: enteroObligatorio(cuerpo.authorizedEndMillis, 'authorizedEndMillis'),
    approverRole: textoObligatorio(cuerpo.approverRole, 'approverRole', 40),
    approverId: textoObligatorio(cuerpo.approverId, 'approverId', 100),
    status: estado,
    reason: textoObligatorio(cuerpo.reason, 'reason', 500),
    decisionNote: textoOpcional(cuerpo.decisionNote, 'decisionNote'),
    createdAtMillis: enteroOpcional(cuerpo.createdAtMillis, 'createdAtMillis') ?? Date.now()
  };
}

export function validarDecision(cuerpo) {
  const estado = textoObligatorio(cuerpo.status, 'status', 20);
  if (!ESTADOS_SOLICITUD.includes(estado)) {
    throw new ErrorHttp(400, `Estado inválido. Use: ${ESTADOS_SOLICITUD.join(', ')}`);
  }
  return {
    status: estado,
    approverId: textoObligatorio(cuerpo.approverId, 'approverId', 100),
    decisionNote: textoOpcional(cuerpo.decisionNote, 'decisionNote')
  };
}
