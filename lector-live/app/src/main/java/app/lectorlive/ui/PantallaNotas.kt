package app.lectorlive.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import app.lectorlive.nucleo.Extras
import app.lectorlive.nucleo.Nota
import app.lectorlive.servicio.VistaNota
import java.util.UUID

private val NOMBRES = listOf("Negro y dorado", "Dorado", "Carmesí", "Hueso", "Verde", "Sin fondo")

/** Notas para uno mismo, y las que se quieran enseñar en el live: un número, un aviso, una foto o un QR. */
@Composable
fun ColumnScope.PantallaNotas(notas: List<Nota>, encima: Boolean, cambiar: ((List<Nota>) -> List<Nota>) -> Unit, elegirFoto: () -> Unit, pedirEncima: () -> Unit, demo: () -> Unit, aviso: String? = null) {
    fun poner(n: Nota) = cambiar { l -> l.map { if (it.id == n.id) n else it } }
    Titulo("Notas")
    Explica("Apunta lo que quieras. Las que pongas a flotar se ven encima del juego y en tu live: tu número, un aviso o un QR.")
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        val llena = notas.size >= Extras.MAXIMO_NOTAS
        Box(Modifier.weight(1f)) { BotonGordo("Nota", !llena, Icons.Rounded.EditNote) { cambiar { listOf(Nota(UUID.randomUUID().toString())) + it } } }
        Box(Modifier.weight(1f)) { BotonGordo("Foto o QR", !llena, Icons.Rounded.AddPhotoAlternate, alTocar = elegirFoto) }
    }
    aviso?.let { Aviso(it) }
    if (notas.any { it.flota } && !encima) {
        Aviso("Falta el permiso para mostrarlas encima de otras apps.")
        BotonFino("Dar permiso", modifier = Modifier.fillMaxWidth(), alTocar = pedirEncima)
    }
    if (notas.isEmpty()) {
        Titulo("Empieza con una de estas")
        for ((t, c) in listOf("Mi número: 999 999 999" to 1, "Sígueme para jugar contigo" to 2, "Hoy hay sorteo a las 9" to 4)) BotonFino(t, Icons.Rounded.EditNote, Modifier.fillMaxWidth()) { cambiar { listOf(Nota(UUID.randomUUID().toString(), t, flota = true, color = c)) + it } }
    }
    for (n in notas) key(n.id) {
        Tarjeta {
            if (n.imagen == null) CampoNota(n.texto) { poner(n.copy(texto = it)) }
            else {
                val foto = remember(n.imagen) { VistaNota.leer(n.imagen, 600)?.asImageBitmap() }
                if (foto == null) Explica("Esta foto ya no está en el teléfono.")
                else Image(foto, "Tu foto", Modifier.fillMaxWidth().heightIn(max = 190.dp).clip(RoundedCornerShape(12.dp)), contentScale = ContentScale.Fit)
            }
            Interruptor("Flotando", if (n.flota) "Se ve encima mientras el chat está conectado." else null, n.flota) { si -> poner(n.copy(flota = si)) }
            if (n.flota && n.imagen == null) Row(Modifier.fillMaxWidth().selectableGroup(), Arrangement.SpaceBetween) {
                VistaNota.COLORES.forEachIndexed { i, (fondo, letra) ->
                    Box(
                        Modifier.size(44.dp).clip(CircleShape).background(if (fondo == 0) Tinta.Hoja else Color(fondo)).border(if (n.color == i) 3.dp else 1.dp, if (n.color == i) Tinta.Blanco else Tinta.Linea, CircleShape)
                            .selectable(n.color == i, role = Role.RadioButton) { poner(n.copy(color = i)) }.semantics { contentDescription = NOMBRES[i] },
                        Alignment.Center,
                    ) { Text("Aa", color = Color(letra), style = MaterialTheme.typography.titleMedium) }
                }
            }
            BotonPeligro("Borrar", "¿Borrar esta ${if (n.imagen == null) "nota" else "foto"}?", Icons.Rounded.DeleteOutline) { cambiar { l -> l.filter { it.id != n.id } } }
        }
    }
    if (notas.any { it.flota }) {
        Explica("Para moverlas, abre el chat flotante y arrástralas. Con los botones de arriba cambias su tamaño. Al cerrar el chat se quedan quietas y los toques pasan al juego.")
        if (encima) BotonFino("Verlas en la demostración", Icons.Rounded.PlayArrow, Modifier.fillMaxWidth(), demo)
    }
}

/** Escribe sin esperar al guardado: así el cursor no salta. */
@Composable
private fun CampoNota(valor: String, alCambiar: (String) -> Unit) {
    var t by remember { mutableStateOf(valor) }
    OutlinedTextField(
        t, { t = it.take(2_000); alCambiar(t) }, Modifier.fillMaxWidth().semantics { contentDescription = "Texto de la nota" }, minLines = 2, maxLines = 10, shape = RoundedCornerShape(14.dp),
        placeholder = { Text("Escribe aquí", style = MaterialTheme.typography.bodyLarge, color = Tinta.Niebla) }, textStyle = MaterialTheme.typography.bodyLarge,
        colors = OutlinedTextFieldDefaults.colors(focusedContainerColor = Tinta.Hoja, unfocusedContainerColor = Tinta.Hoja, unfocusedBorderColor = Tinta.Linea, focusedBorderColor = Tinta.Sol),
    )
}
