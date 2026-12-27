package app.lectorlive.ui

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.lectorlive.Locutor
import app.lectorlive.Opciones
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Marcador
import app.lectorlive.nucleo.ModoNombre
import app.lectorlive.nucleo.OpcionesVoz
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Texto
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

enum class Pestana(val nombre: String, val icono: ImageVector) {
    LIVE("Live", Icons.Rounded.Sensors), JUEGO("Juego", Icons.Rounded.Public), RULETA("Ruleta", Icons.Rounded.Casino),
    VOZ("Voz", Icons.Rounded.RecordVoiceOver), MUSICA("Música", Icons.Rounded.MusicNote),
    CHAT("Chat", Icons.Rounded.Forum), CUENTA("Cuenta", Icons.Rounded.Person)
}

private val ejemplo = Persona("1", "luna.k", "★ 𝓛𝓾𝓷𝓪𝓻𝓪 ★")
private const val MENSAJE = "¿qué juegas hoy?"

/** Decide dónde va el planeta y dónde el contenido, en vertical o en horizontal. */
@Composable
private fun Escena(
    protagonista: Boolean, mirar: (Encuadre) -> Unit, barra: (@Composable (horizontal: Boolean) -> Unit)?,
    vitrina: (@Composable () -> Unit)? = null, contenido: @Composable ColumnScope.() -> Unit,
) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val horizontal = maxWidth > maxHeight
    val proporcion = maxHeight / maxWidth
    val alto = minOf(.95f, proporcion * .40f) // hueco del planeta, en anchos de pantalla
    val encuadre = when {
        vitrina != null -> Encuadre(0f, -3f, .2f) // el planeta deja su sitio
        horizontal -> Encuadre(if (barra == null) -.27f else -.205f, 0f, minOf(.18f, proporcion * .40f))
        protagonista -> Encuadre(0f, proporcion * .5f - alto / 2 - .04f, minOf(.39f, alto * .44f))
        else -> Encuadre(.34f, proporcion * .5f - .16f, .30f)
    }
    LaunchedEffect(encuadre) { mirar(encuadre) }

    @Composable
    fun Hoja(modifier: Modifier, forma: RoundedCornerShape, arriba: Dp) = Column(
        modifier.clip(forma).background(Tinta.Hoja.copy(alpha = .95f)).verticalScroll(rememberScrollState())
            .padding(22.dp, arriba, 22.dp, 22.dp),
        Arrangement.spacedBy(10.dp), content = contenido,
    )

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
    acceder: (correo: String, contrasena: String, nueva: Boolean) -> Unit,
) {
    var nueva by rememberSaveable { mutableStateOf(true) }
    var correo by rememberSaveable { mutableStateOf("") }
    var contrasena by remember { mutableStateOf("") }
    val lista = correo.contains('@') && contrasena.length >= 8 && !ocupado
    val ir = { if (lista) acceder(correo, contrasena, nueva) }

    Escena(true, mirar, null) {
        Text(
            "Tú juegas. Tu chat te habla.", Modifier.padding(top = 4.dp).semantics { heading() }, style = MaterialTheme.typography.displaySmall,
        )
        Explica(if (nueva) "Crea tu cuenta y el administrador la aprobará. Usa una contraseña distinta a la de TikTok." else "Entra con el correo que registraste aquí.")
        Campo(correo, { correo = it }, "Correo", KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
        Campo(
            contrasena, { contrasena = it }, if (nueva) "Contraseña, 8 o más caracteres" else "Contraseña",
            KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), true, KeyboardActions { ir() },
        )
        aviso?.let { Aviso(it) }
        BotonGordo(if (ocupado) "Un momento…" else if (nueva) "Crear cuenta" else "Entrar", lista) { ir() }
        BotonFino(if (nueva) "Ya tengo cuenta" else "Crear una cuenta nueva", modifier = Modifier.fillMaxWidth()) { nueva = !nueva }
        BotonFino(if (encima) "Ver demostración" else "Dar permiso y ver demostración", Icons.Rounded.PlayArrow, Modifier.fillMaxWidth()) {
            if (encima) demo() else pedirEncima()
        }
    }
}

