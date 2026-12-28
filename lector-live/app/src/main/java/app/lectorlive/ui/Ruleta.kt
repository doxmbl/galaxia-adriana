package app.lectorlive.ui

import android.graphics.Paint
import android.view.HapticFeedbackConstants
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.res.ResourcesCompat
import app.lectorlive.LectorApp
import app.lectorlive.Opciones
import app.lectorlive.R
import app.lectorlive.nucleo.Extras
import app.lectorlive.nucleo.UnaRuleta
import app.lectorlive.servicio.Efecto
import kotlinx.coroutines.launch
import java.security.SecureRandom
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

/** Lo que gira y lo que ha salido. Se recuerda mientras la app está abierta. */
class GiroRuleta {
    val angulo = Animatable(0f)
    var girando by mutableStateOf(false)
    var salio by mutableStateOf<String?>(null)
    private val azar = SecureRandom()

    /** El ganador se sortea antes, con la misma probabilidad para todos; el giro solo lleva hasta él. */
    suspend fun girar(opciones: List<String>, alSalir: (String) -> Unit) {
        if (girando || opciones.size < 2) return
        girando = true; salio = null
        try {
            val i = azar.nextInt(opciones.size)
            val paso = 360f / opciones.size
            val destino = destino(angulo.value, i, paso, .15f + azar.nextFloat() * .7f, 6 + azar.nextInt(3))
            angulo.animateTo(destino, tween(7_200, easing = CubicBezierEasing(.10f, .62f, .10f, 1f)))
            angulo.snapTo(destino % 360f)
            salio = opciones[i]
            alSalir(opciones[i])
        } finally { girando = false }
    }

    companion object {
        /** Ángulo final para que la aguja, arriba, caiga dentro del gajo [i]. */
        fun destino(desde: Float, i: Int, paso: Float, dentro: Float, vueltas: Int): Float {
            val quiero = 360f - (i + dentro) * paso
            return desde + vueltas * 360f + ((quiero - desde) % 360f + 360f) % 360f
        }

        /** Gajo que hay bajo la aguja. */
        fun bajoAguja(angulo: Float, n: Int): Int = floor(((360f - angulo % 360f) % 360f) / (360f / n)).toInt().coerceIn(0, n - 1)
    }
}

private val Joyas = listOf(
    // Carmesí, oro, obsidiana, jade, brasa, bronce, granate y turquesa oscuro: los del dragón y sus tesoros.
    Color(0xFFC01733), Color(0xFFE39A16), Color(0xFF33262B), Color(0xFF12805A),
    Color(0xFFE2551F), Color(0xFF93602A), Color(0xFF74102A), Color(0xFF156F78),
)
private val Oro = listOf(
    Color(0xFF7C4A0C), Color(0xFFF7D778), Color(0xFFB8761A), Color(0xFFFFF4C8), Color(0xFF8E560F), Color(0xFFFFDD7E),
    Color(0xFFA8680F), Color(0xFFFFF0B8), Color(0xFF7C4A0C), Color(0xFFF0C558), Color(0xFFFFE9A6), Color(0xFF7C4A0C),
)

private fun joya(i: Int, n: Int) = if (i == n - 1 && n > 1 && i % Joyas.size == 0) Joyas[3] else Joyas[i % Joyas.size]
private fun Color.mas(k: Float) = Color(min(1f, red + k), min(1f, green + k), min(1f, blue + k), alpha)
private fun Color.por(k: Float) = Color(red * k, green * k, blue * k, alpha)

