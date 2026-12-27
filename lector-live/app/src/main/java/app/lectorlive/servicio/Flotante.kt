package app.lectorlive.servicio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Point
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.widget.ImageView
import app.lectorlive.Ajustes
import app.lectorlive.R
import app.lectorlive.Ventana
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Ranking
import kotlin.math.abs

/** Ventanas sobre otras apps: burbuja, panel de chat y aviso de regalo. Solo hilo principal. */
@SuppressLint("ClickableViewAccessibility")
class Flotante(private val c: Context, private val ajustes: Ajustes, private val musica: Musica, private val ranking: Ranking, private val alternarCortina: () -> Unit, fotos: Fotos) {
    private val ventanas = c.getSystemService(WindowManager::class.java)
    private val principal = Handler(Looper.getMainLooper())
    private val lado = c.dp(44)
    private val hueco = c.dp(6)

    private val burbuja = ImageView(c).apply {
        setImageResource(R.drawable.burbuja)
        background = fondo(c, .85f, 22)
        setPadding(c.dp(11), c.dp(12), c.dp(11), c.dp(10))
        contentDescription = "Abrir o cerrar el chat del live"
    }
    private val panel = VistaPanel(c, fotos)

    /** Solo se usa con el panel cerrado; abierto, el regalo sale dentro de él. */
    private val suelto = TiraRegalo(c, fotos).apply { background = fondo(c, .85f, 14) }
    private val regalos = ArrayDeque<Evento.Regalo>()

