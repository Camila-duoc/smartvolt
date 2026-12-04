package cl.smartvolt.asistencia

import cl.smartvolt.asistencia.domain.usecase.ValidarLoginUseCase
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ValidarLoginUseCaseTest {

    private val validar = ValidarLoginUseCase()

    @Test
    fun acepta_correo_usuario_y_codigo_antiguo() {
        listOf("camila_cerda@gmail.com", "cristopher", "alisson", "OP-0001", "CAP-0001").forEach { codigo ->
            assertNull("El código $codigo debería ser válido", validar.validarCodigo(codigo))
        }
    }

    @Test
    fun rechaza_codigo_vacio_o_con_formato_incorrecto() {
        assertEquals("Ingresa tu correo o usuario", validar.validarCodigo("   "))
        assertEquals(
            "Ingresa un correo o usuario válido (mínimo 3 caracteres)",
            validar.validarCodigo("ab"),
        )
        assertEquals(
            "Ingresa un correo o usuario válido (mínimo 3 caracteres)",
            validar.validarCodigo("correo@sin-dominio"),
        )
    }

    @Test
    fun rechaza_pin_vacio_corto_o_con_letras() {
        assertEquals("Ingresa tu PIN", validar.validarPin(""))
        assertEquals("El PIN debe tener 4 dígitos", validar.validarPin("12"))
        assertEquals("El PIN debe tener 4 dígitos", validar.validarPin("12a4"))
    }
}
