package app.lectorlive.nucleo

import org.json.JSONArray
import org.json.JSONObject

data class UnaRuleta(val nombre: String, val opciones: List<String>)

/** Una nota. Con [flota], se ve encima de todo: sirve para enseñar un número, un aviso o un QR en el live. */
data class Nota(val id: String, val texto: String = "", val imagen: String? = null, val flota: Boolean = false, val color: Int = 0, val letra: Float = 20f) {
    val vacia get() = texto.isBlank() && imagen == null
}

/** Marco animado que se pone alrededor del juego: una franja arriba con datos y otra abajo con las redes. */
data class MarcoLive(
    val activo: Boolean = false, val estilo: String = "rey", val titulo: String = "",
    val redes: List<Pair<String, String>> = listOf("TikTok" to "", "Instagram" to "", "Kick" to ""),
    val datos: Set<String> = setOf("regalo", "donador", "seguidor"),
    /** Parte del alto de la pantalla. */
    val arriba: Float = .28f, val abajo: Float = .32f,
    val movimiento: Boolean = true, val traspasa: Boolean = false,
    /** También con el teléfono acostado, como dos columnas. Tapan los mandos del juego: solo si la persona lo pide. */
    val acostado: Boolean = false,
    /** Parte del ancho de cada columna con el teléfono acostado. */
    val lado: Float = .17f,
    /** Fotos propias en vez del dibujo del estilo. */
    val fotoArriba: String? = null, val fotoAbajo: String? = null,
) {
    fun json() = JSONObject().put("activo", activo).put("estilo", estilo).put("titulo", titulo).put("redes", JSONArray(redes.map { JSONArray(listOf(it.first, it.second)) }))
        .put("datos", JSONArray(datos.sorted())).put("a", arriba.toDouble()).put("b", abajo.toDouble()).put("movimiento", movimiento).put("traspasa", traspasa).put("columnas", acostado).put("lado", lado.toDouble())
        .put("fotoArriba", fotoArriba.orEmpty()).put("fotoAbajo", fotoAbajo.orEmpty())

    companion object {
        val ESTILOS = linkedMapOf("rey" to "Rey maldito", "vacio" to "Vacío azul", "guerrero" to "Guerrero dorado", "ninja" to "Ninja del viento", "cubos" to "Mundo de cubos")
        val DATOS = linkedMapOf("regalo" to "Último regalo", "donador" to "Mejor donador", "seguidor" to "Último seguidor", "comentario" to "Último comentario")
        val REDES = listOf("TikTok", "Instagram", "Kick", "YouTube", "Facebook", "Discord", "WhatsApp", "Twitch")
        val ALTO = .16f.. .45f
        val LADO = .12f.. .28f

        fun leer(t: String?): MarcoLive = runCatching {
            val j = JSONObject(t!!); val d = MarcoLive()
            val redes = j.getJSONArray("redes").let { a -> (0 until a.length()).map { i -> a.getJSONArray(i).let { it.getString(0) to it.getString(1) } } }
            MarcoLive(
                j.optBoolean("activo"), j.optString("estilo").takeIf { it in ESTILOS } ?: d.estilo, j.optString("titulo").take(22), (redes + d.redes.drop(redes.size)).take(3),
                j.getJSONArray("datos").let { a -> (0 until a.length()).map { a.getString(it) } }.filter { it in DATOS }.toSet(),
                j.optDouble("a", .28).toFloat().coerceIn(ALTO), j.optDouble("b", .32).toFloat().coerceIn(ALTO), j.optBoolean("movimiento", true), j.optBoolean("traspasa"),
                j.optBoolean("columnas"), j.optDouble("lado", d.lado.toDouble()).toFloat().coerceIn(LADO),
                j.optString("fotoArriba").ifEmpty { null }, j.optString("fotoAbajo").ifEmpty { null },
            )
        }.getOrDefault(MarcoLive())
    }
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
