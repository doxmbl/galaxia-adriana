package app.lectorlive.ui

import android.content.Intent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.lectorlive.red.ErrorCuenta
import app.lectorlive.red.Perfil
import app.lectorlive.red.Permiso
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.security.SecureRandom
import java.time.Instant

/** [pedir] habla con el servidor, que es quien comprueba que la cuenta manda. La app solo dibuja. */
class MandoAdmin(
    val pedir: suspend (accion: String, datos: JSONObject) -> JSONObject, val exportar: () -> JSONObject = { JSONObject() }, val nuevoCorreo: (String) -> Unit = {},
)

private class Persona(val id: String, val correo: String, val nombre: String, val estado: String, val admin: Boolean, val hasta: Long?, val euler: String?, val permisos: Set<Permiso>, val usos: Int, val ultimo: Long?) { val corto get() = nombre.ifEmpty { correo.substringBefore('@') } }
private class CuentaEuler(val id: String, val nombre: String, val activa: Boolean, val final: String, val personas: Int, val hoy: Int, val fallos: Int, val dias: List<Pair<String, Int>>)
private class Datos(val personas: List<Persona>, val eulers: List<CuentaEuler>, val telefono: String, val conClave: Boolean, val resultado: String, val mantenimiento: Boolean, val mensaje: String, val caido: Boolean)

private fun JSONArray?.filas() = if (this == null) emptyList() else (0 until length()).map { getJSONObject(it) }
private fun JSONObject.texto(k: String) = if (isNull(k)) "" else optString(k)

private fun leer(j: JSONObject): Datos {
    val dias = j.optJSONArray("dias").filas().groupBy { it.texto("id") }
    val aviso = j.optJSONObject("aviso") ?: JSONObject(); val s = j.optJSONObject("servicio") ?: JSONObject()
    return Datos(
        j.optJSONArray("personas").filas().map { p ->
            Persona(p.texto("id"), p.texto("correo"), p.texto("nombre"), p.texto("estado"), p.optBoolean("es_admin"), Perfil.fecha(p.texto("acceso_hasta")), p.texto("euler_id").ifEmpty { null },
                Permiso.entries.filter { p.optBoolean(it.columna) }.toSet(), p.optInt("usos"), Perfil.fecha(p.texto("ultimo")))
        },
        j.optJSONArray("eulers").filas().map { e ->
            CuentaEuler(e.texto("id"), e.texto("nombre"), e.optBoolean("activa"), e.texto("final"), e.optInt("personas"), e.optInt("hoy"), e.optInt("fallos"),
                dias[e.texto("id")].orEmpty().map { it.texto("dia") to it.optInt("pases") })
        },
        aviso.texto("telefono"), aviso.optBoolean("con_clave"), aviso.texto("resultado"), s.optBoolean("mantenimiento"), s.texto("mensaje"), s.optBoolean("caido"),
    )
}

internal fun queda(hasta: Long?, ahora: Long = System.currentTimeMillis()): String {
    if (hasta == null) return "Sin fecha de fin"
    val horas = (hasta - ahora) / 3_600_000
    return when { hasta <= ahora -> "Acceso vencido"; horas < 1 -> "Le queda menos de 1 hora"; horas < 48 -> "Le quedan $horas h"; else -> "Le quedan ${(horas + 12) / 24} días" }
}

/** Sin letras ni números que se confundan al copiarla a mano. */
internal fun claveNueva() = SecureRandom().let { r -> (1..10).map { "abcdefghjkmnpqrstuvwxyz23456789"[r.nextInt(31)] }.joinToString("") }

