package app.lectorlive.red

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException

enum class Estado { PENDIENTE, APROBADO, BLOQUEADO }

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

    suspend fun registrar(correo: String, contrasena: String) = acceder("/auth/v1/signup", correo, contrasena)

    fun salir() = datos.edit { clear() }

    suspend fun estado(): Estado {
        val r = autorizado { token -> pedir("GET", "/rest/v1/perfiles?select=estado", null, token) }
        if (r.codigo != 200) throw ErrorCuenta("No se pudo comprobar tu cuenta. Inténtalo de nuevo.", false)
        return when (JSONArray(r.cuerpo).optJSONObject(0)?.optString("estado")) {
            "aprobado" -> Estado.APROBADO
            "bloqueado" -> Estado.BLOQUEADO
            else -> Estado.PENDIENTE
        }
    }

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
                    "user_already_exists", "email_exists" -> "Ese correo ya tiene cuenta. Toca «Entrar»."
                    "weak_password" -> "La contraseña debe tener al menos 8 caracteres."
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
            val peticion = Request.Builder().url(url + ruta).header("apikey", clave)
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
