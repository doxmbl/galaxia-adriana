package app.lectorlive

import androidx.test.core.app.ApplicationProvider
import app.lectorlive.nucleo.*
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.random.Random

@RunWith(RobolectricTestRunner::class)
class AlertasTest {
    private val c = ApplicationProvider.getApplicationContext<LectorApp>()
    private val frases = Frasario(c.assets.open("alertas/frases.tsv").bufferedReader().readLines())
    private val alertas = Alertas(frases, Random(3))
    private val ana = Persona("1", "ana", "Ana")
    private fun regalo(n: String, uno: Int, cuantos: Int = 1) = Evento.Regalo(ana, n, cuantos, uno.toLong() * cuantos, null)
    private fun existe(ruta: String) = runCatching { c.assets.open(ruta).use { it.read() } }.getOrDefault(-1) >= 0

    @Test fun `estan los archivos de todas las frases y sonidos`() {
        val faltan = Sonido.entries.map { it.ruta } + Pista.INCLUIDAS.map { it.uri } +
            Personaje.entries.flatMap { p -> (Escena.entries.map { it.clave } + Momento.entries.map { it.clave } + "mega" + "combo").flatMap { frases.de(p, it) } }.map { it.ruta }
        assertEquals(580, frases.total)
        assertEquals(580, Personaje.entries.sumOf { p -> (Escena.entries.map { it.clave } + Momento.entries.map { it.clave } + "mega" + "combo").sumOf { frases.de(p, it).size } })
        assertEquals(emptyList<String>(), faltan.filterNot(::existe))
        for (p in Personaje.entries) for (e in Escena.entries) assertTrue("$p no dice nada con $e", frases.de(p, e.clave).isNotEmpty())
    }

    @Test fun `cada regalo tiene su dibujo`() {
        assertEquals(Escena.ROSA, Escena.de("Rose", 1)); assertEquals(Escena.DONA, Escena.de("Doughnut", 30)); assertEquals(Escena.LEON, Escena.de("Lion", 29_999))
        assertEquals(Escena.CORAZON, Escena.de("Corazón", 5)); assertEquals(Escena.REGALO, Escena.de("Zzz", 1)); assertEquals(Escena.GALAXIA, Escena.de("Zzz", 34_000))
    }

    @Test fun `un regalo dice quien, cuantos y una frase grabada`() {
        val a = alertas.de(regalo("Rose", 1, 20), OpcionesAlertas(unaVoz = false), OpcionesVoz())!!
        assertEquals("Ana", a.titulo); assertEquals("te regaló 20 rosas", a.detalle); assertEquals("Ana te regaló 20 rosas.", a.hablado)
        assertTrue(existe(a.voz!!)); assertTrue(a.frase.isNotEmpty()); assertFalse(a.mega)
        assertTrue(alertas.de(regalo("Lion", 29_999), OpcionesAlertas(), OpcionesVoz())!!.mega)
    }

    @Test fun `una sola voz no repite el regalo`() {
        val a = alertas.de(regalo("Rose", 1), OpcionesAlertas(), OpcionesVoz())!!
        assertNull(a.voz); assertNotNull(a.sonido); assertTrue(a.frase.isNotEmpty()); assertEquals("Ana te regaló una rosa. ¡Gracias, Ana!", a.hablado)
        // Si no se leen los regalos, habla el personaje: nunca se queda mudo.
        val b = alertas.de(regalo("Rose", 1), OpcionesAlertas(), OpcionesVoz(leerRegalos = false, agradecer = false))!!
        assertNotNull(b.voz); assertEquals("", b.hablado)
        // Por debajo de las monedas pedidas la alerta sale, pero callada.
        alertas.de(regalo("Rose", 1), OpcionesAlertas(), OpcionesVoz(regaloDesde = 2))!!.let { assertEquals("", it.hablado); assertNull(it.voz) }
        val mio = OpcionesAlertas().con("rosa", Cambio(mensaje = "Mil gracias por {regalo}, {nombre}"))
        assertEquals("Mil gracias por una rosa, Ana", alertas.de(regalo("Rose", 1), mio, OpcionesVoz())!!.hablado)
        assertNull(alertas.de(Evento.Seguidor(ana), OpcionesAlertas(), OpcionesVoz())!!.voz)
    }

