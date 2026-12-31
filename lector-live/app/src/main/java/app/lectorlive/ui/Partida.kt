package app.lectorlive.ui

import android.graphics.BitmapFactory
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.Canvas
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import app.lectorlive.nucleo.Bloque
import app.lectorlive.nucleo.Equipo
import app.lectorlive.nucleo.Escalon
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Marcador
import app.lectorlive.nucleo.Modo
import app.lectorlive.nucleo.OpcionesJuego
import app.lectorlive.nucleo.Donador
import app.lectorlive.R
import androidx.compose.ui.res.painterResource
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Puntos
import app.lectorlive.nucleo.Ritmo
import app.lectorlive.nucleo.Sitio
import app.lectorlive.nucleo.Sitios
import androidx.core.graphics.scale
import kotlinx.coroutines.delay
import kotlin.math.roundToInt
import kotlin.random.Random

private val Equipo.tinta get() = Color(color.ushr(8) or (0xFF shl 24))

@Composable
private fun silueta(codigo: String): ImageBitmap {
    val c = LocalContext.current
    return remember(codigo) { c.assets.open("paises/$codigo.png").use { BitmapFactory.decodeStream(it) }.scale(112, 112).asImageBitmap() }
}

@Composable
private fun Numero(e: Equipo, lado: Int) = Box(Modifier.size(lado.dp).clip(RoundedCornerShape((lado * .3f).dp)).background(e.tinta), Alignment.Center) {
    Text("${e.numero}", color = Tinta.Espacio, fontFamily = Titular, fontSize = (lado * .62f).sp, lineHeight = (lado * .7f).sp)
}

/** Pestaña para elegir el mundo, los países y explicar el juego. */
@Composable
fun ColumnScope.AjustesJuego(o: OpcionesJuego, activo: Boolean, cambiar: (OpcionesJuego) -> Unit, abrir: () -> Unit, escuchar: (String) -> Unit, abrirLive: (JuegoLive) -> Unit = {},
    sitios: Map<String, Sitio> = emptyMap(), acomodar: (Map<String, Sitio>) -> Unit = {},
) {
    var cambiando by remember { mutableStateOf<Int?>(null) }
    Titulo("Juegos con tu chat")
    // De dos en dos; el que queda solo ocupa toda la fila, más bajito.
    for (juntos in listOf(listOf(JuegoLive.PESCA, JuegoLive.NAVE), listOf(JuegoLive.PORTERO, JuegoLive.MINA), listOf(JuegoLive.BICHOS, JuegoLive.COCINA), listOf(JuegoLive.SUPER, JuegoLive.PARED), listOf(JuegoLive.GATO, JuegoLive.BRINCOS), listOf(JuegoLive.ZOMBIS, JuegoLive.ESCAPE), listOf(JuegoLive.POLLO, JuegoLive.ARENA), listOf(JuegoLive.GUERRA))) Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max), Arrangement.spacedBy(8.dp)) {
        for (j in juntos) Column(
            Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(18.dp)).background(Tinta.Relleno).clickable(role = Role.Button) { abrirLive(j) }, Arrangement.spacedBy(3.dp),
        ) {
            Image(painterResource(when (j) { JuegoLive.PESCA -> R.drawable.juego_pesca; JuegoLive.NAVE -> R.drawable.juego_nave; JuegoLive.PORTERO -> R.drawable.juego_portero; JuegoLive.MINA -> R.drawable.juego_mina; JuegoLive.SUPER -> R.drawable.juego_super; JuegoLive.PARED -> R.drawable.juego_pared; JuegoLive.GATO -> R.drawable.juego_gato; JuegoLive.BRINCOS -> R.drawable.juego_brincos; JuegoLive.BICHOS -> R.drawable.juego_bichos; JuegoLive.COCINA -> R.drawable.juego_cocina; JuegoLive.ZOMBIS -> R.drawable.juego_zombis; JuegoLive.ESCAPE -> R.drawable.juego_escape; JuegoLive.ARENA -> R.drawable.juego_arena; JuegoLive.GUERRA -> R.drawable.juego_guerra; JuegoLive.POLLO -> R.drawable.juego_pollo }), null, Modifier.fillMaxWidth().aspectRatio(if (juntos.size > 1) 1.6f else 2.6f), contentScale = androidx.compose.ui.layout.ContentScale.Crop)
            Text(j.nombre, Modifier.padding(horizontal = 12.dp), color = Tinta.Sol, style = MaterialTheme.typography.headlineSmall)
            Text(j.detalle, Modifier.padding(12.dp, 0.dp, 12.dp, 12.dp), style = MaterialTheme.typography.bodyMedium)
        }
    }
    Titulo("Conquista con tu chat")
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
        Eleccion("Nueve colores", "Planeta", o.modo == Modo.COLORES) { cambiar(o.copy(modo = Modo.COLORES)) }
        Eleccion("Nueve países", "Luna", o.modo == Modo.PAISES) { cambiar(o.copy(modo = Modo.PAISES)) }
    }
    BotonGordo(if (activo) "Volver al juego" else "Abrir juego", icono = Icons.Rounded.PlayArrow, alTocar = abrir)

    Seccion(if (o.modo == Modo.PAISES) "Los nueve países" else "Los nueve colores") {
        if (o.modo == Modo.PAISES) Explica("Toca uno para cambiarlo. Al cambiar, la luna empieza de cero.")
        Juego.equipos(o).chunked(3).forEach { fila ->
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max), Arrangement.spacedBy(8.dp)) {
                fila.forEach { e ->
                    Column(
                        Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(16.dp)).background(Tinta.Relleno)
                            .then(if (e.codigo == null) Modifier else Modifier.clickable(role = Role.Button) { cambiando = e.numero - 1 }).padding(8.dp),
                        Arrangement.spacedBy(5.dp), Alignment.CenterHorizontally,
                    ) {
                        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) {
                            Numero(e, 30)
                            e.codigo?.let { Image(silueta(it), null, Modifier.size(42.dp)) }
                        }
                        Text(e.nombre, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
                    }
                }
            }
        }
    }

    Seccion("Cuánto pinta cada moneda") {
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
            Ritmo.entries.forEach { r ->
                Eleccion("${(.1f / r.porMoneda).roundToInt() * 10} monedas para llenarlo", r.nombre, o.llenar == 0 && o.ritmo == r) { cambiar(o.copy(ritmo = r, llenar = 0)) }
            }
        }
        Cantidad(o.llenar.takeIf { it > 0 }?.toLong(), "O escribe cuántas monedas hacen falta para llenarlo", 0L..1_000_000L) { cambiar(o.copy(llenar = it.toInt())) }
    }

    MonedasYNaves(o, cambiar)
    Tamanos(o, cambiar, sitios, acomodar)

    Seccion("Duración de la ronda") {
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
            listOf(5, 10, 20, 0).forEach { n ->
                Eleccion(if (n == 0) "hasta llenarlo" else "minutos", if (n == 0) "Libre" else "$n", o.minutos == n) { cambiar(o.copy(minutos = n)) }
            }
        }
        Explica("Al acabar el tiempo gana quien más terreno tenga y empieza otra ronda. Cada quien sigue en su equipo.")
        Interruptor("Sonido de láseres y choques", null, o.sonido) { si -> cambiar(o.copy(sonido = si)) }
    }

    Seccion("Léelo en tu live") {
        val texto = Juego.explicacion(o)
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno).padding(16.dp, 14.dp), Arrangement.spacedBy(10.dp)) {
            texto.forEach { Text(it, style = MaterialTheme.typography.bodyLarge) }
        }
        BotonFino("Que lo diga la voz", Icons.AutoMirrored.Rounded.VolumeUp, Modifier.fillMaxWidth()) { escuchar(texto.joinToString(" ")) }
        Explica("TikTok no avisa cuando alguien se va. Al volver a entrar llega el aviso, y ahí se le permite elegir de nuevo. En lives muy grandes TikTok no manda todos los avisos de entrada.")

        cambiando?.let { i ->
            Dialog({ cambiando = null }) { ConLetra {
                Column(Modifier.clip(RoundedCornerShape(26.dp)).background(Tinta.Hoja).padding(18.dp)) {
                    Text("País número ${i + 1}", style = MaterialTheme.typography.headlineSmall)
                    Column(Modifier.padding(top = 10.dp).verticalScroll(rememberScrollState())) {
                        Juego.PAISES.filter { it.codigo !in o.paises || it.codigo == o.paises[i] }.forEach { p ->
                            val si = p.codigo == o.paises[i]
                            Row(
                                Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (si) Tinta.Relleno else Color.Transparent)
                                    .selectable(si, role = Role.RadioButton) {
                                        if (!si) cambiar(o.copy(paises = o.paises.toMutableList().also { it[i] = p.codigo!! }))
                                        cambiando = null
                                    }.padding(8.dp, 5.dp),
                                Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
                            ) {
                                Image(silueta(p.codigo!!), null, Modifier.size(44.dp))
                                Text(p.nombre, style = MaterialTheme.typography.titleMedium)
                            }
                        }
                    }
                }
            } }
        }
    }
}

