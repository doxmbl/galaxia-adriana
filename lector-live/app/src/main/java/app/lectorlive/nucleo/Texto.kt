package app.lectorlive.nucleo

import java.text.Normalizer

enum class ModoNombre { COMPLETO, PRIMERAS_LETRAS, SIN_NOMBRE }

/** Limpieza de nombres y mensajes para que la voz los pronuncie bien. */
object Texto {
    private val versalitas = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡʏᴢ".toList().zip("abcdefghijklmnopqrstuvwyz".toList()).toMap()

    // Letras griegas y cirílicas que se usan como adorno por parecerse a las latinas.
    private val parecidas = (
        "αaβbγyδdεeηnιiκkμuνvοoπnρpσoτtυuχxωw" +
            "аaвbсcеeнhкkмmоoрpтtуyхxіiѕsјjиnяrгrшwд" + "d"
        ).chunked(2).associate { it[0] to it[1] }

    private val enlaces = Regex("""(?i)\b(?:https?://|www\.)\S+""")
    // Emojis que esconden una letra o un número: teclas 1️⃣, ™, ©, ℹ️, 🔤, 🆗, 🈁…
    private val emojisConLetras = Regex("""[0-9#*]\uFE0F?\u20E3|[™℠©®ℹ㊗㊙]\uFE0F?|[\x{1F18E}-\x{1F19A}\x{1F200}-\x{1F265}]""")
    private val espacios = Regex("""\s+""")
    private val repetida = Regex("""(.)\1{3,}""")
    private val silabas = Regex("""(?i)(\p{L}{2,3}?)\1{3,}\p{L}?""")

    /** "𝓐𝓷𝓪✨" → "Ana", "ʟᴜɴᴀ_99281" → "luna", "🅺🅰🆃🅴" → "KATE". */
    fun sinTildes(s: String): String = Normalizer.normalize(s, Normalizer.Form.NFD).filter { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }

    fun nombreLimpio(apodo: String, usuario: String = ""): String =
        limpiar(apodo).ifEmpty { limpiar(usuario) }.take(30).trim().ifEmpty { "alguien" }

    /** Nombre tal como lo dirá la voz; null si se eligió no decirlo. */
    fun nombreHablado(p: Persona, modo: ModoNombre, letras: Int): String? = when (modo) {
        ModoNombre.SIN_NOMBRE -> null
        ModoNombre.COMPLETO -> nombreLimpio(p.apodo, p.usuario)
        ModoNombre.PRIMERAS_LETRAS -> {
            val n = nombreLimpio(p.apodo, p.usuario)
            val fin = n.offsetByCodePoints(0, minOf(letras.coerceAtLeast(1), n.codePointCount(0, n.length)))
            n.substring(0, fin).trim()
        }
    }

    /** Mensaje sin enlaces, emojis ni letras repetidas; vacío si no queda nada que leer. */
    fun mensajeHablado(texto: String, maximo: Int = 160): String {
        val base = normalizar(enlaces.replace(texto, " enlace "))
        val limpio = buildString {
            base.codePoints().forEach { c ->
                if (Character.isLetterOrDigit(c) || esMarca(c) || c.toChar() in ".,;:¿?¡!'%$+-/" && c < 0x10000) appendCodePoint(c)
                else append(' ')
            }
        }
        val corto = silabas.replace(repetida.replace(limpio, "$1$1")) { it.groupValues[1].repeat(3) }
        val salida = espacios.replace(corto, " ").trim()
        if (salida.none { it.isLetterOrDigit() }) return ""
        return if (salida.length <= maximo) salida else salida.take(maximo).substringBeforeLast(' ')
    }

    private fun limpiar(s: String): String {
        val letras = buildString {
            normalizar(s).codePoints().forEach { c ->
                if (Character.isLetterOrDigit(c) || esMarca(c)) appendCodePoint(c) else append(' ')
            }
        }
        val palabras = letras.split(' ').filter { it.isNotEmpty() }
        // Los números largos del final ("ana99281") no aportan nada al oírlos.
        val sinNumeros = palabras.map { p -> if (p.any(Char::isLetter)) p.replace(Regex("""\d{3,}$"""), "") else p }
            .filterNot { p -> palabras.size > 1 && p.length > 2 && p.all(Char::isDigit) }
        val unidas = if (sinNumeros.size > 2 && sinNumeros.all { it.codePointCount(0, it.length) == 1 }) {
            sinNumeros.joinToString("") // "L u n a" → "Luna"
        } else sinNumeros.joinToString(" ")
        return repetida.replace(unidas, "$1$1").trim()
    }

    private fun normalizar(s: String): String {
        val sinAdornos = buildString {
            emojisConLetras.replace(s, " ").codePoints().forEach { c ->
                when (c) {
                    in 0x1F130..0x1F149 -> append('A' + (c - 0x1F130))
                    in 0x1F150..0x1F169 -> append('A' + (c - 0x1F150))
                    in 0x1F170..0x1F189 -> append('A' + (c - 0x1F170))
                    else -> appendCodePoint(c)
                }
            }
        }
        val nfkc = Normalizer.normalize(sinAdornos, Normalizer.Form.NFKC).map { versalitas[it] ?: it }.joinToString("")
        return sinMarcasSueltas(deshacerParecidas(nfkc))
    }

    /** Solo se cambian si la palabra mezcla alfabetos: un nombre ruso de verdad se respeta. */
    private fun deshacerParecidas(s: String): String = s.split(' ').joinToString(" ") { palabra ->
        val alfabetos = palabra.codePoints().toArray().filter(Character::isLetter)
            .map { Character.UnicodeScript.of(it) }.toSet()
        if (alfabetos.size < 2) palabra else palabra.map { parecidas[it.lowercaseChar()] ?: it }.joinToString("")
    }

    /** Quita las marcas apiladas ("Z̷̢a̸l̵g̶o̷") sin tocar las que forman parte del árabe, hindi, etc. */
    private fun sinMarcasSueltas(s: String) = buildString {
        var tras = false
        for (ch in s) {
            if (esMarca(ch.code)) { if (!tras) append(ch) } else {
                tras = !ch.isLetter() || Character.UnicodeScript.of(ch.code) == Character.UnicodeScript.LATIN
                append(ch)
            }
        }
    }

    private fun esMarca(c: Int) = when (Character.getType(c).toByte()) {
        Character.NON_SPACING_MARK, Character.COMBINING_SPACING_MARK -> c !in 0xFE00..0xFE0F
        else -> false
    }
}
