package app.lectorlive.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.lectorlive.servicio.MotorVoz
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material.icons.rounded.Refresh
import app.lectorlive.Locutor
import app.lectorlive.Opciones
import app.lectorlive.R
import app.lectorlive.nucleo.AQuien
import app.lectorlive.nucleo.Alerta
import app.lectorlive.nucleo.Efecto
import app.lectorlive.nucleo.Escena
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Marcador
import app.lectorlive.nucleo.Meta
import app.lectorlive.nucleo.ModoNombre
import app.lectorlive.nucleo.OpcionesVoz
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.QueMeta
import app.lectorlive.nucleo.Resumen
import app.lectorlive.nucleo.Silencio
import app.lectorlive.nucleo.Texto
import app.lectorlive.nucleo.Timbre
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import app.lectorlive.red.Perfil
import app.lectorlive.red.Permiso
import app.lectorlive.red.Servicio
import app.lectorlive.servicio.Actualizador
import app.lectorlive.servicio.Traductor
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/** Cada página de la app. Sin su permiso, no se enseña. */
enum class Pestana(val nombre: String, val permiso: Permiso? = null) {
    LIVE("Live"), ALERTAS("Alertas", Permiso.ALERTAS), JUEGO("Juego", Permiso.JUEGO), RULETA("Ruleta", Permiso.RULETA), BOT("Bot"), NOTAS("Notas"),
    VOZ("Voz"), MUSICA("Música", Permiso.MUSICA), CHAT("Chat"), CORTINA("Cortina", Permiso.CORTINA), CUENTA("Cuenta"), ADMIN("Panel")
}

/** Los cinco botones de abajo. */
enum class Grupo(val nombre: String, val icono: ImageVector, vararg val paginas: Pestana) {
    LIVE("Live", Icons.Rounded.Sensors, Pestana.LIVE), ALERTAS("Alertas", Icons.Rounded.CardGiftcard, Pestana.ALERTAS),
    JUGAR("Jugar", Icons.Rounded.SportsEsports, Pestana.JUEGO, Pestana.RULETA, Pestana.BOT), SONIDO("Sonido", Icons.Rounded.RecordVoiceOver, Pestana.VOZ, Pestana.MUSICA),
    AJUSTES("Ajustes", Icons.Rounded.Tune, Pestana.CHAT, Pestana.NOTAS, Pestana.CORTINA, Pestana.CUENTA, Pestana.ADMIN)
}

private val ejemplo = Persona("1", "luna.k", "★ 𝓛𝓾𝓷𝓪𝓻𝓪 ★")
private const val MENSAJE = "¿qué juegas hoy?"

/** Decide dónde va el dragón (o el planeta, solo en el juego) y dónde el contenido, en vertical o en horizontal. */
@Composable
private fun Escena(
    protagonista: Boolean, mirar: (Encuadre) -> Unit, barra: (@Composable (horizontal: Boolean) -> Unit)?,
    vitrina: (@Composable () -> Unit)? = null, cabeza: (@Composable () -> Unit)? = null, clave: Any? = null, planeta: Boolean = false, contenido: @Composable ColumnScope.() -> Unit,
) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val horizontal = maxWidth > maxHeight
    val proporcion = maxHeight / maxWidth
    val alto = minOf(.95f, proporcion * .40f) // hueco del planeta, en anchos de pantalla
    val encuadre = when {
        !planeta -> Encuadre(0f, -3f, .2f) // fuera de la vista
        horizontal -> Encuadre(if (barra == null) -.27f else -.205f, 0f, minOf(.18f, proporcion * .40f))
        else -> Encuadre(0f, proporcion * .5f - alto / 2 - .04f, minOf(.39f, alto * .44f))
    }
    LaunchedEffect(encuadre) { mirar(encuadre) }
    if (!planeta) {
        val arriba = with(LocalDensity.current) { WindowInsets.safeDrawing.getTop(this).toDp() } / maxWidth
        val luz = if (vitrina == null) 1f else .3f
        Dragon(
            when {
                horizontal -> { val centro = if (barra == null) .23f else .295f; Guarida(centro, centro * 2, proporcion, luz = luz) }
                protagonista -> Guarida(.5f, 1f, alto + arriba, luz = luz)
                else -> Guarida(.5f, 1.12f, .24f + arriba, asomado = true)
            },
            Modifier.fillMaxSize(),
        )
    }

    @Composable
    fun Hoja(modifier: Modifier, forma: RoundedCornerShape, arriba: Dp) = Column(modifier.clip(forma).background(Tinta.Hoja.copy(alpha = .95f))) {
        cabeza?.let { Box(Modifier.padding(16.dp, 12.dp, 16.dp, 6.dp)) { it() } }
        // Cada página empieza desde arriba.
        key(clave) { Column(Modifier.fillMaxWidth().weight(1f).verticalScroll(rememberScrollState()).padding(22.dp, if (cabeza == null) arriba else 2.dp, 22.dp, 22.dp), Arrangement.spacedBy(10.dp), content = contenido) }
    }

    if (horizontal) Row(Modifier.fillMaxSize().safeDrawingPadding()) {
        barra?.invoke(true)
        Box(Modifier.weight(if (barra == null) .46f else .38f).fillMaxHeight().padding(end = if (vitrina == null) 0.dp else 8.dp), Alignment.Center) { vitrina?.invoke() }
        Hoja(Modifier.weight(.54f).fillMaxHeight().padding(vertical = 10.dp).padding(end = 10.dp), RoundedCornerShape(26.dp), 12.dp)
    } else Column(Modifier.fillMaxSize().safeDrawingPadding()) {
        val hueco = if (protagonista) this@BoxWithConstraints.maxWidth * alto else this@BoxWithConstraints.maxWidth * .24f
        Box(Modifier.fillMaxWidth().height(hueco), Alignment.Center) { vitrina?.invoke() }
        Hoja(Modifier.weight(1f).fillMaxWidth(), RoundedCornerShape(30.dp, 30.dp), 16.dp)
        barra?.invoke(false)
    }
}

