package app.lectorlive.nucleo

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

/** Sonidos incluidos: un archivo cada uno en assets/alertas/sonido. */
enum class Sonido(val nombre: String) {
    MAGIA("Magia"), BESO("Beso"), MONEDAS("Monedas"), FANFARRIA("Fanfarria"), FUEGOS("Fuegos"), LEON("Rugido"), NAVE("Nave"), AUTO("Motor"),
    APLAUSOS("Aplausos"), ARCADE("Arcade"), TRUENO("Trueno"), CONFETI("Confeti"), LATIDO("Latido"), MORDIDA("Mordida"), HIELO("Hielo"),
    PERFUME("Perfume"), SCRATCH("Disco"), COSMOS("Cosmos"), CRISTAL("Cristal"), JUGUETE("Juguete"), DRAGON("Dragón"), UNICORNIO("Unicornio"),
    FIESTA("Fiesta"), CONCIERTO("Concierto"), REGALO("Sorpresa"), AVISO("Aviso"), EPICO("Épico");

    val ruta get() = "alertas/sonido/${name.lowercase()}.ogg"
}

/** Personajes que grabaron las frases. */
enum class Personaje(val nombre: String, val estilo: String) {
    ANIMADOR("Animador", "Pura energía"), CHISPA("Chispa", "Alegre"), DULCE("Dulce", "Cariñosa"), PRIMO("El primo", "Bromista"),
    TRAVIESO("Travieso", "Un duende"), GIGANTE("Gigante", "Épico"), VECINA("La vecina", "Se queja de todo"), GRUNON("Gruñón", "Un abuelo seco"),
}

/** Cómo entra y se mueve el dibujo. */
enum class Entrada { SALTO, CAIDA, DESPEGUE, CARRERA, RUGIDO, GIRO, LATIDO, BALANCEO }

/** Lo que vuela alrededor. */
enum class Chispa { CORAZONES, PETALOS, ESTRELLAS, MONEDAS, CONFETI, COPOS, RAYOS, FUEGO, BURBUJAS, NOTAS }

