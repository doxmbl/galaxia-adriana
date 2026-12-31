package app.lectorlive.red

import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.LectorEuler
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

sealed interface EstadoLive {
    data object Parado : EstadoLive
    data class Conectando(val motivo: String? = null) : EstadoLive
    data class Conectado(val usuario: String) : EstadoLive
    data class Error(val mensaje: String) : EstadoLive
}

/** Mantiene abierta la conexión con el live y reintenta sola cuando se corta. */
class ConexionLive(
    private val http: OkHttpClient,
    private val pedirPase: suspend (String) -> String,
    private val servidor: String = "https://ws.eulerstream.com/",
    private val espera: suspend (Long) -> Unit = { delay(it) },
    private val reloj: () -> Long = System::currentTimeMillis,
    /** Qué red usa el teléfono: cambia al pasar de Wi-Fi a datos. Cero es sin internet. */
    private val red: StateFlow<Long> = MutableStateFlow(1),
) {
    private sealed interface Aviso {
        data class Trama(val texto: String) : Aviso
        data class Fin(val codigo: Int) : Aviso
    }

    /** Termina solo si el problema no tiene arreglo reintentando; se detiene cancelando la corrutina. */
    suspend fun mantener(usuario: String, alEstado: (EstadoLive) -> Unit, alEvento: (Evento) -> Unit) {
        val lector = LectorEuler(reloj)
        var pase = ""
        var paseHasta = 0L
        var fallos = 0
        alEstado(EstadoLive.Conectando())
        while (true) {
            // Sin internet no se gastan intentos: se queda esperando y vuelve sola.
            if (red.value == 0L) { alEstado(EstadoLive.Conectando("Sin internet")); red.first { it != 0L } }
            val con = red.value
            var codigo = SIN_RED
            var aviso: String? = null
            try {
                // El pase vale 10 minutos: se reutiliza para no gastar peticiones del plan gratis.
                if (reloj() >= paseHasta) {
                    pase = pedirPase(usuario)
                    paseHasta = reloj() + 8 * 60_000
                }
                codigo = escuchar(usuario, pase, lector, alEvento, con) {
                    fallos = 0
                    alEstado(EstadoLive.Conectado(usuario))
                }
            } catch (e: ErrorCuenta) {
                if (e.definitivo) return alEstado(EstadoLive.Error(e.message!!))
                aviso = e.message!!.trimEnd('.')
            }
            // Cambió de red: se abre otra enseguida, sin contarlo como fallo.
            if (red.value != con) continue
            fallos++
            if (codigo == PASE_MALO || codigo == SIN_PERMISO) paseHasta = 0
            val (motivo, maximo) = when (codigo) {
                NO_EN_VIVO -> "@$usuario no está en vivo todavía" to 20
                FIN_DEL_LIVE -> "El live terminó" to 5
                DEMASIADAS -> "Hay otra conexión abierta con este live" to 10
                PASE_MALO, SIN_PERMISO -> "El pase no fue aceptado" to 3
                else -> (aviso ?: "Se cortó la conexión") to 240
            }
            if (fallos >= maximo) return alEstado(EstadoLive.Error("$motivo. Toca «Conectar» para volver a intentarlo."))
            alEstado(EstadoLive.Conectando(motivo))
            val pausa = if (codigo == NO_EN_VIVO || codigo == FIN_DEL_LIVE) 30_000L else if (fallos == 1) 300L else minOf(30_000L, 1_000L shl minOf(fallos - 2, 5))
            coroutineScope { val sueno = launch { espera(pausa) }; val cambio = launch { red.first { it != con }; sueno.cancel() }; sueno.join(); cambio.cancel() }
        }
    }

    private suspend fun escuchar(
        usuario: String, pase: String, lector: LectorEuler, alEvento: (Evento) -> Unit, con: Long, alAbrir: () -> Unit,
    ): Int {
        val avisos = Channel<Aviso>(Channel.UNLIMITED)
        val url = servidor.toHttpUrl().newBuilder()
            .addQueryParameter("uniqueId", usuario).addQueryParameter("jwtKey", pase).build()
        val ws = http.newWebSocket(Request.Builder().url(url).build(), object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, text: String) { avisos.trySend(Aviso.Trama(text)) }
            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                avisos.trySend(Aviso.Fin(code))
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                avisos.trySend(Aviso.Fin(SIN_RED))
            }
        })
        var abierto = false
        val desde = reloj()
        try {
            while (true) {
                when (val a = withTimeoutOrNull(1_000) { avisos.receive() }) {
                    is Aviso.Trama -> {
                        // El servidor acepta la conexión antes de entrar al live: solo cuenta al llegar datos de él.
                        if (!abierto && "\"Webcast" in a.texto) { abierto = true; alAbrir() }
                        lector.leer(a.texto).forEach(alEvento)
                    }
                    is Aviso.Fin -> return a.codigo
                    null -> Unit
                }
                // Aceptó pero no cuenta nada del live, o ya no es la misma red: mejor otra.
                if (red.value != con || (!abierto && reloj() - desde > 60_000)) return SIN_RED
                lector.cerrarCombos().forEach(alEvento)
            }
        } finally {
            ws.close(1000, null)
        }
    }

    private companion object {
        const val SIN_RED = -1
        const val FIN_DEL_LIVE = 4005
        const val PASE_MALO = 4401
        const val SIN_PERMISO = 4403
        const val NO_EN_VIVO = 4404
        const val DEMASIADAS = 4429
    }
}