@Composable
fun PantallaEntrar(
    ocupado: Boolean, aviso: String?, encima: Boolean, pedirEncima: () -> Unit, demo: () -> Unit, mirar: (Encuadre) -> Unit,
    acceder: (correo: String, contrasena: String) -> Unit,
) {
    var correo by rememberSaveable { mutableStateOf("") }
    var contrasena by remember { mutableStateOf("") }
    val lista = correo.contains('@') && contrasena.length >= 8 && !ocupado
    val ir = { if (lista) acceder(correo, contrasena) }

    Escena(true, mirar, null) {
        Image(painterResource(R.drawable.nombre), "DoxeoMbl", Modifier.fillMaxWidth(.86f).widthIn(max = 380.dp).align(Alignment.CenterHorizontally))
        Text(
            "Tú juegas. Tu chat te habla.", Modifier.padding(top = 4.dp).semantics { heading() }, style = MaterialTheme.typography.displaySmall,
        )
        Explica("Entra con el correo y la clave que te dio el administrador.")
        Campo(correo, { correo = it }, "Correo", KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
        Campo(contrasena, { contrasena = it }, "Clave", KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), true, KeyboardActions { ir() })
        aviso?.let { Aviso(it) }
        BotonGordo(if (ocupado) "Un momento…" else "Entrar", lista) { ir() }
        BotonFino(if (encima) "Ver demostración" else "Dar permiso y ver demostración", Icons.Rounded.PlayArrow, Modifier.fillMaxWidth()) {
            if (encima) demo() else pedirEncima()
        }
    }
}

/** Ocupa toda la app cuando no se puede usar: mantenimiento, versión vieja o copia modificada. */
@Composable
fun PantallaCerrada(titulo: String, detalle: String, mirar: (Encuadre) -> Unit, contenido: @Composable ColumnScope.() -> Unit = {}) = Escena(true, mirar, null) {
    Text(titulo, Modifier.padding(top = 4.dp).semantics { heading() }, style = MaterialTheme.typography.displaySmall)
    Text(detalle, style = MaterialTheme.typography.bodyLarge, color = Tinta.Niebla)
    contenido()
}

/** Versión nueva: bajar, comprobar e instalar. */
@Composable
fun ActualizarApp(s: Servicio, paso: Actualizador.Paso, bajar: () -> Unit, instalar: (java.io.File) -> Unit) = Tarjeta {
    Text("Hay una versión nueva: ${s.versionNombre}", style = MaterialTheme.typography.headlineSmall)
    if (s.notas.isNotBlank()) Explica(s.notas)
    when (paso) {
        is Actualizador.Paso.Bajando -> {
            LinearProgressIndicator({ paso.parte }, Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(5.dp)), color = Tinta.Sol, trackColor = Tinta.Hoja)
            Explica("Bajando… ${(paso.parte * 100).roundToInt()} %")
        }
        is Actualizador.Paso.Lista -> {
            Explica("Lista y comprobada. Android te preguntará si quieres instalarla. Tus ajustes se quedan.")
            BotonGordo("Instalar", icono = Icons.Rounded.SystemUpdate) { instalar(paso.archivo) }
        }
        else -> {
            if (paso is Actualizador.Paso.Fallo) Aviso(paso.mensaje)
            BotonGordo("Actualizar", icono = Icons.Rounded.SystemUpdate, alTocar = bajar)
        }
    }
}

/** Llevar la configuración de un teléfono a otro. */
class MandoArchivo(val aviso: String? = null, val guardar: () -> Unit = {}, val cargar: () -> Unit = {})

