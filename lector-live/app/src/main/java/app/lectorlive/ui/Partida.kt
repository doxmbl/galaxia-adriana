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
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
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
import app.lectorlive.nucleo.Equipo
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Marcador
import app.lectorlive.nucleo.Modo
import app.lectorlive.nucleo.OpcionesJuego
import app.lectorlive.nucleo.Persona
import app.lectorlive.nucleo.Puntos
import app.lectorlive.nucleo.Ritmo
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
fun ColumnScope.AjustesJuego(o: OpcionesJuego, activo: Boolean, cambiar: (OpcionesJuego) -> Unit, abrir: () -> Unit, escuchar: (String) -> Unit) {
    var cambiando by remember { mutableStateOf<Int?>(null) }
    Titulo("Conquista con tu chat")
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
        Eleccion("Nueve colores", "Planeta", o.modo == Modo.COLORES) { cambiar(o.copy(modo = Modo.COLORES)) }
        Eleccion("Nueve países", "Luna", o.modo == Modo.PAISES) { cambiar(o.copy(modo = Modo.PAISES)) }
    }
    BotonGordo(if (activo) "Volver al juego" else "Abrir juego", icono = Icons.Rounded.PlayArrow, alTocar = abrir)

    Titulo(if (o.modo == Modo.PAISES) "Los nueve países" else "Los nueve colores")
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

    Titulo("Cuánto pinta cada moneda")
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
        Ritmo.entries.forEach { r ->
            Eleccion("${(.1f / r.porMoneda).roundToInt() * 10} monedas para llenarlo", r.nombre, o.ritmo == r) { cambiar(o.copy(ritmo = r)) }
        }
    }

    Titulo("Duración de la ronda")
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
        listOf(5, 10, 20, 0).forEach { n ->
            Eleccion(if (n == 0) "hasta llenarlo" else "minutos", if (n == 0) "Libre" else "$n", o.minutos == n) { cambiar(o.copy(minutos = n)) }
        }
    }
    Explica("Al acabar el tiempo gana quien más terreno tenga y empieza otra ronda. Cada quien sigue en su equipo.")
    Interruptor("Sonido de láseres y choques", null, o.sonido) { si -> cambiar(o.copy(sonido = si)) }

    Titulo("Léelo en tu live")
    val texto = Juego.explicacion(o)
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno).padding(16.dp, 14.dp), Arrangement.spacedBy(10.dp)) {
        texto.forEach { Text(it, style = MaterialTheme.typography.bodyLarge) }
    }
    BotonFino("Que lo diga la voz", Icons.AutoMirrored.Rounded.VolumeUp, Modifier.fillMaxWidth()) { escuchar(texto.joinToString(" ")) }
    Explica("TikTok no avisa cuando alguien se va. Al volver a entrar llega el aviso, y ahí se le permite elegir de nuevo. En lives muy grandes TikTok no manda todos los avisos de entrada.")

    cambiando?.let { i ->
        Dialog({ cambiando = null }) {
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
        }
    }
}

/** El juego a pantalla completa. Los toques que no caen en un botón giran el planeta. */
@Composable
fun Partida(
    m: Marcador, conectado: Boolean, mirar: (Encuadre) -> Unit, simular: (Evento) -> Unit, reiniciar: () -> Unit, terminar: () -> Unit,
    reloj: () -> Long, mirarReloj: () -> Unit, explicar: () -> Unit, cerrar: () -> Unit,
) = CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 1f)) {
    // El marcador se ajusta solo a la pantalla para que siempre se vean los nueve equipos.
    Tablero(m, conectado, mirar, simular, reiniciar, terminar, reloj, mirarReloj, explicar, cerrar)
}