/** Un número que se escribe. Vacío vale [rango] desde abajo; mientras se escribe no se corrige nada. */
@Composable
internal fun Cantidad(valor: Long?, nombre: String, rango: LongRange, poner: (Long) -> Unit) {
    var texto by remember { mutableStateOf(valor?.toString().orEmpty()) }
    // Si cambia por otro lado, se ve; si es lo mismo que se está escribiendo, no se toca.
    LaunchedEffect(valor) { if ((texto.toLongOrNull() ?: rango.first) != (valor ?: rango.first)) texto = valor?.toString().orEmpty() }
    Campo(texto, { t -> texto = t.filter(Char::isDigit).take(7); poner((texto.toLongOrNull() ?: rango.first).coerceIn(rango)) }, nombre, KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done))
}

/** Qué manda cada regalo: desde cuántas monedas, cuántas veces y si son naves o meteoritos. */
@Composable
private fun MonedasYNaves(o: OpcionesJuego, cambiar: (OpcionesJuego) -> Unit) = Seccion("Monedas y ataques de cada regalo") {
    // Se escribe sobre una copia: solo se guarda ordenado, y así las filas no saltan bajo el dedo.
    var filas by remember { mutableStateOf(o.escalones) }
    LaunchedEffect(o.escalones) { if (Juego.ordenar(filas) != o.escalones) filas = o.escalones }
    fun poner(l: List<Escalon>) { filas = l; cambiar(o.copy(escalones = Juego.ordenar(l))) }
    Explica("Un regalo manda lo del último renglón que alcance. Más monedas siempre pintan más.")
    filas.forEachIndexed { i, a ->
        key(i, filas.size) { Tarjeta {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { Cantidad(a.monedas, "Desde estas monedas", 1L..Juego.MAS_MONEDAS) { n -> poner(filas.toMutableList().also { it[i] = a.copy(monedas = n) }) } }
                if (filas.size > 1) Redondo(Icons.Rounded.Close, "Quitar lo de ${a.monedas} monedas") { poner(filas.filterIndexed { k, _ -> k != i }) }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Salen", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                Redondo(Icons.Rounded.Remove, "Menos ataques") { poner(filas.toMutableList().also { it[i] = a.copy(veces = maxOf(1, a.veces - 1)) }) }
                Text("${a.veces}", Modifier.width(40.dp), color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
                Redondo(Icons.Rounded.Add, "Más ataques") { poner(filas.toMutableList().also { it[i] = a.copy(veces = minOf(Juego.MAS_VECES, a.veces + 1)) }) }
            }
            Fichas {
                Ficha("Naves", !a.roca) { poner(filas.toMutableList().also { it[i] = a.copy(roca = false) }) }
                Ficha("Meteoritos", a.roca) { poner(filas.toMutableList().also { it[i] = a.copy(roca = true) }) }
            }
        } }
    }
    if (filas.size < 6) BotonFino("Añadir otra cantidad", Icons.Rounded.Add, Modifier.fillMaxWidth()) { poner(filas + Escalon(minOf(Juego.MAS_MONEDAS, filas.maxOf { it.monedas } * 2), 5, true)) }
    Cantidad(o.taps.toLong(), "Toques a la pantalla para un ataque gratis (0, nunca)", 0L..10_000L) { cambiar(o.copy(taps = it.toInt())) }
    Cantidad(o.porSeguir.toLong(), "Seguirte vale como estas monedas (0, nada)", 0L..10_000L) { cambiar(o.copy(porSeguir = it.toInt())) }
    if (o.escalones != Juego.ESCALONES || o.taps != 50 || o.porSeguir != 5) BotonFino("Volver a lo original", Icons.Rounded.Refresh, Modifier.fillMaxWidth()) { filas = Juego.ESCALONES; cambiar(o.copy(escalones = Juego.ESCALONES, taps = 50, porSeguir = 5)) }
}

