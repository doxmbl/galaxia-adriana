package app.lectorlive.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import app.lectorlive.R
import app.lectorlive.nucleo.MarcoLive
import app.lectorlive.servicio.VistaMarco
import org.json.JSONObject

private val DIBUJOS = mapOf("rey" to R.drawable.marco_rey, "vacio" to R.drawable.marco_vacio, "guerrero" to R.drawable.marco_guerrero, "ninja" to R.drawable.marco_ninja, "cubos" to R.drawable.marco_cubos)

/** El overlay del live: estilo, nombre, redes y datos en vivo. */
@Composable
fun ColumnScope.PantallaMarco(m: MarcoLive, encima: Boolean, cambiar: ((MarcoLive) -> MarcoLive) -> Unit, elegir: (arriba: Boolean) -> Unit, pedirEncima: () -> Unit, demo: () -> Unit) {
    Titulo("Marco animado")
    Explica("Un overlay para tu live. Sale con el teléfono de pie, arriba y abajo. Si lo acuestas para jugar, se quita solo y no te tapa nada.")
    var muestra by remember { mutableStateOf<VistaMarco?>(null) }
    AndroidView(
        { c -> VistaMarco(c, "muestra").also { muestra = it } }, Modifier.fillMaxWidth().aspectRatio(.88f).clip(RoundedCornerShape(18.dp)),
        update = { it.poner(m) }, onRelease = { muestra = null; it.destroy() },
    )
    BotonFino("Probar un regalo", Icons.Rounded.CardGiftcard, Modifier.fillMaxWidth()) {
        muestra?.recibir(JSONObject().put("tipo", "regalo").put("id", "prueba").put("nombre", "Sofía").put("regalo", "Rosa").put("cantidad", 5).put("monedas", 5))
    }
    Interruptor("Poner el marco en mi live", "Aparece al conectar, fuera de esta app.", m.activo) { si -> cambiar { it.copy(activo = si) } }
    if (m.activo && !encima) BotonFino("Dar permiso para mostrarlo encima", modifier = Modifier.fillMaxWidth(), alTocar = pedirEncima)
    if (m.activo && encima) BotonFino("Verlo en la demostración", Icons.Rounded.PlayArrow, Modifier.fillMaxWidth(), demo)

    Titulo("Estilo")
    Row(Modifier.horizontalScroll(rememberScrollState()).selectableGroup(), Arrangement.spacedBy(10.dp)) {
        for ((k, nombre) in MarcoLive.ESTILOS) Column(
            Modifier.width(116.dp).selectable(m.estilo == k, role = Role.RadioButton) { cambiar { it.copy(estilo = k) } }, Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally,
        ) {
            Image(painterResource(DIBUJOS.getValue(k)), null, Modifier.fillMaxWidth().aspectRatio(1.1f).clip(RoundedCornerShape(16.dp)).border(if (m.estilo == k) 3.dp else 1.dp, if (m.estilo == k) Tinta.Sol else Tinta.Linea, RoundedCornerShape(16.dp)), contentScale = ContentScale.Crop)
            Text(nombre, color = if (m.estilo == k) Tinta.Sol else Tinta.Blanco, style = MaterialTheme.typography.labelMedium, maxLines = 1)
        }
    }
    Interruptor("Con movimiento", "Apagado, gasta menos batería.", m.movimiento) { si -> cambiar { it.copy(movimiento = si) } }

    Titulo("Tu nombre y tus redes")
    val listo = KeyboardOptions(imeAction = ImeAction.Next)
    var titulo by remember { mutableStateOf(m.titulo) }
    Campo(titulo, { titulo = it.take(22); cambiar { o -> o.copy(titulo = titulo.trim()) } }, "Nombre grande", listo)
    m.redes.forEachIndexed { i, (red, quien) ->
        var t by remember { mutableStateOf(quien) }
        var abierto by remember { mutableStateOf(false) }
        fun poner(r: Pair<String, String>) = cambiar { o -> o.copy(redes = o.redes.mapIndexed { j, v -> if (i == j) r else v }) }
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
            Box(Modifier.weight(.42f)) {
                BotonFino(red, Icons.Rounded.ExpandMore, Modifier.fillMaxWidth()) { abierto = true }
                DropdownMenu(abierto, { abierto = false }) { for (r in MarcoLive.REDES) DropdownMenuItem({ Text(r) }, { abierto = false; poner(r to t) }) }
            }
            Box(Modifier.weight(.58f)) { Campo(t, { t = it.take(24); poner(red to t.trim()) }, "Usuario", listo) }
        }
    }

    Titulo("Datos en vivo")
    Explica("Con tu nombre puesto caben tres.")
    Fichas { for ((k, n) in MarcoLive.DATOS) Ficha(n, k in m.datos) { cambiar { o -> o.copy(datos = if (k in o.datos) o.datos - k else o.datos + k) } } }

    Titulo("Tamaño")
    for (arriba in listOf(true, false)) {
        Text(if (arriba) "Franja de arriba" else "Franja de abajo", style = MaterialTheme.typography.titleMedium)
        Slider(if (arriba) m.arriba else m.abajo, { v -> cambiar { if (arriba) it.copy(arriba = v) else it.copy(abajo = v) } }, valueRange = MarcoLive.ALTO)
    }
    Interruptor("Dejar pasar los toques", "Para usar botones del juego que queden debajo. El marco se ve un poco transparente.", m.traspasa) { si -> cambiar { it.copy(traspasa = si) } }

    Titulo("Con el teléfono acostado")
    Interruptor("Ponerlo también acostado", "Son dos columnas a los lados y tapan parte del juego, también la palanca y las habilidades. Mejor solo para charlar.", m.acostado) { si -> cambiar { it.copy(acostado = si) } }
    if (m.acostado) {
        Text("Ancho de las columnas", style = MaterialTheme.typography.titleMedium)
        Slider(m.lado, { v -> cambiar { it.copy(lado = v) } }, valueRange = MarcoLive.LADO)
    }

    Titulo("Tus propias imágenes")
    Explica("Cambia el dibujo por una foto tuya. También se mueve.")
    for (arriba in listOf(true, false)) {
        val hay = (if (arriba) m.fotoArriba else m.fotoAbajo) != null
        BotonFino(if (arriba) "Imagen de arriba" else "Imagen de abajo", Icons.Rounded.AddPhotoAlternate, Modifier.fillMaxWidth()) { elegir(arriba) }
        if (hay) BotonFino("Volver al dibujo ${if (arriba) "de arriba" else "de abajo"}", Icons.Rounded.Refresh, Modifier.fillMaxWidth()) { cambiar { if (arriba) it.copy(fotoArriba = null) else it.copy(fotoAbajo = null) } }
    }
}
