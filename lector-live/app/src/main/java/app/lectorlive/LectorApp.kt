package app.lectorlive

import android.app.Application
import android.graphics.BitmapFactory
import android.net.ConnectivityManager
import android.net.Network
import android.os.SystemClock
import app.lectorlive.nucleo.Frasario
import app.lectorlive.red.Servicio
import app.lectorlive.servicio.Actualizador
import app.lectorlive.servicio.Archivos
import app.lectorlive.servicio.Musica
import app.lectorlive.servicio.Sonidos
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Libreta
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Resumen
import app.lectorlive.nucleo.Texto
import app.lectorlive.nucleo.Paises
import app.lectorlive.nucleo.Ranking
import app.lectorlive.red.Cuenta
import app.lectorlive.red.Perfil
import app.lectorlive.red.EstadoLive
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import okhttp3.OkHttpClient
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** Cada cuánto se pregunta si el administrador cambió algo. Más seguido gasta el cupo mensual del servidor. */
const val REVISAR = 180_000L

class LectorApp : Application() {
    val http by lazy {
        OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).pingInterval(10, TimeUnit.SECONDS).build()
    }
    val ajustes by lazy { Ajustes(this).also { it.usarCuenta(cuenta.correo) } }
    val cuenta by lazy { Cuenta(this, http, BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_CLAVE) }

    /** Las frases grabadas que trae la app. */
    val frases by lazy { Frasario(assets.open("alertas/frases.tsv").bufferedReader().readLines()) }
    val archivos by lazy { Archivos(this) }
    val actualizador by lazy { Actualizador(this, http) }

    /** Null mientras no se sabe. */
    val servicio = MutableStateFlow<Servicio?>(null)

    private var revisado = 0L
    /** El lector y la pantalla no preguntan los dos lo mismo: el que llega segundo aprovecha la respuesta. */
    fun recien() = revisado > 0 && SystemClock.elapsedRealtime() - revisado < REVISAR - 5_000

    /** Trae lo que haya cambiado el administrador. Lo que reparte se aplica una vez; después cada quien puede cambiarlo. */
    suspend fun alDia(): Perfil {
        val p = cuenta.actualizar(); revisado = SystemClock.elapsedRealtime()
        if (!p.esAdmin && p.version > ajustes.versionRepartida) { p.config?.let(ajustes::importar); ajustes.versionRepartida = p.version }
        return p
    }

    val paises by lazy { Paises(assets.open("juegos/paises.js").bufferedReader().readText()) }
    val ranking by lazy { Ranking(paises = paises) }

    val libreta by lazy { Libreta({ ajustes.lives }) }
    /** Los últimos lives, para la pantalla principal; null hasta que se leen. */
    val lives = MutableStateFlow<List<Resumen>?>(null)
    /** Cómo va el live en marcha. */
    val vivo = MutableStateFlow(Resumen())

    /** Se guarda cada medio minuto y al terminar: si el teléfono mata la app, no se pierde la noche. */
    fun guardarLive() {
        val r = libreta.ahora
        if (!r.vale) return
        val antes = ajustes.lives
        val mejores = ranking.top(Orden.MONEDAS, 3).map { Texto.nombreLimpio(it.persona.apodo, it.persona.usuario) to it.monedas }
        lives.value = Libreta.juntar(antes, r.copy(mejores = antes.find { it.inicio == r.inicio }?.mejores.orEmpty()).con(mejores)).also { ajustes.lives = it }
    }

    /** Lo que pasa en el live, para los juegos que se abren dentro de la app. */
    val sucesos = MutableSharedFlow<Evento>(extraBufferCapacity = 256, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    val bot = app.lectorlive.nucleo.Bot()
    /** Lo que el bot tiene que decir en el live: un sorteo que empieza, quién ganó. */
    val dichos = MutableSharedFlow<String>(extraBufferCapacity = 8, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    /** La voz está leyendo: el locutor de los juegos espera callado. */
    val hablando = MutableStateFlow(false)
    /** Hay un juego de la app en pantalla: las alertas grandes y el chat no deben taparlo. */
    val enEscena = MutableStateFlow(false)

    /** El menú del juego está abierto: lo que flota encima se aparta para no tapar sus botones. */
    val enMenu = MutableStateFlow(false)

    val sonidos by lazy { Sonidos(this) }
    val musica by lazy { Musica(this) { ajustes.opciones.value } }
    val juego by lazy {
        Juego(Executors.newSingleThreadExecutor(), SystemClock::elapsedRealtime) { codigo ->
            val b = assets.open("paises/$codigo.png").use { BitmapFactory.decodeStream(it) }
            IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) }
        }.also { it.preparar(ajustes.opciones.value.juego); it.alElegirPais = ranking::esDe }
    }

    /** Lo publica el servicio y lo muestra la pantalla principal. */
    val estado = MutableStateFlow<EstadoLive>(EstadoLive.Parado)

    /** La red que usa el teléfono ahora mismo; cero es sin internet. */
    val red by lazy {
        val hay = MutableStateFlow(1L)
        runCatching {
            val c = getSystemService(ConnectivityManager::class.java)
            hay.value = c.activeNetwork?.networkHandle ?: 0L
            c.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { hay.value = network.networkHandle }
                override fun onLost(network: Network) { hay.value = 0L }
            })
        }
        hay
    }
}
