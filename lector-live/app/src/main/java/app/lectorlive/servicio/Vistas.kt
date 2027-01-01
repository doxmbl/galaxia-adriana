package app.lectorlive.servicio

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ClipDrawable
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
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
import app.lectorlive.nucleo.Meta
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Puesto
import app.lectorlive.nucleo.PuestoPais
import app.lectorlive.nucleo.Resumen
import app.lectorlive.nucleo.Texto
import android.content.res.ColorStateList
import android.widget.SeekBar
import android.widget.Switch
import kotlin.math.roundToInt

/** Obsidiana y hueso, como el dragón; con filo claro, para distinguirse sobre blanco y sobre negro. */
internal object Tono {
    val FONDO = 0xFF1F1417.toInt()
    val TEXTO = 0xFFFFF7EA.toInt()
    val SUAVE = 0xFFEAD9CB.toInt()
    val ORO = 0xFFFFC53D.toInt()
    fun conAlfa(c: Int, a: Float) = Color.argb((a * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
}

typealias Fotos = (url: String, destino: ImageView) -> Unit

internal fun Context.dp(n: Int) = (n * resources.displayMetrics.density).toInt()

internal fun fondo(c: Context, opacidad: Float, radio: Int) = GradientDrawable().apply {
    setColor(Tono.conAlfa(Tono.FONDO, opacidad))
    cornerRadius = c.dp(radio).toFloat()
    setStroke(maxOf(1, c.dp(1)), Tono.conAlfa(0xFFFFE2A8.toInt(), .38f))
}

internal fun texto(c: Context, sp: Float, color: Int = Tono.TEXTO, negrita: Boolean = false) = TextView(c).apply {
    textSize = sp
    setTextColor(color)
    setShadowLayer(c.dp(2).toFloat(), 0f, c.dp(1).toFloat(), 0xCC000000.toInt())
    typeface = ResourcesCompat.getFont(c, if (negrita) R.font.nunito_negrita else R.font.nunito)
}

private fun TextView.unaLinea() = apply { setSingleLine(); ellipsize = TextUtils.TruncateAt.END }

internal fun cifra(p: Puesto, o: Orden): String = when (o) {
    Orden.MONEDAS, Orden.PAISES -> "${p.monedas}"
    Orden.TAPS -> "${p.taps}"
    Orden.TIEMPO -> (p.milis / 60_000).let { if (it < 1) "<1 min" else if (it < 60) "$it min" else "${it / 60} h ${it % 60} min" }
}

/** Aviso de regalo: una tira compacta con su propio sitio, nunca encima del chat. */
internal class TiraRegalo(c: Context, private val fotos: Fotos) : LinearLayout(c) {
    private val imagen = ImageView(c)
    private val quien = texto(c, 14f, negrita = true).unaLinea()
    private val que = texto(c, 12.5f, Tono.SUAVE).unaLinea()

    /** La foto crece con la letra; lo que no cabe a lo ancho se recorta con puntos. */
    fun letra(x: Float) {
        quien.textSize = 14f * x
        que.textSize = 12.5f * x
        val lado = (context.dp(34) * x).roundToInt()
        if (imagen.layoutParams.width != lado) imagen.layoutParams = LayoutParams(lado, lado).apply { marginEnd = context.dp(9) }
    }

    fun muestra() {
        quien.text = "Aquí saldrán"
        que.text = "Arrastra para mover"
        imagen.setImageResource(R.drawable.ic_regalo)
    }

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

private fun boton(c: Context, icono: Int, descripcion: String) = ImageView(c).apply {
    setImageResource(icono)
    scaleType = ImageView.ScaleType.CENTER_INSIDE
    setPadding(c.dp(11), c.dp(9), c.dp(11), c.dp(9))
    contentDescription = descripcion
}

/** Ranking completo con sus tres órdenes. Va dentro del panel o en su propio bloque. */
internal class VistaRanking(c: Context) : LinearLayout(c) {
    private val ordenes = LinearLayout(c)
    private val lista = LinearLayout(c).apply { orientation = VERTICAL }
    var orden = Orden.MONEDAS; private set
    var alCambiarOrden: () -> Unit = {}
    var tamano = 14f

    init {
        orientation = VERTICAL
        for ((o, nombre) in listOf(Orden.MONEDAS to "Monedas", Orden.TAPS to "Tap tap", Orden.TIEMPO to "Tiempo", Orden.PAISES to "Países")) {
            ordenes.addView(texto(c, 12.5f, negrita = true).unaLinea().apply {
                text = nombre
                gravity = Gravity.CENTER
                tag = o
                setOnClickListener { orden = o; pintarOrdenes(); alCambiarOrden() }
            }, LayoutParams(0, c.dp(38), 1f))
        }
        pintarOrdenes()
        addView(ordenes)
        addView(ScrollView(c).apply { addView(lista) })
    }

    private fun pintarOrdenes() {
        for (i in 0 until ordenes.childCount) (ordenes.getChildAt(i) as TextView).let { it.alpha = if (it.tag == orden) 1f else .7f; it.setTextColor(if (it.tag == orden) Tono.ORO else Tono.TEXTO) }
    }

    private var abierto: String? = null

    /** Por países; al tocar uno se ve quién de ahí donó más. El primero sale ya abierto. */
    fun mostrarPaises(paises: List<PuestoPais>) {
        lista.removeAllViews()
        if (paises.isEmpty()) lista.addView(texto(context, tamano, Tono.SUAVE).apply {
            text = "Aquí saldrá qué país regala más. Cuenta la bandera del nombre, o que escriban su país en el chat."
            setPadding(context.dp(12), context.dp(8), context.dp(12), context.dp(8))
        })
        val este = abierto ?: paises.firstOrNull()?.codigo
        paises.forEachIndexed { i, p ->
            lista.addView(fila("${if (p.codigo.isEmpty()) "" else "${i + 1}.  "}${p.bandera} ${p.nombre}", "${p.monedas}", true).apply {
                contentDescription = "${p.nombre}, ${monedas(p.monedas)}. Ver quién donó más"
                setOnClickListener { abierto = if (p.codigo == este) "-" else p.codigo; mostrarPaises(paises) }
            })
            if (p.codigo == este) p.gente.take(10).forEachIndexed { j, q ->
                lista.addView(fila("${j + 1}.  ${q.persona.visible}", "${q.monedas}", false).apply { setPadding(context.dp(34), context.dp(2), context.dp(16), context.dp(2)) })
            }
        }
    }

    private fun fila(que: String, cuanto: String, negrita: Boolean) = LinearLayout(context).apply {
        setPadding(context.dp(12), context.dp(4), context.dp(16), context.dp(4))
        addView(texto(context, tamano, negrita = negrita).unaLinea().apply { text = que }, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        addView(texto(context, tamano, if (negrita) Tono.ORO else Tono.TEXTO, true).apply { text = cuanto })
    }

    fun mostrar(puestos: List<Puesto>) {
        lista.removeAllViews()
        if (puestos.isEmpty()) {
            lista.addView(texto(context, tamano, Tono.SUAVE).apply {
                text = when (orden) {
                    Orden.MONEDAS -> "Aquí saldrá quien te regale monedas."
                    Orden.TAPS -> "Aquí saldrá quien dé más tap tap."
                    Orden.PAISES -> "Aquí saldrá qué país regala más."
                    Orden.TIEMPO -> "Aquí saldrá quien lleve más rato en tu live."
                }
                setPadding(context.dp(12), context.dp(8), context.dp(12), context.dp(8))
            })
        }
        puestos.forEachIndexed { i, p ->
            lista.addView(fila("${i + 1}.  ${p.persona.visible}", cifra(p, orden), i < 3))
        }
    }
}

/** Marco de un bloque suelto. Mientras se acomoda enseña su nombre, la letra y la esquina para agrandarlo. */
internal class Marco(
    c: Context, nombre: String, val contenido: View, altoLibre: Boolean,
    uno: Pair<String, String> = "A−" to "Letra más pequeña", dos: Pair<String, String> = "A+" to "Letra más grande",
) : LinearLayout(c) {
    val barra = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL; setPadding(c.dp(12), 0, c.dp(2), 0) }
    val menos = letra(uno.first, if (uno.first == "A−") 13f else 17f, "${uno.second}: $nombre")
    val mas = letra(dos.first, 17f, "${dos.second}: $nombre")
    val esquina = esquina(c, "Cambiar tamaño: $nombre")
    private val titulo = texto(c, 12f, Tono.SUAVE).unaLinea().apply { text = nombre }

    fun titular(t: String) { titulo.text = t }

    init {
        orientation = VERTICAL
        clipToOutline = true
        barra.addView(titulo, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        barra.addView(menos, LayoutParams(c.dp(42), c.dp(38)))
        barra.addView(mas, LayoutParams(c.dp(42), c.dp(38)))
        addView(barra, LayoutParams(LayoutParams.MATCH_PARENT, c.dp(38)))
        addView(FrameLayout(c).apply {
            addView(contenido, FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, if (altoLibre) LayoutParams.MATCH_PARENT else LayoutParams.WRAP_CONTENT))
            addView(esquina, FrameLayout.LayoutParams(c.dp(36), c.dp(36), Gravity.BOTTOM or Gravity.END))
        }, if (altoLibre) LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f) else LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    }

    private fun letra(t: String, sp: Float, descripcion: String) = texto(context, sp, negrita = true).apply { text = t; gravity = Gravity.CENTER; contentDescription = descripcion }

    fun acomodando(si: Boolean) {
        barra.visibility = if (si) VISIBLE else GONE
        esquina.visibility = barra.visibility
    }
}

private fun esquina(c: Context, descripcion: String) = View(c).apply {
    contentDescription = descripcion
    foreground = ResourcesCompat.getDrawable(resources, R.drawable.esquina, null)
}

/** Panel flotante: cabecera, regalo, top 3 y chat o ranking. No sabe nada de ventanas. */
internal class VistaPanel(c: Context, private val fotos: Fotos) : LinearLayout(c) {
    private class Fila(val de: Persona?, val texto: CharSequence)

    private var tamano = 14f
    private val filas = ArrayList<Fila>()
    private var hayTop = false

    val cabecera = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL }
    private val estado = texto(c, 12f, Tono.SUAVE).apply { maxLines = 2; ellipsize = TextUtils.TruncateAt.END }
    val botonVista = boton(c, R.drawable.ic_copa, "Ver el ranking")
    val botonCortina = boton(c, R.drawable.ic_ojo, "Poner la cortina")
    private val botonVolumen = boton(c, R.drawable.ic_ajustes, "Configuración, apagar, ruleta, volumen y letra")
    var alAbrirApp: () -> Unit = {}
    var alAbrirNotas: () -> Unit = {}
    var alAbrirRuleta: () -> Unit = {}
    var alApagar: () -> Unit = {}
    private var seguro = false
    /** Pide un segundo toque: un dedazo a media partida no puede cortar el live. */
    private val apagar = texto(c, 13f, negrita = true).apply {
        gravity = Gravity.CENTER
        setOnClickListener { if (seguro) alApagar() else { preguntarApagar(true); postDelayed({ preguntarApagar(false) }, 3_000) } }
    }

    private fun preguntarApagar(si: Boolean) {
        seguro = si
        apagar.text = if (si) "Toca otra vez para apagar" else "Apagar DoxeoMbl"
        apagar.background = GradientDrawable().apply { setColor(if (si) 0xFFE0263C.toInt() else Tono.conAlfa(0xFFE0263C.toInt(), .38f)); cornerRadius = context.dp(12).toFloat() }
    }
    private val accesoRuleta = acceso(R.drawable.ic_ruleta, "Ruleta") { alAbrirRuleta() }
    private val volumen = deslizador("Volumen de la voz")
    private val volumenMusica = deslizador("Volumen de la música")
    private val letra = deslizador("Tamaño de la letra")
    private val cuantaLetra = texto(c, 12f, negrita = true).apply { gravity = Gravity.END }
    private val fija = palanca("Posición fija")
    private val traduce = palanca("Traducir comentarios")
    private val botonTocar = boton(c, R.drawable.ic_tocar, "Poner la música")
    private val botonSiguiente = boton(c, R.drawable.ic_siguiente, "Siguiente canción")
    private val cuanto = texto(c, 12f, negrita = true).apply { gravity = Gravity.END }
    private val cuantoMusica = texto(c, 12f, negrita = true).apply { gravity = Gravity.END }
    private val filaVoz = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL }
    private val filaMusica = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL; visibility = GONE }
    private val filaVolumen = LinearLayout(c).apply { orientation = VERTICAL }
    /** Ocupa el sitio del chat mientras se ajusta, y se desliza si el panel es bajito. */
    private val ajustes = ScrollView(c).apply { visibility = GONE; addView(filaVolumen) }
    private val cuerpo = FrameLayout(c)
    /** De 0 a 1; en 0 la voz se apaga y todo lo demás sigue. */
    var alCambiarVolumen: (Float) -> Unit = {}
    var alCambiarMusica: (Float) -> Unit = {}
    var alCambiarLetra: (Float) -> Unit = {}
    var alFijarPosicion: (Boolean) -> Unit = {}
    var alTraducir: (Boolean) -> Unit = {}
    var alTocarMusica: () -> Unit = {}
    var alSiguiente: () -> Unit = {}
    var alSilenciar: (Persona) -> Unit = {}
    private val metaLleno = ClipDrawable(ColorDrawable(0xFFA8321F.toInt()), Gravity.START, ClipDrawable.HORIZONTAL)
    /** Se ve también con el panel fijado: es para que la lea el público. */
    val meta = texto(c, 12f, negrita = true).apply {
        maxLines = 1; ellipsize = TextUtils.TruncateAt.END
        gravity = Gravity.CENTER; visibility = GONE
        background = LayerDrawable(arrayOf(ColorDrawable(Tono.conAlfa(Color.BLACK, .4f)), metaLleno))
        setPadding(c.dp(10), 0, c.dp(10), 0)
    }
    /** La votación o el sorteo que está abierto. También lo lee el público. */
    private val letrero = texto(c, 12f, negrita = true).apply {
        maxLines = 2; ellipsize = TextUtils.TruncateAt.END; gravity = Gravity.CENTER; visibility = GONE
        setBackgroundColor(0xFF8F2B22.toInt()); setPadding(c.dp(10), c.dp(3), c.dp(10), c.dp(3))
    }
    /** Pregunta antes de silenciar: a media partida se toca sin querer. */
    private val callar = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL; visibility = GONE; setBackgroundColor(Tono.conAlfa(Color.BLACK, .55f)) }
    private val aQuien = texto(c, 13f, negrita = true).apply { maxLines = 2; ellipsize = TextUtils.TruncateAt.END }
    private var elegida: Persona? = null
    private val yaNo = Runnable { callar.visibility = GONE }
    val botonFijar = boton(c, R.drawable.ic_candado, "Fijar: los toques pasan al juego")
    val regalo = TiraRegalo(c, fotos).apply { visibility = GONE; setBackgroundColor(Tono.conAlfa(Color.BLACK, .32f)) }
    val top = texto(c, 12f, negrita = true).unaLinea()
    val ranking = VistaRanking(c).apply { visibility = GONE }
    val esquina = esquina(c, "Cambiar tamaño")
    private var topAparte = false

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
        setOnItemClickListener { _, _, i, _ -> filas.getOrNull(i)?.de?.takeIf { it.usuario.isNotEmpty() }?.let(::preguntarSilencio) }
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
        filaVolumen.addView(LinearLayout(c).apply {
            setPadding(context.dp(8), context.dp(2), 0, context.dp(4))
            for (v in listOf(acceso(R.drawable.ic_app, "Configurar") { alAbrirApp() }, accesoRuleta, acceso(R.drawable.ic_nota, "Notas") { alAbrirNotas() }))
                addView(v, LayoutParams(0, context.dp(54), 1f).apply { marginEnd = context.dp(6) })
        })
        preguntarApagar(false)
        filaVolumen.addView(apagar, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(40)).apply { setMargins(context.dp(8), context.dp(2), context.dp(6), context.dp(4)) })
        filaVolumen.addView(filaVoz)
        filaVolumen.addView(filaMusica)
        filaVolumen.addView(LinearLayout(c).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(texto(c, 12f, negrita = true).apply { text = "Letra"; gravity = Gravity.CENTER }, LayoutParams(context.dp(42), LayoutParams.WRAP_CONTENT))
            addView(letra, LayoutParams(0, context.dp(38), 1f))
            addView(cuantaLetra, LayoutParams(context.dp(48), LayoutParams.WRAP_CONTENT))
        })
        filaVolumen.addView(traduce, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(40)))
        traduce.setOnClickListener { alTraducir(traduce.isChecked) }
        filaVolumen.addView(fija, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(40)))
        fija.setOnClickListener { alFijarPosicion(fija.isChecked) }
        alMover(letra) { alCambiarLetra(10f + (it * 10).roundToInt()) }
        botonTocar.setOnClickListener { alTocarMusica() }
        botonSiguiente.setOnClickListener { alSiguiente() }
        botonVolumen.setOnClickListener { ajustando(ajustes.visibility != VISIBLE) }
        alMover(volumen) { alCambiarVolumen(it) }
        alMover(volumenMusica) { alCambiarMusica(it) }
        addView(regalo, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        top.setPadding(context.dp(12), context.dp(3), context.dp(12), context.dp(3))
        top.visibility = GONE
        addView(top, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        addView(meta, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(24)))
        addView(letrero, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        callar.setPadding(context.dp(12), 0, 0, 0)
        callar.addView(aQuien, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        for ((t, f) in listOf("Silenciar" to { elegida?.let { p -> filas.removeAll { it.de?.id == p.id }; adaptador.notifyDataSetChanged(); alSilenciar(p) }; Unit }, "No" to {}))
            callar.addView(texto(c, 13f, Tono.ORO, true).apply { text = t; gravity = Gravity.CENTER; setPadding(context.dp(12), 0, context.dp(12), 0); setOnClickListener { yaNo.run(); f() } }, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.MATCH_PARENT))
        addView(callar, LayoutParams(LayoutParams.MATCH_PARENT, context.dp(44)))

        cuerpo.addView(chat)
        cuerpo.addView(ranking)
        cuerpo.addView(esquina, FrameLayout.LayoutParams(context.dp(36), context.dp(36), Gravity.BOTTOM or Gravity.END))
        addView(cuerpo, LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f))
        addView(ajustes, LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f))
    }

    fun preguntarSilencio(p: Persona) {
        elegida = p
        aQuien.text = "¿Silenciar a ${Texto.nombreLimpio(p.apodo, p.usuario)}?"
        callar.visibility = VISIBLE
        removeCallbacks(yaNo); postDelayed(yaNo, 6_000)
    }

    fun mostrarLetrero(t: String) { if (letrero.text.toString() != t) letrero.text = t; letrero.visibility = if (t.isEmpty()) GONE else VISIBLE }

    fun mostrarMeta(m: Meta?, r: Resumen) {
        meta.visibility = if (m == null) GONE else VISIBLE
        if (m == null) return
        val t = m.texto(r)
        if (meta.text.toString() == t) return
        meta.text = t
        metaLleno.level = (m.va(r) * 10_000 / m.cuanto).coerceIn(0, 10_000).toInt()
    }

    /** Botón con dibujo y nombre: aquí se busca con prisa, a media partida. */
    private fun acceso(icono: Int, nombre: String, f: () -> Unit) = LinearLayout(context).apply {
        orientation = VERTICAL
        gravity = Gravity.CENTER
        background = GradientDrawable().apply { setColor(Tono.conAlfa(Color.WHITE, .12f)); cornerRadius = context.dp(12).toFloat() }
        addView(ImageView(context).apply { setImageResource(icono); setColorFilter(Tono.ORO) }, LayoutParams(context.dp(22), context.dp(22)))
        addView(texto(context, 12f, negrita = true).apply { maxLines = 1; text = nombre; gravity = Gravity.CENTER }, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        contentDescription = nombre
        setOnClickListener { f(); ajustando(false) }
    }

    private fun palanca(t: String) = Switch(context).apply {
        text = t
        textSize = 12f
        setTextColor(Tono.TEXTO)
        setPadding(context.dp(10), 0, 0, 0)
        typeface = ResourcesCompat.getFont(context, R.font.nunito_negrita)
        thumbTintList = ColorStateList.valueOf(Color.WHITE)
        trackTintList = ColorStateList(arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()), intArrayOf(0xFF3DDC84.toInt(), Tono.SUAVE))
    }

    /** Null: esta cuenta no tiene traductor. */
    fun traduciendo(si: Boolean?) {
        traduce.visibility = if (si == null) GONE else VISIBLE
        if (si != null && traduce.isChecked != si) traduce.isChecked = si
    }

    fun conRuleta(si: Boolean) { accesoRuleta.visibility = if (si) VISIBLE else GONE }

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

    private fun ajustando(si: Boolean) {
        ajustes.visibility = if (si) VISIBLE else GONE
        cuerpo.visibility = if (si) GONE else VISIBLE
        mostrarBarraTop()
    }

    fun aspecto(opacidad: Float, sp: Float, posicionFija: Boolean = false) {
        background = fondo(context, opacidad, 14)
        if (sp != tamano) { tamano = sp; ranking.tamano = sp; adaptador.notifyDataSetChanged() }
        val n = ((sp - 10) * 10).roundToInt()
        if (letra.progress != n) letra.progress = n
        cuantaLetra.text = "${sp.roundToInt()}"
        if (fija.isChecked != posicionFija) fija.isChecked = posicionFija
        esquina.visibility = if (posicionFija || cabecera.visibility == GONE) GONE else VISIBLE
    }

    /** Con el ranking en su propio bloque, aquí solo queda el chat. */
    fun rankingAparte(si: Boolean) {
        if (si == topAparte) return
        topAparte = si
        if (si && enRanking) alternarVista()
        botonVista.visibility = if (si) GONE else VISIBLE
        mostrarBarraTop()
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
        botonCortina.setColorFilter(if (puesta) Tono.ORO else Color.WHITE)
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
        esquina.visibility = if (si || fija.isChecked) GONE else VISIBLE
        if (si) { ajustando(false); yaNo.run() }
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
            is Evento.Comentario -> poner(e.de, "  ${e.texto}", e.traduccion)
            is Evento.Regalo -> poner(e.de, "  regaló ${Frases.regalo(e.nombre, e.cantidad)}")
            is Evento.Seguidor -> poner(e.de, "  empezó a seguirte")
            else -> Unit
        }
    }

    fun avisar(s: String) = poner(null, s)

    private fun poner(de: Persona?, resto: String, traduccion: String? = null) {
        val t = SpannableStringBuilder()
        if (de != null) {
            t.append(de.visible)
            t.setSpan(StyleSpan(Typeface.BOLD), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            t.setSpan(ForegroundColorSpan(Tono.ORO), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        val desde = t.length
        t.append(resto)
        t.setSpan(ForegroundColorSpan(Tono.SUAVE), desde, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        traduccion?.let {
            val aqui = t.length
            t.append("\n$it")
            t.setSpan(ForegroundColorSpan(0xFFFFDF8F.toInt()), aqui, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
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

    private fun mostrarBarraTop() { top.visibility = if (hayTop && !enRanking && !topAparte && ajustes.visibility != VISIBLE) VISIBLE else GONE }
}
