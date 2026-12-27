package app.lectorlive.ui

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.graphics.drawable.toBitmap
import app.lectorlive.Opciones
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private class AppInstalada(val paquete: String, val nombre: String, val icono: ImageBitmap)

private fun instaladas(c: Context): List<AppInstalada> = c.packageManager
    .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
    .filter { it.activityInfo.packageName != c.packageName }.distinctBy { it.activityInfo.packageName }
    .map { AppInstalada(it.activityInfo.packageName, it.loadLabel(c.packageManager).toString(), it.loadIcon(c.packageManager).toBitmap(96, 96).asImageBitmap()) }
    .sortedBy { it.nombre.lowercase() }

/** [permiso] es si el teléfono deja saber qué app está delante. */
@Composable
internal fun ColumnScope.AjustesCortina(o: Opciones, permiso: Boolean, cambiar: ((Opciones) -> Opciones) -> Unit, pedirPermiso: () -> Unit) {
    val c = LocalContext.current
    var eligiendo by remember { mutableStateOf(false) }

    Titulo("Que no vean tus otras apps")
    Explica("La cortina pone tu live en negro con el letrero «Ya vuelvo». Tú sigues viendo tu pantalla y TikTok no se pausa. Ponla y quítala con el ojo del chat flotante.")
    Interruptor("Cortina automática", "Cae sola al salir de las apps que elijas.", o.cortinaSola) { si -> cambiar { it.copy(cortinaSola = si) } }
    if (o.cortinaSola) {
        if (!permiso) {
            Explica("Para saber cuándo sales de tu juego, activa «Lector Live» en la lista que se abre.")
            BotonGordo("Dar permiso", alTocar = pedirPermiso)
        }
        val nombres = remember(o.visibles) {
            o.visibles.mapNotNull { p -> runCatching { c.packageManager.run { getApplicationLabel(getApplicationInfo(p, 0)).toString() } }.getOrNull() }.sorted()
        }
        Text(if (nombres.isEmpty()) "Elige al menos una app para que empiece a funcionar." else "Se ven: ${nombres.joinToString(", ")}", style = MaterialTheme.typography.bodyLarge)
        BotonFino("Elegir las apps que se ven", Icons.Rounded.Apps, Modifier.fillMaxWidth()) { eligiendo = true }
    }
    Explica("No tapa el teclado, la barra de arriba ni los avisos que saltan: activa «No molestar» y no escribas nada privado. El sonido también se sigue oyendo.")

    if (eligiendo) {
        val apps by produceState<List<AppInstalada>?>(null) { value = withContext(Dispatchers.IO) { instaladas(c) } }
        AlertDialog(
            onDismissRequest = { eligiendo = false }, containerColor = Tinta.Hoja,
            title = { ConLetra { Text("Apps que sí se ven") } },
            text = { ConLetra {
                val lista = apps
                if (lista == null) Box(Modifier.fillMaxWidth().height(120.dp), Alignment.Center) { CircularProgressIndicator(color = Tinta.Sol) }
                else LazyColumn {
                    items(lista, { it.paquete }) { a ->
                        val si = a.paquete in o.visibles
                        Row(
                            Modifier.fillMaxWidth().toggleable(si, role = Role.Checkbox) { cambiar { x -> x.copy(visibles = if (it) x.visibles + a.paquete else x.visibles - a.paquete) } }.padding(vertical = 8.dp),
                            Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
                        ) {
                            Image(a.icono, null, Modifier.size(36.dp))
                            Text(a.nombre, Modifier.weight(1f), color = Tinta.Blanco, style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Checkbox(si, null)
                        }
                    }
                }
            } },
            confirmButton = { TextButton({ eligiendo = false }) { ConLetra { Text("Listo", color = Tinta.Sol) } } },
        )
    }
}
