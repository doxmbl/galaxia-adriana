package app.lectorlive.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import app.lectorlive.nucleo.*
import app.lectorlive.servicio.AlertaFlotante
import app.lectorlive.servicio.Toma
import app.lectorlive.servicio.VistaAlerta
import app.lectorlive.servicio.dibujo
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlin.math.roundToInt

/** Lo que la pantalla de alertas puede pedir. Las claves son las de [Escena] y [Momento]. */
class MandoAlertas(
    val probar: (clave: String) -> Unit = {}, val oir: (Personaje) -> Unit = {},
    val audios: (clave: String) -> Unit = {}, val imagen: (clave: String) -> Unit = {},
    val peso: () -> Long = { 0 },
    /** Graba la voz para esa alerta, y la suelta. */
    val grabar: (clave: String) -> Unit = {}, val terminar: () -> Unit = {},
    val escuchar: (Propio) -> Unit = {},
    val toma: StateFlow<Toma?> = MutableStateFlow(null),
)

/** El sitio del planeta enseña la alerta elegida, moviéndose. */
@Composable
internal fun VitrinaAlerta(a: Alerta?) = AndroidView(
    { VistaAlerta(it) }, Modifier.aspectRatio(1 / AlertaFlotante.PROPORCION, true),
    update = { v -> if (v.tag !== a) { v.tag = a; if (a != null) v.mostrar(a) else v.quitar() } },
)

@Composable
internal fun ColumnScope.PantallaAlertas(o: OpcionesAlertas, elegida: String?, elegir: (String?) -> Unit, aviso: String?, cambiar: (OpcionesAlertas) -> Unit, mando: MandoAlertas) {
    if (elegida != null) { BackHandler { elegir(null) }; Editor(o, elegida, { elegir(null) }, aviso, cambiar, mando); return }
    Interruptor("Alertas encendidas", "Un dibujo animado, un sonido y una frase con cada regalo.", o.activas) { cambiar(o.copy(activas = it)) }
    aviso?.let { Aviso(it) }

    Seccion("Regalos", true) {
        Explica("Toca uno para cambiar lo que dice, su sonido y su dibujo, o grabarlo con tu voz.")
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val columnas = (maxWidth / 86.dp).toInt().coerceIn(3, 8)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Escena.entries.chunked(columnas).forEach { fila ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (e in fila) Casilla(e.nombre, o.cambio(e.clave).dibujo ?: e, o.cambio(e.clave) != Cambio(), o.cambio(e.clave).activa) { elegir(e.clave) }
                        repeat(columnas - fila.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }
    }

    Seccion("Quién lo dice") {
        Explica("Si eliges varias voces, se turnan. Tócalas para oírlas.")
        Fichas {
            for (p in Personaje.entries) Ficha(p.nombre, p in o.personajes) {
                val si = p !in o.personajes
                cambiar(o.copy(personajes = if (si) o.personajes + p else o.personajes - p))
                if (si) mando.oir(p)
            }
        }
        Interruptor("Una sola voz por regalo", "Dice quién donó y qué. Apágalo para oír después la frase del personaje.", o.unaVoz) { cambiar(o.copy(unaVoz = it)) }
        if (o.personajes.isEmpty()) Explica("Sin voces elegidas, la app solo dice quién regaló y da las gracias.")
        else Explica(o.personajes.joinToString(". ") { "${it.nombre}: ${it.estilo.replaceFirstChar(Char::lowercase)}" } + ".")
    }

    Seccion("Cómo salen") {
        Ajuste("Volumen", "${(o.volumen * 100).roundToInt()} %", o.volumen, 0f..1f) { cambiar(o.copy(volumen = it)) }
        Ajuste("Tamaño", "${(o.tamano * 100).roundToInt()} %", o.tamano, AlertasJson.TAMANO) { cambiar(o.copy(tamano = it)) }
        val i = TOPES.indexOf(o.maximo).coerceAtLeast(0)
        Ajuste("Duración máxima de cada audio", "${o.maximo} s", i.toFloat(), 0f..(TOPES.size - 1f), TOPES.size - 2) { cambiar(o.copy(maximo = TOPES[it.roundToInt()])) }
        val d = DESDE.indexOf(o.desde).coerceAtLeast(0)
        Ajuste("Solo regalos desde", if (o.desde == 1) "1 moneda" else "${o.desde} monedas", d.toFloat(), 0f..(DESDE.size - 1f), DESDE.size - 2) { cambiar(o.copy(desde = DESDE[it.roundToInt()])) }
    }

    Seccion("Dónde salen") {
        Explica("Arrastra el dibujo. Con el teléfono de pie y acostado se guarda por separado.")
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(20.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) {
            Mapa("Sitio con el teléfono de pie", false, o.vertical, o.tamano) { cambiar(o.copy(vertical = it)) }
            Mapa("Sitio con el teléfono acostado", true, o.horizontal, o.tamano) { cambiar(o.copy(horizontal = it)) }
        }
    }

    Seccion("Otros momentos") {
        for (m in Momento.entries) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(Modifier.weight(1f)) {
                Interruptor(m.nombre, if (m == Momento.LIKES) "Cada 1000 entre todos." else null, m in o.momentos) { si -> cambiar(o.copy(momentos = if (si) o.momentos + m else o.momentos - m)) }
            }
            IconButton({ elegir(m.clave) }) { Icon(Icons.Rounded.Tune, "Cambiar ${m.nombre.lowercase()}", tint = Tinta.Sol) }
        }
        val meta = o.cambio(Alertas.META)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(Modifier.weight(1f)) { Interruptor("Meta cumplida", "Cuando el live llega a la meta que pusiste.", meta.activa) { si -> cambiar(o.con(Alertas.META, meta.copy(activa = si))) } }
            IconButton({ elegir(Alertas.META) }) { Icon(Icons.Rounded.Tune, "Cambiar meta cumplida", tint = Tinta.Sol) }
        }
    }
}

