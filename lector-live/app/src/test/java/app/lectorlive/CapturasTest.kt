package app.lectorlive

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.*
import app.lectorlive.nucleo.*
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import app.lectorlive.servicio.VistaPanel
import app.lectorlive.servicio.VistaRegalo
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
@Config(sdk = [34], qualifiers = "w400dp-h2300dp-xhdpi")
class CapturasTest {
    @get:Rule val regla = createAndroidComposeRule<ComponentActivity>()

    private fun guardar(nombre: String, v: View) {
        val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        v.draw(Canvas(b))
        File("build/capturas").apply { mkdirs() }.resolve("$nombre.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 90, it) }
    }

    private fun capturar(nombre: String, contenido: @Composable () -> Unit) {
        regla.setContent { TemaLector(contenido) }
        regla.waitForIdle()
        guardar(nombre, regla.activity.window.decorView)
    }

    @Composable
    private fun Inicio(
        live: EstadoLive = EstadoLive.Parado, cuenta: Estado? = Estado.APROBADO, encima: Boolean = true,
        opciones: Opciones = Opciones(usuario = "shinoda.games"), conectar: (String) -> Unit = {},
        cambiar: ((Opciones) -> Opciones) -> Unit = {},
    ) = PantallaInicio(opciones, live, cuenta, "ana@ejemplo.com", null, encima, false, cambiar, {}, conectar, {}, {}, {}, {}, {})

    @Test fun entrar() {
        var datos: Triple<String, String, Boolean>? = null
        capturar("entrar") { PantallaEntrar(false, null, false, {}, {}) { a, b, c -> datos = Triple(a, b, c) } }
        regla.onNodeWithText("Crear cuenta").assertIsNotEnabled()
        regla.onNodeWithText("Correo").performTextInput("a@b.co")
        regla.onNodeWithText("Contraseña").performTextInput("12345678")
        regla.onNodeWithText("Crear cuenta").performClick()
        assertEquals(Triple("a@b.co", "12345678", true), datos)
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
        regla.onNodeWithText("«Luna dice: ¿qué juegas hoy?»").assertExists()
        regla.onNodeWithText("Sin nombre").performClick()
        assertEquals(ModoNombre.SIN_NOMBRE, o.voz.modoNombre)
    }

    @Test fun espera() = capturar("espera") { Inicio(cuenta = Estado.PENDIENTE) }
    @Test fun permiso() = capturar("permiso") { Inicio(encima = false) }
    @Test fun conectado() = capturar("conectado") { Inicio(EstadoLive.Conectado("shinoda.games")) }

    @Config(sdk = [34], qualifiers = "w320dp-h2600dp-xhdpi", fontScale = 1.3f)
    @Test fun estrechoLetraGrande() = capturar("estrecho") { Inicio() }

    @Test fun flotante() {
        val c = regla.activity
        val ana = Persona("1", "a", "𝓛𝓾𝓷𝓪 ✨"); val leo = Persona("2", "leo", "Leo"); val kate = Persona("3", "k", "Kate")
        fun medir(v: View, ancho: Int, alto: Int?) {
            v.measure(View.MeasureSpec.makeMeasureSpec(ancho, if (alto == null) View.MeasureSpec.AT_MOST else View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(alto ?: 0, if (alto == null) View.MeasureSpec.UNSPECIFIED else View.MeasureSpec.EXACTLY))
            v.layout(0, 0, v.measuredWidth, v.measuredHeight)
        }
        regla.runOnUiThread {
            val p = VistaPanel(c).apply { aspecto(.75f, 14f); mostrarEstado("👁 42") }
            listOf(
                Evento.Comentario(ana, "¡Hola! ¿Qué juegas hoy?"), Evento.Comentario(leo, "jajajaja qué buena jugada 😂😂 no puedo creer que hiciste eso"),
                Evento.Seguidor(leo), Evento.Regalo(kate, "Rose", 5, 5, null), Evento.Comentario(kate, "gg"),
            ).forEach(p::agregar)
            p.mostrarTop(listOf(Puesto(ana, 30, 0, 0), Puesto(kate, 5, 0, 0)))
            medir(p, c.dp(300), c.dp(270)); guardar("panel", p)
            p.alternarVista(); p.mostrarRanking(listOf(Puesto(ana, 30, 0, 0), Puesto(kate, 5, 0, 0)))
            medir(p, c.dp(300), c.dp(270)); guardar("ranking", p)
            val r = VistaRegalo(c).apply { mostrar(Evento.Regalo(kate, "Rose", 20, 20, null)) }
            medir(r, c.dp(360), null); guardar("tarjeta", r)
        }
    }
}
