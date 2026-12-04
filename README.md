# Smart-Volt Asistencia

Aplicación Android para registrar entrada y salida de trabajadores en faena, validando cada marca con reglas antifraude, sensores del dispositivo y almacenamiento local. El objetivo no es solo marcar asistencia, sino **confiar en que la marca ocurrió realmente en el lugar y momento correctos**.

Proyecto académico desarrollado con Kotlin, Jetpack Compose y Material 3.

## Integrantes

- **Camila Cerda**
- **Christopher Campos**

## Descripción del proyecto

Smart-Volt Asistencia está pensada para cuatro roles:

- **Operario:** marca su entrada o salida, revisa su historial y solicita horas extra.
- **Capataz:** supervisa la presencia de su faena, visa marcas sospechosas y resuelve solicitudes de horas extra.
- **Supervisor:** visa marcas y consulta el consolidado de todas las faenas (historial y horas extra), sin administrar la faena ni mover su ubicación compartida.
- **Administración:** revisa métricas globales, alertas, integridad de los registros y exporta reportes.

Cada marca se valida con reglas como ubicación simulada, geocerca, proximidad a balizas Bluetooth, secuencia entrada/salida, modo desarrollador y coherencia del reloj. El resultado puede ser **VÁLIDA**, **SOSPECHOSA** o **RECHAZADA**. Además, cada registro se encadena con SHA-256 para detectar alteraciones.

La app funciona **offline-first**: las marcas se guardan en Room y se sincronizan con WorkManager cuando hay conexión.

## Funcionalidades implementadas

### Autenticación y roles

- Login con código de usuario y PIN.
- Validación por campo: formato del código y PIN de 4 dígitos.
- Mensajes de error junto a cada campo y error general de autenticación.
- Redirección automática según el rol: operario, capataz, supervisor o administración.
- Sesión compartida en memoria mediante `SessionState`.

### Recuperación de acceso y cambio de PIN

- Pantalla **"¿Olvidaste tu PIN?"** accesible desde el login
  (`RecuperarScreen.kt` + `RecuperarViewModel.kt`).
- El usuario escribe su código, define un PIN nuevo y lo confirma; se reutiliza
  la validación del login (`ValidarLoginUseCase`) para no duplicar reglas.
- El PIN se guarda con `PinStore` (SharedPreferences, `smartvolt_pines`), así
  que el login acepta el PIN nuevo y deja de aceptar el `1234` de demostración.
- Al ser una demo académica el cambio es local e inmediato; en producción
  equivaldría a un código de un solo uso enviado por correo o SMS.

### Marcaje de asistencia

- Botones grandes de **MARCAR ENTRADA** y **MARCAR SALIDA**, pensados para uso en terreno.
- Solicitud de permisos de ubicación, Bluetooth y notificaciones en el momento de uso.
- Captura de ubicación con Fused Location Provider y respaldo con `LocationManager`.
- Escaneo de balizas BLE/iBeacon y lectura de RSSI.
- Validación antifraude antes de guardar la marca.
- Resultado animado con estado y detalle de cada regla evaluada.
- Indicador de marcas pendientes de sincronización.

### Validación antifraude

Reglas implementadas:

- Detección de ubicación simulada (*mock location*).
- Geocerca: ubicación dentro del perímetro de la faena, con margen configurable.
- Proximidad a balizas Bluetooth autorizadas.
- Secuencia lógica de entrada y salida.
- Presencia física y coherencia de la evidencia.
- Detección de modo desarrollador activo.
- Validación del reloj del dispositivo.

Las reglas bloqueantes generan un rechazo; las de advertencia generan una marca sospechosa.

### Integridad de los registros

- Hash SHA-256 encadenado por usuario usando `hashPrevio` y `hash`.
- Verificación de toda la cadena desde administración.
- Detección de registros alterados o enlaces rotos.

### Persistencia y sincronización

- Base de datos local Room (`smartvolt.db`, versión 4).
- 10 entidades: usuarios, faenas, frentes, beacons, marcas, lecturas BLE, eventos antifraude, visaciones, horas extra y ubicación compartida.
- Migraciones 1â†’2, 2â†’3 y 3â†’4.
- Carga inicial desde `assets/seed.json` con faenas, frentes, beacons, usuarios y marcas de ejemplo.
- Marcas nuevas guardadas como `PENDIENTE`.
- Sincronización con WorkManager al recuperar conexión, con backoff exponencial.
- Notificación local al completar la sincronización.