@Composable
fun PantallaInicio(
    opciones: Opciones, live: EstadoLive, cuenta: Estado?, correo: String, aviso: String?, avisoVoz: String?, encima: Boolean, ocupado: Boolean,
    cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, conectar: (String) -> Unit, desconectar: () -> Unit,
    demo: () -> Unit, comprobar: () -> Unit, escuchar: (String) -> Unit, salir: () -> Unit, mirar: (Encuadre) -> Unit,
    partida: Marcador = Marcador(), abrirJuego: () -> Unit = {}, donadores: () -> List<String> = { emptyList() }, alCambiar: (Pestana) -> Unit = {},
    musica: ListaMusica = ListaMusica(), avisoMusica: String? = null, mando: MandoMusica = MandoMusica(),
    permisoUso: Boolean = false, pedirUso: () -> Unit = {}, olvidarSitios: () -> Unit = {},
) {
    var pestana by rememberSaveable { mutableStateOf(Pestana.LIVE) }
    LaunchedEffect(pestana) { alCambiar(pestana) }
    val giro = remember { GiroRuleta() }
    val alcance = rememberCoroutineScope()
    var grande by remember { mutableStateOf(false) }
    val girar: () -> Unit = { grande = true; alcance.launch { giro.girar(opciones.ruleta) { escuchar("Salió $it") } } }
    val vitrina = @Composable { Ruleta(opciones.ruleta, giro, alTocar = girar) }
    Escena(
        pestana == Pestana.LIVE || pestana == Pestana.JUEGO || pestana == Pestana.RULETA, mirar, { Barra(it, pestana) { p -> pestana = p } },
        if (pestana == Pestana.RULETA && !grande) vitrina else if (pestana == Pestana.RULETA) ({}) else null,
    ) {
        when (pestana) {
            Pestana.LIVE -> Live(opciones, live, cuenta, correo, aviso, encima, ocupado, cambiar, pedirEncima, conectar, desconectar, demo, comprobar)
            Pestana.JUEGO -> AjustesJuego(opciones.juego, partida.activo, { j -> cambiar { it.copy(juego = j) } }, abrirJuego, escuchar)
            Pestana.RULETA -> AjustesRuleta(opciones.ruleta, { r -> cambiar { it.copy(ruleta = r) } }, donadores, girar)
            Pestana.VOZ -> Voz(opciones, avisoVoz, cambiar, escuchar)
            Pestana.MUSICA -> MusicaPropia(opciones, musica, avisoMusica, cambiar, mando)
            Pestana.CHAT -> { Chat(opciones, encima, cambiar, pedirEncima, demo, olvidarSitios); AjustesCortina(opciones, permisoUso, cambiar, pedirUso) }
            Pestana.CUENTA -> {
                Titulo("Tu cuenta")
                Text(correo, style = MaterialTheme.typography.bodyLarge)
                Titulo("Tamaño de letra de la app")
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
                    for ((nombre, n) in listOf("Pequeña" to .9f, "Normal" to 1f, "Grande" to 1.25f)) Eleccion(nombre, "Aa", opciones.letra == n) { cambiar { it.copy(letra = n) } }
                }
                Explica("Solo cambia esta app. La letra y el zoom del teléfono no la afectan.")
                Explica("Esta cuenta guarda su propio @ de TikTok. Si entras con otra, tendrá el suyo.")
                BotonFino("Cerrar sesión", Icons.AutoMirrored.Rounded.Logout, Modifier.fillMaxWidth(), salir)
            }
        }
    }
    if (grande) RuletaGrande(opciones.ruleta, giro, girar, { s -> cambiar { it.copy(ruleta = it.ruleta - s) }; giro.salio = null }) { grande = false; giro.salio = null }
}

@Composable
private fun Barra(horizontal: Boolean, actual: Pestana, elegir: (Pestana) -> Unit) = BoxWithConstraints {
    // Siete pestañas tienen que caber siempre: en pantallas pequeñas se encogen en vez de cortarse.
    val justo = if (horizontal) maxHeight < 380.dp else maxWidth < 380.dp
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 1f)) { Pestanas(horizontal, justo, actual, elegir) }
}

