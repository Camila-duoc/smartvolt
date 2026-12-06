# Smart-Volt Asistencia

Aplicación Android para registrar la entrada y salida de trabajadores en una
faena, comprobando que cada marca ocurrió realmente en el lugar y momento
correctos. Incluye un microservicio propio en Node.js que centraliza los datos
cuando el teléfono tiene conexión.

Proyecto académico desarrollado en Kotlin con Jetpack Compose, Material 3,
Room y un backend REST sin dependencias externas.

## Integrantes

- **Camila Cerda**
- **Christopher Campos**

## El problema que resuelve

En una obra no basta con que un trabajador presione "entrada": hay que poder
demostrar que estuvo ahí. Smart-Volt combina GPS, Bluetooth, reglas de negocio y
una cadena de hashes para que cada marca sea verificable y difícil de falsificar.

La app funciona **sin conexión**: guarda todo en el teléfono (Room) y sincroniza
con el servidor cuando hay red. El servidor nunca es obligatorio para marcar.

## Credenciales iniciales

| Rol | Correo / usuario | Clave |
|---|---|---|
| Administración | `camila_cerda@gmail.com` | `1234` |
| Capataz | `cristopher` | `2468` |
| Operario | `alisson` | `1357` |

- El **administrador** crea capataces y operarios desde la pestaña **Usuarios**
  de su panel.
- El **capataz** ve a los operarios de su faena en la sección **Mi cuadrilla**.
- No existe registro público de cuentas: las cuentas las crea la administración.
- Estas mismas tres cuentas se siembran en Room (`assets/seed.json`) y en el
  microservicio (`backend/data/smartvolt.db`).

## Cómo funciona, en cuatro pasos

1. **Inicio de sesión.** El usuario ingresa su correo o nombre de usuario y un
   PIN de 4 dígitos. La app lo redirige a la pantalla correspondiente a su rol.
2. **Marcaje.** El operario pulsa **Marcar entrada** o **Marcar salida**. La app
   toma la ubicación GPS y escucha balizas Bluetooth cercanas.
3. **Validación.** Un motor de reglas decide si la marca es **VÁLIDA**,
   **SOSPECHOSA** o **RECHAZADA**, y explica el motivo de cada decisión.
4. **Guardado y sincronización.** La marca se guarda en Room con un hash
   encadenado. Cuando hay conexión, WorkManager la envía al backend.

## Roles y pantallas

| Rol | Puede hacer | Pantalla principal |
|---|---|---|
| **Operario** | Marcar entrada/salida, ver su historial y calendario, solicitar horas extra | Marcaje |
| **Capataz** | Ver la presencia de su faena, visar marcas sospechosas, aprobar o rechazar horas extra, consultar su cuadrilla | Panel de capataz |
| **Supervisor** | Visar marcas y consultar el consolidado de todas las faenas | Panel de capataz |
| **Administración** | Ver métricas globales, alertas, integridad de registros, exportar reportes y gestionar usuarios | Panel de administración |

## Funcionalidades

### Autenticación y usuarios

- Login con **correo o nombre de usuario** y PIN de 4 dígitos.
- Validación por campo con mensajes claros.
- Pantalla **Recuperar clave** para definir un PIN nuevo.
- El administrador crea capataces y operarios desde la pestaña **Usuarios**.
- El capataz ve los operarios de su faena, aunque todavía no tengan marcas.
- La sesión se mantiene en memoria mediante `SessionState`.

### Marcaje de asistencia

- Botones grandes de entrada y salida, pensados para uso en terreno.
- Permisos de ubicación, Bluetooth y notificaciones solicitados al usarlos.
- Ubicación con Fused Location Provider y respaldo con `LocationManager`.
- Escaneo de balizas BLE/iBeacon y lectura de intensidad de señal (RSSI).
- Resultado animado con el estado y el detalle de cada regla evaluada.
- Indicador de marcas pendientes de sincronización.

### Reglas antifraude

- Detección de ubicación simulada (*mock location*).
- Geocerca: la ubicación debe estar dentro del perímetro de la faena.
- Presencia de una baliza Bluetooth autorizada y con señal suficiente.
- Secuencia correcta: no se puede salir sin haber entrado, ni entrar dos veces.
- Detección de modo desarrollador activo.
- Coherencia del reloj del dispositivo.
- Cada regla puede aprobar, advertir o rechazar la marca.

### Integridad de los registros

Cada marca se firma con SHA-256 y incluye el hash de la marca anterior del mismo
usuario. Si alguien altera una marca, o elimina un eslabón de la cadena, la
verificación lo detecta y el panel de administración lo muestra como alerta.

### Horas extra

