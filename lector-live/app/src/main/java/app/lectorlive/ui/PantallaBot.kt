package app.lectorlive.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.lectorlive.nucleo.*

private val LETRAS = KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Done)
private val SUELTAS = KeyboardOptions(KeyboardCapitalization.None, imeAction = ImeAction.Done)

/** Lo que el bot hace por ti en el live. [anunciar] lo dice en voz alta; [escuchar] solo es para probar. */
@Composable
fun ColumnScope.PantallaBot(opciones: OpcionesBot, bot: Bot, filtro: Filtro?, enVivo: Boolean, cambiar: (OpcionesBot) -> Unit, anunciar: (String) -> Unit, escuchar: (String) -> Unit) {
    val (sorteo, voto) = bot.estado.collectAsState().value
    // Se guarda al escribir, pero se pinta desde aquí: así el cursor no salta.
    var b by remember { mutableStateOf(opciones) }
    fun pon(x: OpcionesBot) { b = x; cambiar(x) }
    fun respuesta(i: Int, r: Respuesta) = pon(b.copy(respuestas = b.respuestas.toMutableList().also { it[i] = r }))
    fun aviso(i: Int, t: String) = pon(b.copy(avisos = b.avisos.toMutableList().also { it[i] = t }))

    Seccion("Votación", true) { if (voto == null) NuevoVoto(bot, anunciar) else ElVoto(voto, enVivo, { anunciar(bot.cerrarVoto()) }, bot::quitarVoto) }
    Seccion("Sorteo", true) { if (sorteo == null) NuevoSorteo(bot, anunciar) else ElSorteo(sorteo, filtro, enVivo, bot, anunciar) }
    Seccion("Respuestas solas") {
        Interruptor("Contestar por mí", "Cuando alguien escribe una de tus palabras, la voz contesta y sale en tu chat flotante. Separa las palabras con comas. No repite la misma respuesta en medio minuto.", b.contesta) { pon(b.copy(contesta = it)) }
        b.respuestas.forEachIndexed { i, r ->
            Tarjeta {
                Campo(r.cuando, { respuesta(i, r.copy(cuando = it.take(80))) }, "Si escriben", SUELTAS, ejemplo = "edad, cuántos años")
                Campo(r.dice, { respuesta(i, r.copy(dice = it.take(200))) }, "La voz contesta", LETRAS, ejemplo = "{nombre}, tengo 25 años", lineas = 2)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BotonFino("Probar", Icons.Rounded.PlayArrow, Modifier.weight(1f)) { if (r.dice.isNotBlank()) escuchar(Bot.conNombre(r.dice, "Luna")) }
                    BotonFino("Borrar", Icons.Rounded.DeleteOutline, Modifier.weight(1f)) { pon(b.copy(respuestas = b.respuestas.filterIndexed { k, _ -> k != i })) }
                }
            }
        }
        if (b.respuestas.isEmpty()) {
            Explica("Empieza con una de estas:")
            Fichas { for ((t, r) in EJEMPLOS) Ficha(t, false, Icons.Rounded.Add) { pon(b.copy(respuestas = b.respuestas + r)) } }
        }
        if (b.respuestas.size < OpcionesBot.RESPUESTAS) BotonFino("Añadir respuesta", Icons.Rounded.Add, Modifier.fillMaxWidth()) { pon(b.copy(respuestas = b.respuestas + Respuesta())) }
    }
    Seccion("Recordatorios") {
        Interruptor("Decirlos mientras estoy en vivo", "Uno cada vez, por turnos.", b.recuerda) { pon(b.copy(recuerda = it)) }
        Ajuste("Cada cuánto", "${b.cada} min", b.cada.toFloat(), 2f..60f) { pon(b.copy(cada = Math.round(it))) }
        b.avisos.forEachIndexed { i, t ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { Campo(t, { aviso(i, it.take(200)) }, "Recordatorio ${i + 1}", LETRAS, ejemplo = "Síganme, que falta poco") }
                IconButton({ pon(b.copy(avisos = b.avisos.filterIndexed { k, _ -> k != i })) }) { Icon(Icons.Rounded.Close, "Quitar el recordatorio ${i + 1}", tint = Tinta.Niebla) }
            }
        }
        if (b.avisos.size < OpcionesBot.AVISOS) BotonFino("Añadir recordatorio", Icons.Rounded.Add, Modifier.fillMaxWidth()) { pon(b.copy(avisos = b.avisos + "")) }
    }
}

private val EJEMPLOS = listOf(
    "Mi edad" to Respuesta("edad, cuántos años", "{nombre}, tengo 25 años"), "De dónde soy" to Respuesta("de dónde eres, qué país", "Soy de Perú"),
    "Mi horario" to Respuesta("cuándo, a qué hora", "Hago live todos los días a las 9 de la noche"),
)

@Composable
private fun SinLive(enVivo: Boolean) { if (!enVivo) Explica("Conecta tu live para que el chat participe.") }

