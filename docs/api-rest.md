# API REST de SmartVolt

Microservicio propio en **Node.js 24 + SQLite** (sin dependencias externas), en `backend/`.
Se levanta con Docker Compose (o `node src/server.js`) y expone
la API en el puerto 8080. La app Android consume esta API con Retrofit. El login sigue
siendo local y el cálculo del reporte se hace en el teléfono.

## Direcciones

| Uso | URL base |
|---|---|
| Backend en el PC | `http://localhost:8080/` |
| Emulador Android | `http://10.0.2.2:8080/` |
| Teléfono en la misma red | `http://IP_DEL_PC:8080/` |
| Producción | La URL que entrega Render o Railway |

## Endpoints

### Salud

`GET /api/health`

```json
{ "status": "ok" }
```

### Faena

`GET /api/faenas/{siteId}`

Devuelve la faena o 404 si no existe.

```json
{
  "siteId": "FAENA-DEMO-01",
  "name": "Faena Andes",
  "address": "Camino a Farellones km 12, Lo Barnechea",
  "latitude": -33.35,
  "longitude": -70.52,
  "radiusMeters": 300,
  "perimeterVersion": 1,
  "active": true
}
```

`PUT /api/faenas/{siteId}`

Guarda o reemplaza la faena. El cuerpo tiene los mismos campos. Devuelve la faena
guardada. Si ya existía, el backend conserva o incrementa `perimeterVersion` según
lo que venga en el cuerpo.

### Asistencias

`GET /api/asistencias?siteId=FAENA-DEMO-01&workerId=OP-001`

Los dos parámetros son opcionales. Sin filtros devuelve todas las marcas, ordenadas
por `timestampMillis` de mayor a menor.

```json
[
  {
    "id": "A-01",
    "workerId": "OP-001",
    "siteId": "FAENA-DEMO-01",
    "timestampMillis": 1793865600000,
    "type": "CHECK_IN",
    "latitude": -33.35,
    "longitude": -70.52,
    "accuracyMeters": 5.0,
    "beaconId": "BEACON-01",
    "rssi": -60,
    "mockSignal": false,
    "syncState": "SYNCED"
  }
]
```

`POST /api/asistencias`

Crea una marca. El `id` lo genera la app. Si el id ya existe, responde 409.

### Solicitudes de horas extra

`GET /api/solicitudes?siteId=FAENA-DEMO-01&workerId=OP-001`

Los dos parámetros son opcionales. Devuelve las solicitudes ordenadas por
`createdAtMillis` de mayor a menor.

```json
[
  {
    "approvalId": "OT-01",
    "workerId": "OP-001",
    "siteId": "FAENA-DEMO-01",
    "dateMillis": 1793836800000,
    "authorizedStartMillis": 1793901600000,
    "authorizedEndMillis": 1793908800000,
    "approverRole": "ADMIN",
    "approverId": "ADM-003",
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
  "approverId": "ADM-003",
  "decisionNote": "Aprobada"
}
```

Estados permitidos: `PENDIENTE`, `APROBADA`, `RECHAZADA`, `CANCELADA`.

### Datos de demostración

`POST /api/demo/seed`

Borra las asistencias y solicitudes actuales y carga datos de ejemplo para noviembre
de 2026. Sirve para probar el registro del mes sin tener que marcar con GPS y baliza.

```json
{ "asistencias": 7, "solicitudes": 3 }
```

## Errores

Los errores devuelven un JSON simple:

```json
{ "error": "La faena no existe" }
```

Códigos usados: 400 para datos inválidos, 404 para recurso inexistente, 409 para
duplicados y 500 para fallos internos.

## Consumo desde la app Android

La app usa Retrofit 2.11 con Gson. La URL base está en `BuildConfig.API_BASE_URL` y se
configura con la propiedad Gradle `SMARTVOLT_API_URL` (si no se indica, debug usa
`http://10.0.2.2:8080/` y release `https://api.smartvolt.invalid/`):

