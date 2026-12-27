package app.lectorlive.ui

import androidx.compose.animation.core.animateDpAsState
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

@Composable
fun Explica(t: String) = Text(t, style = MaterialTheme.typography.bodyMedium, color = Tinta.Niebla)

@Composable
fun Aviso(t: String) = Text(t, style = MaterialTheme.typography.titleMedium, color = Tinta.Rojo)

@Composable
fun Campo(
    valor: String, alCambiar: (String) -> Unit, nombre: String, teclado: KeyboardOptions, secreto: Boolean = false,
    acciones: KeyboardActions = KeyboardActions.Default, prefijo: String? = null,
) = OutlinedTextField(
    valor, alCambiar, Modifier.fillMaxWidth().semantics { contentDescription = nombre }, singleLine = true, shape = RoundedCornerShape(16.dp),
    label = { Text(nombre, style = MaterialTheme.typography.bodyMedium) },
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