/** Una animación con su sonido y sus frases. Las [claves] son palabras del nombre del regalo, en inglés o español. */
enum class Escena(val nombre: String, val sonido: Sonido, val entrada: Entrada, val chispa: Chispa, val color: Long, claves: String) {
    ROSA("Rosa", Sonido.MAGIA, Entrada.BALANCEO, Chispa.PETALOS, 0xFFFF4D6D, "rose rosa roses flower flor flowers bouquet tulip sunflower"),
    CORAZON("Corazón", Sonido.LATIDO, Entrada.LATIDO, Chispa.CORAZONES, 0xFFFF5C8A, "heart hearts corazon corazones love amor"),
    DONA("Dona", Sonido.MORDIDA, Entrada.GIRO, Chispa.CONFETI, 0xFFFF6FC3, "doughnut donut dona pizza burger hamburger coffee popcorn taco"),
    HELADO("Helado", Sonido.HIELO, Entrada.BALANCEO, Chispa.COPOS, 0xFF7FE3D0, "ice helado cream lollipop popsicle snowman"),
    PERFUME("Perfume", Sonido.PERFUME, Entrada.SALTO, Chispa.BURBUJAS, 0xFFB18CFF, "perfume lipstick makeup fragrance"),
    GORRA("Gorra", Sonido.SCRATCH, Entrada.CAIDA, Chispa.ESTRELLAS, 0xFFFFC629, "cap gorra hat sombrero sunglasses glasses gafas lentes shirt sneakers"),
    CONFETI("Confeti", Sonido.CONFETI, Entrada.SALTO, Chispa.CONFETI, 0xFFFF9F43, "confetti confeti party popper fiesta balloon balloons"),
    MONEDAS("Tesoro", Sonido.MONEDAS, Entrada.CAIDA, Chispa.MONEDAS, 0xFFFFC629, "money coin coins gold treasure tesoro monedas dinero cash"),
    CORONA("Corona", Sonido.FANFARRIA, Entrada.CAIDA, Chispa.ESTRELLAS, 0xFFFFD75E, "crown corona king queen castle castillo throne princess"),
    FUEGOS("Fuegos", Sonido.FUEGOS, Entrada.DESPEGUE, Chispa.FUEGO, 0xFFFF7A3D, "firework fireworks fuegos fire fuego"),
    LEON("León", Sonido.LEON, Entrada.RUGIDO, Chispa.ESTRELLAS, 0xFFFFB02E, "lion leon tiger tigre leopard wolf gorilla leopardo"),
    GALAXIA("Galaxia", Sonido.COSMOS, Entrada.GIRO, Chispa.ESTRELLAS, 0xFF8E7BFF, "galaxy galaxia universe universo planet planeta star stars estrella moon luna"),
    NAVE("Nave", Sonido.NAVE, Entrada.DESPEGUE, Chispa.FUEGO, 0xFFFFC629, "rocket cohete nave spaceship shuttle interstellar airplane plane jet avion space"),
    AUTO("Auto", Sonido.AUTO, Entrada.CARRERA, Chispa.FUEGO, 0xFFFF5252, "car cars auto coche carro motorcycle moto drift racing train tren yacht"),
    DIAMANTE("Diamante", Sonido.CRISTAL, Entrada.SALTO, Chispa.ESTRELLAS, 0xFF8FE8FF, "diamond diamante gem gems ring anillo crystal cristal jewel necklace"),
    RAYO("Rayo", Sonido.TRUENO, Entrada.CAIDA, Chispa.RAYOS, 0xFFFFE14D, "thunder lightning rayo trueno falcon storm zeus"),
    OSITO("Osito", Sonido.JUGUETE, Entrada.SALTO, Chispa.CORAZONES, 0xFFE0A06A, "bear osito teddy oso panda dog perro puppy corgi cat gato kitten bunny conejo capybara"),
    TROFEO("Trofeo", Sonido.APLAUSOS, Entrada.CAIDA, Chispa.CONFETI, 0xFFFFC629, "trophy trofeo champion gg medal medalla football soccer boxing gamepad"),
    BESO("Beso", Sonido.BESO, Entrada.LATIDO, Chispa.CORAZONES, 0xFFFF4D5E, "kiss beso lips hug abrazo"),
    DRAGON("Dragón", Sonido.DRAGON, Entrada.RUGIDO, Chispa.FUEGO, 0xFF4CD98A, "dragon phoenix fenix whale ballena shark dinosaur"),
    UNICORNIO("Unicornio", Sonido.UNICORNIO, Entrada.SALTO, Chispa.ESTRELLAS, 0xFFF7A8E8, "unicorn unicornio pegasus swan cisne fairy hada butterfly mariposa"),
    PASTEL("Pastel", Sonido.FIESTA, Entrada.CAIDA, Chispa.CONFETI, 0xFF6F8BFF, "cake pastel birthday cupcake torta tarta"),
    MICROFONO("Micrófono", Sonido.CONCIERTO, Entrada.BALANCEO, Chispa.NOTAS, 0xFFFFC629, "microphone microfono mic song music concert guitar guitarra disco dj dance"),
    REGALO("Sorpresa", Sonido.REGALO, Entrada.SALTO, Chispa.ESTRELLAS, 0xFF5C8DFF, "gift gifts regalo box present");

    private val claves = claves.split(' ').toSet()
    val clave get() = name.lowercase()
    val conArticulo get() = when (this) {
        CONFETI, FUEGOS -> ""
        ROSA, DONA, GORRA, CORONA, GALAXIA, NAVE, REGALO -> "una "
        else -> "un "
    } + nombre.lowercase()

