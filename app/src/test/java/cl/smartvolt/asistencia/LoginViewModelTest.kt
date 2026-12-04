package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.data.local.PinStore
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.domain.usecase.ValidarLoginUseCase
import cl.smartvolt.asistencia.modelo.Rol
import cl.smartvolt.asistencia.modelo.UsuarioEntity
import cl.smartvolt.asistencia.viewmodel.LoginViewModel
import cl.smartvolt.asistencia.viewmodel.SessionState
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test

/**
 * Pruebas del ViewModel de login: búsqueda del usuario, PIN y publicación de
 * la sesión. Usa un doble en memoria del repositorio, sin Android.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class LoginViewModelTest {

    @get:Rule
    val mainDispatcherRule = MainDispatcherRule()

    private class RepoFalsoLogin(
        private val usuarios: Map<String, UsuarioEntity>,
    ) : AttendanceRepository {
        var semillaCargada = false
        override suspend fun cargarSemillaSiVacio() {
            semillaCargada = true
        }

        override suspend fun usuario(id: String): UsuarioEntity? = usuarios[id]
    }

    /** Doble en memoria de PinStore: evita depender de Android/SharedPreferences. */
    private class PinStoreFalso : PinStore {
        val pines = mutableMapOf<String, String>()
        override fun pinDe(usuarioId: String): String? = pines[usuarioId]
        override fun guardar(usuarioId: String, pin: String) {
            pines[usuarioId] = pin
        }
        override fun olvidar(usuarioId: String) {
            pines.remove(usuarioId)
        }
    }

    private val operario = UsuarioEntity("OP-0001", Rol.OPERARIO, "F01", null, "DEV-01")

    private fun crearVm(): Triple<LoginViewModel, SessionState, RepoFalsoLogin> {
        val repo = RepoFalsoLogin(mapOf("op-0001" to operario))
        val session = SessionState()
        val vm = LoginViewModel(repo, session, ValidarLoginUseCase(), PinStoreFalso())
        return Triple(vm, session, repo)
    }

    @Test
    fun `login correcto publica la sesion y entrega el rol`() = runTest {
        val (vm, session, _) = crearVm()
        var rolEntregado: Rol? = null

        vm.ingresar("OP-0001", "1234") { rolEntregado = it }

        assertEquals(Rol.OPERARIO, rolEntregado)
        assertNotNull(session.usuario.value)
        assertEquals("OP-0001", session.usuario.value!!.id)
        assertNull(vm.ui.value.errorGeneral)
    }

    @Test
    fun `pin incorrecto no crea sesion y muestra error general`() = runTest {
        val (vm, session, _) = crearVm()
        var llamado = false

        vm.ingresar("OP-0001", "9999") { llamado = true }

        assertFalse(llamado)
        assertNull(session.usuario.value)
        assertEquals("Correo/usuario o clave incorrectos", vm.ui.value.errorGeneral)
    }
}