    private val pBurbuja = parametros(lado, lado)
    private val pPanel = parametros(0, 0)
    private val pSuelto = parametros(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply {
        flags = flags or LayoutParams.FLAG_NOT_TOUCHABLE
        if (Build.VERSION.SDK_INT >= 31) alpha = OPACIDAD_QUE_DEJA_PASAR
    }

    private var fijado = false
    private var abierto = false
    private var regaloVisible = false
    private var espectadores: Int? = null
    private var estado = ""
    private var pantalla = Point()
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
        }) { dx, dy -> mover(dx, dy) }
        arrastrar(panel.cabecera) { dx, dy -> mover(dx, dy) }
        arrastrar(panel.esquina) { dx, dy -> redimensionar(dx, dy) }
        panel.botonVista.setOnClickListener { cambiarVista() }
        panel.botonFijar.setOnClickListener { fijar(true) }
        panel.top.setOnClickListener { cambiarVista() }
        panel.alCambiarOrden = ::refrescar
        panel.alCambiarVolumen = { v -> ajustes.cambiar { if (v < .01f) it.copy(vozActiva = false) else it.copy(vozActiva = true, volumen = v) } }
        panel.botonCortina.setOnClickListener { alternarCortina() }
        panel.alCambiarMusica = { v -> ajustes.cambiar { it.copy(volumenMusica = v) } }
        panel.alTocarMusica = musica::alternar
        panel.alSiguiente = { musica.siguiente() }
        abrir(true)
        despertar()
        latido.run()
    }

    fun cerrar() {
        c.getSystemService(DisplayManager::class.java).unregisterDisplayListener(giros)
        principal.removeCallbacksAndMessages(null)
        for (v in listOf(burbuja, panel, suelto)) if (v.parent != null) ventanas.removeViewImmediate(v)
    }

    fun aspecto() {
        val o = ajustes.opciones.value
        panel.aspecto(o.opacidad, o.tamanoTexto)
        panel.mostrarVolumen(if (o.vozActiva) o.volumen else 0f)
        panel.mostrarVolumenMusica(o.volumenMusica)
    }

    fun cortina(puesta: Boolean) = panel.mostrarCortina(puesta)
    fun musica(l: ListaMusica) = panel.mostrarMusica(l)

    /** Se entera del giro aunque lo provoque otro juego. */
    private val giros = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(id: Int) = Unit
        override fun onDisplayRemoved(id: Int) = Unit
        override fun onDisplayChanged(id: Int) { if (tamanoPantalla() != pantalla) { colocar(); actualizar() } }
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
        if (panel.enRanking) panel.mostrarRanking(ranking.top(panel.orden, 50))
    }

    private fun cambiarVista() { panel.alternarVista(); refrescar() }

    private fun abrir(si: Boolean) {
        if (si == abierto) return
        abierto = si
        if (si) {
            quitarSuelto()
            aspecto(); encajar(); ventanas.addView(panel, pPanel); refrescar()
        } else ventanas.removeViewImmediate(panel)
    }

    /** Fijado, los toques atraviesan el panel; la burbuja sigue activa para soltarlo. */
    private fun fijar(si: Boolean) {
        fijado = si
        pPanel.flags = if (si) pPanel.flags or LayoutParams.FLAG_NOT_TOUCHABLE
        else pPanel.flags and LayoutParams.FLAG_NOT_TOUCHABLE.inv()
        pPanel.alpha = if (si && Build.VERSION.SDK_INT >= 31) OPACIDAD_QUE_DEJA_PASAR else 1f
        panel.fijado(si)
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
        regaloVisible = true
        if (abierto) {
            panel.regalo.visibility = View.VISIBLE
            panel.regalo.mostrar(r)
        } else {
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
        }, if (regalos.size > 3) 2_000L else 5_000L)
    }

    private fun quitarSuelto() { if (suelto.parent != null) ventanas.removeViewImmediate(suelto) }

    private fun mover(dx: Int, dy: Int) {
        pBurbuja.x += dx; pBurbuja.y += dy
        encajar(); actualizar()
    }

    private fun redimensionar(dx: Int, dy: Int) {
        pPanel.width += dx; pPanel.height += dy
        encajar(); actualizar()
    }

    @Suppress("DEPRECATION")
    private fun tamanoPantalla() = Point().also { ventanas.defaultDisplay.getRealSize(it) }

    /** Pone todo en el sitio guardado para esta orientación. */
    private fun colocar() {
        pantalla = tamanoPantalla()
        val v = ajustes.ventana(horizontal)
            ?: if (horizontal) Ventana(c.dp(40), c.dp(10), c.dp(240), c.dp(160)) else Ventana(c.dp(12), c.dp(110), c.dp(280), c.dp(230))
        pBurbuja.x = v.x; pBurbuja.y = v.y
        pPanel.width = v.ancho; pPanel.height = v.alto
        encajar()
    }

    /** Mantiene todo dentro de la pantalla: panel al lado de la burbuja en horizontal, debajo en vertical. */
    private fun encajar() {
        pPanel.width = pPanel.width.coerceIn(minOf(c.dp(180), pantalla.x), maxOf(c.dp(180), pantalla.x - lado - hueco))
        pPanel.height = pPanel.height.coerceIn(minOf(c.dp(100), pantalla.y), maxOf(c.dp(100), pantalla.y - lado - hueco))
        pBurbuja.x = pBurbuja.x.coerceIn(0, maxOf(0, pantalla.x - lado))
        pBurbuja.y = pBurbuja.y.coerceIn(0, maxOf(0, pantalla.y - lado))
        if (horizontal) {
            val derecha = pBurbuja.x + lado + hueco
            pPanel.x = if (derecha + pPanel.width <= pantalla.x) derecha else maxOf(0, pBurbuja.x - hueco - pPanel.width)
            pPanel.y = pBurbuja.y.coerceIn(0, maxOf(0, pantalla.y - pPanel.height))
        } else {
            val debajo = pBurbuja.y + lado + hueco
            pPanel.x = pBurbuja.x.coerceIn(0, maxOf(0, pantalla.x - pPanel.width))
            pPanel.y = if (debajo + pPanel.height <= pantalla.y) debajo else maxOf(0, pBurbuja.y - hueco - pPanel.height)
        }
    }

    private fun actualizar() {
        if (burbuja.parent != null) ventanas.updateViewLayout(burbuja, pBurbuja)
        if (panel.parent != null) ventanas.updateViewLayout(panel, pPanel)
    }

    private fun guardar() = ajustes.guardar(horizontal, Ventana(pBurbuja.x, pBurbuja.y, pPanel.width, pPanel.height))

    private fun arrastrar(
        v: View, alTocar: () -> Unit = {}, alMantener: (() -> Unit)? = null, alMover: (Int, Int) -> Unit,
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
                    if (movido && !mantenido) {
                        alMover((e.rawX - x).toInt(), (e.rawY - y).toInt())
                        x = e.rawX; y = e.rawY
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    principal.removeCallbacks(mantener)
                    if (movido) { alMover((e.rawX - x).toInt(), (e.rawY - y).toInt()); guardar() }
                    else if (!mantenido && e.actionMasked == MotionEvent.ACTION_UP) alTocar()
                }
            }
            true
        }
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
