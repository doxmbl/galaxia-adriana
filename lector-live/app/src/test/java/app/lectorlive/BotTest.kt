package app.lectorlive

import app.lectorlive.nucleo.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Las mismas pruebas que tiene el lector de iPhone en web-pruebas/nucleo.test.js. */
@RunWith(RobolectricTestRunner::class)
class BotTest {
    private var t = 0L
    private var z = 0
    private val b = Bot({ t }, { n -> minOf(z, n - 1) })
    private val nada = OpcionesBot()
    private fun c(id: String, texto: String, sigue: Boolean? = null, reciente: Boolean = true) = Evento.Comentario(Persona(id, "u$id", "N $id"), texto, reciente, sigue = sigue)

    @Test fun `contesta solo sin repetirse y sin tropezar con tildes ni mayusculas`() {
        val o = OpcionesBot(respuestas = listOf(Respuesta("edad, cuantos años", "{nombre}, tengo 25."), Respuesta("", "nunca"), Respuesta("país", "De Perú.")))
        fun di(x: String, quien: String? = "Ana", reciente: Boolean = true) = b.oir(c("1", x, reciente = reciente), o, quien).dice
        assertEquals("Ana, tengo 25.", di("¿Qué EDAD tienes?")); assertEquals("no lo dice otra vez enseguida", "", di("edad?")); t = 31_000; assertEquals("Ana, tengo 25.", di("CUÁNTOS AÑOS tienes"))
        assertEquals("", di("navedades")); assertEquals("De Perú.", di("de qué pais eres")); assertEquals("", di("hola")); t = 99_000; assertEquals("", di("edad", reciente = false))
        assertEquals("tengo 25.", di("edad", null)); t = 199_000; assertEquals("", b.oir(c("1", "mierda de edad"), o, "Ana", Filtro()).dice); assertEquals("", b.oir(c("1", "edad"), o.copy(contesta = false), "Ana").dice)
    }

    @Test fun `los recordatorios se turnan cada tantos minutos`() {
        val o = OpcionesBot(avisos = listOf("Uno", " ", "Dos"), cada = 5)
        assertNull(b.recordar(o)); t = 299_000; assertNull(b.recordar(o)); t = 300_000; assertEquals("Uno", b.recordar(o)); assertNull(b.recordar(o)); t = 600_000; assertEquals("Dos", b.recordar(o)); t = 900_000; assertEquals("Uno", b.recordar(o))
        t = 5_000_000; assertNull(b.recordar(o.copy(recuerda = false))); assertNull("al encenderlo espera su rato", b.recordar(o))
    }

    @Test fun `en el sorteo cada quien entra una vez y nadie gana dos veces`() {
        fun entra(id: String, x: String, sigue: Boolean? = null) = b.oir(c(id, x, sigue), nada, null).callar
        assertTrue("«Yo»" in b.abrirSorteo("Yo", true)); assertTrue(entra("1", "yo")); entra("1", "YO!!"); assertFalse(entra("2", "yo quiero ganar")); entra("3", "yo", false); entra("4", "yoyo"); entra("5", "yo", true)
        assertEquals("Sorteo: escribe «Yo». Van 3", b.letrero()); z = 2; assertEquals("u5", b.sacar()?.usuario); entra("9", "yo"); assertEquals("ya cerró", 3, b.estado.value.sorteo!!.gente.size)
        z = 0; assertEquals("u1", b.sacar()?.usuario); assertEquals("u2", b.sacar()?.usuario); assertNull(b.sacar())
    }

    @Test fun `el azar del sorteo reparte parejo`() {
        val n = HashMap<String, Int>()
        repeat(4_000) { val r = Bot(); r.abrirSorteo("yo", false); for (i in 1..4) r.oir(c("$i", "yo"), nada, null); n.merge(r.sacar()!!.id, 1, Int::plus) }
        assertEquals(4, n.size); assertTrue("$n", n.values.all { it in 800..1_200 })
    }

    @Test fun `un voto por persona y vale el ultimo`() {
        fun vota(id: String, x: String) = b.oir(c(id, x), nada, null).callar
        assertNull(b.abrirVoto("¿Qué jugamos?", listOf("Solo"))); assertEquals("Votación. ¿Qué jugamos? Escribe A para Free Fire, B para Roblox o C para Minecraft.", b.abrirVoto("¿Qué jugamos?", listOf("Free Fire", "Roblox", " ", "Minecraft")))
        for ((id, x, si) in listOf(Triple("1", "A", true), Triple("2", "voto a la b", true), Triple("3", "voto por Roblox", true), Triple("4", "free fire!", true), Triple("1", "B!", true), Triple("5", "d", false), Triple("6", "2", false), Triple("7", "a ver", false), Triple("9", "ab", false))) assertEquals(x, si, vota(id, x))
        assertEquals(listOf(1, 3, 0), b.estado.value.voto!!.cuentas); assertEquals("A Free Fire: 1   B Roblox: 3   C Minecraft: 0", b.letrero()); assertEquals("Ganó Roblox, con 3 de 4 votos.", b.cerrarVoto()); assertFalse(vota("8", "a"))
        b.abrirVoto("", listOf("A", "B")); assertTrue("Nadie votó" in b.cerrarVoto()); b.abrirVoto("", listOf("A", "B")); vota("1", "a"); vota("2", "b"); assertEquals("Empate entre A y B, con 1 voto cada uno.", b.cerrarVoto())
    }

    @Test fun `lo del iPhone se entiende y lo roto no estorba`() {
        val o = OpcionesBot(false, listOf(Respuesta("edad", "25")), true, listOf("Síganme"), 15); assertEquals(o, OpcionesBot.leer(o.escribir().toString()))
        assertEquals(OpcionesBot(), OpcionesBot.leer("roto")); assertEquals(60, OpcionesBot.leer("""{"cada":999,"avisos":"no","respuestas":[null,{"cuando":"x"}]}""").cada)
    }
}
