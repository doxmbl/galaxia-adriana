package app.lectorlive

import app.lectorlive.nucleo.*
import org.junit.Assert.*
import org.junit.Test

class JuegoTest {
    private val cuadro = IntArray(Pais.LADO * Pais.LADO) { i ->
        val x = i % Pais.LADO; val y = i / Pais.LADO
        if (x in 40..215 && y in 40..215) 0xFF112233.toInt() else 0
    }
    private var ahora = 1L
    private fun juego(o: OpcionesJuego = OpcionesJuego()) = Juego({ it.run() }, { ahora }) { cuadro }.apply { preparar(o); empezar() }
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

    @Test fun `dejar de seguir y volver a seguir no suma dos veces`() {
        val j = juego(); var ataques = 0; j.alAtacar = { ataques++ }
        repeat(3) { j.recibir(Evento.Seguidor(p(1))) }
        assertEquals(1, ataques)
        j.recibir(Evento.Seguidor(p(2))); assertEquals(2, ataques)
    }

    @Test fun `los comentarios viejos no eligen y sin empezar no pasa nada`() {
        val j = juego()
        j.recibir(Evento.Comentario(p(1), "3", reciente = false))
        j.parar(); j.dice(1, "2"); j.recibir(Evento.Monedas(p(1), 50))
        assertEquals(0, j.gente().sum()); assertEquals(0f, j.parte(2), 0f)
    }

    @Test fun `las monedas y lo que manda cada regalo se cambian`() {
        val o = OpcionesJuego(escalones = Juego.ordenar(listOf(Escalon(50, 4, true), Escalon(5, 2), Escalon(5, 9))), taps = 0, porSeguir = 0, llenar = 100)
        assertEquals(listOf(Escalon(5, 2), Escalon(50, 4, true)), o.escalones)
        assertEquals(o.escalones, Juego.leerEscalones(Juego.escribirEscalones(o.escalones)))
        assertEquals(Juego.ESCALONES, Juego.leerEscalones(null)); assertEquals(Juego.ESCALONES, Juego.leerEscalones("roto:x"))
        assertEquals(6, Juego.ordenar((1..20).map { Escalon(it.toLong(), 500) }).size); assertEquals(Juego.MAS_VECES, Juego.ordenar(listOf(Escalon(0, 500))).single().veces)
        val j = juego(o); val salen = ArrayList<Ataque>(); j.alAtacar = { salen += it }
        j.dice(1, "2"); j.recibir(Evento.Monedas(p(1), 1)); assertEquals(2, salen.size); salen.clear()
        j.recibir(Evento.Monedas(p(1), 50)); assertEquals(4, salen.size); assertTrue(salen.all { it.meteorito }); salen.clear()
        // Con cero, los toques y seguir no mandan nada.
        j.recibir(Evento.Likes(p(1), 500)); j.recibir(Evento.Seguidor(p(3))); assertEquals(0, salen.size)
        assertEquals(.01f, o.porMoneda, 1e-6f)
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
        // Mientras quede luna libre, el equipo 2 no le quita nada al 1.
        while (l.parte(1) + l.parte(2) < .94f) { l.golpear(2, .005f, null); assertEquals(propio, l.parte(1), .001f) }
        repeat(14) { l.golpear(2, .01f, null) }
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

    @Test fun `al acabar el tiempo gana quien mas tiene y se sigue en el equipo`() {
        val j = juego(OpcionesJuego(minutos = 5))
        j.dice(1, "7"); j.dice(2, "2")
        j.recibir(Evento.Monedas(p(1), 20)); j.recibir(Evento.Monedas(p(2), 10))
        ahora += 4 * 60_000L; j.mirarReloj(); assertNull(j.marcador.value.ganador)
        j.parar(); ahora += 60 * 60_000L; j.empezar(); j.mirarReloj()
        assertNull("parado no corre el tiempo", j.marcador.value.ganador)
        ahora += 61_000; j.mirarReloj(); j.mirarReloj()
        assertEquals(7, j.marcador.value.ganador?.numero)
        assertEquals(1, j.marcador.value.puntos[6].victorias)
        j.reiniciar(); j.dice(1, "3")
        assertEquals(1, j.gente()[6]); assertEquals(1, j.marcador.value.puntos[6].victorias)
        assertEquals(ahora + 300_000, j.marcador.value.fin)
    }

    @Test fun `una ronda sin nadie vuelve a empezar`() {
        val j = juego(OpcionesJuego(minutos = 5)); ahora += 300_001; j.mirarReloj()
        assertNull(j.marcador.value.ganador); assertEquals(ahora + 300_000, j.marcador.value.fin)
    }

    @Test fun `el filtro entiende disfraces y respeta palabras normales`() {
        val f = Filtro(listOf("Plátano"))
        for (t in listOf("qué MIERDA", "m1erd@", "puuuta", "fuck you", "caralho", "un platano", "pendejos", "perrrra", "COÑO")) assertTrue(t, f.sucia(t))
        for (t in listOf("mi computadora", "la disputa", "hola 5 a 0", "escuchar", "¡Vamos!", "diputado", "3", "una pera", "un cono de helado", "100000")) assertFalse(t, f.sucia(t))
        assertEquals("qué m•••••, amigo", f.tapar("qué mierda, amigo"))
        val c = Evento.Comentario(Persona("1", "a", "Ana"), "eres un idiota")
        assertNull(Frases.de(c, OpcionesVoz())); assertNotNull(Frases.de(c, OpcionesVoz(filtrar = false)))
    }

    @Test fun `aunque las naves lleguen en desorden se ve lo mismo que en el juego`() {
        val cuadro = Pais(0x3366CC, IntArray(Pais.LADO * Pais.LADO) { 0xFF112233.toInt() })
        val l = Luna(listOf(cuadro, Pais(0xCC3333, cuadro.mapa)))
        val lienzo = Lienzo(l)
        val azar = kotlin.random.Random(5)
        val vuelan = List(60) { lienzo.mancha(l.golpear(1 + it % 2, .013f, null)!!) }.shuffled(azar).toMutableList()
        while (vuelan.isNotEmpty()) {
            vuelan.take(6).forEach { lienzo.extender(it, azar.nextFloat() * .4f) }
            vuelan.removeAll { !it.falta }
        }
        val visto = IntArray(l.pintura.size).also { lienzo.pixeles.asIntBuffer().get(it) }
        assertArrayEquals(l.pintura, visto)
    }

    @Test fun `el creador puede dar ganador aunque el live ya este cerrado`() {
        val j = juego()
        j.terminar(); assertNull("nadie tiene terreno", j.marcador.value.ganador)
        j.dice(1, "4"); j.dice(2, "8")
        j.recibir(Evento.Monedas(p(1), 5)); j.recibir(Evento.Monedas(p(2), 20))
        j.parar(); j.terminar(); j.terminar()
        assertEquals(8, j.marcador.value.ganador?.numero)
        assertTrue(j.marcador.value.cerrada)
        assertEquals(1, j.marcador.value.puntos[7].victorias)
        j.reiniciar(); assertFalse(j.marcador.value.cerrada)
    }
}
