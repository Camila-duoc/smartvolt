# SmartVolt API (microservicio propio)

Backend REST en **Node.js 24 + SQLite**, sin frameworks ni dependencias externas.
Implementa el contrato que consume la app Android: faenas, usuarios (con ID
secuencial y cuadrilla), asistencias y solicitudes de horas extra.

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
    seed.js          Faena, frentes y usuarios base (idempotente).
    rutas/
      salud.js       GET /api/health
      faenas.js      GET/PUT /api/faenas/{siteId}
      asistencias.js GET/POST /api/asistencias
      solicitudes.js GET/POST/PATCH /api/solicitudes
      usuarios.js    GET/POST/PATCH /api/usuarios (código secuencial y cuadrilla)
      sincronizacion.js POST /api/v1/marcas/lote y GET .../configuracion
    openapi.js         Especificación OpenAPI y Swagger UI.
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
Al arrancar crea las tablas, la faena `F01` y los usuarios base (`ADM-0001`,
`CAP-0001`, `OP-0001`) sin duplicarlos.

## Variables de entorno

| Variable    | Por defecto              | Uso                                                        |
|-------------|--------------------------|------------------------------------------------------------|
| `PORT`      | `8080`                   | Puerto HTTP (Render/Railway lo inyectan).                  |
| `DB_PATH`   | `./data/smartvolt.db`    | Archivo SQLite. En la nube: `/data/smartvolt.db`.          |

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
| GET    | `/api/usuarios?siteId=&capatazId=` | Usuarios; `capatazId` filtra la cuadrilla. |
| POST   | `/api/usuarios`                   | Crea usuario; el servidor asigna `codigo`. |
| GET    | `/api/usuarios/{id}`              | Usuario por correo/usuario.               |
| PATCH  | `/api/usuarios/{id}`              | Edita o asigna `capatazId` (cuadrilla).   |

Errores: siempre `{"error":"..."}` con 400, 404, 409 o 500.

## Probar rápido

```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod http://localhost:8080/api/usuarios?siteId=F01
Invoke-RestMethod http://localhost:8080/api/asistencias
Invoke-RestMethod http://localhost:8080/api/solicitudes
Invoke-RestMethod http://localhost:8080/api/faenas/F01
```

Asignar el operario `alisson` al capataz `cristopher`:

```powershell
Invoke-RestMethod -Method Patch `
  -Uri http://localhost:8080/api/usuarios/alisson `
  -ContentType 'application/json' `
  -Body '{"capatazId":"cristopher"}'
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