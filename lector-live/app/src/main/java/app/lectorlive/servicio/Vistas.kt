package app.lectorlive.servicio

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextUtils
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.widget.BaseAdapter
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat
import app.lectorlive.R
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Puesto
import app.lectorlive.nucleo.Texto
import android.content.res.ColorStateList
import android.widget.SeekBar
import kotlin.math.roundToInt

/** Neutros a propósito: grafito con filo claro, para distinguirse sobre blanco y sobre negro. */
internal object Tono {
    val FONDO = 0xFF23262D.toInt()
    val TEXTO = 0xFFF4F5F7.toInt()
    val SUAVE = 0xFFDDE0E6.toInt()
    fun conAlfa(c: Int, a: Float) = Color.argb((a * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
}

typealias Fotos = (url: String, destino: ImageView) -> Unit

internal fun Context.dp(n: Int) = (n * resources.displayMetrics.density).toInt()

internal fun fondo(c: Context, opacidad: Float, radio: Int) = GradientDrawable().apply {
    setColor(Tono.conAlfa(Tono.FONDO, opacidad))
    cornerRadius = c.dp(radio).toFloat()
    setStroke(maxOf(1, c.dp(1)), Tono.conAlfa(Color.WHITE, .30f))
}

internal fun texto(c: Context, sp: Float, color: Int = Tono.TEXTO, negrita: Boolean = false) = TextView(c).apply {
    textSize = sp
    setTextColor(color)
    setShadowLayer(c.dp(2).toFloat(), 0f, c.dp(1).toFloat(), 0xCC000000.toInt())
    typeface = ResourcesCompat.getFont(c, if (negrita) R.font.nunito_negrita else R.font.nunito)
}

private fun TextView.unaLinea() = apply { setSingleLine(); ellipsize = TextUtils.TruncateAt.END }

internal fun cifra(p: Puesto, o: Orden): String = when (o) {
    Orden.MONEDAS -> "${p.monedas}"
    Orden.TAPS -> "${p.taps}"
    Orden.TIEMPO -> (p.milis / 60_000).let { if (it < 1) "<1 min" else if (it < 60) "$it min" else "${it / 60} h ${it % 60} min" }
}

/** Aviso de regalo: una tira compacta con su propio sitio, nunca encima del chat. */
internal class TiraRegalo(c: Context, private val fotos: Fotos) : LinearLayout(c) {
    private val imagen = ImageView(c)
    private val quien = texto(c, 14f, negrita = true).unaLinea()
    private val que = texto(c, 12.5f, Tono.SUAVE).unaLinea()

    init {
        gravity = Gravity.CENTER_VERTICAL
        setPadding(c.dp(10), c.dp(5), c.dp(12), c.dp(5))
        addView(imagen, LayoutParams(c.dp(34), c.dp(34)).apply { marginEnd = c.dp(9) })
        addView(LinearLayout(c).apply { orientation = VERTICAL; addView(quien); addView(que) })
    }

    fun mostrar(r: Evento.Regalo) {
        quien.text = r.de.visible
        que.text = "${Frases.regalo(r.nombre, r.cantidad)}, ${monedas(r.monedas)}"
        imagen.setImageResource(R.drawable.ic_regalo)
        r.imagen?.let { fotos(it, imagen) }
        alpha = 0f
        translationY = -context.dp(8).toFloat()
        animate().alpha(1f).translationY(0f).setDuration(220).start()
    }
}

internal fun monedas(n: Long) = if (n == 1L) "1 moneda" else "$n monedas"

/** Panel flotante: cabecera, regalo, top 3 y chat o ranking. No sabe nada de ventanas. */
internal class VistaPanel(c: Context, private val fotos: Fotos) : LinearLayout(c) {
    private class Fila(val de: Persona?, val texto: CharSequence)

    private var tamano = 14f
    private val filas = ArrayList<Fila>()
    private var hayTop = false

    val cabecera = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL }
    private val estado = texto(c, 12f, Tono.SUAVE).apply { maxLines = 2; ellipsize = TextUtils.TruncateAt.END }
    val botonVista = boton(R.drawable.ic_copa, "Ver el ranking")
    val botonCortina = boton(R.drawable.ic_ojo, "Poner la cortina")
    private val botonVolumen = boton(R.drawable.ic_volumen, "Volumen de la voz")
    private val volumen = deslizador("Volumen de la voz")
    private val volumenMusica = deslizador("Volumen de la música")
    private val botonTocar = boton(R.drawable.ic_tocar, "Poner la música")
    private val botonSiguiente = boton(R.drawable.ic_siguiente, "Siguiente canción")
    private val cuanto = texto(c, 12f, negrita = true).apply { gravity = Gravity.END }
    private val cuantoMusica = texto(c, 12f, negrita = true).apply { gravity = Gravity.END }
    private val filaVoz = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL }
    private val filaMusica = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL; visibility = GONE }
    private val filaVolumen = LinearLayout(c).apply { orientation = VERTICAL; visibility = GONE }
    /** De 0 a 1; en 0 la voz se apaga y todo lo demás sigue. */
    var alCambiarVolumen: (Float) -> Unit = {}
    var alCambiarMusica: (Float) -> Unit = {}
    var alTocarMusica: () -> Unit = {}
    var alSiguiente: () -> Unit = {}
    val botonFijar = boton(R.drawable.ic_candado, "Fijar: los toques pasan al juego")
    val regalo = TiraRegalo(c, fotos).apply { visibility = GONE; setBackgroundColor(Tono.conAlfa(Color.BLACK, .32f)) }
    val top = texto(c, 12f, negrita = true).unaLinea()
    private val ordenes = LinearLayout(c)
    private val listaRanking = LinearLayout(c).apply { orientation = VERTICAL }
    private val ranking = LinearLayout(c).apply { orientation = VERTICAL; visibility = GONE }
    val esquina = View(c).apply {
        contentDescription = "Cambiar tamaño"
        foreground = ResourcesCompat.getDrawable(resources, R.drawable.esquina, null)
    }

    var orden = Orden.MONEDAS; private set
    var alCambiarOrden: () -> Unit = {}
    val enRanking get() = ranking.visibility == VISIBLE

    private val adaptador = object : BaseAdapter() {
        override fun getCount() = filas.size
        override fun getItem(i: Int) = filas[i]
        override fun getItemId(i: Int) = i.toLong()
        override fun getView(i: Int, vieja: View?, padre: ViewGroup): View {
            val v = vieja as? LinearLayout ?: LinearLayout(context).apply {
                setPadding(context.dp(10), context.dp(3), context.dp(10), context.dp(3))
                addView(ImageView(context).apply {
                    outlineProvider = ViewOutlineProvider.BACKGROUND
                    background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Tono.conAlfa(Color.WHITE, .2f)) }
                    clipToOutline = true
                }, LayoutParams(context.dp(20), context.dp(20)).apply { marginEnd = context.dp(7); topMargin = context.dp(1) })
                addView(texto(context, tamano), LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
            }
            val f = filas[i]
            (v.getChildAt(0) as ImageView).let {
                it.setImageDrawable(null)
                it.tag = null
                it.visibility = if (f.de == null) GONE else VISIBLE
                f.de?.foto?.let { url -> fotos(url, it) }
            }
            (v.getChildAt(1) as TextView).let { it.textSize = tamano; it.text = f.texto }
            return v
        }
    }
    private val chat = ListView(c).apply {
        divider = null
        adapter = adaptador
        transcriptMode = ListView.TRANSCRIPT_MODE_NORMAL
        isStackFromBottom = true
        isVerticalScrollBarEnabled = false
        setSelector(android.R.color.transparent)
        setPadding(0, context.dp(4), 0, context.dp(6))
        clipToPadding = false
    }

    init {
        orientation = VERTICAL
        clipToOutline = true
        cabecera.setPadding(context.dp(12), 0, context.dp(2), 0)
        cabecera.addView(estado, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        cabecera.addView(botonCortina, LayoutParams(context.dp(42), context.dp(38)))
        cabecera.addView(botonVolumen, LayoutParams(context.dp(42), context.dp(38)))
        cabecera.addView(botonVista, LayoutParams(context.dp(42), context.dp(38)))
        cabecera.addView(botonFijar, LayoutParams(context.dp(42), context.dp(38)))
        addView(cabecera, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(38)))
        filaVolumen.setPadding(context.dp(2), 0, context.dp(12), 0)
        filaVoz.addView(texto(c, 12f, negrita = true).apply { text = "Voz"; gravity = Gravity.CENTER }, LayoutParams(context.dp(42), LayoutParams.WRAP_CONTENT))
        filaVoz.addView(volumen, LayoutParams(0, context.dp(38), 1f))
        filaVoz.addView(cuanto, LayoutParams(context.dp(48), LayoutParams.WRAP_CONTENT))
        filaMusica.addView(botonTocar, LayoutParams(context.dp(42), context.dp(38)))
        filaMusica.addView(botonSiguiente, LayoutParams(context.dp(42), context.dp(38)))
        filaMusica.addView(volumenMusica, LayoutParams(0, context.dp(38), 1f))
        filaMusica.addView(cuantoMusica, LayoutParams(context.dp(48), LayoutParams.WRAP_CONTENT))
        filaVolumen.addView(filaVoz)
        filaVolumen.addView(filaMusica)
        botonTocar.setOnClickListener { alTocarMusica() }
        botonSiguiente.setOnClickListener { alSiguiente() }
        addView(filaVolumen, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        botonVolumen.setOnClickListener { filaVolumen.visibility = if (filaVolumen.visibility == VISIBLE) GONE else VISIBLE }
        alMover(volumen) { alCambiarVolumen(it) }
        alMover(volumenMusica) { alCambiarMusica(it) }
        addView(regalo, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        top.setPadding(context.dp(12), context.dp(3), context.dp(12), context.dp(3))
        top.visibility = GONE
        addView(top, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        for ((o, nombre) in listOf(Orden.MONEDAS to "Monedas", Orden.TAPS to "Tap tap", Orden.TIEMPO to "Tiempo")) {
            ordenes.addView(texto(context, 13f, negrita = true).apply {
                text = nombre
                gravity = Gravity.CENTER
                tag = o
                setOnClickListener { orden = o; pintarOrdenes(); alCambiarOrden() }
            }, LayoutParams(0, context.dp(38), 1f))
        }
        pintarOrdenes()
        ranking.addView(ordenes)
        ranking.addView(ScrollView(c).apply { addView(listaRanking) })

        val cuerpo = FrameLayout(c)
        cuerpo.addView(chat)
        cuerpo.addView(ranking)
        cuerpo.addView(esquina, FrameLayout.LayoutParams(context.dp(36), context.dp(36), Gravity.BOTTOM or Gravity.END))
        addView(cuerpo, LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f))
    }

    private fun deslizador(descripcion: String) = SeekBar(context).apply {
        max = 100
        contentDescription = descripcion
        progressTintList = ColorStateList.valueOf(Color.WHITE)
        thumbTintList = progressTintList
        progressBackgroundTintList = ColorStateList.valueOf(Tono.SUAVE)
    }

    private fun alMover(barra: SeekBar, f: (Float) -> Unit) = barra.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(s: SeekBar, n: Int, persona: Boolean) { if (persona) f(n / 100f) }
        override fun onStartTrackingTouch(s: SeekBar) = Unit
        override fun onStopTrackingTouch(s: SeekBar) = Unit
    })

    private fun boton(icono: Int, descripcion: String) = ImageView(context).apply {
        setImageResource(icono)
        scaleType = ImageView.ScaleType.CENTER_INSIDE
        setPadding(context.dp(11), context.dp(9), context.dp(11), context.dp(9))
        contentDescription = descripcion
    }

    private fun pintarOrdenes() {
        for (i in 0 until ordenes.childCount) ordenes.getChildAt(i).let { it.alpha = if (it.tag == orden) 1f else .55f }
    }

    fun aspecto(opacidad: Float, sp: Float) {
        background = fondo(context, opacidad, 14)
        if (sp != tamano) { tamano = sp; adaptador.notifyDataSetChanged() }
    }

    fun mostrarVolumen(v: Float) {
        val n = (v * 100).roundToInt()
        if (volumen.progress != n) volumen.progress = n
        cuanto.text = if (n == 0) "Muda" else "$n %"
        botonVolumen.alpha = if (n == 0) .5f else 1f
    }

    fun mostrarVolumenMusica(v: Float) {
        val n = (v * 100).roundToInt()
        if (volumenMusica.progress != n) volumenMusica.progress = n
        cuantoMusica.text = "$n %"
    }

    /** Encendido en amarillo mientras la transmisión está tapada. */
    fun mostrarCortina(puesta: Boolean) {
        botonCortina.setColorFilter(if (puesta) 0xFFFFC928.toInt() else Color.WHITE)
        botonCortina.contentDescription = if (puesta) "Quitar la cortina" else "Poner la cortina"
    }

    /** Los controles de música solo aparecen si hay canciones. */
    fun mostrarMusica(l: ListaMusica) {
        filaMusica.visibility = if (l.pistas.isEmpty()) GONE else VISIBLE
        botonTocar.setImageResource(if (l.sonando) R.drawable.ic_pausa else R.drawable.ic_tocar)
        botonTocar.contentDescription = if (l.sonando) "Pausar la música" else "Poner la música"
    }

    fun mostrarEstado(s: String) { estado.text = s }

    /** Fijado queda solo lo que se lee: chat, regalo y top 3. */
    fun fijado(si: Boolean) {
        cabecera.visibility = if (si) GONE else VISIBLE
        esquina.visibility = cabecera.visibility
        if (si) filaVolumen.visibility = GONE
    }

    fun alternarVista() {
        val aRanking = !enRanking
        ranking.visibility = if (aRanking) VISIBLE else GONE
        chat.visibility = if (aRanking) GONE else VISIBLE
        botonVista.setImageResource(if (aRanking) R.drawable.ic_chat else R.drawable.ic_copa)
        botonVista.contentDescription = if (aRanking) "Ver el chat" else "Ver el ranking"
        mostrarBarraTop()
    }

    fun agregar(e: Evento) {
        when (e) {
            is Evento.Comentario -> poner(e.de, "  ${e.texto}")
            is Evento.Regalo -> poner(e.de, "  regaló ${Frases.regalo(e.nombre, e.cantidad)}")
            is Evento.Seguidor -> poner(e.de, "  empezó a seguirte")
            else -> Unit
        }
    }

    fun avisar(s: String) = poner(null, s)

    private fun poner(de: Persona?, resto: String) {
        val t = SpannableStringBuilder()
        if (de != null) {
            t.append(de.visible)
            t.setSpan(StyleSpan(Typeface.BOLD), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            t.setSpan(ForegroundColorSpan(Color.WHITE), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        val desde = t.length
        t.append(resto)
        t.setSpan(ForegroundColorSpan(0xFFE2E4E9.toInt()), desde, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        filas += Fila(de, t)
        if (filas.size > 200) filas.subList(0, 50).clear()
        adaptador.notifyDataSetChanged()
    }

    fun limpiar() { filas.clear(); adaptador.notifyDataSetChanged() }

    fun mostrarTop(tres: List<Puesto>) {
        hayTop = tres.isNotEmpty()
        mostrarBarraTop()
        top.text = tres.withIndex().joinToString("    ") { (i, p) ->
            "${i + 1}. ${Texto.nombreLimpio(p.persona.apodo, p.persona.usuario).take(10)} ${p.monedas}"
        }
    }

    private fun mostrarBarraTop() { top.visibility = if (hayTop && !enRanking) VISIBLE else GONE }

    fun mostrarRanking(puestos: List<Puesto>) {
        listaRanking.removeAllViews()
        if (puestos.isEmpty()) {
            listaRanking.addView(texto(context, 13f, Tono.SUAVE).apply {
                text = when (orden) {
                    Orden.MONEDAS -> "Aquí saldrá quien te regale monedas."
                    Orden.TAPS -> "Aquí saldrá quien dé más tap tap."
                    Orden.TIEMPO -> "Aquí saldrá quien lleve más rato en tu live."
                }
                setPadding(context.dp(12), context.dp(8), context.dp(12), context.dp(8))
            })
        }
        puestos.forEachIndexed { i, p ->
            listaRanking.addView(LinearLayout(context).apply {
                setPadding(context.dp(12), context.dp(4), context.dp(16), context.dp(4))
                addView(texto(context, tamano, negrita = i < 3).unaLinea().apply { text = "${i + 1}.  ${p.persona.visible}" },
                    LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
                addView(texto(context, tamano, negrita = true).apply { text = cifra(p, orden) })
            })
        }
    }
}