/** Achicar o agrandar lo que se ve. Lo mismo está dentro del juego, en «Acomodar los bloques». */
@Composable
private fun Tamanos(o: OpcionesJuego, cambiar: (OpcionesJuego) -> Unit, sitios: Map<String, Sitio>, acomodar: (Map<String, Sitio>) -> Unit) = Seccion("Tamaño de cada cosa") {
    @Composable fun talla(t: String, v: Float, r: ClosedFloatingPointRange<Float>, f: (Float) -> Unit) = Ajuste(t, "${(v * 100).roundToInt()} %", v, r) { f((it * 20).roundToInt() / 20f) }
    talla("Planeta o luna", o.tallaMundo, Sitios.MUNDO) { cambiar(o.copy(tallaMundo = it)) }
    talla("Naves, rayos y meteoritos", o.tallaNaves, Sitios.NAVES) { cambiar(o.copy(tallaNaves = it)) }
    talla("Nombres de quienes regalan", o.tallaNombres, Sitios.NAVES) { cambiar(o.copy(tallaNombres = it)) }
    for ((t, b) in listOf("Marcador de equipos" to Bloque.MARCADOR, "Mensajes" to Bloque.MENSAJES, "Botones" to Bloque.BOTONES)) {
        // Aquí se cambia parado y acostado a la vez; dentro del juego, cada uno por su lado.
        val claves = listOf(true, false).map { Sitios.clave(b, it) }
        talla(t, sitios[claves[1]]?.tamano ?: 1f, Sitios.TAMANO) { n -> acomodar(sitios + claves.associateWith { (sitios[it] ?: Sitio()).copy(tamano = n) }) }
    }
    Explica("Dentro del juego, el botón de las cuatro flechas deja mover cada bloque y cambiar su tamaño mientras lo ves.")
    if (o.tallaMundo != 1f || o.tallaNaves != 1f || o.tallaNombres != 1f || sitios.values.any { it.tamano != 1f }) BotonFino("Volver al tamaño normal", Icons.Rounded.Refresh, Modifier.fillMaxWidth()) {
        cambiar(o.copy(tallaMundo = 1f, tallaNaves = 1f, tallaNombres = 1f)); acomodar(sitios.mapValues { it.value.copy(tamano = 1f) })
    }
}

/** El juego a pantalla completa. Los toques que no caen en un botón giran el planeta. */
@Composable
fun Partida(
    m: Marcador, conectado: Boolean, mirar: (Encuadre) -> Unit, simular: (Evento) -> Unit, reiniciar: () -> Unit, terminar: () -> Unit,
    reloj: () -> Long, mirarReloj: () -> Unit, explicar: () -> Unit,
    sitios: Map<String, Sitio> = emptyMap(), acomodar: (Map<String, Sitio>) -> Unit = {},
    grande: Boolean = false, agrandar: (Boolean) -> Unit = {}, o: OpcionesJuego = OpcionesJuego(), cambiar: (OpcionesJuego) -> Unit = {}, cerrar: () -> Unit,
) = CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 1f)) {
    PantallaCompleta(grande)
    // El marcador se ajusta solo a la pantalla para que siempre se vean los nueve equipos.
    Tablero(m, conectado, mirar, simular, reiniciar, terminar, reloj, mirarReloj, explicar, sitios, acomodar, grande, agrandar, o, cambiar, cerrar)
}