    companion object {
        /** La del nombre del regalo; si no se reconoce, una más grande cuanto más cuesta. */
        fun de(regalo: String, monedas: Long): Escena {
            val palabras = Texto.sinTildes(regalo).lowercase().split(Regex("[^a-z0-9]+"))
            // «Birthday cake» o «ice cream»: gana la primera palabra que diga qué es.
            for (p in palabras) entries.find { p in it.claves }?.let { return it }
            return when {
                monedas < 30 -> REGALO
                monedas < 100 -> CONFETI
                monedas < 500 -> MONEDAS
                monedas < 1_000 -> CORONA
                monedas < 5_000 -> FUEGOS
                else -> GALAXIA
            }
        }
    }
}

/** Otros momentos del live con alerta. */
enum class Momento(val nombre: String, val escena: Escena, val sonido: Sonido) {
    SEGUIDOR("Seguidor nuevo", Escena.CONFETI, Sonido.AVISO),
    COMPARTIR("Comparten tu live", Escena.NAVE, Sonido.NAVE),
    LIKES("Muchos likes", Escena.CORAZON, Sonido.LATIDO);

    val clave get() = name.lowercase()
}

/** Una frase grabada. */
data class Grabacion(val archivo: String, val texto: String) { val ruta get() = "alertas/voz/$archivo.ogg" }

/** Las frases incluidas, por personaje y por clave de escena o momento. */
class Frasario(lineas: List<String>) {
    private val todas: Map<Pair<String, String>, List<Grabacion>> = lineas.mapNotNull { l ->
        val c = l.split('\t')
        if (c.size != 3) null else (c[0].substringBefore('_') to c[1]) to Grabacion(c[0], c[2])
    }.groupBy({ it.first }, { it.second })
    val total = todas.values.sumOf { it.size }

    fun de(p: Personaje, clave: String) = todas[p.name.lowercase() to clave].orEmpty()
}

/** Un archivo que la persona puso. [ruta] está dentro de la app. */
data class Propio(val ruta: String, val nombre: String)

/** Lo que alguien cambió de una alerta. Lo que queda en null sigue como viene. */
data class Cambio(
    val activa: Boolean = true,
    val dibujo: Escena? = null,
    val imagen: Propio? = null,
    val sonido: Sonido? = null,
    val callada: Boolean = false,
    val personaje: Personaje? = null,
    /** Lo dice la voz de la app en vez de la frase grabada. */
    val mensaje: String = "",
    /** Suenan en vez del sonido y la frase; si hay varios, uno al azar cada vez. */
    val audios: List<Propio> = emptyList(),
    /** Los dos renglones que se leen. Vacíos, quién fue y qué hizo. Con {nombre} y {regalo}. */
    val titulo: String = "",
    val linea: String = "",
)

data class OpcionesAlertas(
    val activas: Boolean = true,
    /** Vacío: sin frases grabadas. Con varios, se turnan. */
    val personajes: Set<Personaje> = setOf(Personaje.ANIMADOR, Personaje.CHISPA, Personaje.PRIMO),
    /** Dice quién donó y qué, y ya. Si no, después suena también la frase grabada, que vuelve a nombrar el regalo. */
    val unaVoz: Boolean = true,
    val volumen: Float = .85f,
    val tamano: Float = 1f,
    /** Tope de cada audio y de su dibujo, en segundos: 30 como mucho. */
    val maximo: Int = 15,
    val desde: Int = 1,
    val momentos: Set<Momento> = setOf(Momento.SEGUIDOR),
    val vertical: Lugar = Lugar(.5f, .66f),
    val horizontal: Lugar = Lugar(.62f, .45f),
    /** Por clave de escena o de momento. */
    val cambios: Map<String, Cambio> = emptyMap(),
) {
    fun cambio(clave: String) = cambios[clave] ?: Cambio()
    fun con(clave: String, c: Cambio) = copy(cambios = if (c == Cambio()) cambios - clave else cambios + (clave to c))

    /** Los archivos propios se quedan en su teléfono: no viajan al repartir la configuración. */
    fun sinArchivos() = copy(cambios = cambios.mapValues { it.value.copy(imagen = null, audios = emptyList()) }.filterValues { it != Cambio() })

    val archivos get() = cambios.values.flatMap { it.audios + listOfNotNull(it.imagen) }.map { it.ruta }.toSet()
}

