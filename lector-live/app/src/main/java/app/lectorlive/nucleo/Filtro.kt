package app.lectorlive.nucleo

import java.text.Normalizer

/**
 * Malas palabras en español, inglés, portugués, francés e italiano, más las que añada el creador.
 * Compara palabras enteras, para no castigar «computadora», y entiende disfraces como «m1erd@».
 */
class Filtro(propias: List<String> = emptyList()) {
    private val malas = BASE + propias.map(::llana).filter { it.length > 1 }

    fun sucia(texto: String) = PALABRA.findAll(texto).any { mala(it.value) }

    /** «qué mierda» → «qué m•••••». */
    fun tapar(texto: String) = PALABRA.replace(texto) { m -> if (mala(m.value)) m.value.take(1) + "•".repeat(m.value.length - 1) else m.value }

    private fun mala(palabra: String): Boolean {
        // «puuuta» puede ser de una o de dos letras; «pera» y «perra» no son lo mismo.
        val p = llana(palabra)
        return listOf("$1", "$1$1").map { LARGA.replace(p, it) }.any { it in malas || it.removeSuffix("s") in malas || it.removeSuffix("es") in malas }
    }

    private companion object {
        val PALABRA = Regex("""[\p{L}\p{N}\p{M}@$]+""")
        val LARGA = Regex("""(.)\1{2,}""")
        const val ENE = 'ŋ'
        val DISFRAZ = mapOf('0' to 'o', '1' to 'i', '3' to 'e', '4' to 'a', '5' to 's', '7' to 't', '@' to 'a', '$' to 's')

        fun llana(s: String): String {
            // La ñ se aparta: sin su tilde, otra palabra pasaría por insulto.
            val base = Normalizer.normalize(Normalizer.normalize(s.lowercase(), Normalizer.Form.NFKC).replace('ñ', ENE), Normalizer.Form.NFKD).filter { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }
            // Un número suelto es un número: solo se traduce si va mezclado con letras.
            return if (base.any(Char::isLetter)) base.map { DISFRAZ[it] ?: it }.joinToString("") else base
        }

        val BASE = """
            mierda puta puto putas putita putito hijueputa hijoputa hdp hpta gonorrea malparido malparida pendejo pendeja cabron cabrona
            verga vergas marica maricon joto culero culera chingada chingar chingas pinche mamaguevo mamahuevo conchatumadre
            ctm csm ptm imbecil estupido estupida idiota zorra perra gilipollas capullo coño carajo pelotudo pelotuda
            fuck fucking fucker motherfucker shit bitch asshole cunt dick pussy whore slut nigger nigga faggot retard
            porra caralho merda foder fodase buceta viado arrombado cuzao
            putain merde connard connasse salope encule batard
            cazzo stronzo stronza puttana vaffanculo minchia
        """.trim().split(Regex("""\s+""")).map(::llana).toSet()
    }
}
