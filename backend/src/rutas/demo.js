// ---------------------------------------------------------------------------
// POST /api/demo/seed
// Deja la base con 7 asistencias y 3 solicitudes de noviembre de 2026.
// Es sólo para demos/pruebas: borra las asistencias y solicitudes existentes.
// ---------------------------------------------------------------------------

import { sembrarDemo } from '../seed.js';

export function sembrarDatosDemo() {
  return { estado: 200, cuerpo: sembrarDemo() };
}
