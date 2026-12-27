package app.lectorlive.servicio

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.LruCache
import android.widget.ImageView
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.graphics.scale
import app.lectorlive.LectorApp
import app.lectorlive.R
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Juego
import app.lectorlive.red.ConexionLive
import app.lectorlive.red.EstadoLive
import app.lectorlive.ui.PantallaPrincipal
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.Request

/** Vive mientras se usa otra app: conexión, voz y ventanas flotantes. */
class ServicioLive : Service() {
    private val app get() = application as LectorApp
    private val alcance = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val ranking get() = app.ranking
    private var flotante: Flotante? = null
    private var voz: Voz? = null
    private var tarea: Job? = null

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android exige pasar a primer plano enseguida, aunque luego se detenga.
        ServiceCompat.startForeground(
            this, 1, notificacion("Preparando…"),
            if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0,
        )
        val usuario = intent?.getStringExtra(USUARIO)
        when {
            intent?.action == PARAR || !Settings.canDrawOverlays(this) -> { parar(); return START_NOT_STICKY }
            intent?.action == DEMO -> { preparar(); empezar { demostrar() } }
            usuario != null -> {
                preparar()
                empezar {
                    val conexion = ConexionLive(app.http, app.cuenta::pase)
                    withContext(Dispatchers.Default) {
                        conexion.mantener(usuario,
                            { e -> alcance.launch(Dispatchers.Main) { alEstado(e) } },
                            { e -> alcance.launch(Dispatchers.Main) { alEvento(e) } })
                    }
                }
            }
            else -> parar()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        alcance.cancel()
        flotante?.cerrar()
        voz?.cerrar()
        app.estado.value = EstadoLive.Parado
        super.onDestroy()
    }

    private fun parar() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun preparar() {
        if (flotante != null) return
        flotante = Flotante(this, app.ajustes, ranking, ::cargarImagen).also { it.mostrar() }
        voz = Voz(this, { app.ajustes.opciones.value }) { aviso -> flotante?.avisar(aviso) }
        alcance.launch {
            app.ajustes.opciones.collect { o ->
                flotante?.aspecto()
                if (!o.vozActiva) voz?.callar()
            }
        }
    }

    private fun empezar(bloque: suspend () -> Unit) {
        tarea?.cancel()
        ranking.anotar(Evento.Sala(""))
        flotante?.recibir(Evento.Sala(""))
        tarea = alcance.launch { bloque() }
    }

    private fun alEstado(e: EstadoLive) {
        app.estado.value = e
        val texto = when (e) {
            is EstadoLive.Conectado -> "Leyendo el live de @${e.usuario}"
            is EstadoLive.Conectando -> e.motivo?.let { "$it. Reintentando…" } ?: "Conectando…"
            is EstadoLive.Error -> e.mensaje
            EstadoLive.Parado -> "Parado"
        }
        flotante?.mostrarEstado(if (e is EstadoLive.Conectado) "" else texto)
        getSystemService(NotificationManager::class.java).notify(1, notificacion(texto))
    }

    private fun alEvento(e: Evento) {
        val o = app.ajustes.opciones.value
        val filtro = o.voz.filtro
        ranking.anotar(e)
        flotante?.recibir(if (e is Evento.Comentario && filtro != null) e.copy(texto = filtro.tapar(e.texto)) else e)
        app.juego.recibir(e)
        if (e is Evento.Regalo && o.vibrar) {
            getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createOneShot(180, VibrationEffect.DEFAULT_AMPLITUDE))
        }
        // Con el juego en marcha el chat se llena de números: leerlos taparía lo demás.
        if (e is Evento.Comentario && app.juego.marcador.value.activo && Juego.numero(e.texto) != null) return
        Frases.de(e, o.voz)?.let { voz?.decir(it) }
    }

    /** Chat inventado para ajustar la burbuja y la voz sin estar en vivo. */
    private suspend fun demostrar() {
        alEstado(EstadoLive.Conectado("demostración"))
        val gente = listOf(
            Persona("1", "luna.k", "𝓛𝓾𝓷𝓪 ✨"), Persona("2", "leo_88213", "ʟᴇᴏ_88213"),
            Persona("3", "sofi", "Sofía"), Persona("4", "kate", "🅺🅰🆃🅴"),
        )
        val (luna, leo, sofi, kate) = gente
        val guion = listOf(
            Evento.Espectadores(42), Evento.Comentario(luna, "¡Hola! ¿Qué juegas hoy?"), Evento.Entrada(leo),
            Evento.Comentario(leo, "jajajajaja qué buena jugada 😂😂"), Evento.Likes(sofi, 45), Evento.Seguidor(sofi),
            Evento.Monedas(kate, 5), Evento.Regalo(kate, "Rose", 5, 5, null),
            Evento.Comentario(sofi, "Saludos desde Lima 🇵🇪"), Evento.Likes(luna, 120),
            Evento.Monedas(luna, 30), Evento.Regalo(luna, "Doughnut", 1, 30, null),
            Evento.Comentario(kate, "gg"),
        )
        for (e in guion) { alEvento(e); delay(2_500) }
    }

    private val fotos = LruCache<String, Bitmap>(80)

    private fun cargarImagen(url: String, destino: ImageView) {
        destino.tag = url
        fotos.get(url)?.let { return destino.setImageBitmap(it) }
        alcance.launch {
            val foto = withContext(Dispatchers.IO) {
                runCatching {
                    app.http.newCall(Request.Builder().url(url).build()).execute().use { r ->
                        r.body?.takeIf { r.isSuccessful && it.contentLength() < 1_000_000 }?.bytes()
                            ?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }?.scale(128, 128)
                    }
                }.getOrNull()
            } ?: return@launch
            fotos.put(url, foto)
            if (destino.tag == url) destino.setImageBitmap(foto)
        }
    }

    private fun notificacion(texto: String): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CANAL, "Live en marcha", NotificationManager.IMPORTANCE_LOW)
        )
        val abrir = PendingIntent.getActivity(this, 0, Intent(this, PantallaPrincipal::class.java), PendingIntent.FLAG_IMMUTABLE)
        val parar = PendingIntent.getService(this, 1, Intent(this, ServicioLive::class.java).setAction(PARAR), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CANAL)
            .setSmallIcon(R.drawable.burbuja).setContentTitle("Lector Live").setContentText(texto)
            .setContentIntent(abrir).setOngoing(true).setSilent(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .addAction(0, "Desconectar", parar).build()
    }

    companion object {
        private const val CANAL = "live"
        private const val USUARIO = "usuario"
        private const val PARAR = "parar"
        private const val DEMO = "demo"

        fun conectar(c: Context, usuario: String) = iniciar(c) { putExtra(USUARIO, usuario) }
        fun demostracion(c: Context) = iniciar(c) { action = DEMO }
        fun parar(c: Context) { c.stopService(Intent(c, ServicioLive::class.java)) }

        private fun iniciar(c: Context, f: Intent.() -> Unit) =
            ContextCompat.startForegroundService(c, Intent(c, ServicioLive::class.java).apply(f))
    }
}
