package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.domain.usecase.HashMarca
import cl.smartvolt.asistencia.domain.usecase.MarcaHash
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class HashMarcaTest {

    @Test
    fun hash_es_deterministico() {
        val h1 = HashMarca.calcular("GENESIS", "id-1", "OP-0001", "IN", -33.4180, -70.6050, 1000L, "VALIDA")
        val h2 = HashMarca.calcular("GENESIS", "id-1", "OP-0001", "IN", -33.4180, -70.6050, 1000L, "VALIDA")
        assertEquals(h1, h2)
    }

    private fun marca(
        id: String,
        previo: String,
        usuarioId: String = "OP-0001",
        timestamp: Long = 1000L,
        estado: String = "VALIDA",
    ): MarcaHash {
        val hash = HashMarca.calcular(
            previo, id, usuarioId, "IN", -33.4180, -70.6050, timestamp, estado,
        )
        return MarcaHash(id, usuarioId, "IN", -33.4180, -70.6050, timestamp, estado, previo, hash)
    }

    @Test
    fun detecta_una_marca_alterada() {
        val m1 = marca("m1", "GENESIS", timestamp = 1L)
        val m2 = marca("m2", m1.hash, timestamp = 2L)
        val alterada = m2.copy(estado = "RECHAZADA") // el hash ya no coincide con el contenido

        val resultado = HashMarca.verificarCadena(listOf(m1, alterada))

        assertFalse(resultado.integra)
        assertEquals(listOf("m2"), resultado.invalidas)
    }
}
