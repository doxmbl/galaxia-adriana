package app.lectorlive.nucleo

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.text.Normalizer
import java.util.concurrent.Executor

enum class Modo { COLORES, PAISES }

/** [color] en RGBA; [codigo] solo en los países. */
data class Equipo(val numero: Int, val nombre: String, val color: Int, val codigo: String? = null)

data class Puntos(val equipo: Equipo, val parte: Float, val gente: Int, val victorias: Int = 0, val mejores: List<Donador> = emptyList())

/** Alguien de un equipo y las monedas que puso en esta partida. */
data class Donador(val nombre: String, val monedas: Long, val foto: String? = null)

data class Marcador(
    val modo: Modo = Modo.COLORES,
    val puntos: List<Puntos> = emptyList(),
    val activo: Boolean = false,
    val noticia: String? = null,
    val ganador: Equipo? = null,
    /** Cuándo acaba la ronda, en el reloj del juego; 0 si no tiene límite. */
    val fin: Long = 0,
    /** El creador cerró la partida: no empieza otra sola. */
    val cerrada: Boolean = false,
    /** El regalo más grande de la ronda. */
    val mejorRegalo: Donador? = null,
)

enum class Ritmo(val nombre: String, val porMoneda: Float) { LENTO("Lento", .001f), NORMAL("Normal", .002f), RAPIDO("Rápido", .006f) }

/** Lo que sale con un regalo desde [monedas]: cuántas [veces] ataca y si son meteoritos. */
data class Escalon(val monedas: Long, val veces: Int, val roca: Boolean = false) {
    fun nombre() = "$veces ${if (roca) (if (veces == 1) "meteorito" else "meteoritos") else if (veces == 1) "nave" else "naves"}"
}

data class OpcionesJuego(
    val modo: Modo = Modo.COLORES,
    val paises: List<String> = listOf("mx", "co", "pe", "ar", "cl", "ve", "ec", "es", "us"),
    val ritmo: Ritmo = Ritmo.NORMAL,
    /** Duración de la ronda; 0 = hasta que alguien lo llene todo. */
    val minutos: Int = 10,
    val sonido: Boolean = true,
    /** Qué manda cada cantidad de monedas, de menor a mayor. */
    val escalones: List<Escalon> = Juego.ESCALONES,
    /** Monedas para llenarlo entero; 0 = lo que diga [ritmo]. */
    val llenar: Int = 0,
    /** Cada cuántos toques sale una nave y cuántas monedas vale seguir; 0 = nada. */
    val taps: Int = 50,
    val porSeguir: Int = 5,
    /** Tamaños: 1 es el normal. */
    val tallaMundo: Float = 1f,
    val tallaNaves: Float = 1f,
    val tallaNombres: Float = 1f,
) {
    val porMoneda get() = if (llenar > 0) 1f / llenar else ritmo.porMoneda
}

/** Un ataque para dibujar. El terreno ya es suyo: la nave solo lo enseña. */
class Ataque(val golpe: Golpe, val equipo: Equipo, val nombre: String?, val meteorito: Boolean, val espera: Float)

/**
 * Conquista del planeta o de la luna. Cada persona escribe del 1 al 9 y queda en ese equipo hasta que
 * salga del live y vuelva a entrar. Todo el trabajo ocurre en [ejecutor], de uno en uno.
 */
class Juego(private val ejecutor: Executor, val reloj: () -> Long = System::currentTimeMillis, private val mapa: (codigo: String) -> IntArray) {
    private class Jugador(var equipo: Int) {
        var eligio = false
        var taps = 0L
        var monedas = 0L
        var persona: Persona? = null
    }

    private val flujo = MutableStateFlow(Marcador())
    val marcador = flujo.asStateFlow()
    @Volatile var mundo: Mundo? = null; private set
    @Volatile var alAtacar: ((Ataque) -> Unit)? = null
    /** Hacia dónde mira la cámara: los ataques caen donde se ven. */
    @Volatile var cara: FloatArray? = null
    /** Alguien eligió país: vale también para el ranking. */
    @Volatile var alElegirPais: ((id: String, codigo: String) -> Unit)? = null

    private var opciones = OpcionesJuego()
    private var equipos = COLORES
    private val gente = HashMap<String, Jugador>()
    private var sala = ""
    private val siguieron = HashSet<String>()
    private val victorias = IntArray(10)
    /** Lo que quedaba de ronda al parar. */
    private var resto = 0L

