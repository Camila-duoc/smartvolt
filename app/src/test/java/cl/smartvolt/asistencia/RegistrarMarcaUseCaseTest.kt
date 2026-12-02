package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.domain.antifraude.RuleEngine
import cl.smartvolt.asistencia.domain.usecase.RegistrarMarcaUseCase
import cl.smartvolt.asistencia.domain.usecase.TrustedClock
import cl.smartvolt.asistencia.modelo.BeaconAutorizado
import cl.smartvolt.asistencia.modelo.EstadoMarca
import cl.smartvolt.asistencia.modelo.EstadoSistema
import cl.smartvolt.asistencia.modelo.LatLon
import cl.smartvolt.asistencia.modelo.LecturaBle
import cl.smartvolt.asistencia.modelo.MarcaEntity
import cl.smartvolt.asistencia.modelo.Perimetro
import cl.smartvolt.asistencia.modelo.TipoMarca
import cl.smartvolt.asistencia.modelo.TipoPerimetro
import cl.smartvolt.asistencia.modelo.UbicacionCapturada
import cl.smartvolt.asistencia.modelo.Veredicto
import cl.smartvolt.asistencia.sensors.BleScanner
import cl.smartvolt.asistencia.sensors.LocationProvider
import cl.smartvolt.asistencia.sensors.SystemStateProvider
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pruebas del caso de uso que registra una marca de asistencia.
 *
 * Es la pieza con más lógica del dominio: obtiene perímetro y beacons del
 * repositorio, captura GPS/BLE, evalúa las reglas antifraude, calcula el hash
 * encadenado y guarda la marca. Aquí se reemplazan los sensores y la base de
 * datos por dobles, así el test es determinista y no necesita Android.
 */
class RegistrarMarcaUseCaseTest {

    /** Reloj fijo: sin esto el timestamp y el hash cambiarían en cada corrida. */
    private class RelojFijo : TrustedClock() {
        override fun nowUtcMs(): Long = 1_700_000_000_000L
        override fun elapsedMs(): Long = 5_000L
    }

    private class GpsFijo(private val ubicacion: UbicacionCapturada?) : LocationProvider {
        var referenciaPedida: LatLon? = null
        override suspend fun obtener(referencia: LatLon): UbicacionCapturada? {
            referenciaPedida = referencia
            return ubicacion
        }
    }

    private class BleFijo(private val lecturas: List<LecturaBle>) : BleScanner {
        override suspend fun escanear(
            autorizados: List<BeaconAutorizado>,
            ventanaMs: Long,
        ): List<LecturaBle> = lecturas
    }

    private class SistemaFijo(
        private val estado: EstadoSistema = EstadoSistema(modoDesarrollador = false, horaAutomatica = true),
    ) : SystemStateProvider {
        override fun estado(): EstadoSistema = estado
    }

    /**
     * Doble del repositorio. La interfaz trae `TODO(...)` por defecto en cada
     * función, así que solo se sobrescribe lo que este caso de uso realmente usa.
     */
    private class RepoFalso(
        var perimetro: Perimetro? = PERIMETRO,
        var beacons: List<BeaconAutorizado> = listOf(BEACON),
        var ultima: TipoMarca? = null,
        var hashPrevio: String = "GENESIS",
        var fallaAlGuardar: Boolean = false,
    ) : AttendanceRepository {
        var guardada: MarcaEntity? = null
        var lecturasGuardadas: List<LecturaBle> = emptyList()
        var veredictoGuardado: Veredicto? = null
        var ahoraGuardado: Long = 0

        override suspend fun perimetro(faenaId: String): Perimetro? = perimetro
        override suspend fun beacons(faenaId: String): List<BeaconAutorizado> = beacons
        override suspend fun ultimaMarcaValida(usuarioId: String): TipoMarca? = ultima
        override suspend fun ultimoHash(usuarioId: String): String = hashPrevio

        override suspend fun guardar(
            m: MarcaEntity,
            lecturas: List<LecturaBle>,
            v: Veredicto,
            ahoraMs: Long,
        ) {
            if (fallaAlGuardar) error("disco lleno")
            guardada = m
            lecturasGuardadas = lecturas
            veredictoGuardado = v
            ahoraGuardado = ahoraMs
        }
    }

    private fun caso(
        repo: RepoFalso = RepoFalso(),
        ubicacion: UbicacionCapturada? = DENTRO,
        lecturas: List<LecturaBle> = listOf(LecturaBle("BEACON-01", -60, 4)),
        estadoSistema: EstadoSistema = EstadoSistema(false, true),
    ) = RegistrarMarcaUseCase(
        repo = repo,
        location = GpsFijo(ubicacion),
        ble = BleFijo(lecturas),
        system = SistemaFijo(estadoSistema),
        engine = RuleEngine.porDefecto(),
        clock = RelojFijo(),
    ) to repo

    @Test
    fun `marca valida se guarda pendiente de sincronizar con hash encadenado`() = runTest {
        val (useCase, repo) = caso()

        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)

