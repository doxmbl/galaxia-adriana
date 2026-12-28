package app.lectorlive.red

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import app.lectorlive.BuildConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException

enum class Estado { PENDIENTE, APROBADO, BLOQUEADO, VENCIDO }

/** Lo que el administrador enciende o apaga a cada persona. El chat lo comprueba también el servidor. */
enum class Permiso(val columna: String, val nombre: String) {
    CHAT("puede_chat", "Leer el live"), ALERTAS("puede_alertas", "Alertas"), JUEGO("puede_juego", "Juego"), RULETA("puede_ruleta", "Ruleta"),
    MUSICA("puede_musica", "Música"), CORTINA("puede_cortina", "Cortina"), TRADUCCION("puede_traduccion", "Traductor")
}

/** La cuenta tal como está en el servidor. [version] cambia cada vez que el administrador reparte ajustes. */
data class Perfil(
    val estado: Estado, val esAdmin: Boolean = false, val nombre: String = "", val hasta: Long? = null,
    val permisos: Set<Permiso> = Permiso.entries.toSet(), val config: JSONObject? = null, val version: Int = 0,
) {
    fun puede(p: Permiso) = esAdmin || p in permisos

    /** Por qué hay que dejar de leer el live, o null si todo sigue bien. */
    fun corte(cerrado: Boolean, ahora: Long = System.currentTimeMillis()): String? = when {
        esAdmin -> null
        estado == Estado.BLOQUEADO -> "Tu cuenta está bloqueada."
        estado == Estado.VENCIDO || hasta != null && hasta <= ahora -> "Tu tiempo de acceso terminó. Habla con el administrador para renovarlo."
        estado != Estado.APROBADO -> "Tu cuenta todavía espera aprobación."
        Permiso.CHAT !in permisos -> "El administrador apagó la lectura del live en tu cuenta."
        cerrado -> "Estamos en mantenimiento. Vuelve en un rato."
        else -> null
    }

    companion object {
        fun leer(j: JSONObject, ahora: Long = System.currentTimeMillis()): Perfil {
            val hasta = fecha(j.optString("acceso_hasta"))
            return Perfil(
                when (j.optString("estado")) {
                    "aprobado" -> if (hasta != null && hasta < ahora) Estado.VENCIDO else Estado.APROBADO
                    "bloqueado" -> Estado.BLOQUEADO
                    else -> Estado.PENDIENTE
                },
                j.optBoolean("es_admin"), if (j.isNull("nombre")) "" else j.optString("nombre"), hasta,
                Permiso.entries.filter { j.optBoolean(it.columna, true) }.toSet(), j.optJSONObject("config"), j.optInt("config_version"),
            )
        }

        fun fecha(s: String): Long? = runCatching { java.time.OffsetDateTime.parse(s.replace(' ', 'T')).toInstant().toEpochMilli() }.getOrNull()
    }
}

/** Estado del servicio y última versión publicada. */
data class Servicio(
    val mantenimiento: Boolean = false, val mensaje: String = "", val caido: Boolean = false,
    val version: Int = 0, val versionMinima: Int = 0, val versionNombre: String = "", val notas: String = "", val url: String = "", val sha256: String = "",
)

/** Error con un mensaje listo para enseñar. [definitivo]: reintentar no lo arregla. */
class ErrorCuenta(mensaje: String, val definitivo: Boolean) : Exception(mensaje)

/** Sesión de Supabase y servicio de pases. */
class Cuenta(contexto: Context, private val http: OkHttpClient, private val url: String, private val clave: String) {
    private val datos = contexto.getSharedPreferences("sesion", Context.MODE_PRIVATE)
    private val turno = Mutex()

    val correo: String? get() = datos.getString("correo", null)
    val conSesion: Boolean get() = datos.contains("renovar")

    suspend fun entrar(correo: String, contrasena: String) =
        acceder("/auth/v1/token?grant_type=password", correo, contrasena)

    fun salir() { datos.edit { clear() }; flujo.value = null }