@Composable
private fun Tablero(
    m: Marcador, conectado: Boolean, mirar: (Encuadre) -> Unit, simular: (Evento) -> Unit, reiniciar: () -> Unit, terminar: () -> Unit,
    reloj: () -> Long, mirarReloj: () -> Unit, explicar: () -> Unit,
    sitios: Map<String, Sitio>, acomodar: (Map<String, Sitio>) -> Unit, grande: Boolean, agrandar: (Boolean) -> Unit, o: OpcionesJuego, cambiar: (OpcionesJuego) -> Unit, cerrar: () -> Unit,
) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val horizontal = maxWidth > maxHeight
    val bajo = maxHeight < 420.dp
    val ancho = maxOf(maxWidth * .35f, 296.dp)
    val fila = (if (horizontal) (maxHeight.value - 122) / 9 else (maxHeight.value * .56f - 108) / 9).toInt().coerceIn(20, if (horizontal) 25 else 32)
    val proporcion = maxHeight / maxWidth
    fun sitio(b: Bloque) = sitios[Sitios.clave(b, horizontal)] ?: Sitio()
    fun poner(b: Bloque, s: Sitio) = acomodar(sitios + (Sitios.clave(b, horizontal) to s))
    var elegido by remember { mutableStateOf<Bloque?>(null) }
    val marcador = sitio(Bloque.MARCADOR)
    // El planeta y lo que nadie haya movido se van al lado que deja libre el marcador.
    val alReves = if (horizontal) (marcador.x ?: 1f) < .5f else (marcador.y ?: 1f) < .5f
    val ocupa = (ancho / maxWidth * marcador.tamano).coerceIn(.2f, .6f)
    // En un teléfono alto cabe el arco de porcentajes por encima de la luna.
    val conArco = !horizontal && !alReves && proporcion > 1.95f
    val encuadre = if (horizontal) Encuadre((ocupa / 2 - .015f) * if (alReves) 1 else -1, -.005f, minOf((1 - ocupa) * .415f, proporcion * .425f))
    else if (conArco) Encuadre(0f, proporcion * .5f - .77f, .31f)
    else Encuadre(0f, (proporcion * .5f - .56f) * if (alReves) -1 else 1, .40f)
    LaunchedEffect(encuadre, o.tallaMundo) { mirar(encuadre.copy(radio = encuadre.radio * o.tallaMundo)) }
    val vista = LocalView.current
    DisposableEffect(Unit) { vista.keepScreenOn = true; onDispose { vista.keepScreenOn = false } }
    BackHandler { if (elegido != null) elegido = null else cerrar() }

    var detalle by remember { mutableStateOf<Int?>(null) }
    var preguntar by remember { mutableStateOf(false) }
    var probando by remember { mutableStateOf(false) }
    if (probando) LaunchedEffect(Unit) { fingir(simular) }
    var quedan by remember { mutableIntStateOf(0) }
    if (m.fin > 0) LaunchedEffect(m.fin) {
        while (true) { quedan = ((m.fin - reloj() + 999) / 1000).toInt().coerceAtLeast(0); if (quedan == 0) mirarReloj(); delay(500) }
    }
    // Sigue sola: quien transmite está jugando a otra cosa.
    if (m.ganador != null && !m.cerrada) LaunchedEffect(Unit) { delay(15_000); reiniciar() }

    Box(Modifier.fillMaxSize().safeDrawingPadding()) {
        // En un teléfono estrecho los siete botones se juntan para que quepan todos.
        // Acostado, lo que ocupa el marcador no cuenta.
        val libre = this@BoxWithConstraints.maxWidth - 16.dp - if (horizontal && marcador.x == null) ancho * marcador.tamano + 10.dp else 0.dp
        val toque = minOf(48.dp, libre / 7).coerceAtLeast(40.dp)
        // Al ganar alguien, la tarjeta manda y los botones se reducen a cerrar.
        val botones = @Composable { Movible(sitio(Bloque.BOTONES), if (!alReves) Alignment.TopStart else if (horizontal) Alignment.TopEnd else Alignment.BottomStart, elegido, Bloque.BOTONES, { elegido = it }, ::poner) { CompositionLocalProvider(LocalToque provides toque) { Row(Modifier.padding(8.dp), Arrangement.spacedBy((libre / 7 - toque).coerceIn(0.dp, 4.dp))) {
            Redondo(Icons.Rounded.Close, "Cerrar juego", cerrar)
            if (m.ganador == null) {
            Redondo(if (grande) Icons.Rounded.FullscreenExit else Icons.Rounded.Fullscreen, if (grande) "Pantalla normal" else "Pantalla grande") { agrandar(!grande) }
            Redondo(Icons.Rounded.OpenWith, "Acomodar los bloques") { elegido = Bloque.MARCADOR }
            Redondo(Icons.AutoMirrored.Rounded.VolumeUp, "Explicar el juego en voz alta", explicar)
            Redondo(Icons.Rounded.Refresh, "Empezar de cero", reiniciar)
            Redondo(Icons.Rounded.EmojiEvents, "Terminar y dar ganador") { preguntar = true }
            if (!conectado) Redondo(if (probando) Icons.Rounded.Stop else Icons.Rounded.PlayArrow, if (probando) "Parar la prueba" else "Probar con gente inventada") { probando = !probando }
            }
        } } } }
        if (conArco && m.ganador == null && elegido == null) Arco(m.puntos, Modifier.align(Alignment.TopCenter).padding(top = 56.dp).fillMaxWidth().height(112.dp))
        Movible(marcador, if (horizontal) Alignment.CenterEnd else Alignment.BottomCenter, elegido, Bloque.MARCADOR, { elegido = it }, ::poner) { Column(
            if (horizontal) Modifier.width(ancho * maxOf(1f, .4f + marcador.letra * .6f)).padding(end = 10.dp)
                .clip(RoundedCornerShape(22.dp)).background(Tinta.Espacio.copy(alpha = .78f)).padding(14.dp, 9.dp)
            else Modifier.width(this@BoxWithConstraints.maxWidth).padding(8.dp).clip(RoundedCornerShape(24.dp)).background(Tinta.Espacio.copy(alpha = .78f)).padding(14.dp, 10.dp),
            Arrangement.spacedBy(if (horizontal) 3.dp else 5.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    if (m.modo == Modo.PAISES) "Elige tu país" else "Elige tu color", Modifier.weight(1f),
                    style = MaterialTheme.typography.headlineSmall, fontSize = if (horizontal) 24.sp else 28.sp,
                )
                if (m.fin > 0) Text("%d:%02d".format(quedan / 60, quedan % 60), color = if (quedan <= 30) Tinta.Rojo else Tinta.Sol, style = MaterialTheme.typography.headlineSmall)
            }
            // En el mismo hueco, por turnos: cómo elegir equipo y qué manda cada cantidad de monedas.
            var turno by remember { mutableIntStateOf(0) }
            LaunchedEffect(Unit) { while (true) { delay(6_000); turno++ } }
            Box(Modifier.fillMaxWidth().padding(bottom = 3.dp).height(if (horizontal) 32.dp else 40.dp), Alignment.CenterStart) {
                if (turno % 2 == 1) Pistas(o.escalones, if (horizontal || this@BoxWithConstraints.maxWidth < 360.dp) 12 else 14) else Text(
                    "Escribe su número en el chat. Para cambiarlo, sal del live y vuelve a entrar.",
                    color = Tinta.Niebla, style = MaterialTheme.typography.bodyMedium,
                    fontSize = if (horizontal) 12.sp else 14.sp, lineHeight = if (horizontal) 15.sp else 19.sp,
                )
            }
            m.puntos.forEach { p -> Box(Modifier.clickable(role = Role.Button, onClickLabel = "Ver quién donó más") { detalle = p.equipo.numero }) { Fila(p, fila) } }
            m.mejorRegalo?.let { MejorRegalo(it, fila) }
        } }
        Movible(sitio(Bloque.MENSAJES), if (horizontal) { if (alReves) Alignment.BottomEnd else Alignment.BottomStart } else if (alReves) Alignment.BottomCenter else Alignment.TopCenter, elegido, Bloque.MENSAJES, { elegido = it }, ::poner) { AnimatedVisibility(
            (m.noticia != null || elegido != null) && m.ganador == null,
            Modifier.padding(10.dp, if (horizontal || sitio(Bloque.MENSAJES).y != null) 8.dp else if (conArco) 160.dp else 62.dp),
            enter = fadeIn(), exit = fadeOut(),
        ) {
            Text(
                m.noticia ?: "Aquí salen los ataques", Modifier.clip(RoundedCornerShape(12.dp)).background(Tinta.Hoja.copy(alpha = .8f)).padding(12.dp, 6.dp),
                style = MaterialTheme.typography.titleMedium, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
        } }
        botones()
        elegido?.takeIf { m.ganador == null }?.let { b ->
            val s = sitio(b)
            Mando(
                b, s, o, cambiar, Modifier.align(if (horizontal) { if (alReves) Alignment.CenterEnd else Alignment.CenterStart } else if (alReves) Alignment.BottomCenter else Alignment.TopCenter)
                    .padding(if (horizontal) 40.dp else 10.dp, if (horizontal) 0.dp else 64.dp),
                { elegido = it }, { poner(b, it) }, { acomodar(sitios.filterKeys { k -> !k.endsWith(if (horizontal) "-h" else "-v") }); cambiar(o.copy(tallaMundo = 1f, tallaNaves = 1f, tallaNombres = 1f)) },
            ) { elegido = null }
        }
        detalle?.let { n -> m.puntos.find { it.equipo.numero == n } }?.let { p -> Dialog({ detalle = null }) { ConLetra {
            Column(Modifier.widthIn(max = 380.dp).clip(RoundedCornerShape(26.dp)).background(Tinta.Hoja).border(3.dp, p.equipo.tinta, RoundedCornerShape(26.dp)).padding(20.dp).verticalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
                Text("${p.equipo.codigo?.let { app.lectorlive.nucleo.Paises.bandera(it) + " " }.orEmpty()}${p.equipo.nombre}", style = MaterialTheme.typography.headlineSmall)
                if (p.mejores.isEmpty()) Explica("Nadie de este equipo ha donado todavía.")
                p.mejores.forEachIndexed { i, d ->
                    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                        Text("${i + 1}", Modifier.widthIn(min = 18.dp), color = Tinta.Sol, style = MaterialTheme.typography.titleMedium)
                        Retrato(d, 34)
                        Text(d.nombre, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${d.monedas}", color = Tinta.Sol, style = MaterialTheme.typography.titleMedium)
                    }
                }
            }
        } } }
        if (preguntar && m.ganador == null) AlertDialog(
            onDismissRequest = { preguntar = false }, containerColor = Tinta.Hoja,
            title = { ConLetra { Text("¿Terminar ya?") } },
            text = { ConLetra {
                val primero = m.puntos.maxByOrNull { it.parte }?.takeIf { it.parte > 0f }
                Text(if (primero == null) "Todavía nadie tiene terreno." else "Ganará ${primero.equipo.nombre}, que va primero.", style = MaterialTheme.typography.bodyLarge)
            } },
            confirmButton = { TextButton({ preguntar = false; probando = false; terminar() }) { Text("Dar ganador", color = Tinta.Sol) } },
            dismissButton = { TextButton({ preguntar = false }) { Text("Seguir jugando", color = Tinta.Blanco) } },
        )
        m.ganador?.let { g ->
            AnimatedVisibility(
                true, if (horizontal && sitios.keys.none { it.endsWith("-h") }) Modifier.align(Alignment.CenterStart).padding(start = 56.dp, end = ancho + 10.dp).fillMaxWidth().wrapContentWidth() else Modifier.align(Alignment.Center),
                enter = fadeIn() + scaleIn(initialScale = .8f)) {
                Column(
                    Modifier.widthIn(max = 380.dp).padding(if (bajo) 8.dp else 20.dp).clip(RoundedCornerShape(30.dp)).background(Tinta.Hoja).border(3.dp, g.tinta, RoundedCornerShape(30.dp))
                        .verticalScroll(rememberScrollState()).padding(if (bajo) 20.dp else 28.dp, if (bajo) 12.dp else 22.dp),
                    Arrangement.spacedBy(if (bajo) 5.dp else 10.dp), Alignment.CenterHorizontally,
                ) {
                    g.codigo?.let { Image(silueta(it), null, Modifier.size(if (bajo) 66.dp else 110.dp)) }
                    Text("Ganó ${g.nombre}", color = g.tinta, style = MaterialTheme.typography.displaySmall, fontSize = if (bajo) 26.sp else 32.sp, textAlign = TextAlign.Center)
                    val p = m.puntos.first { it.equipo == g }
                    Text(
                        when {
                            p.parte < .995f -> "Se quedó con el ${(p.parte * 100).roundToInt()} % ${if (m.modo == Modo.PAISES) "de la luna" else "del planeta"}."
                            m.modo == Modo.PAISES -> "Toda la luna es suya."
                            else -> "Todo el planeta es suyo."
                        }, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center,
                    )
                    p.mejores.firstOrNull()?.let { d ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Retrato(d, if (bajo) 26 else 38)
                            Text("${d.nombre} fue quien más ayudó: ${d.monedas}", style = MaterialTheme.typography.titleMedium)
                        }
                    }
                    if (m.cerrada) m.puntos.filter { it.equipo != g && it.parte > 0f }.sortedByDescending { it.parte }.take(2).forEachIndexed { i, p ->
                        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                            Text("${i + 2}.º", color = Tinta.Niebla, style = MaterialTheme.typography.titleMedium)
                            Box(Modifier.size(16.dp).clip(CircleShape).background(p.equipo.tinta))
                            Text(p.equipo.nombre, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${"%.1f".format(p.parte * 100)} %", style = MaterialTheme.typography.titleMedium)
                        }
                    } else Explica("La siguiente ronda empieza sola en unos segundos.")
                    BotonGordo("Jugar otra vez", alTocar = reiniciar)
                }
            }
        }
    }
}