    /** Mundo limpio si cambian el modo o los países; con lo demás la partida sigue. */
    fun preparar(o: OpcionesJuego) = ejecutor.execute {
        val igual = mundo != null && o.modo == opciones.modo && o.paises == opciones.paises
        val tiempo = o.minutos != opciones.minutos
        opciones = o
        if (!igual) { gente.clear(); victorias.fill(0); limpiar() } else if (tiempo) ponerReloj()
    }

    fun empezar() = ejecutor.execute {
        if (mundo == null) limpiar()
        if (!flujo.value.activo) flujo.value = flujo.value.copy(activo = true, fin = if (resto > 0) reloj() + resto else 0)
    }

    fun parar() = ejecutor.execute {
        val m = flujo.value
        if (m.activo) { resto = if (m.fin > 0) maxOf(1, m.fin - reloj()) else 0; flujo.value = m.copy(activo = false) }
    }

    /** Ronda nueva. Cada quien sigue en su equipo: para cambiar hay que salir del live. */
    fun reiniciar() = ejecutor.execute { limpiar() }

    /** Lo llama la pantalla cada segundo: si se acabó el tiempo, gana quien más tenga. */
    fun mirarReloj() = ejecutor.execute {
        val m = flujo.value
        if (!m.activo || m.fin == 0L || m.ganador != null || reloj() < m.fin) return@execute
        val primero = m.puntos.maxBy { it.parte }
        if (primero.parte > 0) ganar(primero.equipo) else ponerReloj()
    }

    /** El creador termina ya, por ejemplo antes de cerrar el live: gana quien más tenga. También vale con el live cerrado. */
    fun terminar() = ejecutor.execute {
        val m = flujo.value
        if (m.ganador != null) return@execute
        val primero = m.puntos.maxByOrNull { it.parte }
        if (primero == null || primero.parte <= 0f) { flujo.value = m.copy(noticia = "Todavía nadie tiene terreno"); return@execute }
        ganar(primero.equipo)
        flujo.value = flujo.value.copy(cerrada = true)
    }

    private fun ponerReloj() {
        resto = opciones.minutos * 60_000L
        if (flujo.value.ganador == null) flujo.value = flujo.value.copy(fin = if (resto > 0) reloj() + resto else 0)
    }

    private fun ganar(e: Equipo) {
        victorias[e.numero]++
        flujo.value = flujo.value.copy(puntos = contar(), ganador = e, fin = 0)
    }

    private fun limpiar() {
        equipos = equipos(opciones)
        mundo = if (opciones.modo == Modo.COLORES) PlanetaColores(equipos.map { it.color })
        else Luna(equipos.map { Pais(it.color, mapa(it.codigo!!)) })
        flujo.value = Marcador(opciones.modo, contar(), flujo.value.activo)
        ponerReloj()
    }

    fun recibir(e: Evento) = ejecutor.execute {
        if (!flujo.value.activo || flujo.value.ganador != null) return@execute
        when (e) {
            is Evento.Sala -> if (e.id.isNotEmpty() && e.id != sala) { sala = e.id; gente.clear(); publicar(null) }
            // TikTok no avisa de quien sale: que vuelva a entrar es la señal.
            is Evento.Entrada -> gente[e.de.id]?.eligio = false
            is Evento.Comentario -> if (e.reciente) numero(e.texto)?.let { elegir(e.de, it) }
            is Evento.Monedas -> {
                jugador(e.de).let { it.monedas += e.monedas; it.persona = e.de }
                if (e.monedas > (flujo.value.mejorRegalo?.monedas ?: 0)) flujo.value = flujo.value.copy(mejorRegalo = Donador(Texto.nombreLimpio(e.de.apodo, e.de.usuario), e.monedas, e.de.foto))
                atacar(e.de, e.monedas)
            }
            // Dejar de seguir y volver a seguir no suma otra vez.
            is Evento.Seguidor -> if (siguieron.add(e.de.id)) atacar(e.de, opciones.porSeguir.toLong())
            is Evento.Likes -> if (opciones.taps > 0) {
                val j = jugador(e.de)
                j.taps += e.cantidad
                val monedas = j.taps / opciones.taps
                j.taps %= opciones.taps
                if (monedas > 0) atacar(e.de, monedas)
            }
            else -> Unit
        }
    }

