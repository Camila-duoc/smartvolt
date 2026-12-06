package cl.smartvolt.asistencia.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cl.smartvolt.asistencia.data.local.PinStore
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.domain.usecase.ValidarLoginUseCase
import cl.smartvolt.asistencia.modelo.Rol
import cl.smartvolt.asistencia.modelo.UsuarioEntity
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class SessionState @Inject constructor() {
    val usuario = MutableStateFlow<UsuarioEntity?>(null)

    fun cerrarSesion() {
        usuario.value = null
    }
}

/** Estado del formulario de login: errores por campo y error general de autenticación. */
data class LoginUi(
    val idError: String? = null,
    val pinError: String? = null,
    val errorGeneral: String? = null,
) {
    val formularioValido: Boolean get() = idError == null && pinError == null
}

@HiltViewModel
class LoginViewModel @Inject constructor(
    private val repo: AttendanceRepository,
    private val session: SessionState,
    private val validarLogin: ValidarLoginUseCase,
    private val pinStore: PinStore,
) : ViewModel() {

    companion object {
        /** PIN de demostración mientras el usuario no recupera/renueva el suyo. */
        const val PIN_DEMO = "1234"
    }
    private val _ui = MutableStateFlow(LoginUi())
    val ui: StateFlow<LoginUi> = _ui

    init {
        viewModelScope.launch {
            // Primero aseguramos los datos locales (la app debe abrir sin red).
            repo.cargarSemillaSiVacio()
            // Después intentamos traer la configuración real del microservicio.
            // Si el backend está apagado o no hay red, seguimos con Room/seed.
            runCatching { repo.sincronizarConfiguracion() }
        }
    }

    /** Valida los campos con la lógica del dominio y publica los errores por campo. */
    fun validar(id: String, pin: String) {
        val errores = validarLogin.validar(id, pin)
        _ui.value = _ui.value.copy(idError = errores.codigo, pinError = errores.pin)
    }

    fun limpiarError() {
        if (_ui.value.errorGeneral != null) {
            _ui.value = _ui.value.copy(errorGeneral = null)
        }
    }

    /**
     * Valida credenciales y abre la sesión.
     *
     * El PIN esperado se lee del usuario cargado en Room o de [PinStore]
     * (almacenamiento local del dispositivo): si el usuario todavía no lo
     * cambió, se usa [PIN_DEMO].
     * Así el cambio de PIN hecho en "Recuperar acceso" tiene efecto real en el
     * login sin necesidad de backend de autenticación en esta demo.
     */
    fun ingresar(id: String, pin: String, onOk: (Rol) -> Unit) = viewModelScope.launch {
        val errores = validarLogin.validar(id, pin)
        if (!errores.valido) {
            _ui.value = _ui.value.copy(idError = errores.codigo, pinError = errores.pin)
            return@launch
        }

        // Los correos y nombres de usuario se guardan en minúsculas.
        val u = repo.usuario(id.trim().lowercase())
        val esperado = u?.pin?.takeIf { it.isNotBlank() }
            ?: u?.let { pinStore.pinDe(it.id) }
            ?: PIN_DEMO
        if (u == null || pin != esperado) {
            _ui.value = _ui.value.copy(errorGeneral = "Correo/usuario o clave incorrectos")
            return@launch
        }

        session.usuario.value = u
        _ui.value = LoginUi()
        onOk(u.rol)
    }
}