@Composable
fun PantallaInicio(
    opciones: Opciones, live: EstadoLive, cuenta: Estado?, correo: String, aviso: String?, avisoVoz: String?, encima: Boolean, ocupado: Boolean,
    cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, conectar: (String) -> Unit, desconectar: () -> Unit,
    demo: () -> Unit, comprobar: () -> Unit, escuchar: (String) -> Unit, salir: () -> Unit, mirar: (Encuadre) -> Unit,
    partida: Marcador = Marcador(), abrirJuego: () -> Unit = {}, donadores: () -> List<String> = { emptyList() }, alCambiar: (Pestana) -> Unit = {},
    musica: ListaMusica = ListaMusica(), avisoMusica: String? = null, mando: MandoMusica = MandoMusica(),
    permisoUso: Boolean = false, pedirUso: () -> Unit = {}, olvidarSitios: () -> Unit = {},
    perfil: Perfil? = null, muestra: (clave: String) -> Alerta? = { null }, avisoAlertas: String? = null, mandoAlertas: MandoAlertas = MandoAlertas(),
    novedad: (@Composable () -> Unit)? = null, version: String = "", mandoAdmin: MandoAdmin? = null,
    abrirLive: (JuegoLive) -> Unit = {}, elegirFoto: () -> Unit = {}, avisoNotas: String? = null, archivo: MandoArchivo = MandoArchivo(), ir: Pestana? = null, yaFue: () -> Unit = {},
    vivo: Resumen = Resumen(), lives: List<Resumen> = emptyList(), compartir: (Resumen) -> Unit = {}, bot: app.lectorlive.nucleo.Bot = remember { app.lectorlive.nucleo.Bot() }, anunciar: (String) -> Unit = {},
) {
    var pestana by rememberSaveable { mutableStateOf(Pestana.LIVE) }
    fun visible(p: Pestana) = if (p == Pestana.ADMIN) perfil?.esAdmin == true && mandoAdmin != null else p.permiso == null || perfil == null || perfil.puede(p.permiso)
    LaunchedEffect(ir) { if (ir != null) { pestana = ir; yaFue() } }
    if (!visible(pestana)) pestana = Pestana.LIVE
    var alerta by rememberSaveable { mutableStateOf<String?>(null) }
    // Al volver a un grupo se abre la página donde se dejó.
    val ultimas = remember { mutableStateMapOf<Grupo, Pestana>() }
    val grupo = Grupo.entries.first { pestana in it.paginas }
    val paginas = grupo.paginas.filter(::visible)
    LaunchedEffect(pestana) { alCambiar(pestana) }
    val giro = remember { GiroRuleta() }
    val alcance = rememberCoroutineScope()
    var grande by remember { mutableStateOf(false) }
    val girar: () -> Unit = { grande = true; alcance.launch { giro.girar(opciones.ruleta.opciones) { escuchar("Salió $it") } } }
    val vitrina = @Composable { Ruleta(opciones.ruleta.opciones, giro, alTocar = girar) }
    val dibujada = if (pestana == Pestana.ALERTAS) remember(alerta, alerta?.let { opciones.alertas.cambio(it) }, opciones.alertas.personajes) { muestra(alerta ?: Escena.LEON.clave) } else null
    Escena(
        pestana == Pestana.LIVE || pestana == Pestana.JUEGO || pestana == Pestana.RULETA || pestana == Pestana.ALERTAS, mirar,
        { Barra(it, Grupo.entries.filter { g -> g.paginas.any(::visible) }, grupo) { g -> pestana = ultimas[g]?.takeIf(::visible) ?: g.paginas.first(::visible) } },
        when {
            pestana == Pestana.ALERTAS -> ({ VitrinaAlerta(dibujada) })
            pestana != Pestana.RULETA -> null
            grande -> ({})
            else -> vitrina
        },
        if (paginas.size > 1) ({ Paginas(paginas, pestana) { pestana = it; ultimas[grupo] = it } }) else null, pestana to alerta, pestana == Pestana.JUEGO,
    ) {
        when (pestana) {
            Pestana.ALERTAS -> {
                PantallaAlertas(opciones.alertas, alerta, { alerta = it }, avisoAlertas, { a -> cambiar { it.copy(alertas = a) } }, mandoAlertas)
                if (alerta == null) RegaloQueCierra(opciones, cambiar)
            }
            Pestana.ADMIN -> mandoAdmin?.let { PantallaAdmin(it) }
            Pestana.CORTINA -> { AjustesCortina(opciones, permisoUso, cambiar, pedirUso) }
            Pestana.LIVE -> { Live(novedad, perfil?.hasta, opciones, live, cuenta, correo, aviso, encima, ocupado, cambiar, pedirEncima, conectar, desconectar, demo, comprobar)
                if (cuenta == Estado.APROBADO) DelLive(opciones.meta, live is EstadoLive.Conectado, vivo, lives, { m -> cambiar { it.copy(meta = m) } }, compartir) }
            Pestana.JUEGO -> AjustesJuego(opciones.juego, partida.activo, { j -> cambiar { it.copy(juego = j) } }, abrirJuego, escuchar, abrirLive, opciones.sitios) { s -> cambiar { it.copy(sitios = s) } }
            Pestana.NOTAS -> PantallaNotas(opciones.notas, encima, { f -> cambiar { it.copy(notas = f(it.notas)) } }, elegirFoto, pedirEncima, demo, avisoNotas)
            Pestana.RULETA -> AjustesRuleta(opciones, { o -> cambiar { it.copy(ruletas = o.ruletas, ruletaActual = o.ruletaActual) } }, donadores, girar)
            Pestana.BOT -> PantallaBot(opciones.bot, bot, opciones.voz.filtro, live is EstadoLive.Conectado, { b -> cambiar { it.copy(bot = b) } }, anunciar, escuchar)
            Pestana.VOZ -> Voz(opciones, avisoVoz, cambiar, escuchar)
            Pestana.MUSICA -> MusicaPropia(opciones, musica, avisoMusica, cambiar, mando)
            Pestana.CHAT -> Chat(opciones, encima, perfil?.puede(Permiso.TRADUCCION) != false, cambiar, pedirEncima, demo, olvidarSitios)
            Pestana.CUENTA -> {
                Titulo(perfil?.nombre?.ifEmpty { null } ?: "Tu cuenta")
                Text(correo, style = MaterialTheme.typography.bodyLarge)
                if (perfil != null && !perfil.esAdmin) perfil.hasta?.let { Explica(queda(it).replace("Le ", "Te ") + ".") }
                Titulo("Tu configuración")
                Explica("Guárdala en un archivo y cárgala en otro teléfono, Android o iPhone. Lleva tus ajustes, tu @, tus ruletas y notas. No lleva contraseñas, audios ni fotos.")
                BotonFino("Exportar configuración", Icons.Rounded.FileUpload, Modifier.fillMaxWidth(), archivo.guardar)
                BotonPeligro("Cargar configuración", "¿Cambiar tus ajustes por los del archivo? Tus audios y fotos se quedan.", Icons.Rounded.FileDownload, archivo.cargar)
                archivo.aviso?.let { Explica(it) }
                Titulo("Tamaño de letra de la app")
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
                    for ((nombre, n) in listOf("Pequeña" to .9f, "Normal" to 1f, "Grande" to 1.25f)) Eleccion(nombre, "Aa", opciones.letra == n) { cambiar { it.copy(letra = n) } }
                }
                Explica("Solo cambia esta app. La letra y el zoom del teléfono no la afectan.")
                Explica("Esta cuenta guarda su propio @ de TikTok. Si entras con otra, tendrá el suyo.")
                novedad?.invoke() ?: if (version.isNotEmpty()) Explica("Versión $version. Es la última.") else Unit
                BotonFino("Cerrar sesión", Icons.AutoMirrored.Rounded.Logout, Modifier.fillMaxWidth(), salir)
            }
        }
    }
    if (grande) RuletaGrande(opciones.ruleta.opciones, giro, girar, { s -> cambiar { o -> o.conRuleta { it.copy(opciones = it.opciones - s) } }; giro.salio = null }) { grande = false; giro.salio = null }
}