/** Centro del dibujo como parte de la pantalla. */
data class Lugar(val x: Float, val y: Float)

/** Lo que hay que enseñar y hacer sonar. */
data class Alerta(
    val dibujo: Escena,
    val imagen: String?,
    val titulo: String,
    val detalle: String,
    /** Lo que se lee debajo: la frase que suena. */
    val frase: String,
    /** Rutas de assets, o de un archivo si empiezan por «/». */
    val sonido: String?,
    val voz: String?,
    /** Lo que dice la voz de la app. */
    val hablado: String,
    /** Regalo enorme: se ve más grande. */
    val mega: Boolean = false,
)

/** Decide qué alerta le toca a cada evento. */
class Alertas(private val frases: Frasario, private val azar: Random = Random.Default) {
    private val dichas = HashMap<String, String>()
    private var likes = 0L

    fun de(e: Evento, o: OpcionesAlertas, voz: OpcionesVoz): Alerta? {
        if (!o.activas) return null
        return when (e) {
            is Evento.Regalo -> if (e.monedas < o.desde) null else regalo(e, o, voz)
            is Evento.Seguidor -> momento(Momento.SEGUIDOR, e.de, "empezó a seguirte", o, voz)
            is Evento.Compartido -> momento(Momento.COMPARTIR, e.de, "compartió tu live", o, voz)
            is Evento.Likes -> {
                val antes = likes / LIKES
                likes += e.cantidad
                if (likes / LIKES == antes) null else momento(Momento.LIKES, null, "${likes / LIKES * LIKES} likes", o, voz)
            }
            is Evento.Sala -> { likes = 0; null }
            else -> null
        }
    }

    /** Para probar una alerta desde los ajustes. */
    fun muestra(clave: String, o: OpcionesAlertas, voz: OpcionesVoz): Alerta {
        val luna = Persona("", "luna", "Luna")
        val m = Momento.entries.find { it.clave == clave }
        if (clave == META) return meta("1000 likes", "", o, voz)
        val e = Escena.entries.find { it.clave == clave } ?: Escena.REGALO
        val c = o.cambio(clave).copy(activa = true)
        if (m == Momento.LIKES) return armar(clave, m.escena, m.sonido, null, "1000 likes", "", listOf(clave), false, o, c, voz)
        return if (m != null) (if (m == Momento.SEGUIDOR) "empezó a seguirte" else "compartió tu live").let { que -> armar(clave, m.escena, m.sonido, luna, que, "Luna $que.", listOf(clave), false, o, c, voz) }
        else armar(clave, e, e.sonido, luna, "te regaló ${e.conArticulo}", "Luna te regaló ${e.conArticulo}.", listOf(clave), false, o, c, voz)
    }

    /** La meta del live, con lo que la persona le haya cambiado. [dice] es lo que lee la voz si no cambió los textos. */
    fun meta(que: String, dice: String, o: OpcionesAlertas, voz: OpcionesVoz) =
        armar(META, Escena.TROFEO, Sonido.EPICO, null, que, dice, emptyList(), true, o, o.cambio(META), voz, "¡Meta cumplida!")