    @Test fun `minimo de monedas, apagadas y momentos`() {
        val o = OpcionesAlertas(desde = 100)
        assertNull(alertas.de(regalo("Rose", 1), o, OpcionesVoz()))
        assertNull(alertas.de(regalo("Lion", 29_999), o.copy(activas = false), OpcionesVoz()))
        assertNull(alertas.de(regalo("Lion", 29_999), o.con("leon", Cambio(activa = false)), OpcionesVoz()))
        assertNotNull(alertas.de(Evento.Seguidor(ana), o, OpcionesVoz())); assertNull(alertas.de(Evento.Compartido(ana), o, OpcionesVoz()))
        val likes = o.copy(momentos = setOf(Momento.LIKES))
        assertNull(alertas.de(Evento.Likes(ana, 999), likes, OpcionesVoz()))
        assertEquals("1000 likes", alertas.de(Evento.Likes(ana, 1), likes, OpcionesVoz())!!.detalle)
    }

    @Test fun `los audios propios no tienen limite y suenan todos`() {
        val mios = List(200) { Propio("/x/$it.mp3", "Audio $it") }
        val o = OpcionesAlertas().con("rosa", Cambio(audios = mios))
        val oidos = (1..4_000).map { alertas.de(regalo("Rose", 1), o, OpcionesVoz())!! }
        assertEquals(200, oidos.map { it.voz }.toSet().size)
        assertTrue(oidos.all { it.sonido == null })
        assertEquals(200, AlertasJson.leer(JSONObject(AlertasJson.escribir(o).toString())).cambio("rosa").audios.size)
    }

    @Test fun `solo un regalo caro cierra el juego, y solo si se pidio`() {
        fun toca(e: Evento, activo: Boolean = true) = app.lectorlive.servicio.Cierre.toca(e, activo, 1_000)
        assertTrue(toca(regalo("Galaxy", 1_000))); assertTrue("un combo suma", toca(regalo("Rose", 1, 1_000)))
        assertFalse(toca(regalo("Rose", 1))); assertFalse(toca(regalo("Galaxy", 1_000), false)); assertFalse(toca(Evento.Comentario(ana, "9999")))
        assertFalse(Opciones().cierra)
    }

    @Test fun `mensaje propio y tope de quince segundos`() {
        assertEquals(15, OpcionesAlertas().maximo)
        val a = alertas.de(regalo("Rose", 1), OpcionesAlertas().con("rosa", Cambio(mensaje = "Gracias por {regalo}, {nombre}")), OpcionesVoz(leerRegalos = false))!!
        assertNull(a.voz); assertTrue(a.hablado, a.hablado.startsWith("Gracias por") && a.hablado.endsWith("Ana"))
    }

    @Test fun `guardar y leer da lo mismo, y lo roto no rompe`() {
        val o = OpcionesAlertas(false, setOf(Personaje.GRUNON), false, .4f, 1.5f, 25, 30, setOf(Momento.LIKES), Lugar(.1f, .9f), Lugar(.8f, .2f))
            .con("leon", Cambio(false, Escena.DRAGON, Propio("/a.gif", "a"), Sonido.TRUENO, true, Personaje.VECINA, "hola", listOf(Propio("/b.mp3", "b"))))
        assertEquals(o, AlertasJson.leer(JSONObject(AlertasJson.escribir(o).toString())))
        assertEquals(OpcionesAlertas(), AlertasJson.leer(JSONObject("{}")))
        val raro = AlertasJson.leer(JSONObject("""{"personajes":["NADIE","PRIMO"],"tamano":99,"volumen":-3,"cambios":{"rosa":5,"leon":{"dibujo":"X"}}}"""))
        assertEquals(setOf(Personaje.PRIMO), raro.personajes); assertEquals(1.8f, raro.tamano); assertEquals(0f, raro.volumen)
    }

