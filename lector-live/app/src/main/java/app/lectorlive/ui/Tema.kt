package app.lectorlive.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import app.lectorlive.R

/** Océano, espuma y botes de pintura: los colores del planeta que pintará la audiencia. */
object Pintura {
    val Oceano = Color(0xFF0F5C6E)
    val Hondo = Color(0xFF0A3440)
    val Espuma = Color(0xFFEDF4F0)
    val Orilla = Color(0xFFD3E4DE)
    val Tomate = Color(0xFFC93A24)
    val Maiz = Color(0xFFFFC83D)
    val Apagado = Color(0xFF47656C)
}

val Titular = FontFamily(Font(R.font.gabarito, FontWeight.Bold))
val Lectura = FontFamily(Font(R.font.atkinson, FontWeight.Normal), Font(R.font.atkinson_negrita, FontWeight.Bold))

@Composable
fun TemaLector(contenido: @Composable () -> Unit) = MaterialTheme(
    colorScheme = lightColorScheme(
        primary = Pintura.Oceano, onPrimary = Color.White,
        secondary = Pintura.Tomate, onSecondary = Color.White,
        background = Pintura.Espuma, onBackground = Pintura.Hondo,
        surface = Pintura.Espuma, onSurface = Pintura.Hondo,
        surfaceVariant = Pintura.Orilla, onSurfaceVariant = Pintura.Apagado,
        surfaceContainerHighest = Pintura.Orilla, outline = Pintura.Apagado,
        error = Pintura.Tomate,
    ),
    typography = Typography(
        displaySmall = TextStyle(fontFamily = Titular, fontWeight = FontWeight.Bold, fontSize = 36.sp, lineHeight = 39.sp),
        headlineSmall = TextStyle(fontFamily = Titular, fontWeight = FontWeight.Bold, fontSize = 24.sp, lineHeight = 28.sp),
        titleMedium = TextStyle(fontFamily = Lectura, fontWeight = FontWeight.Bold, fontSize = 17.sp, lineHeight = 23.sp),
        bodyLarge = TextStyle(fontFamily = Lectura, fontSize = 17.sp, lineHeight = 25.sp),
        bodyMedium = TextStyle(fontFamily = Lectura, fontSize = 15.sp, lineHeight = 21.sp),
        bodySmall = TextStyle(fontFamily = Lectura, fontSize = 14.sp, lineHeight = 19.sp),
        labelLarge = TextStyle(fontFamily = Lectura, fontWeight = FontWeight.Bold, fontSize = 16.sp),
    ),
    content = contenido,
)