@Composable
internal fun ColumnScope.PantallaAdmin(mando: MandoAdmin) {
    var datos by remember { mutableStateOf<Datos?>(null) }
    var aviso by remember { mutableStateOf<String?>(null) }
    var hecho by remember { mutableStateOf<String?>(null) }
    var ocupado by remember { mutableStateOf(false) }
    val alcance = rememberCoroutineScope()

    suspend fun ver() { datos = leer(mando.pedir("ver", JSONObject())) }
    /** Hace algo, vuelve a leer todo y avisa. */
    fun hacer(accion: String, d: JSONObject, listo: (JSONObject) -> String?) {
        if (ocupado) return
        alcance.launch {
            ocupado = true; aviso = null; hecho = null
            try { hecho = listo(mando.pedir(accion, d)); ver() } catch (e: ErrorCuenta) { aviso = e.message } finally { ocupado = false }
        }
    }
    // Se vuelve a leer solo: lo que se cambie desde la página o desde otro teléfono aparece aquí.
    LaunchedEffect(Unit) {
        while (true) {
            if (!ocupado) try { val d = leer(mando.pedir("ver", JSONObject())); if (!ocupado) datos = d } catch (e: ErrorCuenta) { if (datos == null) aviso = e.message }
            delay(20_000)
        }
    }

    if (ocupado) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Tinta.Sol, trackColor = Tinta.Relleno)
    aviso?.let { Aviso(it) }
    hecho?.let { Text(it, style = MaterialTheme.typography.titleMedium, color = Tinta.Verde) }
    val d = datos
    if (d == null) { if (aviso == null) Explica("Cargando el panel…") else BotonFino("Intentar otra vez", Icons.Rounded.Refresh, Modifier.fillMaxWidth()) { hacer("ver", JSONObject()) { null } }; return }

    if (d.caido) Aviso("El lector del chat no responde ahora mismo.")
    Titulo("Personas")
    Nueva(d) { j, ok -> hacer("crear", j) { ok(); "Listo. Ya puede entrar." } }
    for (p in d.personas) key(p.id) { Persona(p, d, { j, t -> hacer("editar", j.put("id", p.id)) { t } }, { hacer("borrar", JSONObject().put("id", p.id)) { "Persona borrada." } }) {
        hacer("repartir", JSONObject().put("config", mando.exportar()).put("ids", JSONArray(listOf(p.id)))) { "Tus ajustes llegarán a ${p.nombre.ifEmpty { p.correo }} la próxima vez que abra la app." }
    } }

    Titulo("Cuentas de Euler")
    Explica(if (d.eulers.size < 2) "Puedes tener varias. Al añadir la segunda eliges aquí quién usa cada una." else "Toca los nombres para elegir quién usa cada cuenta. Quien no esté en ninguna usa la menos cargada. Las barras son las conexiones de los últimos 7 días.")
    for (e in d.eulers) key(e.id) { Euler(e, d.personas.filter { d.eulers.size > 1 }, { p, si -> hacer("editar", JSONObject().put("id", p.id).put("euler_id", if (si) e.id else JSONObject.NULL)) { if (si) "${p.corto} usa ${e.nombre}." else "${p.corto} usa la menos cargada." } }, d.eulers.size > 1, { hacer("euler_guardar", JSONObject().put("id", e.id).put("activa", it)) { null } }) { hacer("euler_borrar", JSONObject().put("id", e.id)) { "Cuenta quitada." } } }
    NuevaEuler { j, ok -> hacer("euler_guardar", j) { ok(); "Cuenta añadida y probada. Ya puedes elegir quién la usa." } }

    Titulo("Repartir mis ajustes")
    Explica("Todos recibirán tu voz, tus alertas, tu juego y tus tamaños. Después cada quien puede cambiarlos. Tus audios y fotos propios no se envían.")
    BotonPeligro("Enviar a todos", "¿Cambiar los ajustes de todas las personas por los tuyos?", Icons.Rounded.Share) {
        hacer("repartir", JSONObject().put("config", mando.exportar())) { r -> r.optInt("cuantas").let { if (it == 0) "Todavía no hay a quién enviarlos." else if (it == 1) "Enviados a 1 persona." else "Enviados a $it personas." } }
    }

    Titulo("Mantenimiento")
    var mensaje by remember(d.mensaje) { mutableStateOf(d.mensaje) }
    Campo(mensaje, { mensaje = it.take(200) }, "Mensaje para todos (opcional)", KeyboardOptions(imeAction = ImeAction.Done))
    Interruptor("Cerrar la app a los demás", "Verán una pantalla de mantenimiento. Tú puedes seguir entrando.", d.mantenimiento) { si ->
        hacer("mantenimiento", JSONObject().put("si", si).put("mensaje", mensaje)) { if (si) "La app está en mantenimiento." else "La app vuelve a estar abierta." }
    }

    Titulo("Avisos por WhatsApp")
    Explica("Te escribe si el lector del chat se cae y cuando vuelve. Usa CallMeBot, un servicio gratis y no oficial: a veces tarda.")
    var telefono by remember(d.telefono) { mutableStateOf(d.telefono) }
    var clave by remember { mutableStateOf("") }
    if (!d.conClave) Explica("Para activarlo: guarda en tus contactos el número que da callmebot.com, mándale «I allow callmebot to send me messages» y pega aquí la clave que te responda.")
    Campo(telefono, { telefono = it }, "Tu WhatsApp, con código de país", KeyboardOptions(keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next))
    Campo(clave, { clave = it }, if (d.conClave) "Clave guardada. Escribe otra para cambiarla" else "Clave de CallMeBot", KeyboardOptions(imeAction = ImeAction.Done))
    BotonFino("Guardar y enviar prueba", Icons.Rounded.Send, Modifier.fillMaxWidth()) {
        hacer("aviso", JSONObject().put("telefono", telefono).put("clave", clave)) { r -> clave = ""; "Resultado: ${r.texto("resultado").ifEmpty { "guardado" }}" }
    }

    Titulo("Mi acceso")
    var correo by remember { mutableStateOf("") }
    var mia by remember { mutableStateOf("") }
    Campo(correo, { correo = it }, "Correo nuevo (opcional)", KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
    Campo(mia, { mia = it }, "Contraseña nueva (opcional)", KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), true)
    BotonFino("Cambiar mi acceso", Icons.Rounded.Key, Modifier.fillMaxWidth()) {
        hacer("mi_acceso", JSONObject().put("correo", correo.trim()).put("clave", mia)) { r -> r.texto("correo").takeIf { it.isNotEmpty() }?.let(mando.nuevoCorreo); correo = ""; mia = ""; "Acceso cambiado. Úsalo la próxima vez que entres." }
    }
}

