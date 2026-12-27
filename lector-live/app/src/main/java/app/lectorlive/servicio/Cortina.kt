package app.lectorlive.servicio

import android.content.Context
import android.graphics.PixelFormat
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.WindowManager.LayoutParams

/**
 * Tapa la pantalla solo para quien la graba o transmite: es una ventana transparente marcada como segura,
 * que el teléfono enseña vacía a la persona y en negro a la captura. Los toques la atraviesan.
 * No cubre lo que el sistema pone por encima: teclado, barra de estado y avisos emergentes.
 */
class Cortina(private val c: Context) {
    private val ventanas = c.getSystemService(WindowManager::class.java)
    private val tela = View(c)
    private val letrero = texto(c, 14f, negrita = true).apply {
        text = "Ya vuelvo"
        gravity = Gravity.CENTER
        background = fondo(c, .85f, 14)
        setPadding(c.dp(14), c.dp(7), c.dp(14), c.dp(7))
    }

    val puesta get() = tela.parent != null

    fun poner(si: Boolean) {
        if (si == puesta) return
        if (si) {
            ventanas.addView(tela, ventana(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT, LayoutParams.FLAG_SECURE))
            ventanas.addView(letrero, ventana(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, 0).apply { gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL; y = c.dp(44) })
        } else { ventanas.removeViewImmediate(letrero); ventanas.removeViewImmediate(tela) }
    }

    private fun ventana(ancho: Int, alto: Int, mas: Int) = LayoutParams(
        ancho, alto, LayoutParams.TYPE_APPLICATION_OVERLAY,
        LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_NOT_TOUCHABLE or LayoutParams.FLAG_LAYOUT_IN_SCREEN or LayoutParams.FLAG_LAYOUT_NO_LIMITS or mas,
        PixelFormat.TRANSLUCENT,
    ).apply {
        // Con más opacidad, Android 12 y siguientes no dejan pasar los toques a la app de abajo.
        alpha = .75f
        title = "Cortina"
        if (Build.VERSION.SDK_INT >= 30) { layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS; fitInsetsTypes = 0 }
    }
}
