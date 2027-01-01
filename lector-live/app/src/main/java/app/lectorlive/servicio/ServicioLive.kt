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
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.graphics.scale
import app.lectorlive.LectorApp
import app.lectorlive.REVISAR
import app.lectorlive.medidaPropia
import app.lectorlive.Opciones
import app.lectorlive.R
import app.lectorlive.nucleo.Alerta
import app.lectorlive.nucleo.Alertas
import app.lectorlive.nucleo.Bot
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frase
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.Texto
import app.lectorlive.nucleo.Toque
import app.lectorlive.red.Permiso
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Escena
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Repetidos
import app.lectorlive.nucleo.Silencio
import app.lectorlive.nucleo.Sonido
import app.lectorlive.nucleo.miles
import app.lectorlive.nucleo.Vigia
import app.lectorlive.red.ConexionLive
import app.lectorlive.red.ErrorCuenta
import app.lectorlive.red.EstadoLive
import app.lectorlive.ui.PantallaPrincipal
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.Request

/** Vive mientras se usa otra app: conexión, voz y ventanas flotantes. */
class ServicioLive : Service() {
    private val app get() = application as LectorApp
    private val alcance = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val ranking get() = app.ranking
    private var flotante: Flotante? = null
    private var voz: Voz? = null
    private var tarea: Job? = null
    private var saliendo: Job? = null
    private val alertas by lazy { Alertas(app.frases) }
    private val alerta by lazy { AlertaFlotante(medida) }
    private val vigia by lazy { Vigia(packageName) }
    private val cortina by lazy { Cortina(medida) }
    /** Con la medida de la app, no con la letra ni el zoom del teléfono. */
    private val medida by lazy { createConfigurationContext(medidaPropia()) }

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
            intent?.action == TRAER -> flotante?.traer() ?: parar()
            intent?.action == CORTINA -> if (flotante == null) parar() else alternarCortina()
            intent?.action == DEMO -> { preparar(); empezar("") { demostrar() } }
            usuario != null -> {
                preparar()
                empezar(usuario) {
                    launch { obedecer() }
                    val conexion = ConexionLive(app.http, app.cuenta::pase, red = app.red)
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
        app.guardarLive()
        alcance.cancel()
        cortina.poner(false)
        alerta.cerrar()
        flotante?.cerrar()
        voz?.cerrar()
        traductor?.cerrar()
        app.estado.value = EstadoLive.Parado
        app.hablando.value = false
        super.onDestroy()
    }

    private fun parar() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    /** Lo mismo que «Desconectar» en la app, pero desde la burbuja. */
    private fun apagar() {
        Toast.makeText(this, "DoxeoMbl está apagado", Toast.LENGTH_SHORT).show()
        parar()
    }

    private fun preparar() {
        if (flotante != null) return
        flotante = Flotante(medida, app.ajustes, app.musica, ranking, ::alternarCortina, ::cargarImagen, ::abrirApp, { voz?.decir(Frase("Salió $it", true)) }, { puede(Permiso.RULETA) }, { puede(Permiso.TRADUCCION) }, ::apagar, ::silenciar).also { it.mostrar() }
        voz = Voz(this, { app.ajustes.opciones.value }, { app.musica.hablar(it); app.hablando.value = it }) { aviso -> flotante?.avisar(aviso) }
        alcance.launch { llevarCuenta() }
        alcance.launch { app.dichos.collect(::anunciar) }
        alcance.launch {
            app.ajustes.opciones.collect { o ->
                flotante?.aspecto()
                app.musica.volumen()
            }
        }
        alcance.launch { app.ajustes.opciones.map { it.vozActiva }.distinctUntilChanged().collect { if (!it) voz?.callar() } }
        alcance.launch { app.musica.lista.collect { flotante?.musica(it) } }
        alcance.launch { app.enEscena.collect { flotante?.ceder(it) } }
        alcance.launch { app.enMenu.collect { flotante?.apartar(it) } }
        alcance.launch { for (e in porTraducir) traducir(e) }
        alcance.launch { vigilar() }
    }

    private val porTraducir = Channel<Evento.Comentario>(Channel.UNLIMITED)
    private var esperando = 0
    private var traductor: Traductor? = null

    private suspend fun traducir(e: Evento.Comentario) {
        esperando--
        val t = traductor ?: Traductor { flotante?.avisar(it) }.also { traductor = it }
        // Si el chat va muy rápido, mejor sin traducir que tarde.
        val hecho = if (esperando > 12) null else withTimeoutOrNull(2_500) { t.alEspanol(e.texto, app.ajustes.opciones.value.idiomas) }
        alDia(if (hecho == null) e else e.copy(traduccion = hecho))
    }

    private fun abrirApp(pagina: String?) {
        startActivity(Intent(this, PantallaPrincipal::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(PantallaPrincipal.PAGINA, pagina))
    }

    private fun alternarCortina() { vigia.alternar(); pintarCortina() }

    private fun pintarCortina() {
        if (cortina.puesta == vigia.puesta) return
        cortina.poner(vigia.puesta)
        alerta.tapar(vigia.puesta)
        flotante?.cortina(vigia.puesta)
    }

    /** Mira seguido qué app hay delante: cuanto antes caiga la cortina, menos se ve. */
    private suspend fun vigilar() {
        val delante = AppDelante(this)
        while (true) {
            val o = app.ajustes.opciones.value
            val sola = o.cortinaSola && puede(Permiso.CORTINA) && o.visibles.isNotEmpty() && AppDelante.permitido(this)
            vigia.visibles = if (sola) o.visibles else null
            if (sola) withContext(Dispatchers.Default) { delante.cambio() }?.let(vigia::cambio)
            pintarCortina()
            delay(if (sola) 200 else 1_500)
        }
    }

    private fun puede(p: Permiso) = app.cuenta.perfil.value?.puede(p) != false

    /** Regalo caro: se anuncia y saca del juego. Si llegan varios seguidos, cuenta uno. */
    private fun sacar(e: Evento.Regalo) {
        if (saliendo?.isActive == true) return
        val o = app.ajustes.opciones.value
        val juego = Cierre.nombre(this, o.appCierre)?.let { "de $it" } ?: "del juego"
        val quien = Texto.nombreHablado(e.de, o.voz.modoNombre, o.voz.letras)?.takeIf { o.voz.filtro?.sucia(it) != true } ?: "Alguien"
        flotante?.avisar("Karma: $quien te saca $juego…")
        saliendo = alcance.launch {
            val dicho = CompletableDeferred<Unit>()
            voz?.decir(Frase("¡Karma! $quien te saca $juego en tres, dos, uno.", true, Toque(null, null, o.alertas.volumen, 0, alTerminar = { dicho.complete(Unit) })))
            withTimeoutOrNull(20_000) { dicho.await() } // después de su alerta, pero nunca más tarde
            Cierre.sacar(this@ServicioLive, o.appCierre)
        }
    }

    /** Mientras se lee un live: permisos, bloqueo y mantenimiento llegan aunque la app esté cerrada detrás del juego. */
    private suspend fun obedecer() {
        while (true) {
            delay(REVISAR)
            val motivo = try {
                app.servicio.value = app.cuenta.servicio()
                app.alDia().corte(app.servicio.value?.mantenimiento == true)
            } catch (e: ErrorCuenta) { if (app.cuenta.conSesion) null else e.message }
            if (motivo != null) { voz?.callar(); alEstado(EstadoLive.Error(motivo)); tarea?.cancel(); return }
        }
    }

    /** Al mismo live se vuelve con todo lo que ya se llevaba. */
    private fun empezar(usuario: String, bloque: suspend CoroutineScope.() -> Unit) {
        tarea?.cancel()
        app.guardarLive()
        if (usuario.isEmpty() || usuario != app.libreta.ahora.usuario) { ranking.anotar(Evento.Sala("")); app.libreta.empezar(usuario) }
        flotante?.recibir(Evento.Sala(""))
        app.bot.empezar()
        tarea = alcance.launch { bloque() }
    }

    private fun alEstado(e: EstadoLive) {
        app.estado.value = e
        if (e is EstadoLive.Error) app.guardarLive()
        val texto = when (e) {
            is EstadoLive.Conectado -> "Leyendo el live de @${e.usuario}"
            is EstadoLive.Conectando -> e.motivo?.let { if (it == "Sin internet") "Sin internet. Vuelvo solo cuando regrese." else "$it. Reintentando…" } ?: "Conectando…"
            is EstadoLive.Error -> e.mensaje
            EstadoLive.Parado -> "Parado"
        }
        flotante?.mostrarEstado(if (e is EstadoLive.Conectado) "" else texto)
        getSystemService(NotificationManager::class.java).notify(1, notificacion(texto))
    }

    private fun alEvento(e: Evento) {
        // Los comentarios pasan antes por el traductor; lo demás no espera.
        if (e is Evento.Comentario && e.reciente && app.ajustes.opciones.value.traducir && !Silencio.toca(app.ajustes.opciones.value.silenciados, e) && puede(Permiso.TRADUCCION)) { esperando++; porTraducir.trySend(e) } else alDia(e)
    }

    private fun alDia(e: Evento) {
        val o = app.ajustes.opciones.value
        val filtro = o.voz.filtro
        if (e is Evento.Sala) app.guardarLive()
        ranking.anotar(e)
        app.libreta.anotar(e)
        if (app.libreta.celebrar(o.meta)) celebrar(o)
        if (Silencio.toca(o.silenciados, e)) return
        val limpio = if (e is Evento.Comentario && filtro != null) e.copy(texto = filtro.tapar(e.texto, e.traduccion), traduccion = e.traduccion?.let(filtro::tapar)) else e
        flotante?.recibir(limpio)
        app.juego.recibir(e)
        app.sucesos.tryEmit(limpio)
        if (e is Evento.Regalo && o.vibrar) {
            getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createOneShot(180, VibrationEffect.DEFAULT_AMPLITUDE))
        }
        val a = if (puede(Permiso.ALERTAS)) alertas.de(e, o.alertas.copy(unaVoz = o.alertas.unaVoz && o.vozActiva), o.voz) else null
        if (a != null) voz?.decir(Frase(a.hablado, e is Evento.Regalo, toque(a)))
        if (Cierre.toca(e, o.cierra && puede(Permiso.ALERTAS), o.cierreDesde)) sacar(e as Evento.Regalo)
        if (a != null) return
        val bot = if (e is Evento.Comentario) app.bot.oir(e, o.bot, Frases.nombre(e.de, o.voz), filtro) else Bot.Oido()
        if (bot.dice.isNotEmpty()) flotante?.avisar(bot.dice)
        if (bot.callar) return
        // Con el juego en marcha el chat se llena de números: leerlos taparía lo demás.
        if (e is Evento.Comentario && app.juego.marcador.value.activo && Juego.numero(e.texto) != null) return
        // Al reconectar la cuenta de quien lee empieza de cero; la del ranking sigue.
        val dicho = if (e is Evento.Comentario) e.copy(donado = maxOf(e.donado, ranking.monedasDe(e.de.id))) else e
        val frase = Frases.de(dicho, o.voz)?.takeUnless { e is Evento.Comentario && o.voz.saltarRepetidos && repetidos.toca(e) }
        // La respuesta va pegada a la pregunta, para que se entienda.
        if (bot.dice.isEmpty()) frase?.let { voz?.decir(it) }
        else voz?.decir(Frase(frase?.texto?.let { "$it${if (it.last() in ".!?") "" else "."} ${bot.dice}" } ?: bot.dice, false))
    }

    /** Lo que dice el bot: escrito en la ventana y en voz alta, delante de los comentarios. */
    private fun anunciar(t: String) { flotante?.avisar(t); voz?.decir(Frase(t, true)) }

    private val repetidos = Repetidos()

    private fun celebrar(o: Opciones) {
        val m = o.meta ?: return
        val dice = "¡Meta cumplida! Llegamos a ${miles(m.cuanto)} ${m.que.nombre}. ¡Gracias a todos!"
        flotante?.avisar(dice)
        val a = if (o.alertas.activas && o.alertas.cambio(Alertas.META).activa && puede(Permiso.ALERTAS)) alertas.meta("${miles(m.cuanto)} ${m.que.nombre}", dice, o.alertas, o.voz) else null
        voz?.decir(Frase(a?.hablado ?: dice, true, a?.let(::toque)))
    }

    /** La meta y los números de la pantalla se ponen al día una vez por segundo, no con cada like. */
    private suspend fun llevarCuenta() {
        var vueltas = 0
        while (true) {
            app.vivo.value = app.libreta.ahora
            flotante?.meta(app.ajustes.opciones.value.meta, app.libreta.ahora)
            flotante?.letrero(app.bot.letrero())
            if (app.estado.value is EstadoLive.Conectado) app.bot.recordar(app.ajustes.opciones.value.bot)?.let(::anunciar)
            if (++vueltas % 30 == 0) app.guardarLive()
            delay(1_000)
        }
    }

    /** Desde la ventana flotante: tocar a alguien del chat. */
    private fun silenciar(p: Persona) {
        app.ajustes.cambiar { it.copy(silenciados = Silencio.con(it.silenciados, p.usuario)) }
        flotante?.avisar("@${p.usuario} está en silencio. Para quitarlo, abre la app en Ajustes, Chat.")
    }

    private fun toque(a: Alerta): Toque {
        val o = app.ajustes.opciones.value.alertas
        return Toque(a.sonido, a.voz, o.volumen, o.maximo * 1000, { if (!app.enEscena.value) alerta.mostrar(a, app.ajustes.opciones.value.alertas) }, { alerta.irse() })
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
            Evento.Monedas(kate, 5, 5, "Rose"), Evento.Regalo(kate, "Rose", 5, 5, null),
            Evento.Comentario(sofi, "Saludos desde Lima 🇵🇪"), Evento.Comentario(kate, "I love your stream, greetings from Texas"), Evento.Likes(luna, 120),
            Evento.Monedas(luna, 30, 1, "Doughnut"), Evento.Regalo(luna, "Doughnut", 1, 30, null),
            Evento.Comentario(kate, "gg"),
            Evento.Monedas(leo, 1_000, 1, "Galaxy"), Evento.Regalo(leo, "Galaxy", 1, 1_000, null),
            Evento.Comentario(luna, "¡Nooo, una galaxia!"), Evento.Monedas(sofi, 29_999, 1, "Lion"), Evento.Regalo(sofi, "Lion", 1, 29_999, null),
            Evento.Comentario(kate, "ESE LEÓN 🦁"),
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
        val cortina = PendingIntent.getService(this, 2, Intent(this, ServicioLive::class.java).setAction(CORTINA), PendingIntent.FLAG_IMMUTABLE)
        val traer = PendingIntent.getService(this, 3, Intent(this, ServicioLive::class.java).setAction(TRAER), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CANAL)
            .setSmallIcon(R.drawable.aviso).setContentTitle("DoxeoMbl").setContentText(texto)
            .setContentIntent(abrir).setOngoing(true).setSilent(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .addAction(0, "Traer la burbuja", traer).addAction(0, "Cortina", cortina).addAction(0, "Apagar", parar).build()
    }

    companion object {
        private const val CANAL = "live"
        private const val USUARIO = "usuario"
        private const val PARAR = "parar"
        private const val DEMO = "demo"
        private const val CORTINA = "cortina"
        private const val TRAER = "traer"

        fun conectar(c: Context, usuario: String) = iniciar(c) { putExtra(USUARIO, usuario) }
        fun demostracion(c: Context) = iniciar(c) { action = DEMO }
        fun parar(c: Context) { c.stopService(Intent(c, ServicioLive::class.java)) }

        private fun iniciar(c: Context, f: Intent.() -> Unit) =
            ContextCompat.startForegroundService(c, Intent(c, ServicioLive::class.java).apply(f))
    }
}
