package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.data.remote.clima.ClimaActual
import cl.smartvolt.asistencia.data.remote.clima.ClimaApi
import cl.smartvolt.asistencia.data.remote.clima.ClimaRepositorio
import cl.smartvolt.asistencia.data.remote.clima.ClimaRespuesta
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.modelo.FaenaEntity
import cl.smartvolt.asistencia.modelo.Rol
import cl.smartvolt.asistencia.modelo.TipoPerimetro
import cl.smartvolt.asistencia.modelo.UbicacionCompartida
import cl.smartvolt.asistencia.modelo.UsuarioEntity
import cl.smartvolt.asistencia.viewmodel.ClimaViewModel
import cl.smartvolt.asistencia.viewmodel.SessionState
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/**
 * Pruebas del ViewModel que consume la API externa (Open-Meteo).
 *
 * Se usa un `ClimaApi` falso para no depender de internet: lo que se valida es
 * la lógica propia (elegir coordenadas, degradar sin bloquear la app y traducir
 * la respuesta a la tarjeta), no la disponibilidad del servicio externo.
 */
class ClimaViewModelTest {

    @get:Rule
    val mainDispatcherRule = MainDispatcherRule()

    /** API falsa: devuelve una respuesta fija o lanza el error configurado. */
    private class ApiFalsa(
        private val respuesta: ClimaRespuesta? = null,
        private val falla: Exception? = null,
    ) : ClimaApi {
        var ultimaLat: Double? = null
        var ultimaLon: Double? = null

        override suspend fun climaActual(
            latitud: Double,
            longitud: Double,
            actual: String,
            zona: String,
        ): ClimaRespuesta {
            ultimaLat = latitud
            ultimaLon = longitud
            falla?.let { throw it }
            return respuesta ?: ClimaRespuesta()
        }
    }

    private class RepoFalsoClima(
        private val faena: FaenaEntity?,
        private val compartida: UbicacionCompartida? = null,
    ) : AttendanceRepository {
        override suspend fun faena(id: String): FaenaEntity? = faena
        override suspend fun ubicacionCompartida(): UbicacionCompartida? = compartida
    }

    private val faena = FaenaEntity(
        id = "F01",
        nombre = "Faena Andes",
        tipoPerimetro = TipoPerimetro.CIRCULO,
        centroLat = -33.35,
        centroLon = -70.52,
        radioM = 300.0,
        poligonoJson = null,
    )

    private val usuario = UsuarioEntity(
        id = "OP-0001",
        rol = Rol.OPERARIO,
        faenaId = "F01",
        frenteId = null,
        deviceId = "DEV-01",
    )

    private fun sesion(usuario: UsuarioEntity?): SessionState =
        SessionState().apply { this.usuario.value = usuario }

    private fun respuestaOk(temperatura: Double = 19.2) = ClimaRespuesta(
        latitude = -33.35,
        longitude = -70.52,
        timezone = "America/Santiago",
        current = ClimaActual(
            time = "2026-11-29T10:00",
            temperatura = temperatura,
            vientoKmh = 7.3,
            codigoClima = 2,
        ),
    )

    @Test
    fun `sin sesion activa no consulta la api`() = runTest {
        val api = ApiFalsa(respuestaOk())
        val vm = ClimaViewModel(ClimaRepositorio(api), RepoFalsoClima(faena), sesion(null))

        vm.cargar()
        advanceUntilIdle()

        assertEquals("No hay sesión activa", vm.ui.value.error)
        assertNull(api.ultimaLat)
    }

    @Test
    fun `usa la ubicacion compartida por administracion`() = runTest {
        val api = ApiFalsa(respuestaOk())
        val compartida = UbicacionCompartida(lat = -33.40, lon = -70.60)
        val vm = ClimaViewModel(ClimaRepositorio(api), RepoFalsoClima(faena, compartida), sesion(usuario))

        vm.cargar()
        advanceUntilIdle()

        assertEquals(-33.40, api.ultimaLat!!, 0.0001)
        assertEquals(-70.60, api.ultimaLon!!, 0.0001)
        assertNotNull(vm.ui.value.clima)
        assertEquals("Faena Andes", vm.ui.value.nombreFaena)
    }

    @Test
    fun `sin ubicacion compartida usa el centro de la faena`() = runTest {
        val api = ApiFalsa(respuestaOk())
        val vm = ClimaViewModel(ClimaRepositorio(api), RepoFalsoClima(faena), sesion(usuario))

        vm.cargar()
        advanceUntilIdle()

        assertEquals(-33.35, api.ultimaLat!!, 0.0001)
        assertEquals(-70.52, api.ultimaLon!!, 0.0001)
        assertEquals(19.2, vm.ui.value.clima!!.temperaturaC, 0.0001)
        assertEquals("Parcialmente nublado", vm.ui.value.clima!!.descripcion)
        assertEquals(7.3, vm.ui.value.clima!!.vientoKmh, 0.0001)
    }

    @Test
    fun `faena sin coordenadas reporta error sin llamar a la api`() = runTest {
        val api = ApiFalsa(respuestaOk())
        val vm = ClimaViewModel(ClimaRepositorio(api), RepoFalsoClima(null), sesion(usuario))

        vm.cargar()
        advanceUntilIdle()

        assertEquals("La faena no tiene coordenadas configuradas", vm.ui.value.error)
        assertNull(api.ultimaLat)
    }

    @Test
    fun `si la api falla el error queda en la tarjeta y no se propaga`() = runTest {
        val api = ApiFalsa(falla = java.io.IOException("timeout"))
        val vm = ClimaViewModel(ClimaRepositorio(api), RepoFalsoClima(faena), sesion(usuario))

        vm.cargar()
        advanceUntilIdle()

        val ui = vm.ui.value
        assertEquals(false, ui.cargando)
        assertNull(ui.clima)
        assertTrue(ui.error!!.startsWith("Clima no disponible"))
        assertTrue(ui.error!!.contains("timeout"))
    }

    @Test
    fun `respuesta sin bloque current se informa como error`() = runTest {
        val api = ApiFalsa(ClimaRespuesta(latitude = -33.35, longitude = -70.52, current = null))
        val vm = ClimaViewModel(ClimaRepositorio(api), RepoFalsoClima(faena), sesion(usuario))

        vm.cargar()
        advanceUntilIdle()

        assertNull(vm.ui.value.clima)
        assertNotNull(vm.ui.value.error)
    }
}
