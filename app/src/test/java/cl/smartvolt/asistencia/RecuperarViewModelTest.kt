package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.data.local.PinStore
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.domain.usecase.ValidarLoginUseCase
import cl.smartvolt.asistencia.modelo.Rol
import cl.smartvolt.asistencia.modelo.UsuarioEntity
import cl.smartvolt.asistencia.viewmodel.RecuperarViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/**
 * Pruebas de la recuperación de PIN (pantalla "¿Olvidaste tu PIN?").
 *
 * Se usan dobles en memoria para no depender de Android: [PinStoreFalso]
 * sustituye a SharedPreferences y [RepoFalsoUsuario] entrega los usuarios.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class RecuperarViewModelTest {

    @get:Rule
    val mainDispatcherRule = MainDispatcherRule()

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

    private class RepoFalsoUsuario(
        private val usuarios: Map<String, UsuarioEntity>,
    ) : AttendanceRepository {
        override suspend fun usuario(id: String): UsuarioEntity? = usuarios[id]
    }

    private val operario = UsuarioEntity("OP-0001", Rol.OPERARIO, "F01", null, "DEV-01")

    private fun crearVm(): Triple<RecuperarViewModel, PinStoreFalso, RepoFalsoUsuario> {
        val repo = RepoFalsoUsuario(mapOf("OP-0001" to operario))
        val pines = PinStoreFalso()
        return Triple(RecuperarViewModel(repo, pines, ValidarLoginUseCase()), pines, repo)
    }

    @Test
    fun `cambio de PIN exitoso lo guarda y marca exito`() = runTest {
        val (vm, pines, _) = crearVm()

        vm.cambiarCodigo("op-0001")
        vm.cambiarPinNuevo("4321")
        vm.cambiarConfirmacion("4321")
        vm.recuperar()
        advanceUntilIdle()

        assertEquals("4321", pines.pinDe("OP-0001"))
        assertTrue(vm.ui.value.exito)
        assertNull(vm.ui.value.errorGeneral)
    }

    @Test
    fun `PIN que no coincide con la confirmacion se rechaza`() = runTest {
        val (vm, pines, _) = crearVm()

        vm.cambiarCodigo("OP-0001")
        vm.cambiarPinNuevo("4321")
        vm.cambiarConfirmacion("9999")
        vm.recuperar()
        advanceUntilIdle()

        assertEquals("Los PIN no coinciden", vm.ui.value.confirmacionError)
        assertNull(pines.pinDe("OP-0001"))
        assertFalse(vm.ui.value.exito)
    }

    @Test
    fun `codigo con formato invalido no toca el PIN guardado`() = runTest {
        val (vm, pines, _) = crearVm()

        vm.cambiarCodigo("XX")
        vm.cambiarPinNuevo("4321")
        vm.cambiarConfirmacion("4321")
        vm.recuperar()
        advanceUntilIdle()

        assertTrue(vm.ui.value.codigoError != null)
        assertNull(pines.pinDe("OP-0001"))
    }

    @Test
    fun `usuario inexistente reporta error general`() = runTest {
        val (vm, pines, _) = crearVm()

        vm.cambiarCodigo("OP-9999")
        vm.cambiarPinNuevo("4321")
        vm.cambiarConfirmacion("4321")
        vm.recuperar()
        advanceUntilIdle()

        assertEquals("No existe un usuario con ese código", vm.ui.value.errorGeneral)
        assertNull(pines.pinDe("OP-9999"))
    }

    @Test
    fun `editar un campo borra su error`() {
        val (vm, _, _) = crearVm()

        vm.cambiarPinNuevo("x")
        assertEquals("", vm.ui.value.codigo)
        // Al escribir de nuevo, el error previo de formato desaparece.
        vm.cambiarCodigo("XX")
        vm.recuperar()
        assertTrue(vm.ui.value.codigoError != null)
        vm.cambiarCodigo("OP-0001")
        assertNull(vm.ui.value.codigoError)
    }
}
