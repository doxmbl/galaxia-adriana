package app.lectorlive.ui

import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.sp
import app.lectorlive.R

object Tinta {
    val Espacio = Color(0xFF0E0709)
    val Hoja = Color(0xFF1C0F12)
    val Relleno = Color(0xFF32191D)
    val Linea = Color(0xFF6A3A36)
    val Blanco = Color(0xFFFFF7EA)
    val Niebla = Color(0xFFDCC0AE)
    val Sol = Color(0xFFFFC53D)
    val SolBorde = Color(0xFFB8760A)
    val SolApagado = Color(0xFF574329)
    val Rojo = Color(0xFFFF8A80)
    val Carmesi = Color(0xFFE0263C)
    val Verde = Color(0xFF3DDC84)
}

val Titular = FontFamily(Font(R.font.lilita))
val Lectura = FontFamily(Font(R.font.nunito, FontWeight.Normal), Font(R.font.nunito_negrita, FontWeight.Bold))

private val LocalLetra = staticCompositionLocalOf<Float?> { null }

/** La letra elegida en la app. Los diálogos abren su propia ventana y hay que volver a ponérsela. */
@Composable
fun ConLetra(contenido: @Composable () -> Unit) {
    val d = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(d.density, LocalLetra.current ?: d.fontScale), content = contenido)
}

@Composable
fun TemaLector(letra: Float? = null, contenido: @Composable () -> Unit) = MaterialTheme(
    colorScheme = darkColorScheme(
        primary = Tinta.Sol, onPrimary = Tinta.Espacio, secondary = Tinta.Sol, onSecondary = Tinta.Espacio,
        background = Tinta.Espacio, onBackground = Tinta.Blanco, surface = Tinta.Hoja, onSurface = Tinta.Blanco,
        surfaceVariant = Tinta.Relleno, onSurfaceVariant = Tinta.Niebla, surfaceContainerHighest = Tinta.Relleno,
        outline = Tinta.Linea, error = Tinta.Rojo,
    ),
    typography = Typography(
        displaySmall = TextStyle(fontFamily = Titular, fontSize = 34.sp, lineHeight = 37.sp),
        headlineSmall = TextStyle(fontFamily = Titular, fontSize = 23.sp, lineHeight = 27.sp),
        titleMedium = TextStyle(fontFamily = Lectura, fontWeight = FontWeight.Bold, fontSize = 17.sp, lineHeight = 22.sp),
        bodyLarge = TextStyle(fontFamily = Lectura, fontSize = 17.sp, lineHeight = 24.sp),
        bodyMedium = TextStyle(fontFamily = Lectura, fontSize = 15.sp, lineHeight = 20.sp),
        labelLarge = TextStyle(fontFamily = Titular, fontSize = 19.sp),
        labelMedium = TextStyle(fontFamily = Lectura, fontWeight = FontWeight.Bold, fontSize = 13.sp),
    ),
    content = { CompositionLocalProvider(LocalContentColor provides Tinta.Blanco, LocalLetra provides letra) { ConLetra(contenido) } },
)
