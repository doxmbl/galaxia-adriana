package app.lectorlive

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.*
import app.lectorlive.nucleo.*
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import app.lectorlive.red.Perfil
import app.lectorlive.red.Permiso
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.dp
import app.lectorlive.servicio.Marco
import app.lectorlive.servicio.TiraRegalo
import app.lectorlive.servicio.VistaPanel
import app.lectorlive.servicio.VistaRanking
import app.lectorlive.servicio.fondo
import app.lectorlive.servicio.dp
import app.lectorlive.ui.*
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Dibuja cada pantalla en build/capturas para revisarla y comprueba lo que se puede tocar. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w400dp-h860dp-xhdpi")
class CapturasTest {
    @get:Rule val regla = createAndroidComposeRule<ComponentActivity>()

    private fun guardar(nombre: String, v: View) {
        val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        v.draw(Canvas(b))
        File("build/capturas").apply { mkdirs() }.resolve("$nombre.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 90, it) }
    }

    private var desplegado = true

    private fun capturar(nombre: String, contenido: @Composable () -> Unit) {
        regla.setContent { TemaLector { androidx.compose.runtime.CompositionLocalProvider(LocalDesplegado provides desplegado, content = contenido) } }
        regla.waitForIdle()
        guardar(nombre, regla.activity.window.decorView)
    }

    /** Abre el grupo de abajo que tiene la página y, si hay varias, la elige arriba. */
    private fun ir(pagina: String, nombre: String) {
        val p = Pestana.entries.first { it.nombre == pagina }
        val g = Grupo.entries.first { p in it.paginas }
        regla.onNodeWithTag("grupo ${g.nombre}").performClick()
        regla.waitForIdle()
        if (g.paginas.size > 1) regla.onNodeWithTag("pestaña $pagina").performClick()
        regla.waitForIdle()
        guardar(nombre, regla.activity.window.decorView)
    }

    @Composable
    private fun Inicio(
        live: EstadoLive = EstadoLive.Parado, cuenta: Estado? = Estado.APROBADO, encima: Boolean = true,
        opciones: Opciones = Opciones(usuario = "shinoda.games"), conectar: (String) -> Unit = {},
        cambiar: ((Opciones) -> Opciones) -> Unit = {},
    ) = PantallaInicio(opciones, live, cuenta, "ana@ejemplo.com", null, null, encima, false, cambiar, {}, conectar, {}, {}, {}, {}, {}, {})

    @Test fun losAjustesNacenPlegados() {
        desplegado = false
        capturar("plegado_inicio") { Inicio() }
        ir("Voz", "plegado_voz"); regla.onNodeWithText("Filtrar insultos").assertDoesNotExist()
        regla.onNodeWithText("Malas palabras").performScrollTo().performClick(); regla.waitForIdle()
        regla.onNodeWithText("Filtrar insultos").assertExists(); guardar("plegado_abierta", regla.activity.window.decorView)
        ir("Chat", "plegado_chat"); ir("Alertas", "plegado_alertas"); ir("Juego", "plegado_juego")
    }

    @Test fun entrar() {
        var datos: Pair<String, String>? = null
        capturar("entrar") { PantallaEntrar(false, null, false, {}, {}, {}) { a, b -> datos = a to b } }
        regla.onNodeWithText("Entrar").assertIsNotEnabled()
        regla.onNodeWithContentDescription("Correo").performTextInput("a@b.co")
        regla.onNodeWithContentDescription("Clave").performTextInput("12345678")
        regla.onNodeWithText("Entrar").performClick()
        assertEquals("a@b.co" to "12345678", datos)
        regla.onNodeWithText("Crear cuenta").assertDoesNotExist()
    }

    @Test fun inicio() {
        var a = ""
        capturar("inicio") { Inicio(conectar = { a = it }) }
        regla.onNodeWithContentDescription("Usuario de TikTok").performTextReplacement("https://www.tiktok.com/@Ana.Juega/live?x=1")
        regla.onNodeWithText("Conectar").performClick()
        assertEquals("ana.juega", a)
        regla.onNodeWithContentDescription("Usuario de TikTok").performTextReplacement("no vale!")
        regla.onNodeWithText("Conectar").assertIsNotEnabled()
    }

    @Test fun modoDeNombre() {
        var o = Opciones()
        capturar("letras") { Inicio(opciones = Opciones(voz = OpcionesVoz(modoNombre = ModoNombre.PRIMERAS_LETRAS)), cambiar = { o = it(o) }) }
        ir("Voz", "letras")
        regla.onNodeWithText("«Luna dice: ¿qué juegas hoy?»").assertExists()
        regla.onNodeWithText("Sin nombre").performScrollTo().performClick()
        assertEquals(ModoNombre.SIN_NOMBRE, o.voz.modoNombre)
    }

    @Test fun metaYResumen() {
        var o by androidx.compose.runtime.mutableStateOf(Opciones(usuario = "shinoda.games"))
        val r = app.lectorlive.nucleo.Resumen("shinoda.games", "7", 1_790_000_000_000, 1_790_005_400_000, 12_480, 37, 8_200, 412, 88, listOf("Luna" to 9_000L, "Leo" to 2_100L, "Kate" to 380L))
        var compartido: app.lectorlive.nucleo.Resumen? = null
        capturar("resumen") { PantallaInicio(o, EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, { f -> o = f(o) }, {}, {}, {}, {}, {}, {}, {}, {}, lives = listOf(r, r.copy(inicio = 5)), compartir = { compartido = it }) }
        regla.onNodeWithText("Poner una meta").performScrollTo().performClick()
        regla.onNodeWithText("Seguidores").performScrollTo().performClick()
        regla.onNodeWithContentDescription("A cuánto quieres llegar").performScrollTo().performTextReplacement("50a")
        guardar("meta_editar", regla.activity.window.decorView)
        regla.onNodeWithText("Guardar meta").performScrollTo().performClick()
        assertEquals(app.lectorlive.nucleo.Meta(app.lectorlive.nucleo.QueMeta.SEGUIDORES, 50), o.meta)
        regla.onNodeWithText("0 de 50 seguidores nuevos").assertExists()
        regla.onNodeWithText("Compartir resumen").performScrollTo().performClick(); assertEquals(r, compartido)
        regla.waitForIdle(); guardar("resumen_abajo", regla.activity.window.decorView)
    }

    @Config(qualifiers = "w860dp-h400dp-land-xhdpi")
    @Test fun resumenAcostado() {
        capturar("resumen_h") { PantallaInicio(Opciones(meta = app.lectorlive.nucleo.Meta(app.lectorlive.nucleo.QueMeta.MONEDAS, 500)), EstadoLive.Conectado("ana"), Estado.APROBADO, "", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, vivo = app.lectorlive.nucleo.Resumen("ana", monedas = 320, fin = 600_000)) }
        regla.onNodeWithText("320 de 500 monedas").assertExists()
    }

    @Test fun estiloDeVoz() {
        var o by androidx.compose.runtime.mutableStateOf(Opciones())
        capturar("estilo_0") { Inicio(opciones = o, cambiar = { f -> o = f(o) }) }
        ir("Voz", "estilo_1")
        regla.onNodeWithText("Gigante").performScrollTo().performClick()
        assertEquals(.65f, o.timbre.tono); regla.onNodeWithText("Muy gruesa").assertExists()
        regla.onNodeWithContentDescription("Pausa entre comentarios").performScrollTo(); regla.waitForIdle(); guardar("pausa", regla.activity.window.decorView)
        regla.onNodeWithContentDescription("Suavidad").performScrollTo(); regla.waitForIdle(); guardar("estilo", regla.activity.window.decorView)
    }

    @Test fun espera() = capturar("espera") { Inicio(cuenta = Estado.PENDIENTE) }
    @Test fun permiso() = capturar("permiso") { Inicio(encima = false) }
    @Test fun conectado() = capturar("conectado") { Inicio(EstadoLive.Conectado("shinoda.games")) }

    @Config(qualifiers = "w320dp-h700dp-xhdpi", fontScale = 1.3f)
    @Test fun estrechoLetraGrande() = capturar("estrecho") { Inicio() }

    @Config(qualifiers = "w860dp-h400dp-land-xhdpi")
    @Test fun horizontal() {
        capturar("horizontal") { Inicio() }
        ir("Voz", "horizontal_voz")
        ir("Chat", "horizontal_chat")
    }

    private val canciones = ListaMusica(listOf(Pista("a", "Noche en la costa"), Pista("b", "Ritmo de barrio, versión larga para el final del live"), Pista("c", "Tambores")), 1, true)

    @Test fun musica() {
        val hecho = mutableListOf<String>()
        val mando = MandoMusica({ hecho += "agregar" }, { hecho += "alternar" }, { hecho += "tocar $it" }, { hecho += "mover $it" }, { hecho += "quitar $it" }, { hecho += "mandar $it" })
        regla.setContent { TemaLector { PantallaInicio(Opciones(), EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, musica = canciones, mando = mando) } }
        ir("Música", "musica")
        regla.onNodeWithContentDescription("Pausar").performClick()
        regla.onNodeWithContentDescription("Canción siguiente").performClick()
        regla.onNodeWithText("Añadir canciones").performScrollTo().performClick()
        regla.onNodeWithText("Tambores").performScrollTo().performClick()
        regla.onNodeWithContentDescription("Quitar Tambores").performScrollTo().performClick()
        regla.onNodeWithContentDescription("Siguiente en la otra app").performScrollTo().performClick()
        assertEquals(listOf("alternar", "mover 1", "agregar", "tocar 2", "quitar c", "mandar ${android.view.KeyEvent.KEYCODE_MEDIA_NEXT}"), hecho)
        guardar("musica2", regla.activity.window.decorView)
    }

    @Test fun cortina() {
        var pidio = false
        regla.setContent { TemaLector { PantallaInicio(Opciones(cortinaSola = true), EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, pedirUso = { pidio = true }) } }
        ir("Cortina", "cortina0")
        regla.onNodeWithText("Dar permiso").performScrollTo().performClick()
        assertTrue(pidio)
        regla.onNodeWithText("Elegir las apps que se ven").performScrollTo()
        regla.waitForIdle()
        guardar("cortina", regla.activity.window.decorView)
    }

    @Config(qualifiers = "w860dp-h400dp-land-xhdpi")
    @Test fun musicaHorizontal() {
        regla.setContent { TemaLector { PantallaInicio(Opciones(), EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, musica = canciones) } }
        ir("Música", "musica_h")
    }

    @Test fun juego() {
        var o = Opciones(juego = OpcionesJuego(Modo.PAISES))
        capturar("juego") { Inicio(opciones = o, cambiar = { o = it(o) }) }
        ir("Juego", "juego")
        regla.onNodeWithText("Colombia").performScrollTo().performClick()
        regla.onNodeWithText("Bolivia").performScrollTo().performClick()
        assertEquals("bo", o.juego.paises[1])
    }
    /** Monedas, ataques y tamaños del planeta y la luna: se escriben, se guardan y caben. */
    private fun ajustesPlaneta(forma: String) {
        var o by androidx.compose.runtime.mutableStateOf(Opciones(juego = OpcionesJuego(Modo.PAISES)))
        regla.setContent { TemaLector { PantallaInicio(o, EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, { f -> o = f(o) }, {}, {}, {}, {}, {}, {}, {}, {}) } }
        ir("Juego", "planeta_${forma}_0")
        fun foto(n: Int) { regla.waitForIdle(); guardar("planeta_${forma}_$n", regla.activity.window.decorView) }
        regla.onNodeWithText("Monedas y ataques de cada regalo").performScrollTo().performClick(); regla.waitForIdle()
        regla.onAllNodesWithContentDescription("Más ataques").onFirst().performScrollTo().performClick(); foto(1); assertEquals(2, o.juego.escalones[0].veces)
        regla.onNodeWithText("Añadir otra cantidad").performScrollTo().performClick(); regla.waitForIdle(); assertEquals(6, o.juego.escalones.size); foto(2)
        regla.onNodeWithText("Volver a lo original").performScrollTo().performClick(); regla.waitForIdle(); assertEquals(Juego.ESCALONES, o.juego.escalones)
        regla.onNodeWithText("Tamaño de cada cosa").performScrollTo().performClick(); regla.waitForIdle(); regla.onNodeWithText("Nombres de quienes regalan").performScrollTo(); foto(3)
    }
    @Test fun ajustesPlanetaVertical() = ajustesPlaneta("v")
    @Config(qualifiers = "w640dp-h320dp-land-xhdpi", fontScale = 1.3f) @Test fun ajustesPlanetaHorizontal() = ajustesPlaneta("h")
    /** A quién le lee la voz: se elige, pide las monedas y se guarda. */
    private fun aQuienLee(forma: String) {
        var o by androidx.compose.runtime.mutableStateOf(Opciones())
        regla.setContent { TemaLector { PantallaInicio(o, EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, { f -> o = f(o) }, {}, {}, {}, {}, {}, {}, {}, {}) } }
        ir("Voz", "lee_${forma}_0"); regla.onNodeWithText("Me siguen o donaron").performScrollTo().performClick(); regla.waitForIdle(); assertEquals(AQuien.AMBOS, o.voz.aQuien)
        regla.onNodeWithContentDescription("Desde cuántas monedas donadas").performScrollTo().performTextReplacement("30"); regla.waitForIdle(); assertEquals(30, o.voz.donaDesde)
        regla.onNodeWithText("A quién le lee los comentarios").performScrollTo(); regla.waitForIdle(); guardar("lee_${forma}_1", regla.activity.window.decorView)
        regla.onNodeWithContentDescription("Decir regalos desde estas monedas").performScrollTo(); regla.waitForIdle(); guardar("lee_${forma}_2", regla.activity.window.decorView)
    }
    @Test fun aQuienLeeVertical() = aQuienLee("v")
    @Config(qualifiers = "w640dp-h320dp-land-xhdpi", fontScale = 1.3f) @Test fun aQuienLeeHorizontal() = aQuienLee("h")
    private fun mandoPlaneta(forma: String) {
        var o by androidx.compose.runtime.mutableStateOf(OpcionesJuego(Modo.PAISES))
        regla.setContent { TemaLector { Partida(marcador, false, {}, {}, {}, {}, { 0 }, {}, {}, o = o, cambiar = { o = it }) {} } }
        regla.onNodeWithContentDescription("Acomodar los bloques").performClick(); regla.waitForIdle(); regla.onNodeWithText("Planeta").performClick(); regla.waitForIdle(); guardar("mando_$forma", regla.activity.window.decorView)
    }
    @Config(qualifiers = "w360dp-h720dp-xhdpi") @Test fun mandoPlanetaVertical() = mandoPlaneta("v")
    @Config(qualifiers = "w720dp-h340dp-land-xhdpi") @Test fun mandoPlanetaHorizontal() = mandoPlaneta("h")

    private val marcador = Marcador(Modo.PAISES, Juego.equipos(OpcionesJuego(Modo.PAISES)).mapIndexed { i, e -> Puntos(e, .21f - i * .023f, 9 - i) }, true, "Luna ataca con 10 naves para Perú")

    @Config(qualifiers = "w860dp-h400dp-land-xhdpi")
    @Test fun partidaHorizontal() = capturar("partida_h") { Partida(marcador.copy(fin = 252_000), false, {}, {}, {}, {}, { 0 }, {}, {}, cerrar = {}) }
    @Config(qualifiers = "w392dp-h850dp-xhdpi")
    @Test fun partidaConArco() {
        val donadores = listOf(Donador("Sofía Ramírez", 420), Donador("Beto", 90))
        capturar("partida_arco") { Partida(marcador.copy(puntos = marcador.puntos.mapIndexed { i, p -> p.copy(parte = listOf(.41f, .22f, .13f, .08f, .05f, .03f, .02f, .01f, 0f, 0f)[i], victorias = listOf(3, 0, 1, 0, 0, 0, 0, 0, 0, 0)[i], mejores = donadores) }, mejorRegalo = donadores[0]), false, {}, {}, {}, {}, { 0 }, {}, {}, cerrar = {}) }
        regla.onAllNodes(hasClickAction() and hasText("Perú")).onFirst().performClick(); regla.waitForIdle()
        regla.onNodeWithText("Beto").assertExists()
    }
    @Test fun partidaVertical() = capturar("partida_v") { Partida(marcador.copy(modo = Modo.COLORES, puntos = Juego.COLORES.map { Puntos(it, .1f, 3, it.numero % 3) }, ganador = Juego.COLORES[3], cerrada = true), true, {}, {}, {}, {}, { 0 }, {}, {}, cerrar = {}) }

    @Test fun ruleta() {
        var o = Opciones()
        capturar("ruleta") { Inicio(opciones = o, cambiar = { o = it(o) }) }
        ir("Ruleta", "ruleta")
        regla.onNodeWithContentDescription("Nueva opción").performTextInput("Sorteo, Baile")
        regla.onNodeWithText("Añadir").performScrollTo().performClick()
        assertEquals(7, o.ruleta.opciones.size)
        regla.onNodeWithContentDescription("Quitar Reto").performScrollTo().performClick()
        assertFalse("Reto" in o.ruleta.opciones)
        regla.onNodeWithText("Nueva").performScrollTo().performClick()
        assertEquals(2, o.ruletas.size); assertEquals(listOf("Sí", "No"), o.ruleta.opciones)
        regla.waitForIdle(); guardar("ruleta_dos", regla.activity.window.decorView)
    }

    private fun pantallaBot(forma: String) {
        var o by mutableStateOf(Opciones()); val bot = Bot(); val dicho = mutableListOf<String>()
        fun vota(id: String, x: String) = bot.oir(app.lectorlive.nucleo.Evento.Comentario(app.lectorlive.nucleo.Persona(id, "$id.live", id), x), o.bot, null)
        capturar("bot_${forma}_0") { PantallaInicio(o, EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, { f -> o = f(o) }, {}, {}, {}, {}, {}, {}, {}, {}, bot = bot, anunciar = { dicho += it }) }
        ir("Bot", "bot_${forma}_1")
        regla.onNodeWithText("Empezar votación").performScrollTo().performClick(); regla.onNodeWithText("Escribe al menos dos opciones.").assertExists()
        regla.onNodeWithContentDescription("Opción A").performScrollTo().performTextInput("Free Fire"); regla.onNodeWithContentDescription("Opción B").performScrollTo().performTextInput("Roblox")
        regla.onNodeWithText("Empezar votación").performScrollTo().performClick(); assertEquals("Votación. Escribe A para Free Fire o B para Roblox.", dicho.last())
        vota("Leo", "a"); vota("Mia", "B"); vota("Sol", "roblox"); regla.waitForIdle(); regla.onNodeWithText("67 %", substring = true).performScrollTo(); guardar("bot_${forma}_2", regla.activity.window.decorView)
        regla.onNodeWithText("Cerrar y decir quién ganó").performScrollTo().performClick(); assertEquals("Ganó Roblox, con 2 de 3 votos.", dicho.last())
        regla.onNodeWithText("Empezar sorteo").performScrollTo().performClick(); regla.onNodeWithText("Sacar ganador").performScrollTo().performClick(); regla.onNodeWithText("Todavía no participa nadie.").assertExists()
        vota("Leo", "yo"); regla.waitForIdle(); regla.onNodeWithText("Sacar ganador").performScrollTo().performClick(); assertEquals("¡Ganó Leo! ¡Felicidades!", dicho.last()); regla.waitForIdle(); regla.onNodeWithText("@Leo.live").performScrollTo(); guardar("bot_${forma}_3", regla.activity.window.decorView)
        regla.onNodeWithText("Mi edad").performScrollTo().performClick(); regla.onNodeWithText("Añadir recordatorio").performScrollTo().performClick(); regla.onNodeWithContentDescription("Recordatorio 1").performScrollTo().performTextInput("Síganme")
        assertEquals("edad, cuántos años", o.bot.respuestas.single().cuando); assertEquals(listOf("Síganme"), o.bot.avisos)
        regla.waitForIdle(); regla.onNodeWithText("Si escriben").performScrollTo(); guardar("bot_${forma}_4", regla.activity.window.decorView)
    }
    @Test fun botVertical() = pantallaBot("v")
    @Config(qualifiers = "w640dp-h320dp-land-xhdpi", fontScale = 1.3f) @Test fun botHorizontal() = pantallaBot("h")

    @Test fun notas() {
        var o by mutableStateOf(Opciones(notas = listOf(Nota("a", "Pedidos: 999 111 222", flota = true, color = 1), Nota("b", "Saludar a los nuevos"))))
        capturar("notas_0") { Inicio(opciones = o, cambiar = { o = it(o) }) }
        ir("Notas", "notas")
        regla.onNodeWithText("Nota").performClick()
        assertEquals(3, o.notas.size); assertTrue(o.notas.first().vacia)
    }

    @Config(qualifiers = "w860dp-h400dp-land-xhdpi")
    @Test fun ruletaGrande() {
        val premios = listOf("Saludo", "Canción", "Reto", "Baile", "Pregunta", "Otra vez", "Sorteo", "Duelo con Sofía")
        capturar("ruleta_h") { RuletaGrande(premios, GiroRuleta().apply { salio = "Canción" }, {}, {}, {}) }
    }

    /** Una partida de nueve países sobre la luna, vista por delante y por detrás según se llena. */
    @Test fun rompecabezasDePaises() {
        val elegidos = Juego.equipos(OpcionesJuego(modo = Modo.PAISES))
        val luna = Luna(elegidos.map { e ->
            val b = regla.activity.assets.open("paises/${e.codigo}.png").use { android.graphics.BitmapFactory.decodeStream(it) }
            Pais(e.color, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })
        }, kotlin.random.Random(4))
        val lado = 420
        val hoja = Bitmap.createBitmap(lado * 4, lado * 2, Bitmap.Config.ARGB_8888)
        val azar = kotlin.random.Random(2)
        var peor = 0L; var golpes = 0
        listOf(.3f, .65f, .97f, 1.6f).forEachIndexed { k, meta ->
            while (golpes * .01f < meta) {
                val t = System.nanoTime()
                luna.golpear(1 + azar.nextInt(9), .01f, floatArrayOf(0f, 0f, 1f)); golpes++
                peor = maxOf(peor, (System.nanoTime() - t) / 1_000_000)
            }
            for (cara in 0..1) for (py in 0 until lado) for (px in 0 until lado) {
                val x = (px - lado / 2) / (lado * .48f); val y = (lado / 2 - py) / (lado * .48f)
                if (x * x + y * y >= 1) continue
                val z = kotlin.math.sqrt(1 - x * x - y * y) * (1 - 2 * cara)
                val i = ((kotlin.math.atan2(x, z) / (2 * Math.PI) + .5) * luna.ancho).toInt().coerceIn(0, luna.ancho - 1)
                val j = ((.5 - kotlin.math.asin(y) / Math.PI) * luna.alto).toInt().coerceIn(0, luna.alto - 1)
                val c = luna.pintura[j * luna.ancho + i]
                hoja.setPixel(k * lado + px, cara * lado + py, if (c == 0) 0xFF777777.toInt() else (c ushr 8) or (0xFF shl 24))
            }
        }
        println("golpe más lento: $peor ms")
        File("build/capturas").apply { mkdirs() }.resolve("paises.png").outputStream().use { hoja.compress(Bitmap.CompressFormat.PNG, 90, it) }
        assertTrue("sin huecos", luna.pintura.none { it == 0 })
        assertEquals(1f, (1..9).sumOf { luna.parte(it).toDouble() }.toFloat(), .001f)
    }

