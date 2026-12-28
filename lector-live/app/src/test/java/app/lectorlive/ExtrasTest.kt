package app.lectorlive

import app.lectorlive.nucleo.*
import app.lectorlive.ui.paraJuego
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.io.File

@RunWith(RobolectricTestRunner::class)
class ExtrasTest {
    private val paises = Paises(File("../web/juegos/paises.js").readText())
    private fun p(id: String, apodo: String = id) = Persona(id, id, apodo, null)

    @Test fun `el país sale de la bandera, del nombre solo o de una frase`() {
        assertEquals("pe", paises.deTexto("Perú")); assertEquals("pe", paises.deTexto("soy de peru!!")); assertEquals("mx", paises.deTexto("saludos desde México lindo"))
        assertEquals("co", paises.deTexto("arriba 🇨🇴")); assertEquals("do", paises.deTexto("Soy de República Dominicana"))
        assertNull(paises.deTexto("hola a todos")); assertNull(paises.deTexto("me gusta el chile con carne"))
        assertEquals("🇵🇪", Paises.bandera("pe"))
    }

    @Test fun `por país se ve quién donó más`() {
        val r = Ranking(paises) { 0L }
        r.anotar(Evento.Comentario(p("a"), "Perú")); r.anotar(Evento.Monedas(p("a"), 10)); r.anotar(Evento.Monedas(p("b", "Beto 🇵🇪"), 90)); r.anotar(Evento.Monedas(p("c"), 50))
        r.anotar(Evento.Monedas(p("d"), 60)); r.esDe("d", "bo")
        val l = r.paises()
        assertEquals(listOf("pe", "bo", ""), l.map { it.codigo }); assertEquals(100L, l[0].monedas); assertEquals(listOf("b", "a"), l[0].gente.map { it.persona.id })
    }

    @Test fun `el marco y los juegos reciben el regalo en español`() {
        val j = paraJuego(Evento.Monedas(p("1", "Sofía"), 29_999, 1, "Lion")) { null }!!
        assertEquals("León", j.getString("regalo"))
        assertEquals("Galaxy Wolf", paraJuego(Evento.Monedas(p("1"), 5, 1, "Galaxy Wolf")) { null }!!.getString("regalo"))
    }

    @Test fun `ruletas y notas se guardan enteras y lo roto no rompe`() {
        val r = listOf(UnaRuleta("A \"b\"", listOf("Sí, claro", "No\nsé"))); assertEquals(r, Extras.ruletas(Extras.escribirRuletas(r)))
        val n = listOf(Nota("1", "Hola\n😀", null, true, 3, 33f), Nota("2", imagen = "/x.png")); assertEquals(n, Extras.notas(Extras.escribirNotas(n)))
        assertNull(Extras.ruletas("[")); assertNull(Extras.ruletas("[]")); assertTrue(Extras.notas("zz").isEmpty()); assertEquals(MarcoLive(), MarcoLive.leer("{"))
    }

    @Test fun `la partida guarda el mejor regalo y los mejores de cada equipo`() {
        val cuadro = IntArray(Pais.LADO * Pais.LADO) { 0xFF112233.toInt() }; val j = Juego({ it.run() }, { 0L }) { cuadro }; j.preparar(OpcionesJuego(Modo.COLORES)); j.empezar()
        for ((id, m) in listOf("a" to 5L, "b" to 70L, "a" to 20L)) { j.recibir(Evento.Comentario(p(id), "1")); j.recibir(Evento.Monedas(p(id), m)) }
        val m = j.marcador.value
        assertEquals(70L, m.mejorRegalo?.monedas); assertEquals("b", m.mejorRegalo?.nombre)
        val uno = m.puntos.first { it.mejores.isNotEmpty() }
        assertEquals(listOf(70L, 25L), uno.mejores.map { it.monedas })
    }

    @Test fun `con traductor la voz dice la traducción y filtra las dos`() {
        val e = Evento.Comentario(p("ana"), "hello friends", traduccion = "hola amigos")
        assertTrue(Frases.de(e, OpcionesVoz(leerComentarios = true))!!.texto.contains("hola amigos"))
        assertTrue(Frases.de(e, OpcionesVoz(leerComentarios = true, leerTraduccion = false))!!.texto.contains("hello friends"))
    }
}
