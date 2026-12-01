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

1. Subir el repositorio a GitHub.
2. Render → **New → Blueprint** → elegir el repo y la rama.
3. Render crea `smartvolt-api` con Dockerfile `backend/Dockerfile`, health
   check `/api/health` y disco persistente en `/data` (plan `starter`).
4. Copiar la URL pública asignada.

Notas:
- El disco persistente requiere plan pago. En plan gratuito se puede quitar el
  bloque `disk:` y usar `SEED_DEMO=true`; los datos se reinician en cada deploy.
- El puerto lo inyecta Render en `PORT`; el backend ya lo lee.

## 4. Railway (`railway.json`)

1. **New Project → Deploy from GitHub repo**.
2. Agregar un **Volume** montado en `/data`.
3. Variables: `DB_PATH=/data/smartvolt.db`, `SEED_DEMO=false` (o `true`).
4. Generar dominio público en **Settings → Networking**.

## 5. Vercel: por qué no

Vercel ejecuta funciones serverless y sitios estáticos; no corre contenedores
Docker arbitrarios ni un proceso Node persistente con SQLite, y no ofrece
volumen persistente. Para Vercel habría que reescribir el backend como
funciones y mover los datos a Postgres (por ejemplo Neon). Con este backend,
la ruta correcta es Render, Railway, Fly.io o un VPS.

## 6. Conectar la app Android

La URL llega a `BuildConfig.API_BASE_URL` por la propiedad Gradle
`smartvoltApiUrl`.

Debug (emulador → PC):

```properties
smartvoltApiUrl=http://10.0.2.2:8080/
```

Release:

```powershell
.\gradlew.bat assembleRelease -PsmartvoltApiUrl=https://TU-URL-PUBLICA/
```

Teléfono físico en la misma red: `http://IP_DEL_PC:8080/`.