@Composable
fun Ruleta(opciones: List<String>, giro: GiroRuleta, modifier: Modifier = Modifier, alTocar: () -> Unit) {
    val c = LocalContext.current
    val letra = remember { ResourcesCompat.getFont(c, R.font.lilita) }
    val vista = LocalView.current
    val aguja = remember { Animatable(0f) }
    val sonidos = remember { (c.applicationContext as LectorApp).sonidos }
    LaunchedEffect(giro.salio) { if (giro.salio != null) sonidos.sonar(Efecto.GANA) }
    val luces = key(giro.girando) {
        rememberInfiniteTransition(label = "luces").animateFloat(0f, 24f, infiniteRepeatable(tween(if (giro.girando) 1_100 else 9_000, easing = LinearEasing)), label = "luces")
    }
    val n = opciones.size.coerceAtLeast(1)
    LaunchedEffect(giro.girando, n) {
        if (!giro.girando) return@LaunchedEffect
        var ultimo = -1; var cuando = 0L
        snapshotFlow { GiroRuleta.bajoAguja(giro.angulo.value, n) }.collect { g ->
            val ahora = System.currentTimeMillis()
            if (g != ultimo && ultimo >= 0 && ahora - cuando > 45) {
                cuando = ahora
                sonidos.sonar(Efecto.TIC)
                vista.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                launch { aguja.snapTo(-15f); aguja.animateTo(0f, tween(150)) }
            }
            ultimo = g
        }
    }
    Box(modifier.aspectRatio(1f).semantics { contentDescription = "Ruleta con ${opciones.size} opciones" }) {
        Canvas(Modifier.fillMaxSize()) {
            // Resplandor de mesa de juego detrás del aro.
            drawCircle(Brush.radialGradient(listOf(Color(0x66FFB43A), Color(0x22FF7A3A), Color.Transparent), center, size.width * .5f), size.width * .5f)
        }
        Canvas(Modifier.fillMaxSize().padding(8.dp).graphicsLayer { rotationZ = giro.angulo.value }) { disco(opciones, letra) }
        Canvas(Modifier.fillMaxSize().padding(8.dp)) { marco(luces.value, giro.girando, giro.salio != null) }
        Canvas(Modifier.fillMaxSize().padding(8.dp)) { flecha(aguja.value) }
        Box(
            Modifier.align(Alignment.Center).fillMaxSize(.27f).clip(CircleShape)
                .clickable(enabled = !giro.girando && opciones.size > 1, role = Role.Button, onClick = alTocar).semantics { contentDescription = "Girar" },
        ) { Canvas(Modifier.fillMaxSize()) { centro(letra) } }
    }
}

private fun DrawScope.punto(r: Float, grados: Float) = ((grados - 90) * PI.toFloat() / 180f).let { a -> Offset(center.x + r * cos(a), center.y + r * sin(a)) }

private fun DrawScope.disco(opciones: List<String>, letra: android.graphics.Typeface?) {
    val r = size.width / 2 * .885f
    val n = opciones.size.coerceAtLeast(1)
    val paso = 360f / n
    val marco = Rect(center, r)
    for (i in 0 until n) {
        val color = joya(i, n)
        val gajo = Path().apply {
            if (n == 1) addOval(marco) else { moveTo(center.x, center.y); arcTo(marco, i * paso - 90, paso, false); close() }
        }
        drawPath(gajo, Brush.radialGradient(0f to color.por(.42f), .55f to color.por(.88f), .93f to color.mas(.13f), 1f to color.por(.6f), center = center, radius = r))
        clipPath(gajo) {
            // Abanico de art déco: plumas que nacen del borde de cada gajo.
            val medio = i * paso + paso / 2
            val base = punto(r * 1.02f, medio)
            for (k in 1..7) drawCircle(Color.White.copy(alpha = .13f - k * .012f), r * .085f * k, base, style = Stroke(r * .006f))
            for (k in -4..4) drawLine(
                Brush.radialGradient(listOf(Color.White.copy(alpha = .20f), Color.Transparent), base, r * .6f), base,
                punto(r * .30f, medio + k * paso * .09f), r * .004f,
            )
        }
    }
    // Guilloché: el dibujo fino de los billetes, sobre toda la esfera.
    clipPath(Path().apply { addOval(marco) }) {
        for (k in 0 until 60) drawCircle(Color.White.copy(alpha = .045f), r * .36f, punto(r * .36f, k * 6f), style = Stroke(r * .003f))
    }
    if (n > 1) for (i in 0 until n) {
        val a = punto(r * .2f, i * paso); val b = punto(r, i * paso)
        drawLine(Color(0x66000000), a + Offset(r * .008f, r * .008f), b + Offset(r * .008f, r * .008f), r * .018f)
        drawLine(Brush.linearGradient(listOf(Oro[3], Oro[2], Oro[5]), a, b), a, b, r * .014f)
    }
    drawCircle(Brush.radialGradient(.72f to Color.Transparent, 1f to Color(0x80000000), center = center, radius = r), r)
    val tinta = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = letra; textAlign = Paint.Align.RIGHT; color = -1 }
    val hueco = min(r * .19f, (2 * PI * r * .62f / n).toFloat() * .62f)
    opciones.forEachIndexed { i, texto ->
        tinta.textSize = hueco
        val largo = r * .55f
        var t = texto
        if (tinta.measureText(t) > largo) tinta.textSize = maxOf(hueco * largo / tinta.measureText(t), r * .062f)
        if (tinta.measureText(t) > largo * 1.05f) { while (t.length > 2 && tinta.measureText("$t…") > largo) t = t.dropLast(1); t = "${t.trim()}…" }
        rotate(i * paso + paso / 2 - 90) {
            tinta.setShadowLayer(r * .02f, 0f, r * .008f, 0xB0000000.toInt())
            drawContext.canvas.nativeCanvas.drawText(t, center.x + r * .90f, center.y + tinta.textSize * .34f, tinta)
        }
    }
}