    private fun regalo(e: Evento.Regalo, o: OpcionesAlertas, voz: OpcionesVoz): Alerta? {
        val s = Escena.de(e.nombre, e.monedas)
        val c = o.cambio(s.clave).takeIf { it.activa } ?: return null
        val mega = e.monedas >= MEGA
        // Un combo o un regalo enorme mezcla sus frases con las del regalo.
        val claves = listOfNotNull(s.clave, "combo".takeIf { e.cantidad >= COMBO }, "mega".takeIf { mega })
        val que = Frases.regalo(e.nombre, e.cantidad)
        val hablado = if (voz.leerRegalos) "${nombre(e.de, voz) ?: "Alguien"} te regaló $que." else ""
        val a = armar(s.clave, s, if (mega && c.sonido == null) Sonido.EPICO else s.sonido, e.de, "te regaló $que", hablado, claves, mega, o, c, voz)
        // Por debajo de lo que pidió, la alerta sale y suena, pero sin voz.
        if (!voz.dice(e)) return a.copy(voz = null, hablado = "")
        if (c.titulo.isNotBlank() || c.linea.isNotBlank()) return a
        // Sin frase grabada ni propia, da las gracias la voz de la app.
        return if (a.voz != null || (a.frase.isNotEmpty() && !(o.unaVoz && hablado.isNotEmpty() && c.mensaje.isBlank())) || !voz.agradecer) a
        else a.copy(hablado = (hablado + " " + (nombre(e.de, voz)?.let { "¡Gracias, $it!" } ?: "¡Muchas gracias!")).trim())
    }

    private fun momento(m: Momento, de: Persona?, detalle: String, o: OpcionesAlertas, voz: OpcionesVoz): Alerta? {
        if (m !in o.momentos) return null
        val c = o.cambio(m.clave).takeIf { it.activa } ?: return null
        val hablado = if (de != null && voz.leerSeguidores) "${nombre(de, voz) ?: "Alguien"} $detalle." else ""
        return armar(m.clave, m.escena, m.sonido, de, detalle, hablado, listOf(m.clave), false, o, c, voz)
    }

    private fun armar(
        clave: String, escena: Escena, sonido: Sonido, de: Persona?, detalle: String, hablado: String, claves: List<String>, mega: Boolean,
        o: OpcionesAlertas, c: Cambio, voz: OpcionesVoz, sinNadie: String = "¡Gracias!",
    ): Alerta {
        val quien = de?.let { p -> nombre(p, voz)?.takeIf { it == "alguien" } ?: p.visible } ?: sinNadie
        val seOye = de?.let { nombre(it, voz) } ?: ""
        fun pon(t: String, n: String) = t.replace("{nombre}", n).replace("{regalo}", detalle.removePrefix("te regaló ")).trim()
        val dicho = pon(c.mensaje, seOye)
        val visto = if (de == null) "" else quien
        // Con textos propios la voz dice lo mismo que se lee.
        val suyo = c.titulo.isNotBlank() || c.linea.isNotBlank()
        val hablado = if (!suyo || (de != null && hablado.isEmpty())) hablado
        else (pon(c.titulo, seOye).ifEmpty { if (de == null) quien else seOye.ifEmpty { "Alguien" } } + " " + pon(c.linea, seOye).ifEmpty { detalle } + ".")
        val propio = c.audios.ifEmpty { null }?.random(azar)
        val grabada = if (propio != null || dicho.isNotEmpty() || claves.isEmpty()) null else elegir(clave, claves, c.personaje?.let(::setOf) ?: o.personajes)
        // Un mensaje propio que ya nombra a la persona no necesita que antes la nombre la lectura.
        val lectura = if (o.unaVoz && "{nombre}" in c.mensaje) "" else hablado
        val suena = grabada?.ruta.takeUnless { o.unaVoz && hablado.isNotEmpty() }
        return Alerta(
            c.dibujo ?: escena, c.imagen?.ruta, pon(c.titulo, visto).ifEmpty { quien }, pon(c.linea, visto).ifEmpty { detalle }, grabada?.texto ?: dicho,
            if (c.callada || propio != null) null else (c.sonido ?: sonido).ruta, propio?.ruta ?: suena,
            if (dicho.isEmpty()) lectura else "$lectura $dicho".trim(), mega,
        )
    }

    private fun nombre(p: Persona, o: OpcionesVoz) =
        Texto.nombreHablado(p, o.modoNombre, o.letras)?.let { if (o.filtro?.sucia(it) == true) "alguien" else it }