@Composable
private fun Barra(horizontal: Boolean, grupos: List<Grupo>, actual: Grupo, elegir: (Grupo) -> Unit) = BoxWithConstraints {
    // Tienen que caber siempre: en pantallas pequeñas se encogen en vez de cortarse.
    val justo = if (horizontal) maxHeight < 340.dp else maxWidth < 340.dp
    val piezas = @Composable { m: Modifier ->
        grupos.forEach { g ->
            val si = g == actual
            Column(
                m.clip(RoundedCornerShape(18.dp)).background(if (si) Tinta.Sol else Color.Transparent)
                    .selectable(si, role = Role.Tab) { elegir(g) }.testTag("grupo ${g.nombre}").padding(2.dp, if (justo) 4.dp else 7.dp),
                Arrangement.spacedBy(1.dp, Alignment.CenterVertically), Alignment.CenterHorizontally,
            ) {
                Icon(g.icono, null, Modifier.size(if (justo) 22.dp else 26.dp), if (si) Tinta.Espacio else Tinta.Niebla)
                Text(g.nombre, color = if (si) Tinta.Espacio else Tinta.Niebla, style = MaterialTheme.typography.labelMedium, maxLines = 1, softWrap = false)
            }
        }
    }
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 1f)) {
        if (horizontal) Column(
            Modifier.padding(10.dp).fillMaxHeight().clip(RoundedCornerShape(26.dp)).background(Tinta.Hoja.copy(alpha = .95f)).padding(7.dp).selectableGroup(),
            Arrangement.SpaceEvenly, Alignment.CenterHorizontally,
        ) { piezas(Modifier.width(66.dp).weight(1f, false)) }
        else Row(Modifier.fillMaxWidth().background(Tinta.Hoja).padding(10.dp, 7.dp).selectableGroup(), Arrangement.spacedBy(4.dp)) { piezas(Modifier.weight(1f)) }
    }
}

/** Las páginas de un grupo, siempre a la vista encima del contenido. */
@Composable
private fun Paginas(paginas: List<Pestana>, actual: Pestana, elegir: (Pestana) -> Unit) = CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 1f)) { Row(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Tinta.Espacio.copy(alpha = .6f)).padding(4.dp).selectableGroup(), Arrangement.spacedBy(4.dp),
) {
    for (p in paginas) {
        val si = p == actual
        Box(
            Modifier.weight(p.nombre.length + 3f).clip(RoundedCornerShape(12.dp)).background(if (si) Tinta.Linea else Color.Transparent).selectable(si, role = Role.Tab) { elegir(p) }
                .testTag("pestaña ${p.nombre}").heightIn(min = 44.dp).padding(2.dp),
            Alignment.Center,
        ) { Text(p.nombre, color = if (si) Tinta.Blanco else Tinta.Niebla, style = MaterialTheme.typography.titleMedium, fontSize = 14.sp, maxLines = 1, softWrap = false) }
    }
} }