private fun DrawScope.marco(fase: Float, rapido: Boolean, fiesta: Boolean) {
    val r = size.width / 2
    val metal = Brush.sweepGradient(Oro, center)
    drawCircle(Color(0xFF3A2006), r * .945f, style = Stroke(r * .125f))
    drawCircle(metal, r * .945f, style = Stroke(r * .105f))
    // Cama roja de las bombillas, entre dos filos de oro.
    drawCircle(Brush.radialGradient(.90f to Color(0xFF4A0A1C), .95f to Color(0xFF9A1836), 1f to Color(0xFF4A0A1C), center = center, radius = r), r * .945f, style = Stroke(r * .062f))
    drawCircle(Color(0x88000000), r * .886f, style = Stroke(r * .010f))
    drawCircle(Oro[3].copy(alpha = .9f), r * .895f, style = Stroke(r * .004f))
    drawCircle(Oro[3].copy(alpha = .8f), r * .994f, style = Stroke(r * .004f))
    for (i in 0 until 24) {
        val p = punto(r * .945f, i * 15f + 7.5f)
        val lejos = ((i - fase) % 24 + 24) % 24
        val brillo = when {
            fiesta -> if ((i + (fase * 2).toInt()) % 2 == 0) 1f else .25f
            rapido -> maxOf(.18f, 1f - (lejos % 8) / 4f)
            else -> .62f + .38f * sin(lejos * PI.toFloat() / 6)
        }
        drawCircle(Brush.radialGradient(listOf(Color(0xFFFFD36B).copy(alpha = .75f * brillo), Color.Transparent), p, r * .062f), r * .062f, p)
        drawCircle(Oro[4], r * .0215f, p)
        drawCircle(Brush.radialGradient(listOf(Color.White.copy(alpha = .35f + .65f * brillo), Color(0xFFFFC94D).por(.45f + .55f * brillo)), p - Offset(r * .005f, r * .005f), r * .018f), r * .0165f, p)
    }
    // Cristal: la luz viene siempre de arriba a la izquierda, aunque el disco gire.
    drawCircle(
        Brush.radialGradient(0f to Color.White.copy(alpha = .20f), .5f to Color.White.copy(alpha = .04f), 1f to Color.Transparent, center = center + Offset(-r * .35f, -r * .45f), radius = r * .85f),
        r * .885f,
    )
}

private fun DrawScope.centro(letra: android.graphics.Typeface?) {
    val r = size.width / 2
    drawCircle(Color(0x80000000), r)
    drawCircle(Brush.sweepGradient(Oro, center), r * .94f)
    for (k in 0 until 32) drawCircle(Oro[3], r * .022f, punto(r * .885f, k * 11.25f))
    drawCircle(Color(0xFF5A3406), r * .81f)
    drawCircle(Brush.radialGradient(listOf(Color(0xFFB5203A), Color(0xFF4A0E1B), Color(0xFF1A070B)), center - Offset(r * .2f, r * .25f), r), r * .78f)
    // Sol de dieciséis puntas grabado en el esmalte.
    val sol = Path()
    for (k in 0 until 32) { val p = punto(r * if (k % 4 == 0) .74f else if (k % 2 == 0) .62f else .40f, k * 11.25f); if (k == 0) sol.moveTo(p.x, p.y) else sol.lineTo(p.x, p.y) }
    sol.close()
    drawPath(sol, Brush.radialGradient(listOf(Oro[5].copy(alpha = .10f), Oro[5].copy(alpha = .55f)), center, r * .75f))
    drawPath(sol, Oro[5].copy(alpha = .8f), style = Stroke(r * .012f))
    drawCircle(Color(0xE61C0A0E), r * .46f)
    drawCircle(Oro[5], r * .46f, style = Stroke(r * .02f))
    drawContext.canvas.nativeCanvas.drawText("Gira", center.x, center.y + r * .13f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = letra; textAlign = Paint.Align.CENTER; textSize = r * .38f; color = Oro[3].toArgb()
    })
}

