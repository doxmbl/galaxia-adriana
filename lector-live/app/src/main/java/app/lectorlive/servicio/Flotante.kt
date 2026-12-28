package app.lectorlive.servicio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.PixelFormat
import android.content.res.Resources
import android.graphics.Point
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowInsets
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.widget.ImageView
import app.lectorlive.Ajustes
import app.lectorlive.R
import app.lectorlive.Ventana
import app.lectorlive.nucleo.Bloque
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Extras
import app.lectorlive.nucleo.Nota
import app.lectorlive.nucleo.Ranking
import kotlin.math.abs
import kotlin.math.hypot

/** Ventanas sobre otras apps: burbuja, panel de chat y aviso de regalo. Solo hilo principal. */
@SuppressLint("ClickableViewAccessibility")
class Flotante(private val c: Context, private val ajustes: Ajustes, private val musica: Musica, private val ranking: Ranking, private val alternarCortina: () -> Unit, fotos: Fotos,
    private val abrirApp: (pagina: String?) -> Unit = {}, private val alSalirRuleta: (String) -> Unit = {}, private val conRuleta: () -> Boolean = { true }, private val conTraductor: () -> Boolean = { true },
    private val apagar: () -> Unit = {},
) {
    private val ventanas = c.getSystemService(WindowManager::class.java)
    private val principal = Handler(Looper.getMainLooper())
    private val lado = c.dp(44)
    private val hueco = c.dp(6)

    private val burbuja = ImageView(c).apply {
        setImageResource(R.drawable.emblema)
        background = fondo(c, .85f, 22)
        setPadding(c.dp(3), c.dp(4), c.dp(3), c.dp(2))
        contentDescription = "Abrir o cerrar el chat del live"
    }
    private val panel = VistaPanel(c, fotos)

    /** Sale abajo mientras se arrastra la burbuja: soltarla encima lo apaga todo. */
    private val cesto = ImageView(c).apply {
        setImageResource(R.drawable.ic_apagar)
        setPadding(c.dp(15), c.dp(15), c.dp(15), c.dp(15))
        contentDescription = "Suelta aquí la burbuja para apagar DoxeoMbl"
    }
    private var enCesto = false
    private var cancelado = false
    private fun fondoCesto(encima: Boolean) = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(if (encima) 0xFFFF2742.toInt() else 0xF2A81C2E.toInt()); setStroke(c.dp(if (encima) 4 else 2), 0xFFFFF7EA.toInt()) }

    /** Solo se usa con el panel cerrado; abierto, el regalo sale dentro de él. */
    private val suelto = TiraRegalo(c, fotos).apply { background = fondo(c, .85f, 14) }
    private val regalos = ArrayDeque<Evento.Regalo>()

    private val pBurbuja = parametros(lado, lado)
    private val pCesto = parametros(c.dp(60), c.dp(60)).apply { flags = flags or LayoutParams.FLAG_NOT_TOUCHABLE }
    private val pPanel = parametros(0, 0)
    private val pSuelto = parametros(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply {
        flags = flags or LayoutParams.FLAG_NOT_TOUCHABLE
        if (Build.VERSION.SDK_INT >= 31) alpha = OPACIDAD_QUE_DEJA_PASAR
    }

    private val vistaRanking = VistaRanking(c)
    private val tira = TiraRegalo(c, fotos)
    private val piezaRanking = Pieza(Bloque.RANKING.name, Marco(c, "Ranking", vistaRanking, true), true)
    private val piezaRegalos = Pieza(Bloque.REGALOS.name, Marco(c, "Regalos", tira, false), false)
    private val piezas = listOf(piezaRanking, piezaRegalos)
    private val piezasNotas = LinkedHashMap<String, Pair<Nota, Pieza>>()
    private val ruleta by lazy {
        RuletaFlotante(c, ajustes, alSalirRuleta).let { r ->
            r to Pieza("RULETA", r.marco, false).also { p ->
                arrastrar(r.marco.barra, alSoltar = p::guardar, alMover = p::mover)
                arrastrar(r.marco.esquina, alSoltar = p::guardar) { dx, _ -> p.redimensionar(dx, 0) }
                r.marco.mas.setOnClickListener { verRuleta(false) }
                p.colocar()
            }
        }
    }
    private var ruletaAbierta = false
    private val todas get() = piezas + piezasNotas.values.map { it.second } + if (ruletaAbierta) listOf(ruleta.second) else emptyList()
    /** Hay un juego de la app delante: solo quedan la burbuja y las notas. */
    private var cedido = false
    private var volver = false
    private val franjas = Franjas(c)
    private var marcoLibre = true
    private var reinicios = ajustes.opciones.value.reinicios

    private var fijado = false
    private var abierto = false
    private var regaloVisible = false
    private var espectadores: Int? = null
    private var estado = ""
    private var pantalla = Point()
    /** La parte donde el dedo sí llega: sin la hora, la muesca ni la zona de gestos de abajo. */
    private var libre = Rect()
    private val horizontal get() = pantalla.x > pantalla.y

    private val latido = object : Runnable {
        override fun run() { refrescar(); principal.postDelayed(this, 2_000) }
    }
    private val atenuar = Runnable { burbuja.animate().alpha(.45f).setDuration(400).start() }

    fun mostrar() {
        colocar()
        c.getSystemService(DisplayManager::class.java).registerDisplayListener(giros, principal)
        ventanas.addView(burbuja, pBurbuja)
        arrastrar(burbuja, alTocar = { if (fijado) fijar(false) else abrir(!abierto) }, alMantener = {
            if (!abierto) abrir(true)
            if (!fijado) cambiarVista()
        }, alSoltar = ::soltarBurbuja) { dx, dy -> mover(dx, dy); acercar() }
        if (Build.VERSION.SDK_INT >= 29) burbuja.addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ -> v.systemGestureExclusionRects = listOf(Rect(0, 0, v.width, v.height)) }
        arrastrar(panel.cabecera) { dx, dy -> mover(dx, dy) }
        arrastrar(panel.esquina) { dx, dy -> redimensionar(dx, dy) }
        panel.botonVista.setOnClickListener { cambiarVista() }
        panel.botonFijar.setOnClickListener { fijar(true) }
        panel.top.setOnClickListener { cambiarVista() }
        panel.ranking.alCambiarOrden = ::refrescar
        vistaRanking.alCambiarOrden = ::refrescar
        panel.alCambiarLetra = { v -> ajustes.cambiar { it.copy(tamanoTexto = v) } }
        panel.alTraducir = { si ->
            ajustes.cambiar { it.copy(traducir = si) }
            panel.avisar(if (si) "Traductor encendido: los comentarios en otros idiomas salen también en español." else "Traductor apagado.")
        }
        panel.alFijarPosicion = { si -> ajustes.cambiar { it.copy(posicionFija = si) } }
        fun letraRanking(n: Int) = ajustes.cambiar { it.copy(letraRanking = (it.letraRanking + n).coerceIn(10f, 22f)) }
        fun letraRegalos(n: Float) = ajustes.cambiar { it.copy(letraRegalos = (it.letraRegalos + n).coerceIn(.8f, 1.8f)) }
        piezaRanking.marco.menos.setOnClickListener { letraRanking(-1) }
        piezaRanking.marco.mas.setOnClickListener { letraRanking(1) }
        piezaRegalos.marco.menos.setOnClickListener { letraRegalos(-.1f) }
        piezaRegalos.marco.mas.setOnClickListener { letraRegalos(.1f) }
        arrastrar(tira, alSoltar = piezaRegalos::guardar, alMover = piezaRegalos::mover)
        for (p in piezas) {
            arrastrar(p.marco.barra, alSoltar = p::guardar, alMover = p::mover)
            arrastrar(p.marco.esquina, alSoltar = p::guardar, alMover = p::redimensionar)
        }
        panel.alCambiarVolumen = { v -> ajustes.cambiar { if (v < .01f) it.copy(vozActiva = false) else it.copy(vozActiva = true, volumen = v) } }
        panel.botonCortina.setOnClickListener { alternarCortina() }
        panel.alCambiarMusica = { v -> ajustes.cambiar { it.copy(volumenMusica = v) } }
        panel.alTocarMusica = musica::alternar
        panel.alSiguiente = { musica.siguiente() }
        panel.alAbrirApp = { abrirApp(null) }
        panel.alApagar = apagar
        panel.alAbrirNotas = { abrirApp("NOTAS") }
        panel.alAbrirRuleta = { verRuleta(true) }
        abrir(true)
        despertar()
        latido.run()
    }

    fun cerrar() {
        c.getSystemService(DisplayManager::class.java).unregisterDisplayListener(giros)
        principal.removeCallbacksAndMessages(null)
        val sueltas = todas
        franjas.cerrar()
        if (ruletaAbierta) ruleta.first.cerrar()
        for (v in listOf(burbuja, panel, suelto, cesto) + sueltas.map { it.marco }) if (v.parent != null) ventanas.removeViewImmediate(v)
    }

    fun aspecto() {
        val o = ajustes.opciones.value
        if (o.reinicios != reinicios) { reinicios = o.reinicios; colocar(); actualizar() }
        panel.aspecto(o.opacidad, o.tamanoTexto, o.posicionFija)
        panel.rankingAparte(o.rankingAparte)
        tira.letra(o.letraRegalos)
        suelto.letra(o.letraRegalos)
        panel.regalo.letra(o.letraRegalos)
        for (p in piezas) p.marco.background = fondo(c, o.opacidad, 14)
        panel.conRuleta(conRuleta())
        panel.traduciendo(if (conTraductor()) o.traducir else null)
        if (ruletaAbierta && !conRuleta()) verRuleta(false)
        pintarNotas(o.notas)
        pintarMarco()
        piezaRegalos.recolocar()
        if (vistaRanking.tamano != o.letraRanking) { vistaRanking.tamano = o.letraRanking; refrescar() }
        pintarPiezas()
        panel.mostrarVolumen(if (o.vozActiva) o.volumen else 0f)
        panel.mostrarVolumenMusica(o.volumenMusica)
    }

    /** Al abrir un juego de la app se quita de en medio y, al salir, deja todo como estaba. */
    fun ceder(si: Boolean) {
        if (si == cedido) return
        cedido = si
        if (si) { volver = abierto; quitarSuelto(); abrir(false) } else if (volver) abrir(true)
        pintarPiezas()
        pintarMarco()
    }

    /** El marco no se ve mientras se usa la propia app. */
    fun enMarco(si: Boolean) { marcoLibre = si; pintarMarco() }
    fun alMarco(suceso: org.json.JSONObject) = franjas.recibir(suceso)

    private fun pintarMarco() {
        if (!franjas.poner(ajustes.opciones.value.marco, marcoLibre && !cedido, pantalla)) return
        // Android apila por orden de llegada: lo demás se vuelve a poner para quedar encima del marco.
        for ((v, p) in todas.map { it.marco to it.p } + listOf(panel to pPanel, suelto to pSuelto, burbuja to pBurbuja)) if (v.parent != null) { ventanas.removeViewImmediate(v); ventanas.addView(v, p) }
    }

    private fun verRuleta(si: Boolean) {
        if (si == ruletaAbierta) return
        ruletaAbierta = si
        val (r, p) = ruleta
        if (si) { r.abrir(); p.marco.background = fondo(c, .9f, 18) } else r.cerrar()
        p.ver(si)
    }

    /** Cada nota flota en su propia ventana, con su sitio y su tamaño. */
    private fun pintarNotas(notas: List<Nota>) {
        val flotan = notas.filter { it.flota && !it.vacia }
        for (id in piezasNotas.keys - flotan.map { it.id }.toSet()) piezasNotas.remove(id)?.second?.ver(false)
        for (n in flotan) {
            val vieja = piezasNotas[n.id]
            if (vieja?.first == n) continue
            // Una foto que pasa a ser texto, o al revés, necesita otra vista.
            val pieza = vieja?.second?.takeIf { (vieja.first.imagen == null) == (n.imagen == null) } ?: run {
                vieja?.second?.ver(false)
                nuevaPiezaNota(n)
            }
            (pieza.marco.contenido as VistaNota).mostrar(n)
            piezasNotas[n.id] = n to pieza
            pieza.recolocar()
        }
        for ((n, p) in piezasNotas.values) { p.marco.background = if (n.imagen == null) VistaNota.papel(c, n.color, ajustes.opciones.value.opacidad) else fondo(c, .5f, 10) }
    }

    private fun nuevaPiezaNota(n: Nota): Pieza {
        val foto = n.imagen != null
        val marco = Marco(c, if (foto) "Foto" else "Nota", VistaNota(c), false, (if (foto) "−" else "A−") to "Más pequeña", (if (foto) "+" else "A+") to "Más grande")
        val p = Pieza("NOTA${n.id}", marco, false)
        fun crecer(k: Int) = if (foto) { p.redimensionar(c.dp(24) * k, 0); p.guardar() }
        else ajustes.cambiar { o -> o.copy(notas = o.notas.map { if (it.id == n.id) it.copy(letra = (it.letra + 2 * k).coerceIn(Extras.LETRA)) else it }) }
        marco.menos.setOnClickListener { crecer(-1) }
        marco.mas.setOnClickListener { crecer(1) }
        arrastrar(marco.barra, alSoltar = p::guardar, alMover = p::mover)
        arrastrar(marco.contenido, alSoltar = p::guardar, alMover = p::mover)
        arrastrar(marco.esquina, alSoltar = p::guardar) { dx, _ -> p.redimensionar(dx, 0) }
        p.colocar()
        return p
    }

    fun cortina(puesta: Boolean) = panel.mostrarCortina(puesta)
    fun musica(l: ListaMusica) = panel.mostrarMusica(l)

    /** Se entera del giro aunque lo provoque otro juego. */
    private val giros = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(id: Int) = Unit
        override fun onDisplayRemoved(id: Int) = Unit
        override fun onDisplayChanged(id: Int) { if (tamanoPantalla() != pantalla) { colocar(); actualizar(); pintarMarco() } }
    }

    fun mostrarEstado(s: String) { estado = s; pintarEstado() }

    fun avisar(s: String) = panel.avisar(s)

    fun recibir(e: Evento) {
        when (e) {
            is Evento.Sala -> panel.limpiar()
            is Evento.Espectadores -> { espectadores = e.cantidad; pintarEstado() }
            is Evento.Regalo -> { panel.agregar(e); regalos.addLast(e); siguienteRegalo() }
            else -> panel.agregar(e)
        }
    }

    private fun pintarEstado() = panel.mostrarEstado(
        if (estado.isEmpty()) espectadores?.let { "$it viendo" } ?: "En vivo" else estado
    )

    private fun refrescar() {
        if (!abierto) return
        panel.mostrarTop(ranking.top(Orden.MONEDAS, 3))
        if (panel.enRanking) llenar(panel.ranking)
        if (ajustes.opciones.value.rankingAparte) llenar(vistaRanking)
    }

    private fun llenar(v: VistaRanking) {
        if (v.orden == Orden.PAISES) v.mostrarPaises(ranking.paises()) else v.mostrar(ranking.top(v.orden, 50))
    }

    private val acomodando get() = !fijado && !ajustes.opciones.value.posicionFija

    /** Muestra los bloques que van aparte. El de regalos solo está cuando hay uno o mientras se acomoda. */
    private fun pintarPiezas() {
        val o = ajustes.opciones.value
        for (p in piezas) p.marco.acomodando(acomodando)
        piezaRanking.tocable(!fijado)
        piezaRegalos.tocable(acomodando)
        if (!regaloVisible) tira.muestra()
        piezaRanking.ver(o.rankingAparte && abierto)
        for ((_, p) in piezasNotas.values) { p.marco.acomodando(acomodando && abierto); p.tocable(acomodando && abierto); p.ver(true) }
        piezaRegalos.ver(!cedido && o.regalosAparte && (regaloVisible || (acomodando && abierto)))
    }

    private fun cambiarVista() {
        if (ajustes.opciones.value.rankingAparte) return
        panel.alternarVista()
        refrescar()
    }

    private fun abrir(si: Boolean) {
        if (si == abierto) return
        abierto = si
        if (si) {
            quitarSuelto()
            aspecto(); encajar(); ventanas.addView(panel, pPanel); refrescar()
        } else ventanas.removeViewImmediate(panel)
        pintarPiezas()
    }

    /** Fijado, los toques atraviesan el panel; la burbuja sigue activa para soltarlo. */
    private fun fijar(si: Boolean) {
        fijado = si
        pPanel.flags = if (si) pPanel.flags or LayoutParams.FLAG_NOT_TOUCHABLE
        else pPanel.flags and LayoutParams.FLAG_NOT_TOUCHABLE.inv()
        pPanel.alpha = if (si && Build.VERSION.SDK_INT >= 31) OPACIDAD_QUE_DEJA_PASAR else 1f
        panel.fijado(si)
        pintarPiezas()
        burbuja.contentDescription = if (si) "Soltar el panel" else "Abrir o cerrar el chat del live"
        actualizar()
    }

    private fun despertar() {
        principal.removeCallbacks(atenuar)
        burbuja.animate().cancel()
        burbuja.alpha = 1f
        principal.postDelayed(atenuar, 3_000)
    }

    private fun siguienteRegalo() {
        if (regaloVisible) return
        val r = regalos.removeFirstOrNull() ?: return
        if (cedido) return regalos.clear() // el juego ya lo enseña a su manera
        regaloVisible = true
        if (ajustes.opciones.value.regalosAparte) {
            pintarPiezas()
            tira.mostrar(r)
        } else if (abierto) {
            panel.regalo.visibility = View.VISIBLE
            panel.regalo.mostrar(r)
        } else if (!ajustes.opciones.value.alertas.activas) { // con alertas, el regalo ya sale en grande
            suelto.mostrar(r)
            suelto.measure(View.MeasureSpec.UNSPECIFIED, View.MeasureSpec.UNSPECIFIED)
            val derecha = pBurbuja.x + lado + hueco
            pSuelto.x = if (derecha + suelto.measuredWidth <= pantalla.x) derecha else maxOf(0, pBurbuja.x - hueco - suelto.measuredWidth)
            pSuelto.y = pBurbuja.y
            ventanas.addView(suelto, pSuelto)
        }
        principal.postDelayed({
            panel.regalo.visibility = View.GONE
            quitarSuelto()
            regaloVisible = false
            siguienteRegalo()
            if (!regaloVisible) pintarPiezas()
        }, if (regalos.size > 3) 2_000L else 5_000L)
    }

    private fun quitarSuelto() { if (suelto.parent != null) ventanas.removeViewImmediate(suelto) }

    private fun mover(dx: Int, dy: Int) {
        pBurbuja.x += dx; pBurbuja.y += dy
        encajar(); actualizar()
    }

    private fun acercar() {
        if (cesto.parent == null) {
            pCesto.x = (pantalla.x - pCesto.width) / 2; pCesto.y = libre.bottom - pCesto.height - c.dp(14)
            cesto.background = fondoCesto(false)
            ventanas.addView(cesto, pCesto)
        }
        val lejos = hypot((pBurbuja.x + lado / 2f) - (pCesto.x + pCesto.width / 2f), (pBurbuja.y + lado / 2f) - (pCesto.y + pCesto.height / 2f))
        if ((lejos < c.dp(48)) == enCesto) return
        enCesto = !enCesto
        burbuja.alpha = if (enCesto) .4f else 1f
        cesto.background = fondoCesto(enCesto)
    }

    private fun soltarBurbuja() {
        if (cesto.parent != null) ventanas.removeViewImmediate(cesto)
        val fuera = enCesto && !cancelado
        enCesto = false
        if (fuera) apagar() else guardar()
    }

    /** Desde el aviso del teléfono: la burbuja vuelve a su sitio aunque no se vea. */
    fun traer() {
        ajustes.guardar(horizontal, original())
        colocar(); actualizar(); abrir(true); despertar()
    }

    private fun redimensionar(dx: Int, dy: Int) {
        pPanel.width += dx; pPanel.height += dy
        encajar(); actualizar()
    }

    @Suppress("DEPRECATION")
    private fun tamanoPantalla() = Point().also { ventanas.defaultDisplay.getRealSize(it) }

    /** El sistema se queda con los toques de sus bordes: lo que caiga ahí se ve, pero no se puede agarrar. */
    @SuppressLint("DiscouragedApi", "InternalInsetResource")
    private fun zonaLibre(): Rect {
        val sistema = Resources.getSystem()
        fun medida(n: String) = sistema.getIdentifier(n, "dimen", "android").let { if (it == 0) 0 else sistema.getDimensionPixelSize(it) }
        val r = Rect(0, if (horizontal) 0 else medida("status_bar_height"), 0, maxOf(c.dp(20), medida(if (horizontal) "navigation_bar_height_landscape" else "navigation_bar_height")))
        if (Build.VERSION.SDK_INT >= 30) runCatching {
            val i = ventanas.maximumWindowMetrics.windowInsets.getInsetsIgnoringVisibility(WindowInsets.Type.navigationBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.mandatorySystemGestures())
            r.left = i.left; r.right = i.right; r.bottom = maxOf(r.bottom, i.bottom)
        }
        return Rect(r.left, r.top, pantalla.x - r.right, pantalla.y - r.bottom - c.dp(4))
    }

    private fun original() = if (horizontal) Ventana(c.dp(40), c.dp(10), c.dp(240), c.dp(160)) else Ventana(c.dp(12), c.dp(110), c.dp(280), c.dp(230))

    /** Pone todo en el sitio guardado para esta orientación. */
    private fun colocar() {
        pantalla = tamanoPantalla()
        libre = zonaLibre()
        val v = ajustes.ventana(horizontal) ?: original()
        pBurbuja.x = v.x; pBurbuja.y = v.y
        pPanel.width = v.ancho; pPanel.height = v.alto
        encajar()
        for (p in todas) p.colocar()
    }

    /** Mantiene todo dentro de la pantalla: panel al lado de la burbuja en horizontal, debajo en vertical. */
    private fun encajar() {
        val l = libre
        pPanel.width = pPanel.width.coerceIn(minOf(c.dp(180), l.width()), maxOf(c.dp(180), l.width() - lado - hueco))
        pPanel.height = pPanel.height.coerceIn(minOf(c.dp(100), l.height()), maxOf(c.dp(100), l.height() - lado - hueco))
        pBurbuja.x = pBurbuja.x.coerceIn(l.left, maxOf(l.left, l.right - lado))
        pBurbuja.y = pBurbuja.y.coerceIn(l.top, maxOf(l.top, l.bottom - lado))
        if (horizontal) {
            val derecha = pBurbuja.x + lado + hueco
            pPanel.x = if (derecha + pPanel.width <= l.right) derecha else maxOf(l.left, pBurbuja.x - hueco - pPanel.width)
            pPanel.y = pBurbuja.y.coerceIn(l.top, maxOf(l.top, l.bottom - pPanel.height))
        } else {
            val debajo = pBurbuja.y + lado + hueco
            pPanel.x = pBurbuja.x.coerceIn(l.left, maxOf(l.left, l.right - pPanel.width))
            pPanel.y = if (debajo + pPanel.height <= l.bottom) debajo else maxOf(l.top, pBurbuja.y - hueco - pPanel.height)
        }
    }

    private fun actualizar() {
        if (burbuja.parent != null) ventanas.updateViewLayout(burbuja, pBurbuja)
        if (panel.parent != null) ventanas.updateViewLayout(panel, pPanel)
        for (p in todas) p.actualizar()
    }

    private fun guardar() = ajustes.guardar(horizontal, Ventana(pBurbuja.x, pBurbuja.y, pPanel.width, pPanel.height))

    private fun arrastrar(
        v: View, alTocar: () -> Unit = {}, alMantener: (() -> Unit)? = null, alSoltar: () -> Unit = ::guardar, alMover: (Int, Int) -> Unit,
    ) {
        val margen = ViewConfiguration.get(c).scaledTouchSlop
        var x = 0f; var y = 0f; var movido = false; var mantenido = false
        val mantener = Runnable { mantenido = true; alMantener?.invoke() }
        v.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    x = e.rawX; y = e.rawY; movido = false; mantenido = false
                    despertar()
                    if (alMantener != null) principal.postDelayed(mantener, ViewConfiguration.getLongPressTimeout().toLong())
                }
                MotionEvent.ACTION_MOVE -> {
                    if (!movido && (abs(e.rawX - x) > margen || abs(e.rawY - y) > margen)) {
                        movido = true
                        principal.removeCallbacks(mantener)
                    }
                    if (movido && !mantenido && !ajustes.opciones.value.posicionFija) {
                        alMover((e.rawX - x).toInt(), (e.rawY - y).toInt())
                        x = e.rawX; y = e.rawY
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    principal.removeCallbacks(mantener)
                    cancelado = e.actionMasked == MotionEvent.ACTION_CANCEL
                    if (movido) { if (!mantenido && !ajustes.opciones.value.posicionFija) alSoltar() }
                    else if (!mantenido && e.actionMasked == MotionEvent.ACTION_UP) alTocar()
                }
            }
            true
        }
    }

    /** Un bloque con su propia ventana, sitio y tamaño. */
    private inner class Pieza(val cual: String, val marco: Marco, val altoLibre: Boolean) {
        val p = parametros(0, LayoutParams.WRAP_CONTENT)
        private var alto = 0
        private val minimo = if (cual.startsWith("NOTA")) 90 else if (cual == "RULETA") 190 else 150

        fun colocar() {
            val v = ajustes.ventana(horizontal, cual) ?: original()
            p.x = v.x; p.y = v.y; p.width = v.ancho; alto = v.alto
            encajar()
        }

        private fun original(): Ventana {
            val ancho = c.dp(if (altoLibre) 210 else if (cual.startsWith("NOTA")) 210 else 240)
            return when {
                cual == "RULETA" -> { val a = minOf(c.dp(280), pantalla.y - c.dp(130)); Ventana((pantalla.x - a) / 2, maxOf(c.dp(10), pantalla.y / 2 - a / 2 - c.dp(60)), a, 0) }
                // Debajo del chat, que empieza arriba: así nacen en un hueco libre.
                cual.startsWith("NOTA") -> { val k = c.dp(18) * (piezasNotas.size % 6); if (horizontal) Ventana((pantalla.x - ancho) / 2 + k, pantalla.y / 3 + k, ancho, 0) else Ventana((pantalla.x - ancho) / 2 - c.dp(36) + k, pantalla.y * 54 / 100 + k, ancho, 0) }
                altoLibre && horizontal -> Ventana(pantalla.x - ancho - c.dp(40), c.dp(10), ancho, c.dp(170))
                altoLibre -> Ventana(pantalla.x - ancho - c.dp(12), pantalla.y / 2 + c.dp(20), ancho, c.dp(190))
                horizontal -> Ventana((pantalla.x - ancho) / 2, pantalla.y - c.dp(130), ancho, 0)
                else -> Ventana((pantalla.x - ancho) / 2, c.dp(60), ancho, 0)
            }
        }

        private fun encajar() {
            p.width = p.width.coerceIn(c.dp(minimo), maxOf(c.dp(minimo), if (cual == "RULETA") minOf(pantalla.x, pantalla.y - c.dp(110)) else pantalla.x))
            if (altoLibre) { alto = alto.coerceIn(c.dp(120), maxOf(c.dp(120), pantalla.y)); p.height = alto }
            p.x = p.x.coerceIn(0, maxOf(0, pantalla.x - p.width))
            p.y = p.y.coerceIn(libre.top, maxOf(libre.top, libre.bottom - if (altoLibre) alto else maxOf(marco.height, c.dp(50))))
        }

        fun mover(dx: Int, dy: Int) { p.x += dx; p.y += dy; encajar(); actualizar() }
        fun redimensionar(dx: Int, dy: Int) { p.width += dx; alto += dy; encajar(); actualizar() }
        fun guardar() = ajustes.guardar(horizontal, Ventana(p.x, p.y, p.width, alto), cual)

        fun tocable(si: Boolean) {
            p.flags = if (si) p.flags and LayoutParams.FLAG_NOT_TOUCHABLE.inv() else p.flags or LayoutParams.FLAG_NOT_TOUCHABLE
            p.alpha = if (!si && Build.VERSION.SDK_INT >= 31) OPACIDAD_QUE_DEJA_PASAR else 1f
            actualizar()
        }

        fun ver(si: Boolean) {
            if (si == (marco.parent != null)) return
            if (si) ventanas.addView(marco, p) else ventanas.removeViewImmediate(marco)
            if (si) recolocar()
        }

        /** Al crecer con la letra, que no se salga por abajo. */
        fun recolocar() = marco.post { encajar(); actualizar() }

        fun actualizar() { if (marco.parent != null) ventanas.updateViewLayout(marco, p) }
    }

    private fun parametros(ancho: Int, alto: Int) = LayoutParams(
        ancho, alto, LayoutParams.TYPE_APPLICATION_OVERLAY,
        LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = Gravity.TOP or Gravity.START
        if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }

    private companion object {
        /** Android 12+ bloquea los toques al juego si la ventana que los deja pasar es más opaca. */
        const val OPACIDAD_QUE_DEJA_PASAR = 0.8f
    }
}