@Composable
private fun ColumnScope.Live(
        novedad: (@Composable () -> Unit)?, hasta: Long?, opciones: Opciones, live: EstadoLive, cuenta: Estado?, correo: String, aviso: String?, encima: Boolean, ocupado: Boolean,
    cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, conectar: (String) -> Unit, desconectar: () -> Unit,
    demo: () -> Unit, comprobar: () -> Unit,
) {
    @Composable fun Cabeza(t: String) = Text(t, Modifier.semantics { heading() }, style = MaterialTheme.typography.displaySmall)
    val verDemo = @Composable { BotonFino("Ver demostración", Icons.Rounded.PlayArrow, Modifier.fillMaxWidth(), demo) }
    novedad?.invoke()
    aviso?.let { Aviso(it) }
    if (hasta != null && cuenta == Estado.APROBADO && hasta - System.currentTimeMillis() < 3 * 86_400_000L) Text(queda(hasta).replace("Le ", "Te ") + " de acceso.", style = MaterialTheme.typography.titleMedium, color = Tinta.Sol)
    when {
        live is EstadoLive.Conectado -> {
            Cabeza("Leyendo a @${live.usuario}")
            Explica("Ya puedes abrir tu juego. El chat se queda encima.")
            BotonGordo("Desconectar", icono = Icons.Rounded.Stop, alTocar = desconectar)
        }
        live is EstadoLive.Conectando -> {
            Cabeza(if (live.motivo == "Sin internet") "Sin internet" else "Conectando…")
            Explica(live.motivo?.let { if (it == "Sin internet") "Vuelvo solo cuando regrese. No hace falta que toques nada." else "$it. Lo intentamos otra vez solos." } ?: "Suele tardar unos segundos.")
            BotonFino("Cancelar", modifier = Modifier.fillMaxWidth(), alTocar = desconectar)
        }
        live is EstadoLive.Error -> {
            Cabeza("No se pudo conectar")
            Explica(live.mensaje)
            BotonGordo("Conectar", opciones.usuario.isNotEmpty()) { conectar(opciones.usuario) }
            BotonFino("Cambiar de usuario", modifier = Modifier.fillMaxWidth(), alTocar = desconectar)
        }
        cuenta == Estado.BLOQUEADO -> {
            Cabeza("Cuenta bloqueada")
            Explica("No puedes conectarte a un live. Habla con el administrador.")
        }
        cuenta == Estado.VENCIDO -> {
            Cabeza("Tu acceso terminó")
            Explica("Habla con el administrador para renovarlo. Tus ajustes te esperan.")
            BotonGordo(if (ocupado) "Comprobando…" else "Comprobar otra vez", !ocupado, alTocar = comprobar)
        }
        cuenta == Estado.PENDIENTE -> {
            Cabeza("Falta la aprobación")
            Explica("El administrador tiene que aprobar $correo. Mientras, prueba la demostración.")
            BotonGordo(if (ocupado) "Comprobando…" else "Comprobar otra vez", !ocupado, alTocar = comprobar)
            if (encima) verDemo()
        }
        !encima -> {
            Cabeza("Un permiso más")
            Explica("Para que el chat flote sobre tu juego, busca DoxeoMbl en la lista, actívalo y vuelve aquí.")
            BotonGordo("Dar permiso", alTocar = pedirEncima)
        }
        else -> {
            var texto by rememberSaveable(opciones.usuario) { mutableStateOf(opciones.usuario) }
            val limpio = texto.trim().substringAfterLast("tiktok.com/").removePrefix("@").substringBefore("/").substringBefore("?").lowercase()
            val valido = Regex("[a-z0-9._]{2,24}").matches(limpio)
            val ir = { if (valido) { cambiar { it.copy(usuario = limpio) }; conectar(limpio) } }
            Cabeza("¿Qué live leemos?")
            Campo(
                texto, { texto = it }, "Usuario de TikTok",
                KeyboardOptions(KeyboardCapitalization.None, false, KeyboardType.Uri, ImeAction.Go),
                acciones = KeyboardActions { ir() }, prefijo = if (texto.startsWith("@")) null else "@",
            )
            BotonGordo("Conectar", valido, Icons.Rounded.Sensors) { ir() }
            Explica("Empieza primero tu live en TikTok. No pedimos tu contraseña.")
            verDemo()
        }
    }
}

