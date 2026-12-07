# Smart-Volt Asistencia 📱

**Smart-Volt** es una aplicación para que los trabajadores de una obra (una
*faena*) marquen su **entrada y salida** desde el teléfono. La app revisa que la
marca se haya hecho en el lugar correcto y guarda todo para que después se pueda
consultar.

La app funciona **sin internet**: guarda los datos en el teléfono y, cuando hay
red, los envía a un servidor. El servidor es opcional para marcar asistencia.

> **¿Es tu primera vez?** No necesitas saber programar para abrir y probar la
> app. Sigue la sección **“Empezar desde cero”**. Si solo quieres ver la API,
> abre el enlace de Swagger que está más abajo.

## Ruta rápida

| Quiero… | Ve a… |
|---|---|
| Probar la app en mi computador | [Empezar desde cero](#empezar-desde-cero) |
| Ver la API y probar endpoints | [Swagger en línea](#el-servidor-backend) |
| Entender qué hace cada rol | [Roles](#quién-puede-hacer-qué) |
| Resolver un problema | [Problemas comunes](#problemas-comunes) |

## ¿Qué hace la app?

- 🔐 **Inicia sesión** con correo o nombre de usuario y un PIN de 4 dígitos.
- 📍 **Marca entrada/salida** usando la ubicación GPS del teléfono.
- 📡 **Revisa balizas Bluetooth** cercanas para confirmar que estás en la faena.
- 🛡️ **Detecta marcas sospechosas** (GPS falso, fuera del perímetro, etc.).
- 🔗 **Protege los registros** con una cadena de hashes: si alguien altera una
  marca, la app lo detecta.
- 📊 **Muestra paneles** para el capataz y la administración.
- 📶 **Sincroniza** los datos con el servidor cuando hay internet.

## Quién puede hacer qué

| Rol | Puede hacer | Pantalla principal |
|---|---|---|
| **Operario** | Marcar entrada/salida, ver su historial y calendario, pedir horas extra | Marcaje |
| **Capataz** | Ver su cuadrilla, revisar marcas y aprobar/rechazar horas extra | Panel de capataz |
| **Supervisor** | Revisar marcas y ver el consolidado de las faenas | Panel de capataz |
| **Administración** | Ver métricas, alertas, exportar reportes y crear usuarios | Panel de administración |

## Lo que necesitas instalar

No necesitas instalar todo. Depende de lo que quieras hacer:

| Herramienta | Para qué sirve | ¿Es obligatoria? |
|---|---|---|
| **Android Studio** | Permite abrir, editar y ejecutar la app Android. Incluye Java y las herramientas de Android. | ✅ Sí, para abrir la app |
| **Android SDK 35** | Son las piezas de Android que usa la app. Android Studio te ofrece instalarlas. | ✅ Sí (Android Studio las instala) |
| **Un emulador o un teléfono Android** | Es donde se ejecuta la app. | ✅ Sí |
| **Git** | Sirve para descargar el proyecto desde GitHub. Si no lo tienes, puedes bajar un ZIP. | ⚪ Opcional |
| **Node.js 22.5 o superior** | Sirve para ejecutar el servidor en tu computador. | ⚪ Solo si quieres el servidor local |
| **Docker Desktop** | Es otra forma de ejecutar el servidor, sin instalar Node. | ⚪ Opcional |
| **Internet** | Para descargar el proyecto, los mapas, el clima y Swagger. | ⚪ A veces |

> **Si solo quieres probar la app:** instala **Android Studio**, crea un
> emulador y listo. No necesitas Node.js ni Docker.

### ¿Qué es cada cosa? (en simple)

- **Android Studio:** el programa donde se abre el proyecto de la app.
- **Emulador:** un teléfono Android falso que funciona dentro del computador.
- **SDK:** las herramientas y librerías que Android necesita para compilar.
- **Gradle:** el “motor” que arma la app. Android Studio lo usa solo; no tienes
  que instalarlo aparte.
- **Node.js:** un programa que permite ejecutar el servidor hecho en JavaScript.
- **Docker:** una caja que ejecuta el servidor ya preparado, sin instalar Node.
- **API:** la “puerta” por donde la app y el servidor conversan.
- **Swagger:** una página web para ver y probar esa API sin escribir código.

## Empezar desde cero

### Paso 1: descargar el proyecto

**Opción A (con Git):**

```bash
git clone https://github.com/Camila-duoc/smartvolt.git
cd smartvolt
```

**Opción B (sin Git):** entra a
<https://github.com/Camila-duoc/smartvolt>, pulsa **Code → Download ZIP** y
descomprime el archivo.

### Paso 2: abrir el proyecto en Android Studio

1. Abre **Android Studio**.
2. Pulsa **Open** (Abrir).
3. Busca la carpeta `smartvolt` y selecciónala.
4. Espera a que termine de cargar. La primera vez puede tardar varios minutos.
   Si aparece un aviso para instalar el **SDK 35**, acepta.

### Paso 3: crear un teléfono virtual (emulador)

Si no tienes un teléfono Android conectado:

1. En Android Studio, abre **Device Manager** (Administrador de dispositivos).
2. Pulsa **Create Virtual Device**.
3. Elige un modelo, por ejemplo **Pixel 7**.
4. Elige una imagen con **API 35** y pulsa **Finish**.
5. Pulsa el botón ▶️ para encender el emulador.

### Paso 4: elegir cómo probar la app

En Android Studio, abre **Build → Select Build Variant** y elige:

| Variante | Cuándo usarla |
|---|---|
| **demoDebug** | Para probar sin servidor y sin hardware. Los sensores y la red son simulados. **Recomendada para la primera vez.** |
| **campoDebug** | Para usar sensores reales y el servidor local en tu computador. |
| **campoRelease** | Para generar el APK final que se instala en un teléfono real. |

### Paso 5: ejecutar

1. Pulsa el botón verde **Run ▶️**.
2. Espera a que la app se instale en el emulador o teléfono.
3. Cuando la app pida permisos de **ubicación**, **Bluetooth** y
   **notificaciones**, acéptalos.

¡Listo! Ya puedes iniciar sesión.

## Entrar a la app

Usa una de estas cuentas de prueba:

| Rol | Correo o usuario | PIN |
|---|---|---|
| Administración | `camila_cerda@gmail.com` | `1234` |
| Capataz | `cristopher` | `2468` |
| Operario | `alisson` | `1357` |

> **Importante:** el **código** `ADM-0001`, `CAP-0001`, `OP-0001`, etc. se
> guarda en la base de datos, pero **no se usa para entrar**. Para iniciar
> sesión se usa el **correo o nombre de usuario** y el PIN.

El operario `alisson` viene asignado a la cuadrilla del capataz `cristopher`.

> Estas claves son de demostración. En un uso real deben cambiarse.

## Cómo se usa (por rol)

### Administración

1. Entra con `camila_cerda@gmail.com` / `1234`.
2. Abre la pestaña **Usuarios**.
3. Escribe el correo del nuevo trabajador, su nombre y un PIN de 4 dígitos.
4. Elige si es **Operario** o **Capataz** y pulsa **Crear usuario**.
5. El sistema le asigna un código automático (`OP-0002`, `CAP-0002`, etc.).
6. Para armar la cuadrilla, en la tarjeta de un operario pulsa el botón del
   capataz y elige a quién pertenece.

### Capataz

1. Entra con `cristopher` / `2468`.
2. En **Mi cuadrilla** verás solo los operarios que la administración te asignó.
3. Revisa las marcas del día y visa las que sean sospechosas.
4. Aprueba o rechaza las solicitudes de horas extra.

### Operario

1. Entra con `alisson` / `1357`.
2. Pulsa **Marcar entrada** al llegar y **Marcar salida** al irte.
3. Revisa tu historial y calendario.
4. Si necesitas, solicita horas extra con fecha, cantidad y motivo.

## El servidor (backend)

El servidor guarda una copia central de los datos y permite que varios teléfonos
compartan la misma información. **No es necesario para marcar asistencia.**

### Opción A: usar el servidor que ya está en línea

Ya hay una versión desplegada en Railway:

```text
https://ms-smartvolt-production-7ba1a950.up.railway.app
```

Puedes abrir:

| Recurso | Enlace |
|---|---|
| Estado del servicio | `https://ms-smartvolt-production-7ba1a950.up.railway.app/api/health` |
| Usuarios | `https://ms-smartvolt-production-7ba1a950.up.railway.app/api/usuarios?siteId=F01` |
| Swagger (probar la API) | `https://ms-smartvolt-production-7ba1a950.up.railway.app/docs` |
| Especificación JSON | `https://ms-smartvolt-production-7ba1a950.up.railway.app/openapi.json` |

> **Swagger vive en `/docs`**, no en `/api/docs`. También aceptamos
> `/api/docs` por comodidad.

> Las rutas de datos empiezan con `/api/`, por ejemplo `/api/usuarios`. La
> documentación (`/docs`) y el archivo OpenAPI (`/openapi.json`) van en la raíz.

Para que una app compilada use este servidor, hay que indicarle la URL al
compilar (ver [Compilar un APK](#compilar-un-apk-para-un-teléfono-real)).

### Opción B: ejecutar el servidor en tu computador

**Con Node.js:**

```powershell
cd smartvolt\backend
node src/server.js
```

**Con Docker** (desde la carpeta principal del proyecto):

```powershell
docker compose up --build -d
```

En ambos casos el servidor queda en:

```text
http://localhost:8080
```

Y Swagger en:

```text
http://localhost:8080/docs
```

Para detener Docker:

```powershell
docker compose down
```

### ¿Qué es Swagger y cómo se usa?

Swagger es una página web que muestra todos los “endpoints” (las acciones que
permite el servidor). Sirve para probar sin instalar Postman:

1. Abre `/docs`.
2. Elige una acción, por ejemplo **GET /api/usuarios**.
3. Pulsa **Try it out**.
4. Completa los campos si es necesario.
5. Pulsa **Execute** y mira la respuesta.

## ¿Dónde queda la información?

Hay dos copias de los datos:

| Lugar | Qué guarda | Cuándo se usa |
|---|---|---|
| **Teléfono (Room)** | Todo lo que la app necesita para funcionar sin internet | Siempre |
| **Servidor (SQLite)** | Copia central de usuarios, marcas y solicitudes | Cuando hay internet |

Si no hay red, la app sigue funcionando y guarda los datos en el teléfono.
Cuando vuelve la conexión, los envía al servidor.

## Problemas comunes

| Problema | Causa probable | Solución |
|---|---|---|
| “No se puede acceder a este sitio” en `localhost:8080` | El servidor no está encendido | Ejecuta `node src/server.js` o `docker compose up -d` |
| Swagger da 404 | El servidor no tiene la versión nueva | Usa `/docs`; si sigue fallando, actualiza/redespliega el servidor |
| Swagger se ve en blanco | El navegador no pudo cargar Swagger desde internet | Revisa tu conexión, desactiva bloqueadores o prueba otro navegador |
| La app no conecta con el servidor local | El emulador usa `10.0.2.2`, no `localhost` | Con el backend local, deja la URL por defecto de `debug` |
| La app no conecta desde un teléfono real | El teléfono y el PC no están en la misma red | Usa la IP del PC, por ejemplo `http://192.168.1.36:8080/` |
| El GPS o Bluetooth no funcionan en el emulador | El emulador no tiene hardware real | Usa la variante **demoDebug** o un teléfono real |
| Error de “SDK not found” | Falta el SDK de Android | Android Studio → **SDK Manager** → instala **Android SDK 35** |
| El ID de usuario se repetía | Era un problema de la versión anterior | Ahora el servidor genera `OP-0002`, `OP-0003`, etc. |
| Las rutas nuevas dan 404 en Railway | El servidor no se ha redesplegado | Haz push de los cambios y espera el redeploy |

## Para quien quiera saber más (técnico)

Esta sección ya es para personas con experiencia en programación.

### Tecnologías

- **Lenguaje:** Kotlin
- **Interfaz:** Jetpack Compose + Material 3
- **Arquitectura:** MVVM
- **Inyección de dependencias:** Hilt
- **Base local:** Room (versión 6)
- **Sincronización:** WorkManager
- **Red:** Retrofit + Kotlinx Serialization
- **Mapas:** Mapbox
- **Ubicación:** Google Play Services Location + `LocationManager`
- **Bluetooth:** BLE / iBeacon
- **Pruebas:** JUnit 4 + kotlinx-coroutines-test
- **Backend:** Node.js 24 + `node:http` + `node:sqlite`
- **Android:** `compileSdk 35`, `minSdk 26`, `targetSdk 35`
- **Java:** 17

### Estructura del proyecto

```text
smartvolt/
├── app/                        # Aplicación Android
│   └── src/main/
│       ├── assets/seed.json    # Usuarios y faena iniciales
│       └── java/cl/smartvolt/asistencia/
│           ├── data/           # Retrofit, repositorio y Room
│           ├── di/             # Configuración de Hilt
│           ├── domain/         # Reglas, casos de uso, hash y geocerca
│           ├── modelo/         # Entidades, DAOs y DTOs
│           ├── notifications/  # Notificaciones locales
│           ├── sensors/        # Sensores reales y simulados
│           ├── sync/           # WorkManager
│           ├── ui/             # Pantallas Compose, tema y navegación
│           └── viewmodel/      # ViewModels y AppDatabase
├── backend/                    # Servidor Node.js + SQLite
│   ├── src/
│   │   ├── db.js               # Esquema y conversión de filas
│   │   ├── seed.js             # Usuarios y faena iniciales
│   │   ├── server.js           # Rutas HTTP
│   │   └── rutas/              # Endpoints de la API
│   ├── data/smartvolt.db       # Base SQLite local del servidor
│   └── DESPLIEGUE.md           # Guía de despliegue
├── docs/api-rest.md            # Contrato detallado de la API
├── keystore/                   # Firma académica del APK
└── README.md
```

### API del servidor

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servicio |
| GET | `/api/faenas/{siteId}` | Faena y perímetro |
| PUT | `/api/faenas/{siteId}` | Crear o actualizar faena |
| GET | `/api/asistencias?siteId=&workerId=` | Marcas de asistencia |
| POST | `/api/asistencias` | Crear marca |
| GET | `/api/solicitudes?siteId=&workerId=` | Solicitudes de horas extra |
| POST | `/api/solicitudes` | Crear solicitud |
| PATCH | `/api/solicitudes/{approvalId}` | Aprobar o rechazar |
| GET | `/api/usuarios?siteId=&capatazId=` | Usuarios; `capatazId` filtra la cuadrilla |
| POST | `/api/usuarios` | Crear usuario (el servidor asigna `codigo`) |
| GET | `/api/usuarios/{id}` | Usuario por correo/usuario |
| PATCH | `/api/usuarios/{id}` | Editar o asignar `capatazId` |
| POST | `/api/v1/usuarios` | Alias de creación que usa la app |
| PATCH | `/api/v1/usuarios/{id}` | Alias de asignación que usa la app |
| POST | `/api/v1/marcas/lote` | Sincronización de marcas offline |
| GET | `/api/v1/sincronizacion/configuracion` | Faenas, frentes, beacons y usuarios |

Documentación completa: [`docs/api-rest.md`](docs/api-rest.md).  
Despliegue: [`backend/DESPLIEGUE.md`](backend/DESPLIEGUE.md).

### Base de datos

Hay dos bases:

- **Room (teléfono):** fuente de verdad offline.
- **SQLite (servidor):** respaldo central.

Room está en la **versión 6**. La migración `5 → 6` agrega `codigo` y
`capatazId` a los usuarios. La migración `4 → 5` agregó `nombre` y `pin`.

| Room (Android) | Servidor (SQLite) | Contenido |
|---|---|---|
| `usuarios` | `usuarios` | Cuentas, rol, faena, PIN, código y capataz |
| `faenas` | `faenas` | Faena y perímetro |
| `frentes` | `frentes` | Frentes de trabajo |
| `beacons` | `beacons` | Balizas autorizadas |
| `marcas` | `asistencias` | Marcas de entrada/salida |
| `lecturas_ble` | `lecturas_ble` | Señales Bluetooth capturadas |
| `horas_extra` | `solicitudes_horas_extra` | Solicitudes y aprobaciones |
| `eventos_antifraude` | — | Evidencia solo local |
| `visaciones` | — | Visaciones solo locales |
| `ubicacion_compartida` | — | Ubicación solo local |

### Compilar un APK para un teléfono real

La forma más simple es desde Android Studio: **Build → Generate Signed Bundle /
APK → APK** y seguir el asistente. Si prefieres la terminal y tienes **Gradle 8.9**
instalado, usa:

```powershell
# APK de prueba (sensores simulados)
gradle :app:assembleDemoDebug

# APK real con el servidor local
gradle :app:assembleCampoDebug

# APK real apuntando al servidor de Railway
gradle :app:assembleCampoRelease -PSMARTVOLT_API_URL=https://ms-smartvolt-production-7ba1a950.up.railway.app/
```

El APK queda en:

```text
app/build/outputs/apk/campo/release/app-campo-release.apk
```

> El repositorio no incluye `gradlew`. Si no tienes Gradle instalado, usa
> **Build → Generate Signed Bundle / APK** dentro de Android Studio o instala
> Gradle 8.9 con JDK 17.

### Pruebas

```bash
gradle :app:testDemoDebugUnitTest
```

Cobertura:

```bash
gradle :app:jacocoDemoDebugReport
# app/build/reports/jacoco/jacocoDemoDebugReport/html/index.html
```

Los tests cubren login, registro de marcas, geocerca, hash y reglas antifraude.

## Limitaciones conocidas

- La variante `demo` usa sensores y respuestas de red simuladas.
- La recuperación de clave es local e inmediata, como en una demo académica.
- Las balizas Bluetooth requieren hardware real; el emulador no las detecta.
- El supervisor comparte el panel del capataz, con alcance de solo lectura.
- No hay registro público: las cuentas las administra el rol ADMIN.

## Créditos

Proyecto académico desarrollado por:

- **Camila Cerda**
- **Cristopher Campos**
- **Alison Barrera**

Repositorio: <https://github.com/Camila-duoc/smartvolt>
