package app.lectorlive.servicio

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.ImageView
import androidx.core.content.res.ResourcesCompat
import app.lectorlive.R
import app.lectorlive.nucleo.Nota

/** Lo que enseña una nota flotante: un texto o una foto entera, sin recortar. */
internal class VistaNota(c: Context) : FrameLayout(c) {
    private val letras = texto(c, 20f).apply {
        gravity = Gravity.CENTER
        typeface = ResourcesCompat.getFont(c, R.font.lilita)
        setPadding(c.dp(12), c.dp(8), c.dp(12), c.dp(10))
    }
    private val foto = ImageView(c).apply { adjustViewBounds = true; scaleType = ImageView.ScaleType.FIT_CENTER; setPadding(c.dp(4), c.dp(4), c.dp(4), c.dp(4)) }
    private var ruta: String? = null

    init {
        addView(letras, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        addView(foto, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    }

    fun mostrar(n: Nota) {
        letras.visibility = if (n.imagen == null) VISIBLE else GONE
        foto.visibility = if (n.imagen == null) GONE else VISIBLE
        letras.text = n.texto
        letras.textSize = n.letra
        val (_, tinta) = COLORES[n.color.mod(COLORES.size)]
        letras.setTextColor(tinta)
        if (tinta == OSCURO) letras.setShadowLayer(0f, 0f, 0f, 0) else letras.setShadowLayer(context.dp(2).toFloat(), 0f, context.dp(1).toFloat(), 0xCC000000.toInt())
        if (n.imagen != ruta) { ruta = n.imagen; foto.setImageBitmap(n.imagen?.let { leer(it, 1080) }) }
        contentDescription = n.texto.ifBlank { "Foto" }
    }

    companion object {
        private const val OSCURO = 0xFF1C0F12.toInt()
        /** Fondo y letra. */
        val COLORES = listOf(
            0xFF1F1417.toInt() to 0xFFFFC53D.toInt(), 0xFFFFC53D.toInt() to OSCURO, 0xFFB3172F.toInt() to 0xFFFFF7EA.toInt(),
            0xFFFFF7EA.toInt() to OSCURO, 0xFF0F6B4A.toInt() to Color.WHITE, Color.TRANSPARENT to Color.WHITE,
        )

        fun papel(c: Context, color: Int, opacidad: Float) = COLORES[color.mod(COLORES.size)].first.let { f ->
            GradientDrawable().apply { cornerRadius = c.dp(14).toFloat(); setColor(if (f == Color.TRANSPARENT) f else Tono.conAlfa(f, maxOf(.85f, opacidad))) }
        }

        /** La foto, encogida al leerla para no gastar memoria. */
        fun leer(ruta: String, lado: Int) = runCatching {
            val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeFile(ruta, o)
            var k = 1
            while (maxOf(o.outWidth, o.outHeight) / (k * 2) >= lado) k *= 2
            BitmapFactory.decodeFile(ruta, BitmapFactory.Options().apply { inSampleSize = k })
        }.getOrNull()
    }
}