private val TIEMPOS = listOf("1 día" to 1, "7 días" to 7, "30 días" to 30, "90 días" to 90, "Sin fin" to 0)
private fun fin(dias: Int): Any = if (dias == 0) JSONObject.NULL else Instant.now().plusSeconds(dias * 86_400L).toString()

@Composable
private fun Nueva(d: Datos, crear: (JSONObject, () -> Unit) -> Unit) {
    var abierta by remember { mutableStateOf(false) }
    var dado by remember { mutableStateOf<String?>(null) }
    val c = LocalContext.current
    dado?.let { t ->
        Tarjeta {
            Text("Dale estos datos", style = MaterialTheme.typography.headlineSmall)
            Text(t, style = MaterialTheme.typography.bodyLarge)
            Explica("La clave no se vuelve a mostrar.")
            BotonFino("Enviar por WhatsApp u otra app", Icons.Rounded.Share, Modifier.fillMaxWidth()) {
                c.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null))
            }
            BotonFino("Listo", modifier = Modifier.fillMaxWidth()) { dado = null }
        }
        return
    }
    if (!abierta) { BotonGordo("Añadir persona", icono = Icons.Rounded.PersonAdd) { abierta = true }; return }
    var nombre by remember { mutableStateOf("") }; var correo by remember { mutableStateOf("") }; var clave by remember { mutableStateOf(claveNueva()) }
    var dias by remember { mutableIntStateOf(30) }
    var permisos by remember { mutableStateOf(Permiso.entries.toSet()) }
    var euler by remember { mutableStateOf<String?>(null) }
    Tarjeta {
        Campo(nombre, { nombre = it }, "Nombre", KeyboardOptions(imeAction = ImeAction.Next))
        Campo(correo, { correo = it }, "Correo con el que entrará", KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
        Explica("Puede ser inventado, como juan@doxeo.com: no hay que verificarlo y entra enseguida.")
        Campo(clave, { clave = it }, "Clave, 8 o más caracteres", KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done))
        Text("Tiempo de acceso", style = MaterialTheme.typography.titleMedium)
        Fichas { for ((t, n) in TIEMPOS) Ficha(t, dias == n) { dias = n } }
        Funciones(permisos) { permisos = it }
        Asignada(d.eulers, euler) { euler = it }
        BotonGordo("Dar acceso", correo.contains('@') && clave.length >= 8) {
            val j = JSONObject().put("nombre", nombre).put("correo", correo.trim()).put("clave", clave).put("acceso_hasta", fin(dias)).put("euler_id", euler ?: JSONObject.NULL)
            for (p in Permiso.entries) j.put(p.columna, p in permisos)
            crear(j) { dado = "DoxeoMbl\nCorreo: ${correo.trim()}\nClave: $clave"; abierta = false }
        }
        BotonFino("Cancelar", modifier = Modifier.fillMaxWidth()) { abierta = false }
    }
}