private val TOPES = listOf(5, 10, 15, 20, 25, 30)
private val DESDE = listOf(1, 5, 10, 30, 100, 500, 1_000)

@Composable
private fun RowScope.Casilla(nombre: String, e: Escena, tocada: Boolean, activa: Boolean, elegida: Boolean = false, alTocar: () -> Unit) = Column(
    Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(Tinta.Relleno).border(if (elegida) 2.5.dp else 1.dp, if (elegida || tocada) Tinta.Sol else Tinta.Linea, RoundedCornerShape(16.dp))
        .selectable(elegida, role = Role.Button, onClick = alTocar).padding(5.dp, 8.dp),
    Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally,
) {
    Image(painterResource(dibujo(e)), null, Modifier.fillMaxWidth(.8f).aspectRatio(1f).alpha(if (activa) 1f else .25f))
    Text(if (activa) nombre else "Apagada", style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis, color = if (activa) Tinta.Blanco else Tinta.Niebla)
}

@Composable
private fun ColumnScope.Editor(o: OpcionesAlertas, clave: String, volver: () -> Unit, aviso: String?, cambiar: (OpcionesAlertas) -> Unit, mando: MandoAlertas) {
    val escena = Escena.entries.find { it.clave == clave }
    val momento = Momento.entries.find { it.clave == clave }
    val base = escena ?: momento?.escena ?: Escena.TROFEO
    val c = o.cambio(clave)
    fun poner(f: (Cambio) -> Cambio) = cambiar(o.con(clave, f(c)))

    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        IconButton(volver) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Volver a todas las alertas", tint = Tinta.Blanco) }
        Text(escena?.nombre ?: momento?.nombre ?: "Meta cumplida", Modifier.weight(1f), style = MaterialTheme.typography.displaySmall, fontSize = 28.sp)
    }
    BotonGordo("Probar", icono = Icons.Rounded.PlayArrow) { mando.probar(clave) }
    Interruptor("Alerta encendida", null, c.activa) { si -> poner { it.copy(activa = si) } }

    aviso?.let { Aviso(it) }

    Titulo("Lo que dice")
    val conNombre = escena != null || momento == Momento.SEGUIDOR || momento == Momento.COMPARTIR
    val quien = if (conNombre) "{nombre}" else if (momento == Momento.LIKES) "¡Gracias!" else "¡Meta cumplida!"
    val que = when (momento) { null -> if (escena == null) "1000 likes" else "te regaló {regalo}"; Momento.SEGUIDOR -> "empezó a seguirte"; Momento.COMPARTIR -> "compartió tu live"; Momento.LIKES -> "1000 likes" }
    var ultimo by remember(clave) { mutableIntStateOf(2) }
    val teclas = KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Done)
    Box(Modifier.onFocusChanged { if (it.hasFocus) ultimo = 0 }) { Campo(c.titulo, { t -> poner { it.copy(titulo = t.take(60)) } }, "Primer renglón", teclas, ejemplo = quien) }
    Box(Modifier.onFocusChanged { if (it.hasFocus) ultimo = 1 }) { Campo(c.linea, { t -> poner { it.copy(linea = t.take(100)) } }, "Segundo renglón", teclas, ejemplo = que) }
    Box(Modifier.onFocusChanged { if (it.hasFocus) ultimo = 2 }) { Campo(c.mensaje, { t -> poner { it.copy(mensaje = t.take(200)) } }, "Además, la voz dice", teclas, ejemplo = if (conNombre) "¡Gracias, {nombre}!" else "¡Gracias a todos!") }
    /** Añade la palabra al final del último campo que se tocó. */
    fun mete(t: String) = poner {
        fun con(x: String, tope: Int) = (x.trimEnd() + (if (x.isBlank()) "" else " ") + t).let { n -> if (n.length > tope) x else n }
        when (ultimo) { 0 -> it.copy(titulo = con(it.titulo, 60)); 1 -> it.copy(linea = con(it.linea, 100)); else -> it.copy(mensaje = con(it.mensaje, 200)) }
    }
    Fichas {
        if (conNombre) Ficha("Nombre", false, Icons.Rounded.Add) { mete("{nombre}") }
        Ficha(if (escena == null) "Dato" else "Regalo", false, Icons.Rounded.Add) { mete("{regalo}") }
    }
    Explica("Vacío, queda como venía. {nombre} y {regalo} se cambian solos por los de cada quien.")

    Titulo("Tu voz y tus audios")
    val toma by mando.toma.collectAsState()
    DisposableEffect(clave) { onDispose { mando.terminar() } }
    val va = toma?.takeIf { it.clave == clave }
    if (va != null) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Tinta.Relleno).border(2.dp, Tinta.Rojo, RoundedCornerShape(16.dp)).padding(16.dp), Arrangement.spacedBy(10.dp)) {
            Row { Text("Habla ahora", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium); Text("0:%02d de 0:%02d".format(va.segundos, o.maximo), style = MaterialTheme.typography.titleMedium) }
            Box(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(5.dp)).background(Tinta.Linea)) { Box(Modifier.fillMaxWidth(va.nivel).fillMaxHeight().background(Tinta.Sol)) }
        }
        BotonGordo("Terminar", icono = Icons.Rounded.Stop) { mando.terminar() }
    } else BotonFino("Grabar mi voz", Icons.Rounded.Mic, Modifier.fillMaxWidth()) { mando.grabar(clave) }
    for (a in c.audios) Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Tinta.Relleno).padding(start = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton({ mando.escuchar(a) }) { Icon(Icons.Rounded.PlayArrow, "Oír ${a.nombre}", tint = Tinta.Sol) }
        Text(a.nombre, Modifier.weight(1f).padding(horizontal = 6.dp), style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
        IconButton({ poner { it.copy(audios = it.audios - a) } }) { Icon(Icons.Rounded.Close, "Quitar ${a.nombre}", tint = Tinta.Niebla) }
    }
    BotonFino("Añadir audios", Icons.Rounded.Add, Modifier.fillMaxWidth()) { mando.audios(clave) }
    Explica("Suenan en vez del sonido y la frase grabada; si hay varios, uno al azar. Hasta ${o.maximo} segundos: se cambia en «Cómo salen».")
    val peso = remember(o.archivos) { mando.peso() }
    if (peso > 0) Explica("Tus audios, fotos y GIF ocupan ${"%.1f".format(peso / 1e6)} MB en este teléfono.")

    if (c.audios.isEmpty()) {
        if (c.mensaje.isBlank() && clave != Alertas.META) {
            Titulo("Quién lo dice")
            Fichas {
                Ficha("Como en general", c.personaje == null) { poner { it.copy(personaje = null) } }
                for (p in Personaje.entries) Ficha(p.nombre, c.personaje == p) { poner { it.copy(personaje = p) }; mando.probar(clave) }
            }
        }
        Titulo("Sonido")
        val suyo = momento?.sonido ?: if (clave == Alertas.META) Sonido.EPICO else base.sonido
        Fichas {
            Ficha("Sin sonido", c.callada, Icons.Rounded.VolumeOff) { poner { it.copy(callada = true) } }
            for (s in Sonido.entries) Ficha(s.nombre, !c.callada && (c.sonido ?: suyo) == s) { poner { it.copy(callada = false, sonido = s.takeIf { it != suyo }) }; mando.probar(clave) }
        }
    }

    Titulo("Dibujo")
    if (c.imagen != null) Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Tinta.Relleno).padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Rounded.Image, null, Modifier.size(20.dp), Tinta.Sol)
        Text(c.imagen.nombre, Modifier.weight(1f).padding(horizontal = 12.dp), style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
        IconButton({ poner { it.copy(imagen = null) } }) { Icon(Icons.Rounded.Close, "Quitar ${c.imagen.nombre}", tint = Tinta.Niebla) }
    }
    BotonFino(if (c.imagen == null) "Usar mi foto o GIF" else "Cambiar mi foto o GIF", Icons.Rounded.AddPhotoAlternate, Modifier.fillMaxWidth()) { mando.imagen(clave) }
    if (c.imagen == null) BoxWithConstraints(Modifier.fillMaxWidth()) {
        val columnas = (maxWidth / 76.dp).toInt().coerceIn(4, 10)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Escena.entries.chunked(columnas).forEach { fila ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (e in fila) Casilla(e.nombre, e, false, true, (c.dibujo ?: base) == e) { poner { it.copy(dibujo = e.takeIf { it != base }) } }
                    repeat(columnas - fila.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
    }
    if (c != Cambio()) BotonPeligro("Volver a como venía", "¿Quitar tus cambios de esta alerta?", Icons.Rounded.Refresh) { poner { Cambio() } }
}

/** Una pantalla en pequeño donde se arrastra la alerta. */
@Composable
private fun Mapa(nombre: String, horizontal: Boolean, l: Lugar, tamano: Float, mover: (Lugar) -> Unit) {
    var caja by remember { mutableStateOf(IntSize.Zero) }
    val ahora by rememberUpdatedState(l)
    val aviso by rememberUpdatedState(mover)
    BoxWithConstraints(
        Modifier.size(if (horizontal) 168.dp else 86.dp, if (horizontal) 86.dp else 168.dp).clip(RoundedCornerShape(14.dp)).background(Tinta.Espacio)
            .border(2.dp, Tinta.Linea, RoundedCornerShape(14.dp)).onSizeChanged { caja = it }.semantics { contentDescription = nombre }
            .pointerInput(Unit) { detectTapGestures { p -> aviso(Lugar((p.x / size.width).coerceIn(0f, 1f), (p.y / size.height).coerceIn(0f, 1f))) } }
            .pointerInput(Unit) {
                detectDragGestures { cambio, d ->
                    cambio.consume()
                    aviso(Lugar((ahora.x + d.x / size.width).coerceIn(0f, 1f), (ahora.y + d.y / size.height).coerceIn(0f, 1f)))
                }
            },
    ) {
        val (an, al) = AlertaFlotante.medida(1000 * maxWidth.value.toInt(), 1000 * maxHeight.value.toInt(), tamano, false)
        val ancho = (an / 1000f).dp; val alto = (al / 1000f).dp
        Column(
            Modifier.offset(((maxWidth - ancho) * ((l.x * maxWidth.value - ancho.value / 2) / maxOf(1f, (maxWidth - ancho).value)).coerceIn(0f, 1f)),
                ((maxHeight - alto) * ((l.y * maxHeight.value - alto.value / 2) / maxOf(1f, (maxHeight - alto).value)).coerceIn(0f, 1f)))
                .size(ancho, alto).clip(RoundedCornerShape(8.dp)).background(Tinta.Sol.copy(alpha = .18f)).border(1.5.dp, Tinta.Sol, RoundedCornerShape(8.dp)),
            Arrangement.Center, Alignment.CenterHorizontally,
        ) { Image(painterResource(dibujo(Escena.REGALO)), null, Modifier.fillMaxWidth(.75f).aspectRatio(1f)) }
    }
}