    private fun elegir(p: Persona, n: Int) {
        val j = gente.getOrPut(p.id) { Jugador(n) }
        if (j.eligio) return
        j.equipo = n; j.eligio = true
        equipos[n - 1].codigo?.let { alElegirPais?.invoke(p.id, it) }
        publicar("${Texto.nombreLimpio(p.apodo, p.usuario)} va con ${equipos[n - 1].nombre}")
    }

    /** Quien juega sin haber elegido entra en el equipo con menos gente, y aún puede elegir. */
    private fun jugador(p: Persona) = gente.getOrPut(p.id) {
        Jugador(equipos.minBy { e -> gente.values.count { it.equipo == e.numero } }.numero)
    }

    private fun atacar(p: Persona, monedas: Long) {
        if (monedas <= 0) return
        val m = mundo ?: return
        val equipo = equipos[jugador(p).equipo - 1]
        val nombre = Texto.nombreLimpio(p.apodo, p.usuario)
        val a = escalon(opciones.escalones, monedas)
        val veces = a.veces; val meteorito = a.roca
        val cuanto = minOf(.6f, monedas * opciones.porMoneda) / veces
        for (i in 0 until veces) {
            val g = m.golpear(equipo.numero, cuanto, cara) ?: break
            alAtacar?.invoke(Ataque(g, equipo, nombre, meteorito, i * if (meteorito) .45f else .28f))
        }
        publicar(if (monedas >= 10) "$nombre ataca con ${a.nombre()} para ${equipo.nombre}" else flujo.value.noticia)
    }

    private fun publicar(noticia: String?) {
        val puntos = contar()
        flujo.value = flujo.value.copy(puntos = puntos, noticia = noticia)
        puntos.find { it.parte > .995f }?.let { ganar(it.equipo) }
    }

    private fun mejores(n: Int) = gente.values.filter { it.equipo == n && it.monedas > 0 }.sortedByDescending { it.monedas }.take(10)
        .map { j -> Donador(j.persona?.let { Texto.nombreLimpio(it.apodo, it.usuario) } ?: "Alguien", j.monedas, j.persona?.foto) }

    private fun contar() = equipos.map { e -> Puntos(e, mundo?.parte(e.numero) ?: 0f, gente.values.count { it.equipo == e.numero }, victorias[e.numero], mejores(e.numero)) }

