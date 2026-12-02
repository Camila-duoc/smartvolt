package cl.smartvolt.asistencia.operario

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cl.smartvolt.asistencia.data.remote.clima.ClimaFaena
import cl.smartvolt.asistencia.data.remote.clima.ClimaRepositorio
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.viewmodel.SessionState
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

/** Estado de la tarjeta "Clima en la faena". */
data class ClimaUi(
    val cargando: Boolean = true,
    val clima: ClimaFaena? = null,
    val error: String? = null,
    val nombreFaena: String = "",
)

/**
 * ViewModel de la API externa (Open-Meteo).
 *
 * Regla de diseño: si el clima falla, la app NO se bloquea. El operario puede
 * marcar su asistencia igual; solo se muestra un aviso discreto en la tarjeta.
 * Por eso todos los errores se convierten en `ClimaUi.error` y nunca se
 * propagan a la pantalla de marcaje.
 */
@HiltViewModel
class ClimaViewModel @Inject constructor(
    private val clima: ClimaRepositorio,
    private val repo: AttendanceRepository,
    private val session: SessionState,
) : ViewModel() {

    private val _ui = MutableStateFlow(ClimaUi())
    val ui: StateFlow<ClimaUi> = _ui

    /** Carga el clima usando las coordenadas de la faena del usuario. */
    fun cargar() = viewModelScope.launch {
        val usuario = session.usuario.value
        if (usuario == null) {
            _ui.value = ClimaUi(cargando = false, error = "No hay sesión activa")
            return@launch
        }

        _ui.value = ClimaUi(cargando = true)

        try {
            // Ubicación compartida por administración si existe; si no, el
            // centro del perímetro de la faena.
            val compartida = repo.ubicacionCompartida()
            val faena = repo.faena(usuario.faenaId)
            val latitud = compartida?.lat ?: faena?.centroLat
            val longitud = compartida?.lon ?: faena?.centroLon

            if (latitud == null || longitud == null) {
                _ui.value = ClimaUi(
                    cargando = false,
                    error = "La faena no tiene coordenadas configuradas",
                )
                return@launch
            }

            val actual = clima.consultar(latitud, longitud)
            _ui.value = ClimaUi(
                cargando = false,
                clima = actual,
                nombreFaena = faena?.nombre.orEmpty(),
            )
        } catch (e: Exception) {
            _ui.value = ClimaUi(
                cargando = false,
                error = "Clima no disponible (${e.message ?: "sin conexión"})",
            )
        }
    }
}