@Composable
private fun Funciones(si: Set<Permiso>, cambiar: (Set<Permiso>) -> Unit) {
    Text("Puede usar", style = MaterialTheme.typography.titleMedium)
    Fichas { for (p in Permiso.entries) Ficha(p.nombre, p in si, if (p in si) Icons.Rounded.Check else null) { cambiar(if (p in si) si - p else si + p) } }
}

@Composable
private fun Asignada(l: List<CuentaEuler>, id: String?, elegir: (String?) -> Unit) {
    if (l.size < 2) return
    Text("Cuenta de Euler", style = MaterialTheme.typography.titleMedium)
    Fichas { Ficha("La menos cargada", id == null) { elegir(null) }; for (e in l) Ficha(e.nombre, id == e.id) { elegir(e.id) } }
}

@Composable
private fun Persona(p: Persona, d: Datos, editar: (JSONObject, String?) -> Unit, borrar: () -> Unit, repartir: () -> Unit) {
    var abierta by remember { mutableStateOf(false) }
    val ahora = System.currentTimeMillis()
    val (color, estado) = when {
        p.admin -> Tinta.Sol to "Administrador"
        p.estado == "bloqueado" -> Tinta.Rojo to "Bloqueada"
        p.hasta != null && p.hasta <= ahora -> Tinta.Rojo to "Acceso vencido"
        p.estado != "aprobado" -> Tinta.Niebla to "Sin aprobar"
        else -> Tinta.Verde to queda(p.hasta, ahora)
    }
    Tarjeta {
        Row(Modifier.fillMaxWidth().clickable(!p.admin, role = Role.Button) { abierta = !abierta }, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
            Box(Modifier.size(12.dp).clip(CircleShape).background(color))
            Column(Modifier.weight(1f)) {
                Text(p.corto, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Explica("$estado. ${if (p.usos == 0) "Sin conexiones esta semana" else if (p.usos == 1) "1 conexión esta semana" else "${p.usos} conexiones esta semana"}")
            }
            if (!p.admin) Icon(if (abierta) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, if (abierta) "Cerrar" else "Administrar", tint = Tinta.Niebla)
        }
        if (abierta) {
            Explica(p.correo)
            Funciones(p.permisos) { si -> (si - p.permisos).firstOrNull()?.let { editar(JSONObject().put(it.columna, true), null) }; (p.permisos - si).firstOrNull()?.let { editar(JSONObject().put(it.columna, false), null) } }
            Text("Dar tiempo desde hoy", style = MaterialTheme.typography.titleMedium)
            Fichas { for ((t, n) in TIEMPOS) Ficha(t, n == 0 && p.hasta == null) { editar(JSONObject().put("acceso_hasta", fin(n)), "Tiempo cambiado.") } }
            Asignada(d.eulers, p.euler) { editar(JSONObject().put("euler_id", it ?: JSONObject.NULL), null) }
            var clave by remember { mutableStateOf("") }
            Campo(clave, { clave = it }, "Clave nueva, 8 o más caracteres", KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done))
            if (clave.length >= 8) BotonFino("Cambiar su clave", Icons.Rounded.Key, Modifier.fillMaxWidth()) { editar(JSONObject().put("clave", clave), "Clave cambiada. Tendrá que volver a entrar."); clave = "" }
            BotonFino("Enviarle mis ajustes", Icons.Rounded.Share, Modifier.fillMaxWidth(), repartir)
            if (p.estado == "aprobado") BotonPeligro("Bloquear", "¿Bloquear? Saldrá de la app y no podrá leer lives.", Icons.Rounded.Block) { editar(JSONObject().put("estado", "bloqueado"), "Bloqueada.") }
            else BotonFino("Volver a dar acceso", Icons.Rounded.Check, Modifier.fillMaxWidth()) { editar(JSONObject().put("estado", "aprobado"), "Ya puede entrar.") }
            BotonPeligro("Borrar", "¿Borrar para siempre a ${p.correo}?", Icons.Rounded.Delete, borrar)
        }
    }
}

