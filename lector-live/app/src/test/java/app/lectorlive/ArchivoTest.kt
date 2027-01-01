package app.lectorlive

import androidx.test.core.app.ApplicationProvider
import app.lectorlive.nucleo.Meta
import app.lectorlive.nucleo.QueMeta
import app.lectorlive.nucleo.*
import app.lectorlive.servicio.Actualizador
import app.lectorlive.servicio.Recorte
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.io.File

@RunWith(RobolectricTestRunner::class)
class ArchivoTest {
    private val app = ApplicationProvider.getApplicationContext<LectorApp>()
    private fun una(id: String, t: String, i: String? = null) = Nota(id, t, i, true, 2, 24f)

    @Test fun `la configuracion viaja en un archivo sin secretos audios ni fotos`() {
        val a = app.ajustes
        a.cambiar { it.copy(bot = OpcionesBot(respuestas = listOf(Respuesta("edad", "25")), cada = 7), usuario = "ana", silenciados = listOf("malo"), meta = Meta(QueMeta.LIKES, 900), volumen = .4f, pausa = 5f, timbre = Timbre(.8f, .5f, Efecto.ROBOT), idiomas = setOf("pt"), notas = listOf(una("1", "Pedidos"), una("2", "", "/foto.webp")),
            alertas = OpcionesAlertas(maximo = 25).con("rosa", Cambio(mensaje = "Hola {nombre}", audios = listOf(Propio("/ana.mp3", "x"))))) }
        val t = a.exportarMio()
        for (x in listOf("foto.webp", "ana.mp3", "token", "contrasena")) assertFalse(x, x in t)
        a.cambiar { Opciones(usuario = "leo", notas = listOf(una("9", "Mía")), alertas = OpcionesAlertas().con("leon", Cambio(audios = listOf(Propio("/leo.mp3", "x"))))) }
        assertTrue(a.importarMio(t))
        val o = a.opciones.value
        assertEquals(5f, o.pausa); assertEquals(Timbre(.8f, .5f, Efecto.ROBOT), o.timbre); assertEquals(listOf("malo"), o.silenciados); assertEquals(900L, o.meta?.cuanto); assertEquals("ana", o.usuario); assertEquals(.4f, o.volumen); assertEquals(setOf("pt"), o.idiomas); assertEquals(listOf("Pedidos", "Mía"), o.notas.map { it.texto })
        assertEquals(OpcionesBot(respuestas = listOf(Respuesta("edad", "25")), cada = 7), o.bot); assertFalse("lo que reparte el administrador no lleva sus respuestas", a.exportar().has("bot"))
        assertEquals(25, o.alertas.maximo); assertEquals("Hola {nombre}", o.alertas.cambio("rosa").mensaje)
        assertEquals("/leo.mp3", o.alertas.cambio("leon").audios.single().ruta)
        assertTrue(a.importarMio(t)); assertEquals("cargarlo dos veces no repite las notas", 2, a.opciones.value.notas.size)
    }

    @Test fun `entiende el archivo que sale del iPhone y rechaza lo que no es suyo`() {
        val a = app.ajustes; val antes = a.opciones.value
        for (x in listOf("", "hola", "[1]", "{}", """{"volumen":0.1}""")) assertFalse(x, a.importarMio(x))
        assertEquals(antes, a.opciones.value)
        assertTrue(a.importarMio("""{"vozActiva":true,"velocidad":1.3,"tono":1,"suavidad":0.3,"efecto":"eco","traducir":true,"idiomas":"en,ru","palabras":"feo\nmalo","alertas":{"activas":true,"unaVoz":true,"maximo":20,"volumen":0.5,"desde":5,"personajes":["CHISPA"],"momentos":["LIKES"],"cambios":{"rosa":{"callada":true}}},
            "doxeombl":1,"saltarRepetidos":false,"personal":{"usuario":"@mia.live","silenciados":["pesado","<b>"],"meta":{"que":"monedas","cuanto":500},"notas":[{"id":"a","t":"Mi número","i":"","f":true,"c":3,"l":30}],"marco":{"activo":false,"estilo":"cubos","titulo":"MIA","redes":[["TikTok","@mia"],["Kick",""],["Discord",""]],"datos":["donador"],"a":0.3,"b":0.35,"movimiento":true}}}"""))
        val o = a.opciones.value
        assertEquals("mia.live", o.usuario); assertEquals(1.3f, o.velocidad); assertEquals(Timbre(1f, .3f, Efecto.ECO), o.timbre); assertEquals(setOf("en", "ru"), o.idiomas); assertEquals(listOf("feo", "malo"), o.voz.palabras); assertEquals(20, o.alertas.maximo)
        assertEquals("Mi número", o.notas.first().texto)
        assertEquals(listOf("pesado"), o.silenciados.filter { it != "malo" }); assertEquals(Meta(QueMeta.MONEDAS, 500), o.meta); assertFalse(o.voz.saltarRepetidos)
    }

    @Test fun `ningun audio pasa de treinta segundos`() {
        for ((guardado, queda) in listOf("0" to 30, "180" to 30, "15" to 15, "1" to 5)) assertEquals(queda, AlertasJson.leer(org.json.JSONObject("""{"maximo":$guardado}""")).maximo)
        val w = Recorte.wav(1000, 48_000, 2); assertEquals(44, w.size); assertEquals("RIFF", String(w, 0, 4)); assertEquals(1000, (w[40].toInt() and 255) or (w[41].toInt() and 255 shl 8))
    }

    @Test fun `borra el instalador de las versiones ya puestas`() {
        val d = File(app.cacheDir, "actualizar").apply { mkdirs() }
        val vieja = File(d, "doxeombl-${BuildConfig.VERSION_CODE}.apk").apply { writeText("x") }; val nueva = File(d, "doxeombl-${BuildConfig.VERSION_CODE + 1}.apk").apply { writeText("x") }
        Actualizador(app, app.http).limpiar(); assertFalse(vieja.exists()); assertTrue(nueva.exists())
    }
}
