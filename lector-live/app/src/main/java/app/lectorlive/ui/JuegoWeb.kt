package app.lectorlive.ui

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.webkit.WebViewAssetLoader
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Texto
import kotlinx.coroutines.flow.Flow
import org.json.JSONObject

enum class JuegoLive(val clave: String, val nombre: String, val detalle: String) {
    ARENA("arena", "Arena", "Cada regalo es un muñeco con su nombre que sube a pelear."),
    GUERRA("guerra", "Guerra", "Tu chat manda tropas: la Luz contra la Sombra."),
}

/** El mismo mensaje que reciben los juegos en la página web. Null si al juego no le sirve. */
fun paraJuego(e: Evento, pais: (String) -> String?): JSONObject? {
    fun de(p: Persona, tipo: String) = JSONObject().put("tipo", tipo).put("id", p.id).put("nombre", Texto.nombreLimpio(p.apodo, p.usuario)).put("apodo", p.apodo).put("foto", p.foto).put("pais", pais(p.id))
    return when (e) {
        is Evento.Monedas -> de(e.de, "regalo").put("monedas", e.monedas).put("cantidad", e.cantidad).put("regalo", Frases.titulo(e.regalo))
        is Evento.Likes -> de(e.de, "likes").put("cantidad", e.cantidad)
        is Evento.Seguidor -> de(e.de, "seguidor")
        is Evento.Comentario -> if (e.reciente) de(e.de, "comentario").put("texto", e.texto) else null
        else -> null
    }
}

/** Arena y Guerra: los mismos juegos de la web, que viajan dentro de la app y no necesitan internet. */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun JuegoWeb(juego: JuegoLive, sucesos: Flow<JSONObject>, cerrar: () -> Unit) {
    var web by remember { mutableStateOf<WebView?>(null) }
    var lista by remember { mutableStateOf(false) }
    val vista = LocalView.current
    BackHandler {
        val w = web ?: return@BackHandler cerrar()
        w.evaluateJavascript("Juegos.atras()") { if (it != "true") cerrar() }
    }
    DisposableEffect(Unit) {
        vista.keepScreenOn = true
        val barras = (vista.context as? Activity)?.window?.let { WindowCompat.getInsetsController(it, vista) }
        barras?.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        barras?.hide(WindowInsetsCompat.Type.systemBars())
        onDispose { vista.keepScreenOn = false; barras?.show(WindowInsetsCompat.Type.systemBars()) }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { web?.onPause() }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { web?.onResume() }
    LaunchedEffect(lista) { if (lista) sucesos.collect { web?.evaluateJavascript("Juegos.evento($it)", null) } }
    AndroidView(
        { c ->
            val archivos = WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(c)).build()
            WebView(c).apply {
                setBackgroundColor(Color.rgb(14, 7, 9))
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.textZoom = 100
                overScrollMode = WebView.OVER_SCROLL_NEVER
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = archivos.shouldInterceptRequest(r.url)
                    // Solo existe el juego: nada puede llevarse esta ventana a otra página.
                    override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true
                    override fun onPageFinished(v: WebView, url: String) { lista = true }
                    override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { lista = false; web = null; post(cerrar); return true }
                }
                addJavascriptInterface(object { @JavascriptInterface fun salir() { post(cerrar) } }, "Puente")
                loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/juegos/index.html#${juego.clave}")
                web = this
            }
        },
        Modifier.fillMaxSize().background(Tinta.Espacio), onRelease = { web = null; it.destroy() },
    )
}
