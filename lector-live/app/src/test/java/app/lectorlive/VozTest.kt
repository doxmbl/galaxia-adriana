package app.lectorlive

import org.junit.Assert.assertEquals
import org.junit.Test

class VozTest {
    /** Es como lo busca el motor de voz; si cambia, la app se cierra al hablar. */
    @Test fun elMotorEncuentraAlOyente() {
        val m = Class.forName("app.lectorlive.servicio.Oyente").getMethod("invoke", FloatArray::class.java)
        assertEquals(Integer::class.java, m.returnType)
    }
}