    /** Nunca la misma frase dos veces seguidas. */
    private fun elegir(clave: String, claves: List<String>, de: Set<Personaje>): Grabacion? {
        if (de.isEmpty()) return null
        val p = de.random(azar)
        val posibles = frases.de(p, claves.random(azar))
        return (posibles.filter { it.archivo != dichas[clave] }.ifEmpty { posibles }).randomOrNull(azar)?.also { dichas[clave] = it.archivo }
    }

    companion object {
        const val MEGA = 3_000L
        const val COMBO = 10
        const val LIKES = 1_000L
        const val META = "meta"
    }
}

/** Postura del dibujo en un instante: escala, desplazamiento en anchos del dibujo, giro en grados y opacidad. */
data class Postura(val escala: Float, val x: Float, val y: Float, val giro: Float, val alfa: Float)

object Coreografia {
    private const val ENTRA = .55f
    const val SALE = .35f

    /** [t] en segundos desde que aparece; [queda], lo que falta para irse. */
    fun postura(e: Entrada, t: Float, queda: Float): Postura {
        val p = (t / ENTRA).coerceIn(0f, 1f)
        val rebote = 1 - exp(-6f * p) * kotlin.math.cos(p * 9f)
        val llega = 1 - (1 - p) * (1 - p) * (1 - p)
        val calma = sin(t * 2.4f)
        val alfa = minOf((t / .12f).coerceIn(0f, 1f), (queda / SALE).coerceIn(0f, 1f))
        val fuera = 1 - (queda / SALE).coerceIn(0f, 1f)
        val b = when (e) {
            Entrada.SALTO -> Postura(rebote, 0f, -.12f * abs(sin(t * 3.4f)) * exp(-t * .5f), calma * 3, 1f)
            Entrada.CAIDA -> Postura(1f, 0f, -(1 - rebote) * 1.1f + calma * .015f, calma * 2, 1f)
            Entrada.DESPEGUE -> Postura(.8f + .2f * llega, -(1 - llega) * .5f + sin(t * 17f) * .006f, (1 - llega) * 1.1f + calma * .03f, sin(t * 21f) * .8f, 1f)
            Entrada.CARRERA -> Postura(1f, -(1 - llega) * 1.6f + sin(t * 25f) * .004f, sin(t * 31f) * .006f, (1 - p) * -9f, 1f)
            Entrada.RUGIDO -> { val g = exp(-t * 1.1f); Postura(.7f + .3f * rebote + .07f * sin(t * 5f), sin(t * 42f) * .03f * g, sin(t * 37f) * .025f * g, sin(t * 33f) * 4 * g, 1f) }
            Entrada.GIRO -> Postura(rebote, 0f, calma * .02f, -160 * (1 - llega) + t * 14f, 1f)
            Entrada.LATIDO -> { val l = (t % .85f) / .85f; Postura(rebote * (1 + .13f * exp(-l * 7) * sin(l * 2 * PI.toFloat() * 1.6f)), 0f, 0f, calma * 2, 1f) }
            Entrada.BALANCEO -> Postura(rebote, 0f, calma * .02f, sin(t * 2.9f) * 9f * (.4f + .6f * exp(-t * .4f)), 1f)
        }
        return b.copy(escala = b.escala * (1 + .25f * fuera), y = b.y - if (e == Entrada.DESPEGUE) fuera * .9f else 0f, x = b.x + if (e == Entrada.CARRERA) fuera * 1.4f else 0f, alfa = alfa)
    }
}

