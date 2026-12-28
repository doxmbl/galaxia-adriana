package app.lectorlive.servicio

import android.content.Context
import android.graphics.*
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.BitmapDrawable
import android.os.Build
import android.os.SystemClock
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.util.Log
import android.util.LruCache
import android.view.View
import androidx.core.content.res.ResourcesCompat
import app.lectorlive.R
import app.lectorlive.nucleo.Alerta
import app.lectorlive.nucleo.Chispa
import app.lectorlive.nucleo.Coreografia
import app.lectorlive.nucleo.Escena
import java.io.File
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/** Escrito a mano y no por nombre: así el compilador no quita los dibujos al reducir la app. */
fun dibujo(e: Escena) = when (e) {
    Escena.ROSA -> R.drawable.alerta_rosa; Escena.CORAZON -> R.drawable.alerta_corazon; Escena.DONA -> R.drawable.alerta_dona
    Escena.HELADO -> R.drawable.alerta_helado; Escena.PERFUME -> R.drawable.alerta_perfume; Escena.GORRA -> R.drawable.alerta_gorra
    Escena.CONFETI -> R.drawable.alerta_confeti; Escena.MONEDAS -> R.drawable.alerta_monedas; Escena.CORONA -> R.drawable.alerta_corona
    Escena.FUEGOS -> R.drawable.alerta_fuegos; Escena.LEON -> R.drawable.alerta_leon; Escena.GALAXIA -> R.drawable.alerta_galaxia
    Escena.NAVE -> R.drawable.alerta_nave; Escena.AUTO -> R.drawable.alerta_auto; Escena.DIAMANTE -> R.drawable.alerta_diamante
    Escena.RAYO -> R.drawable.alerta_rayo; Escena.OSITO -> R.drawable.alerta_osito; Escena.TROFEO -> R.drawable.alerta_trofeo
    Escena.BESO -> R.drawable.alerta_beso; Escena.DRAGON -> R.drawable.alerta_dragon; Escena.UNICORNIO -> R.drawable.alerta_unicornio
    Escena.PASTEL -> R.drawable.alerta_pastel; Escena.MICROFONO -> R.drawable.alerta_microfono; Escena.REGALO -> R.drawable.alerta_regalo
}

/** Una alerta en movimiento: destello, dibujo, chispas y letras. Todo sale de la hora, sin guardar nada entre cuadros. */
class VistaAlerta(c: Context) : View(c) {
    private var alerta: Alerta? = null
    private var imagen: Drawable? = null
    private var desde = 0L
    private var hasta = Long.MAX_VALUE
    /** Se cambia en las pruebas para ver un instante concreto. */
    var reloj: () -> Long = SystemClock::uptimeMillis
    var alIrse: () -> Unit = {}

    private val lapiz = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val letra = TextPaint(Paint.ANTI_ALIAS_FLAG)
    private val titular = ResourcesCompat.getFont(c, R.font.lilita)
    private val lectura = ResourcesCompat.getFont(c, R.font.nunito_negrita)
    private val rayos = Path()
    private var luz: RadialGradient? = null
    private var frase: StaticLayout? = null
    private val caja = RectF()

    fun mostrar(a: Alerta) {
        alerta = a
        imagen = a.imagen?.let(::propia) ?: BitmapDrawable(resources, cargar(a.dibujo))
        desde = reloj(); hasta = Long.MAX_VALUE
        preparar()
        invalidate()
    }

    /** Empieza la salida; al acabar avisa con [alIrse]. */
    fun irse() { if (alerta != null && hasta == Long.MAX_VALUE) { hasta = reloj() + (Coreografia.SALE * 1000).toLong(); invalidate() } }

    fun quitar() { alerta = null; imagen = null; invalidate() }

    private fun cargar(e: Escena): Bitmap = guardadas.get(e) ?: BitmapFactory.decodeResource(resources, dibujo(e), BitmapFactory.Options().apply { inScaled = false }).also { guardadas.put(e, it) }

