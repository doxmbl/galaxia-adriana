package app.lectorlive.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.lectorlive.Opciones
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.ModoNombre
import app.lectorlive.nucleo.OpcionesVoz
import app.lectorlive.nucleo.Persona
import app.lectorlive.red.Estado
import app.lectorlive.red.EstadoLive
import kotlin.math.roundToInt

private val margen = 24.dp
private val ejemplo = Persona("1", "luna.k", "꧁𝓛𝓾𝓷𝓪𝓻𝓪꧂")
private const val MENSAJE = "¿qué juegas hoy?"

@Composable
fun PantallaEntrar(
    ocupado: Boolean, aviso: String?, encima: Boolean, pedirEncima: () -> Unit, demo: () -> Unit,
    acceder: (correo: String, contrasena: String, nueva: Boolean) -> Unit,
) {
    var nueva by rememberSaveable { mutableStateOf(true) }
    var correo by rememberSaveable { mutableStateOf("") }
    var contrasena by remember { mutableStateOf("") }
    val lista = correo.contains('@') && contrasena.length >= 8 && !ocupado

    Column(Modifier.fillMaxSize().background(Pintura.Espuma).imePadding().verticalScroll(rememberScrollState())) {
        Oceano {
            Text("Tú juegas.\nTu chat te habla.", style = MaterialTheme.typography.displaySmall, modifier = Modifier.semantics { heading() })
            Spacer(Modifier.height(20.dp))
            Globo(ejemplo.apodo, MENSAJE)
            Spacer(Modifier.height(14.dp))
            Text("Luego lo oyes así: «Lunara dice: $MENSAJE»", style = MaterialTheme.typography.bodyMedium)
        }
        Column(Modifier.padding(margen).navigationBarsPadding(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Titulo(if (nueva) "Crea tu cuenta" else "Entra en tu cuenta")
            Text(
                if (nueva) "Al crearla queda en espera hasta que el administrador la apruebe. No usamos tu contraseña de TikTok; elige una distinta."
                else "Usa el correo y la contraseña con los que te registraste aquí.",
                style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado,
            )
            Campo(correo, { correo = it }, "Correo", KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
            Campo(
                contrasena, { contrasena = it }, "Contraseña",
                KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                ayuda = if (nueva) "8 caracteres o más" else null, secreto = true,
            ) { if (lista) acceder(correo, contrasena, nueva) }
            aviso?.let { Aviso(it) }
            Boton(if (ocupado) "Un momento…" else if (nueva) "Crear cuenta" else "Entrar", lista) { acceder(correo, contrasena, nueva) }
            TextButton({ nueva = !nueva }, Modifier.heightIn(min = 48.dp)) {
                Text(if (nueva) "Ya tengo cuenta" else "Crear una cuenta nueva", style = MaterialTheme.typography.labelLarge)
            }
            Demostracion(encima, pedirEncima, demo)
        }
    }
}

@Composable
fun PantallaInicio(
    opciones: Opciones, live: EstadoLive, cuenta: Estado?, correo: String, aviso: String?, encima: Boolean, ocupado: Boolean,
    cambiar: ((Opciones) -> Opciones) -> Unit, pedirEncima: () -> Unit, conectar: (String) -> Unit, desconectar: () -> Unit,
    demo: () -> Unit, comprobar: () -> Unit, escuchar: (String) -> Unit, salir: () -> Unit,
) {
    fun voz(f: (OpcionesVoz) -> OpcionesVoz) = cambiar { it.copy(voz = f(it.voz)) }

    Column(Modifier.fillMaxSize().background(Pintura.Espuma).imePadding().verticalScroll(rememberScrollState())) {
        Oceano {
            when {
                live !is EstadoLive.Parado -> EnMarcha(live, opciones.usuario, conectar, desconectar)
                cuenta == Estado.PENDIENTE || cuenta == Estado.BLOQUEADO -> {
                    val espera = cuenta == Estado.PENDIENTE
                    Encabezado(if (espera) "Tu cuenta está en espera" else "Tu cuenta está bloqueada")
                    Text(
                        if (espera) "El administrador tiene que aprobar $correo. Mientras tanto puedes probar la demostración y dejar la voz a tu gusto."
                        else "No puedes conectarte a un live. Habla con el administrador.",
                        style = MaterialTheme.typography.bodyLarge,
                    )
                    if (espera) BotonClaro(if (ocupado) "Comprobando…" else "Comprobar otra vez", !ocupado, comprobar)
                }
                !encima -> {
                    Encabezado("Falta un permiso")
                    Text(
                        "Android pide tu permiso para que el chat flote sobre tu juego. Toca el botón, busca Lector Live y actívalo. Luego vuelve aquí.",
                        style = MaterialTheme.typography.bodyLarge,
                    )
                    BotonClaro("Dar permiso", true, pedirEncima)
                }
                else -> Conectar(opciones.usuario, { u -> cambiar { it.copy(usuario = u) } }, conectar)
            }
        }

        Column(Modifier.padding(horizontal = margen).navigationBarsPadding(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Spacer(Modifier.height(12.dp))
            aviso?.let { Aviso(it) }

            Titulo("Cómo suena")
            val frase = Frases.de(Evento.Comentario(ejemplo, MENSAJE), opciones.voz.copy(leerComentarios = true))!!.texto
            Text("Alguien con letras raras escribe:", style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado)
            Globo(ejemplo.apodo, MENSAJE)
            Text("Y tú oyes:", style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado)
            Text("«$frase»", style = MaterialTheme.typography.headlineSmall)
            BotonSuave("Escuchar") { escuchar(frase) }

            Column(Modifier.selectableGroup()) {
                Opcion("Nombre completo", "Quita los adornos y lo dice entero.", opciones.voz.modoNombre == ModoNombre.COMPLETO) {
                    voz { it.copy(modoNombre = ModoNombre.COMPLETO) }
                }
                Opcion("Solo las primeras letras", "Útil si los nombres son muy largos.", opciones.voz.modoNombre == ModoNombre.PRIMERAS_LETRAS) {
                    voz { it.copy(modoNombre = ModoNombre.PRIMERAS_LETRAS) }
                }
                AnimatedVisibility(opciones.voz.modoNombre == ModoNombre.PRIMERAS_LETRAS) {
                    Ajuste("Cuántas letras", "${opciones.voz.letras}", opciones.voz.letras.toFloat(), 1f..10f, 8) { v ->
                        voz { it.copy(letras = v.roundToInt()) }
                    }
                }
                Opcion("Sin nombre", "Solo lee el mensaje.", opciones.voz.modoNombre == ModoNombre.SIN_NOMBRE) {
                    voz { it.copy(modoNombre = ModoNombre.SIN_NOMBRE) }
                }
            }

            Titulo("Qué te lee")
            Interruptor("Voz", "Apágala para ver el chat en silencio.", opciones.vozActiva) { v -> cambiar { it.copy(vozActiva = v) } }
            AnimatedVisibility(opciones.vozActiva) {
                Column {
                    Interruptor("Comentarios", "Si el chat va muy rápido, lee los más nuevos.", opciones.voz.leerComentarios) { v -> voz { it.copy(leerComentarios = v) } }
                    Interruptor("Regalos", "Pasan delante de los comentarios. Un combo se anuncia una sola vez.", opciones.voz.leerRegalos) { v -> voz { it.copy(leerRegalos = v) } }
                    Interruptor("Dar las gracias", "Agradece cada regalo por ti.", opciones.voz.agradecer) { v -> voz { it.copy(agradecer = v) } }
                    Interruptor("Seguidores nuevos", "Avisa cuando alguien te sigue.", opciones.voz.leerSeguidores) { v -> voz { it.copy(leerSeguidores = v) } }
                    Interruptor("Entradas", "Avisa de cada persona que llega. En lives grandes habla mucho.", opciones.voz.leerEntradas) { v -> voz { it.copy(leerEntradas = v) } }
                }
            }
            Ajuste("Velocidad de la voz", when {
                opciones.velocidad < 0.95f -> "Lenta"; opciones.velocidad < 1.25f -> "Normal"; opciones.velocidad < 1.65f -> "Rápida"; else -> "Muy rápida"
            }, opciones.velocidad, 0.7f..2f, 0) { v -> cambiar { it.copy(velocidad = v) } }
            Ajuste("Volumen de la voz", "${(opciones.volumen * 100).roundToInt()} %", opciones.volumen, 0.1f..1f, 0) { v -> cambiar { it.copy(volumen = v) } }

            Titulo("El chat sobre tu juego")
            Text(
                "Toca la burbuja amarilla para abrir o cerrar el chat y arrástrala para moverlo. Mantenla presionada para ver el ranking. Con «Fijar», los toques pasan al juego; toca la burbuja para soltarlo.",
                style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado,
            )
            Box(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Pintura.Maiz).padding(14.dp)
            ) {
                Text(
                    buildAnnotatedString {
                        withStyle(SpanStyle(color = Color(0xFF8EDBEA), fontWeight = FontWeight.Bold)) { append("Sofía") }
                        append("  así se verá tu chat")
                    },
                    Modifier.clip(RoundedCornerShape(12.dp)).background(Pintura.Hondo.copy(alpha = opciones.opacidad)).padding(12.dp, 9.dp),
                    color = Color.White, fontSize = opciones.tamanoTexto.sp, style = MaterialTheme.typography.bodyMedium,
                )
            }
            Ajuste("Tamaño del texto", "${opciones.tamanoTexto.roundToInt()}", opciones.tamanoTexto, 11f..22f, 10) { v -> cambiar { it.copy(tamanoTexto = v) } }
            Ajuste("Fondo", if (opciones.opacidad < .55f) "Transparente" else if (opciones.opacidad < .85f) "Medio" else "Sólido", opciones.opacidad, 0.4f..1f, 0) { v -> cambiar { it.copy(opacidad = v) } }
            Interruptor("Vibrar con los regalos", "Para notarlo aunque juegues con el volumen bajo.", opciones.vibrar) { v -> cambiar { it.copy(vibrar = v) } }

            Demostracion(encima, pedirEncima, demo)

            Titulo("Tu cuenta")
            Text(correo, style = MaterialTheme.typography.bodyLarge)
            Text("Cada cuenta guarda su propio @ de TikTok.", style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado)
            BotonSuave("Cerrar sesión", salir)
            Spacer(Modifier.height(28.dp))
        }
    }
}

@Composable
private fun ColumnScope.Conectar(guardado: String, guardar: (String) -> Unit, conectar: (String) -> Unit) {
    var texto by rememberSaveable(guardado) { mutableStateOf(guardado) }
    val limpio = texto.trim().substringAfterLast("tiktok.com/").removePrefix("@").substringBefore("/").substringBefore("?").lowercase()
    val valido = Regex("[a-z0-9._]{2,24}").matches(limpio)
    val ir = { if (valido) { guardar(limpio); conectar(limpio) } }
    Encabezado("¿Qué live leemos?")
    TextField(
        texto, { texto = it }, Modifier.fillMaxWidth().semantics { contentDescription = "Usuario de TikTok" },
        prefix = { if (!texto.startsWith("@")) Text("@", style = MaterialTheme.typography.bodyLarge) },
        placeholder = { Text("tu usuario de TikTok", style = MaterialTheme.typography.bodyLarge) },
        singleLine = true, textStyle = MaterialTheme.typography.bodyLarge, shape = RoundedCornerShape(16.dp),
        keyboardOptions = KeyboardOptions(KeyboardCapitalization.None, false, KeyboardType.Uri, ImeAction.Go),
        keyboardActions = KeyboardActions { ir() },
        colors = TextFieldDefaults.colors(
            focusedContainerColor = Color.White, unfocusedContainerColor = Color.White,
            focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent,
        ),
    )
    Text("Empieza primero tu live en TikTok. No pedimos tu contraseña de TikTok.", style = MaterialTheme.typography.bodyMedium)
    BotonClaro("Conectar", valido) { ir() }
}

@Composable
private fun ColumnScope.EnMarcha(live: EstadoLive, usuario: String, conectar: (String) -> Unit, desconectar: () -> Unit) {
    val (titulo, detalle) = when (live) {
        is EstadoLive.Conectado -> "Leyendo a @${live.usuario}" to "Ya puedes abrir tu juego. La burbuja se queda encima."
        is EstadoLive.Conectando -> "Conectando…" to (live.motivo?.let { "$it. Lo intentamos otra vez solos." } ?: "Suele tardar unos segundos.")
        is EstadoLive.Error -> "No se pudo conectar" to live.mensaje
        EstadoLive.Parado -> "" to ""
    }
    Encabezado(titulo)
    Text(detalle, style = MaterialTheme.typography.bodyLarge)
    if (live is EstadoLive.Error && usuario.isNotEmpty()) BotonClaro("Conectar", true) { conectar(usuario) }
    TextButton(desconectar, Modifier.heightIn(min = 48.dp)) {
        Text(if (live is EstadoLive.Error) "Cerrar" else "Desconectar", color = Color.White, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
private fun Demostracion(encima: Boolean, pedirEncima: () -> Unit, demo: () -> Unit) {
    Titulo("Pruébalo sin estar en vivo")
    Text(
        if (encima) "Abre la burbuja con comentarios y regalos de mentira durante medio minuto."
        else "Antes, permite que Lector Live se muestre sobre otras apps.",
        style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado,
    )
    BotonSuave(if (encima) "Ver demostración" else "Dar permiso", if (encima) demo else pedirEncima)
}

/** Cabecera de color océano, con la orilla curva por debajo. */
@Composable
private fun Oceano(contenido: @Composable ColumnScope.() -> Unit) = CompositionLocalProvider(LocalContentColor provides Color.White) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(bottomEnd = 72.dp)).background(Pintura.Oceano)
            .statusBarsPadding().padding(margen, 28.dp, margen, 32.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp), content = contenido,
    )
}

@Composable private fun Encabezado(t: String) =
    Text(t, style = MaterialTheme.typography.displaySmall, modifier = Modifier.semantics { heading() })

@Composable private fun Titulo(t: String) =
    Text(t, Modifier.padding(top = 24.dp).semantics { heading() }, style = MaterialTheme.typography.headlineSmall, color = Pintura.Hondo)

@Composable private fun Globo(nombre: String, mensaje: String) = Text(
    buildAnnotatedString {
        withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(nombre) }
        append("\n$mensaje")
    },
    Modifier.clip(RoundedCornerShape(20.dp, 20.dp, 20.dp, 4.dp)).background(Pintura.Maiz).padding(18.dp, 12.dp),
    color = Pintura.Hondo, style = MaterialTheme.typography.bodyLarge,
)

@Composable private fun Aviso(t: String) = Text(t, color = Pintura.Tomate, style = MaterialTheme.typography.titleMedium)

@Composable private fun Boton(t: String, activo: Boolean, alTocar: () -> Unit) = Button(
    alTocar, Modifier.fillMaxWidth().heightIn(min = 54.dp), activo, RoundedCornerShape(16.dp),
    ButtonDefaults.buttonColors(Pintura.Tomate, Color.White, Pintura.Orilla, Pintura.Apagado),
) { Text(t, style = MaterialTheme.typography.labelLarge) }

@Composable private fun BotonClaro(t: String, activo: Boolean, alTocar: () -> Unit) = Button(
    alTocar, Modifier.fillMaxWidth().heightIn(min = 54.dp), activo, RoundedCornerShape(16.dp),
    ButtonDefaults.buttonColors(Pintura.Maiz, Pintura.Hondo, Color(0xFF3C7C8A), Color(0xFFD5E6E8)),
) { Text(t, style = MaterialTheme.typography.labelLarge) }

@Composable private fun BotonSuave(t: String, alTocar: () -> Unit) = Button(
    alTocar, Modifier.heightIn(min = 48.dp), true, RoundedCornerShape(14.dp),
    ButtonDefaults.buttonColors(Pintura.Orilla, Pintura.Hondo),
) { Text(t, style = MaterialTheme.typography.labelLarge) }

@Composable
private fun Campo(
    valor: String, alCambiar: (String) -> Unit, nombre: String, teclado: KeyboardOptions,
    ayuda: String? = null, secreto: Boolean = false, alTerminar: () -> Unit = {},
) = OutlinedTextField(
    valor, alCambiar, Modifier.fillMaxWidth(), singleLine = true, shape = RoundedCornerShape(16.dp),
    label = { Text(nombre, style = MaterialTheme.typography.bodyMedium) },
    supportingText = ayuda?.let { { Text(it, style = MaterialTheme.typography.bodySmall) } },
    visualTransformation = if (secreto) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
    keyboardOptions = teclado, keyboardActions = KeyboardActions(onDone = { alTerminar() }), textStyle = MaterialTheme.typography.bodyLarge,
)

@Composable
private fun Opcion(titulo: String, detalle: String, elegida: Boolean, alElegir: () -> Unit) = Row(
    Modifier.fillMaxWidth().selectable(elegida, role = Role.RadioButton, onClick = alElegir).padding(vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp),
) {
    RadioButton(elegida, null)
    Explicado(titulo, detalle)
}

@Composable
private fun Interruptor(titulo: String, detalle: String, activo: Boolean, alCambiar: (Boolean) -> Unit) = Row(
    Modifier.fillMaxWidth().toggleable(activo, role = Role.Switch, onValueChange = alCambiar).padding(vertical = 9.dp),
    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp),
) {
    Explicado(titulo, detalle)
    Switch(activo, null)
}

@Composable
private fun RowScope.Explicado(titulo: String, detalle: String) = Column(Modifier.weight(1f)) {
    Text(titulo, style = MaterialTheme.typography.titleMedium)
    Text(detalle, style = MaterialTheme.typography.bodyMedium, color = Pintura.Apagado)
}

@Composable
private fun Ajuste(
    titulo: String, valor: String, actual: Float, rango: ClosedFloatingPointRange<Float>, pasos: Int, alCambiar: (Float) -> Unit,
) = Column(Modifier.padding(top = 8.dp)) {
    Row {
        Text(titulo, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
        Text(valor, style = MaterialTheme.typography.bodyLarge, color = Pintura.Apagado)
    }
    Slider(actual, alCambiar, Modifier.semantics { contentDescription = titulo }, valueRange = rango, steps = pasos)
}
