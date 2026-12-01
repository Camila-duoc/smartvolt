package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.data.remote.clima.descripcionWmo
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * Pruebas del mapeo de códigos WMO de la API externa (Open-Meteo).
 * No requieren Android ni red: validan la lógica pura que se muestra en la
 * tarjeta de clima.
 */
class ClimaWmoTest {

    @Test
    fun `codigo despejado se traduce correctamente`() {
        assertEquals("Despejado", descripcionWmo(0))
    }

    @Test
    fun `codigos de lluvia se agrupan`() {
        assertEquals("Llovizna", descripcionWmo(51))
        assertEquals("Lluvia", descripcionWmo(63))
        assertEquals("Chubascos", descripcionWmo(81))
    }

    @Test
    fun `tormenta y nieve se reconocen`() {
        assertEquals("Tormenta", descripcionWmo(95))
        assertEquals("Tormenta con granizo", descripcionWmo(99))
        assertEquals("Nieve", descripcionWmo(71))
        assertEquals("Niebla", descripcionWmo(45))
    }

    @Test
    fun `codigo desconocido no rompe la interfaz`() {
        assertEquals("Sin información", descripcionWmo(1234))
    }
}
