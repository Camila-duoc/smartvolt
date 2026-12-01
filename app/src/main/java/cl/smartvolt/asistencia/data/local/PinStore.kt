package cl.smartvolt.asistencia.data.local

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Contrato del almacenamiento local de PIN.
 *
 * Se define como interfaz para que los ViewModels dependan de la abstracción y
 * las pruebas unitarias puedan usar un doble en memoria (sin Android).
 */
interface PinStore {
    /** PIN actual del usuario, o null si nunca lo cambió. */
    fun pinDe(usuarioId: String): String?

    /** Reemplaza el PIN del usuario. */
    fun guardar(usuarioId: String, pin: String)

    /** Vuelve al PIN de demostración (útil en pruebas manuales). */
    fun olvidar(usuarioId: String)
}

/**
 * Implementación con SharedPreferences: almacenamiento local propio del
 * dispositivo (no viaja al backend).
 *
 * El PIN de esta demo no se envía al servidor porque el login es local. Si un
 * usuario nunca recuperó su PIN, se mantiene el PIN de demostración (ver
 * `LoginViewModel.PIN_DEMO`).
 *
 * Nota de seguridad para la defensa: en un sistema real el PIN no se guarda en
 * claro ni se "recupera"; se restablece con un código de un solo uso y se
 * almacena su hash. Aquí se simplifica porque los datos son ficticios.
 */
@Singleton
class PrefsPinStore @Inject constructor(
    @ApplicationContext context: Context,
) : PinStore {

    private val prefs = context.getSharedPreferences("smartvolt_pines", Context.MODE_PRIVATE)

    override fun pinDe(usuarioId: String): String? = prefs.getString(usuarioId, null)

    override fun guardar(usuarioId: String, pin: String) {
        prefs.edit().putString(usuarioId, pin).apply()
    }

    override fun olvidar(usuarioId: String) {
        prefs.edit().remove(usuarioId).apply()
    }
}