@Composable
private fun ColumnScope.Voz(opciones: Opciones, avisoVoz: String?, cambiar: ((Opciones) -> Opciones) -> Unit, escuchar: (String) -> Unit) {
    val v = opciones.voz
    fun voz(f: (OpcionesVoz) -> OpcionesVoz) = cambiar { it.copy(voz = f(it.voz)) }
    val frase = Frases.de(Evento.Comentario(ejemplo, MENSAJE), v.copy(leerComentarios = true))!!.texto

    Titulo("Así suena tu chat")
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno).padding(16.dp, 12.dp)) {
        Text(ejemplo.apodo, style = MaterialTheme.typography.titleMedium, color = Tinta.Niebla)
        Text("«$frase»", style = MaterialTheme.typography.headlineSmall)
    }
    avisoVoz?.let { Aviso(it) } ?: BotonGordo("Escuchar", icono = Icons.AutoMirrored.Rounded.VolumeUp) { escuchar(frase) }

    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
        Eleccion("Acento mexicano", "México", opciones.locutor == Locutor.MEXICO) { cambiar { it.copy(locutor = Locutor.MEXICO) } }
        Eleccion("Acento español", "España", opciones.locutor == Locutor.ESPANA) { cambiar { it.copy(locutor = Locutor.ESPANA) } }
    }
    if (opciones.locutor == Locutor.ESPANA) LaBaja()

    Seccion("Estilo de la voz") {
        Explica("Toca uno para oírlo. Con las barras lo dejas a tu gusto.")
        val t = opciones.timbre
        Fichas { for ((nombre, x) in Timbre.ESTILOS) Ficha(nombre, t == x) { cambiar { it.copy(timbre = x) }; escuchar(frase) } }
        Ajuste("Tono", when { t.tono < .75f -> "Muy gruesa"; t.tono < .96f -> "Gruesa"; t.tono <= 1.04f -> "Normal"; t.tono < 1.4f -> "Aguda"; else -> "Muy aguda" }, t.tono, Timbre.TONOS) { n -> cambiar { it.copy(timbre = it.timbre.copy(tono = n)) } }
        Ajuste("Suavidad", if (t.suavidad < .05f) "Sin suavizar" else "${(t.suavidad * 100).roundToInt()} %", t.suavidad, 0f..1f) { n -> cambiar { it.copy(timbre = it.timbre.copy(suavidad = n)) } }
        Text("Efecto", style = MaterialTheme.typography.titleMedium)
        Fichas { for (e in Efecto.entries) Ficha(e.nombre, t.efecto == e) { cambiar { it.copy(timbre = it.timbre.copy(efecto = e)) }; escuchar(frase) } }
    }

    Seccion("Cómo dice los nombres") {
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
            Eleccion("Completo", "Lunara", v.modoNombre == ModoNombre.COMPLETO) { voz { it.copy(modoNombre = ModoNombre.COMPLETO) } }
            Eleccion("Cortado", Texto.nombreHablado(ejemplo, ModoNombre.PRIMERAS_LETRAS, v.letras).orEmpty(), v.modoNombre == ModoNombre.PRIMERAS_LETRAS) {
                voz { it.copy(modoNombre = ModoNombre.PRIMERAS_LETRAS) }
            }
            Eleccion("Sin nombre", "· · ·", v.modoNombre == ModoNombre.SIN_NOMBRE) { voz { it.copy(modoNombre = ModoNombre.SIN_NOMBRE) } }
        }
        AnimatedVisibility(v.modoNombre == ModoNombre.PRIMERAS_LETRAS) {
            Ajuste("Letras que dice", "${v.letras}", v.letras.toFloat(), 1f..10f, 8) { n -> voz { it.copy(letras = n.roundToInt()) } }
        }
    }

    Seccion("Ritmo y volumen") {
        Ajuste("Velocidad", when {
            opciones.velocidad < .7f -> "Muy lenta"; opciones.velocidad < .95f -> "Lenta"; opciones.velocidad < 1.25f -> "Normal"; opciones.velocidad < 1.65f -> "Rápida"; else -> "Muy rápida"
        }, opciones.velocidad, .5f..2f) { n -> cambiar { it.copy(velocidad = n) } }
        Ajuste("Pausa entre comentarios", if (opciones.pausa < .5f) "Sin pausa" else "${opciones.pausa.roundToInt()} s", opciones.pausa, 0f..15f, 14) { n -> cambiar { it.copy(pausa = n.roundToInt().toFloat()) } }
        Explica("Mientras espera, los regalos sí suenan. Si el chat va rápido, lee los más nuevos.")
        Ajuste("Volumen", "${(opciones.volumen * 100).roundToInt()} %", opciones.volumen, .1f..1f) { n -> cambiar { it.copy(volumen = n) } }
    }

    Seccion("Qué te lee", true) {
        Interruptor("Voz encendida", null, opciones.vozActiva) { si -> cambiar { it.copy(vozActiva = si) } }
        AnimatedVisibility(opciones.vozActiva) {
            Column {
                Interruptor("Comentarios", "Si van muy rápido, lee los más nuevos.", v.leerComentarios) { si -> voz { it.copy(leerComentarios = si) } }
                AnimatedVisibility(v.leerComentarios) { ALosQueLee(v, ::voz) }
                Interruptor("Regalos", "Se adelantan a los comentarios.", v.leerRegalos) { si -> voz { it.copy(leerRegalos = si) } }
                AnimatedVisibility(v.leerRegalos) { Cantidad(v.regaloDesde.toLong(), "Decir regalos desde estas monedas", 1L..1_000_000L) { n -> voz { it.copy(regaloDesde = n.toInt()) } } }
                Interruptor("Dar las gracias", "Agradece cada regalo por ti.", v.agradecer) { si -> voz { it.copy(agradecer = si) } }
                Interruptor("Seguidores nuevos", null, v.leerSeguidores) { si -> voz { it.copy(leerSeguidores = si) } }
                Interruptor("Quién entra", "En lives grandes habla mucho.", v.leerEntradas) { si -> voz { it.copy(leerEntradas = si) } }
                Interruptor("Saltar lo repetido", "Si alguien manda lo mismo muchas veces, la voz lo dice una sola. En el chat sale todo.", v.saltarRepetidos) { si -> voz { it.copy(saltarRepetidos = si) } }
            }
        }
    }

    Seccion("Malas palabras") {
        Interruptor("Filtrar insultos", "La voz salta esos comentarios y el chat los tapa. Trae insultos de 14 idiomas.", v.filtrar) { si -> voz { it.copy(filtrar = si) } }
        if (v.filtrar) {
            var texto by rememberSaveable { mutableStateOf(v.palabras.joinToString(", ")) }
            Campo(texto, { t ->
                texto = t
                voz { o -> o.copy(palabras = t.split(',', '\n').map { it.trim() }.filter { it.isNotEmpty() }) }
            }, "Otras palabras o frases, separadas por comas", KeyboardOptions(imeAction = ImeAction.Done))
            Interruptor("En todos los idiomas", "Busca cómo se dicen tus palabras en otros 14 idiomas y también las bloquea.", v.enTodos) { si -> voz { it.copy(enTodos = si) } }
            if (v.enTodos && v.palabras.isNotEmpty()) {
                if (v.porBuscar.isNotEmpty()) Explica("Buscando: ${v.porBuscar.joinToString(", ")}. Necesita internet.")
                v.palabras.forEach { p -> v.variantes[p]?.takeIf { it.isNotEmpty() }?.let { Explica("$p: ${it.joinToString(", ")}") } }
            }
        }
    }
}

