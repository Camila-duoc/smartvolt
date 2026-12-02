package cl.smartvolt.asistencia.data.remote.clima

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.http.GET
import retrofit2.http.Query

/**
 * API externa pública (Open-Meteo) que se consume con Retrofit.
 *
 * Open-Meteo no requiere clave ni registro, y entrega el clima actual de unas
 * coordenadas. Se usa para mostrar el clima de la faena al operario antes de
 * marcar su asistencia: aporta contexto real al flujo y NO toca los datos
 * locales (Room) ni el microservicio propio.
 *
 * Base URL configurada en `di/AppModule.kt` → `https://api.open-meteo.com/`.
 * Documentación: https://open-meteo.com/en/docs
 */
interface ClimaApi {

    /**
     * Clima actual para una coordenada.
     *
     * @param latitud  latitud de la faena.
     * @param longitud longitud de la faena.
     * @param actual   variables pedidas, separadas por coma.
     * @param zona     "auto" usa la zona horaria del lugar.
     */
    @GET("v1/forecast")
    suspend fun climaActual(
        @Query("latitude") latitud: Double,
        @Query("longitude") longitud: Double,
        @Query("current") actual: String = "temperature_2m,wind_speed_10m,weather_code",
        @Query("timezone") zona: String = "auto",
    ): ClimaRespuesta
}

/** Respuesta de Open-Meteo. Todo es opcional porque el JSON puede variar. */
@Serializable
data class ClimaRespuesta(
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val timezone: String? = null,
    val current: ClimaActual? = null,
)

/** Bloque `current` con las medidas del momento. */
@Serializable
data class ClimaActual(
    val time: String? = null,
    @SerialName("temperature_2m") val temperatura: Double? = null,
    @SerialName("wind_speed_10m") val vientoKmh: Double? = null,
    @SerialName("weather_code") val codigoClima: Int? = null,
)
