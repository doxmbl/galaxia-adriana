package app.lectorlive.nucleo

import org.json.JSONArray
import java.text.Normalizer

/** Quién donó más dentro de un país. [codigo] vacío: los que no se sabe de dónde son. */
data class PuestoPais(val codigo: String, val nombre: String, val monedas: Long, val gente: List<Puesto>) {
    val bandera get() = Paises.bandera(codigo).ifEmpty { "🌎" }
}

/**
 * De qué país es alguien. TikTok no lo dice: se saca de la bandera de su nombre, de una bandera en el chat,
 * de escribir solo el país o de frases como «soy de Perú». La lista es la misma que usan los juegos de la web.
 */
class Paises(lista: String) {
    private val claves = HashMap<String, String>()
    private val nombres = LinkedHashMap<String, String>()

    init {
        val a = JSONArray(lista.substring(lista.indexOf("= [") + 2, lista.lastIndexOf(']') + 1))
        for (i in 0 until a.length()) a.getJSONArray(i).let { p ->
            val c = p.getString(0)
            nombres[c] = p.getString(1)
            for (k in listOf(llano(p.getString(1))) + p.getString(2).split(',')) claves.putIfAbsent(k, c)
        }
    }

    fun nombre(codigo: String) = nombres[codigo] ?: "Sin país"

    fun deNombre(apodo: String): String? = conBandera(apodo)

    fun deTexto(texto: String): String? {
        conBandera(texto)?.let { return it }
        val t = llano(texto)
        claves[t]?.let { return it }
        val resto = DESDE.find(t)?.let { t.substring(it.range.last + 1) } ?: return null
        val palabras = resto.split(' ').take(4)
        return (palabras.size downTo 1).firstNotNullOfOrNull { claves[palabras.take(it).joinToString(" ")] }
    }

    private fun conBandera(t: String): String? {
        val letras = t.codePoints().toArray()
        for (i in 0 until letras.size - 1) if (letras[i] in REGION && letras[i + 1] in REGION) {
            val c = "${'a' + (letras[i] - REGION.first)}${'a' + (letras[i + 1] - REGION.first)}"
            if (c in nombres) return c
        }
        return null
    }

    companion object {
        private val REGION = 0x1F1E6..0x1F1FF
        private val DESDE = Regex("""\b(?:soy de|somos de|desde|aqui de|vivo en|saludos de|arriba|viva|i am from|im from)(?: la| el)? """)
        private val MARCAS = Regex("""\p{Mn}+""")
        private val RESTO = Regex("""[^a-z0-9]+""")

        fun llano(t: String) = Normalizer.normalize(t, Normalizer.Form.NFD).replace(MARCAS, "").lowercase().replace(RESTO, " ").trim()

        fun bandera(codigo: String) = if (codigo.length != 2) "" else codigo.lowercase().map { String(Character.toChars(REGION.first + (it - 'a'))) }.joinToString("")
    }
}