    @Test fun `repartir cambia los gustos y respeta lo de cada quien`() {
        val admin = Ajustes(c) .apply { cambiar { it.copy(usuario = "jefe", volumen = .3f, ruletas = listOf(UnaRuleta("Mía", listOf("x", "y"))), notas = listOf(Nota("1", "privada")), appCierre = "a.b", cierra = true, alertas = OpcionesAlertas(maximo = 30).con("rosa", Cambio(sonido = Sonido.LEON, audios = listOf(Propio("/jefe.mp3", "j"))))) } }
        val j = JSONObject(admin.exportar().toString())
        assertFalse(j.toString().contains("jefe")); assertFalse("privada" in j.toString())
        admin.cambiar { Opciones(usuario = "ana", appCierre = "c.d", alertas = OpcionesAlertas().con("leon", Cambio(audios = listOf(Propio("/ana.mp3", "m"))))) }
        admin.importar(j)
        val o = admin.opciones.value
        assertEquals("ana", o.usuario); assertEquals("c.d", o.appCierre); assertFalse(o.cierra); assertEquals(.3f, o.volumen); assertEquals(listOf("x", "y"), o.ruleta.opciones)
        assertEquals(30, o.alertas.maximo); assertEquals(Sonido.LEON, o.alertas.cambio("rosa").sonido); assertEquals("/ana.mp3", o.alertas.cambio("leon").audios.single().ruta)
        admin.importar(JSONObject("""{"volumen":"hola","nada":1,"alertas":5}"""))
        assertEquals("ana", admin.opciones.value.usuario)
    }

    @Test fun `todas las entradas aparecen, se quedan y se van`() {
        for (e in Entrada.entries) {
            assertEquals(0f, Coreografia.postura(e, 0f, 9f).alfa); assertEquals(0f, Coreografia.postura(e, 3f, 0f).alfa)
            for (k in 0..80) Coreografia.postura(e, 1f + k * .1f, 9f).let { p ->
                assertTrue("$e $p", p.alfa == 1f && p.escala in .8f..1.25f && kotlin.math.abs(p.x) < .1f && kotlin.math.abs(p.y) < .15f)
            }
        }
    }

    @Test fun `todo lo que dice una alerta se puede cambiar`() {
        val o = OpcionesAlertas(momentos = Momento.entries.toSet()).con("rosa", Cambio(titulo = "¡Wow, {nombre}!", linea = "mandó {regalo}"))
            .con("likes", Cambio(linea = "ya son {regalo}")).con(Alertas.META, Cambio(titulo = "¡Lo logramos!", mensaje = "Los quiero"))
        val a = alertas.de(regalo("Rose", 1, 5), o, OpcionesVoz())!!
        assertEquals("¡Wow, Ana!", a.titulo); assertEquals("mandó 5 rosas", a.detalle); assertEquals("¡Wow, Ana! mandó 5 rosas.", a.hablado)
        assertEquals("sin leer regalos, callada", "", alertas.de(regalo("Rose", 1), o, OpcionesVoz(leerRegalos = false))!!.hablado)
        assertEquals("te regaló 1 león".take(9), alertas.de(regalo("Lion", 29_999), o, OpcionesVoz())!!.detalle.take(9))
        val l = alertas.de(Evento.Likes(ana, 1_000), o, OpcionesVoz())!!
        assertEquals("¡Gracias!", l.titulo); assertEquals("ya son 1000 likes", l.detalle); assertEquals("¡Gracias! ya son 1000 likes.", l.hablado)
        val m = alertas.meta("500 monedas", "de fábrica", o, OpcionesVoz())
        assertEquals("¡Lo logramos!", m.titulo); assertEquals("500 monedas", m.detalle); assertEquals("¡Lo logramos! 500 monedas. Los quiero", m.hablado); assertTrue(m.mega)
        assertEquals("de fábrica", alertas.meta("500 monedas", "de fábrica", OpcionesAlertas(), OpcionesVoz()).hablado)
        assertEquals("¡Lo logramos!", alertas.muestra("meta", o, OpcionesVoz()).titulo)
        assertEquals(o, AlertasJson.leer(JSONObject(AlertasJson.escribir(o).toString())))
    }
}
