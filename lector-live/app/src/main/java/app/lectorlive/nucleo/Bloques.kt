package app.lectorlive.nucleo

/** Partes de la pantalla que cada persona coloca a su gusto. */
enum class Bloque(val titulo: String) {
    CHAT("Chat"), REGALOS("Regalos"), RANKING("Ranking"),
    MARCADOR("Marcador"), MENSAJES("Mensajes"), BOTONES("Botones"), MUNDO("Planeta"),
}

/** Centro del bloque como parte de la pantalla (null: su sitio original), y cuánto se agranda él y su letra. */
data class Sitio(val x: Float? = null, val y: Float? = null, val tamano: Float = 1f, val letra: Float = 1f)

object Sitios {
    val TAMANO = .6f..1.6f
    val LETRA = .8f..1.5f
    val MUNDO = .4f..1.4f
    val NAVES = .4f..1.8f

    /** En vertical y en horizontal se guardan por separado. */
    fun clave(b: Bloque, horizontal: Boolean) = "${b.name}${if (horizontal) "-h" else "-v"}"

    fun escribir(m: Map<String, Sitio>) = m.entries.joinToString(";") { (k, s) -> "$k=${s.x ?: ""},${s.y ?: ""},${s.tamano},${s.letra}" }

    fun leer(t: String): Map<String, Sitio> = t.split(';').mapNotNull { trozo ->
        val n = trozo.substringAfter('=', "").split(',').map(String::toFloatOrNull)
        if (n.size != 4) null
        else trozo.substringBefore('=') to Sitio(n[0]?.coerceIn(0f, 1f), n[1]?.coerceIn(0f, 1f), (n[2] ?: 1f).coerceIn(TAMANO), (n[3] ?: 1f).coerceIn(LETRA))
    }.toMap()

    /** Cuánto hay que encoger algo para que quepa entero. */
    fun encoger(ancho: Int, alto: Int, maxAncho: Int, maxAlto: Int) =
        minOf(1f, maxAncho / maxOf(ancho, 1).toFloat(), maxAlto / maxOf(alto, 1).toFloat())

    /** Borde izquierdo o superior para que quede centrado en [centro] sin salirse. */
    fun borde(centro: Float, largo: Int, total: Int) = (centro * total - largo / 2f).coerceIn(0f, maxOf(0f, (total - largo).toFloat())).toInt()
}