/** A quién le lee los comentarios: a todos, a quien sigue o a quien donó. */
@Composable
private fun ALosQueLee(v: OpcionesVoz, voz: ((OpcionesVoz) -> OpcionesVoz) -> Unit) = Column(Modifier.padding(bottom = 12.dp), Arrangement.spacedBy(8.dp)) {
    Text("A quién le lee los comentarios", style = MaterialTheme.typography.titleMedium)
    Fichas { for (q in AQuien.entries) Ficha(q.nombre, v.aQuien == q) { voz { it.copy(aQuien = q) } } }
    if (v.aQuien == AQuien.DONARON || v.aQuien == AQuien.AMBOS) Cantidad(v.donaDesde.toLong(), "Desde cuántas monedas donadas", 1L..1_000_000L) { n -> voz { it.copy(donaDesde = n.toInt()) } }
    if (v.aQuien != AQuien.TODOS) Explica("A los demás no les lee, pero sus mensajes salen en el chat. A ti y a tus moderadores les lee siempre.")
}

/** La voz de España no viene en la app: se baja una sola vez. Mientras llega, lee la mexicana. */
@Composable
private fun LaBaja() {
    val app = LocalContext.current.applicationContext as? app.lectorlive.LectorApp ?: return
    LaunchedEffect(Unit) { MotorVoz.pedir(app) }
    val va by MotorVoz.bajada.collectAsState()
    when (val b = va) {
        is MotorVoz.Bajada.Va -> Explica("Bajando la voz de España: ${b.parte} %. Son 23 MB, una sola vez. Mientras tanto lee la de México.")
        is MotorVoz.Bajada.Fallo -> { Explica("No se pudo bajar la voz de España. Mientras tanto lee la de México."); BotonFino("Intentar otra vez", Icons.Rounded.Refresh, Modifier.fillMaxWidth()) { MotorVoz.pedir(app) } }
        else -> Unit
    }
}

