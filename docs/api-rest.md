# API REST de SmartVolt

Microservicio propio en **Node.js 24 + SQLite** (sin dependencias externas), en `backend/`.
Se levanta con Docker Compose (o `node src/server.js`) y expone la API en el puerto 8080.
La app Android consume esta API con Retrofit; el login sigue siendo local (correo + PIN)
y el cálculo del reporte se hace en el teléfono.

El **backend Node es el oficial**. `railway.json` y `docker-compose.yml` apuntan a
`backend/Dockerfile`.

## Direcciones

| Uso | URL base |
|---|---|
| Backend en el PC | `http://localhost:8080/` |
| Emulador Android | `http://10.0.2.2:8080/` |
| Teléfono en la misma red | `http://IP_DEL_PC:8080/` |
| Producción (Railway) | `https://ms-smartvolt-production-7ba1a950.up.railway.app/` |
| Swagger UI (producción) | `https://ms-smartvolt-production-7ba1a950.up.railway.app/docs` |

## Endpoints

Todas las rutas de datos cuelgan de `/api`. Las URLs de producción son
`https://ms-smartvolt-production-7ba1a950.up.railway.app/api/...`.

### Salud

`GET /api/health`

```json
{ "status": "ok" }
```

### Faena

`GET /api/faenas/{siteId}`

Devuelve la faena o 404 si no existe. Ejemplo con `siteId = F01`:

```json
{
  "siteId": "F01",
  "name": "Faena Costanera Norte",
  "address": "Costanera Norte, Santiago",
  "latitude": -33.418,
  "longitude": -70.605,
  "radiusMeters": 180,
  "perimeterVersion": 1,
  "active": true
}
```

`PUT /api/faenas/{siteId}`

Guarda o reemplaza la faena. El cuerpo tiene los mismos campos. Devuelve la faena
guardada. La versión del perímetro nunca retrocede: si llega una versión menor,
se conserva la guardada para no invalidar geocercas ya descargadas.

### Asistencias

`GET /api/asistencias?siteId=F01&workerId=alisson`

Los dos parámetros son opcionales. Sin filtros devuelve todas las marcas, ordenadas
por `timestampMillis` de mayor a menor.

```json
[
  {
    "id": "A-01",
    "workerId": "alisson",
    "siteId": "F01",
    "timestampMillis": 1793865600000,
    "type": "IN",
    "latitude": -33.418,
    "longitude": -70.605,
    "accuracyMeters": 5.0,
    "beaconId": "BEACON-01",
    "rssi": -60,
    "mockSignal": false,
    "syncState": "SYNCED",
    "estado": "VALIDA",
    "motivo": "",
    "hashPrevio": "GENESIS",
    "hash": "a1b2..."
  }
]
```

`POST /api/asistencias`

Crea una marca. El `id` lo genera la app. Si el id ya existe, responde 409.

### Solicitudes de horas extra

`GET /api/solicitudes?siteId=F01&workerId=alisson`

Los dos parámetros son opcionales. Devuelve las solicitudes ordenadas por
`createdAtMillis` de mayor a menor.

```json
[
  {
    "approvalId": "OT-01",
    "workerId": "alisson",
    "siteId": "F01",
    "dateMillis": 1793836800000,
    "authorizedStartMillis": 1793901600000,
    "authorizedEndMillis": 1793908800000,
    "approverRole": "ADMIN",
    "approverId": "camila_cerda@gmail.com",
    "status": "APROBADA",
    "reason": "Apoyo en cierre de turno",
    "decisionNote": "Aprobada",
    "createdAtMillis": 1793912400000
  }
]
```

`POST /api/solicitudes`

Crea una solicitud. El `approvalId` lo genera la app.

`PATCH /api/solicitudes/{approvalId}`

```json
{
  "status": "APROBADA",
  "approverId": "camila_cerda@gmail.com",
  "decisionNote": "Aprobada"
}
```

Estados permitidos: `PENDIENTE`, `APROBADA`, `RECHAZADA`, `CANCELADA`.

