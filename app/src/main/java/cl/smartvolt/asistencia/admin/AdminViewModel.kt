package cl.smartvolt.asistencia.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cl.smartvolt.asistencia.data.repository.AttendanceRepository
import cl.smartvolt.asistencia.modelo.EstadoHoraExtra
import cl.smartvolt.asistencia.modelo.EstadoMarca
import cl.smartvolt.asistencia.modelo.Rol
import cl.smartvolt.asistencia.modelo.UsuarioEntity
import cl.smartvolt.asistencia.domain.usecase.ExportarMarcasCsv
import cl.smartvolt.asistencia.domain.usecase.HashMarca
import cl.smartvolt.asistencia.domain.usecase.MarcaHash
import cl.smartvolt.asistencia.viewmodel.SessionState
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import javax.inject.Inject

private const val MAX_ALERTAS = 20

/** Marca sospechosa o rechazada, para la lista de alertas (solo lectura) del administrador. */
data class AlertaResumen(
    val marcaId: String,
    val usuarioId: String,
    val faenaId: String,
    val estado: EstadoMarca,
    val motivo: String,
    val timestampUtc: Long,
)

/** Métricas y resumen administrativo para el panel de administración. */
data class AdminMetricas(
    val totalMarcas: Int = 0,
    val marcasValidas: Int = 0,
    val marcasSospechosas: Int = 0,
    val marcasRechazadas: Int = 0,
    val marcasPendientesSync: Int = 0,
    val marcasPorUsuario: Map<String, Int> = emptyMap(),
    val marcasPorEstado: Map<EstadoMarca, Int> = emptyMap(),
    val marcasPorFaena: Map<String, Int> = emptyMap(),
    val horasExtraTotales: Int = 0,
    val horasExtraPendientes: Int = 0,
    val horasExtraAprobadas: Int = 0,
    val horasExtraAprobadasHoras: Double = 0.0,
    val horasExtraRechazadas: Int = 0,
    /** Porcentaje de marcas sospechosas o rechazadas sobre el total de cada faena. */
    val noValidasPorFaenaPct: Map<String, Double> = emptyMap(),
    val alertas: List<AlertaResumen> = emptyList(),
    val cadenaIntegra: Boolean? = null,
    val marcasVerificadas: Int = 0,
    val marcasAlteradas: Int = 0,
    val marcasNoVerificables: Int = 0,
    val cargando: Boolean = true,
    val error: String? = null,
    val exportando: Boolean = false,
)

/** Formatea las métricas y alertas como líneas de texto para informes o PDF. */
fun AdminMetricas.comoLineas(ahoraMs: Long = System.currentTimeMillis()): List<String> = buildList {
    val fechaStr = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(Date(ahoraMs))
    add("REPORTE ADMINISTRATIVO SMART-VOLT")
    add("Generado: $fechaStr")
    add("----------------------------------------")
    add("MÉTRICAS DE ASISTENCIA:")
    add("  • Total de marcas: $totalMarcas")
    add("  • Válidas: $marcasValidas")
    add("  • Sospechosas: $marcasSospechosas")
    add("  • Rechazadas: $marcasRechazadas")
    add("  • Pendientes de sync: $marcasPendientesSync")
    add("")
    add("NO VÁLIDAS POR FAENA:")
    noValidasPorFaenaPct.entries.sortedBy { it.key }.forEach { (faena, pct) ->
        val count = marcasPorFaena[faena] ?: 0
        add("$faena: ${"%.1f".format(Locale.US, pct)} % ($count marcas)")
    }
    add("")
    add("GESTIÓN DE HORAS EXTRA:")
    add("  • Solicitudes totales: $horasExtraTotales")
    add("  • Pendientes: $horasExtraPendientes")
    add("  • Aprobadas: $horasExtraAprobadas ($horasExtraAprobadasHoras h)")
    add("  • Rechazadas: $horasExtraRechazadas")
    add("")
    add("INTEGRIDAD DE CADENA HASH:")
    cadenaIntegra?.let { integra ->
        add("  • Estado: ${if (integra) "ÍNTEGRA" else "ALTERADA"}")
        add("  • Verificadas: $marcasVerificadas")
        if (marcasAlteradas > 0) add("  • Alteradas detectadas: $marcasAlteradas")
        if (marcasNoVerificables > 0) add("  • Sin hash (semilla): $marcasNoVerificables")
    } ?: add("  • Estado: Sin verificar")
    add("")
    add("ALERTAS RECIENTES (${alertas.size}):")
    if (alertas.isEmpty()) {
        add("  (Sin alertas registradas)")
    } else {
        alertas.take(10).forEach { a ->
            val f = SimpleDateFormat("dd/MM HH:mm", Locale.getDefault()).format(Date(a.timestampUtc))
            add("  • [$f] ${a.usuarioId} (${a.faenaId}) - ${a.estado}: ${a.motivo}")
        }
    }
}