### Horas extra

- Solicitud de horas extra con fecha, cantidad de horas y motivo.
- Validación por campo: máximo 12 horas por solicitud y motivo de al menos 10 caracteres.
- Listado de solicitudes propias para el operario.
- Aprobación o rechazo por parte del capataz; administración solo consulta el resumen.
- Resumen de solicitudes por estado.

### Historial y calendario

- Calendario mensual con marcas agrupadas por día.
- Colores semánticos según el estado del día: válido, sospechoso, rechazado o sin marcas.
- Leyenda de estados y detalle de las marcas de un día.
- Vista adaptada al rol: historial propio (operario), de la faena (capataz), consolidado de todas las faenas (supervisor) o general (administración).

### Mapa y ubicación compartida

- Mapa de la faena con Mapbox Maps SDK.
- Visualización de la ubicación compartida.
- Administración puede seleccionar un punto en el mapa y guardarlo para todos los roles.
- Operarios y capataces solo consultan la ubicación.

### Panel de capataz y supervisor

- Presencia por faena con la última marca de cada operario.
- Conteo de marcas sospechosas pendientes de visación.
- Aprobación o rechazo de marcas sospechosas.
- Acceso al detalle de la marca y su visación.
- Acceso a horas extra, calendario y mapa.

### Panel de administración

- Métricas animadas de marcas: total, válidas, sospechosas, rechazadas y pendientes de sincronización.
- Métricas de horas extra: solicitudes, pendientes, aprobadas y rechazadas.
- Porcentaje de marcas no válidas por faena.
- Alertas recientes con navegación al detalle.
- Verificación del estado de la cadena de hashes.
- Exportación de marcas a CSV.
- Exportación de resumen a PDF.
- Uso de `FileProvider` y selector de aplicaciones del sistema para compartir archivos.

### Interfaz y experiencia de usuario

- Jetpack Compose con Material 3.
- Tema claro y oscuro automático según el sistema.
- Colores semánticos: verde para válida, ámbar para sospechosa y rojo para rechazada.
- Tipografía y formas centralizadas en el tema.
- Transiciones animadas entre pantallas.
- Animaciones funcionales para carga, veredictos, errores, éxito y contadores.
- Íconos con `contentDescription` y botones de 88 dp para accesibilidad y uso con guantes.

### Variantes de compilación

- **demo:** sensores GPS/BLE simulados y API simulada. Ideal para presentaciones sin hardware.
- **campo:** sensores reales y Retrofit contra `API_BASE_URL`.

## Escenarios de demostración

En la variante `demo`, la pantalla de marcaje permite cambiar el escenario simulado:

| Escenario | Comportamiento esperado |
|---|---|
| `VALIDA` | Ubicación y beacon correctos; marca válida. |
| `FAKE_GPS` | Ubicación simulada detectada; marca rechazada. |
| `FUERA_PERIMETRO` | Ubicación fuera de la geocerca; marca rechazada. |
| `SIN_BEACON` | Dentro del perímetro pero sin beacon; marca sospechosa. |
| `MODO_DESARROLLADOR` | Modo desarrollador activo; marca sospechosa. |

## Stack tecnológico

- **Lenguaje:** Kotlin
- **UI:** Jetpack Compose + Material 3
- **Arquitectura:** MVVM + separación por capas
- **Inyección de dependencias:** Hilt
- **Persistencia local:** Room
- **Sincronización:** WorkManager
- **Red:** Retrofit + Kotlinx Serialization
- **Mapas:** Mapbox Maps SDK + maps-compose
- **Ubicación:** Google Play Services Location + `LocationManager`
- **Bluetooth:** BLE / iBeacon
- **Pruebas:** JUnit + kotlinx-coroutines-test
- **SDK:** `compileSdk 35`, `minSdk 26`, `targetSdk 35`
- **Java:** 17

## Estructura del proyecto