    @Test fun laAgujaCaeEnElGanador() {
        for (n in 2..24) for (i in 0 until n) for (desde in listOf(0f, 77f, 359f)) for (d in listOf(.15f, .5f, .85f))
            assertEquals(i, GiroRuleta.bajoAguja(GiroRuleta.destino(desde, i, 360f / n, d, 6), n))
    }

    @Test fun flotante() {
        val c = regla.activity
        val ana = Persona("1", "a", "𝓛𝓾𝓷𝓪 ✨"); val leo = Persona("2", "leo", "Leo"); val kate = Persona("3", "k", "Kate")
        fun medir(v: View, ancho: Int, alto: Int?) {
            v.measure(View.MeasureSpec.makeMeasureSpec(ancho, if (alto == null) View.MeasureSpec.AT_MOST else View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(alto ?: 0, if (alto == null) View.MeasureSpec.UNSPECIFIED else View.MeasureSpec.EXACTLY))
            v.layout(0, 0, v.measuredWidth, v.measuredHeight)
        }
        regla.runOnUiThread {
            val p = VistaPanel(c) { _, _ -> }.apply { aspecto(.72f, 13f); mostrarEstado("42 viendo"); mostrarVolumenMusica(.6f); mostrarMusica(ListaMusica(listOf(Pista("a", "Demo")), 0, true)) }
            listOf(
                Evento.Comentario(ana, "¡Hola! ¿Qué juegas hoy?"), Evento.Comentario(leo, "jajajaja qué buena jugada 😂😂 no puedo creer que hiciste eso"),
                Evento.Seguidor(leo), Evento.Regalo(kate, "Rose", 5, 5, null), Evento.Comentario(kate, "gg"),
            ).forEach(p::agregar)
            p.mostrarTop(listOf(Puesto(ana, 30, 0, 0), Puesto(kate, 5, 0, 0)))
            val rosa = Evento.Regalo(kate, "Rose", 20, 20, null)
            p.regalo.visibility = View.VISIBLE; p.regalo.mostrar(rosa)
            var v = -1f; p.alCambiarVolumen = { v = it }; p.mostrarVolumen(.6f)
            assertEquals("mostrar no es cambiar", -1f, v, 0f)
            medir(p, c.dp(250), c.dp(170)); guardar("panel", p)
            p.mostrarMeta(app.lectorlive.nucleo.Meta(app.lectorlive.nucleo.QueMeta.MONEDAS, 500), app.lectorlive.nucleo.Resumen(monedas = 320)); p.regalo.visibility = View.GONE
            var callada: Persona? = null; p.alSilenciar = { callada = it }; p.preguntarSilencio(leo); medir(p, c.dp(250), c.dp(200)); guardar("panel_meta", p)
            fun toca(v: View, t: String): View? = if ((v as? android.widget.TextView)?.text == t) v else (v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { toca(g.getChildAt(it), t) } }
            toca(p, "Silenciar")!!.performClick(); assertEquals(leo, callada); p.mostrarMeta(null, app.lectorlive.nucleo.Resumen()); p.regalo.visibility = View.VISIBLE; medir(p, c.dp(250), c.dp(170))
            fun buscar(v: View, d: String): View? = if (v.contentDescription == d) v else (v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { buscar(g.getChildAt(it), d) } }
            var tocadas = 0; p.alTocarMusica = { tocadas++ }
            buscar(p, "Configuración, apagar, ruleta, volumen y letra")!!.performClick(); buscar(p, "Pausar la música")!!.performClick()
            assertEquals(1, tocadas)
            medir(p, c.dp(250), c.dp(230)); guardar("panel_volumen", p)
            // Apagar pide dos toques.
            fun conTexto(v: View, t: String): View? = if ((v as? android.widget.TextView)?.text == t) v else (v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { conTexto(g.getChildAt(it), t) } }
            var apagado = 0; p.alApagar = { apagado++ }
            conTexto(p, "Apagar DoxeoMbl")!!.performClick(); assertEquals(0, apagado)
            conTexto(p, "Toca otra vez para apagar")!!.performClick(); assertEquals(1, apagado)
            buscar(p, "Configuración, apagar, ruleta, volumen y letra")!!.performClick(); medir(p, c.dp(250), c.dp(170))
            // El regalo tiene su sitio: el chat empieza donde él acaba.
            assertTrue(p.regalo.bottom <= p.getChildAt(p.childCount - 1).top)
            p.alternarVista()
            p.ranking.mostrarPaises(listOf(PuestoPais("pe", "Perú", 30, listOf(Puesto(ana, 20, 0, 0), Puesto(leo, 10, 0, 0))), PuestoPais("mx", "México", 5, listOf(Puesto(kate, 5, 0, 0)))))
            medir(p, c.dp(300), c.dp(270)); guardar("ranking_paises", p)
            val nota = app.lectorlive.servicio.VistaNota(c).apply { mostrar(Nota("a", "Pedidos: 999 111 222", color = 1, letra = 24f)); background = app.lectorlive.servicio.VistaNota.papel(c, 1, .7f) }
            medir(nota, c.dp(190), null); guardar("nota", nota)
            p.ranking.mostrar(listOf(Puesto(ana, 30, 0, 0), Puesto(kate, 5, 0, 0)))
            medir(p, c.dp(300), c.dp(270)); guardar("ranking", p)
        }
    }

    /** Todas las pestañas en una forma de teléfono: nada debe partirse ni salirse. */
    private fun recorrer(forma: String) {
        regla.setContent {
            TemaLector { PantallaInicio(Opciones(usuario = "shinoda.games", cortinaSola = true, visibles = setOf("a")), EstadoLive.Parado, Estado.APROBADO, "ana@ejemplo.com", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, partida = marcador, musica = canciones) }
        }
        for (p in Pestana.entries - Pestana.ADMIN) ir(p.nombre, "forma_${forma}_${p.ordinal}")
    }

    @Test fun formaVertical() = recorrer("v")
    @Config(qualifiers = "w860dp-h400dp-land-xhdpi") @Test fun formaHorizontal() = recorrer("h")
    @Config(qualifiers = "w320dp-h568dp-xhdpi", fontScale = 1.3f) @Test fun formaPequena() = recorrer("pv")
    @Config(qualifiers = "w640dp-h320dp-land-xhdpi", fontScale = 1.3f) @Test fun formaPequenaHorizontal() = recorrer("ph")
    @Config(qualifiers = "w1100dp-h700dp-land-xhdpi") @Test fun formaTableta() = recorrer("t")

    private fun partidas(forma: String) {
        var m by androidx.compose.runtime.mutableStateOf(marcador.copy(fin = 252_000))
        regla.setContent { TemaLector { Partida(m, false, {}, {}, {}, {}, { 0 }, {}, {}) {} } }
        regla.waitForIdle(); guardar("partida_${forma}_0", regla.activity.window.decorView)
        // A los seis segundos, el mismo hueco dice qué manda cada cantidad de monedas.
        regla.mainClock.advanceTimeBy(6_500); regla.waitForIdle(); regla.onNodeWithText("7 rocas").assertExists(); guardar("partida_${forma}_2", regla.activity.window.decorView)
        // El último botón también cabe en un teléfono estrecho.
        regla.onNodeWithContentDescription("Probar con gente inventada").assertWidthIsAtLeast(40.dp)
        m = marcador.copy(ganador = marcador.puntos[0].equipo, cerrada = true)
        regla.waitForIdle(); guardar("partida_${forma}_1", regla.activity.window.decorView)
    }
    @Config(qualifiers = "w320dp-h568dp-xhdpi", fontScale = 1.3f) @Test fun partidaPequena() = partidas("pv")
    @Config(qualifiers = "w640dp-h320dp-land-xhdpi", fontScale = 1.3f) @Test fun partidaPequenaHorizontal() = partidas("ph")
    @Config(qualifiers = "w860dp-h400dp-land-xhdpi") @Test fun partidaFormaHorizontal() = partidas("h")

    /** Arrastrar, agrandar al máximo y comprobar que cada bloque sigue entero dentro de la pantalla. */
    private fun acomodar(forma: String) {
        var sitios by androidx.compose.runtime.mutableStateOf(emptyMap<String, Sitio>())
        regla.setContent { TemaLector { Partida(marcador.copy(fin = 252_000), false, {}, {}, {}, {}, { 0 }, {}, {}, sitios, { sitios = it }) {} } }
        regla.onNodeWithContentDescription("Acomodar los bloques").performClick()
        regla.waitForIdle(); guardar("acomodar_${forma}_0", regla.activity.window.decorView)
        regla.onNodeWithContentDescription("Mover Marcador").performTouchInput { swipe(topLeft + Offset(30f, 30f), Offset(-900f, -500f), 300) }
        assertTrue("se movió: $sitios", sitios.values.single().x!! < .5f)
        repeat(8) { regla.onNodeWithContentDescription("Letra: más").performClick(); regla.onNodeWithContentDescription("Tamaño: más").performClick() }
        assertEquals(1.6f, sitios.values.single().tamano); assertEquals(1.5f, sitios.values.single().letra)
        regla.waitForIdle(); guardar("acomodar_${forma}_1", regla.activity.window.decorView)
        val todo = regla.onRoot().getBoundsInRoot()
        for (b in listOf("Marcador", "Mensajes", "Botones")) regla.onNodeWithContentDescription("Mover $b").getBoundsInRoot().let {
            assertTrue("$b $it fuera de $todo", it.left >= todo.left - 1.dp && it.top >= todo.top - 1.dp && it.right <= todo.right + 1.dp && it.bottom <= todo.bottom + 1.dp)
        }
        repeat(12) { regla.onNodeWithContentDescription("Tamaño: menos").performClick() }
        regla.onNodeWithText("Dejar fijo").performClick()
        regla.waitForIdle(); guardar("acomodar_${forma}_2", regla.activity.window.decorView)
        regla.onNodeWithContentDescription("Mover Marcador").assertDoesNotExist()
        regla.onNodeWithContentDescription("Acomodar los bloques").performClick()
        regla.onNodeWithText("Restablecer").performClick()
        assertTrue(sitios.isEmpty())
    }
    @Config(qualifiers = "w392dp-h800dp-xhdpi") @Test fun acomodarVertical() = acomodar("v")
    @Config(qualifiers = "w800dp-h392dp-land-xhdpi") @Test fun acomodarHorizontal() = acomodar("h")

    @Test fun bloquesSueltos() {
        val c = regla.activity
        regla.runOnUiThread {
            val fila = android.widget.LinearLayout(c).apply { orientation = android.widget.LinearLayout.VERTICAL; setBackgroundColor(0xFF44AA66.toInt()) }
            fun px(n: Int) = (n * c.resources.displayMetrics.density).toInt()
            for (x in listOf(.8f, 1.8f)) for (si in listOf(true, false)) {
                val t = TiraRegalo(c) { _, _ -> }.apply { muestra(); letra(x) }
                fila.addView(Marco(c, "Regalos", t, false).apply { acomodando(si); background = fondo(c, .8f, 14) }, android.widget.LinearLayout.LayoutParams(px(220), -2).apply { topMargin = px(6) })
            }
            for (sp in listOf(10f, 22f)) {
                val r = VistaRanking(c).apply { tamano = sp; mostrar(listOf("Luna", "Un nombre larguísimo que no cabe", "Kate").mapIndexed { i, n -> Puesto(Persona("$i", "u$i", n), 1230L - i * 200, 0, 0) }) }
                fila.addView(Marco(c, "Ranking", r, true).apply { acomodando(sp > 15f); background = fondo(c, .8f, 14) }, android.widget.LinearLayout.LayoutParams(px(220), px(160)).apply { topMargin = px(6) })
            }
            c.setContentView(fila)
        }
        regla.waitForIdle()
        guardar("bloques_sueltos", c.window.decorView)
    }

    private val alertas by lazy { Alertas(Frasario(regla.activity.assets.open("alertas/frases.tsv").bufferedReader().readLines())) }
    private val jefe = Perfil(Estado.APROBADO, true, "Jefe")

    /** Cada dibujo en dos instantes: recién llegado y asentado. */
    @Test fun alertasEnMovimiento() {
        val c = regla.activity
        regla.runOnUiThread {
            val an = c.dp(190); val al = (an * app.lectorlive.servicio.AlertaFlotante.PROPORCION).toInt()
            for ((n, t) in listOf("a" to 260L, "b" to 1_500L)) {
                val hoja = Bitmap.createBitmap(an * 6, al * 4, Bitmap.Config.ARGB_8888); val k = Canvas(hoja).apply { drawColor(0xFF3A6B52.toInt()) }
                Escena.entries.forEachIndexed { i, e ->
                    var hora = 1_000L
                    val v = app.lectorlive.servicio.VistaAlerta(c).apply { reloj = { hora } }
                    v.measure(View.MeasureSpec.makeMeasureSpec(an, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(al, View.MeasureSpec.EXACTLY)); v.layout(0, 0, an, al)
                    v.mostrar(alertas.muestra(e.clave, OpcionesAlertas(), OpcionesVoz()).copy(mega = i % 5 == 4)); hora += t
                    k.save(); k.translate((i % 6) * an.toFloat(), (i / 6) * al.toFloat()); v.draw(k); k.restore()
                }
                File("build/capturas").apply { mkdirs() }.resolve("alertas_$n.png").outputStream().use { hoja.compress(Bitmap.CompressFormat.PNG, 90, it) }
            }
        }
    }

    @Test fun editarAlerta() {
        var o by androidx.compose.runtime.mutableStateOf(Opciones())
        val pedido = mutableListOf<String>(); val toma = kotlinx.coroutines.flow.MutableStateFlow<app.lectorlive.servicio.Toma?>(null)
        val mando = MandoAlertas({ pedido += "probar $it" }, { pedido += "oir $it" }, { pedido += "audios $it" }, { pedido += "imagen $it" }, { 0L }, { pedido += "graba $it" }, { pedido += "para" }, toma = toma)
        regla.setContent { TemaLector { PantallaInicio(o, EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, { f -> o = f(o) }, {}, {}, {}, {}, {}, {}, {}, {}, muestra = { alertas.muestra(it, o.alertas, o.voz) }, mandoAlertas = mando) } }
        ir("Alertas", "alertas")
        regla.onNodeWithText("Dónde salen").performScrollTo(); regla.waitForIdle(); guardar("alertas_abajo", regla.activity.window.decorView)
        regla.onNodeWithText("Un regalo caro me saca del juego").performScrollTo().performClick(); assertTrue(o.cierra)
        regla.onNodeWithText("Elegir qué app cierra").performScrollTo(); regla.waitForIdle(); guardar("cierre", regla.activity.window.decorView)
        regla.onNodeWithText("León").performScrollTo().performClick(); regla.waitForIdle(); guardar("alerta_editar", regla.activity.window.decorView)
        regla.onNodeWithText("Probar").performClick()
        regla.onNodeWithText("Primer renglón").performScrollTo().performClick(); regla.onNodeWithText("Nombre").performScrollTo().performClick(); assertEquals("{nombre}", o.alertas.cambio("leon").titulo)
        regla.onNodeWithText("Segundo renglón").performScrollTo(); regla.waitForIdle(); guardar("alerta_textos", regla.activity.window.decorView)
        regla.onNodeWithText("Grabar mi voz").performScrollTo().performClick()
        regla.runOnUiThread { toma.value = app.lectorlive.servicio.Toma("leon", 4, .6f) }; regla.onNodeWithText("Terminar").performScrollTo(); regla.waitForIdle(); guardar("alerta_grabando", regla.activity.window.decorView)
        regla.onNodeWithText("Terminar").performClick(); regla.runOnUiThread { toma.value = null }
        regla.onNodeWithText("Añadir audios").performScrollTo().performClick()
        regla.onNodeWithText("Usar mi foto o GIF").performScrollTo().performClick()
        assertEquals(listOf("probar leon", "graba leon", "para", "audios leon", "imagen leon"), pedido)
        regla.onNodeWithText("Trueno").performScrollTo().performClick(); assertEquals(Sonido.TRUENO, o.alertas.cambio("leon").sonido)
        regla.onNodeWithText("Volver a como venía").performScrollTo().performClick(); regla.onNodeWithText("Sí").performScrollTo().performClick()
        assertEquals(Cambio(), o.alertas.cambio("leon"))
        regla.runOnUiThread { o = o.copy(alertas = o.alertas.con("leon", Cambio(audios = List(12) { Propio("/$it", "Mi audio número $it.mp3") }))) }
        regla.waitForIdle(); guardar("alerta_audios", regla.activity.window.decorView)
        regla.onNodeWithContentDescription("Quitar Mi audio número 3.mp3").performScrollTo().performClick(); assertEquals(11, o.alertas.cambio("leon").audios.size)
    }

    @Test fun cadaQuienVeSoloLoQuePuede() {
        val p = Perfil(Estado.APROBADO, permisos = setOf(Permiso.CHAT, Permiso.MUSICA), hasta = System.currentTimeMillis() + 40 * 3_600_000L)
        regla.setContent { TemaLector { PantallaInicio(Opciones(), EstadoLive.Parado, Estado.APROBADO, "ana@ejemplo.com", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, perfil = p, mandoAdmin = MandoAdmin({ _, _ -> error("no") })) } }
        regla.waitForIdle(); guardar("limitada", regla.activity.window.decorView)
        regla.onNodeWithTag("grupo Alertas").assertDoesNotExist()
        // El bot es parte de leer el chat: lo tienen todos. Los juegos y la ruleta no.
        regla.onNodeWithTag("grupo Jugar").performClick(); regla.onNodeWithText("Empezar votación").assertExists()
        regla.onNodeWithTag("pestaña Juego").assertDoesNotExist(); regla.onNodeWithTag("pestaña Ruleta").assertDoesNotExist()
        regla.onNodeWithTag("grupo Ajustes").performClick()
        regla.onNodeWithTag("pestaña Panel").assertDoesNotExist(); regla.onNodeWithTag("pestaña Cortina").assertDoesNotExist()
    }

    private val panel = org.json.JSONObject("""{"personas":[
        {"id":"0","correo":"jefe@ejemplo.com","nombre":"Jefe","estado":"aprobado","es_admin":true,"acceso_hasta":null,"euler_id":null,"usos":9},
        {"id":"1","correo":"luna@ejemplo.com","nombre":"Luna","estado":"aprobado","es_admin":false,"acceso_hasta":"2099-01-01T00:00:00+00:00","euler_id":"e1","puede_chat":true,"puede_alertas":true,"puede_juego":false,"puede_ruleta":true,"puede_musica":true,"puede_cortina":true,"usos":14},
        {"id":"2","correo":"un.correo.muy.largo.de.verdad@ejemplo.com","nombre":"","estado":"aprobado","es_admin":false,"acceso_hasta":"2020-01-01T00:00:00+00:00","euler_id":null,"puede_chat":true,"usos":0}],
        "eulers":[{"id":"e1","nombre":"Principal","activa":true,"final":"ab12","personas":1,"hoy":6,"fallos":1},{"id":"e2","nombre":"Respaldo","activa":true,"final":"cd34","personas":0,"hoy":0,"fallos":0}],
        "dias":[{"id":"e1","dia":"2026-12-22","pases":3},{"id":"e1","dia":"2026-12-23","pases":0},{"id":"e1","dia":"2026-12-24","pases":12},{"id":"e1","dia":"2026-12-25","pases":7},{"id":"e1","dia":"2026-12-26","pases":1},{"id":"e1","dia":"2026-12-27","pases":9},{"id":"e1","dia":"2026-12-28","pases":6}],
        "aviso":{"telefono":"+000","con_clave":false,"resultado":""},"servicio":{"mantenimiento":false,"mensaje":"","caido":false}}""")

    private fun admin(forma: String) {
        val hecho = mutableListOf<Pair<String, org.json.JSONObject>>()
        val mando = MandoAdmin({ a, d -> if (a != "ver") hecho += a to d; if (a == "ver") panel else org.json.JSONObject("""{"cuantas":1}""") })
        regla.setContent { TemaLector { PantallaInicio(Opciones(), EstadoLive.Parado, Estado.APROBADO, "", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, perfil = jefe, mandoAdmin = mando) } }
        ir("Panel", "admin_${forma}_0")
        fun foto(texto: String, n: Int) { regla.onNodeWithText(texto).performScrollTo(); regla.waitForIdle(); guardar("admin_${forma}_$n", regla.activity.window.decorView) }
        regla.onAllNodesWithText("Luna").onFirst().performScrollTo().performClick(); foto("Dar tiempo desde hoy", 1)
        regla.onNodeWithText("Juego").performScrollTo().performClick(); regla.waitForIdle()
        assertEquals("editar", hecho.last().first); assertTrue(hecho.last().second.getBoolean("puede_juego")); assertEquals("1", hecho.last().second.getString("id"))
        foto("Termina en ab12. 1 persona asignada.", 2)
        // Con dos cuentas, cada una deja elegir quién la usa: el último «Luna» es el de la segunda.
        regla.onAllNodesWithText("Luna").onLast().performScrollTo().performClick(); regla.waitForIdle(); assertEquals("editar", hecho.last().first); assertEquals("e2", hecho.last().second.getString("euler_id"))
         foto("Añadir cuenta de Euler", 3); foto("Cambiar mi acceso", 4)
        regla.onNodeWithText("Añadir persona").performScrollTo().performClick(); regla.waitForIdle()
        regla.onNodeWithText("Dar acceso").performScrollTo().assertIsNotEnabled()
        regla.onNodeWithContentDescription("Correo con el que entrará").performScrollTo().performTextInput("sol@ejemplo.com"); foto("Dar acceso", 5)
        regla.onNodeWithText("Dar acceso").performClick(); regla.waitForIdle()
        assertEquals("crear", hecho.last().first); assertEquals("sol@ejemplo.com", hecho.last().second.getString("correo")); assertTrue(hecho.last().second.getString("clave").length >= 8)
        foto("Dale estos datos", 6)
    }
    @Test fun adminVertical() = admin("v")
    @Config(qualifiers = "w640dp-h320dp-land-xhdpi", fontScale = 1.3f) @Test fun adminPequeno() = admin("ph")

    @Test fun cerrada() = capturar("mantenimiento") { PantallaCerrada("Estamos en mantenimiento", "Volvemos en un rato. Esta pantalla se quita sola cuando esté listo.", {}) }
    @Test fun actualizar() {
        var paso by androidx.compose.runtime.mutableStateOf<app.lectorlive.servicio.Actualizador.Paso>(app.lectorlive.servicio.Actualizador.Paso.Nada)
        var bajo = false
        val s = app.lectorlive.red.Servicio(version = 99, versionNombre = "1.0", notas = "Voces nuevas y arreglos.", url = "x")
        regla.setContent { TemaLector { PantallaInicio(Opciones(), EstadoLive.Conectado("ana"), Estado.APROBADO, "", null, null, true, false, {}, {}, {}, {}, {}, {}, {}, {}, {}, novedad = { ActualizarApp(s, paso, { bajo = true }) {} }) } }
        regla.onNodeWithText("Actualizar").performClick(); assertTrue(bajo)
        regla.runOnUiThread { paso = app.lectorlive.servicio.Actualizador.Paso.Bajando(.4f) }
        regla.waitForIdle(); guardar("actualizar", regla.activity.window.decorView)
    }
}
