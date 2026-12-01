import org.gradle.testing.jacoco.plugins.JacocoTaskExtension
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
    alias(libs.plugins.hilt)
    // JaCoCo: mide qué porcentaje del código ejecutan las pruebas unitarias.
    id("jacoco")
}

android {
    namespace = "cl.smartvolt.asistencia"
    compileSdk = 35
    defaultConfig {
        applicationId = "cl.smartvolt.asistencia"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        // API externa pública (Open-Meteo) que se consume con Retrofit.
        buildConfigField("String", "CLIMA_BASE_URL", "\"https://api.open-meteo.com/\"")
    }
    // demo = sensores simulados (GPS/BLE) para probar sin hardware; campo = sensores reales.
    flavorDimensions += "modo"
    productFlavors {
        create("demo") { dimension = "modo"; applicationIdSuffix = ".demo"; buildConfigField("boolean", "USE_FAKE_SENSORS", "true"); buildConfigField("boolean", "USE_FAKE_API", "true") }
        create("campo") { dimension = "modo"; buildConfigField("boolean", "USE_FAKE_SENSORS", "false"); buildConfigField("boolean", "USE_FAKE_API", "false") }
    }
    // --- Firma del APK de entrega ---------------------------------------------
    // La pauta pide un APK firmado con un keystore .jks. Las credenciales se
    // leen de `keystore/keystore.properties` (proyecto académico) y, si el
    // archivo no existe, el build sigue funcionando: release queda sin firmar
    // en vez de romper la compilación en otra máquina.
    val archivoCredenciales = rootProject.file("keystore/keystore.properties")
    val credencialesFirma = Properties()
    if (archivoCredenciales.exists()) {
        // `use` cierra el stream sí o sí; el receptor explícito evita que el
        // compilador confunda `load` con otra función del script.
        archivoCredenciales.inputStream().use { entrada -> credencialesFirma.load(entrada) }
    }
    signingConfigs {
        create("entrega") {
            if (archivoCredenciales.exists()) {
                storeFile = rootProject.file(credencialesFirma.getProperty("storeFile"))
                storePassword = credencialesFirma.getProperty("storePassword")
                keyAlias = credencialesFirma.getProperty("keyAlias")
                keyPassword = credencialesFirma.getProperty("keyPassword")
            }
        }
    }
    // URL del microservicio propio (backend/). Se puede apuntar a la nube sin
    // tocar el código, por ejemplo tras desplegar en Render:
    //   gradle :app:assembleCampoRelease -PSMARTVOLT_API_URL=https://smartvolt-api.onrender.com/
    val urlBackendConfigurada = (findProperty("SMARTVOLT_API_URL") as String?)
        ?.trim()
        ?.takeIf { it.isNotEmpty() }
        ?.let { if (it.endsWith("/")) it else "$it/" }
    buildTypes {
        // 10.0.2.2 = PC host visto desde el emulador; sirve con el backend local en 8080.
        debug { buildConfigField("String", "API_BASE_URL", "\"${urlBackendConfigurada ?: "http://10.0.2.2:8080/"}\"") }
        release {
            isMinifyEnabled = false
            buildConfigField("String", "API_BASE_URL", "\"${urlBackendConfigurada ?: "https://api.smartvolt.invalid/"}\"")
            // Firma real solo cuando existen las credenciales del keystore.
            if (archivoCredenciales.exists()) signingConfig = signingConfigs.getByName("entrega")
        }
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    testOptions {
        // Los tests JVM no tienen el framework de Android: sin esto, llamar a
        // SystemClock/Build lanza "Method ... not mocked". Con esto devuelven 0/false,
        // que es suficiente porque las clases que dependen de ellos usan dobles.
        unitTests.isReturnDefaultValues = true
    }
    kotlinOptions { jvmTarget = "17" }

    // JaCoCo se engancha a las tareas de test más abajo, al final del archivo
    // (ver `tasks.withType<Test>`), porque dentro de `testOptions` la extensión
    // del agente todavía no existe cuando Gradle crea el task.
}

// Activa el "agente" de JaCoCo dentro de las pruebas unitarias: mientras
// corren los tests anota qué líneas se ejecutaron y deja un archivo .exec.
// Debe declararse A NIVEL DE SCRIPT para que la extensión ya esté registrada
// por el plugin `jacoco` cuando el task Test se materializa.
tasks.withType<Test>().configureEach {
    extensions.configure(JacocoTaskExtension::class.java) {
        isIncludeNoLocationClasses = true
        // Sin esto, JaCoCo falla al instrumentar clases del propio JDK.
        excludes = listOf("jdk.internal.*")
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui); implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3); implementation(libs.compose.material.icons)
    debugImplementation(libs.compose.ui.tooling)
    implementation(libs.activity.compose); implementation(libs.navigation.compose)
    implementation(libs.lifecycle.viewmodel.compose); implementation(libs.lifecycle.runtime.compose)
    implementation(libs.hilt.android); ksp(libs.hilt.compiler)
    implementation(libs.hilt.work); ksp(libs.hilt.androidx.compiler); implementation(libs.hilt.navigation.compose)
    implementation(libs.room.runtime); implementation(libs.room.ktx); ksp(libs.room.compiler)
    implementation(libs.work.runtime)
    implementation(libs.retrofit); implementation(libs.retrofit.kotlinx); implementation(libs.okhttp.logging)
    implementation(libs.kotlinx.serialization)
    implementation(libs.coroutines.android); implementation(libs.coroutines.play)
    implementation(libs.play.location)
    // Mapa (Mapbox Maps SDK + extensión Jetpack Compose), igual que en el ejemplo del profesor.
    implementation(libs.mapbox.maps); implementation(libs.mapbox.compose)
    testImplementation(libs.junit); testImplementation(libs.coroutines.test)
}

// ---------------------------------------------------------------------------
// Cobertura de pruebas con JaCoCo
//
// `jacocoDemoDebugReport` y `jacocoCampoDebugReport` generan el informe HTML
// (app/build/reports/jacoco/<tarea>/html/index.html) a partir de las pruebas
// unitarias de cada variante.
//
// Se excluye el código generado automáticamente (Hilt, Room, BuildConfig, R),
// porque no lo escribimos nosotros y ensucia el porcentaje.
// ---------------------------------------------------------------------------
/** Registra el informe y la verificación de una variante (demoDebug, campoDebug). */
fun Project.registrarCobertura(variante: String, varianteCap: String, minimo: String) {
    val excluir = listOf(
        "**/R.class", "**/R$*.class",
        "**/BuildConfig.*", "**/Manifest*.*",
        "**/*_HiltComponents*", "**/Hilt_*", "**/*_Factory.class",
        "**/*_MembersInjector.class", "**/hilt_aggregated_deps/**",
        "**/dagger/**", "**/*_Impl*.class", "**/*_GeneratedInjector*",
        "**/Companion*.*", "**/*$*$*.*",
        // Capas que no se pueden ejercitar con pruebas unitarias JVM y que la
        // pauta no exige medir: pantallas Compose (necesitan emulador),
        // inyección de dependencias (Hilt genera el grafo), sensores de
        // hardware (GPS/Bluetooth), WorkManager, notificaciones del sistema,
        // la implementación de Room y los DTO/entidades sin lógica propia.
        // El porcentaje queda así sobre la lógica de negocio: domain, viewmodel
        // y clientes remotos.
        "**/ui/**", "**/di/**", "**/sensors/**", "**/sync/**",
        "**/notifications/**", "**/data/repository/**", "**/modelo/**",
        // Almacenamiento local con Context/SharedPreferences (PinStore).
        "**/data/local/**",
        "**/MainActivity*", "**/App.*",
    )
    val clases = files(
        fileTree(buildDir.resolve("tmp/kotlin-classes/$variante")) { exclude(excluir) },
        fileTree(buildDir.resolve("intermediates/javac/$variante/classes")) { exclude(excluir) },
    )
    // Los datos de ejecución (.exec) los deja el agente de JaCoCo. Al engancharlo
    // con `tasks.withType<Test>`, Gradle usa su ruta por defecto
    // (build/jacoco/test<Variante>UnitTest.exec); algunas versiones de AGP usan
    // build/outputs/unit_test_code_coverage. Se incluyen ambas para no depender
    // de la versión del plugin.
    val datos = files(
        fileTree(buildDir.resolve("jacoco")) {
            include("**/test${varianteCap}UnitTest.exec")
        },
        fileTree(buildDir.resolve("outputs/unit_test_code_coverage/${variante}UnitTest")) {
            include("**/*.exec")
        },
    )
    val fuentes = files("src/main/java")

    val informe = tasks.register<JacocoReport>("jacoco${varianteCap}Report") {
        group = "verification"
        description = "Informe de cobertura de las pruebas unitarias ($variante)."
        dependsOn("test${varianteCap}UnitTest")
        classDirectories.setFrom(clases)
        sourceDirectories.setFrom(fuentes)
        executionData.setFrom(datos)
        reports {
            xml.required.set(true)
            html.required.set(true)
            csv.required.set(false)
        }
    }

    // Falla el build si la cobertura global baja del mínimo pedido en la pauta.
    tasks.register<JacocoCoverageVerification>("jacoco${varianteCap}Verify") {
        group = "verification"
        description = "Verifica que la cobertura alcance el mínimo ($minimo%)."
        dependsOn(informe)
        classDirectories.setFrom(clases)
        sourceDirectories.setFrom(fuentes)
        executionData.setFrom(datos)
        violationRules {
            rule {
                limit {
                    counter = "INSTRUCTION"
                    value = "COVEREDRATIO"
                    minimum = minimo.toBigDecimal()
                }
            }
        }
    }
}

registrarCobertura("demoDebug", "DemoDebug", "0.80")
registrarCobertura("campoDebug", "CampoDebug", "0.80")
