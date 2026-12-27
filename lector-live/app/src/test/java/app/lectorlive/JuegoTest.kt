package app.lectorlive

import app.lectorlive.nucleo.*
import org.junit.Assert.*
import org.junit.Test

class JuegoTest {
    private val cuadro = IntArray(Pais.LADO * Pais.LADO) { i ->
        val x = i % Pais.LADO; val y = i / Pais.LADO
        if (x in 40..215 && y in 40..215) 0xFF112233.toInt() else 0
    }
    private fun juego(o: OpcionesJuego = OpcionesJuego()) = Juego({ it.run() }) { cuadro }.apply { preparar(o); empezar() }
    private fun p(n: Int) = Persona("$n", "u$n", "Persona $n")
    private fun Juego.dice(n: Int, t: String) = recibir(Evento.Comentario(p(n), t))
    private fun Juego.parte(e: Int) = marcador.value.puntos[e - 1].parte
    private fun Juego.gente() = marcador.value.puntos.map { it.gente }

    @Test fun `solo cuenta un numero del 1 al 9`() {
        for ((t, n) in listOf("3" to 3, " 9 " to 9, "５" to 5, "7️⃣" to 7)) assertEquals(n, Juego.numero(t))
        for (t in listOf("0", "10", "33", "3 hola", "", "tres", "½")) assertNull(t, Juego.numero(t))
    }

    @Test fun `el equipo no cambia hasta salir y volver a entrar`() {
        val j = juego()
        j.dice(1, "3"); j.dice(1, "5"); j.dice(1, "1")
        assertEquals(listOf(0, 0, 1, 0, 0, 0, 0, 0, 0), j.gente())
        j.recibir(Evento.Entrada(p(1)))
        j.dice(1, "5"); j.dice(1, "2")
        assertEquals(listOf(0, 0, 0, 0, 1, 0, 0, 0, 0), j.gente())
    }

    @Test fun `volver a entrar sin elegir conserva el equipo`() {
        val j = juego()
        j.dice(1, "4"); j.recibir(Evento.Entrada(p(1))); j.recibir(Evento.Monedas(p(1), 10))
        assertEquals(.02f, j.parte(4), .002f)
    }

    @Test fun `quien regala sin elegir juega y todavia puede elegir`() {
        val j = juego()
        j.dice(1, "1")
        j.recibir(Evento.Monedas(p(2), 5))
        assertEquals(1, j.gente()[1])
        j.dice(2, "8")
        assertEquals(1, j.gente()[7]); assertEquals(0, j.gente()[1])
    }

    @Test fun `los comentarios viejos no eligen y sin empezar no pasa nada`() {
        val j = juego()
        j.recibir(Evento.Comentario(p(1), "3", reciente = false))
        j.parar(); j.dice(1, "2"); j.recibir(Evento.Monedas(p(1), 50))
        assertEquals(0, j.gente().sum()); assertEquals(0f, j.parte(2), 0f)
    }

    @Test fun `la dona saca diez naves y los taps se acumulan`() {
        val j = juego(); val salen = ArrayList<Ataque>(); j.alAtacar = { salen += it }
        j.dice(1, "2"); j.recibir(Evento.Monedas(p(1), 30))
        assertEquals(10, salen.size); assertTrue(salen.all { it.equipo.numero == 2 && it.nombre == "Persona 1" })
        salen.clear()
        repeat(4) { j.recibir(Evento.Likes(p(1), 15)) }
        assertEquals(1, salen.size)
    }

    @Test fun `la luna llena un pais, luego otro, y solo invade cuando no queda sitio`() {
        val l = Luna(List(2) { Pais(0x11223344, cuadro) })
        l.golpear(1, .0125f, null)
        assertEquals(.0125f, l.parte(1), .0002f)
        while (l.parte(1) < .5f) l.golpear(1, .01f, null)
        val propio = l.parte(1)
        // 21 de los 40 sitios son del equipo 1: los otros 19 se llenan sin quitarle nada.
        while (l.parte(2) + .01f < 19 / 40f) { l.golpear(2, .01f, null); assertEquals(propio, l.parte(1), .001f) }
        repeat(3) { l.golpear(2, .01f, null) }
        assertTrue(l.parte(1) < propio)
        while (l.golpear(2, .05f, null) != null) Unit
        assertEquals(1f, l.parte(2), .001f); assertEquals(0f, l.parte(1), .001f)
        assertTrue("todo pintado", l.pintura.none { it == 0 })
    }

    @Test fun `gana quien lo llena todo y despues nadie pinta`() {
        for (modo in Modo.entries) {
            val j = juego(OpcionesJuego(modo = modo, ritmo = Ritmo.RAPIDO))
            j.dice(1, "6")
            repeat(20) { j.recibir(Evento.Monedas(p(1), 1000)) }
            assertEquals(6, j.marcador.value.ganador?.numero)
            j.dice(2, "1"); j.recibir(Evento.Monedas(p(2), 500))
            assertEquals(0f, j.parte(1), .001f)
            j.reiniciar()
            assertNull(j.marcador.value.ganador); assertEquals(0f, j.parte(6), 0f)
        }
    }

    @Test fun `la explicacion nombra los nueve equipos`() {
        for (modo in Modo.entries) {
            val o = OpcionesJuego(modo); val t = Juego.explicacion(o).joinToString(" ")
            assertTrue(Juego.equipos(o).all { "${it.numero} ${it.nombre}" in t })
        }
    }
}
