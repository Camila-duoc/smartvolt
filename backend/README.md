# SmartVolt API (microservicio propio)

Backend REST en **Node.js 24 + SQLite**, sin frameworks ni dependencias externas.
Implementa el contrato que consume la app Android: faenas, asistencias y
solicitudes de horas extra.

Contrato HTTP completo: [`../docs/api-rest.md`](../docs/api-rest.md).

## Por qué sin Express

El servicio son ~10 endpoints y una sola tabla por recurso. Usar `node:http`,
`node:sqlite` y funciones pequeñas hace el arranque instantáneo, evita
`npm install` y deja el código fácil de leer y comentar. Si más adelante crece,
se puede migrar a Fastify/Express sin cambiar el contrato.

## Estructura y responsabilidades

```
backend/
  src/
    server.js        Arranque, ruteo y manejo central de errores.
    http.js          JSON, CORS, lectura del body y ErrorHttp.
    db.js            Conexión SQLite, esquema, faena por defecto y mappers.
    validacion.js    Reglas de entrada por recurso (400 si algo falta).
    seed.js          Datos demo de noviembre 2026.
    rutas/
      salud.js       GET /api/health
      faenas.js      GET/PUT /api/faenas/{siteId}
      asistencias.js GET/POST /api/asistencias
      solicitudes.js GET/POST/PATCH /api/solicitudes
      demo.js        POST /api/demo/seed
  Dockerfile         Imagen de producción (Node 24 Alpine, usuario no root).
```

Cada archivo tiene comentarios que explican **qué hace y por qué**, no sólo el
nombre de la función.

## Ejecutar en local

Requisito: Node.js 22.5 o superior (usa `node:sqlite`).

```powershell
cd backend
node src/server.js
```

La API queda en `http://localhost:8080` y la base en `backend/data/smartvolt.db`.

Con datos demo desde el arranque:

```powershell
$env:SEED_DEMO = 'true'
node src/server.js
```

## Variables de entorno

| Variable    | Por defecto              | Uso                                                        |
|-------------|--------------------------|------------------------------------------------------------|
| `PORT`      | `8080`                   | Puerto HTTP (Render/Railway lo inyectan).                  |
| `DB_PATH`   | `./data/smartvolt.db`    | Archivo SQLite. En la nube: `/data/smartvolt.db`.          |
| `SEED_DEMO` | `false`                  | `true` carga 7 asistencias y 3 solicitudes al arrancar.    |

## Endpoints

| Método | Ruta                              | Descripción                              |
|--------|-----------------------------------|------------------------------------------|
| GET    | `/api/health`                     | Estado del servicio.                     |
| GET    | `/api/faenas/{siteId}`            | Faena por id (404 si no existe).         |
| PUT    | `/api/faenas/{siteId}`            | Crea o reemplaza la faena.               |
| GET    | `/api/asistencias?siteId=&workerId=` | Marcas, más recientes primero.        |
| POST   | `/api/asistencias`                | Crea una marca (409 si el id existe).    |
| GET    | `/api/solicitudes?siteId=&workerId=` | Solicitudes, más recientes primero.   |
| POST   | `/api/solicitudes`                | Crea una solicitud (409 si ya existe).   |
| PATCH  | `/api/solicitudes/{approvalId}`   | Aprueba/rechaza/cancela con nota.        |
| POST   | `/api/demo/seed`                  | Reinicia con datos demo.                 |

Errores: siempre `{"error":"..."}` con 400, 404, 409 o 500.

## Probar rápido

```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod -Method Post http://localhost:8080/api/demo/seed
Invoke-RestMethod http://localhost:8080/api/asistencias
Invoke-RestMethod http://localhost:8080/api/solicitudes
Invoke-RestMethod http://localhost:8080/api/faenas/FAENA-DEMO-01
```

## Docker

Desde la raíz del repositorio (Docker Desktop debe estar abierto):

```powershell
docker compose up --build -d
Invoke-RestMethod http://localhost:8080/api/health
docker compose down
```

## Despliegue

Ver [`DESPLIEGUE.md`](DESPLIEGUE.md): Render (`render.yaml`), Railway
(`railway.json`) y por qué Vercel no sirve para este tipo de servicio.

## Endpoints de sincronización (los usa la app)

| Método | Ruta                                   | Descripción                                          |
|--------|----------------------------------------|------------------------------------------------------|
| POST   | `/api/v1/marcas/lote`                  | Recibe las marcas offline en lote (idempotente).     |
| GET    | `/api/v1/sincronizacion/configuracion` | Devuelve faenas y versión del perímetro para offline. |