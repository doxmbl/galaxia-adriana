package app.lectorlive

import android.content.Context
import android.content.res.Configuration
import android.graphics.Point
import android.view.WindowManager

/** Todos los teléfonos se dibujan como si midieran esto de ancho: la app se ve igual en cualquiera. */
private const val ANCHO = 392

/** Ignora la letra y el zoom elegidos en el teléfono: el tamaño se cambia dentro de la app. */
@Suppress("DEPRECATION")
fun Context.medidaPropia() = Configuration().also { propia ->
    propia.fontScale = 1f
    val p = Point().also { (getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.getRealSize(it) }
    val corto = minOf(p.x, p.y)
    val esTableta = corto * 160f / resources.configuration.densityDpi >= 560
    if (corto > 0 && !esTableta) propia.densityDpi = corto * 160 / ANCHO
}