```powershell
# Por defecto en debug: http://10.0.2.2:8080/
gradle :app:assembleCampoDebug

# Teléfono físico en la misma red del PC
gradle :app:assembleCampoDebug -PSMARTVOLT_API_URL=http://192.168.1.36:8080/

# Release contra Render (HTTPS)
gradle :app:assembleCampoRelease -PSMARTVOLT_API_URL=https://ms-smartvolt.onrender.com/
```

El servicio en Render se llama `ms-smartvolt`, así que su URL es
`https://ms-smartvolt.onrender.com/` (Render agrega un sufijo si el nombre ya está ocupado).
En debug se permite HTTP local mediante `app/src/debug/AndroidManifest.xml`.
Para la demo, el manifiesto principal también permite HTTP, así que el APK firmado puede apuntar
a `http://IP_DEL_PC:8080/`. En producción se recomienda volver a `usesCleartextTraffic=false`.

### Probar contra el backend local

```powershell
# Opción 1: Docker (construye backend/Dockerfile)
docker compose up --build -d

# Opción 2: Node directo (requiere Node 22.5+)
cd backend
node src/server.js
```

En otra terminal, verificar la salud y sembrar los datos de demostración:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod -Method Post http://localhost:8080/api/demo/seed
```

Luego instalar el APK en el emulador:

```powershell
adb install -r app\build\outputs\apk\campo\debug\app-campo-debug.apk
```

La app abre en `http://10.0.2.2:8080/` y las pantallas muestran indicador de carga, error de
red y botón de reintento si el backend no responde. Para un teléfono físico se reemplaza la
URL con la IP del PC y ambos equipos deben estar en la misma red.

### Probar contra la URL publicada

```powershell
gradle :app:assembleCampoRelease -PSMARTVOLT_API_URL=https://ms-smartvolt.onrender.com/
```

El APK firmado queda en `app/build/outputs/apk/campo/release/app-campo-release.apk`.

## Base de datos

SQLite, archivo `smartvolt.db`. En Docker queda en el volumen `/data`. Las tablas son:

- `faenas`
- `asistencias`
- `solicitudes_horas_extra`

El backend crea las tablas al arrancar y siembra la faena por defecto si no existe.
Con `SEED_DEMO=true` también carga las marcas y solicitudes de ejemplo.

## Sincronización de la app Android (Retrofit)

Endpoints que consume la app desde `app/src/main/java/cl/smartvolt/asistencia/data/remote/Api.kt`.
Traducen el modelo offline (marcas guardadas en Room) al modelo del servidor.

### `POST /api/v1/marcas/lote`

La app envía las marcas pendientes en un solo request.

```json
{
  "deviceId": "DEV-001",
  "marcas": [
    {
      "id": "9f1c-...",
      "usuarioId": "OP-001",
      "faenaId": "FAENA-DEMO-01",
      "tipo": "CHECK_IN",
      "lat": -33.3501,
      "lon": -70.5202,
      "accuracy": 5.0,
      "timestampUtc": 1793836800000,
      "estadoCliente": "VALIDA",
      "motivo": "",
      "hashPrevio": "GENESIS",
      "hash": "a1b2...",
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

### `GET /api/v1/sincronizacion/configuracion?desde=`

La app descarga la configuración para operar offline. En este backend solo existe
la entidad `faenas`, por lo que `frentes`, `beacons` y `usuarios` viajan vacíos.

```json
{
  "faenas": [
    {
      "id": "FAENA-DEMO-01",
      "nombre": "Faena Andes",
      "tipoPerimetro": "CIRCULO",
      "centroLat": -33.35,
      "centroLon": -70.52,
      "radioM": 300
    }
  ],
  "frentes": [],
  "beacons": [],
  "usuarios": [],
  "version": 1
}
```

## API externa pública (consumida por la app)

La app consume **Open-Meteo** con Retrofit para mostrar el clima de la faena:

`GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`

No requiere clave. Es independiente del microservicio propio: si falla, la app
sigue funcionando y solo muestra un aviso en la tarjeta de clima.