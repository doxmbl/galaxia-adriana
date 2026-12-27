package app.lectorlive

import app.lectorlive.nucleo.Territorio
import org.junit.Assert.*
import org.junit.Test
import kotlin.random.Random

class TerritorioTest {
    @Test fun primeroLoLibreYLuegoLoAjeno() {
        val t = Territorio(Random(7))
        var turno = 0
        while (t.parte(0) > .05f) {
            val color = 1 + turno++ % 4
            val antes = t.dueno.copyOf()
            val propio = t.parte(color)
            val celdas = t.pintar(color, .04f)
            assertTrue("pisó a otro habiendo sitio", celdas.all { antes[it] == 0.toByte() })
            assertEquals(propio + .04f, t.parte(color), .001f)
        }
        // Lo último libre se completa con terreno de otros.
        t.pintar(1, .06f)
        assertEquals(0f, t.parte(0), .0001f)

        // Lleno: gana lo que pide, solo a costa de los demás, y junto a su frontera.
        val antes = t.dueno.copyOf()
        val propio = t.parte(2)
        val celdas = t.pintar(2, .05f)
        assertTrue(celdas.all { antes[it] != 0.toByte() && antes[it] != 2.toByte() })
        assertEquals(propio + .05f, t.parte(2), .001f)
        assertEquals(1f, (1..4).map(t::parte).sum(), .001f)
    }

    @Test fun unSoloColorPuedeGanarlo() {
        val t = Territorio(Random(1))
        repeat(30) { t.pintar(1 + it % 3, .05f) }
        repeat(30) { t.pintar(3, .05f) }
        assertEquals(1f, t.parte(3), .0001f)
        assertEquals(0, t.pintar(3, .05f).size)
    }

    @Test fun caeEnLaCaraQueSeVe() {
        val t = Territorio(Random(3))
        val primera = t.pintar(1, .01f, floatArrayOf(0f, 0f, 1f)).first()
        assertEquals(Territorio.ANCHO / 2f, (primera % Territorio.ANCHO).toFloat(), Territorio.ANCHO * .2f)
    }
}
