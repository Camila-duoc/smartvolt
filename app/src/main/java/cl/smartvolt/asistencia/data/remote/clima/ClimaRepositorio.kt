package cl.smartvolt.asistencia.data.remote.clima

import javax.inject.Inject

/** Clima ya traducido a algo que la interfaz puede mostrar tal cual. */
data class ClimaFaena(
    val temperaturaC: Double,
    val vientoKmh: Double,
    val descripcion: String,
    /** Código WMO original, útil para elegir un ícono. */
    val codigo: Int,
    val actualizado: String?,
)

/**
 * Traduce la respuesta cruda de Open-Meteo a [ClimaFaena] y centraliza el
 * mapeo de códigos WMO a descripciones en español. Tenerlo aquí (y no en la
 * pantalla) mantiene la UI delgada y permite probar el mapeo sin Android.
 */
class ClimaRepositorio @Inject constructor(
    private val api: ClimaApi,
) {
    suspend fun consultar(latitud: Double, longitud: Double): ClimaFaena {
        val respuesta = api.climaActual(latitud = latitud, longitud = longitud)
        val actual = respuesta.current
            ?: error("Open-Meteo no devolvió datos actuales")

        val codigo = actual.codigoClima ?: 0
        return ClimaFaena(
            temperaturaC = actual.temperatura ?: 0.0,
            vientoKmh = actual.vientoKmh ?: 0.0,
            descripcion = descripcionWmo(codigo),
            codigo = codigo,
            actualizado = actual.time,
        )
    }
}

/**
 * Códigos WMO usados por Open-Meteo, agrupados en las categorías que muestra
 * el servicio. Se agrupan porque la app no necesita distinguir "lluvia ligera"
 * de "lluvia moderada" para un aviso en terreno.
 */
fun descripcionWmo(codigo: Int): String = when (codigo) {
    0 -> "Despejado"
    1, 2 -> "Parcialmente nublado"
    3 -> "Nublado"
    45, 48 -> "Niebla"
    51, 53, 55, 56, 57 -> "Llovizna"
    61, 63, 65, 66, 67 -> "Lluvia"
    71, 73, 75, 77 -> "Nieve"
    80, 81, 82 -> "Chubascos"
    85, 86 -> "Chubascos de nieve"
    95 -> "Tormenta"
    96, 99 -> "Tormenta con granizo"
    else -> "Sin información"
}
