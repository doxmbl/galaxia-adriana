package app.lectorlive.servicio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Point
import android.os.Build
import android.view.Gravity
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import app.lectorlive.nucleo.MarcoLive
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** El marco animado en un WebView: la misma página que se usa en iPhone, guardada dentro de la app. */
@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
class VistaMarco(c: Context, parte: String, private val alCaer: () -> Unit = {}, private val alCargar: (VistaMarco) -> Unit = {}) : WebView(c) {
    private var lista = false
    private var marco: MarcoLive? = null
    private var techo = 0

    init {
        setBackgroundColor(0xFF0A0506.toInt())
        isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
        settings.javaScriptEnabled = true
        settings.textZoom = 100
        val archivos = WebViewAssetLoader.Builder()
            .addPathHandler("/propios/", WebViewAssetLoader.InternalStoragePathHandler(c, File(c.filesDir, "propios")))
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(c)).build()
        webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = archivos.shouldInterceptRequest(r.url)
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true
            override fun onPageFinished(v: WebView, url: String) { lista = true; pintar(); alCargar(this@VistaMarco) }
            // Con poca memoria, Android puede cerrar esta pieza: sin esto se llevaría la app entera.
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { lista = false; alCaer(); return true }
        }
        loadUrl("$SITIO/marcos/index.html#$parte")
    }

    fun poner(m: MarcoLive, techo: Int = 0) { if (m != marco || techo != this.techo) { marco = m; this.techo = techo; if (lista) pintar() } }
    fun recibir(e: JSONObject) { if (lista) evaluateJavascript("Marcos.evento($e)", null) }

    private fun pintar() {
        val m = marco ?: return
        fun foto(ruta: String?) = ruta?.let { "$SITIO/propios/${File(it).name}" } ?: JSONObject.NULL
        val j = m.json().apply { remove("fotoArriba"); remove("fotoAbajo") }.put("imagenes", JSONArray(listOf(foto(m.fotoArriba), foto(m.fotoAbajo)))).put("techo", techo)
        evaluateJavascript("Marcos.poner($j)", null)
    }

    private companion object { const val SITIO = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}" }
}

/**
 * Las dos franjas del marco sobre el juego: arriba y abajo, o a los lados con el teléfono acostado.
 * El centro queda libre: no hay ninguna ventana ahí.
 */
internal class Franjas(private val c: Context) {
    private val ventanas = c.getSystemService(WindowManager::class.java)
    private var vistas: List<VistaMarco>? = null
    private var antes: List<Any>? = null
    private var caidas = 0
    // Lo último que pasó, para no salir en blanco al volver a ponerlo.
    private val ultimos = LinkedHashMap<String, JSONObject>()

    /** Devuelve true si se acaba de poner: entonces quedó por encima de todo. */
    fun poner(m: MarcoLive, libre: Boolean, pantalla: Point): Boolean {
        if (!m.activo) caidas = 0
        val acostado = pantalla.x > pantalla.y
        if (!m.activo || !libre || caidas > 2 || (acostado && !m.acostado)) { cerrar(); return false }
        val nuevas = vistas == null
        val v = vistas ?: listOf(VistaMarco(c, "arriba", ::caer, ::ponerAlDia), VistaMarco(c, "abajo", ::caer, ::ponerAlDia)).also { vistas = it }
        v[0].poner(m, if (acostado) 0 else (altoBarra() / c.resources.displayMetrics.density).toInt()); v[1].poner(m)
        // Acostado, los mandos del juego quedan justo a los lados: ahí los toques siempre pasan.
        val pasa = m.traspasa || acostado
        val clave = listOf(m.arriba, m.abajo, m.lado, pasa, pantalla.x, pantalla.y)
        if (nuevas || clave != antes) v.forEachIndexed { i, w ->
            val ancho = if (acostado) (pantalla.x * m.lado).toInt() else pantalla.x
            val alto = if (acostado) pantalla.y else (pantalla.y * if (i == 0) m.arriba else m.abajo).toInt()
            val p = LayoutParams(ancho, alto, LayoutParams.TYPE_APPLICATION_OVERLAY, LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_NO_LIMITS or LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.OPAQUE).apply {
                gravity = Gravity.TOP or Gravity.START
                x = if (i == 0) 0 else pantalla.x - ancho
                y = if (i == 0) 0 else pantalla.y - alto
                if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                if (pasa) { flags = flags or LayoutParams.FLAG_NOT_TOUCHABLE; format = PixelFormat.TRANSLUCENT; if (Build.VERSION.SDK_INT >= 31) alpha = .8f }
            }
            if (nuevas) ventanas.addView(w, p) else ventanas.updateViewLayout(w, p)
        }
        antes = clave
        return nuevas
    }

    /** Las dos franjas comparten el mismo proceso: caen juntas y vuelven en el próximo repaso, como mucho tres veces. */
    private fun caer() { if (vistas != null) { caidas++; cerrar() } }

    /** Al terminar de cargar, por lento que sea el teléfono, recibe lo que ya había pasado. */
    private fun ponerAlDia(v: VistaMarco) = ultimos.values.forEach(v::recibir)

    fun recibir(e: JSONObject) { ultimos[e.optString("tipo")] = e; vistas?.forEach { it.recibir(e) } }

    fun cerrar() { vistas?.forEach { if (it.parent != null) ventanas.removeViewImmediate(it); it.destroy() }; vistas = null; antes = null }

    @SuppressLint("InternalInsetResource", "DiscouragedApi")
    private fun altoBarra() = c.resources.getIdentifier("status_bar_height", "dimen", "android").let { if (it > 0) c.resources.getDimensionPixelSize(it) else 0 }
}
