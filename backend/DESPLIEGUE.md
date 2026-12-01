# Despliegue del microservicio SmartVolt API

Backend propio: **Node.js 24 + SQLite**, sin dependencias externas.
Contrato: [`../docs/api-rest.md`](../docs/api-rest.md).

## 1. Local

Requisito: Node.js 22.5 o superior.

```powershell
cd backend
node src/server.js
```

API: `http://localhost:8080` · Base: `backend/data/smartvolt.db`.

Para datos demo:

```powershell
$env:SEED_DEMO = 'true'
node src/server.js
```

Prueba:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod -Method Post http://localhost:8080/api/demo/seed
Invoke-RestMethod http://localhost:8080/api/asistencias
```

## 2. Docker

Requisito: Docker Desktop **abierto y corriendo**.

Desde la raíz del repositorio:

```powershell
docker compose up --build -d
Invoke-RestMethod http://localhost:8080/api/health
docker compose logs -f api
docker compose down
```

La base vive en el volumen `smartvolt-data` montado en `/data`.
Si el daemon está apagado verás `failed to connect to the docker API`.

## 3. Render (`render.yaml`)

1. Subir el repositorio a GitHub (rama `aaaa`).
2. Entrar a <https://dashboard.render.com> con la cuenta de GitHub.
3. **New + → Blueprint** → elegir el repositorio `Camila-duoc/smartvolt` y la
   rama `aaaa`. Render detecta `render.yaml` y muestra el servicio
   `ms-smartvolt` (Docker `backend/Dockerfile`, health check `/api/health`,
   disco `ms-smartvolt-data` en `/data`).
4. **Apply** y esperar el primer build (5-10 min: instala Node y copia el código).
5. Copiar la URL pública, con la forma `https://ms-smartvolt.onrender.com`
   (Render agrega un sufijo solo si el nombre ya está ocupado).
6. Comprobar en el navegador `https://TU-URL/api/health` → `{"status":"ok"}` y
   `https://TU-URL/api/faenas/FAENA-DEMO-01` → la faena sembrada.

Notas:
- El disco persistente requiere plan pago (`starter`). En plan gratuito se
  puede quitar el bloque `disk:` y dejar `SEED_DEMO=true`: la API funciona
  igual, pero los datos se reinician en cada deploy o reinicio por inactividad.
- El puerto lo inyecta Render en `PORT`; el backend ya lo lee.
- `SEED_DEMO=true` solo inserta datos si la base está vacía, así que es seguro
  dejarlo activo entre despliegues.
- Render sirve HTTPS por defecto, que es lo que exige Android para tráfico no
  local (sin `usesCleartextTraffic`).

## 4. Railway (`railway.json`)

1. **New Project → Deploy from GitHub repo**.
2. Agregar un **Volume** montado en `/data`.
3. Variables: `DB_PATH=/data/smartvolt.db`, `SEED_DEMO=true` (o `false`).
4. Generar dominio público en **Settings → Networking**.

## 5. Vercel: por qué no

Vercel ejecuta funciones serverless y sitios estáticos; no corre contenedores
Docker arbitrarios ni un proceso Node persistente con SQLite, y no ofrece
volumen persistente. Para Vercel habría que reescribir el backend como
funciones y mover los datos a Postgres (por ejemplo Neon). Con este backend,
la ruta correcta es Render, Railway, Fly.io o un VPS.

## 6. Conectar la app Android

La URL del backend llega a `BuildConfig.API_BASE_URL` por la propiedad Gradle
`SMARTVOLT_API_URL` (definida en `app/build.gradle.kts`). Sin la propiedad se
usan los valores por defecto: debug `http://10.0.2.2:8080/` y release
`https://api.smartvolt.invalid/`.

Backend local (emulador → PC):

```powershell
gradle :app:assembleCampoDebug
```

Backend en Render (APK de entrega):

```powershell
gradle :app:assembleCampoRelease -PSMARTVOLT_API_URL=https://TU-URL.onrender.com/
```

Teléfono físico en la misma red: `-PSMARTVOLT_API_URL=http://IP_DEL_PC:8080/`
(el APK `campo` usa sensores reales y el backend de verdad).
