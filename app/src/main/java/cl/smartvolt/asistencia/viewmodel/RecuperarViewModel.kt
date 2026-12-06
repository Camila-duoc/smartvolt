package cl.smartvolt.asistencia.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cl.smartvolt.asistencia.data.local.PinStore
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.domain.usecase.ValidarLoginUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

/**
 * Estado del formulario de recuperación de PIN.
 *
 * Se guardan los textos que escribe el usuario para que la pantalla sea
 * "stateless" (Compose solo dibuja lo que dice este objeto) y para poder
 * mostrar los errores de cada campo por separado.
 */
data class RecuperarUi(
    val codigo: String = "",
    val pinNuevo: String = "",
    val pinConfirmacion: String = "",
    val codigoError: String? = null,
    val pinError: String? = null,
    val confirmacionError: String? = null,
    val errorGeneral: String? = null,
    val exito: Boolean = false,
)

/**
 * ViewModel de la pantalla "¿Olvidaste tu PIN?".
 *
 * Flujo:
 *  1. El usuario escribe su código, el PIN nuevo y la confirmación.
 *  2. Se valida el formato (mismo [ValidarLoginUseCase] que usa el login, para
 *     no duplicar reglas) y que ambos PIN coincidan.
 *  3. Se verifica que el código exista en la base local.
 *  4. Se guarda el PIN en [PinStore] (SharedPreferences).
 *
 * En un sistema real este paso enviaría un código de un solo uso por correo o
 * SMS; aquí, al ser una demo académica, el cambio es inmediato y local.
 */
@HiltViewModel
class RecuperarViewModel @Inject constructor(
    private val repo: AttendanceRepository,
    private val pinStore: PinStore,
    private val validarLogin: ValidarLoginUseCase,
) : ViewModel() {

    private val _ui = MutableStateFlow(RecuperarUi())
    val ui: StateFlow<RecuperarUi> = _ui

    /** Actualiza el código mientras el usuario escribe y limpia su error. */
    fun cambiarCodigo(valor: String) {
        _ui.value = _ui.value.copy(codigo = valor, codigoError = null, errorGeneral = null)
    }

    /** Actualiza el PIN nuevo mientras el usuario escribe. */
    fun cambiarPinNuevo(valor: String) {
        _ui.value = _ui.value.copy(pinNuevo = valor, pinError = null, errorGeneral = null)
    }

    /** Actualiza la confirmación del PIN. */
    fun cambiarConfirmacion(valor: String) {
        _ui.value = _ui.value.copy(
            pinConfirmacion = valor,
            confirmacionError = null,
            errorGeneral = null,
        )
    }

    /**
     * Valida y aplica el cambio de PIN.
     *
     * No devuelve el resultado: la pantalla observa [ui] y reacciona a
     * `exito` o a los errores por campo. Así la validación de formato es
     * inmediata y la búsqueda del usuario (que podría ser una consulta a
     * disco) ocurre dentro de la corrutina.
     */
    fun recuperar() {
        val actual = _ui.value

        // 1. Formato de código y PIN (reutiliza las reglas del login).
        val errores = validarLogin.validar(actual.codigo, actual.pinNuevo)

        // 2. Las dos escrituras deben coincidir (protege contra errores de tipeo).
        val noCoincide = actual.pinNuevo != actual.pinConfirmacion
        val confirmacionError = if (noCoincide) "Los PIN no coinciden" else null

        if (errores.codigo != null || errores.pin != null || confirmacionError != null) {
            _ui.value = actual.copy(
                codigoError = errores.codigo,
                pinError = errores.pin,
                confirmacionError = confirmacionError,
                exito = false,
            )
            return
        }

        _ui.value = actual.copy(exito = false, errorGeneral = null)

        // 3. ¿Existe el usuario? Se consulta la base local de usuarios.
        viewModelScope.launch {
            // Igual que el login: el correo/usuario se guarda en minúsculas.
            val usuario = repo.usuario(actual.codigo.trim().lowercase())
            if (usuario == null) {
                _ui.value = _ui.value.copy(
                    errorGeneral = "No existe un usuario con ese correo o usuario",
                    exito = false,
                )
                return@launch
            }

            // 4. Se guarda el nuevo PIN para ese usuario.
            pinStore.guardar(usuario.id, actual.pinNuevo)
            _ui.value = _ui.value.copy(
                exito = true,
                errorGeneral = null,
                codigoError = null,
                pinError = null,
                confirmacionError = null,
            )
        }
    }
}
