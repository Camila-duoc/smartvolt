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

El backend crea las tablas, la faena `F01` y los usuarios base (`ADM-0001`,
`CAP-0001`, `OP-0001`) en cada arranque, sin duplicarlos.

Prueba:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod http://localhost:8080/api/usuarios?siteId=F01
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

1. Subir el repositorio a GitHub (rama `SmartVolt_definitivo`).
2. Entrar a <https://dashboard.render.com> con la cuenta de GitHub.
3. **New + → Blueprint** → elegir el repositorio `Camila-duoc/smartvolt` y la
   rama `SmartVolt_definitivo`. Render detecta `render.yaml` y muestra el servicio
   `ms-smartvolt` (Docker `backend/Dockerfile`, health check `/api/health`,
   disco `ms-smartvolt-data` en `/data`).
4. **Apply** y esperar el primer build (5-10 min: instala Node y copia el código).
5. Copiar la URL pública, con la forma `https://ms-smartvolt.onrender.com`
   (Render agrega un sufijo solo si el nombre ya está ocupado).
6. Comprobar en el navegador `https://TU-URL/api/health` → `{"status":"ok"}` y
   `https://TU-URL/api/faenas/F01` → la faena sembrada.

Notas:
- Si el repositorio no aparece en la lista al crear el Blueprint, la GitHub App
  de Render no tiene permiso sobre él: **Account Settings → GitHub →
  Configure account** → marcar `Camila-duoc/smartvolt` → guardar y volver a
  intentar. Es el motivo más común de "no me deja seleccionar el repositorio".
- El disco persistente requiere plan pago (`starter`). En plan gratuito se
  puede quitar el bloque `disk:`: la API funciona igual, pero los datos se
  reinician en cada deploy o reinicio por inactividad.
- El puerto lo inyecta Render en `PORT`; el backend ya lo lee.
- La siembra de faena y usuarios base es idempotente, así que es seguro dejarla
  activa entre despliegues.
- Render sirve HTTPS por defecto, que es lo que exige Android para tráfico no
  local (sin `usesCleartextTraffic`).

## 4. Railway (`railway.json`) — ruta recomendada

Railway construye la imagen desde `backend/Dockerfile` sin subir nada a un
registry: lee el repositorio y el `railway.json` de la raíz.

1. Entrar a <https://railway.app> e iniciar sesión con GitHub.
2. **New Project → Deploy from GitHub repo** → autorizar la GitHub App si la
   pide (es el mismo permiso que Render: sin eso el repo no aparece) →
   elegir `Camila-duoc/smartvolt` y la rama conectada (en este repo,
   `SmartVolt_definitivo`).
3. Dejar el **Root Directory VACÍO** (raíz del repo). Si se pone `backend`, el
   `dockerfilePath` deja de calzar y el build falla. Railway detecta
   `railway.json` (`builder: DOCKERFILE`, `dockerfilePath: backend/Dockerfile`,
   health check `/api/health`) y empieza a construir solo.
4. **Settings → Volumes → Add Volume** (o clic derecho sobre el servicio →
   *Attach Volume*), tamaño 1 GB, **Mount path: `/data`**. Sin este paso la
   base SQLite se pierde en cada redeploy.
5. **Variables** (pestaña *Variables* → *New Variable*):

   | Variable | Valor |
   |---|---|
   | `DB_PATH` | `/data/smartvolt.db` |

   `PORT` lo inyecta Railway automáticamente y el backend ya lo lee con
   `process.env.PORT`; no hay que crearla.
6. **Settings → Networking → Generate Domain** para obtener la URL pública
   `https://ms-smartvolt-production-7ba1a950.up.railway.app` (Railway agrega sufijos).
7. Abrir `https://TU-URL/api/health` → `{"status":"ok"}` y
   `https://TU-URL/api/usuarios?siteId=F01` → los usuarios con su `codigo`.

Notas específicas de Railway:
- **No poner `VOLUME ["/data"]` en el Dockerfile**: Railway lo rechaza en la
  validación del build (*"docker VOLUME ... is not supported, use Railway
  Volumes"*). El disco se crea en el panel (paso 4), no en la imagen.
- El volumen y los servicios los cobra por uso (plan Hobby, ~5 USD/mes); la
  prueba inicial de 5 USD alcanza para varios días de demo.
- Si el contenedor arranca pero responde 502, revisar *Deploy Logs*: casi
  siempre es el volumen montado en otra ruta (debe ser exactamente `/data`).
- El `ENTRYPOINT` de la imagen ajusta el dueño de `/data` antes de bajar
  privilegios, así que el volumen puede llegar como `root` sin romper SQLite.
- Cada `git push` a la rama conectada (configurada en Settings → Source)
  redespliega automáticamente (solo se vigilan `backend/**` y `railway.json`
  por los `watchPatterns`).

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
