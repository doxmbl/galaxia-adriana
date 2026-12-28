package app.lectorlive.servicio

import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Point
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import app.lectorlive.nucleo.Alerta
import app.lectorlive.nucleo.OpcionesAlertas
import app.lectorlive.nucleo.Sitios
import kotlin.math.roundToInt

/** La alerta encima del juego. Los toques siempre la atraviesan. Solo hilo principal. */
class AlertaFlotante(private val c: Context) {
    private val ventanas = c.getSystemService(WindowManager::class.java)
    private val vista = VistaAlerta(c).apply { alIrse = { post(::soltar) } }
    private var tapada = false
    private var acaba: Runnable? = null

    fun mostrar(a: Alerta, o: OpcionesAlertas) {
        acaba?.let(vista::removeCallbacks)
        if (tapada) return
        @Suppress("DEPRECATION") val pantalla = Point().also { ventanas.defaultDisplay.getRealSize(it) }
        val (ancho, alto) = medida(pantalla.x, pantalla.y, o.tamano, a.mega)
        val sitio = if (pantalla.x > pantalla.y) o.horizontal else o.vertical
        val p = LayoutParams(
            ancho, alto, LayoutParams.TYPE_APPLICATION_OVERLAY,
            LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_NOT_TOUCHABLE or LayoutParams.FLAG_LAYOUT_NO_LIMITS or LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = Sitios.borde(sitio.x, ancho, pantalla.x); y = Sitios.borde(sitio.y, alto, pantalla.y)
            title = "Alerta"
            // Con más opacidad, Android 12 y siguientes no dejan pasar los toques al juego.
            if (Build.VERSION.SDK_INT >= 31) alpha = .8f
            if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        if (vista.parent == null) ventanas.addView(vista, p) else ventanas.updateViewLayout(vista, p)
        vista.visibility = View.VISIBLE
        vista.mostrar(a)
    }

    fun irse() {
        vista.irse()
        // Con la pantalla apagada no hay cuadros que avisen de que acabó.
        acaba = Runnable { soltar() }.also { vista.postDelayed(it, 900) }
    }

    /** Con la cortina puesta no se enseña nada: iría por encima y se vería en el live. */
    fun tapar(si: Boolean) { tapada = si; if (si) soltar() }

    fun cerrar() = soltar()

    private fun soltar() {
        vista.quitar()
        if (vista.parent != null) ventanas.removeViewImmediate(vista)
    }

    companion object {
        const val PROPORCION = 1.28f

        /** Ancho y alto en píxeles: nunca más grande que la pantalla. */
        fun medida(anchoPantalla: Int, altoPantalla: Int, tamano: Float, mega: Boolean): Pair<Int, Int> {
            val corto = minOf(anchoPantalla, altoPantalla)
            val quiere = corto * .66f * tamano * (if (mega) 1.25f else 1f)
            val ancho = minOf(quiere, anchoPantalla.toFloat(), altoPantalla / PROPORCION)
            return ancho.roundToInt() to (ancho * PROPORCION).roundToInt()
        }
    }
}