    /** Lo último que se supo de la cuenta; sirve para abrir sin internet. */
    private val flujo = MutableStateFlow(datos.getString("perfil", null)?.let { runCatching { Perfil.leer(JSONObject(it)) }.getOrNull() })
    val perfil = flujo.asStateFlow()

    suspend fun actualizar(): Perfil {
        val r = autorizado { token -> pedir("GET", "/rest/v1/perfiles?select=estado,es_admin,nombre,acceso_hasta,config,config_version,${Permiso.entries.joinToString(",") { it.columna }}&id=eq.${quien(token)}", null, token) }
        val fila = runCatching { JSONArray(r.cuerpo).optJSONObject(0) }.getOrNull()
        if (r.codigo != 200) throw ErrorCuenta("No se pudo comprobar tu cuenta. Inténtalo de nuevo.", false)
        val p = fila?.let { Perfil.leer(it) } ?: Perfil(Estado.PENDIENTE)
        if (fila != null && conSesion) datos.edit { putString("perfil", fila.toString()) }
        flujo.value = p
        return p
    }

    /** El número de la cuenta, que va escrito en el token. Un administrador puede leer todas las filas: hay que pedir la suya. */
    private fun quien(token: String) = datos.getString("id", null)
        ?: runCatching { JSONObject(String(java.util.Base64.getUrlDecoder().decode(token.split('.')[1]))).getString("sub") }.getOrElse { throw sesionPerdida() }

    /** Se puede leer sin sesión: si algo está caído, la app tiene que poder decirlo. Un teléfono de 32 bits baja su propia versión. */
    suspend fun servicio(de32: Boolean = android.os.Build.SUPPORTED_64_BIT_ABIS.isEmpty()): Servicio {
        val r = pedir("GET", "/rest/v1/servicio?select=*", null, null)
        val j = if (r.codigo == 200) JSONArray(r.cuerpo).optJSONObject(0) else null
        if (j == null) throw ErrorCuenta("El servidor no responde.", false)
        fun t(k: String) = if (j.isNull(k)) "" else j.optString(k)
        return Servicio(j.optBoolean("mantenimiento"), t("mensaje"), j.optBoolean("caido"), j.optInt("version"), j.optInt("version_minima"), t("version_nombre"), t("version_notas"),
            t("version_url").let { if (it.isNotEmpty() && de32) "$it-32" else it }, t(if (de32) "version_sha256_32" else "version_sha256"))
    }

    /** Orden del panel. El servidor comprueba cada vez que quien la pide es administrador. */
    suspend fun admin(accion: String, datos: JSONObject = JSONObject()): JSONObject {
        val r = autorizado { token -> pedir("POST", "/functions/v1/admin", datos.put("accion", accion), token) }
        val j = r.json()
        if (r.codigo == 200) return j
        throw ErrorCuenta(j.optString("mensaje").ifEmpty { if (r.codigo == 403) "Esta cuenta no es de administrador." else "No se pudo hacer (${r.codigo}). Inténtalo de nuevo." }, true)
    }

    /** Cómo se dice cada palabra en otros idiomas, para bloquearla en todos. Null si ahora no se puede. */
    suspend fun variantes(palabras: List<String>, web: String = BuildConfig.WEB): Map<String, List<String>>? = try {
        val r = autorizado { token -> pedir("POST", "$web/variantes", JSONObject().put("palabras", JSONArray(palabras)), token) }
        r.json().optJSONObject("palabras")?.takeIf { r.codigo == 200 }?.let { j -> j.keys().asSequence().associateWith { k -> j.getJSONArray(k).let { a -> List(a.length(), a::getString) } } }
    } catch (_: ErrorCuenta) { null }

    fun nuevoCorreo(c: String) = datos.edit { putString("correo", c) }