/** Qué manda cada cantidad de monedas, con los mismos números que usa el juego. */
@Composable
private fun Pistas(l: List<Escalon>, letra: Int) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.dp)) {
    l.forEach { a ->
        val n = if (a.monedas < 10_000) "${a.monedas}" else "${a.monedas / 1000}k"
        Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(horizontalArrangement = Arrangement.spacedBy(3.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(9.dp).clip(CircleShape).background(Tinta.Sol))
                Text("$n", color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, fontSize = letra.sp, lineHeight = (letra + 2).sp, maxLines = 1)
            }
            Text("${a.veces} ${if (a.roca) (if (a.veces == 1) "roca" else "rocas") else if (a.veces == 1) "nave" else "naves"}", style = MaterialTheme.typography.labelMedium, fontSize = (letra - 1).sp, lineHeight = (letra + 1).sp, maxLines = 1, softWrap = false, overflow = TextOverflow.Visible)
        }
    }
}

/**
 * Un bloque del juego que se coloca donde quiera cada persona. Se mide a su tamaño natural y, si no cabe en la
 * pantalla, se encoge entero: nunca se corta ni se sale. Los toques fuera de él siguen girando el planeta.
 */
@Composable
private fun Movible(
    s: Sitio, original: Alignment, elegido: Bloque?, yo: Bloque, elegir: (Bloque) -> Unit, poner: (Bloque, Sitio) -> Unit, contenido: @Composable () -> Unit,
) {
    val d = LocalDensity.current
    var total by remember { mutableStateOf(IntSize.Zero) }
    var centro by remember { mutableStateOf(Offset.Zero) }
    val actual by rememberUpdatedState(s)
    val alPoner by rememberUpdatedState(poner)
    Layout({
        Box {
            CompositionLocalProvider(LocalDensity provides Density(d.density * s.tamano, s.letra), content = contenido)
            // Mientras se acomoda, esta capa recoge los toques para que no se pulse nada del bloque.
            if (elegido != null) Box(
                Modifier.matchParentSize().border(if (elegido == yo) 3.dp else 1.dp, if (elegido == yo) Tinta.Sol else Tinta.Blanco.copy(alpha = .6f), RoundedCornerShape(18.dp))
                    .semantics { contentDescription = "Mover ${yo.titulo}" }
                    .pointerInput(yo) { detectTapGestures { elegir(yo) } }
                    .pointerInput(yo) {
                        var va = Offset.Zero
                        detectDragGestures({ elegir(yo); va = centro }) { cambio, delta ->
                            cambio.consume()
                            va += delta
                            alPoner(yo, actual.copy(x = (va.x / total.width).coerceIn(0f, 1f), y = (va.y / total.height).coerceIn(0f, 1f)))
                        }
                    },
            )
        }
    }, Modifier.fillMaxSize()) { piezas, limites ->
        val ancho = limites.maxWidth
        val alto = limites.maxHeight
        val p = piezas.first().measure(Constraints(maxWidth = maxOf(ancho, (ancho * s.tamano).toInt())))
        val e = Sitios.encoger(p.width, p.height, ancho, alto)
        val w = (p.width * e).toInt()
        val h = (p.height * e).toInt()
        val base = original.align(IntSize(w, h), IntSize(ancho, alto), LayoutDirection.Ltr)
        val x = s.x?.let { Sitios.borde(it, w, ancho) } ?: base.x
        val y = s.y?.let { Sitios.borde(it, h, alto) } ?: base.y
        total = IntSize(ancho, alto)
        centro = Offset(x + w / 2f, y + h / 2f)
        layout(ancho, alto) {
            p.placeWithLayer(x, y) { scaleX = e; scaleY = e; transformOrigin = TransformOrigin(0f, 0f) }
        }
    }
}