    /** Foto o GIF de la persona. Los GIF se mueven desde Android 9. */
    private fun propia(ruta: String): Drawable? = try {
        if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeDrawable(ImageDecoder.createSource(File(ruta))) { d, info, _ ->
            val mayor = maxOf(info.size.width, info.size.height)
            if (mayor > 640) d.setTargetSize(maxOf(1, info.size.width * 640 / mayor), maxOf(1, info.size.height * 640 / mayor))
        }.also { (it as? AnimatedImageDrawable)?.start() }
        else {
            val medida = BitmapFactory.Options().apply { inJustDecodeBounds = true }.also { BitmapFactory.decodeFile(ruta, it) }
            BitmapFactory.decodeFile(ruta, BitmapFactory.Options().apply { inSampleSize = maxOf(1, maxOf(medida.outWidth, medida.outHeight) / 640) })?.let { BitmapDrawable(resources, it) }
        }
    } catch (e: Exception) { Log.w("Alerta", "Imagen rota", e); null }

    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) = preparar()

    private val lado get() = min(width * .74f, height * .56f)
    private val cx get() = width / 2f
    private val cy get() = height * .36f

    private fun preparar() {
        val a = alerta ?: return
        if (width == 0) return
        val r = min(cx, cy) // el brillo se apaga antes del borde de la ventana
        rayos.reset()
        for (i in 0 until 12) {
            val b = i * PI.toFloat() / 6
            rayos.moveTo(0f, 0f); rayos.lineTo(cos(b - .1f) * r, sin(b - .1f) * r); rayos.lineTo(cos(b + .1f) * r, sin(b + .1f) * r); rayos.close()
        }
        val color = a.dibujo.color.toInt()
        luz = RadialGradient(0f, 0f, r, intArrayOf(Tono.conAlfa(color, .85f), Tono.conAlfa(color, .28f), Tono.conAlfa(color, 0f)), floatArrayOf(0f, .5f, 1f), Shader.TileMode.CLAMP)
        letra.typeface = lectura
        letra.textSize = width * .056f
        frase = if (a.frase.isEmpty()) null else StaticLayout.Builder.obtain(a.frase, 0, a.frase.length, letra, (width * .82f).toInt())
            .setAlignment(Layout.Alignment.ALIGN_CENTER).setMaxLines(2).setEllipsize(TextUtils.TruncateAt.END).build()
    }

    override fun onDraw(lienzo: Canvas) {
        val a = alerta ?: return
        val ahora = reloj()
        if (ahora >= hasta) { quitar(); alIrse(); return }
        val t = (ahora - desde) / 1000f
        val queda = if (hasta == Long.MAX_VALUE) 99f else (hasta - ahora) / 1000f
        val p = Coreografia.postura(a.dibujo.entrada, t, queda)

        lienzo.save()
        lienzo.translate(cx, cy)
        val abre = min(1f, t * 2.2f)
        lapiz.shader = luz
        lapiz.alpha = (255 * p.alfa * abre).toInt()
        lienzo.save(); lienzo.scale(abre, abre); lienzo.rotate(t * 16)
        lienzo.drawPath(rayos, lapiz)
        lapiz.alpha = (150 * p.alfa).toInt()
        lienzo.drawCircle(0f, 0f, min(cx, cy), lapiz)
        lienzo.restore()
        lapiz.shader = null
        chispas(lienzo, a, t, p.alfa, delante = false)
        lienzo.save()
        lienzo.translate(p.x * lado, p.y * lado); lienzo.rotate(p.giro); lienzo.scale(p.escala, p.escala)
        imagen?.let { d ->
            val an = maxOf(1, d.intrinsicWidth).toFloat(); val al = maxOf(1, d.intrinsicHeight).toFloat()
            val k = lado / maxOf(an, al) / 2
            d.setBounds((-an * k).toInt(), (-al * k).toInt(), (an * k).toInt(), (al * k).toInt())
            d.alpha = (255 * p.alfa).toInt()
            d.draw(lienzo)
        }
        lienzo.restore()
        chispas(lienzo, a, t, p.alfa, delante = true)
        lienzo.restore()
        letras(lienzo, a, t, p.alfa)
        postInvalidateOnAnimation()
    }

    private fun letras(l: Canvas, a: Alerta, t: Float, alfa: Float) {
        val entra = ((t - .15f) / .3f).coerceIn(0f, 1f)
        val f = 1 - (1 - entra) * (1 - entra)
        l.save()
        l.translate(0f, (1 - f) * height * .05f)
        var y = height * .755f
        contorno(l, a.titulo, y, width * .115f, titular, Color.WHITE, alfa * f)
        y += width * .072f
        contorno(l, a.detalle, y, width * .062f, lectura, aclarar(a.dibujo.color.toInt()), alfa * f)
        frase?.let { t2 ->
            val margen = width * .03f
            y += width * .035f
            val ancho = (0 until t2.lineCount).maxOf { t2.getLineWidth(it) }
            caja.set(cx - ancho / 2 - margen * 1.6f, y, cx + ancho / 2 + margen * 1.6f, y + t2.height + margen * 1.2f)
            lapiz.color = Tono.conAlfa(0xFF10142E.toInt(), .82f * alfa * f)
            l.drawRoundRect(caja, width * .045f, width * .045f, lapiz)
            letra.typeface = lectura; letra.style = Paint.Style.FILL; letra.textSize = width * .056f; letra.color = Tono.conAlfa(Color.WHITE, alfa * f)
            letra.textAlign = Paint.Align.LEFT
            l.translate(cx - t2.width / 2f, y + margen * .6f)
            t2.draw(l)
        }
        l.restore()
    }

    /** Letra con borde oscuro: se lee sobre cualquier juego. Se encoge si el nombre es largo. */
    private fun contorno(l: Canvas, s: String, y: Float, tamano: Float, tipo: Typeface?, color: Int, alfa: Float) {
        letra.typeface = tipo; letra.textAlign = Paint.Align.CENTER; letra.textSize = tamano
        val maximo = width * .94f
        val ancho = letra.measureText(s)
        if (ancho > maximo) letra.textSize = maxOf(tamano * .55f, tamano * maximo / ancho)
        val corta = TextUtils.ellipsize(s, letra, maximo, TextUtils.TruncateAt.END).toString()
        letra.style = Paint.Style.STROKE; letra.strokeJoin = Paint.Join.ROUND; letra.strokeWidth = letra.textSize * .22f
        letra.color = Tono.conAlfa(0xFF0B0E22.toInt(), alfa)
        l.drawText(corta, cx, y, letra)
        letra.style = Paint.Style.FILL; letra.color = Tono.conAlfa(color, alfa)
        l.drawText(corta, cx, y, letra)
    }

    /** Suben, caen o estallan según lo que sean. La mitad pasa por detrás del dibujo. */
    private fun chispas(l: Canvas, a: Alerta, t: Float, alfa: Float, delante: Boolean) {
        val tipo = a.dibujo.chispa
        val n = if (a.mega) 46 else 28
        for (i in 0 until n) {
            if ((i % 2 == 0) == delante) continue
            val azar = fraccion(i * .6180339f + .13f); val otro = fraccion(i * .7548776f + .41f)
            val dura = 1.3f + otro * 1.2f
            val v = (t + dura - azar * dura) / dura - 1
            if (v < 0) continue
            val f = v % 1f
            val tam = lado * (.045f + .05f * otro)
            val x: Float; val y: Float
            when (tipo) {
                Chispa.CORAZONES, Chispa.BURBUJAS, Chispa.NOTAS, Chispa.FUEGO -> {
                    x = (azar - .5f) * lado * 1.25f + sin(t * 2 + i) * lado * .05f; y = lado * .55f - f * lado * 1.25f
                }
                Chispa.PETALOS, Chispa.CONFETI, Chispa.COPOS, Chispa.MONEDAS -> {
                    x = (azar - .5f) * lado * 1.32f + sin(t * 1.7f + i) * lado * .07f; y = -lado * .66f + f * f * lado * .5f + f * lado * .8f
                }
                Chispa.ESTRELLAS, Chispa.RAYOS -> {
                    val b = i * 2.399f; val r = lado * (.2f + .56f * (1 - (1 - f) * (1 - f)))
                    x = cos(b) * r; y = sin(b) * r
                }
            }
            val ve = min(1f, f * 6) * min(1f, (1 - f) * 2.5f) * alfa * ((min(cx - kotlin.math.abs(x), cy + y) - tam) / tam).coerceIn(0f, 1f)
            l.save(); l.translate(x, y)
            val gira = t * (60 + 160 * otro) * (if (i % 3 == 0) -1 else 1) + i * 40
            pieza(l, tipo, i, tam, gira, ve, a.dibujo.color.toInt(), f)
            l.restore()
        }
    }

    private fun pieza(l: Canvas, tipo: Chispa, i: Int, r: Float, gira: Float, alfa: Float, color: Int, f: Float) {
        lapiz.style = Paint.Style.FILL
        when (tipo) {
            Chispa.CORAZONES -> { l.rotate(sin(gira / 40) * 18); figura(l, CORAZON, r, if (i % 3 == 0) 0xFFFFB3C7.toInt() else color, alfa) }
            Chispa.ESTRELLAS -> { l.rotate(gira * .5f); figura(l, ESTRELLA, r, if (i % 3 == 0) Color.WHITE else aclarar(color), alfa) }
            Chispa.PETALOS -> { l.rotate(gira * .6f); figura(l, PETALO, r * 1.1f, if (i % 2 == 0) color else 0xFFFFA3B5.toInt(), alfa) }
            Chispa.RAYOS -> { l.rotate(i * 137f); figura(l, RAYO, r * 1.3f, if (i % 2 == 0) 0xFF9BE8FF.toInt() else color, alfa) }
            Chispa.NOTAS -> { l.rotate(sin(gira / 50) * 14); figura(l, NOTA, r * 1.2f, if (i % 2 == 0) color else 0xFFB79CFF.toInt(), alfa) }
            Chispa.CONFETI -> {
                l.rotate(gira); lapiz.color = Tono.conAlfa(COLORES[i % COLORES.size], alfa)
                val ancho = r * .55f * cos(gira / 30)
                l.drawRect(-ancho, -r * .85f, ancho, r * .85f, lapiz)
            }
            Chispa.MONEDAS -> {
                val ancho = r * maxOf(.15f, kotlin.math.abs(cos(gira / 45)))
                lapiz.color = Tono.conAlfa(0xFFC98A00.toInt(), alfa); caja.set(-ancho, -r, ancho, r); l.drawOval(caja, lapiz)
                lapiz.color = Tono.conAlfa(0xFFFFD75E.toInt(), alfa); caja.inset(ancho * .22f, r * .22f); l.drawOval(caja, lapiz)
            }
            Chispa.COPOS -> { lapiz.color = Tono.conAlfa(Color.WHITE, alfa * .95f); l.drawCircle(0f, 0f, r * .5f, lapiz) }
            Chispa.BURBUJAS -> {
                lapiz.color = Tono.conAlfa(aclarar(color), alfa * .35f); l.drawCircle(0f, 0f, r * .9f, lapiz)
                lapiz.color = Tono.conAlfa(Color.WHITE, alfa * .9f); l.drawCircle(-r * .3f, -r * .3f, r * .2f, lapiz)
            }
            Chispa.FUEGO -> {
                val v = r * (1.15f - f * .8f)
                lapiz.color = Tono.conAlfa(0xFFFF5A1F.toInt(), alfa * .8f); l.drawCircle(0f, 0f, v, lapiz)
                lapiz.color = Tono.conAlfa(0xFFFFD75E.toInt(), alfa); l.drawCircle(0f, v * .15f, v * .55f, lapiz)
            }
        }
    }

    private fun figura(l: Canvas, forma: Path, r: Float, color: Int, alfa: Float) { l.scale(r, r); lapiz.color = Tono.conAlfa(color, alfa); l.drawPath(forma, lapiz) }

    private companion object {
        val guardadas = LruCache<Escena, Bitmap>(8)
        val COLORES = intArrayOf(0xFFFF4D6D.toInt(), 0xFFFFC629.toInt(), 0xFF3DDC84.toInt(), 0xFF5CB8FF.toInt(), 0xFFB18CFF.toInt(), 0xFFFF9F43.toInt())
        fun fraccion(x: Float) = x - kotlin.math.floor(x)
        fun aclarar(c: Int) = Color.rgb((Color.red(c) + 255 * 2) / 3, (Color.green(c) + 255 * 2) / 3, (Color.blue(c) + 255 * 2) / 3)

        val CORAZON = Path().apply { moveTo(0f, .9f); cubicTo(-1.5f, -.1f, -.8f, -1.15f, 0f, -.45f); cubicTo(.8f, -1.15f, 1.5f, -.1f, 0f, .9f); close() }
        val ESTRELLA = Path().apply { for (i in 0 until 8) { val b = i * PI.toFloat() / 4; val r = if (i % 2 == 0) 1f else .32f; if (i == 0) moveTo(r, 0f) else lineTo(cos(b) * r, sin(b) * r) }; close() }
        val PETALO = Path().apply { moveTo(0f, 1f); cubicTo(-1.1f, .2f, -.6f, -1f, 0f, -.75f); cubicTo(.6f, -1f, 1.1f, .2f, 0f, 1f); close() }
        val RAYO = Path().apply { moveTo(.25f, -1f); lineTo(-.55f, .15f); lineTo(-.05f, .15f); lineTo(-.25f, 1f); lineTo(.55f, -.2f); lineTo(.05f, -.2f); close() }
        val NOTA = Path().apply { addOval(-.75f, .35f, .05f, .95f, Path.Direction.CW); addRect(-.14f, -.95f, .05f, .65f, Path.Direction.CW); moveTo(.05f, -.95f); cubicTo(.2f, -.5f, .8f, -.5f, .55f, .15f); cubicTo(.5f, -.2f, .2f, -.3f, .05f, -.35f); close() }
    }
}
