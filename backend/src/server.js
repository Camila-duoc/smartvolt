// ---------------------------------------------------------------------------
// server.js
// Punto de entrada del microservicio.
//
// No usa frameworks (Express, Fastify, etc.): sólo el módulo http de Node y
// node:sqlite. Así el backend es chico, no tiene dependencias externas y se
// puede levantar con `node src/server.js` sin instalar nada.
//
// Rutas:
//   GET    /api/health
//   GET    /api/faenas/:siteId
//   PUT    /api/faenas/:siteId
//   GET    /api/asistencias?siteId=&workerId=
//   POST   /api/asistencias
//   GET    /api/solicitudes?siteId=&workerId=
//   POST   /api/solicitudes
//   PATCH  /api/solicitudes/:approvalId
//   POST   /api/v1/marcas/lote                       (sincronización de la app)
//   GET    /api/v1/sincronizacion/configuracion      (sincronización de la app)
//   GET    /api/usuarios?siteId=&capatazId=
//   POST   /api/usuarios
//   PATCH  /api/usuarios/:id                         (asignar capataz, editar)
//   POST   /api/v1/usuarios
//   PATCH  /api/v1/usuarios/:id
//   GET    /docs                                     (Swagger UI)
//   GET    /openapi.json                             (especificación OpenAPI)
// ---------------------------------------------------------------------------

import http from 'node:http';
import { aplicarCors, enviarJson, enviarHtml, enviarSinContenido, leerJson, ErrorHttp } from './http.js';
import { especificacionOpenAPI, htmlSwagger } from './openapi.js';
import { limpiarDatosDemo, sembrarUsuarios } from './seed.js';
import { obtenerSalud } from './rutas/salud.js';
import { obtenerFaena, guardarFaena } from './rutas/faenas.js';
import { listarAsistencias, crearAsistencia } from './rutas/asistencias.js';
import { listarSolicitudes, crearSolicitud, decidirSolicitud } from './rutas/solicitudes.js';
import { listarUsuarios, crearUsuario, actualizarUsuario, obtenerUsuario } from './rutas/usuarios.js';
import { enviarLote, obtenerConfiguracion } from './rutas/sincronizacion.js';

const PUERTO = Number(process.env.PORT || 8080);

/**
 * Decide qué función atender según método + path.
 * Devuelve { estado, cuerpo } o lanza ErrorHttp.
 */