@Composable
private fun Euler(e: CuentaEuler, gente: List<Persona>, asignar: (Persona, Boolean) -> Unit, sePuedeQuitar: Boolean, activar: (Boolean) -> Unit, quitar: () -> Unit) = Tarjeta {
    Interruptor(e.nombre, "Termina en ${e.final}. ${if (e.personas == 1) "1 persona asignada" else "${e.personas} personas asignadas"}.", e.activa, activar)
    if (gente.isNotEmpty()) {
        Text("Quién la usa", style = MaterialTheme.typography.titleMedium)
        Fichas { for (p in gente) (p.euler == e.id).let { si -> Ficha(p.corto, si, if (si) Icons.Rounded.Check else null) { asignar(p, !si) } } }
    }
    Barras(e.dias)
    Explica("Hoy: ${e.hoy} ${if (e.hoy == 1) "conexión" else "conexiones"}" + when (e.fallos) { 0 -> ", sin fallos."; 1 -> ", 1 fallida."; else -> ", ${e.fallos} fallidas." })
    if (sePuedeQuitar) BotonPeligro("Quitar cuenta", "¿Quitar ${e.nombre}? Sus personas pasarán a otra.", Icons.Rounded.Delete, quitar)
}

/** Conexiones por día. Una sola serie: un color, sin leyenda; el número sale en el día más alto y en el que se toca. */
@Composable
private fun Barras(dias: List<Pair<String, Int>>) {
    if (dias.isEmpty()) return
    val mayor = dias.maxOf { it.second }
    var tocado by remember(dias) { mutableStateOf<Int?>(null) }
    val visto = tocado ?: dias.indexOfLast { it.second == mayor }
    Column(Modifier.semantics { contentDescription = "Conexiones por día: " + dias.joinToString { "${corto(it.first)}, ${it.second}" } }) {
        Row(Modifier.fillMaxWidth()) {
            dias.forEachIndexed { i, x -> Text(if (i == visto) "${x.second}" else "", Modifier.weight(1f), textAlign = TextAlign.Center, style = MaterialTheme.typography.labelMedium, maxLines = 1) }
        }
        Canvas(Modifier.fillMaxWidth().height(76.dp).pointerInput(dias) { detectTapGestures { p -> tocado = (p.x / size.width * dias.size).toInt().coerceIn(dias.indices) } }) {
            val hueco = size.width / dias.size
            val ancho = minOf(hueco * .5f, 24.dp.toPx())
            drawLine(Tinta.Linea, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx())
            dias.forEachIndexed { i, (_, n) ->
                if (n == 0) return@forEachIndexed
                val alto = maxOf(3.dp.toPx(), size.height * n / maxOf(1, mayor))
                val x = hueco * i + (hueco - ancho) / 2; val r = 4.dp.toPx()
                val color = if (i == visto) Tinta.Sol else Color(0xFF7C8BFF)
                drawRoundRect(color, Offset(x, size.height - alto), Size(ancho, alto), CornerRadius(r))
                if (alto > r) drawRect(color, Offset(x, size.height - alto + r), Size(ancho, alto - r)) // base recta sobre el eje
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = 4.dp)) {
            for ((x, _) in dias) Text(corto(x), Modifier.weight(1f), textAlign = TextAlign.Center, style = MaterialTheme.typography.labelMedium, color = Tinta.Niebla, maxLines = 1)
        }
    }
}

private fun corto(dia: String) = runCatching { listOf("lun", "mar", "mié", "jue", "vie", "sáb", "dom")[java.time.LocalDate.parse(dia).dayOfWeek.value - 1] }.getOrDefault(dia)

@Composable
private fun NuevaEuler(guardar: (JSONObject, () -> Unit) -> Unit) {
    var abierta by remember { mutableStateOf(false) }
    if (!abierta) { BotonFino("Añadir cuenta de Euler", Icons.Rounded.Add, Modifier.fillMaxWidth()) { abierta = true }; return }
    var nombre by remember { mutableStateOf("") }; var cuenta by remember { mutableStateOf("") }; var clave by remember { mutableStateOf("") }
    Tarjeta {
        Explica("Los dos datos están en tu panel de eulerstream.com. Se prueban antes de guardarse y la clave queda cifrada en el servidor.")
        Campo(nombre, { nombre = it }, "Nombre para reconocerla", KeyboardOptions(imeAction = ImeAction.Next))
        Campo(cuenta, { cuenta = it }, "Número de cuenta", KeyboardOptions(imeAction = ImeAction.Next))
        Campo(clave, { clave = it }, "Clave de la API", KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), true)
        BotonGordo("Probar y guardar", nombre.isNotBlank() && cuenta.isNotBlank() && clave.isNotBlank()) { guardar(JSONObject().put("nombre", nombre).put("cuenta", cuenta.trim()).put("clave", clave.trim())) { abierta = false } }
        BotonFino("Cancelar", modifier = Modifier.fillMaxWidth()) { abierta = false }
    }
}