    companion object {
        val COLORES = listOf(
            Equipo(1, "Rojo", rgb(0xFF4542)), Equipo(2, "Azul", rgb(0x3D7BFF)), Equipo(3, "Verde", rgb(0x2ED67A)),
            Equipo(4, "Amarillo", rgb(0xFFC424)), Equipo(5, "Rosa", rgb(0xFF61AE)), Equipo(6, "Morado", rgb(0x9B6BFF)),
            Equipo(7, "Celeste", rgb(0x29D3FF)), Equipo(8, "Naranja", rgb(0xFF8A2B)), Equipo(9, "Blanco", rgb(0xF1F3FA)),
        )

        /** Color con que se rellena alrededor de cada país. */
        val PAISES = listOf(
            Equipo(0, "México", rgb(0x0E9F62), "mx"), Equipo(0, "Colombia", rgb(0xFFCD00), "co"), Equipo(0, "Perú", rgb(0xE8142F), "pe"),
            Equipo(0, "Argentina", rgb(0x74ACDF), "ar"), Equipo(0, "Chile", rgb(0xFF7A6B), "cl"), Equipo(0, "Venezuela", rgb(0xA6264F), "ve"),
            Equipo(0, "Ecuador", rgb(0x1F6FEB), "ec"), Equipo(0, "Bolivia", rgb(0x1E9A45), "bo"), Equipo(0, "Guatemala", rgb(0x4997D0), "gt"),
            Equipo(0, "Rep. Dominicana", rgb(0x2456A8), "do"), Equipo(0, "Honduras", rgb(0x18A5DB), "hn"), Equipo(0, "El Salvador", rgb(0x2C5FD0), "sv"),
            Equipo(0, "Nicaragua", rgb(0x1E7FE0), "ni"), Equipo(0, "Costa Rica", rgb(0xDA291C), "cr"), Equipo(0, "Panamá", rgb(0xDB2432), "pa"),
            Equipo(0, "Cuba", rgb(0x2A5BD7), "cu"), Equipo(0, "Paraguay", rgb(0xD52B1E), "py"), Equipo(0, "Uruguay", rgb(0x3E7BE0), "uy"),
            Equipo(0, "Puerto Rico", rgb(0xED2939), "pr"), Equipo(0, "España", rgb(0xF08A00), "es"), Equipo(0, "Estados Unidos", rgb(0xB9C3DE), "us"),
            Equipo(0, "Brasil", rgb(0x1FAF4B), "br"),
        )

        private fun rgb(c: Int) = (c shl 8) or 0xFF

        fun equipos(o: OpcionesJuego): List<Equipo> = if (o.modo == Modo.COLORES) COLORES
        else o.paises.mapIndexed { i, codigo -> PAISES.first { it.codigo == codigo }.copy(numero = i + 1) }

        /** Lo que manda cada cantidad mientras nadie lo cambie. */
        val ESCALONES = listOf(Escalon(1, 1), Escalon(10, 3), Escalon(30, 10), Escalon(100, 3, true), Escalon(500, 7, true))
        const val MAS_MONEDAS = 1_000_000L
        const val MAS_VECES = 20

        /** El que toca. Un regalo más chico que el primero también manda lo del primero. */
        fun escalon(l: List<Escalon>, monedas: Long) = l.lastOrNull { monedas >= it.monedas } ?: l.first()

        /** En orden, sin repetidos y dentro de lo que el juego aguanta. */
        fun ordenar(l: List<Escalon>) = l.map { it.copy(monedas = it.monedas.coerceIn(1, MAS_MONEDAS), veces = it.veces.coerceIn(1, MAS_VECES)) }
            .distinctBy { it.monedas }.sortedBy { it.monedas }.take(6).ifEmpty { ESCALONES }

        fun escribirEscalones(l: List<Escalon>) = l.joinToString(",") { "${it.monedas}:${it.veces}:${if (it.roca) 1 else 0}" }
        fun leerEscalones(t: String?) = ordenar(t.orEmpty().split(',').mapNotNull { x ->
            val n = x.split(':').mapNotNull { it.toLongOrNull() }
            if (n.size == 3) Escalon(n[0], n[1].coerceIn(1, 99).toInt(), n[2] == 1L) else null
        })

        /** El equipo elegido si el comentario es solo un número del 1 al 9: «3», «３», «3️⃣». */
        fun numero(texto: String): Int? =
            Normalizer.normalize(texto, Normalizer.Form.NFKC).filterNot { it == '\uFE0F' || it == '\u20E3' }.trim()
                .takeIf { it.length == 1 && it[0] in '1'..'9' }?.let { it[0] - '0' }

        /** Lo que el creador puede leer en voz alta para explicar el juego. */
        fun explicacion(o: OpcionesJuego): List<String> {
            val lista = equipos(o).joinToString(", ") { "${it.numero} ${it.nombre}" }
            val paises = o.modo == Modo.PAISES
            return listOf(
                if (paises) "Vamos a conquistar la luna. Elige tu país: escribe en el chat un número del 1 al 9."
                else "Vamos a conquistar el planeta. Elige tu color: escribe en el chat un número del 1 al 9.",
                "$lista.",
                "Piénsalo bien: ese es tu equipo. Si escribes otro número, no cambia. Para cambiar tienes que salir del live y volver a entrar.",
                if (paises) "Con cada regalo sale una nave y va llenando el mapa de tu país. Cuando se completa, empieza otro, hasta llenar toda la luna."
                else "Con cada regalo sale una nave y pinta el planeta de tu color.",
                o.escalones.joinToString(", ", postfix = ".") { "con ${it.monedas} ${if (it.monedas == 1L) "moneda" else "monedas"}, ${it.nombre()}" }.replaceFirstChar(Char::uppercase),
                *listOfNotNull(
                    "cada ${o.taps} toques a la pantalla sale un ataque".takeIf { o.taps > 0 }, "si me sigues sale otro".takeIf { o.porSeguir > 0 },
                ).takeIf { it.isNotEmpty() }?.let { arrayOf("También ayudas gratis: ${it.joinToString(", y ")}.") }.orEmpty(),
                "Mientras quede sitio libre se pinta lo libre. Cuando se acabe, le quitamos terreno a los demás. " +
                    if (o.minutos > 0) "La ronda dura ${o.minutos} minutos y gana quien más tenga." else "Gana quien lo llene todo.",
            )
        }
    }
}