async function despachar(req) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const partes = url.pathname.split('/').filter(Boolean); // ['api','faenas','X']
  const metodo = req.method;

  // --- Documentación -----------------------------------------------------
  // Se aceptan con y sin el prefijo /api porque mucha gente escribe
  // /api/docs (la base de datos sí vive bajo /api, pero Swagger no).
  const esDocs =
    url.pathname === '/docs' || url.pathname === '/docs/' ||
    url.pathname === '/api/docs' || url.pathname === '/api/docs/';
  if (metodo === 'GET' && esDocs) {
    return { estado: 200, cuerpo: htmlSwagger(), tipo: 'html' };
  }
  const esOpenapi = url.pathname === '/openapi.json' || url.pathname === '/api/openapi.json';
  if (metodo === 'GET' && esOpenapi) {
    return { estado: 200, cuerpo: especificacionOpenAPI };
  }

  // --- Salud -------------------------------------------------------------
  if (metodo === 'GET' && partes.length === 2 && partes[1] === 'health') {
    return obtenerSalud();
  }

  // --- Faenas ------------------------------------------------------------
  if (partes[1] === 'faenas' && partes.length === 3) {
    const siteId = decodeURIComponent(partes[2]);
    if (metodo === 'GET') return obtenerFaena(siteId);
    if (metodo === 'PUT') return guardarFaena(siteId, await leerJson(req));
  }

  // --- Asistencias -------------------------------------------------------
  if (partes[1] === 'asistencias' && partes.length === 2) {
    if (metodo === 'GET') {
      return listarAsistencias({
        siteId: url.searchParams.get('siteId'),
        workerId: url.searchParams.get('workerId')
      });
    }
    if (metodo === 'POST') return crearAsistencia(await leerJson(req));
  }

  // --- Solicitudes de horas extra ---------------------------------------
  if (partes[1] === 'solicitudes' && partes.length === 2) {
    if (metodo === 'GET') {
      return listarSolicitudes({
        siteId: url.searchParams.get('siteId'),
        workerId: url.searchParams.get('workerId')
      });
    }
    if (metodo === 'POST') return crearSolicitud(await leerJson(req));
  }

  if (metodo === 'PATCH' && partes[1] === 'solicitudes' && partes.length === 3) {
    const approvalId = decodeURIComponent(partes[2]);
    return decidirSolicitud(approvalId, await leerJson(req));
  }

  // --- Sincronización de la app Android (Retrofit v1) --------------------
  // La app envía las marcas en lote y descarga la configuración de la faena.
  if (partes[1] === 'v1' && partes[2] === 'marcas' && partes[3] === 'lote' && metodo === 'POST') {
    return enviarLote(await leerJson(req));
  }

  if (
    metodo === 'GET' &&
    partes[1] === 'v1' &&
    partes[2] === 'sincronizacion' &&
    partes[3] === 'configuracion'
  ) {
    return obtenerConfiguracion();
  }

  // --- Usuarios ----------------------------------------------------------
  if (partes[1] === 'usuarios' && partes.length === 2) {
    if (metodo === 'GET') {
      return listarUsuarios({
        siteId: url.searchParams.get('siteId'),
        capatazId: url.searchParams.get('capatazId')
      });
    }
    if (metodo === 'POST') return crearUsuario(await leerJson(req));
  }

  if (partes[1] === 'usuarios' && partes.length === 3) {
    const usuarioId = decodeURIComponent(partes[2]);
    if (metodo === 'GET') return obtenerUsuario(usuarioId);
    if (metodo === 'PATCH') return actualizarUsuario(usuarioId, await leerJson(req));
  }

  if (metodo === 'POST' && partes[1] === 'v1' && partes[2] === 'usuarios' && partes.length === 3) {
    return crearUsuario(await leerJson(req));
  }

  if (metodo === 'PATCH' && partes[1] === 'v1' && partes[2] === 'usuarios' && partes.length === 4) {
    return actualizarUsuario(decodeURIComponent(partes[3]), await leerJson(req));
  }

  throw new ErrorHttp(404, `Ruta no encontrada: ${metodo} ${url.pathname}`);
}

const servidor = http.createServer(async (req, res) => {
  aplicarCors(res);

  // El navegador manda OPTIONS antes de POST/PUT/PATCH con JSON.
  if (req.method === 'OPTIONS') return enviarSinContenido(res);

  try {
    const { estado, cuerpo, tipo } = await despachar(req);
    if (tipo === 'html') {
      enviarHtml(res, estado, cuerpo);
    } else {
      enviarJson(res, estado, cuerpo);
    }
  } catch (error) {
    if (error instanceof ErrorHttp) {
      enviarJson(res, error.estado, { error: error.message });
      return;
    }

    // Error inesperado: se registra en el log y se devuelve 500 sin filtrar
    // detalles internos al cliente.
    console.error('[error interno]', error);
    enviarJson(res, 500, { error: 'Error interno del servidor' });
  }
});

servidor.listen(PUERTO, () => {
  console.log(`SmartVolt API escuchando en http://localhost:${PUERTO}`);
  console.log(`Documentación Swagger: http://localhost:${PUERTO}/docs`);
  console.log(`Especificación OpenAPI: http://localhost:${PUERTO}/openapi.json`);

  // Datos base reales: limpia la antigua demo y asegura usuarios iniciales.
  limpiarDatosDemo();
  const total = sembrarUsuarios();
  console.log(`Usuarios disponibles en la base: ${total}`);
});

// Cierre ordenado: Docker manda SIGTERM al detener el contenedor.
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, () => {
    console.log(`\nCerrando por ${senal}...`);
    servidor.close(() => process.exit(0));
  });
}