@Composable
private fun Pestanas(horizontal: Boolean, justo: Boolean, actual: Pestana, elegir: (Pestana) -> Unit) {
    val piezas = @Composable { m: Modifier ->
        Pestana.entries.forEach { p ->
            val si = p == actual
            Column(
                m.clip(RoundedCornerShape(18.dp)).background(if (si) Tinta.Sol else Color.Transparent)
                    .selectable(si, role = Role.Tab) { elegir(p) }.testTag("pestaña ${p.nombre}").padding(if (justo) 0.dp else 3.dp, if (!horizontal) 7.dp else if (justo) 2.dp else 4.dp),
                Arrangement.Center, Alignment.CenterHorizontally,
            ) {
                Icon(p.icono, null, Modifier.size(if (justo && horizontal) 20.dp else 24.dp), if (si) Tinta.Espacio else Tinta.Niebla)
                Text(p.nombre, color = if (si) Tinta.Espacio else Tinta.Niebla, style = MaterialTheme.typography.labelMedium, maxLines = 1, softWrap = false,
                    fontSize = if (justo) 11.sp else 12.sp, lineHeight = if (justo) 13.sp else 16.sp)
            }
        }
    }
    if (horizontal) Column(
        Modifier.padding(10.dp).fillMaxHeight().clip(RoundedCornerShape(26.dp)).background(Tinta.Hoja.copy(alpha = .95f)).padding(7.dp).selectableGroup(),
        Arrangement.SpaceEvenly, Alignment.CenterHorizontally,
    ) { piezas(Modifier.width(62.dp).weight(1f, false)) }
    else Row(Modifier.fillMaxWidth().background(Tinta.Hoja).padding(if (justo) 4.dp else 10.dp, 7.dp).selectableGroup(), Arrangement.spacedBy(if (justo) 0.dp else 3.dp)) { piezas(Modifier.weight(1f)) }
}