/** Mando para acomodar: qué bloque, su tamaño y su letra. */
@Composable
private fun Mando(b: Bloque, s: Sitio, o: OpcionesJuego, cambiar: (OpcionesJuego) -> Unit, lugar: Modifier, elegir: (Bloque) -> Unit, poner: (Sitio) -> Unit, restablecer: () -> Unit, listo: () -> Unit) = Column(
    lugar.width(288.dp).clip(RoundedCornerShape(24.dp)).background(Tinta.Hoja).border(1.dp, Tinta.Linea, RoundedCornerShape(24.dp)).pointerInput(Unit) { detectTapGestures {} }.padding(14.dp, 10.dp),
    Arrangement.spacedBy(6.dp),
) {
    Text(if (b == Bloque.MUNDO) "Planeta, naves y nombres" else "Arrastra cada bloque", style = MaterialTheme.typography.titleMedium)
    Row(Modifier.fillMaxWidth().selectableGroup(), Arrangement.spacedBy(6.dp)) {
        for (q in listOf(Bloque.MARCADOR, Bloque.MENSAJES, Bloque.BOTONES, Bloque.MUNDO)) Box(
            Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(12.dp)).background(if (q == b) Tinta.Sol else Tinta.Relleno).selectable(q == b, role = Role.RadioButton) { elegir(q) },
            Alignment.Center,
        ) { Text(q.titulo, color = if (q == b) Tinta.Espacio else Tinta.Blanco, style = MaterialTheme.typography.labelMedium, maxLines = 1) }
    }
    if (b == Bloque.MUNDO) {
        Pasos("Planeta", o.tallaMundo, Sitios.MUNDO) { cambiar(o.copy(tallaMundo = it)) }
        Pasos("Naves y efectos", o.tallaNaves, Sitios.NAVES) { cambiar(o.copy(tallaNaves = it)) }
        Pasos("Nombres", o.tallaNombres, Sitios.NAVES) { cambiar(o.copy(tallaNombres = it)) }
    } else Pasos("Tamaño", s.tamano, Sitios.TAMANO) { poner(s.copy(tamano = it)) }
    if (b != Bloque.BOTONES && b != Bloque.MUNDO) Pasos("Letra", s.letra, Sitios.LETRA) { poner(s.copy(letra = it)) }
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
        TextButton(restablecer) { Text("Restablecer", color = Tinta.Niebla) }
        TextButton(listo) { Text("Dejar fijo", color = Tinta.Sol) }
    }
}

