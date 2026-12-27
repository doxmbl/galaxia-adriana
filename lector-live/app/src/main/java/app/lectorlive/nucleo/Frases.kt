package app.lectorlive.nucleo

data class OpcionesVoz(
    val leerComentarios: Boolean = true,
    val leerRegalos: Boolean = true,
    val agradecer: Boolean = true,
    val leerSeguidores: Boolean = true,
    val leerEntradas: Boolean = false,
    val modoNombre: ModoNombre = ModoNombre.COMPLETO,
    val letras: Int = 4,
    /** No leer comentarios con malas palabras y taparlas en el chat. */
    val filtrar: Boolean = true,
    val palabras: List<String> = emptyList(),
) {
    val filtro: Filtro? by lazy { if (filtrar) Filtro(palabras) else null }
}

data class Frase(val texto: String, val urgente: Boolean)

object Frases {
    private val regalos = mapOf(
        "rose" to ("una rosa" to "rosas"),
        "doughnut" to ("una dona" to "donas"),
        "heart" to ("un corazón" to "corazones"),
        "heart me" to ("un corazón" to "corazones"),
        "snowy heart" to ("un corazón nevado" to "corazones nevados"),
        "finger heart" to ("un corazón con los dedos" to "corazones con los dedos"),
        "perfume" to ("un perfume" to "perfumes"),
        "ice cream cone" to ("un helado" to "helados"),
        "lion" to ("un león" to "leones"),
        "galaxy" to ("una galaxia" to "galaxias"),
        "cap" to ("una gorra" to "gorras"),
        "confetti" to ("confeti" to "confetis"),
    )

    /** "una rosa", "20 rosas"; los regalos sin traducción conservan su nombre. */
    fun regalo(nombre: String, cantidad: Int): String {
        val (uno, varios) = regalos[nombre.trim().lowercase()] ?: (nombre.trim() to nombre.trim())
        return if (cantidad > 1) "$cantidad $varios" else uno
    }

    fun de(e: Evento, o: OpcionesVoz): Frase? {
        fun nombre(p: Persona) = Texto.nombreHablado(p, o.modoNombre, o.letras)?.let { if (o.filtro?.sucia(it) == true) "alguien" else it }
        return when (e) {
            is Evento.Comentario -> {
                val texto = Texto.mensajeHablado(e.texto)
                if (!o.leerComentarios || !e.reciente || texto.isEmpty() || o.filtro?.sucia(e.texto) == true) null
                else Frase(nombre(e.de)?.let { "$it dice: $texto" } ?: texto, false)
            }
            is Evento.Regalo -> {
                val quien = nombre(e.de)
                val partes = buildList {
                    if (o.leerRegalos) {
                        add("${quien ?: "Alguien"} te regaló ${regalo(e.nombre, e.cantidad)}.")
                    }
                    if (o.agradecer) add(quien?.let { "¡Gracias, $it!" } ?: "¡Muchas gracias!")
                }
                if (partes.isEmpty()) null else Frase(partes.joinToString(" "), true)
            }
            is Evento.Seguidor ->
                if (o.leerSeguidores) Frase("${nombre(e.de) ?: "Alguien"} empezó a seguirte.", false) else null
            is Evento.Entrada -> if (o.leerEntradas) nombre(e.de)?.let { Frase("Entró $it.", false) } else null
            else -> null
        }
    }
}
