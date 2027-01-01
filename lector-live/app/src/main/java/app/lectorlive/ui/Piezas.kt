package app.lectorlive.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Botón de juego: se hunde al tocarlo. */
@Composable
fun BotonGordo(texto: String, activo: Boolean = true, icono: ImageVector? = null, modifier: Modifier = Modifier, alTocar: () -> Unit) {
    val toque = remember { MutableInteractionSource() }
    val hundido by toque.collectIsPressedAsState()
    val alto by animateDpAsState(if (hundido || !activo) 0.dp else 5.dp, label = "botón")
    val forma = RoundedCornerShape(18.dp)
    Box(
        modifier.fillMaxWidth().padding(top = 5.dp - alto).clip(forma).background(if (activo) Tinta.SolBorde else Tinta.SolApagado)
            .clickable(toque, null, activo, role = Role.Button, onClick = alTocar).padding(bottom = alto)
    ) {
        Row(
            Modifier.fillMaxWidth().clip(forma).background(if (activo) Tinta.Sol else Tinta.SolApagado).heightIn(min = 54.dp).padding(16.dp, 10.dp),
            Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), Alignment.CenterVertically,
        ) {
            val color = if (activo) Tinta.Espacio else Tinta.Blanco
            icono?.let { Icon(it, null, tint = color) }
            Text(texto, color = color, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
        }
    }
}

@Composable
fun BotonFino(texto: String, icono: ImageVector? = null, modifier: Modifier = Modifier, alTocar: () -> Unit) = Row(
    modifier.clip(RoundedCornerShape(16.dp)).border(1.5.dp, Tinta.Linea, RoundedCornerShape(16.dp)).clickable(role = Role.Button, onClick = alTocar)
        .heightIn(min = 48.dp).padding(16.dp, 10.dp),
    Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Alignment.CenterVertically,
) {
    icono?.let { Icon(it, null, Modifier.size(22.dp), Tinta.Sol) }
    Text(texto, style = MaterialTheme.typography.titleMedium, color = Tinta.Blanco)
}

@Composable
fun Titulo(t: String) = Text(t, Modifier.padding(top = 14.dp).semantics { heading() }, style = MaterialTheme.typography.headlineSmall)

/** En las pruebas todo está desplegado. */
val LocalDesplegado = staticCompositionLocalOf { false }

/** Un grupo de ajustes que se abre al tocar su título: a la vista queda solo lo que se usa siempre. */
@Composable
fun Seccion(t: String, abierta: Boolean = false, contenido: @Composable ColumnScope.() -> Unit) {
    val todo = LocalDesplegado.current
    var si by rememberSaveable(t) { mutableStateOf(abierta || todo) }
    val giro by animateFloatAsState(if (si) 180f else 0f, label = "flecha")
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno.copy(alpha = .45f)).padding(horizontal = 14.dp)) {
        Row(Modifier.fillMaxWidth().toggleable(si, role = Role.Button) { si = it }.semantics { stateDescription = if (si) "Abierto" else "Cerrado" }.heightIn(min = 56.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
            Text(t, Modifier.weight(1f).semantics { heading() }, fontSize = 20.sp, style = MaterialTheme.typography.headlineSmall)
            Icon(Icons.Rounded.KeyboardArrowDown, null, Modifier.size(26.dp).rotate(giro), Tinta.Sol)
        }
        AnimatedVisibility(si) { Column(Modifier.fillMaxWidth().padding(bottom = 14.dp), Arrangement.spacedBy(12.dp), content = contenido) }
    }
}

@Composable
fun Explica(t: String) = Text(t, style = MaterialTheme.typography.bodyMedium, color = Tinta.Niebla)

@Composable
fun Aviso(t: String) = Text(t, style = MaterialTheme.typography.titleMedium, color = Tinta.Rojo)

@Composable
fun Campo(
    valor: String, alCambiar: (String) -> Unit, nombre: String, teclado: KeyboardOptions, secreto: Boolean = false,
    acciones: KeyboardActions = KeyboardActions.Default, prefijo: String? = null, ejemplo: String? = null, lineas: Int = 1,
) = OutlinedTextField(
    valor, alCambiar, Modifier.fillMaxWidth().semantics { contentDescription = nombre }, singleLine = lineas == 1, minLines = lineas, maxLines = if (lineas == 1) 1 else 6, shape = RoundedCornerShape(16.dp),
    label = { Text(nombre, style = MaterialTheme.typography.bodyMedium) },
    placeholder = ejemplo?.let { { Text(it, style = MaterialTheme.typography.bodyLarge, color = Tinta.Niebla) } },
    prefix = prefijo?.let { { Text(it, style = MaterialTheme.typography.bodyLarge) } },
    visualTransformation = if (secreto) PasswordVisualTransformation() else VisualTransformation.None,
    keyboardOptions = teclado, keyboardActions = acciones, textStyle = MaterialTheme.typography.bodyLarge,
    colors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = Tinta.Relleno, unfocusedContainerColor = Tinta.Relleno,
        unfocusedBorderColor = Tinta.Linea, focusedBorderColor = Tinta.Sol,
        focusedLabelColor = Tinta.Niebla, unfocusedLabelColor = Tinta.Niebla,
    ),
)

