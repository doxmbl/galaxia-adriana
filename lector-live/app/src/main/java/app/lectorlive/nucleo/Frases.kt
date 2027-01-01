package app.lectorlive.nucleo

/** A quién le lee la voz los comentarios. En el chat sale todo igual. */
enum class AQuien(val nombre: String) { TODOS("Todos"), SEGUIDORES("Los que me siguen"), DONARON("Los que donaron"), AMBOS("Me siguen o donaron") }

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
    /** Bloquear las palabras propias también en los demás idiomas. */
    val enTodos: Boolean = true,
    /** Cómo se dice cada palabra propia en otros idiomas. */
    val variantes: Map<String, List<String>> = emptyMap(),
    /** Con el traductor encendido, decir la traducción y no el original. */
    val leerTraduccion: Boolean = true,
    /** Decir una sola vez lo que se manda muchas veces. */
    val saltarRepetidos: Boolean = true,
    val aQuien: AQuien = AQuien.TODOS,
    /** Monedas donadas en este live para que cuente como «donó». */
    val donaDesde: Int = 1,
    /** Los regalos de menos monedas salen y suenan, pero la voz no los dice. */
    val regaloDesde: Int = 1,
) {
    fun leeA(e: Evento.Comentario): Boolean {
        val sigue = e.sigue != false; val dono = e.donado >= donaDesde
        return e.casa || when (aQuien) { AQuien.TODOS -> true; AQuien.SEGUIDORES -> sigue; AQuien.DONARON -> dono; AQuien.AMBOS -> sigue || dono }
    }
    fun dice(e: Evento.Regalo) = e.monedas >= regaloDesde
    val filtro: Filtro? by lazy { if (filtrar) Filtro(if (enTodos) palabras + palabras.flatMap { variantes[it].orEmpty() } else palabras) else null }
    /** Las propias que aún no se han buscado en otros idiomas. */
    val porBuscar get() = if (filtrar && enTodos) palabras.filter { it !in variantes } else emptyList()
}

/** Lo que suena y se mueve junto con una frase. Las rutas son de assets, o de un archivo si empiezan por «/». */
class Toque(val sonido: String?, val voz: String?, val volumen: Float, val maximoMs: Int, val alEmpezar: () -> Unit = {}, val alTerminar: () -> Unit = {})

data class Frase(val texto: String, val urgente: Boolean, val toque: Toque? = null)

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
        "hand hearts" to ("un corazón con las manos" to "corazones con las manos"),
        "love you" to ("un te quiero" to "te quiero"),
        "gg" to ("un gg" to "gg"),
        "ice cream" to ("un helado" to "helados"),
        "friendship necklace" to ("un collar de amistad" to "collares de amistad"),
        "paper crane" to ("una grulla de papel" to "grullas de papel"),
        "little crown" to ("una coronita" to "coronitas"),
        "crown" to ("una corona" to "coronas"),
        "hat and mustache" to ("sombrero y bigote" to "sombreros con bigote"),
        "sunglasses" to ("unas gafas de sol" to "gafas de sol"),
        "money gun" to ("una lluvia de billetes" to "lluvias de billetes"),
        "swan" to ("un cisne" to "cisnes"),
        "train" to ("un tren" to "trenes"),
        "fireworks" to ("fuegos artificiales" to "fuegos artificiales"),
        "sports car" to ("un auto deportivo" to "autos deportivos"),
        "motorcycle" to ("una moto" to "motos"),
        "private jet" to ("un avión privado" to "aviones privados"),
        "rocket" to ("un cohete" to "cohetes"),
        "interstellar" to ("un viaje interestelar" to "viajes interestelares"),
        "whale diving" to ("una ballena" to "ballenas"),
        "dragon flame" to ("un dragón de fuego" to "dragones de fuego"),
        "phoenix" to ("un fénix" to "fénix"),
        "falcon" to ("un halcón" to "halcones"),
        "leon the kitten" to ("un gatito" to "gatitos"),
        "teddy bear" to ("un osito" to "ositos"),
        "birthday cake" to ("un pastel" to "pasteles"),
        "diamond ring" to ("un anillo de diamante" to "anillos de diamante"),
        "tiktok universe" to ("el universo de TikTok" to "universos de TikTok"),
        "treasure chest" to ("un cofre del tesoro" to "cofres del tesoro"),
        "microphone" to ("un micrófono" to "micrófonos"),
    )

    /** "una rosa", "20 rosas"; los regalos sin traducción conservan su nombre. */
    /** El nombre a secas, para los letreros: «Rosa», «León». */
    fun titulo(nombre: String): String = regalos[nombre.trim().lowercase()]?.first?.substringAfter(' ')?.replaceFirstChar { it.titlecase() } ?: nombre.trim()

    fun regalo(nombre: String, cantidad: Int): String {
        val (uno, varios) = regalos[nombre.trim().lowercase()] ?: (nombre.trim() to nombre.trim())
        return if (cantidad > 1) "$cantidad $varios" else uno
    }

    /** El nombre como lo dice la voz; null si se eligió no decirlo. */
    fun nombre(p: Persona, o: OpcionesVoz) = Texto.nombreHablado(p, o.modoNombre, o.letras)?.let { if (o.filtro?.sucia(it) == true) "alguien" else it }

    fun de(e: Evento, o: OpcionesVoz): Frase? {
        fun nombre(p: Persona) = nombre(p, o)
        return when (e) {
            is Evento.Comentario -> {
                val texto = Texto.mensajeHablado(e.traduccion?.takeIf { o.leerTraduccion } ?: e.texto)
                if (!o.leerComentarios || !e.reciente || !o.leeA(e) || texto.isEmpty() || o.filtro?.sucia(e.texto) == true || e.traduccion?.let { o.filtro?.sucia(it) } == true) null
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
                if (partes.isEmpty() || !o.dice(e)) null else Frase(partes.joinToString(" "), true)
            }
            is Evento.Seguidor ->
                if (o.leerSeguidores) Frase("${nombre(e.de) ?: "Alguien"} empezó a seguirte.", false) else null
            is Evento.Entrada -> if (o.leerEntradas) nombre(e.de)?.let { Frase("Entró $it.", false) } else null
            else -> null
        }
    }
}
