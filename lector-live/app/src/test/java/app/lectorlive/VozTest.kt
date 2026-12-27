package app.lectorlive

import org.junit.Assert.assertEquals
import org.junit.Test

class VozTest {
    /** Es como lo busca el motor de voz; si cambia, la app se cierra al hablar. */
    @Test fun elMotorEncuentraAlOyente() {
        val m = Class.forName("app.lectorlive.servicio.Oyente").getMethod("invoke", FloatArray::class.java)
        assertEquals(Integer::class.java, m.returnType)
    }

    @org.junit.Test fun `la memoria del sonido siempre es multiplo de cuatro`() {
        for (hercios in listOf(16_000, 22_050, 24_000, 44_100)) for (minimo in listOf(-2, 0, 7_056, 22_049, 30_002)) {
            val m = app.lectorlive.servicio.Voz.memoria(minimo, hercios)
            org.junit.Assert.assertEquals(0, m % 4); org.junit.Assert.assertTrue(m >= hercios && m >= minimo)
        }
    }
}
