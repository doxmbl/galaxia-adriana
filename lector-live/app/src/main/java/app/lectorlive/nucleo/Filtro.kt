package app.lectorlive.nucleo

import java.text.Normalizer

/**
 * Malas palabras en catorce idiomas, más las que añada el creador, que pueden ser frases.
 * Compara palabras enteras, para no castigar «computadora», y entiende disfraces como «m1erd@».
 */
class Filtro(propias: List<String> = emptyList()) {
    private val malas = BASE + propias.map(::llana).filter { it.length > 1 && ' ' !in it }
    private val frases = propias.map(::enFila).filter { ' ' in it }
    /** El chino, el japonés, el coreano y el tailandés no separan sus palabras: se buscan dentro. */
    private val seguidas = malas.filter { JUNTAS.containsMatchIn(it) }

    fun sucia(texto: String) = PALABRA.findAll(texto).any { mala(it.value) } || conFrase(texto)
    private fun conFrase(texto: String) = frases.isNotEmpty() && " ${enFila(texto)} ".let { t -> frases.any { " $it " in t } }

    /** «qué mierda» → «qué m•••••». */
    fun tapar(texto: String): String {
        val todo = conFrase(texto)
        return PALABRA.replace(texto) { m -> if (todo || mala(m.value)) m.value.take(1) + "•".repeat(m.value.length - 1) else m.value }
    }

    /** Lo que se enseña de un comentario: si la mala palabra solo se nota al traducir, se tapa entero. */
    fun tapar(texto: String, traduccion: String?) = if (traduccion != null && sucia(traduccion) && !sucia(texto)) PALABRA.replace(texto) { "•".repeat(it.value.length) } else tapar(texto)

    private fun mala(palabra: String): Boolean {
        // «puuuta» puede ser de una o de dos letras; «pera» y «perra» no son lo mismo.
        val p = llana(palabra)
        return listOf("$1", "$1$1").map { LARGA.replace(p, it) }.any { it in malas || it.removeSuffix("s") in malas || it.removeSuffix("es") in malas } || seguidas.any { it in p }
    }

    private companion object {
        val PALABRA = Regex("""[\p{L}\p{N}\p{M}@$]+""")
        val JUNTAS = Regex("""[\p{IsHan}\p{IsHiragana}\p{IsKatakana}\p{IsHangul}\p{IsThai}]""")
        fun enFila(s: String) = PALABRA.findAll(s).joinToString(" ") { llana(it.value) }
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
            scheisse scheiße arschloch hurensohn wichser fotze schlampe pute nique encule ntm fdp
            сука сучка блять блядь хуй хуйня пизда ебать ебаный мудак пидор пидорас гандон
            orospu siktir amk piç yarrak كسمك شرموطة قحبة putangina tangina ulol
            anjing bangsat kontol memek ngentot madarchod bhenchod chutiya मादरचोद चूतिया
            씨발 시발 병신 개새끼 좆 傻逼 操你妈 他妈的 草泥马 婊子 くそったれ ちんこ まんこ
            cazzo stronzo stronza puttana vaffanculo minchia
        """.trim().split(Regex("""\s+""")).map(::llana).toSet()
    }
}