@Composable
private fun ColumnScope.Chat(opciones: Opciones, encima: Boolean, traduce: Boolean, cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, demo: () -> Unit, olvidarSitios: () -> Unit) {
    if (traduce) {
        Seccion("Traductor") {
        Interruptor("Traducir comentarios", "Lo que escriban en otro idioma sale también en español. Todo pasa dentro del teléfono.", opciones.traducir) { si -> cambiar { it.copy(traducir = si) } }
        AnimatedVisibility(opciones.traducir) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Interruptor("La voz dice la traducción", "Apagado, lee el comentario original.", opciones.voz.leerTraduccion) { si -> cambiar { it.copy(voz = it.voz.copy(leerTraduccion = si)) } }
                Explica("Qué idiomas se traducen. Los que no elijas se quedan como los escribieron.")
                Fichas {
                    Ficha("Todos", opciones.idiomas.isEmpty()) { cambiar { it.copy(idiomas = emptySet()) } }
                    for ((k, nombre) in Traductor.IDIOMAS) Ficha(nombre, k in opciones.idiomas) { cambiar { it.copy(idiomas = if (k in it.idiomas) it.idiomas - k else it.idiomas + k) } }
                }
                Explica("La primera vez que aparece un idioma se baja su diccionario, de unos 30 MB. Desde entonces funciona sin internet.")
            }
        }
        }
    }

    Seccion("El chat sobre tu juego", true) {
        // Mitad clara y mitad oscura: así se comprueba que se lee en cualquier juego.
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp))) {
            Row(Modifier.matchParentSize()) {
                Box(Modifier.weight(1f).fillMaxHeight().background(Color.White))
                Box(Modifier.weight(1f).fillMaxHeight().background(Color.Black))
            }
            Column(
                Modifier.align(Alignment.Center).padding(16.dp).clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF1F1417).copy(alpha = opciones.opacidad)).padding(12.dp, 9.dp)
            ) {
                Text("Sofía", color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, fontSize = opciones.tamanoTexto.sp)
                Text("Así se verá en claro y en oscuro", color = Color(0xFFEAD9CB), style = MaterialTheme.typography.bodyMedium, fontSize = opciones.tamanoTexto.sp)
            }
        }
        Ajuste("Tamaño de letra", "${opciones.tamanoTexto.roundToInt()}", opciones.tamanoTexto, 10f..20f, 9) { n -> cambiar { it.copy(tamanoTexto = n) } }
        Ajuste("Fondo", "${(opciones.opacidad * 100).roundToInt()} %", opciones.opacidad, .45f..1f) { n -> cambiar { it.copy(opacidad = n) } }
        Interruptor("Vibrar con los regalos", null, opciones.vibrar) { si -> cambiar { it.copy(vibrar = si) } }
        BotonGordo(if (encima) "Ver demostración" else "Dar permiso", icono = Icons.Rounded.PlayArrow, alTocar = if (encima) demo else pedirEncima)
    }

    Seccion("Personas en silencio") {
        Explica("Toca a alguien en el chat flotante para silenciarlo, o escribe aquí su usuario. No lo verás ni lo oirás; sus regalos siguen contando.")
        var callar by rememberSaveable { mutableStateOf("") }
        val quien = Silencio.limpio(callar)
        Campo(callar, { callar = it }, "Usuario que quieres silenciar", KeyboardOptions(KeyboardCapitalization.None, false, KeyboardType.Uri, ImeAction.Done), prefijo = if (callar.startsWith("@")) null else "@")
        if (callar.isNotBlank()) BotonFino(if (quien == null) "Escribe un usuario sin espacios" else "Silenciar a @$quien", Icons.AutoMirrored.Rounded.VolumeOff, Modifier.fillMaxWidth()) {
            if (quien != null) { cambiar { it.copy(silenciados = Silencio.con(it.silenciados, quien)) }; callar = "" }
        }
        opciones.silenciados.forEach { u -> BotonFino("Quitar el silencio a @$u", Icons.Rounded.Close, Modifier.fillMaxWidth()) { cambiar { it.copy(silenciados = it.silenciados - u) } } }
    }

    Seccion("Acomoda los bloques") {
        Interruptor("Posición fija", "Nada se mueve aunque lo arrastres.", opciones.posicionFija) { si -> cambiar { it.copy(posicionFija = si) } }
        Interruptor("Regalos aparte", "En su propio bloque, fuera del chat.", opciones.regalosAparte) { si -> cambiar { it.copy(regalosAparte = si) } }
        Ajuste("Letra de los regalos", "${(opciones.letraRegalos * 100).roundToInt()} %", opciones.letraRegalos, .8f..1.8f, 9) { n -> cambiar { it.copy(letraRegalos = n) } }
        Interruptor("Ranking aparte", "Siempre a la vista, junto al chat.", opciones.rankingAparte) { si -> cambiar { it.copy(rankingAparte = si) } }
        if (opciones.rankingAparte) Ajuste("Letra del ranking", "${opciones.letraRanking.roundToInt()}", opciones.letraRanking, 10f..22f, 11) { n -> cambiar { it.copy(letraRanking = n) } }
        Explica("Arrastra cada bloque a donde quieras y agrándalo desde su esquina. Se guarda un sitio para el teléfono de pie y otro para acostado. Cuando te guste, enciende «Posición fija».")
        BotonFino("Volver a los sitios originales", Icons.Rounded.Refresh, Modifier.fillMaxWidth(), olvidarSitios)
    }

    Seccion("Cómo se usa") {
        Explica("Toca la burbuja para esconder el chat: la voz, los regalos y el juego siguen funcionando. Tócala otra vez para verlo. Arrástrala para moverlo.")
        Explica("El botón de ajustes del chat abre la configuración, la ruleta y tus notas, y cambia el volumen y la letra sin salir de tu juego.")
        Explica("Mantenla presionada para ver el ranking.")
        Explica("Toca el candado para que los toques pasen al juego. Toca la burbuja para soltarlo.")
    }
}