### Usuarios

Cada usuario tiene dos identificadores:

- `id`: correo o nombre de usuario. **Es el que se usa para iniciar sesión** (local en la app).
- `codigo`: ID secuencial generado por el servidor (`ADM-0001`, `CAP-0001`, `OP-0001`,
  `OP-0002`, ...). Es solo informativo y queda guardado en la base; **no** se usa para login.
- `capatazId`: correo/usuario del capataz al que está asignado un operario (cuadrilla).
  `null` si no está asignado.

`GET /api/usuarios?siteId=F01&capatazId=cristopher`

Ambos filtros son opcionales. `capatazId` devuelve la cuadrilla de ese capataz.
Ejemplo de un usuario:

```json
{
  "id": "alisson",
  "codigo": "OP-0001",
  "nombre": "Alisson",
  "rol": "OPERARIO",
  "faenaId": "F01",
  "frenteId": "F01-A",
  "capatazId": "cristopher",
  "deviceId": "DEV-OPERARIO",
  "pin": "1357",
  "active": true
}
```

`GET /api/usuarios/{id}`

Devuelve un usuario por su correo/usuario, o 404.

`POST /api/usuarios`

Crea un capataz u operario. El servidor asigna el `codigo` secuencial; el cliente
no lo elige. `id` se guarda en minúsculas.

```json
{
  "id": "juan.perez@gmail.com",
  "nombre": "Juan Pérez",
  "rol": "OPERARIO",
  "faenaId": "F01",
  "frenteId": "F01-A",
  "capatazId": "cristopher",
  "deviceId": "DEV-OPERARIO",
  "pin": "1357"
}
```

`PATCH /api/usuarios/{id}`

Edita datos del usuario. Es la ruta que usa el administrador para **asignar un
operario a un capataz**:

```json
{ "capatazId": "cristopher" }
```

Para quitar la asignación:

```json
{ "capatazId": null }
```

Solo los `OPERARIO` se pueden asignar a un capataz, y el capataz debe existir,
tener rol `CAPATAZ` y pertenecer a la misma faena. También se pueden editar
`nombre`, `frenteId`, `pin` y `active`.

Alias para la app Android (Retrofit): `POST /api/v1/usuarios` y
`PATCH /api/v1/usuarios/{id}`.

### Sincronización de la app Android (Retrofit)

Endpoints que consume la app desde
`app/src/main/java/cl/smartvolt/asistencia/data/remote/Api.kt`.

#### `POST /api/v1/marcas/lote`

La app envía las marcas pendientes en un solo request.

```json
{
  "deviceId": "DEV-001",
  "marcas": [
    {
      "id": "9f1c-...",
      "usuarioId": "alisson",
      "faenaId": "F01",
      "tipo": "IN",
      "lat": -33.418,
      "lon": -70.605,
      "accuracy": 5.0,
      "timestampUtc": 1793836800000,
      "estadoCliente": "VALIDA",
      "motivo": "",
      "hashPrevio": "GENESIS",
      "hash": "a1b2...",
      "elapsedRealtimeMs": 0,
      "lecturas": [{ "uuid": "BEACON-01", "rssiPromedio": -60, "muestras": 4 }]
    }
  ]
}
```

Respuesta:

```json
{
  "resultados": [
    { "id": "9f1c-...", "aceptada": true, "estadoServidor": "ENVIADA" }
  ]
}
```

Es **idempotente**: si la marca ya existe (mismo `id`), se responde `aceptada: true`
en vez de 409, para que un reintento de WorkManager no marque la marca como fallida.

#### `GET /api/v1/sincronizacion/configuracion?desde=`

La app descarga faenas, frentes, beacons y usuarios para operar offline. Cada
usuario incluye `codigo` y `capatazId`.