- El operario solicita horas con fecha, cantidad y justificación.
- Se valida que las horas sean mayores a 0 y no superen el tope por solicitud.
- Se exige un motivo con un largo mínimo para que la solicitud sea trazable.
- **No se puede enviar dos veces la misma solicitud**: se bloquea una segunda
  solicitud pendiente para el mismo día y con las mismas horas, y el formulario
  se limpia después de un envío exitoso.
- El capataz o supervisor aprueba o rechaza cada solicitud.

### Historial, calendario y mapa

- Historial de marcas por usuario.
- Calendario con el resumen de asistencia.
- Mapa de la faena y ubicación compartida de la cuadrilla.
- Exportación de marcas a CSV para respaldo o revisión externa.

### Paneles de supervisión

- **Capataz:** presencia del día, marcas por visar, solicitudes de horas extra y
  listado de su cuadrilla.
- **Administración:** resumen global, alertas, desglose por faena y gestión de
  usuarios.
- **Administración:** exportación de reportes y verificación de integridad.

## Stack tecnológico

- **Lenguaje:** Kotlin
- **Interfaz:** Jetpack Compose + Material 3
- **Arquitectura:** MVVM con separación por capas
- **Inyección de dependencias:** Hilt
- **Base local:** Room
- **Sincronización:** WorkManager
- **Red:** Retrofit + Kotlinx Serialization
- **Mapas:** Mapbox Maps SDK + maps-compose
- **Ubicación:** Google Play Services Location + `LocationManager`
- **Bluetooth:** BLE / iBeacon
- **Pruebas:** JUnit 4 + kotlinx-coroutines-test
- **Backend:** Node.js 24 + `node:http` + `node:sqlite`, sin dependencias
- **SDK Android:** `compileSdk 35`, `minSdk 26`, `targetSdk 35`
- **Java:** 17

## Estructura del proyecto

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
├── backend/                    # Microservicio Node.js + SQLite
│   ├── src/
│   │   ├── db.js               # Esquema y conversión de filas
│   │   ├── seed.js             # Usuarios y faena iniciales
│   │   ├── server.js           # Rutas HTTP
│   │   └── rutas/              # Endpoints de sincronización y usuarios
│   └── data/smartvolt.db       # Base SQLite del servidor
├── docs/api-rest.md            # Contrato de la API
├── keystore/                   # Firma académica del APK
└── README.md
```

## Requisitos

- Android Studio con JDK 17.
- Android SDK 35.
- Emulador o teléfono con Android 8.0 (API 26) o superior.
- Para el backend: Node.js 24 o superior.
- Conexión a internet solo para los mosaicos del mapa y el clima.

## Ejecutar la app

### Android Studio (recomendado)

1. Clonar el repositorio:

   ```bash
   git clone https://github.com/Camila-duoc/smartvolt.git
   cd smartvolt
   ```

2. Abrir la carpeta en Android Studio y esperar la sincronización de Gradle.

3. Elegir la variante en **Build > Select Build Variant**:
   - `demoDebug`: sensores y API simulados; no necesita backend ni hardware.
   - `campoDebug`: sensores reales y backend propio.
4. Ejecutar con **Run** en un emulador o dispositivo.
5. Conceder los permisos de ubicación, Bluetooth y notificaciones.

### Línea de comandos

El repositorio no incluye `gradlew`, así que se usa un Gradle 8.9 instalado
localmente con JDK 17:

```bash
gradle :app:assembleDemoDebug
gradle :app:installDemoDebug
gradle :app:assembleCampoDebug
```

## Ejecutar el backend

El microservicio no tiene dependencias externas: solo requiere Node.js.

```powershell
cd backend
node src/server.js
# API en http://localhost:8080
# Swagger UI en http://localhost:8080/docs
```

Con Docker:

```powershell
docker compose up --build -d
```

Variables opcionales:

| Variable | Valor por defecto | Uso |
|---|---|---|
| `PORT` | `8080` | Puerto HTTP |
| `DB_PATH` | `./data/smartvolt.db` | Ruta del archivo SQLite |

Al arrancar, el backend limpia datos de demostración antiguos y siembra las tres
cuentas reales y la faena `F01` si aún no existen.

## API del microservicio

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
| GET | `/api/usuarios?siteId=` | Usuarios de una faena |
| POST | `/api/v1/usuarios` | Crear capataz u operario |
| POST | `/api/v1/marcas/lote` | Sincronización de marcas offline |
| GET | `/api/v1/sincronizacion/configuracion` | Faenas, frentes, beacons y usuarios |

El contrato detallado está en [`docs/api-rest.md`](docs/api-rest.md) y la guía de
despliegue en [`backend/DESPLIEGUE.md`](backend/DESPLIEGUE.md).

### Documentación interactiva (Swagger)

Con el backend encendido, abre:

| Recurso | URL |
|---|---|
| Swagger UI | `http://localhost:8080/docs` |
| Especificación OpenAPI | `http://localhost:8080/openapi.json` |

