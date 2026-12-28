package app.lectorlive.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import app.lectorlive.nucleo.Meta
import app.lectorlive.nucleo.QueMeta
import app.lectorlive.nucleo.Resumen
import app.lectorlive.nucleo.miles
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Debajo de «Conectar»: la meta, cómo va el live y el resumen de los últimos. */
@Composable
fun ColumnScope.DelLive(meta: Meta?, enVivo: Boolean, vivo: Resumen, lives: List<Resumen>, poner: (Meta?) -> Unit, compartir: (Resumen) -> Unit) {
    var editando by rememberSaveable { mutableStateOf(false) }
    Titulo("Meta del live")
    if (meta != null && !editando) BarraMeta(meta, if (enVivo) vivo else Resumen())
    if (editando) {
        var que by rememberSaveable { mutableStateOf(meta?.que ?: QueMeta.MONEDAS) }
        var cuanto by rememberSaveable { mutableStateOf((meta?.cuanto ?: 500).toString()) }
        val n = cuanto.toLongOrNull()?.takeIf { it in 1..100_000_000 }
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Max).selectableGroup(), Arrangement.spacedBy(8.dp)) {
            for ((q, nombre) in listOf(QueMeta.MONEDAS to "Monedas", QueMeta.SEGUIDORES to "Seguidores", QueMeta.LIKES to "Likes")) Ficha(nombre, que == q) { que = q }
        }
        Campo(cuanto, { t -> cuanto = t.filter(Char::isDigit).take(9) }, "A cuánto quieres llegar", KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done))
        BotonGordo("Guardar meta", n != null) { poner(Meta(que, n!!)); editando = false }
        BotonFino(if (meta == null) "Cancelar" else "Quitar meta", modifier = Modifier.fillMaxWidth()) { poner(null); editando = false }
    } else {
        if (meta == null) Explica("Se ve en la ventana flotante y la app la celebra en voz alta cuando llegas.")
        BotonFino(if (meta == null) "Poner una meta" else "Cambiar la meta", Icons.Rounded.EmojiEvents, Modifier.fillMaxWidth()) { editando = true }
    }

    if (enVivo && vivo.usuario.isNotEmpty()) { Titulo("Cómo va tu live"); Numeros(vivo) }
    val ultimo = lives.firstOrNull() ?: return
    if (enVivo) return
    var todos by rememberSaveable { mutableStateOf(false) }
    Titulo("Tu último live")
    Numeros(ultimo, compartir)
    if (lives.size > 1) BotonFino(if (todos) "Esconder los anteriores" else "Ver los anteriores", if (todos) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, Modifier.fillMaxWidth()) { todos = !todos }
    if (todos) for (r in lives.drop(1)) {
        Titulo(remember(r.inicio) { SimpleDateFormat("EEE d MMM, h:mm a", Locale.forLanguageTag("es-MX")).format(Date(r.inicio)) })
        Numeros(r, compartir)
    }
}

@Composable
private fun BarraMeta(m: Meta, r: Resumen) = Box(Modifier.fillMaxWidth().heightIn(min = 44.dp).clip(RoundedCornerShape(14.dp)).background(Tinta.Relleno), Alignment.Center) {
    Row(Modifier.matchParentSize()) { Box(Modifier.fillMaxHeight().fillMaxWidth((m.va(r).toFloat() / m.cuanto).coerceIn(0f, 1f)).background(Color(0xFFA8321F))) }
    Text(m.texto(r), Modifier.padding(12.dp, 8.dp), style = MaterialTheme.typography.titleMedium)
}

@Composable
private fun Numeros(r: Resumen, compartir: ((Resumen) -> Unit)? = null) = Column(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno).padding(16.dp), Arrangement.spacedBy(12.dp),
) {
    for (fila in r.datos.chunked(3)) Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
        for ((n, que) in fila) Column(Modifier.weight(1f)) {
            Text(n, style = MaterialTheme.typography.headlineSmall, color = Tinta.Sol)
            Text(que, style = MaterialTheme.typography.bodyMedium, color = Tinta.Niebla)
        }
    }
    if (r.mejores.isNotEmpty()) Text("Quién donó más: " + r.mejores.joinToString(", ") { (q, n) -> "$q (${miles(n)})" }, style = MaterialTheme.typography.bodyMedium)
    if (compartir != null) BotonFino("Compartir resumen", Icons.Rounded.Share, Modifier.fillMaxWidth()) { compartir(r) }
}