@Composable
private fun NuevoVoto(bot: Bot, anunciar: (String) -> Unit) {
    var pregunta by rememberSaveable { mutableStateOf("") }
    var escritas by rememberSaveable { mutableStateOf("\n") }
    val l = escritas.split('\n')
    var falla by remember { mutableStateOf(false) }
    Explica("Tu gente vota escribiendo la letra en el chat. La voz dice las opciones al empezar y quién ganó al cerrar.")
    Campo(pregunta, { pregunta = it.take(80) }, "Pregunta", LETRAS, ejemplo = "¿Qué jugamos?")
    l.forEachIndexed { i, x -> Campo(x, { t -> escritas = l.toMutableList().also { it[i] = t.replace("\n", " ").take(30) }.joinToString("\n"); falla = false }, "Opción ${Bot.LETRAS[i]}", LETRAS) }
    if (l.size < 4) BotonFino("Otra opción", Icons.Rounded.Add, Modifier.fillMaxWidth()) { escritas += "\n" }
    if (falla) Aviso("Escribe al menos dos opciones.")
    BotonGordo("Empezar votación", icono = Icons.Rounded.HowToVote) { bot.abrirVoto(pregunta, l)?.let(anunciar) ?: run { falla = true } }
}

@Composable
private fun ElVoto(v: Votacion, enVivo: Boolean, cerrar: () -> Unit, quitar: () -> Unit) {
    val n = v.cuentas; val total = v.votos.size; val mas = n.max()
    if (v.pregunta.isNotEmpty()) Text(v.pregunta, style = MaterialTheme.typography.titleLarge)
    v.opciones.forEachIndexed { i, x ->
        val forma = RoundedCornerShape(14.dp); val gana = !v.abierta && total > 0 && n[i] == mas
        Box(Modifier.fillMaxWidth().height(IntrinsicSize.Min).clip(forma).background(Tinta.Relleno).border(if (gana) 3.dp else 1.dp, if (gana) Tinta.Sol else Tinta.Linea, forma).semantics(true) { stateDescription = if (gana) "Ganó" else "" }) {
            if (n[i] > 0) Box(Modifier.fillMaxHeight().fillMaxWidth(n[i].toFloat() / total).background(androidx.compose.ui.graphics.Color(0xFF8F2B22)))
            Row(Modifier.fillMaxWidth().heightIn(min = 52.dp).padding(14.dp, 6.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                Text("${Bot.LETRAS[i]}", color = Tinta.Sol, style = MaterialTheme.typography.titleMedium)
                Text(x, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text("${n[i]}", color = Tinta.Sol, style = MaterialTheme.typography.titleMedium)
                Text("${v.porciento(i)} %", style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
    Explica(if (v.abierta) "${if (total == 1) "Votó 1 persona" else "Votaron $total personas"}. Cada quien vota una vez; si cambia, vale el último." else if (total > 0) "Votación cerrada." else "Se cerró sin votos.")
    if (v.abierta) { SinLive(enVivo); BotonGordo("Cerrar y decir quién ganó", alTocar = cerrar) } else BotonGordo("Nueva votación", alTocar = quitar)
}

@Composable
private fun NuevoSorteo(bot: Bot, anunciar: (String) -> Unit) {
    var palabra by rememberSaveable { mutableStateOf("yo") }
    var siguen by rememberSaveable { mutableStateOf(false) }
    Explica("Participa quien escriba la palabra en el chat. Cada persona entra una sola vez y todas tienen la misma suerte.")
    Campo(palabra, { palabra = it.take(30) }, "Palabra para participar", SUELTAS)
    Interruptor("Solo quienes me siguen", null, siguen) { siguen = it }
    BotonGordo("Empezar sorteo", icono = Icons.Rounded.EmojiEvents) { anunciar(bot.abrirSorteo(palabra, siguen)) }
}

@Composable
private fun ElSorteo(s: Sorteo, filtro: Filtro?, enVivo: Boolean, bot: Bot, anunciar: (String) -> Unit) {
    val van = s.gente.size; val g = s.ganador; var falla by remember(s) { mutableStateOf(false) }
    fun nombre(p: Persona) = Texto.nombreLimpio(p.apodo, p.usuario)
    Text(g?.let { p -> nombre(p).let { filtro?.tapar(it) ?: it } } ?: if (van == 1) "Participa 1" else "Participan $van", Modifier.fillMaxWidth(), Tinta.Sol, style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
    g?.usuario?.takeIf { it.isNotEmpty() }?.let { Text("@$it", Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center) }
    Explica(if (s.abierto) "Para entrar escriben «${s.palabra}» en el chat.${if (s.siguen) " Solo quienes te siguen." else ""}" else "${if (van == 1) "Participó 1 persona" else "Participaron $van personas"}. Ya no entra nadie más.")
    if (s.abierto) SinLive(enVivo)
    if (falla) Aviso(if (g == null) "Todavía no participa nadie." else "Ya ganaron todos los que participaron.")
    BotonGordo(if (g == null) "Sacar ganador" else "Sacar otro", icono = Icons.Rounded.EmojiEvents) {
        val p = bot.sacar()
        if (p == null) falla = true else anunciar("¡Ganó ${nombre(p).let { if (filtro?.sucia(it) == true) "alguien" else it }}! ¡Felicidades!")
    }
    BotonFino(if (g == null) "Cancelar sorteo" else "Nuevo sorteo", modifier = Modifier.fillMaxWidth(), alTocar = bot::quitarSorteo)
}
