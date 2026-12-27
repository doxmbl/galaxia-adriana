package app.lectorlive.servicio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Point
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.view.animation.OvershootInterpolator
import android.widget.ImageView
import app.lectorlive.Ajustes
import app.lectorlive.R
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Ranking
import kotlin.math.abs

/** Ventanas sobre otras apps: burbuja, panel de chat y tarjeta de regalo. Solo hilo principal. */
@SuppressLint("ClickableViewAccessibility")
class Flotante(
    private val c: Context,
    private val ajustes: Ajustes,
    private val ranking: Ranking,
    private val cargarImagen: (String, ImageView) -> Unit,
) {
    private val ventanas = c.getSystemService(WindowManager::class.java)
    private val principal = Handler(Looper.getMainLooper())
    private val lado = c.dp(56)

    private val burbuja = ImageView(c).apply {
        setImageResource(R.drawable.burbuja)
        background = fondo(Tono.MARCA, lado / 2f)
        setPadding(c.dp(13), c.dp(14), c.dp(13), c.dp(12))
        contentDescription = "Abrir o cerrar el chat del live"
    }
    private val panel = VistaPanel(c)
    private val tarjeta = VistaRegalo(c)
    private val regalos = ArrayDeque<Evento.Regalo>()

    private val pBurbuja = parametros(lado, lado)
    private val pPanel = parametros(0, 0)
    private val pTarjeta = parametros(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply {
        gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
        y = c.dp(72)
        flags = flags or LayoutParams.FLAG_NOT_TOUCHABLE
        // Android 12+ bloquea los toques al juego si la ventana que los deja pasar es más opaca.
        alpha = 0.8f
    }

    private var fijado = false
    private var abierto = false
    private var tarjetaVisible = false
    private var espectadores: Int? = null
    private var estado = ""

    private val latido = object : Runnable {
        override fun run() { refrescar(); principal.postDelayed(this, 2_000) }
    }

    fun mostrar() {
        val o = ajustes.opciones.value
        pBurbuja.x = o.x; pBurbuja.y = o.y
        encajar()
        ventanas.addView(burbuja, pBurbuja)
        arrastrar(burbuja, alTocar = { if (fijado) fijar(false) else abrir(!abierto) }, alMantener = {
            if (!abierto) abrir(true)
            if (!fijado) cambiarVista()
        }) { dx, dy -> mover(dx, dy) }
        arrastrar(panel.cabecera) { dx, dy -> mover(dx, dy) }
        arrastrar(panel.esquina) { dx, dy -> redimensionar(dx, dy) }
        panel.botonVista.setOnClickListener { cambiarVista() }
        panel.botonFijar.setOnClickListener { fijar(true) }
        panel.top.setOnClickListener { if (!panel.enRanking) cambiarVista() }
        panel.alCambiarOrden = ::refrescar
        abrir(true)
        latido.run()
    }

    fun cerrar() {
        principal.removeCallbacksAndMessages(null)
        for (v in listOf(burbuja, panel, tarjeta)) if (v.parent != null) ventanas.removeViewImmediate(v)
    }

    fun aspecto() {
        val o = ajustes.opciones.value
        panel.aspecto(o.opacidad, o.tamanoTexto)
    }

    fun giro() {
        encajar()
        actualizar()
    }

    fun mostrarEstado(s: String) { estado = s; pintarEstado() }

    fun recibir(e: Evento) {
        when (e) {
            is Evento.Sala -> panel.limpiar()
            is Evento.Espectadores -> { espectadores = e.cantidad; pintarEstado() }
            is Evento.Regalo -> { panel.agregar(e); regalos.addLast(e); siguienteTarjeta() }
            else -> panel.agregar(e)
        }
    }

    private fun pintarEstado() {
        panel.mostrarEstado(if (estado.isEmpty()) espectadores?.let { "👁 $it" } ?: "En vivo" else estado)
    }

    private fun refrescar() {
        if (!abierto) return
        panel.mostrarTop(ranking.top(Orden.MONEDAS, 3))
        if (panel.enRanking) panel.mostrarRanking(ranking.top(panel.orden, 50))
    }

    private fun cambiarVista() { panel.alternarVista(); refrescar() }

    private fun abrir(si: Boolean) {
        if (si == abierto) return
        abierto = si
        if (si) { aspecto(); encajar(); ventanas.addView(panel, pPanel); refrescar() } else ventanas.removeViewImmediate(panel)
    }

    /** Fijado, los toques atraviesan el panel; la burbuja sigue activa para soltarlo. */
    private fun fijar(si: Boolean) {
        fijado = si
        pPanel.flags = if (si) pPanel.flags or LayoutParams.FLAG_NOT_TOUCHABLE
        else pPanel.flags and LayoutParams.FLAG_NOT_TOUCHABLE.inv()
        pPanel.alpha = if (si) 0.8f else 1f
        panel.fijado(si)
        burbuja.alpha = if (si) 0.6f else 1f
        burbuja.contentDescription = if (si) "Soltar el panel" else "Abrir o cerrar el chat del live"
        actualizar()
    }

    private fun siguienteTarjeta() {
        if (tarjetaVisible) return
        val r = regalos.removeFirstOrNull() ?: return
        tarjetaVisible = true
        tarjeta.mostrar(r)
        r.imagen?.let { cargarImagen(it, tarjeta.imagen) }
        ventanas.addView(tarjeta, pTarjeta)
        tarjeta.scaleX = 0.6f; tarjeta.scaleY = 0.6f; tarjeta.alpha = 0f
        tarjeta.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(320).setInterpolator(OvershootInterpolator()).start()
        principal.postDelayed({
            ventanas.removeViewImmediate(tarjeta)
            tarjetaVisible = false
            siguienteTarjeta()
        }, if (regalos.size > 3) 2_000L else 5_000L)
    }

    private fun mover(dx: Int, dy: Int) {
        pBurbuja.x += dx; pBurbuja.y += dy
        encajar(); actualizar()
    }

    private fun redimensionar(dx: Int, dy: Int) {
        pPanel.width += dx; pPanel.height += dy
        encajar(); actualizar()
    }

    /** Mantiene todo dentro de la pantalla; el panel cuelga de la burbuja. */
    private fun encajar() {
        val pantalla = Point().also { @Suppress("DEPRECATION") ventanas.defaultDisplay.getSize(it) }
        val o = ajustes.opciones.value
        if (pPanel.width == 0) {
            pPanel.width = if (o.ancho > 0) o.ancho else c.dp(300)
            pPanel.height = if (o.alto > 0) o.alto else c.dp(270)
        }
        pPanel.width = pPanel.width.coerceIn(minOf(c.dp(220), pantalla.x), pantalla.x)
        pPanel.height = pPanel.height.coerceIn(minOf(c.dp(150), pantalla.y), maxOf(c.dp(150), pantalla.y - c.dp(24)))
        pBurbuja.x = pBurbuja.x.coerceIn(0, maxOf(0, pantalla.x - lado))
        pBurbuja.y = pBurbuja.y.coerceIn(0, maxOf(0, pantalla.y - lado))
        val hueco = lado + c.dp(6)
        pPanel.x = pBurbuja.x.coerceIn(0, maxOf(0, pantalla.x - pPanel.width))
        val debajo = pBurbuja.y + hueco
        pPanel.y = if (debajo + pPanel.height <= pantalla.y) debajo else pBurbuja.y - c.dp(6) - pPanel.height
        if (pPanel.y < 0) { // sin sitio arriba ni abajo (pantalla horizontal): al lado
            pPanel.y = pBurbuja.y.coerceIn(0, maxOf(0, pantalla.y - pPanel.height))
            pPanel.x = if (pBurbuja.x + hueco + pPanel.width <= pantalla.x) pBurbuja.x + hueco
            else maxOf(0, pBurbuja.x - c.dp(6) - pPanel.width)
        }
    }

    private fun actualizar() {
        if (burbuja.parent != null) ventanas.updateViewLayout(burbuja, pBurbuja)
        if (panel.parent != null) ventanas.updateViewLayout(panel, pPanel)
    }

    private fun guardar() = ajustes.cambiar {
        it.copy(x = pBurbuja.x, y = pBurbuja.y, ancho = pPanel.width, alto = pPanel.height)
    }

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
                    if (movido) guardar()
                    else if (!mantenido && e.actionMasked == MotionEvent.ACTION_UP) alTocar()
                }
            }
            true
        }
    }

    private fun parametros(ancho: Int, alto: Int) = LayoutParams(
        ancho, alto, LayoutParams.TYPE_APPLICATION_OVERLAY,
        LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT,
    ).apply { gravity = Gravity.TOP or Gravity.START }
}