```json
{
  "faenas": [
    {
      "id": "F01",
      "nombre": "Faena Costanera Norte",
      "tipoPerimetro": "CIRCULO",
      "centroLat": -33.418,
      "centroLon": -70.605,
      "radioM": 180
    }
  ],
  "frentes": [
    { "id": "F01-A", "faenaId": "F01", "nombre": "Frente A" }
  ],
  "beacons": [],
  "usuarios": [
    {
      "id": "alisson",
      "codigo": "OP-0001",
      "nombre": "Alisson",
      "rol": "OPERARIO",
      "faenaId": "F01",
      "frenteId": "F01-A",
      "capatazId": "cristopher",
      "deviceId": "DEV-OPERARIO",
      "pin": "1357",
      "active": true
    }
  ],
  "version": 1
}
```

### Documentación interactiva

- `GET /docs` → Swagger UI
- `GET /openapi.json` → especificación OpenAPI 3.0

## Errores

Los errores devuelven un JSON simple:

```json
{ "error": "La faena no existe" }
```

Códigos usados: 400 para datos inválidos, 404 para recurso inexistente, 409 para
duplicados y 500 para fallos internos.

## Consumo desde la app Android

La URL base está en `BuildConfig.API_BASE_URL` y se configura con la propiedad
Gradle `SMARTVOLT_API_URL` (si no se indica, debug usa
`http://10.0.2.2:8080/` y release `https://api.smartvolt.invalid/`):

```powershell
# Emulador con backend local (por defecto en debug)
gradle :app:assembleCampoDebug

# Teléfono físico en la misma red del PC
gradle :app:assembleCampoDebug -PSMARTVOLT_API_URL=http://192.168.1.36:8080/

# Release contra Railway
gradle :app:assembleCampoRelease -PSMARTVOLT_API_URL=https://ms-smartvolt-production-7ba1a950.up.railway.app/
```

En debug se permite HTTP local mediante `app/src/debug/AndroidManifest.xml`.
Para la demo, el manifiesto principal también permite HTTP, así que el APK firmado
puede apuntar a `http://IP_DEL_PC:8080/`. En producción se recomienda volver a
`usesCleartextTraffic=false`.

### Probar contra el backend local

```powershell
# Opción 1: Docker (construye backend/Dockerfile)
docker compose up --build -d

# Opción 2: Node directo (requiere Node 22.5+)
cd backend
node src/server.js
```

En otra terminal, verificar la salud y listar usuarios:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod http://localhost:8080/api/usuarios?siteId=F01
```

Luego instalar el APK en el emulador:

```powershell
adb install -r app\build\outputs\apk\campo\debug\app-campo-debug.apk
```

## Despliegue en Railway

1. Hacer commit y push a la rama conectada al servicio de Railway.
2. Railway usará `railway.json` → `backend/Dockerfile`.
3. Esperar el healthcheck en `/api/health`.
4. Verificar los endpoints nuevos:

```powershell
Invoke-RestMethod https://ms-smartvolt-production-7ba1a950.up.railway.app/api/usuarios?siteId=F01
Invoke-RestMethod https://ms-smartvolt-production-7ba1a950.up.railway.app/openapi.json
```

> Importante: el servicio debe tener un volumen persistente montado en `/data`
> (variable `DB_PATH=/data/smartvolt.db`). Si no, la base se pierde en cada redeploy.

## Base de datos

SQLite, archivo `smartvolt.db`. En Docker/Railway queda en el volumen `/data`.
Las tablas son:

- `faenas`
- `frentes`
- `beacons`
- `usuarios` (con `codigo` secuencial y `capataz_id`)
- `asistencias`
- `lecturas_ble`
- `solicitudes_horas_extra`

El backend crea las tablas al arrancar, migra columnas faltantes y rellena el
`codigo` de los usuarios antiguos. También asegura los usuarios base
(`ADM-0001`, `CAP-0001`, `OP-0001`) y la faena `F01`.

## API externa pública (consumida por la app)

La app consume **Open-Meteo** con Retrofit para mostrar el clima de la faena:

`GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`

No requiere clave. Es independiente del microservicio propio: si falla, la app
sigue funcionando y solo muestra un aviso en la tarjeta de clima.
