package app.lectorlive.servicio

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat
import app.lectorlive.R
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Puesto
import app.lectorlive.nucleo.Texto

internal object Tono {
    const val FONDO = 0xFF0A3440.toInt()
    const val TEXTO = 0xFFF1F7F4.toInt()
    const val SUAVE = 0xFFA9C6C6.toInt()
    const val MARCA = 0xFFFFC83D.toInt()
    const val MENTA = 0xFF7FDDA8.toInt()
    const val REGALO = 0xFFFF9C87.toInt()
    private val nombres = intArrayOf(
        0xFF8EDBEA.toInt(), 0xFFFFC83D.toInt(), 0xFF7FDDA8.toInt(), 0xFFFFA58F.toInt(), 0xFFF3B6D3.toInt(), 0xFFC9E27A.toInt(),
    )
    fun de(id: String) = nombres[Math.floorMod(id.hashCode(), nombres.size)]
    fun conAlfa(c: Int, a: Float) = Color.argb((a * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
}

internal fun Context.dp(n: Int) = (n * resources.displayMetrics.density).toInt()

internal fun fondo(color: Int, radio: Float) = GradientDrawable().apply { setColor(color); cornerRadius = radio }

internal fun texto(c: Context, sp: Float, color: Int = Tono.TEXTO, negrita: Boolean = false) = TextView(c).apply {
    textSize = sp
    setTextColor(color)
    typeface = ResourcesCompat.getFont(c, if (negrita) R.font.atkinson_negrita else R.font.atkinson)
}

private val medallas = listOf("🥇", "🥈", "🥉")

internal fun cifra(p: Puesto, o: Orden): String = when (o) {
    Orden.MONEDAS -> "${p.monedas} 🪙"
    Orden.TAPS -> "${p.taps} ❤"
    Orden.TIEMPO -> (p.milis / 60_000).let { if (it < 1) "<1 min" else if (it < 60) "$it min" else "${it / 60} h ${it % 60} min" }
}

/** Panel flotante: cabecera, top 3, chat o ranking. No sabe nada de ventanas. */
internal class VistaPanel(c: Context) : LinearLayout(c) {
    private var tamano = 14f
    private val filas = ArrayList<CharSequence>()

    val cabecera = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL }
    private val estado = texto(c, 12f, Tono.SUAVE)
    val botonVista = boton("Ranking", "Cambiar entre chat y ranking")
    val botonFijar = boton("Fijar", "Fijar el panel para que los toques pasen al juego")
    val top = texto(c, 12f, Tono.TEXTO, true)
    private val ordenes = LinearLayout(c)
    private val listaRanking = LinearLayout(c).apply { orientation = VERTICAL }
    private val ranking = LinearLayout(c).apply { orientation = VERTICAL; visibility = GONE }
    val esquina = texto(c, 18f, Tono.SUAVE).apply { text = "◢"; gravity = Gravity.CENTER; contentDescription = "Cambiar tamaño" }

    var orden = Orden.MONEDAS; private set
    var alCambiarOrden: () -> Unit = {}
    val enRanking get() = ranking.visibility == VISIBLE

    private val adaptador = object : BaseAdapter() {
        override fun getCount() = filas.size
        override fun getItem(i: Int) = filas[i]
        override fun getItemId(i: Int) = i.toLong()
        override fun getView(i: Int, vieja: View?, padre: ViewGroup): View {
            val t = vieja as? TextView ?: texto(context, tamano).apply {
                setPadding(context.dp(12), context.dp(4), context.dp(12), context.dp(4))
            }
            t.textSize = tamano
            t.text = filas[i]
            return t
        }
    }
    private val chat = ListView(c).apply {
        divider = null
        adapter = adaptador
        transcriptMode = ListView.TRANSCRIPT_MODE_NORMAL
        isStackFromBottom = true
        setSelector(android.R.color.transparent)
    }

    init {
        orientation = VERTICAL
        clipToOutline = true
        cabecera.setPadding(context.dp(12), 0, context.dp(4), 0)
        cabecera.addView(estado, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        cabecera.addView(botonVista)
        cabecera.addView(botonFijar)
        addView(cabecera, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(44)))

        top.setSingleLine()
        top.ellipsize = android.text.TextUtils.TruncateAt.END
        top.setPadding(context.dp(12), context.dp(6), context.dp(12), context.dp(6))
        top.setBackgroundColor(Tono.conAlfa(Tono.MARCA, .16f))
        top.visibility = GONE
        addView(top, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        for ((o, nombre) in listOf(Orden.MONEDAS to "Monedas", Orden.TAPS to "Tap tap", Orden.TIEMPO to "Tiempo")) {
            ordenes.addView(boton(nombre, "Ordenar por $nombre").apply {
                tag = o
                setOnClickListener { orden = o; pintarOrdenes(); alCambiarOrden() }
            }, LayoutParams(0, context.dp(40), 1f))
        }
        pintarOrdenes()
        ranking.addView(ordenes)
        ranking.addView(android.widget.ScrollView(c).apply { addView(listaRanking) })

        val cuerpo = FrameLayout(c)
        cuerpo.addView(chat)
        cuerpo.addView(ranking)
        cuerpo.addView(esquina, FrameLayout.LayoutParams(context.dp(40), context.dp(40), Gravity.BOTTOM or Gravity.END))
        addView(cuerpo, LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f))
    }

    private fun boton(nombre: String, descripcion: String) = texto(context, 13f, Tono.MARCA, true).apply {
        text = nombre
        contentDescription = descripcion
        gravity = Gravity.CENTER
        minWidth = context.dp(44)
        minHeight = context.dp(40)
        setPadding(context.dp(10), 0, context.dp(10), 0)
    }

    private fun pintarOrdenes() {
        for (i in 0 until ordenes.childCount) (ordenes.getChildAt(i) as TextView).let {
            it.setTextColor(if (it.tag == orden) Tono.MARCA else Tono.SUAVE)
        }
    }

    fun aspecto(opacidad: Float, sp: Float) {
        background = fondo(Tono.conAlfa(Tono.FONDO, opacidad), context.dp(16).toFloat())
        if (sp != tamano) { tamano = sp; adaptador.notifyDataSetChanged() }
    }

    fun mostrarEstado(s: String) { estado.text = s }

    fun fijado(si: Boolean) {
        botonVista.visibility = if (si) GONE else VISIBLE
        botonFijar.visibility = botonVista.visibility
        esquina.visibility = botonVista.visibility
    }

    fun alternarVista() {
        val aRanking = !enRanking
        ranking.visibility = if (aRanking) VISIBLE else GONE
        chat.visibility = if (aRanking) GONE else VISIBLE
        botonVista.text = if (aRanking) "Chat" else "Ranking"
    }

    fun agregar(e: Evento) {
        val fila = when (e) {
            is Evento.Comentario -> SpannableStringBuilder().apply {
                nombre(e.de.visible, Tono.de(e.de.id))
                append("  ").append(e.texto)
            }
            is Evento.Regalo -> SpannableStringBuilder().apply {
                nombre("🎁 ${e.de.visible}", Tono.REGALO)
                append("  regaló ${Frases.regalo(e.nombre, e.cantidad)} · ${e.monedas} 🪙")
            }
            is Evento.Seguidor -> SpannableStringBuilder().apply {
                nombre(e.de.visible, Tono.MENTA)
                append("  empezó a seguirte")
            }
            else -> return
        }
        filas += fila
        if (filas.size > 200) filas.subList(0, 50).clear()
        adaptador.notifyDataSetChanged()
    }

    fun limpiar() { filas.clear(); adaptador.notifyDataSetChanged() }

    private fun SpannableStringBuilder.nombre(n: String, color: Int) {
        append(n)
        setSpan(ForegroundColorSpan(color), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        setSpan(StyleSpan(Typeface.BOLD), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }

    fun mostrarTop(tres: List<Puesto>) {
        top.visibility = if (tres.isEmpty()) GONE else VISIBLE
        top.text = tres.withIndex().joinToString("   ") { (i, p) ->
            "${medallas[i]} ${Texto.nombreLimpio(p.persona.apodo, p.persona.usuario).take(10)} ${p.monedas}"
        }
    }

    fun mostrarRanking(puestos: List<Puesto>) {
        listaRanking.removeAllViews()
        if (puestos.isEmpty()) {
            listaRanking.addView(texto(context, tamano, Tono.SUAVE).apply {
                text = when (orden) {
                    Orden.MONEDAS -> "Aquí saldrá quien te regale monedas."
                    Orden.TAPS -> "Aquí saldrá quien dé más tap tap."
                    Orden.TIEMPO -> "Aquí saldrá quien lleve más rato en tu live."
                }
                setPadding(context.dp(12), context.dp(12), context.dp(12), context.dp(12))
            })
        }
        puestos.forEachIndexed { i, p ->
            listaRanking.addView(LinearLayout(context).apply {
                setPadding(context.dp(12), context.dp(5), context.dp(12), context.dp(5))
                addView(texto(context, tamano).apply {
                    text = "${medallas.getOrNull(i) ?: "${i + 1}."}  ${p.persona.visible}"
                    setSingleLine(); ellipsize = android.text.TextUtils.TruncateAt.END
                }, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
                addView(texto(context, tamano, Tono.MARCA, true).apply { text = cifra(p, orden) })
            })
        }
    }
}

/** Tarjeta grande que anuncia un regalo. */
internal class VistaRegalo(c: Context) : LinearLayout(c) {
    val imagen = ImageView(c)
    private val quien = texto(c, 21f, Tono.FONDO).apply { typeface = ResourcesCompat.getFont(c, R.font.gabarito) }
    private val que = texto(c, 15f, Tono.FONDO)

    init {
        gravity = Gravity.CENTER_VERTICAL
        background = fondo(Tono.MARCA, context.dp(22).toFloat())
        setPadding(context.dp(14), context.dp(12), context.dp(20), context.dp(12))
        addView(imagen, LayoutParams(context.dp(52), context.dp(52)).apply { marginEnd = context.dp(12) })
        addView(LinearLayout(c).apply {
            orientation = VERTICAL
            addView(quien.apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END })
            addView(que)
        })
    }

    fun mostrar(r: Evento.Regalo) {
        quien.text = r.de.visible
        que.text = "te regaló ${Frases.regalo(r.nombre, r.cantidad)} · ${r.monedas} 🪙"
        imagen.setImageResource(R.drawable.regalo)
    }
}