        assertEquals(EstadoMarca.VALIDA, veredicto.estado)
        val marca = repo.guardada
        assertNotNull(marca)
        assertEquals("OP-0001", marca!!.usuarioId)
        assertEquals("F01", marca.faenaId)
        assertEquals(TipoMarca.IN, marca.tipo)
        assertEquals(1_700_000_000_000L, marca.timestampUtc)
        assertEquals(5_000L, marca.elapsedRealtimeMs)
        assertEquals("GENESIS", marca.hashPrevio)
        assertTrue(marca.hash.isNotBlank())
        // La marca nace pendiente: WorkManager la enviará al backend después.
        assertEquals(cl.smartvolt.asistencia.modelo.SyncEstado.PENDIENTE, marca.syncEstado)
        assertEquals(1, repo.lecturasGuardadas.size)
        assertEquals(1_700_000_000_000L, repo.ahoraGuardado)
    }

    @Test
    fun `el hash se encadena con el ultimo hash del usuario`() = runTest {
        val (primero, repo1) = caso()
        primero("OP-0001", "F01", TipoMarca.IN)
        val hash1 = repo1.guardada!!.hash

        val (segundo, repo2) = caso(repo = RepoFalso(hashPrevio = hash1, ultima = TipoMarca.IN))
        segundo("OP-0001", "F01", TipoMarca.OUT)

        assertEquals(hash1, repo2.guardada!!.hashPrevio)
        // Distinto hash porque cambia el tipo de marca.
        assertTrue(repo2.guardada!!.hash != hash1)
    }

    @Test
    fun `sin perimetro cargado el caso de uso falla de forma explicita`() = runTest {
        val (useCase, repo) = caso(repo = RepoFalso(perimetro = null))

        val error = runCatching { useCase("OP-0001", "F01", TipoMarca.IN) }.exceptionOrNull()

        assertTrue(error is IllegalStateException)
        assertTrue(error!!.message!!.contains("sin perímetro"))
        // No se guarda nada si no hay perímetro.
        assertEquals(null, repo.guardada)
    }

    @Test
    fun `ubicacion simulada rechaza la marca`() = runTest {
        val (useCase, repo) = caso(ubicacion = DENTRO.copy(isMock = true))

        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)

        assertEquals(EstadoMarca.RECHAZADA, veredicto.estado)
        assertTrue(veredicto.motivo.contains("mock", ignoreCase = true))
        // Aun rechazada se guarda, para que quede la evidencia y sea auditable.
        assertEquals(EstadoMarca.RECHAZADA, repo.guardada!!.estado)
    }

    @Test
    fun `fuera del perimetro queda sospechosa y requiere visacion`() = runTest {
        val (useCase, _) = caso(ubicacion = UbicacionCapturada(-33.50, -70.52, 10f, false))

        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)

        assertEquals(EstadoMarca.SOSPECHOSA, veredicto.estado)
        assertEquals(SeveridadAdvertencia, veredicto.resultados.first { it.regla == "GEOFENCE" }.severidad)
        assertTrue(veredicto.resultados.none { it.regla == "GEOFENCE" && it.aprobada })
    }

    @Test
    fun `sin beacon autorizado queda sospechosa`() = runTest {
        val (useCase, _) = caso(lecturas = listOf(LecturaBle("OTRO-BEACON", -40, 3)))

        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)

        assertEquals(EstadoMarca.SOSPECHOSA, veredicto.estado)
        assertTrue(veredicto.resultados.any { it.regla == "BEACON" && !it.aprobada })
    }

    @Test
    fun `beacon con senal debil no cuenta como presencia`() = runTest {
        // rssiMinimo del beacon es -70: -90 está por debajo.
        val (useCase, _) = caso(lecturas = listOf(LecturaBle("BEACON-01", -90, 2)))

        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)

        assertEquals(EstadoMarca.SOSPECHOSA, veredicto.estado)
    }

    @Test
    fun `salida sin entrada previa se rechaza`() = runTest {
        val (useCase, _) = caso()

        val veredicto = useCase("OP-0001", "F01", TipoMarca.OUT)

        assertEquals(EstadoMarca.RECHAZADA, veredicto.estado)
        assertTrue(veredicto.resultados.any { it.regla == "SECUENCIA" && !it.aprobada })
    }

    @Test
    fun `entrada duplicada se rechaza`() = runTest {
        val (useCase, _) = caso(repo = RepoFalso(ultima = TipoMarca.IN))

        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)

        assertEquals(EstadoMarca.RECHAZADA, veredicto.estado)
        assertTrue(veredicto.motivo.contains("duplicada"))
    }

    @Test
    fun `modo desarrollador activo marca la asistencia como sospechosa`() = runTest {
        val (useCase, _) = caso(estadoSistema = EstadoSistema(modoDesarrollador = true, horaAutomatica = true))
        val veredicto = useCase("OP-0001", "F01", TipoMarca.IN)
        // MODO_DESARROLLADOR es una ADVERTENCIA: la marca se registra, pero
        // queda como sospechosa para que un supervisor la revise.
        assertEquals(EstadoMarca.SOSPECHOSA, veredicto.estado)
        assertTrue(veredicto.motivo.contains("desarrollador", ignoreCase = true))
    }

    @Test
    fun `una falla al guardar se propaga y no se reporta exito`() = runTest {
        val (useCase, repo) = caso(repo = RepoFalso(fallaAlGuardar = true))

        val error = runCatching { useCase("OP-0001", "F01", TipoMarca.IN) }.exceptionOrNull()

        assertTrue(error is IllegalStateException)
        assertEquals(null, repo.guardada)
    }

    private companion object {
        val SeveridadAdvertencia = cl.smartvolt.asistencia.modelo.Severidad.ADVERTENCIA

        val PERIMETRO = Perimetro(
            tipo = TipoPerimetro.CIRCULO,
            centro = LatLon(-33.35, -70.52),
            radioM = 300.0,
        )
        val BEACON = BeaconAutorizado(uuid = "BEACON-01", rssiMinimo = -70, frenteId = null)
        val DENTRO = UbicacionCapturada(lat = -33.3501, lon = -70.5202, accuracyM = 5f, isMock = false)
    }
}