```text
app/src/main/java/cl/smartvolt/asistencia/
â”œâ”€â”€ MainActivity.kt, SmartVoltApp.kt
â”œâ”€â”€ data/
â”‚   â”œâ”€â”€ remote/          # ApiService (Retrofit) y FakeApi de demo
â”‚   â””â”€â”€ repository/      # AttendanceRepository + implementación Room
â”œâ”€â”€ di/                  # AppModule (Hilt)
â”œâ”€â”€ domain/
â”‚   â”œâ”€â”€ antifraude/      # RuleEngine y reglas antifraude
â”‚   â”œâ”€â”€ calendario/      # utilidades de calendario
â”‚   â”œâ”€â”€ geo/             # cálculos de geocerca
â”‚   â””â”€â”€ usecase/         # registrar marca, hash, login, horas extra, exportar
â”œâ”€â”€ modelo/              # Modelos, Entidades, DAOs y DTOs
â”œâ”€â”€ notifications/       # canales y notificaciones locales
â”œâ”€â”€ sensors/             # sensores reales y simulados
â”œâ”€â”€ sync/                # SyncWorker y SyncScheduler
â”œâ”€â”€ ui/
â”‚   â”œâ”€â”€ compoments/      # componentes reutilizables
â”‚   â”œâ”€â”€ navigation/      # AppNav
â”‚   â”œâ”€â”€ theme/           # tema Material 3
â”‚   â””â”€â”€ view/            # pantallas Compose
â””â”€â”€ viewmodel/           # AppDatabase y ViewModels
```

## Cómo ejecutar

### Requisitos

- Android Studio instalado.
- JDK 17.
- Android SDK 35.
- Emulador o dispositivo con Android 8.0 (API 26) o superior.
- Conexión a internet para cargar los mosaicos del mapa.

### Android Studio (recomendado)

1. Clonar el repositorio:

   ```bash
   git clone https://github.com/Camila-duoc/smartvolt.git
   ```

2. Abrir la carpeta del proyecto en Android Studio.

3. Esperar a que Gradle sincronice las dependencias.

4. Seleccionar la variante de compilación `demoDebug`:
   - Menú **Build â†’ Select Build Variant**.
   - Elegir `demoDebug`.

5. Ejecutar la app con **Run â–¶** sobre un emulador o dispositivo.

6. Al iniciar, conceder los permisos de ubicación, Bluetooth y notificaciones cuando corresponda.

> La variante `demo` usa sensores y API simulados, por lo que no necesita hardware real ni un backend para funcionar.

### Línea de comandos (opcional)

El repositorio no incluye `gradlew`, por lo que se recomienda usar Android Studio o un Gradle 8.9 instalado localmente con JDK 17:

```bash
gradle :app:assembleDemoDebug
gradle :app:installDemoDebug
```

Para compilar la variante de campo:

```bash
gradle :app:assembleCampoDebug
```

### Credenciales iniciales

| Rol | Correo / usuario | Clave |
|---|---|---|
| Administración | `camila_cerda@gmail.com` | `1234` |
| Capataz | `cristopher` | `2468` |
| Operario | `alisson` | `1357` |

El administrador puede crear nuevos capataces y operarios desde la pestaña
**Usuarios** de su panel; el capataz ve a los operarios de su faena en
**Mi cuadrilla**. Las mismas credenciales se siembran en Room
(`assets/seed.json`) y en el microservicio (`backend/data/smartvolt.db`).

## Pruebas

Las pruebas unitarias están en `app/src/test/java/cl/smartvolt/asistencia/`.

Desde Android Studio:

- Clic derecho sobre la carpeta `test` â†’ **Run 'Tests in ...'**.

Desde Gradle:

```bash
gradle :app:testDemoDebugUnitTest
```

Las pruebas cubren, entre otros:

- Validación de login y horas extra.
- Reglas antifraude y geocercas.
- Hash encadenado y detección de alteraciones.
- Calendario y agrupación por fecha.
- Métricas y reportes de administración.
- ViewModels de horas extra, mapa, visación y administración.
- Exportación CSV y API simulada.

### Cobertura con JaCoCo

JaCoCo es la herramienta que mide **qué líneas de código ejecutan realmente las
pruebas**. Se activó en `app/build.gradle.kts` y agrega tres tareas:

```bash
gradle :app:jacocoDemoDebugReport     # genera el informe HTML/XML
gradle :app:jacocoDemoDebugVerify     # falla si la cobertura < 80 %
```

El informe queda en
`app/build/reports/jacoco/jacocoDemoDebugReport/html/index.html`
y el resumen en `.xml` junto a él.

**Qué se mide.** El porcentaje se calcula sobre la lógica de negocio que se
puede ejercitar con pruebas unitarias JVM:

