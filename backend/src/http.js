// ---------------------------------------------------------------------------
// http.js
// Utilidades HTTP compartidas: errores con código, respuestas JSON, CORS y
// lectura del cuerpo de un request.
// ---------------------------------------------------------------------------

/**
 * Error que ya trae el código HTTP que queremos devolver.
 * Ej: new ErrorHttp(404, 'Faena no encontrada')
 */
export class ErrorHttp extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

/** Envía un JSON con el código indicado y cierra la respuesta. */
export function enviarJson(res, estado, datos) {
  const cuerpo = JSON.stringify(datos);
  res.writeHead(estado, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(cuerpo),
    'Cache-Control': 'no-store'
  });
  res.end(cuerpo);
}

/** Envía una página HTML (Swagger UI) y cierra la respuesta. */
export function enviarHtml(res, estado, html) {
  const cuerpo = String(html);
  res.writeHead(estado, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(cuerpo),
    'Cache-Control': 'no-store'
  });
  res.end(cuerpo);
}

/** Responde 204 sin cuerpo (usado por el preflight OPTIONS de CORS). */
export function enviarSinContenido(res) {
  res.writeHead(204);
  res.end();
}

/**
 * Cabeceras CORS. La app Android no las necesita (Retrofit no aplica CORS),
 * pero sí permiten probar la API desde Swagger, Postman Web o un navegador.
 */
export function aplicarCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

/**
 * Lee y parsea el cuerpo JSON de un request.
 * Lanza 400 si el JSON es inválido o si supera el límite (1 MB).
 */
export function leerJson(req) {
  return new Promise((resolve, reject) => {
    let datos = '';
    let bytes = 0;
    const LIMITE = 1_000_000;

    req.on('data', (trozo) => {
      bytes += trozo.length;
      if (bytes > LIMITE) {
        reject(new ErrorHttp(413, 'El cuerpo supera el límite de 1 MB'));
        req.destroy();
        return;
      }
      datos += trozo;
    });

    req.on('end', () => {
      if (!datos.trim()) return resolve({});
      try {
        resolve(JSON.parse(datos));
      } catch {
        reject(new ErrorHttp(400, 'El cuerpo no es JSON válido'));
      }
    });

    req.on('error', () => reject(new ErrorHttp(400, 'No se pudo leer el cuerpo')));
  });
}
