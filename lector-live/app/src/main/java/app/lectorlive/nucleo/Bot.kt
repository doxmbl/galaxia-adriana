package app.lectorlive.nucleo

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.security.SecureRandom

/** Si alguien escribe una de las palabras de [cuando] (separadas por comas), la voz dice [dice]. */
data class Respuesta(val cuando: String = "", val dice: String = "")

data class OpcionesBot(val contesta: Boolean = true, val respuestas: List<Respuesta> = emptyList(), val recuerda: Boolean = true, val avisos: List<String> = emptyList(), /** Minutos entre un recordatorio y otro. */ val cada: Int = 10) {
    /** Los mismos nombres que usa el lector de iPhone. */
    fun escribir(): JSONObject = JSONObject().put("contesta", contesta).put("recuerda", recuerda).put("cada", cada).put("avisos", JSONArray(avisos))
        .put("respuestas", JSONArray(respuestas.map { JSONObject().put("cuando", it.cuando).put("dice", it.dice) }))

    companion object {
        const val RESPUESTAS = 20; const val AVISOS = 10
        val CADA = 2..60

        fun leer(j: JSONObject?): OpcionesBot {
            if (j == null) return OpcionesBot()
            val r = j.optJSONArray("respuestas") ?: JSONArray(); val a = j.optJSONArray("avisos") ?: JSONArray()
            return OpcionesBot(
                j.optBoolean("contesta", true), (0 until r.length()).mapNotNull(r::optJSONObject).map { Respuesta(it.optString("cuando").take(80), it.optString("dice").take(200)) }.take(RESPUESTAS),
                j.optBoolean("recuerda", true), (0 until a.length()).map { a.optString(it).take(200) }.take(AVISOS), j.optInt("cada", 10).coerceIn(CADA),
            )
        }
        fun leer(t: String?) = leer(t?.let { runCatching { JSONObject(it) }.getOrNull() })
    }
}

data class Sorteo(val palabra: String, val siguen: Boolean, val abierto: Boolean = true, val gente: Map<String, Persona> = emptyMap(), val ganadores: List<String> = emptyList()) {
    val ganador get() = ganadores.lastOrNull()?.let(gente::get)
}

data class Votacion(val pregunta: String, val opciones: List<String>, val abierta: Boolean = true, val votos: Map<String, Int> = emptyMap()) {
    val cuentas: List<Int> get() = IntArray(opciones.size).also { n -> votos.values.forEach { n[it]++ } }.toList()
    fun porciento(i: Int) = if (votos.isEmpty()) 0 else Math.round(cuentas[i] * 100f / votos.size)
}

data class EstadoBot(val sorteo: Sorteo? = null, val voto: Votacion? = null)

/** Contesta solo, recuerda cosas cada cierto rato y lleva el sorteo y la votación. Las mismas reglas que el lector de iPhone. */
class Bot(private val reloj: () -> Long = System::currentTimeMillis, private val azar: (Int) -> Int = SecureRandom()::nextInt) {
    /** [callar]: era un voto o la palabra del sorteo y no hace falta leerlo. [dice]: lo que contesta. */
    data class Oido(val callar: Boolean = false, val dice: String = "")

    private val flujo = MutableStateFlow(EstadoBot())
    val estado = flujo.asStateFlow()
    private val dichas = HashMap<String, Long>()
    private var turno = 0
    private var desde = reloj()

    fun empezar() { desde = reloj() }

    fun oir(e: Evento.Comentario, o: OpcionesBot, quien: String?, filtro: Filtro? = null): Oido {
        if (!e.reciente) return Oido()
        val t = llave(e.texto); val ahora = reloj(); var callar = false
        flujo.value.voto?.takeIf { it.abierta }?.let { v ->
            val k = queVota(t, v.opciones)
            if (k >= 0) { if (e.de.id in v.votos || v.votos.size < TOPE) flujo.value = flujo.value.copy(voto = v.copy(votos = v.votos + (e.de.id to k))); return Oido(true) }
        }
        flujo.value.sorteo?.takeIf { it.abierto && llave(it.palabra) in t }?.let { s ->
            if ((!s.siguen || e.sigue != false) && e.de.id !in s.gente && s.gente.size < TOPE) flujo.value = flujo.value.copy(sorteo = s.copy(gente = s.gente + (e.de.id to e.de)))
            callar = t == llave(s.palabra)
        }
        if (callar || !o.contesta || filtro?.sucia(e.texto) == true) return Oido(callar)
        val r = o.respuestas.find { r -> r.dice.isNotBlank() && dichas[r.dice]?.let { ahora - it < CALMA } != true && r.cuando.split(',').any { c -> llave(c).let { it.isNotBlank() && it in t } } } ?: return Oido()
        dichas[r.dice] = ahora
        return Oido(dice = conNombre(r.dice, quien))
    }