@Composable
private fun Tablero(
    m: Marcador, conectado: Boolean, mirar: (Encuadre) -> Unit, simular: (Evento) -> Unit, reiniciar: () -> Unit, terminar: () -> Unit,
    reloj: () -> Long, mirarReloj: () -> Unit, explicar: () -> Unit, cerrar: () -> Unit,
) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val horizontal = maxWidth > maxHeight
    val bajo = maxHeight < 420.dp
    val ancho = maxOf(maxWidth * .35f, 264.dp)
    val fila = (if (horizontal) (maxHeight.value - 122) / 9 else (maxHeight.value * .56f - 108) / 9).toInt().coerceIn(20, if (horizontal) 25 else 32)
    val proporcion = maxHeight / maxWidth
    val encuadre = if (horizontal) Encuadre(-.16f, -.005f, minOf(.27f, proporcion * .425f))
    else Encuadre(0f, proporcion * .5f - .56f, .40f)
    LaunchedEffect(encuadre) { mirar(encuadre) }
    val vista = LocalView.current
    DisposableEffect(Unit) { vista.keepScreenOn = true; onDispose { vista.keepScreenOn = false } }
    BackHandler(onBack = cerrar)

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
        Row(Modifier.align(Alignment.TopStart).padding(8.dp), Arrangement.spacedBy(4.dp)) {
            Redondo(Icons.Rounded.Close, "Cerrar juego", cerrar)
            if (m.ganador == null) {
            Redondo(Icons.AutoMirrored.Rounded.VolumeUp, "Explicar el juego en voz alta", explicar)
            Redondo(Icons.Rounded.Refresh, "Empezar de cero", reiniciar)
            Redondo(Icons.Rounded.EmojiEvents, "Terminar y dar ganador") { preguntar = true }
            if (!conectado) Redondo(if (probando) Icons.Rounded.Stop else Icons.Rounded.PlayArrow, if (probando) "Parar la prueba" else "Probar con gente inventada") { probando = !probando }
            }
        }
        Column(
            if (horizontal) Modifier.align(Alignment.CenterEnd).width(ancho).padding(end = 10.dp)
                .clip(RoundedCornerShape(22.dp)).background(Tinta.Espacio.copy(alpha = .78f)).padding(14.dp, 9.dp)
            else Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(8.dp).clip(RoundedCornerShape(24.dp)).background(Tinta.Espacio.copy(alpha = .78f)).padding(14.dp, 10.dp),
            Arrangement.spacedBy(if (horizontal) 3.dp else 5.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    if (m.modo == Modo.PAISES) "Elige tu país" else "Elige tu color", Modifier.weight(1f),
                    style = MaterialTheme.typography.headlineSmall, fontSize = if (horizontal) 24.sp else 28.sp,
                )
                if (m.fin > 0) Text("%d:%02d".format(quedan / 60, quedan % 60), color = if (quedan <= 30) Tinta.Rojo else Tinta.Sol, style = MaterialTheme.typography.headlineSmall)
            }
            Text(
                "Escribe su número en el chat. Para cambiarlo, sal del live y vuelve a entrar.",
                Modifier.padding(bottom = 3.dp), color = Tinta.Niebla, style = MaterialTheme.typography.bodyMedium,
                fontSize = if (horizontal) 12.sp else 14.sp, lineHeight = if (horizontal) 15.sp else 19.sp,
            )
            m.puntos.forEach { Fila(it, fila) }
        }
        AnimatedVisibility(
            m.noticia != null && m.ganador == null,
            Modifier.align(if (horizontal) Alignment.BottomStart else Alignment.TopCenter).padding(10.dp, if (horizontal) 8.dp else 62.dp),
            enter = fadeIn(), exit = fadeOut(),
        ) {
            Text(
                m.noticia.orEmpty(), Modifier.clip(RoundedCornerShape(12.dp)).background(Tinta.Hoja.copy(alpha = .8f)).padding(12.dp, 6.dp),
                style = MaterialTheme.typography.titleMedium, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
        }
        if (preguntar && m.ganador == null) AlertDialog(
            onDismissRequest = { preguntar = false }, containerColor = Tinta.Hoja,
            title = { Text("¿Terminar ya?") },
            text = {
                val primero = m.puntos.maxByOrNull { it.parte }?.takeIf { it.parte > 0f }
                Text(if (primero == null) "Todavía nadie tiene terreno." else "Ganará ${primero.equipo.nombre}, que va primero.", style = MaterialTheme.typography.bodyLarge)
            },
            confirmButton = { TextButton({ preguntar = false; probando = false; terminar() }) { Text("Dar ganador", color = Tinta.Sol) } },
            dismissButton = { TextButton({ preguntar = false }) { Text("Seguir jugando", color = Tinta.Blanco) } },
        )
        m.ganador?.let { g ->
            AnimatedVisibility(
                true, if (horizontal) Modifier.align(Alignment.CenterStart).padding(start = 56.dp, end = ancho + 10.dp).fillMaxWidth().wrapContentWidth() else Modifier.align(Alignment.Center),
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

@Composable
private fun Redondo(icono: ImageVector, nombre: String, alTocar: () -> Unit) = Box(
    Modifier.size(48.dp).clip(CircleShape).clickable(role = Role.Button, onClick = alTocar).semantics { contentDescription = nombre }, Alignment.Center,
) {
    Box(Modifier.size(38.dp).clip(CircleShape).background(Tinta.Hoja.copy(alpha = .75f)))
    Icon(icono, null, Modifier.size(22.dp), Tinta.Blanco)
}

@Composable
private fun Fila(p: Puntos, alto: Int) {
    val e = p.equipo
    val parte by animateFloatAsState(p.parte.coerceIn(0f, 1f), tween(900), label = "parte")
    Row(Modifier.fillMaxWidth().height(alto.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        Numero(e, alto - 1)
        Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    e.nombre, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, fontSize = (alto * .5f).sp,
                    lineHeight = (alto * .56f).sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
                if (p.victorias > 0) {
                    Icon(Icons.Rounded.EmojiEvents, "Rondas ganadas", Modifier.size((alto * .5f).dp), Tinta.Sol)
                    Text("${p.victorias}", Modifier.padding(start = 2.dp, end = 8.dp), color = Tinta.Sol, style = MaterialTheme.typography.titleMedium, fontSize = (alto * .46f).sp, lineHeight = (alto * .56f).sp)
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