- `domain/**`: reglas antifraude, geolocalización, calendario y casos de uso.
- `viewmodel/**`: estado de cada pantalla.
- `data/remote/**`: contratos y mapeos de Retrofit.

**Qué se excluye y por qué.** No se excluye nada "para subir el número"; se
excluye lo que una prueba JVM no puede ejecutar de forma honesta:

| Excluido | Motivo |
|---|---|
| `ui/**`, `MainActivity`, `App` | Compose necesita emulador o Robolectric. |
| `sensors/**` | GPS y Bluetooth requieren hardware. |
| `sync/**`, `notifications/**` | WorkManager y notificaciones del sistema. |
| `data/repository/**` | Implementación de Room; exige pruebas de instrumentación. |
| `di/**` | Grafo generado por Hilt. |
| `modelo/**` | DTOs y entidades sin lógica (solo datos). |
| `R`, `BuildConfig`, `Hilt_*`, `*_Factory`, `*_Impl*` | Código generado por el compilador o KSP. |

## Limitaciones conocidas

- En `demo` la API es simulada; en `campo` la app usa el microservicio de `backend/` vía `API_BASE_URL`.
- La autenticación es local: cada usuario tiene su PIN de 4 dígitos (semilla o creado por el administrador).
- La sesión vive en memoria y no persiste al cerrar la app.
- La base de datos aún no está cifrada; SQLCipher queda como mejora futura.
- El reloj de referencia no se ancla a la hora de un servidor.
- El mapa requiere internet para descargar los mosaicos.

## Repositorio

- GitHub: [https://github.com/Camila-duoc/smartvolt](https://github.com/Camila-duoc/smartvolt)

## Backend propio y APIs

### Microservicio (código en `backend/`)

Backend REST propio en **Node.js 24 + SQLite**, sin dependencias externas, con
base de datos y CRUD completo. Se levanta con Docker Compose o directamente con
Node. Detalle del contrato en [`docs/api-rest.md`](docs/api-rest.md) y guía de
despliegue en [`backend/DESPLIEGUE.md`](backend/DESPLIEGUE.md).

```powershell
docker compose up --build -d     # API en http://localhost:8080
cd backend; node src/server.js   # alternativa sin Docker
```

Endpoints propios (`http://localhost:8080`):

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servicio |
| GET | `/api/faenas/{siteId}` | Faena y perímetro |
| PUT | `/api/faenas/{siteId}` | Crear o actualizar faena |
| GET | `/api/asistencias?siteId=&workerId=` | Marcas de asistencia |
| POST | `/api/asistencias` | Crear marca |
| GET | `/api/solicitudes?siteId=&workerId=` | Solicitudes de horas extra |
| POST | `/api/solicitudes` | Crear solicitud |
| PATCH | `/api/solicitudes/{approvalId}` | Aprobar / rechazar |
| POST | `/api/v1/marcas/lote` | Sincronización: lote de marcas offline |
| GET | `/api/v1/sincronizacion/configuracion` | Sincronización: faenas, frentes, beacons y usuarios |
| GET | `/api/usuarios?siteId=` | Usuarios de una faena |
| POST | `/api/v1/usuarios` | Crear capataz u operario |

### API externa pública (Retrofit)

La app consume **Open-Meteo** para mostrar el clima actual de la faena en la
pantalla de inicio del operario. No requiere clave y es independiente del
backend propio: si falla, el marcaje sigue funcionando.

`GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`

Implementación: `app/src/main/java/cl/smartvolt/asistencia/data/remote/clima/`
(`ClimaApi`, `ClimaRepositorio`) y `ui/view/operario/ClimaFaenaCard.kt`.
## Firma del APK y entrega

El proyecto incluye un keystore de demostración en `keystore/smartvolt-release.jks`
con sus credenciales en `keystore/keystore.properties` (son credenciales
académicas, no de producción). `app/build.gradle.kts` lee ese archivo y crea la
`signingConfig` **entrega**.

```powershell
# APK firmado listo para instalar / entregar
gradle :app:assembleCampoRelease
# queda en: app/build/outputs/apk/campo/release/app-campo-release.apk
```

Verificar la firma:

```powershell
& "$env:JAVA_HOME\bin\apksigner.bat" verify --print-certs `
  app\build\outputs\apk\campo\release\app-campo-release.apk
```

Si `keystore/keystore.properties` no existe, el build no falla: el APK release
simplemente sale sin firmar (útil en otra máquina sin el keystore).