@Composable
private fun Pasos(nombre: String, valor: Float, rango: ClosedFloatingPointRange<Float>, poner: (Float) -> Unit) = Row(verticalAlignment = Alignment.CenterVertically) {
    Text(nombre, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
    fun paso(n: Int) = poner((((valor * 10).roundToInt() + n) / 10f).coerceIn(rango))
    Redondo(Icons.Rounded.Remove, "$nombre: menos") { paso(-1) }
    Text("${(valor * 100).roundToInt()} %", Modifier.width(58.dp), color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
    Redondo(Icons.Rounded.Add, "$nombre: más") { paso(1) }
}

private val LocalToque = compositionLocalOf { 48.dp }

@Composable
private fun Redondo(icono: ImageVector, nombre: String, alTocar: () -> Unit) = Box(
    Modifier.size(LocalToque.current).clip(CircleShape).clickable(role = Role.Button, onClick = alTocar).semantics { contentDescription = nombre }, Alignment.Center,
) {
    Box(Modifier.size(38.dp).clip(CircleShape).background(Tinta.Hoja.copy(alpha = .75f)))
    Icon(icono, null, Modifier.size(22.dp), Tinta.Blanco)
}

/** Los cinco que van ganando, en arco sobre la luna: el primero al centro y más grande. */
@Composable
private fun Arco(puntos: List<Puntos>, modifier: Modifier) = BoxWithConstraints(modifier) {
    val orden = puntos.sortedByDescending { it.parte }.take(5)
    // 4.º, 2.º, 1.º, 3.º, 5.º: se lee como un podio.
    val fila = listOf(3, 1, 0, 2, 4).mapNotNull { orden.getOrNull(it) }
    val ancho = maxWidth
    Canvas(Modifier.fillMaxSize()) {
        val radio = size.width * .95f; val centro = Offset(size.width / 2, radio + 4.dp.toPx()); val banda = 84.dp.toPx()
        val r = radio - banda / 2; val abre = 58f
        fun arco(color: Color, desde: Float, grados: Float, radio: Float, grueso: Float) = drawArc(color, 270 - abre / 2 + desde, grados, false, centro - Offset(radio, radio), androidx.compose.ui.geometry.Size(radio * 2, radio * 2), style = Stroke(grueso))
        arco(Tinta.Espacio.copy(alpha = .82f), 0f, abre, r, banda)
        arco(Tinta.Sol.copy(alpha = .9f), 0f, abre, radio, 1.5.dp.toPx())
        // Barra con la parte de cada equipo.
        val base = radio - banda + 5.dp.toPx()
        arco(Tinta.Relleno, 0f, abre, base, 9.dp.toPx())
        val suma = puntos.sumOf { it.parte.toDouble() }.toFloat()
        if (suma > 0) { var x = 0f; for (p in puntos.sortedByDescending { it.parte }) { val g = abre * p.parte / suma; arco(p.equipo.tinta, x, g, base, 9.dp.toPx()); x += g } }
    }
    fila.forEachIndexed { i, p ->
        val lider = p === orden.first()
        val lado = i - fila.indexOf(orden.first())
        val angulo = if (lado == 0) 0f else (3f + 10.2f * kotlin.math.abs(lado)) * if (lado < 0) -1 else 1
        val rad = Math.toRadians(angulo.toDouble())
        val r = ancho * .95f
        val lugar = r - if (lider) 26.dp else 33.dp
        Column(
            Modifier.align(Alignment.TopCenter).offset(lugar * kotlin.math.sin(rad).toFloat(), r + 4.dp - lugar * kotlin.math.cos(rad).toFloat() - (if (lider) 34 else 26).dp)
                .graphicsLayer { rotationZ = angulo }.widthIn(max = 92.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box {
                Insignia(p, if (lider) 46 else 32)
                // Rondas ganadas.
                if (p.victorias > 0) Row(
                    Modifier.align(Alignment.BottomEnd).offset(if (lider) 14.dp else 11.dp, 1.dp).clip(CircleShape).background(Tinta.Sol).padding(4.dp, 1.dp), verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.EmojiEvents, "Rondas ganadas", Modifier.size(9.dp), Tinta.Espacio)
                    Text("${p.victorias}", color = Tinta.Espacio, style = MaterialTheme.typography.titleMedium, fontSize = 10.sp, lineHeight = 11.sp)
                }
            }
            Text("${"%.1f".format(p.parte * 100)}%", style = MaterialTheme.typography.titleMedium, fontSize = (if (lider) 21 else 14).sp, lineHeight = (if (lider) 23 else 16).sp, maxLines = 1)
        }
    }
}

private val Hexagono = androidx.compose.foundation.shape.GenericShape { s, _ -> moveTo(s.width / 2, 0f); lineTo(s.width, s.height * .25f); lineTo(s.width, s.height * .75f); lineTo(s.width / 2, s.height); lineTo(0f, s.height * .75f); lineTo(0f, s.height * .25f); close() }

/** Bandera o número dentro de un hexágono del color del equipo. */
@Composable
private fun Insignia(p: Puntos, lado: Int) = Box(Modifier.size((lado * .92f).dp, lado.dp).clip(Hexagono).background(p.equipo.tinta).padding(2.5.dp).clip(Hexagono).background(if (p.equipo.codigo == null) p.equipo.tinta else Tinta.Hoja), Alignment.Center) {
    val codigo = p.equipo.codigo
    Text(
        if (codigo == null) "${p.equipo.numero}" else app.lectorlive.nucleo.Paises.bandera(codigo), Modifier.then(if (codigo == null) Modifier else Modifier.graphicsLayer { scaleX = 1.35f; scaleY = 1.35f }),
        color = Tinta.Espacio, style = MaterialTheme.typography.titleMedium, fontSize = with(LocalDensity.current) { (lado * .58f).dp.toSp() }, lineHeight = with(LocalDensity.current) { (lado * .7f).dp.toSp() }, maxLines = 1, softWrap = false,
    )
}

/** El regalo más grande de la ronda, con la foto de quien lo dio. */
@Composable
private fun MejorRegalo(d: Donador, alto: Int) = Row(
    Modifier.fillMaxWidth().padding(top = 3.dp).clip(RoundedCornerShape(12.dp)).background(Tinta.Sol.copy(alpha = .16f)).padding(8.dp, 3.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically,
) {
    Retrato(d, alto - 2)
    Text("Mejor regalo: ${d.nombre}", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, fontSize = (alto * .46f).sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    Text("${d.monedas}", color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, fontSize = (alto * .5f).sp)
}

/** Su foto o, mientras no llega, su inicial. */
@Composable
private fun Retrato(d: Donador, lado: Int) {
    val app = LocalContext.current.applicationContext as? app.lectorlive.LectorApp
    val foto by produceState<ImageBitmap?>(null, d.foto) {
        value = d.foto?.let { url -> kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { runCatching {
            app!!.http.newCall(okhttp3.Request.Builder().url(url).build()).execute().use { r -> r.body!!.bytes().let { android.graphics.BitmapFactory.decodeByteArray(it, 0, it.size) }.asImageBitmap() }
        }.getOrNull() } }
    }
    Box(Modifier.size(lado.dp).clip(CircleShape).background(Tinta.Sol), Alignment.Center) {
        foto?.let { Image(it, null, Modifier.fillMaxSize()) } ?: Text(d.nombre.take(1).uppercase(), color = Tinta.Espacio, style = MaterialTheme.typography.titleMedium, fontSize = (lado * .5f).sp)
    }
}

@Composable
private fun Fila(p: Puntos, alto: Int) {
    val e = p.equipo
    val parte by animateFloatAsState(p.parte.coerceIn(0f, 1f), tween(900), label = "parte")
    // Con la letra más grande, la fila crece lo justo para que no se corte.
    val real = maxOf(alto.toFloat(), alto * .56f * LocalDensity.current.fontScale + 8)
    Row(Modifier.fillMaxWidth().height(real.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        Numero(e, alto - 1)
        Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    e.nombre, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, fontSize = (alto * .5f).sp,
                    lineHeight = (alto * .56f).sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
                if (p.victorias > 0) {
                    Icon(Icons.Rounded.EmojiEvents, "Rondas ganadas", Modifier.size((alto * .5f).dp), Tinta.Sol)
                    Text("${p.victorias}", Modifier, color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, fontSize = (alto * .46f).sp, lineHeight = (alto * .56f).sp)
                }
                Text(
                    "${"%.1f".format(p.parte * 100).removeSuffix(".0").removeSuffix(",0")} %", style = MaterialTheme.typography.titleMedium,
                    fontSize = (alto * .5f).sp, lineHeight = (alto * .56f).sp,
                )
            }
            Box(Modifier.fillMaxWidth().height(5.dp).clip(CircleShape).background(Tinta.Blanco.copy(alpha = .16f))) {
                Box(Modifier.fillMaxHeight().fillMaxWidth(parte).clip(CircleShape).background(e.tinta))
            }
        }
        e.codigo?.let { Image(silueta(it), null, Modifier.size((alto + 4).dp), filterQuality = FilterQuality.High) }
        Icon(Icons.Rounded.Person, null, Modifier.size(15.dp).offset(x = 6.dp), Tinta.Niebla)
        Text("${p.gente}", Modifier.widthIn(min = 14.dp).semantics { contentDescription = "${p.gente} personas" }, color = Tinta.Niebla, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.End)
    }
}

/** Partida inventada para ver el juego sin estar en vivo. */
private suspend fun fingir(simular: (Evento) -> Unit) {
    val nombres = listOf("Luna", "Leo", "Sofía", "Kate", "Mateo", "Valen", "Nico", "Cami", "Dani", "Abril", "Bruno", "Zoe")
    val gente = nombres.mapIndexed { i, n -> Persona("prueba$i", n.lowercase(), n) }
    gente.shuffled().forEachIndexed { i, p -> simular(Evento.Comentario(p, "${i % 9 + 1}")); delay(120) }
    while (true) {
        val p = gente.random()
        val monedas = when (Random.nextInt(20)) { 0 -> 200L; in 1..3 -> 30L; in 4..8 -> 10L; else -> 1L + Random.nextInt(5) }
        simular(Evento.Monedas(p, monedas))
        delay(if (monedas >= 30) 3_500 else 1_400)
    }
}