    /** Pase temporal que solo abre el live de [usuario]. */
    suspend fun pase(usuario: String): String {
        val r = autorizado { token ->
            pedir("POST", "/functions/v1/pase", JSONObject().put("usuario", usuario), token)
        }
        val json = r.json()
        if (r.codigo == 200) return json.getString("pase")
        throw when (json.optString("error")) {
            "pendiente" -> ErrorCuenta("Tu cuenta todavía espera aprobación.", true)
            "bloqueado" -> ErrorCuenta("Tu cuenta está bloqueada.", true)
            "vencido" -> ErrorCuenta("Tu tiempo de acceso terminó. Habla con el administrador para renovarlo.", true)
            "mantenimiento" -> ErrorCuenta("Estamos en mantenimiento. Vuelve en un rato.", false)
            "euler" -> ErrorCuenta("El lector del chat está fallando. Ya avisamos al administrador", false)
            "sin_permiso" -> ErrorCuenta("Tu cuenta no tiene permiso para leer el chat.", true)
            "usuario" -> ErrorCuenta("Ese usuario de TikTok no es válido.", true)
            "sin_configurar" -> ErrorCuenta("Falta guardar la clave de Euler en Supabase.", true)
            else -> ErrorCuenta("El servidor no dio el pase (${r.codigo}).", false)
        }
    }

    private suspend fun acceder(ruta: String, correo: String, contrasena: String) {
        val r = pedir("POST", ruta, JSONObject().put("email", correo.trim()).put("password", contrasena), null)
        val json = r.json()
        if (r.codigo != 200 || !json.has("access_token")) {
            throw ErrorCuenta(
                when (json.optString("error_code")) {
                    "invalid_credentials" -> "El correo o la contraseña no son correctos."
                    "email_address_invalid", "validation_failed" -> "Revisa el correo: no parece válido."
                    "over_request_rate_limit" -> "Demasiados intentos. Espera unos minutos."
                    else -> "No se pudo entrar (${r.codigo}). Inténtalo de nuevo."
                }, true
            )
        }
        guardar(json)
    }

    private fun guardar(json: JSONObject) = datos.edit {
        putString("token", json.getString("access_token"))
        putString("renovar", json.getString("refresh_token"))
        json.optJSONObject("user")?.optString("email")?.let { putString("correo", it) }
        json.optJSONObject("user")?.optString("id")?.let { putString("id", it) }
    }

    private suspend fun autorizado(llamada: suspend (String) -> Respuesta): Respuesta {
        val token = datos.getString("token", null) ?: throw sesionPerdida()
        val r = llamada(token)
        return if (r.codigo == 401) llamada(renovar(token)) else r
    }

    /** Los tokens de renovación son de un solo uso: nunca dos renovaciones a la vez. */
    private suspend fun renovar(caducado: String): String = turno.withLock {
        datos.getString("token", null)?.takeIf { it != caducado }?.let { return it }
        val cuerpo = JSONObject().put("refresh_token", datos.getString("renovar", "") ?: "")
        val r = pedir("POST", "/auth/v1/token?grant_type=refresh_token", cuerpo, null)
        if (r.codigo in 400..403) { salir(); throw sesionPerdida() }
        if (r.codigo != 200) throw ErrorCuenta("No se pudo renovar la sesión (${r.codigo}).", false)
        guardar(r.json())
        datos.getString("token", "")!!
    }

    private fun sesionPerdida() = ErrorCuenta("Tu sesión terminó. Vuelve a entrar.", true)

    private class Respuesta(val codigo: Int, val cuerpo: String) {
        fun json() = runCatching { JSONObject(cuerpo) }.getOrDefault(JSONObject())
    }

    private suspend fun pedir(metodo: String, ruta: String, cuerpo: JSONObject?, token: String?): Respuesta =
        withContext(Dispatchers.IO) {
            val peticion = Request.Builder().url(if (ruta.startsWith("http")) ruta else url + ruta).header("apikey", clave)
                .apply { token?.let { header("authorization", "Bearer $it") } }
                .method(metodo, cuerpo?.toString()?.toRequestBody("application/json".toMediaType()))
                .build()
            try {
                http.newCall(peticion).execute().use { Respuesta(it.code, it.body?.string().orEmpty()) }
            } catch (e: IOException) {
                throw ErrorCuenta("Sin conexión a internet.", false)
            }
        }
}
