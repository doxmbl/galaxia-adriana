package app.lectorlive.ui

import android.provider.Settings
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import app.lectorlive.R
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

private val ORO = Color(0xFFFFB020)
private val SANGRE = Color(0xFFFF262C)
private const val VUELTA = 2 * PI.toFloat()

// Medidas sobre dragon.webp, en partes de su ancho y de su alto.
private val BOCA = Rect(.456f, .404f, .546f, .478f)
private val ARO = Rect(.156f, .051f, .85f, .366f)
private val OJOS = listOf(Offset(.388f, .304f) to ORO, Offset(.613f, .303f) to SANGRE)

/** Hasta aquí llega la barbilla: lo de abajo se puede tapar. */
private const val BARBILLA = .55f

/** Hueco que deja libre el contenido, en partes del ancho: [centro] y [ancho] del dragón, y [fondo], donde empieza la hoja. */
data class Guarida(val centro: Float, val ancho: Float, val fondo: Float, val asomado: Boolean = false, val luz: Float = 1f)

/** El dragón del karma, la cara de DoxeoMbl: mitad luz, mitad sombra. Habla con la voz del chat y su cuerpo cierra el ciclo. */
@Composable
fun Dragon(g: Guarida, modifier: Modifier = Modifier) {
    val imagen = ImageBitmap.imageResource(R.drawable.dragon)
    val c = LocalContext.current
    val quieto = remember { Settings.Global.getFloat(c.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
    val paso = spring<Float>(Spring.DampingRatioNoBouncy, Spring.StiffnessLow)
    val centro by animateFloatAsState(g.centro, paso, label = "centro")
    val ancho by animateFloatAsState(g.ancho, paso, label = "ancho")
    // Asomado enseña la mirada; si no, la barbilla se apoya en la hoja.
    val punto by animateFloatAsState(if (g.asomado) .40f else BARBILLA, paso, label = "punto")
    val fondo by animateFloatAsState(g.fondo, paso, label = "fondo")
    val luz by animateFloatAsState(g.luz, paso, label = "luz")
    val t = remember { mutableFloatStateOf(.13f) }
    // 25 dibujos por segundo bastan; al ritmo de la pantalla serían hasta 120 y el teléfono se calienta.
    if (!quieto) LaunchedEffect(Unit) { while (true) { withInfiniteAnimationFrameMillis { t.floatValue = it % 12_000 / 12_000f }; delay(32) } }
    Canvas(modifier.clipToBounds()) {
        val w = size.width
        val iw = ancho * w
        val ih = iw * imagen.height / imagen.width
        val izq = centro * w - iw / 2
        val arr = minOf(0f, fondo * w - punto * ih)
        drawRect(Tinta.Espacio)
        drawImage(imagen, dstOffset = IntOffset(izq.toInt(), arr.toInt()), dstSize = IntSize(iw.toInt() + 1, ih.toInt() + 1))
        fun en(x: Float, y: Float) = Offset(izq + x * iw, arr + y * ih)
        // Los bordes de la imagen se funden con el fondo si no llena la pantalla.
        if (izq + iw < w) drawRect(
            Brush.horizontalGradient(listOf(Color.Transparent, Tinta.Espacio), izq + iw * .8f, izq + iw), Offset(izq + iw * .8f, 0f), Size(iw * .2f + 2, size.height),
        )
        if (izq > 0) drawRect(Brush.horizontalGradient(listOf(Tinta.Espacio, Color.Transparent), izq, izq + iw * .2f), Offset(izq - 1, 0f), Size(iw * .2f, size.height))
        val v = t.floatValue
        ciclo(::en, iw, v)
        for ((i, o) in OJOS.withIndex()) brillo(en(o.first.x, o.first.y), iw * .085f, o.second, .30f + .22f * sin(VUELTA * (v * 4 + i * .5f)))
        onda(Rect(en(BOCA.left, BOCA.top), en(BOCA.right, BOCA.bottom)), v)
        brasas(v, w, arr + ih * .75f)
        if (luz < 1f) drawRect(Tinta.Espacio.copy(alpha = 1f - luz))
    }
}

private fun DrawScope.brillo(o: Offset, r: Float, color: Color, alfa: Float) =
    drawCircle(Brush.radialGradient(listOf(color.copy(alpha = alfa.coerceIn(0f, 1f)), Color.Transparent), o, r), r, o, blendMode = BlendMode.Plus)

/** Lo que das, vuelve: una chispa recorre el cuerpo, dorada de un lado y roja del otro. */
private fun DrawScope.ciclo(en: (Float, Float) -> Offset, iw: Float, t: Float) {
    for (k in 0 until 14) {
        val a = VUELTA * (t * 2 - k * .008f)
        val x = -cos(a)
        val y = -sin(a)
        if (y > .45f) continue // por debajo la tapa la cabeza
        val alfa = (1 - k / 14f) * .42f * ((.45f - y) / .3f).coerceIn(0f, 1f)
        brillo(en(ARO.center.x + x * ARO.width / 2, ARO.center.y + y * ARO.height / 2), iw * (.055f - k * .002f), if (x < 0) ORO else SANGRE, alfa)
    }
}

/** La voz dentro de la boca: habla por ratos y es más alta en el centro. */
private fun DrawScope.onda(v: Rect, t: Float) {
    val n = 9
    val paso = v.width / n
    val g = paso * .5f
    for (i in 0 until n) {
        val lejos = abs(i - n / 2) / (n / 2f)
        val habla = .6f + .4f * sin(VUELTA * t * 3)
        val baile = abs(sin(VUELTA * t * 9 + i * 1.7f) * .6f + sin(VUELTA * t * 14 + i * 2.9f) * .4f)
        val alto = v.height * (1 - lejos * .62f) * (.24f + .76f * baile * habla)
        val x = v.left + paso * (i + .5f)
        val color = if (i < n / 2) ORO else if (i > n / 2) SANGRE else Color.White
        for ((ancho, alfa) in HALO) drawRoundRect(
            color.copy(alpha = alfa), Offset(x - g * ancho / 2, v.center.y - alto / 2 - g * (ancho - 1) / 2), Size(g * ancho, alto + g * (ancho - 1)), CornerRadius(g * ancho / 2),
        )
    }
}

private val HALO = listOf(3.4f to .10f, 2.2f to .2f, 1f to 1f)

/** Chispas que suben despacio y se apagan. */
private fun DrawScope.brasas(t: Float, w: Float, desde: Float) {
    for (i in 0 until 18) {
        val azar = (i * .6180339f + .13f) % 1f
        val otro = (i * .7548776f + .41f) % 1f
        val f = (t * (1 + i % 2) + azar) % 1f
        val x = otro + sin(VUELTA * (f + azar)) * .03f
        drawCircle((if (x < .5f) ORO else SANGRE).copy(alpha = sin(f * PI.toFloat()) * .8f), w * (.0016f + .0026f * azar), Offset(x * w, desde * (1 - f)))
    }
}