private fun DrawScope.flecha(inclinada: Float) {
    val r = size.width / 2
    val eje = Offset(center.x, r * .055f)
    rotate(inclinada, eje) {
        fun gota(k: Float, dy: Float) = Path().apply {
            moveTo(eje.x, eje.y + r * .20f * k + dy)
            cubicTo(eje.x - r * .025f * k, eje.y + r * .10f * k + dy, eje.x - r * .075f * k, eje.y + r * .06f * k + dy, eje.x - r * .075f * k, eje.y + dy)
            arcTo(Rect(Offset(eje.x, eje.y + dy), r * .075f * k), 180f, 180f, false)
            cubicTo(eje.x + r * .075f * k, eje.y + r * .06f * k + dy, eje.x + r * .025f * k, eje.y + r * .10f * k + dy, eje.x, eje.y + r * .20f * k + dy)
            close()
        }
        drawPath(gota(1.08f, r * .012f), Color(0x80000000))
        drawPath(gota(1f, 0f), Brush.linearGradient(listOf(Oro[3], Oro[2], Oro[5], Oro[0]), Offset(eje.x - r * .075f, 0f), Offset(eje.x + r * .075f, r * .2f)))
        drawCircle(Color(0xFF5A0A1E), r * .050f, eje)
        drawCircle(Brush.radialGradient(listOf(Color(0xFFFF9AAE), Color(0xFFD9133F), Color(0xFF7A0620)), eje - Offset(r * .014f, r * .016f), r * .055f), r * .044f, eje)
        drawCircle(Color.White.copy(alpha = .85f), r * .009f, eje - Offset(r * .015f, r * .017f))
    }
}

/** Papelillos: cada uno cae por su propia fórmula, sin guardar estado. */
@Composable
private fun Confeti(clave: Any) {
    val t = remember(clave) { Animatable(0f) }
    val piezas = remember(clave) { List(110) { floatArrayOf(Random.nextFloat(), Random.nextFloat(), Random.nextFloat(), Random.nextFloat(), Random.nextInt(Joyas.size).toFloat()) } }
    LaunchedEffect(clave) { t.animateTo(1f, tween(4_200, easing = LinearEasing)) }
    if (t.value < 1f) Canvas(Modifier.fillMaxSize()) {
        val s = t.value * 4.2f
        for (p in piezas) {
            val y = -.1f * size.height - p[1] * .5f * size.height + s * size.height * (.32f + .25f * p[2])
            val x = p[0] * size.width + sin(s * (1.5f + p[3] * 2) + p[1] * 9) * size.width * .03f
            val l = size.minDimension * (.012f + .012f * p[2])
            rotate(s * 200 * (p[3] - .5f) + p[1] * 360, Offset(x, y)) {
                drawRect(Joyas[p[4].toInt()].mas(.2f), Offset(x - l / 2, y - l * .8f * abs(cos(s * 5 + p[0] * 6)) / 2), Size(l, l * .8f * abs(cos(s * 5 + p[0] * 6)) + 1f))
            }
        }
    }
}