@HiltViewModel
class AdminViewModel @Inject constructor(
    private val repo: AttendanceRepository,
    private val session: SessionState,
) : ViewModel() {

    private val _metricas = MutableStateFlow(AdminMetricas())
    val metricas: StateFlow<AdminMetricas> = _metricas

    private val _csv = MutableStateFlow<String?>(null)
    val csv: StateFlow<String?> = _csv

    private val _pdf = MutableStateFlow<List<String>?>(null)
    val pdf: StateFlow<List<String>?> = _pdf

    private val _usuarios = MutableStateFlow<List<UsuarioEntity>>(emptyList())
    val usuarios: StateFlow<List<UsuarioEntity>> = _usuarios

    /** Capataces de la faena, para asignarles operarios. */
    private val _capataces = MutableStateFlow<List<UsuarioEntity>>(emptyList())
    val capataces: StateFlow<List<UsuarioEntity>> = _capataces

    /** Mensaje de éxito o error de la gestión de usuarios. */
    private val _mensajeUsuarios = MutableStateFlow<String?>(null)
    val mensajeUsuarios: StateFlow<String?> = _mensajeUsuarios

    /** Lista los usuarios de la faena del administrador conectado. */
    fun cargarUsuarios() = viewModelScope.launch {
        val faena = session.usuario.value?.faenaId ?: return@launch
        val todos = repo.usuariosDeFaena(faena).sortedBy { it.nombre.ifBlank { it.id } }
        _usuarios.value = todos
        _capataces.value = todos.filter { it.rol == Rol.CAPATAZ }
    }

    /** Asigna (o quita) el capataz de un operario para formar la cuadrilla. */
    fun asignarCapataz(operarioId: String, capatazId: String?) = viewModelScope.launch {
        val ok = repo.asignarCapataz(operarioId, capatazId)
        _mensajeUsuarios.value = when {
            !ok -> "No se pudo asignar el operario"
            capatazId == null -> "Operario desasignado de la cuadrilla"
            else -> "Operario asignado al capataz"
        }
        cargarUsuarios()
    }

    /**
     * Crea un capataz u operario. El identificador puede ser un correo o un
     * nombre de usuario; la clave es el PIN de 4 dígitos con el que entrará.
     */
    fun crearUsuario(id: String, nombre: String, rol: Rol, pin: String) = viewModelScope.launch {
        val limpio = id.trim().lowercase()
        val faena = session.usuario.value?.faenaId
        when {
            limpio.length < 3 -> _mensajeUsuarios.value = "El correo o usuario debe tener al menos 3 caracteres"
            nombre.isBlank() -> _mensajeUsuarios.value = "Ingresa el nombre del trabajador"
            pin.length != 4 || pin.any { !it.isDigit() } -> _mensajeUsuarios.value = "La clave debe tener 4 dígitos"
            faena == null -> _mensajeUsuarios.value = "No hay una faena asociada a tu sesión"
            else -> {
                val creado = repo.crearUsuario(
                    UsuarioEntity(
                        id = limpio, rol = rol, faenaId = faena, frenteId = null,
                        deviceId = null, nombre = nombre.trim(), pin = pin,
                    )
                )
                _mensajeUsuarios.value = if (creado) {
                    "Usuario $nombre creado correctamente"
                } else {
                    "Ya existe un usuario con ese correo o nombre"
                }
                cargarUsuarios()
            }
        }
    }

    fun limpiarMensajeUsuarios() {
        _mensajeUsuarios.value = null
    }

    /** Carga métricas, alertas e integridad de hashes desde Room. */
    fun cargarMetricas() = viewModelScope.launch {
        _metricas.value = _metricas.value.copy(cargando = true, error = null)
        try {
            val marcas = repo.todasLasMarcas().first()
            val horasExtra = repo.todasLasHorasExtra()

            val total = marcas.size
            val validas = marcas.count { it.estado == EstadoMarca.VALIDA }
            val sospechosas = marcas.count { it.estado == EstadoMarca.SOSPECHOSA }
            val rechazadas = marcas.count { it.estado == EstadoMarca.RECHAZADA }
            val pendientesSync = marcas.count { it.syncEstado.name != "SINCRONIZADO" }

            val porUsuario = marcas.groupingBy { it.usuarioId }.eachCount()
            val porEstado = marcas.groupingBy { it.estado }.eachCount()
            val porFaena = marcas.groupingBy { it.faenaId }.eachCount()

            val heTotales = horasExtra.size
            val hePendientes = horasExtra.count { it.estado == EstadoHoraExtra.PENDIENTE }
            val heAprobadas = horasExtra.filter { it.estado == EstadoHoraExtra.APROBADA }
            val heAprobadasCount = heAprobadas.size
            val heAprobadasHoras = heAprobadas.sumOf { it.horas }
            val heRechazadas = horasExtra.count { it.estado == EstadoHoraExtra.RECHAZADA }

            val noValidasPorFaenaPct = porFaena.mapValues { (faenaId, totalFaena) ->
                if (totalFaena == 0) 0.0 else {
                    val noValidas = marcas.count { it.faenaId == faenaId && it.estado != EstadoMarca.VALIDA }
                    (noValidas.toDouble() / totalFaena) * 100.0
                }
            }

            val alertas = marcas
                .filter { it.estado == EstadoMarca.SOSPECHOSA || it.estado == EstadoMarca.RECHAZADA }
                .sortedByDescending { it.timestampUtc }
                .take(MAX_ALERTAS)
                .map {
                    AlertaResumen(
                        marcaId = it.id,
                        usuarioId = it.usuarioId,
                        faenaId = it.faenaId,
                        estado = it.estado,
                        motivo = it.motivo,
                        timestampUtc = it.timestampUtc,
                    )
                }

            val marcasHash = marcas.map {
                MarcaHash(
                    id = it.id,
                    usuarioId = it.usuarioId,
                    tipo = it.tipo.name,
                    lat = it.lat,
                    lon = it.lon,
                    timestampUtc = it.timestampUtc,
                    estado = it.estado.name,
                    hashPrevio = it.hashPrevio,
                    hash = it.hash
                )
            }
            val verificacion = HashMarca.verificarCadena(marcasHash)

            _metricas.value = AdminMetricas(
                totalMarcas = total,
                marcasValidas = validas,
                marcasSospechosas = sospechosas,
                marcasRechazadas = rechazadas,
                marcasPendientesSync = pendientesSync,
                marcasPorUsuario = porUsuario,
                marcasPorEstado = porEstado,
                marcasPorFaena = porFaena,
                horasExtraTotales = heTotales,
                horasExtraPendientes = hePendientes,
                horasExtraAprobadas = heAprobadasCount,
                horasExtraAprobadasHoras = heAprobadasHoras,
                horasExtraRechazadas = heRechazadas,
                noValidasPorFaenaPct = noValidasPorFaenaPct,
                alertas = alertas,
                cadenaIntegra = verificacion.integra,
                marcasVerificadas = verificacion.verificadas,
                marcasAlteradas = verificacion.invalidas.size,
                marcasNoVerificables = verificacion.noVerificables,
                cargando = false,
            )
        } catch (e: Exception) {
            _metricas.value = _metricas.value.copy(
                cargando = false,
                error = e.message ?: "Error al cargar métricas administrativas"
            )
        }
    }

    fun exportarCsv() = viewModelScope.launch {
        _metricas.value = _metricas.value.copy(exportando = true)
        try {
            val marcas = repo.todasLasMarcas().first()
            val textoCsv = ExportarMarcasCsv.construir(marcas)
            _csv.value = textoCsv
        } catch (e: Exception) {
            _metricas.value = _metricas.value.copy(error = "Error al exportar CSV: ${e.message}")
        } finally {
            _metricas.value = _metricas.value.copy(exportando = false)
        }
    }

    fun limpiarExportacion() {
        _csv.value = null
    }

    fun exportarPdf() = viewModelScope.launch {
        _metricas.value = _metricas.value.copy(exportando = true)
        try {
            val lineas = _metricas.value.comoLineas()
            _pdf.value = lineas
        } catch (e: Exception) {
            _metricas.value = _metricas.value.copy(error = "Error al exportar PDF: ${e.message}")
        } finally {
            _metricas.value = _metricas.value.copy(exportando = false)
        }
    }

    fun limpiarPdf() {
        _pdf.value = null
    }

    fun cerrarSesion() = session.cerrarSesion()
}
