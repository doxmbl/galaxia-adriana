package app.lectorlive.nucleo

import org.json.JSONArray
import org.json.JSONObject

data class UnaRuleta(val nombre: String, val opciones: List<String>)

/** Una nota. Con [flota], se ve encima de todo: sirve para enseñar un número, un aviso o un QR en el live. */
data class Nota(val id: String, val texto: String = "", val imagen: String? = null, val flota: Boolean = false, val color: Int = 0, val letra: Float = 20f) {
    val vacia get() = texto.isBlank() && imagen == null
}

object Extras {
    const val MAXIMO_RULETAS = 12
    const val MAXIMO_NOTAS = 40
    val LETRA = 12f..60f

    fun ruletas(t: String?): List<UnaRuleta>? = lista(t) { j ->
        val o = j.optJSONArray("o") ?: return@lista null
        UnaRuleta(j.optString("n").take(24).ifBlank { "Ruleta" }, (0 until o.length()).map { o.optString(it) }.filter { it.isNotBlank() })
    }?.take(MAXIMO_RULETAS)?.takeIf { it.isNotEmpty() }

    fun escribirRuletas(l: List<UnaRuleta>) = JSONArray(l.map { JSONObject().put("n", it.nombre).put("o", JSONArray(it.opciones)) }).toString()

    fun notas(t: String?): List<Nota> = lista(t) { j ->
        Nota(j.optString("id").ifEmpty { return@lista null }, j.optString("t"), j.optString("i").ifEmpty { null }, j.optBoolean("f"), j.optInt("c"), j.optDouble("l", 20.0).toFloat().coerceIn(LETRA))
    }.orEmpty()

    fun escribirNotas(l: List<Nota>) = JSONArray(l.map {
        JSONObject().put("id", it.id).put("t", it.texto).put("i", it.imagen.orEmpty()).put("f", it.flota).put("c", it.color).put("l", it.letra.toDouble())
    }).toString()

    private fun <T> lista(t: String?, f: (JSONObject) -> T?): List<T>? = t?.let { runCatching {
        JSONArray(it).let { a -> (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let(f) } }
    }.getOrNull() }
}
