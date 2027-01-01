package app.lectorlive.ui

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.Composable
import app.lectorlive.BuildConfig
import app.lectorlive.LectorApp
import app.lectorlive.REVISAR
import app.lectorlive.medidaPropia
import app.lectorlive.nucleo.Alertas
import app.lectorlive.nucleo.Cambio
import app.lectorlive.nucleo.Escena
import app.lectorlive.nucleo.Frase
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Nota
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Propio
import app.lectorlive.nucleo.Texto
import app.lectorlive.nucleo.Toque
import app.lectorlive.red.ErrorCuenta
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import app.lectorlive.servicio.Actualizador
import app.lectorlive.servicio.AppDelante
import app.lectorlive.servicio.Efecto
import app.lectorlive.servicio.Grabadora
import app.lectorlive.servicio.ServicioLive
import app.lectorlive.servicio.Voz
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.mapNotNull
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val MAXIMO_ARCHIVO = 1_000_000

class PantallaPrincipal : ComponentActivity() {
    companion object { const val PAGINA = "pagina" }

    /** Página que se pidió desde la ventana flotante. */
    private var pedida by mutableStateOf<Pestana?>(null)

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); atender(intent) }

    private fun atender(i: Intent?) { pedida = Pestana.entries.find { it.name == i?.getStringExtra(PAGINA) } ?: pedida }

    override fun attachBaseContext(base: Context) {
        super.attachBaseContext(base)
        applyOverrideConfiguration(base.medidaPropia())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(SystemBarStyle.dark(0), SystemBarStyle.dark(0))
        val app = application as LectorApp
        if (savedInstanceState == null) atender(intent)

        setContent {
            val opciones by app.ajustes.opciones.collectAsStateWithLifecycle()
            TemaLector(opciones.letra) {
                val planeta = remember { VistaPlaneta(this) }
                val alcance = rememberCoroutineScope()
                val live by app.estado.collectAsStateWithLifecycle()
                var conSesion by remember { mutableStateOf(app.cuenta.conSesion) }
                var cuenta by remember { mutableStateOf(app.cuenta.perfil.value?.estado) }
                var aviso by remember { mutableStateOf<String?>(null) }
                var avisoVoz by remember { mutableStateOf<String?>(null) }
                var ocupado by remember { mutableStateOf(false) }
                var encima by remember { mutableStateOf(Settings.canDrawOverlays(this)) }
                var uso by remember { mutableStateOf(AppDelante.permitido(this)) }
                var vueltas by remember { mutableIntStateOf(0) }
                val muestra = remember {
                    Voz(this@PantallaPrincipal, { app.ajustes.opciones.value.copy(vozActiva = true) }, app.musica::hablar) { avisoVoz = it }
                }
                DisposableEffect(Unit) { onDispose { muestra.cerrar() } }
                var jugando by rememberSaveable { mutableStateOf(false) }
                var enJuego by remember { mutableStateOf(false) }
                var enLive by rememberSaveable { mutableStateOf<JuegoLive?>(null) }
                // Pedir una página desde la ventana flotante cierra el juego que hubiera.
                LaunchedEffect(pedida) { if (pedida != null) { enLive = null; if (jugando) { app.juego.parar(); jugando = false } } }
                var delante by remember { mutableStateOf(false) }
                LaunchedEffect(delante, jugando, enLive) { app.enEscena.value = delante && (jugando || enLive != null) }
                DisposableEffect(Unit) { onDispose { app.enEscena.value = false } }
                LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { delante = false }
                val partida by app.juego.marcador.collectAsStateWithLifecycle()
                LaunchedEffect(opciones.juego) { app.juego.preparar(opciones.juego) }
                // Las palabras propias se buscan en otros idiomas cuando se deja de escribir.
                LaunchedEffect(opciones.voz.porBuscar, vueltas) {
                    val faltan = opciones.voz.porBuscar.take(12).ifEmpty { return@LaunchedEffect }
                    delay(1_500)
                    app.cuenta.variantes(faltan)?.let { hay -> app.ajustes.cambiar { o -> o.copy(voz = o.voz.copy(variantes = o.voz.variantes + faltan.associateWith { hay[it].orEmpty() })) } }
                }
                // El planeta es solo del juego: fuera de él ni se dibuja.
                if (conSesion && enLive == null && (jugando || enJuego)) AndroidView({ planeta.also { (it.parent as? ViewGroup)?.removeView(it) } }, Modifier.fillMaxSize())
                LaunchedEffect(jugando) { if (jugando) app.juego.empezar() }
                LaunchedEffect(jugando || enJuego, conSesion, opciones.juego.sonido) {
                    planeta.jugar(if (conSesion && (jugando || enJuego)) app.juego else null, opciones.juego.sonido)
                }
                LaunchedEffect(opciones.juego.tallaNaves, opciones.juego.tallaNombres) { planeta.tallas(opciones.juego.tallaNaves, opciones.juego.tallaNombres) }
                LaunchedEffect(partida.ganador) {
                    val g = partida.ganador ?: return@LaunchedEffect
                    if (opciones.juego.sonido) app.sonidos.sonar(Efecto.GANA)
                    muestra.decir(Frase("¡Ganó ${g.nombre}!", true))
                }
                val musica by app.musica.lista.collectAsStateWithLifecycle()
                val avisoMusica by app.musica.aviso.collectAsStateWithLifecycle()
                LaunchedEffect(opciones.volumenMusica) { app.musica.volumen() }
                val elegirMusica = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { if (it.isNotEmpty()) app.musica.agregar(it) }
                val mando = remember {
                    MandoMusica(
                        { runCatching { elegirMusica.launch(arrayOf("audio/*")) }.onFailure { app.musica.aviso.value = "Este teléfono no tiene un explorador de archivos para elegir canciones." } },
                        app.musica::alternar, { app.musica.tocar(it) }, { app.musica.siguiente(it) }, app.musica::quitar, app.musica::mandar, app.musica::incluida)
                }
                val notificar = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}

                LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
                    delante = true
                    encima = Settings.canDrawOverlays(this@PantallaPrincipal)
                    uso = AppDelante.permitido(this@PantallaPrincipal)
                    vueltas++
                }
                val perfil by app.cuenta.perfil.collectAsStateWithLifecycle()
                val vivo by app.vivo.collectAsStateWithLifecycle()
                val lives by app.lives.collectAsStateWithLifecycle()
                val servicio by app.servicio.collectAsStateWithLifecycle()
                val paso by app.actualizador.paso.collectAsStateWithLifecycle()
                LaunchedEffect(vueltas) {
                    // Sin internet se queda lo último que se supo.
                    var primera = true
                    while (true) {
                        if (primera || !app.recien() || app.servicio.value?.mantenimiento == true) try { app.servicio.value = app.cuenta.servicio() } catch (_: ErrorCuenta) {}
                        primera = false; delay(if (app.servicio.value?.mantenimiento == true) 20_000 else REVISAR)
                    }
                }
                var avisoAlertas by remember { mutableStateOf<String?>(null) }
                val alertas = remember { Alertas(app.frases) }
                LaunchedEffect(Unit) { withContext(Dispatchers.IO) { app.actualizador.limpiar(); app.archivos.limpiar(opciones.alertas.archivos + opciones.notas.mapNotNull { it.imagen }) } }
                var paraClave by rememberSaveable { mutableStateOf("") }
                /** Copia los archivos elegidos y los pone en la alerta que se estaba cambiando. */
                fun traer(uris: List<Uri>, poner: (Cambio, List<Propio>) -> Cambio) = alcance.launch {
                    if (uris.isEmpty()) return@launch
                    avisoAlertas = "Copiando…"
                    val nuevos = withContext(Dispatchers.IO) { uris.mapNotNull(app.archivos::copiar) }
                    if (nuevos.isNotEmpty()) app.ajustes.cambiar { o -> o.copy(alertas = o.alertas.con(paraClave, poner(o.alertas.cambio(paraClave), nuevos))) }
                    avisoAlertas = if (nuevos.size < uris.size) "Algunos archivos no se pudieron usar. Descárgalos primero en el teléfono; los GIF no pueden pasar de 10 MB." else null
                }
                val elegirAudios = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { l -> traer(l) { c, n -> c.copy(audios = c.audios + n) } }
                val elegirImagen = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u -> traer(listOfNotNull(u)) { c, n -> c.copy(imagen = n.first()) } }
                val grabadora = remember { Grabadora(this, app.archivos) }
                DisposableEffect(Unit) { onDispose { grabadora.parar() } }
                LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { grabadora.parar() }
                val grabar = {
                    muestra.callar(); avisoAlertas = null
                    val clave = paraClave
                    grabadora.empezar(clave, app.ajustes.opciones.value.alertas.maximo) { f ->
                        if (f == null) avisoAlertas = "No se grabó nada. Mantén abierta esta pantalla y habla cerca del teléfono."
                        else {
                            val n = app.ajustes.opciones.value.alertas.cambio(clave).audios.count { it.nombre.startsWith("Mi voz") } + 1
                            val p = Propio(f.path, "Mi voz $n")
                            app.ajustes.cambiar { o -> o.copy(alertas = o.alertas.con(clave, o.alertas.cambio(clave).let { it.copy(audios = it.audios + p) })) }
                            if (delante) muestra.decir(Frase("", true, Toque(null, p.ruta, app.ajustes.opciones.value.alertas.volumen, 0)))
                        }
                    }
                }
                val pedirVoz = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { si ->
                    if (si) grabar() else avisoAlertas = "Falta el permiso del micrófono. Se da en los Ajustes del teléfono: Aplicaciones, DoxeoMbl, Permisos."
                }
                var avisoNotas by remember { mutableStateOf<String?>(null) }
                val elegirFoto = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u -> if (u != null) alcance.launch {
                    val foto = withContext(Dispatchers.IO) { app.archivos.copiar(u) }
                    avisoNotas = if (foto == null) "No se pudo usar esa foto. Descárgala primero en el teléfono; los GIF no pueden pasar de 10 MB." else null
                    if (foto != null) app.ajustes.cambiar { it.copy(notas = listOf(Nota(java.util.UUID.randomUUID().toString(), imagen = foto.ruta, flota = true)) + it.notas) }
                } }
                var avisoArchivo by remember { mutableStateOf<String?>(null) }
                val guardarArchivo = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { u -> if (u != null) alcance.launch {
                    val bien = withContext(Dispatchers.IO) { runCatching { contentResolver.openOutputStream(u, "wt")!!.use { it.write(app.ajustes.exportarMio().toByteArray()) } }.isSuccess }
                    avisoArchivo = if (bien) "Guardada. Mándate el archivo al otro teléfono y cárgalo allí." else "No se pudo guardar el archivo. Prueba en otra carpeta."
                } }
                val cargarArchivo = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u -> if (u != null) alcance.launch {
                    val texto = withContext(Dispatchers.IO) { runCatching { contentResolver.openInputStream(u)!!.use { e -> ByteArray(MAXIMO_ARCHIVO).let { b -> var n = 0; while (n < b.size) { val k = e.read(b, n, b.size - n); if (k < 0) break; n += k }; if (n == b.size) "" else String(b, 0, n) } } }.getOrDefault("") }
                    avisoArchivo = if (app.ajustes.importarMio(texto)) "Lista. Este teléfono ya tiene esa configuración." else "Ese archivo no es una configuración de DoxeoMbl."
                } }
                val mandoAlertas = remember {
                    MandoAlertas(
                        { clave ->
                            val o = app.ajustes.opciones.value; val a = alertas.muestra(clave, o.alertas, o.voz)
                            muestra.callar(); muestra.decir(Frase(a.hablado, true, Toque(a.sonido, a.voz, o.alertas.volumen, o.alertas.maximo * 1000)))
                        },
                        { p -> app.frases.de(p, Escena.entries.random().clave).randomOrNull()?.let { muestra.callar(); muestra.decir(Frase("", true, Toque(null, it.ruta, app.ajustes.opciones.value.alertas.volumen, 0))) } },
                        { paraClave = it; runCatching { elegirAudios.launch(arrayOf("audio/*", "video/*")) } },
                        { paraClave = it; runCatching { elegirImagen.launch(arrayOf("image/*")) } },
                        app.archivos::peso,
                        { clave ->
                            paraClave = clave
                            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) grabar() else pedirVoz.launch(Manifest.permission.RECORD_AUDIO)
                        },
                        grabadora::parar,
                        { p -> muestra.callar(); muestra.decir(Frase("", true, Toque(null, p.ruta, app.ajustes.opciones.value.alertas.volumen, app.ajustes.opciones.value.alertas.maximo * 1000))) },
                        grabadora.toma,
                    )
                }
                val mandoAdmin = remember { MandoAdmin(app.cuenta::admin, app.ajustes::exportar, app.cuenta::nuevoCorreo) }

                LaunchedEffect(conSesion) { app.lives.value = app.ajustes.lives }
                LaunchedEffect(conSesion, vueltas) {
                    if (!conSesion) return@LaunchedEffect
                    ocupado = true
                    try {
                        cuenta = app.alDia().estado
                        aviso = null
                    } catch (e: ErrorCuenta) {
                        aviso = e.message
                        conSesion = app.cuenta.conSesion
                    } finally { ocupado = false }
                    // Con la app abierta, un cambio del panel se nota en 3 minutos, o al volver a ella. Sin internet se queda lo último que se supo.
                    while (conSesion) {
                        delay(REVISAR)
                        try { cuenta = (if (app.recien()) app.cuenta.perfil.value else null)?.estado ?: app.alDia().estado } catch (e: ErrorCuenta) { if (!app.cuenta.conSesion) { aviso = e.message; conSesion = false } }
                    }
                }


                fun conPermisos(accion: () -> Unit) {
                    if (Build.VERSION.SDK_INT >= 33) notificar.launch(Manifest.permission.POST_NOTIFICATIONS)
                    accion()
                }
                val pedirEncima = {
                    startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
                }
                val demo = { conPermisos { ServicioLive.demostracion(this) } }

                val s = servicio
                val novedad: (@Composable () -> Unit)? = if (s == null || s.version <= BuildConfig.VERSION_CODE || s.url.isEmpty()) null else ({
                    ActualizarApp(s, paso, { alcance.launch { app.actualizador.bajar(s) } }) { archivo ->
                        runCatching { startActivity(if (app.actualizador.puedeInstalar()) app.actualizador.instalar(archivo) else app.actualizador.permiso()) }
                    }
                })
                val oficial = remember { Actualizador.esOficial(this) }

                if (!oficial) PantallaCerrada("Esta copia no es la original", "Alguien modificó esta app. Bórrala y pide el enlace de DoxeoMbl a quien te dio acceso.", planeta::mirar)
                else if (novedad != null && s!!.versionMinima > BuildConfig.VERSION_CODE) PantallaCerrada("Hay que actualizar", "Esta versión ya no funciona. La nueva tarda un momento.", planeta::mirar) { novedad() }
                else if (s?.mantenimiento == true && conSesion && perfil?.esAdmin != true) {
                    LaunchedEffect(Unit) { ServicioLive.parar(this@PantallaPrincipal) }
                    PantallaCerrada("Estamos en mantenimiento", s.mensaje.ifBlank { "Volvemos en un rato. Esta pantalla se quita sola cuando esté listo." }, planeta::mirar)
                } else if (!conSesion) {
                    PantallaEntrar(ocupado, aviso, encima, pedirEncima, demo, planeta::mirar) { correo, contrasena ->
                        alcance.launch {
                            ocupado = true
                            aviso = null
                            try {
                                app.cuenta.entrar(correo, contrasena)
                                app.ajustes.usarCuenta(app.cuenta.correo)
                                cuenta = null
                                conSesion = true
                            } catch (e: ErrorCuenta) { aviso = e.message } finally { ocupado = false }
                        }
                    }
                } else if (enLive != null) {
                    LaunchedEffect(Unit) { planeta.esconder() }
                    JuegoWeb(
                        enLive!!, remember { app.sucesos.mapNotNull { paraJuego(it, app.ranking::paisDe) } }, app.hablando, remember { app.estado.map { (it as? EstadoLive.Conectando)?.motivo?.let { m -> if (m == "Sin internet") "Sin internet. Vuelve solo" else "Buscando la señal del live" }.orEmpty() } }, remember { app.sucesos.mapNotNull(::paraChat) },
                        opciones.pantallaGrande, { g -> app.ajustes.cambiar { it.copy(pantallaGrande = g) } }, { app.enMenu.value = it },
                    ) { enLive = null }
                } else if (jugando) {
                    Partida(
                        partida, live is EstadoLive.Conectado, planeta::mirar, app.juego::recibir, app.juego::reiniciar, app.juego::terminar, app.juego.reloj, app.juego::mirarReloj,
                        { muestra.callar(); Juego.explicacion(opciones.juego).forEach { muestra.decir(Frase(it, true)) } },
                        opciones.sitios, { s -> app.ajustes.cambiar { it.copy(sitios = s) } }, opciones.pantallaGrande, { g -> app.ajustes.cambiar { it.copy(pantallaGrande = g) } },
                        opciones.juego, { j -> app.ajustes.cambiar { it.copy(juego = j) } },
                    ) { muestra.callar(); app.juego.parar(); jugando = false }
                } else {
                    PantallaInicio(
                        opciones = opciones, live = live, cuenta = cuenta, correo = app.cuenta.correo.orEmpty(),
                        aviso = aviso ?: "El lector del chat está fallando. Ya lo estamos revisando.".takeIf { s?.caido == true }, avisoVoz = avisoVoz, encima = encima, ocupado = ocupado,
                        cambiar = app.ajustes::cambiar,
                        pedirEncima = pedirEncima,
                        conectar = { conPermisos { ServicioLive.conectar(this, it) } },
                        desconectar = { ServicioLive.parar(this) },
                        demo = demo, mirar = planeta::mirar,
                        partida = partida, abrirJuego = { app.juego.empezar(); jugando = true }, abrirLive = { enLive = it },
                        elegirFoto = { runCatching { elegirFoto.launch(arrayOf("image/*")) } }, avisoNotas = avisoNotas, ir = pedida, yaFue = { pedida = null },
                        donadores = { app.ranking.top(Orden.MONEDAS, 24).map { Texto.nombreLimpio(it.persona.apodo, it.persona.usuario) } },
                        alCambiar = { enJuego = it == Pestana.JUEGO },
                        comprobar = { vueltas++ },
                        olvidarSitios = app.ajustes::olvidarVentanas, permisoUso = uso, pedirUso = {
                            // Algunos teléfonos no abren la ficha de una sola app: ahí se va a la lista.
                            runCatching { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:$packageName"))) }
                                .onFailure { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
                        },
                        perfil = perfil, muestra = { alertas.muestra(it, app.ajustes.opciones.value.alertas, app.ajustes.opciones.value.voz) }, avisoAlertas = avisoAlertas, mandoAlertas = mandoAlertas,
                        archivo = MandoArchivo(avisoArchivo,
                            { runCatching { guardarArchivo.launch("DoxeoMbl-configuracion.json") }.onFailure { avisoArchivo = "Este teléfono no tiene un explorador de archivos." } },
                            { runCatching { cargarArchivo.launch(arrayOf("*/*")) }.onFailure { avisoArchivo = "Este teléfono no tiene un explorador de archivos." } }),
                        bot = app.bot, anunciar = { if (live is EstadoLive.Conectado) app.dichos.tryEmit(it) else { muestra.callar(); muestra.decir(Frase(it, true)) } },
                        vivo = vivo, lives = lives.orEmpty(), compartir = { r ->
                            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, r.escrito()), "Compartir resumen"))
                        },
                        novedad = novedad, version = BuildConfig.VERSION_NAME, mandoAdmin = mandoAdmin,
                        musica = musica, avisoMusica = avisoMusica, mando = mando,
                        escuchar = { muestra.callar(); muestra.decir(Frase(it, true)) },
                        salir = {
                            ServicioLive.parar(this)
                            app.cuenta.salir()
                            app.ajustes.usarCuenta(null)
                            cuenta = null; aviso = null; conSesion = false
                        },
                    )
                }
            }
        }
    }
}