@Composable
fun Interruptor(titulo: String, detalle: String?, activo: Boolean, alCambiar: (Boolean) -> Unit) = Row(
    Modifier.fillMaxWidth().toggleable(activo, role = Role.Switch, onValueChange = alCambiar).heightIn(min = 52.dp).padding(vertical = 6.dp),
    Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
) {
    Column(Modifier.weight(1f)) {
        Text(titulo, style = MaterialTheme.typography.titleMedium)
        detalle?.let { Explica(it) }
    }
    Switch(
        activo, null, colors = SwitchDefaults.colors(
            checkedTrackColor = Tinta.Verde, checkedThumbColor = Color.White, checkedBorderColor = Tinta.Verde,
            uncheckedTrackColor = Tinta.Relleno, uncheckedThumbColor = Tinta.Niebla, uncheckedBorderColor = Tinta.Linea,
        )
    )
}

@Composable
fun RowScope.Eleccion(nombre: String, muestra: String, elegida: Boolean, alElegir: () -> Unit) = Column(
    Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(16.dp)).background(if (elegida) Tinta.Sol else Tinta.Relleno)
        .border(1.dp, if (elegida) Tinta.Sol else Tinta.Linea, RoundedCornerShape(16.dp))
        .selectable(elegida, role = Role.RadioButton, onClick = alElegir).heightIn(min = 68.dp).padding(8.dp, 10.dp),
    Arrangement.Center, Alignment.CenterHorizontally,
) {
    val color = if (elegida) Tinta.Espacio else Tinta.Blanco
    Text(muestra, color = color, style = MaterialTheme.typography.headlineSmall, maxLines = 1)
    Text(nombre, color = color, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
}

@Composable
fun Ajuste(titulo: String, valor: String, actual: Float, rango: ClosedFloatingPointRange<Float>, pasos: Int = 0, alCambiar: (Float) -> Unit) =
    Column(Modifier.padding(top = 6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(titulo, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
            Text(valor, style = MaterialTheme.typography.titleMedium, color = Tinta.Sol)
        }
        Slider(
            actual, alCambiar, Modifier.semantics { contentDescription = titulo }, valueRange = rango, steps = pasos,
            colors = SliderDefaults.colors(
                inactiveTrackColor = Tinta.Relleno, activeTickColor = Color.Transparent, inactiveTickColor = Color.Transparent,
            ),
        )
    }

/** Opción pequeña que se enciende y se apaga. */
@Composable
fun Ficha(texto: String, elegida: Boolean, icono: ImageVector? = null, alTocar: () -> Unit) = Row(
    Modifier.clip(RoundedCornerShape(14.dp)).background(if (elegida) Tinta.Sol else Tinta.Relleno)
        .border(1.dp, if (elegida) Tinta.Sol else Tinta.Linea, RoundedCornerShape(14.dp))
        .selectable(elegida, role = Role.Checkbox, onClick = alTocar).heightIn(min = 44.dp).padding(14.dp, 8.dp),
    Arrangement.spacedBy(6.dp), Alignment.CenterVertically,
) {
    val color = if (elegida) Tinta.Espacio else Tinta.Blanco
    icono?.let { Icon(it, null, Modifier.size(18.dp), color) }
    Text(texto, color = color, style = MaterialTheme.typography.titleMedium, fontSize = 15.sp, maxLines = 1)
}

/** Fichas que pasan a la línea siguiente cuando no caben. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Fichas(contenido: @Composable FlowRowScope.() -> Unit) =
    FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp), content = contenido)

/** Bloque con fondo, para agrupar lo que va junto. */
@Composable
fun Tarjeta(modifier: Modifier = Modifier, contenido: @Composable ColumnScope.() -> Unit) =
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Tinta.Relleno).padding(16.dp, 14.dp), Arrangement.spacedBy(8.dp), content = contenido)

/** Para lo que no se puede deshacer. */
@Composable
fun BotonPeligro(texto: String, seguro: String, icono: ImageVector? = null, alTocar: () -> Unit) {
    var preguntando by remember { mutableStateOf(false) }
    if (!preguntando) BotonFino(texto, icono, Modifier.fillMaxWidth()) { preguntando = true }
    else Tarjeta {
        Text(seguro, style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            BotonFino("No", modifier = Modifier.weight(1f)) { preguntando = false }
            Row(
                Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(Tinta.Rojo).clickable(role = Role.Button) { preguntando = false; alTocar() }.heightIn(min = 48.dp).padding(16.dp, 10.dp),
                Arrangement.Center, Alignment.CenterVertically,
            ) { Text("Sí", style = MaterialTheme.typography.titleMedium, color = Tinta.Espacio) }
        }
    }
}