@Composable
private fun ColumnScope.Live(
    opciones: Opciones, live: EstadoLive, cuenta: Estado?, correo: String, aviso: String?, encima: Boolean, ocupado: Boolean,
    cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, conectar: (String) -> Unit, desconectar: () -> Unit,
    demo: () -> Unit, comprobar: () -> Unit,
) {
    @Composable fun Cabeza(t: String) = Text(t, Modifier.semantics { heading() }, style = MaterialTheme.typography.displaySmall)
    val verDemo = @Composable { BotonFino("Ver demostración", Icons.Rounded.PlayArrow, Modifier.fillMaxWidth(), demo) }
    aviso?.let { Aviso(it) }
    when {
        live is EstadoLive.Conectado -> {
            Cabeza("Leyendo a @${live.usuario}")
            Explica("Ya puedes abrir tu juego. El chat se queda encima.")
            BotonGordo("Desconectar", icono = Icons.Rounded.Stop, alTocar = desconectar)
        }
        live is EstadoLive.Conectando -> {
            Cabeza("Conectando…")
            Explica(live.motivo?.let { "$it. Lo intentamos otra vez solos." } ?: "Suele tardar unos segundos.")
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
        cuenta == Estado.PENDIENTE -> {
            Cabeza("Falta la aprobación")
            Explica("El administrador tiene que aprobar $correo. Mientras, prueba la demostración.")
            BotonGordo(if (ocupado) "Comprobando…" else "Comprobar otra vez", !ocupado, alTocar = comprobar)
            if (encima) verDemo()
        }
        !encima -> {
            Cabeza("Un permiso más")
            Explica("Para que el chat flote sobre tu juego, busca Lector Live en la lista, actívalo y vuelve aquí.")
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

    Titulo("Cómo dice los nombres")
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
    Ajuste("Velocidad", when {
        opciones.velocidad < .95f -> "Lenta"; opciones.velocidad < 1.25f -> "Normal"; opciones.velocidad < 1.65f -> "Rápida"; else -> "Muy rápida"
    }, opciones.velocidad, .7f..2f) { n -> cambiar { it.copy(velocidad = n) } }
    Ajuste("Volumen", "${(opciones.volumen * 100).roundToInt()} %", opciones.volumen, .1f..1f) { n -> cambiar { it.copy(volumen = n) } }

    Titulo("Qué te lee")
    Interruptor("Voz encendida", null, opciones.vozActiva) { si -> cambiar { it.copy(vozActiva = si) } }
    AnimatedVisibility(opciones.vozActiva) {
        Column {
            Interruptor("Comentarios", "Si van muy rápido, lee los más nuevos.", v.leerComentarios) { si -> voz { it.copy(leerComentarios = si) } }
            Interruptor("Regalos", "Se adelantan a los comentarios.", v.leerRegalos) { si -> voz { it.copy(leerRegalos = si) } }
            Interruptor("Dar las gracias", "Agradece cada regalo por ti.", v.agradecer) { si -> voz { it.copy(agradecer = si) } }
            Interruptor("Seguidores nuevos", null, v.leerSeguidores) { si -> voz { it.copy(leerSeguidores = si) } }
            Interruptor("Quién entra", "En lives grandes habla mucho.", v.leerEntradas) { si -> voz { it.copy(leerEntradas = si) } }
        }
    }

    Titulo("Malas palabras")
    Interruptor("Filtrar insultos", "La voz salta esos comentarios y el chat los tapa. Español, inglés, portugués, francés e italiano.", v.filtrar) { si -> voz { it.copy(filtrar = si) } }
    if (v.filtrar) {
        var texto by rememberSaveable { mutableStateOf(v.palabras.joinToString(", ")) }
        Campo(texto, { t ->
            texto = t
            voz { o -> o.copy(palabras = t.split(',', '\n').map { it.trim() }.filter { it.isNotEmpty() }) }
        }, "Otras palabras, separadas por comas", KeyboardOptions(imeAction = ImeAction.Done))
    }
}

@Composable
private fun ColumnScope.Chat(opciones: Opciones, encima: Boolean, cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, demo: () -> Unit, olvidarSitios: () -> Unit) {
    Titulo("El chat sobre tu juego")
    // Mitad clara y mitad oscura: así se comprueba que se lee en cualquier juego.
    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp))) {
        Row(Modifier.matchParentSize()) {
            Box(Modifier.weight(1f).fillMaxHeight().background(Color.White))
            Box(Modifier.weight(1f).fillMaxHeight().background(Color.Black))
        }
        Column(
            Modifier.align(Alignment.Center).padding(16.dp).clip(RoundedCornerShape(12.dp))
                .background(Color(0xFF23262D).copy(alpha = opciones.opacidad)).padding(12.dp, 9.dp)
        ) {
            Text("Sofía", color = Color.White, style = MaterialTheme.typography.titleMedium, fontSize = opciones.tamanoTexto.sp)
            Text("Así se verá en claro y en oscuro", color = Color(0xFFE4E6EB), style = MaterialTheme.typography.bodyMedium, fontSize = opciones.tamanoTexto.sp)
        }
    }
    Ajuste("Tamaño de letra", "${opciones.tamanoTexto.roundToInt()}", opciones.tamanoTexto, 10f..20f, 9) { n -> cambiar { it.copy(tamanoTexto = n) } }
    Ajuste("Fondo", "${(opciones.opacidad * 100).roundToInt()} %", opciones.opacidad, .45f..1f) { n -> cambiar { it.copy(opacidad = n) } }
    Interruptor("Vibrar con los regalos", null, opciones.vibrar) { si -> cambiar { it.copy(vibrar = si) } }
    BotonGordo(if (encima) "Ver demostración" else "Dar permiso", icono = Icons.Rounded.PlayArrow, alTocar = if (encima) demo else pedirEncima)

    Titulo("Acomoda los bloques")
    Interruptor("Posición fija", "Nada se mueve aunque lo arrastres.", opciones.posicionFija) { si -> cambiar { it.copy(posicionFija = si) } }
    Interruptor("Regalos aparte", "En su propio bloque, fuera del chat.", opciones.regalosAparte) { si -> cambiar { it.copy(regalosAparte = si) } }
    Ajuste("Letra de los regalos", "${(opciones.letraRegalos * 100).roundToInt()} %", opciones.letraRegalos, .8f..1.8f, 9) { n -> cambiar { it.copy(letraRegalos = n) } }
    Interruptor("Ranking aparte", "Siempre a la vista, junto al chat.", opciones.rankingAparte) { si -> cambiar { it.copy(rankingAparte = si) } }
    if (opciones.rankingAparte) Ajuste("Letra del ranking", "${opciones.letraRanking.roundToInt()}", opciones.letraRanking, 10f..22f, 11) { n -> cambiar { it.copy(letraRanking = n) } }
    Explica("Arrastra cada bloque a donde quieras y agrándalo desde su esquina. Se guarda un sitio para el teléfono de pie y otro para acostado. Cuando te guste, enciende «Posición fija».")
    BotonFino("Volver a los sitios originales", Icons.Rounded.Refresh, Modifier.fillMaxWidth(), olvidarSitios)

    Titulo("Cómo se usa")
    Explica("Toca la burbuja para esconder el chat: la voz, los regalos y el juego siguen funcionando. Tócala otra vez para verlo. Arrástrala para moverlo.")
    Explica("El botón de ajustes del chat cambia el volumen, la letra y la posición fija sin salir de tu juego.")
    Explica("Mantenla presionada para ver el ranking.")
    Explica("Toca el candado para que los toques pasen al juego. Toca la burbuja para soltarlo.")
}