/** Guardar y repartir. Lo desconocido o roto se ignora, para que una versión vieja no falle con datos nuevos. */
object AlertasJson {
    fun escribir(o: OpcionesAlertas) = JSONObject().apply {
        put("activas", o.activas); put("unaVoz", o.unaVoz); put("personajes", JSONArray(o.personajes.map { it.name })); put("volumen", o.volumen.toDouble())
        put("tamano", o.tamano.toDouble()); put("maximo", o.maximo); put("desde", o.desde); put("momentos", JSONArray(o.momentos.map { it.name }))
        put("v", lugar(o.vertical)); put("h", lugar(o.horizontal))
        put("cambios", JSONObject().apply {
            for ((k, c) in o.cambios) put(k, JSONObject().apply {
                if (!c.activa) put("activa", false)
                if (c.callada) put("callada", true)
                c.dibujo?.let { put("dibujo", it.name) }; c.sonido?.let { put("sonido", it.name) }; c.personaje?.let { put("personaje", it.name) }
                c.imagen?.let { put("imagen", propio(it)) }
                if (c.mensaje.isNotEmpty()) put("mensaje", c.mensaje)
                if (c.titulo.isNotEmpty()) put("titulo", c.titulo)
                if (c.linea.isNotEmpty()) put("linea", c.linea)
                if (c.audios.isNotEmpty()) put("audios", JSONArray(c.audios.map(::propio)))
            })
        })
    }

    fun leer(j: JSONObject?): OpcionesAlertas {
        val d = OpcionesAlertas()
        if (j == null) return d
        val cambios = j.optJSONObject("cambios")
        return OpcionesAlertas(
            j.optBoolean("activas", d.activas), lista<Personaje>(j, "personajes") ?: d.personajes, j.optBoolean("unaVoz", d.unaVoz),
            j.optDouble("volumen", d.volumen.toDouble()).toFloat().coerceIn(0f, 1f), j.optDouble("tamano", 1.0).toFloat().coerceIn(TAMANO),
            j.optInt("maximo", d.maximo).let { if (it == 0) 30 else it.coerceIn(5, 30) }, j.optInt("desde", d.desde).coerceIn(1, 100_000), lista<Momento>(j, "momentos") ?: d.momentos,
            lugar(j.optJSONArray("v")) ?: d.vertical, lugar(j.optJSONArray("h")) ?: d.horizontal,
            cambios?.keys()?.asSequence()?.mapNotNull { k ->
                val c = cambios.optJSONObject(k) ?: return@mapNotNull null
                k to Cambio(
                    c.optBoolean("activa", true), uno<Escena>(c, "dibujo"), propio(c.optJSONObject("imagen")), uno<Sonido>(c, "sonido"), c.optBoolean("callada"),
                    uno<Personaje>(c, "personaje"), c.optString("mensaje").take(200),
                    c.optJSONArray("audios")?.let { a -> (0 until a.length()).mapNotNull { propio(a.optJSONObject(it)) } }.orEmpty(),
                    c.optString("titulo").take(60), c.optString("linea").take(100),
                )
            }?.toMap().orEmpty(),
        )
    }

    val TAMANO = .5f..1.8f

    private inline fun <reified T : Enum<T>> uno(j: JSONObject, k: String): T? = enumValues<T>().find { it.name == j.optString(k) }
    private inline fun <reified T : Enum<T>> lista(j: JSONObject, k: String): Set<T>? =
        j.optJSONArray(k)?.let { a -> (0 until a.length()).mapNotNull { i -> enumValues<T>().find { it.name == a.optString(i) } }.toSet() }

    private fun lugar(l: Lugar) = JSONArray(listOf(l.x.toDouble(), l.y.toDouble()))
    private fun lugar(a: JSONArray?) = a?.takeIf { it.length() == 2 }?.let { Lugar(it.optDouble(0, .5).toFloat().coerceIn(0f, 1f), it.optDouble(1, .3).toFloat().coerceIn(0f, 1f)) }
    private fun propio(p: Propio) = JSONObject().put("ruta", p.ruta).put("nombre", p.nombre)
    private fun propio(j: JSONObject?) = j?.optString("ruta")?.ifEmpty { null }?.let { Propio(it, j.optString("nombre")) }
}
