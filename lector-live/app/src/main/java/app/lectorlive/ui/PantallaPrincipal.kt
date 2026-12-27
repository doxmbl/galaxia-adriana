package app.lectorlive.ui

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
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
import app.lectorlive.LectorApp
import app.lectorlive.medidaPropia
import app.lectorlive.nucleo.Frase
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Orden
import app.lectorlive.nucleo.Texto
import app.lectorlive.red.ErrorCuenta
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import app.lectorlive.servicio.AppDelante
import app.lectorlive.servicio.Efecto
import app.lectorlive.servicio.ServicioLive
import app.lectorlive.servicio.Voz
import kotlinx.coroutines.launch

class PantallaPrincipal : ComponentActivity() {
    override fun attachBaseContext(base: Context) {
        super.attachBaseContext(base)
        applyOverrideConfiguration(base.medidaPropia())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(SystemBarStyle.dark(0), SystemBarStyle.dark(0))
        val app = application as LectorApp

        setContent {
            val opciones by app.ajustes.opciones.collectAsStateWithLifecycle()
            TemaLector(opciones.letra) {
                val planeta = remember { VistaPlaneta(this) }
                AndroidView({ planeta }, Modifier.fillMaxSize())
                val alcance = rememberCoroutineScope()
                val live by app.estado.collectAsStateWithLifecycle()
                var conSesion by remember { mutableStateOf(app.cuenta.conSesion) }
                var cuenta by remember { mutableStateOf<Estado?>(null) }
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
                val partida by app.juego.marcador.collectAsStateWithLifecycle()
                LaunchedEffect(opciones.juego) { app.juego.preparar(opciones.juego) }
                LaunchedEffect(jugando) { if (jugando) app.juego.empezar() }
                LaunchedEffect(jugando || enJuego, conSesion, opciones.juego.sonido) {
                    planeta.jugar(if (conSesion && (jugando || enJuego)) app.juego else null, opciones.juego.sonido)
                }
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
                        app.musica::alternar, { app.musica.tocar(it) }, { app.musica.siguiente(it) }, app.musica::quitar, app.musica::mandar)
                }
                val notificar = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}

                LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
                    encima = Settings.canDrawOverlays(this@PantallaPrincipal)
                    uso = AppDelante.permitido(this@PantallaPrincipal)
                    vueltas++
                }
                LaunchedEffect(conSesion, vueltas) {
                    if (!conSesion) return@LaunchedEffect
                    ocupado = true
                    try {
                        cuenta = app.cuenta.estado()
                        aviso = null
                    } catch (e: ErrorCuenta) {
                        aviso = e.message
                        conSesion = app.cuenta.conSesion
                    } finally { ocupado = false }
                }


                fun conPermisos(accion: () -> Unit) {
                    if (Build.VERSION.SDK_INT >= 33) notificar.launch(Manifest.permission.POST_NOTIFICATIONS)
                    accion()
                }
                val pedirEncima = {
                    startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
                }
                val demo = { conPermisos { ServicioLive.demostracion(this) } }

                if (!conSesion) {
                    PantallaEntrar(ocupado, aviso, encima, pedirEncima, demo, planeta::mirar) { correo, contrasena, nueva ->
                        alcance.launch {
                            ocupado = true
                            aviso = null
                            try {
                                if (nueva) app.cuenta.registrar(correo, contrasena) else app.cuenta.entrar(correo, contrasena)
                                app.ajustes.usarCuenta(app.cuenta.correo)
                                cuenta = null
                                conSesion = true
                            } catch (e: ErrorCuenta) { aviso = e.message } finally { ocupado = false }
                        }
                    }
                } else if (jugando) {
                    Partida(
                        partida, live is EstadoLive.Conectado, planeta::mirar, app.juego::recibir, app.juego::reiniciar, app.juego::terminar, app.juego.reloj, app.juego::mirarReloj,
                        { muestra.callar(); Juego.explicacion(opciones.juego).forEach { muestra.decir(Frase(it, true)) } },
                        opciones.sitios, { s -> app.ajustes.cambiar { it.copy(sitios = s) } },
                    ) { muestra.callar(); app.juego.parar(); jugando = false }
                } else {
                    PantallaInicio(
                        opciones = opciones, live = live, cuenta = cuenta, correo = app.cuenta.correo.orEmpty(),
                        aviso = aviso, avisoVoz = avisoVoz, encima = encima, ocupado = ocupado,
                        cambiar = app.ajustes::cambiar,
                        pedirEncima = pedirEncima,
                        conectar = { conPermisos { ServicioLive.conectar(this, it) } },
                        desconectar = { ServicioLive.parar(this) },
                        demo = demo, mirar = planeta::mirar,
                        partida = partida, abrirJuego = { app.juego.empezar(); jugando = true },
                        donadores = { app.ranking.top(Orden.MONEDAS, 24).map { Texto.nombreLimpio(it.persona.apodo, it.persona.usuario) } },
                        alCambiar = { enJuego = it == Pestana.JUEGO },
                        comprobar = { vueltas++ },
                        olvidarSitios = app.ajustes::olvidarVentanas, permisoUso = uso, pedirUso = {
                            // Algunos teléfonos no abren la ficha de una sola app: ahí se va a la lista.
                            runCatching { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:$packageName"))) }
                                .onFailure { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
                        },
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