    /** El recordatorio que toca ahora, o null. Se pregunta cada segundo mientras se lee un live. */
    fun recordar(o: OpcionesBot): String? {
        val l = o.avisos.filter { it.isNotBlank() }; val t = reloj()
        if (!o.recuerda || l.isEmpty()) { desde = t; return null }
        if (t - desde < o.cada * 60_000L) return null
        desde = t
        return l[turno++ % l.size].trim()
    }

    fun abrirSorteo(palabra: String, siguen: Boolean): String {
        val p = if (llave(palabra).isBlank()) "yo" else palabra.trim().take(30)
        flujo.value = flujo.value.copy(sorteo = Sorteo(p, siguen))
        return "Empieza el sorteo. Escribe «$p» en el chat para participar${if (siguen) ". Es para quienes me siguen" else ""}."
    }

    /** Alguien al azar que no haya ganado ya. Todos tienen la misma suerte, escriban una vez o cien. */
    fun sacar(): Persona? {
        val s = flujo.value.sorteo ?: return null
        val l = s.gente.keys.filter { it !in s.ganadores }.ifEmpty { return null }
        val id = l[azar(l.size)]
        flujo.value = flujo.value.copy(sorteo = s.copy(abierto = false, ganadores = s.ganadores + id))
        return s.gente[id]
    }
    fun quitarSorteo() { flujo.value = flujo.value.copy(sorteo = null) }

    /** Null si no hay al menos dos opciones escritas. */
    fun abrirVoto(pregunta: String, opciones: List<String>): String? {
        val l = opciones.map { it.trim().take(30) }.filter { it.isNotEmpty() }.take(4); val q = pregunta.trim().take(80)
        if (l.size < 2) return null
        flujo.value = flujo.value.copy(voto = Votacion(q, l))
        val partes = l.mapIndexed { i, x -> "${LETRAS[i]} para $x" }
        return "Votación. ${if (q.isEmpty()) "" else if (q.last() in ".?!") "$q " else "$q. "}Escribe ${partes.dropLast(1).joinToString(", ")} o ${partes.last()}."
    }
    fun cerrarVoto(): String {
        val v = flujo.value.voto ?: return ""
        flujo.value = flujo.value.copy(voto = v.copy(abierta = false))
        val n = v.cuentas; val total = v.votos.size; val mas = n.max()
        if (total == 0) return "Se cerró la votación. Nadie votó."
        val g = v.opciones.filterIndexed { i, _ -> n[i] == mas }
        return if (g.size > 1) "Empate entre ${g.dropLast(1).joinToString(", ")} y ${g.last()}, con $mas ${if (mas == 1) "voto" else "votos"} cada uno."
        else "Ganó ${g[0]}, con $mas de $total ${if (total == 1) "voto" else "votos"}."
    }
    fun quitarVoto() { flujo.value = flujo.value.copy(voto = null) }

    /** Una línea para la ventana flotante: la ve también el público. */
    fun letrero(): String = flujo.value.let { (s, v) ->
        if (v?.abierta == true) v.cuentas.let { n -> v.opciones.mapIndexed { i, x -> "${LETRAS[i]} $x: ${n[i]}" }.joinToString("   ") }
        else if (s?.abierto == true) "Sorteo: escribe «${s.palabra}». Van ${s.gente.size}" else ""
    }

    companion object {
        private const val TOPE = 5_000
        private const val CALMA = 30_000L
        /** Con letras y no números: en los juegos «1» ayuda y «2» estorba. */
        const val LETRAS = "ABCD"
        private val SIGNOS = Regex("[^\\p{L}\\p{N}]+")
        private val DELANTE = Regex("^(?:(?:mi|voto|votos|por|a|opcion|la|el|letra) )+")
        private val HUECO = Regex("[\\s,]*\\{nombre\\}[\\s,]*", RegexOption.IGNORE_CASE)

        /** Para comparar lo que escriben: sin tildes, signos ni mayúsculas, y con un espacio a cada lado. */
        fun llave(s: String) = " ${Texto.sinTildes(Texto.normalizar(s)).lowercase().replace(SIGNOS, " ").trim()} "

        fun queVota(t: String, opciones: List<String>): Int {
            val x = t.trim(); val y = DELANTE.replace(x, "")
            val i = opciones.indexOfFirst { op -> llave(op).trim().let { it.isNotEmpty() && (it == x || it == y) } }
            return if (i >= 0) i else y.singleOrNull()?.let { LETRAS.indexOf(it.uppercaseChar()) }?.takeIf { it < opciones.size } ?: -1
        }

        /** Pone el nombre donde dice {nombre}; si no hay nombre, quita el hueco y su coma. */
        fun conNombre(t: String, quien: String?): String =
            (if (quien.isNullOrEmpty()) HUECO.replace(t, " ").replace(Regex("\\s+([.,;:!?])"), "$1") else t.replace("{nombre}", quien, ignoreCase = true)).trim()
    }
}
