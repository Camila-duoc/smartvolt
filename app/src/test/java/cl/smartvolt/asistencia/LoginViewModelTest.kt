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
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/**
 * Pruebas del ViewModel de login: validación del formulario, búsqueda del
 * usuario, PIN fijo de demostración y publicación de la sesión.
 *
 * No usa Android: el repositorio es un doble en memoria y las corrutinas corren
 * con un dispatcher de prueba.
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
    private val capataz = UsuarioEntity("CAP-0001", Rol.CAPATAZ, "F01", null, "DEV-02")

    private fun crearVm(): Triple<LoginViewModel, SessionState, RepoFalsoLogin> {
        val repo = RepoFalsoLogin(mapOf("OP-0001" to operario, "CAP-0001" to capataz))
        val session = SessionState()
        val vm = LoginViewModel(repo, session, ValidarLoginUseCase(), PinStoreFalso())
        return Triple(vm, session, repo)
    }

    @Test
    fun `al crear el viewmodel se carga la semilla si la base esta vacia`() {
        val (_, _, repo) = crearVm()
        assertTrue(repo.semillaCargada)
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
    fun `el codigo se normaliza a mayusculas y sin espacios`() = runTest {
        val (vm, session, _) = crearVm()

        vm.ingresar("  op-0001  ", "1234") { }

        assertEquals("OP-0001", session.usuario.value?.id)
    }

    @Test
    fun `pin incorrecto no crea sesion y muestra error general`() = runTest {
        val (vm, session, _) = crearVm()
        var llamado = false

        vm.ingresar("OP-0001", "9999") { llamado = true }

        assertFalse(llamado)
        assertNull(session.usuario.value)
        assertEquals("Código o PIN incorrecto", vm.ui.value.errorGeneral)
    }

    @Test
    fun `usuario inexistente no crea sesion`() = runTest {
        val (vm, session, _) = crearVm()

        vm.ingresar("OP-9999", "1234") { }

        assertNull(session.usuario.value)
        assertNotNull(vm.ui.value.errorGeneral)
    }

    @Test
    fun `un codigo con formato invalido ni siquiera busca el usuario`() = runTest {
        val (vm, session, _) = crearVm()

        vm.ingresar("X", "1234") { }

        assertNull(session.usuario.value)
        assertNotNull(vm.ui.value.idError)
    }

    @Test
    fun `validar publica errores por campo`() {
        val (vm, _, _) = crearVm()
        val errores = ValidarLoginUseCase().validar("", "12")
        vm.validar("", "12")
        // El ViewModel refleja los mismos mensajes que el caso de uso.
        assertEquals(errores.codigo, vm.ui.value.idError)
        assertEquals(errores.pin, vm.ui.value.pinError)
        assertFalse(vm.ui.value.formularioValido)
    }

    @Test
    fun `limpiarError borra el error general de credenciales`() {
        val (vm, session, _) = crearVm()
        vm.ingresar("OP-0001", "9999") { }
        assertEquals("Código o PIN incorrecto", vm.ui.value.errorGeneral)
        assertNull(session.usuario.value)
        vm.limpiarError()
        assertNull(vm.ui.value.errorGeneral)
    }

    @Test
    fun `validar con datos correctos deja el formulario valido`() {
        val (vm, _, _) = crearVm()

        vm.validar("CAP-0001", "1234")

        assertTrue(vm.ui.value.formularioValido)
    }

    @Test
    fun `cerrar sesion deja el estado en null`() {
        val (_, session, _) = crearVm()
        session.usuario.value = capataz

        session.cerrarSesion()

        assertNull(session.usuario.value)
    }

    @Test
    fun `usa el PIN guardado en PinStore y no el PIN de demo`() {
        // Si el usuario cambió su PIN en la pantalla de recuperación, el login
        // debe aceptar ese PIN y rechazar el "1234" de demostración.
        val repo = RepoFalsoLogin(mapOf("OP-0001" to operario))
        val session = SessionState()
        val pines = PinStoreFalso().apply { guardar("OP-0001", "4321") }
        val vm = LoginViewModel(repo, session, ValidarLoginUseCase(), pines)

        vm.ingresar("OP-0001", "1234") { }
        assertNull(session.usuario.value)

        var rolEntregado: Rol? = null
        vm.ingresar("OP-0001", "4321") { rolEntregado = it }
        assertEquals(Rol.OPERARIO, rolEntregado)
        assertEquals("OP-0001", session.usuario.value?.id)
    }
}
