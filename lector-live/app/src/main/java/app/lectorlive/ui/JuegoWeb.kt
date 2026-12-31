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
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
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
    PESCA("pesca", "Pesca loca", "Baja el anzuelo y sube peces. Tu chat pesca contigo o manda tiburones."),
    NAVE("nave", "Nave estelar", "Vuela y derriba invasores. Tu chat manda aliadas o jefes."),
    PORTERO("portero", "Portero loco", "Ataja los penales. Cada tiro lleva el nombre de quien lo mandó."),
    MINA("mina", "Topo minero", "Cava hasta el fondo. Tu chat presta el taladro o tira rocas."),
    SUPER("super", "Súper brillante", "Trapea un súper en 3D. Tu chat limpia o ensucia."),
    PARED("pared", "Pared limpia", "Lava un mural. Tu chat limpia o ensucia."),
    GATO("gato", "Sube, gato", "Sube mil pisos en 3D. Tu chat lo sube o lo baja."),
    BICHOS("bichos", "Noche de bichos", "Sube de nivel y elige poderes. Tu chat espanta bichos o manda más."),
    COCINA("cocina", "Taquería loca", "Atrapa la comida y échala a la olla. Tu chat ayuda o pide más."),
    BRINCOS("brincos", "Gato saltarín", "Brinca de tabla en tabla. Tu chat lo lanza o lo tumba."),
    ZOMBIS("zombis", "Defiende la casa", "Siembra plantas y frena a los zombis en cinco carriles."),
    ESCAPE("escape", "Escape del dragón", "Corre, salta y escapa. Tu chat ayuda o estorba."),
    ARENA("arena", "Arena", "Cada regalo es un muñeco que sube a pelear."),
    GUERRA("guerra", "Guerra", "Tu chat manda tropas: la Luz contra la Sombra."),
    POLLO("pollo", "El pollo", "Junta los huevos que te lanza tu chat."),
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
fun JuegoWeb(
    juego: JuegoLive, sucesos: Flow<JSONObject>, hablando: Flow<Boolean>, senal: Flow<String>, chat: Flow<Renglon>, grande: Boolean, agrandar: (Boolean) -> Unit, abreMenu: (Boolean) -> Unit, cerrar: () -> Unit,
) {
    PantallaCompleta(grande)
    val ahora by rememberUpdatedState(grande)
    var web by remember { mutableStateOf<WebView?>(null) }
    var lista by remember { mutableStateOf(false) }
    val vista = LocalView.current
    BackHandler {
        val w = web ?: return@BackHandler cerrar()
        w.evaluateJavascript("Juegos.atras()") { if (it != "true") cerrar() }
    }
    DisposableEffect(Unit) {
        vista.keepScreenOn = true
        onDispose { vista.keepScreenOn = false; abreMenu(false) }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { web?.onPause() }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { web?.onResume() }
    LaunchedEffect(lista) { if (lista) sucesos.collect { web?.evaluateJavascript("Juegos.evento($it)", null) } }
    LaunchedEffect(lista) { if (lista) hablando.collect { web?.evaluateJavascript("Juegos.hablan($it)", null) } }
    LaunchedEffect(lista) { if (lista) senal.collect { web?.evaluateJavascript("Juegos.senal(${JSONObject.quote(it)})", null) } }
    val lienzo = @Composable { m: Modifier -> AndroidView(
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
                addJavascriptInterface(object {
                    @JavascriptInterface fun salir() { post(cerrar) }
                    @JavascriptInterface fun grande() = ahora
                    @JavascriptInterface fun tamano(si: Boolean) { post { agrandar(si) } }
                    @JavascriptInterface fun menu(si: Boolean) { post { abreMenu(si) } }
                }, "Puente")
                loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/juegos/index.html#${juego.clave}")
                web = this
            }
        },
        m.background(Tinta.Espacio), onRelease = { web = null; it.destroy() },
    ) }
    // El juego nunca cambia de sitio en el árbol: al cambiar de tamaño sigue la misma pelea.
    BoxWithConstraints(Modifier.fillMaxSize().background(Tinta.Espacio).then(if (grande) Modifier else Modifier.safeDrawingPadding())) {
        val acostado = maxWidth > maxHeight
        lienzo(if (grande) Modifier.fillMaxSize() else if (acostado) Modifier.fillMaxHeight().fillMaxWidth(.66f) else Modifier.fillMaxWidth().fillMaxHeight(.64f))
        if (!grande) ChatDelJuego(chat, if (acostado) Modifier.align(Alignment.CenterEnd).fillMaxHeight().fillMaxWidth(.34f) else Modifier.align(Alignment.BottomCenter).fillMaxWidth().fillMaxHeight(.36f))
    }
}

/** Esconde la hora y los botones del teléfono mientras el juego está en grande; se asoman deslizando el borde. */
@Composable
internal fun PantallaCompleta(si: Boolean) {
    val vista = LocalView.current
    DisposableEffect(si) {
        val barras = (vista.context as? Activity)?.window?.let { WindowCompat.getInsetsController(it, vista) }
        if (si) {
            barras?.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            barras?.hide(WindowInsetsCompat.Type.systemBars())
        }
        onDispose { if (si) barras?.show(WindowInsetsCompat.Type.systemBars()) }
    }
}

/** Una línea del chat junto al juego. */
data class Renglon(val quien: String, val dice: String, val regalo: Boolean)

fun paraChat(e: Evento): Renglon? {
    fun de(p: Persona) = Texto.nombreLimpio(p.apodo, p.usuario)
    return when (e) {
        is Evento.Comentario -> Renglon(de(e.de), e.traduccion ?: e.texto, false)
        is Evento.Regalo -> Renglon(de(e.de), "te regaló ${Frases.regalo(e.nombre, e.cantidad)}", true)
        is Evento.Seguidor -> Renglon(de(e.de), "empezó a seguirte", true)
        else -> null
    }
}

@Composable
internal fun ChatDelJuego(chat: Flow<Renglon>, modifier: Modifier) {
    val lineas = remember { mutableStateListOf<Renglon>() }
    LaunchedEffect(chat) { chat.collect { lineas.add(0, it); if (lineas.size > 60) lineas.removeAt(lineas.lastIndex) } }
    LazyColumn(modifier.background(Tinta.Hoja), reverseLayout = true, contentPadding = PaddingValues(14.dp, 10.dp), verticalArrangement = Arrangement.spacedBy(6.dp, Alignment.Bottom)) {
        if (lineas.isEmpty()) item { Explica("Aquí sale el chat de tu live mientras juegas.") }
        items(lineas) { r ->
            Text(buildAnnotatedString {
                withStyle(SpanStyle(if (r.regalo) Tinta.Sol else Tinta.Niebla, fontWeight = FontWeight.Bold)) { append(r.quien) }
                append(" ${r.dice}")
            }, style = MaterialTheme.typography.bodyLarge)
        }
    }
}