/** Mientras gira ocupa toda la pantalla, para que se vea bien en el live. */
@Composable
fun RuletaGrande(opciones: List<String>, giro: GiroRuleta, girar: () -> Unit, quitar: (String) -> Unit, cerrar: () -> Unit) {
    BackHandler { if (!giro.girando) cerrar() }
    BoxWithConstraints(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color(0xF0401018), Color(0xF50E0709))))) {
        val horizontal = maxWidth > maxHeight
        val salio = giro.salio
        @Composable fun Resultado(m: Modifier) = Column(m, Arrangement.spacedBy(10.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
            if (salio == null) Text(
                if (giro.girando) "¿Qué saldrá?" else "Toca el centro para girar", color = Tinta.Niebla,
                style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center,
            ) else {
                Text(salio, color = Tinta.Sol, style = MaterialTheme.typography.displaySmall, textAlign = TextAlign.Center, maxLines = 3, overflow = TextOverflow.Ellipsis)
                BotonGordo("Girar otra vez", opciones.size > 1, alTocar = girar)
                if (opciones.size > 2 && salio in opciones) BotonFino("Quitar de la ruleta", modifier = Modifier.fillMaxWidth()) { quitar(salio) }
            }
            if (!giro.girando) BotonFino("Cerrar", modifier = Modifier.fillMaxWidth(), alTocar = cerrar)
        }
        if (horizontal) Row(Modifier.fillMaxSize().safeDrawingPadding().padding(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Ruleta(opciones, giro, Modifier.fillMaxHeight(), girar)
            Resultado(Modifier.weight(1f).padding(24.dp))
        } else Column(Modifier.fillMaxSize().safeDrawingPadding().padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Spacer(Modifier.weight(.4f))
            Ruleta(opciones, giro, Modifier.fillMaxWidth(), girar)
            Resultado(Modifier.weight(1f).widthIn(max = 420.dp).padding(16.dp))
        }
        salio?.let { Confeti(it to giro.angulo.value) }
    }
}

@Composable
fun ColumnScope.AjustesRuleta(o: Opciones, poner: (Opciones) -> Unit, donadores: () -> List<String>, girar: () -> Unit) {
    val opciones = o.ruleta.opciones
    fun cambiar(l: List<String>) = poner(o.conRuleta { it.copy(opciones = l) })
    var texto by remember { mutableStateOf("") }
    var aviso by remember { mutableStateOf<String?>(null) }
    val anadir = {
        val nuevas = texto.split(',', '\n').map { it.trim().take(40) }.filter { it.isNotEmpty() }
        if (nuevas.isNotEmpty()) { cambiar((opciones + nuevas).distinct().take(MAXIMO)); texto = "" }
        aviso = null
    }
    Titulo("Tus ruletas")
    Fichas {
        o.ruletas.forEachIndexed { i, r -> Ficha(r.nombre, i == o.ruletas.indexOf(o.ruleta)) { poner(o.copy(ruletaActual = i)) } }
        if (o.ruletas.size < Extras.MAXIMO_RULETAS) Ficha("Nueva", false, Icons.Rounded.Add) {
            poner(o.copy(ruletas = o.ruletas + UnaRuleta("Ruleta ${o.ruletas.size + 1}", listOf("Sí", "No")), ruletaActual = o.ruletas.size))
        }
    }
    BotonGordo("Girar", opciones.size > 1, Icons.Rounded.Refresh, alTocar = girar)
    if (opciones.size < 2) Explica("Pon al menos dos opciones para poder girar.")
    Campo(texto, { texto = it }, "Nueva opción", KeyboardOptions(imeAction = ImeAction.Done), acciones = KeyboardActions { anadir() })
    BotonFino("Añadir", Icons.Rounded.Add, Modifier.fillMaxWidth()) { anadir() }
    BotonFino("Llenar con quienes donaron", Icons.Rounded.CardGiftcard, Modifier.fillMaxWidth()) {
        val gente = donadores()
        aviso = if (gente.size < 2) "Aún no hay dos personas que hayan donado en este live." else null
        if (gente.size > 1) cambiar(gente.distinct().take(MAXIMO))
    }
    aviso?.let { Aviso(it) }
    opciones.forEachIndexed { i, o ->
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Tinta.Relleno).padding(start = 12.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Box(Modifier.size(16.dp).clip(CircleShape).background(joya(i, opciones.size).mas(.1f)))
            Text(o, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            IconButton({ cambiar(opciones - o) }) { Icon(Icons.Rounded.Close, "Quitar $o", tint = Tinta.Niebla) }
        }
    }
    Titulo("Esta ruleta")
    key(o.ruletaActual) {
        var nombre by remember { mutableStateOf(o.ruleta.nombre) }
        Campo(nombre, { nombre = it.take(24); if (nombre.isNotBlank()) poner(o.conRuleta { r -> r.copy(nombre = nombre.trim()) }) }, "Nombre", KeyboardOptions(imeAction = ImeAction.Done))
        if (o.ruletas.size > 1) BotonPeligro("Borrar esta ruleta", "¿Borrar «${o.ruleta.nombre}»?", Icons.Rounded.DeleteOutline) { poner(o.copy(ruletas = o.ruletas.filterIndexed { i, _ -> i != o.ruletaActual }, ruletaActual = 0)) }
    }
    Explica("Para girarla mientras juegas, toca el botón de ajustes del chat flotante y luego «Ruleta».")
    Explica("Todas las opciones tienen la misma probabilidad. Caben $MAXIMO.")
}

private const val MAXIMO = 24