Desde Swagger puedes presionar **Try it out**, completar el cuerpo JSON y probar
los endpoints sin Postman. La interfaz carga Swagger UI desde un CDN, así que
necesita conexión a Internet; la API y el archivo `openapi.json` funcionan igual
sin Internet. En producción reemplaza `localhost:8080` por la URL del servicio.

## Datos: Room y SQLite del servidor

Hay **dos bases de datos**, con roles distintos:

- **Room (teléfono):** fuente de verdad mientras no hay red. Guarda usuarios,
  faenas, frentes, beacons, marcas, lecturas Bluetooth, visaciones, horas extra,
  eventos antifraude y ubicación compartida.
- **SQLite (servidor):** respaldo central. Recibe las marcas sincronizadas y la
  configuración que la app descarga al iniciar sesión.

Al iniciar sesión con red, la app pide la configuración al servidor y actualiza
Room. Al crear un usuario, primero lo guarda en Room y luego intenta replicarlo
al backend; si no hay red, queda local.

| Room (Android) | Servidor (SQLite) | Contenido |
|---|---|---|
| `usuarios` | `usuarios` | Cuentas, rol, faena, PIN |
| `faenas` | `faenas` | Faena y perímetro |
| `frentes` | `frentes` | Frentes de trabajo |
| `beacons` | `beacons` | Balizas autorizadas |
| `marcas` | `asistencias` | Marcas de entrada/salida |
| `lecturas_ble` | `lecturas_ble` | Señales Bluetooth capturadas |
| `horas_extra` | `solicitudes_horas_extra` | Solicitudes y aprobaciones |
| `eventos_antifraude` | — | Evidencia solo local |
| `visaciones` | — | Visaciones solo locales |
| `ubicacion_compartida` | — | Ubicación solo local |

Room está en la versión 5. La migración `4 → 5` agrega `nombre` y `pin` a los
usuarios y elimina las cuentas de demostración antiguas.

## Pruebas

La suite quedó acotada a **12 pruebas unitarias JVM**, concentradas en las
reglas más importantes:

| Archivo | Qué comprueba |
|---|---|
| `ValidarLoginUseCaseTest` | Correo, usuario y PIN válidos; errores de formato |
| `LoginViewModelTest` | Login correcto y rechazo de PIN incorrecto |
| `RegistrarMarcaUseCaseTest` | Marca válida, geocerca y entrada duplicada |
| `HashMarcaTest` | Hash determinista y detección de una marca alterada |
| `RuleEngineTest` | Marca válida y rechazo de GPS simulado |

Ejecutar:

```bash
gradle :app:testDemoDebugUnitTest
```

Generar el informe de cobertura:

```bash
gradle :app:jacocoDemoDebugReport
# app/build/reports/jacoco/jacocoDemoDebugReport/html/index.html
```

> La tarea `jacocoDemoDebugVerify` exige un 80 % de cobertura. Con la suite
> reducida a 12 pruebas ese umbral puede no alcanzarse; el informe sigue
> disponible para revisar qué partes del código están cubiertas.

## Firmar el APK de entrega

El proyecto incluye un keystore académico en `keystore/smartvolt-release.jks`,
con sus credenciales en `keystore/keystore.properties`. `app/build.gradle.kts`
lee ese archivo y crea la configuración de firma **entrega**.

```powershell
gradle :app:assembleCampoRelease
# app/build/outputs/apk/campo/release/app-campo-release.apk
```

Verificar la firma:

```powershell
& "$env:JAVA_HOME\bin\apksigner.bat" verify --print-certs `
  app\build\outputs\apk\campo\release\app-campo-release.apk
```

Si `keystore/keystore.properties` no existe, el APK release se genera sin firmar
en lugar de romper el build.

## Limitaciones conocidas

- La variante `demo` usa sensores y respuestas de red simuladas.
- La recuperación de clave es local e inmediata, como en una demo académica.
- Las balizas Bluetooth requieren hardware real; el emulador no las detecta.
- El supervisor comparte el panel del capataz, con alcance de solo lectura.
- No hay registro público: las cuentas las administra la persona con rol ADMIN.
- La cobertura del 80 % corresponde a la suite completa anterior; la suite
  actual prioriza claridad y casos críticos por sobre el porcentaje global.

## Repositorio

<https://github.com/Camila-duoc/smartvolt>
