// ---------------------------------------------------------------------------
// GET /api/health
// Endpoint de salud usado por Docker, Render y Railway para saber si el
// servicio está vivo. No toca la base de datos a propósito: debe ser barato.
// ---------------------------------------------------------------------------

export function obtenerSalud() {
  return { estado: 200, cuerpo: { status: 'ok' } };
}
