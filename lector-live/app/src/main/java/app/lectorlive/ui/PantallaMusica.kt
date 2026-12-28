package app.lectorlive.ui

import android.view.KeyEvent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.lectorlive.Opciones
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Pista
import kotlin.math.roundToInt

/** Lo que la pestaña de música puede pedir. */
class MandoMusica(
    val agregar: () -> Unit = {}, val alternar: () -> Unit = {}, val tocar: (Int) -> Unit = {}, val mover: (Int) -> Unit = {},
    val quitar: (String) -> Unit = {}, val mandar: (Int) -> Unit = {}, val incluida: (Pista) -> Unit = {},
)

@Composable
internal fun ColumnScope.MusicaPropia(o: Opciones, l: ListaMusica, aviso: String?, cambiar: ((Opciones) -> Opciones) -> Unit, mando: MandoMusica) {
    Titulo("Tu música")
    val pista = l.pista
    if (pista == null) Explica("Añade canciones guardadas en tu teléfono. Suenan de fondo en el live y bajan solas cuando habla la voz.")
    else {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno).padding(16.dp, 12.dp), Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
            Text(pista.nombre, style = MaterialTheme.typography.titleMedium, fontSize = 19.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Mando(Icons.Rounded.SkipPrevious, "Canción anterior") { mando.mover(-1) }
                Mando(if (l.sonando) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, if (l.sonando) "Pausar" else "Tocar", true, mando.alternar)
                Mando(Icons.Rounded.SkipNext, "Canción siguiente") { mando.mover(1) }
            }
        }
        Ajuste("Volumen de la música", "${(o.volumenMusica * 100).roundToInt()} %", o.volumenMusica, 0f..1f) { n -> cambiar { it.copy(volumenMusica = n) } }
    }
    aviso?.let { Aviso(it) }
    BotonGordo("Añadir canciones", icono = Icons.Rounded.Add, alTocar = mando.agregar)
    l.pistas.forEachIndexed { i, p ->
        val esta = i == l.actual
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (esta) Tinta.Relleno else Tinta.Relleno.copy(alpha = 0f))
                .clickable(onClickLabel = "Tocar", role = Role.Button) { mando.tocar(i) }.padding(start = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(if (esta && l.sonando) Icons.AutoMirrored.Rounded.VolumeUp else Icons.Rounded.MusicNote, null, Modifier.size(20.dp), if (esta) Tinta.Sol else Tinta.Niebla)
            Text(p.nombre, Modifier.weight(1f).padding(horizontal = 12.dp), style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
            IconButton({ mando.quitar(p.uri) }) { Icon(Icons.Rounded.Close, "Quitar ${p.nombre}", tint = Tinta.Niebla) }
        }
    }

    Titulo("Música incluida")
    Explica("Hecha para esta app: puedes usarla en tus lives. Toca una para ponerla en tu lista.")
    Fichas { for (p in Pista.INCLUIDAS) { val si = l.pistas.any { it.uri == p.uri }; Ficha(p.nombre, si, if (si) Icons.Rounded.Check else Icons.Rounded.Add) { mando.incluida(p) } } }

    Titulo("Spotify y otras apps")
    Explica("Pon tu música en Spotify, YouTube Music u otra app y contrólala desde aquí, sin salir.")
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) {
        Mando(Icons.Rounded.SkipPrevious, "Anterior en la otra app") { mando.mandar(KeyEvent.KEYCODE_MEDIA_PREVIOUS) }
        Mando(Icons.Rounded.PlayArrow, "Tocar o pausar en la otra app", true) { mando.mandar(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) }
        Mando(Icons.Rounded.SkipNext, "Siguiente en la otra app") { mando.mandar(KeyEvent.KEYCODE_MEDIA_NEXT) }
    }
    Interruptor("Bajarla cuando habla la voz", "También puede bajar un momento el sonido de tu juego.", o.bajarOtras) { si -> cambiar { it.copy(bajarOtras = si) } }

    Titulo("Antes de ponerla en vivo")
    Explica("Lo que descargas dentro de Spotify o YouTube queda bloqueado en esa app y aquí no aparece. Sirven los archivos de audio de tu teléfono, como MP3 o M4A.")
    Explica("TikTok puede silenciar o cortar un live con canciones que no tienes permiso para usar. La música libre de derechos no da ese problema.")
}

@Composable
private fun Mando(icono: ImageVector, nombre: String, grande: Boolean = false, alTocar: () -> Unit) = Box(
    Modifier.size(if (grande) 60.dp else 48.dp).clip(CircleShape).background(if (grande) Tinta.Sol else Tinta.Relleno)
        .clickable(role = Role.Button, onClick = alTocar).semantics { contentDescription = nombre },
    Alignment.Center,
) { Icon(icono, null, Modifier.size(if (grande) 34.dp else 28.dp), if (grande) Tinta.Espacio else Tinta.Blanco) }
