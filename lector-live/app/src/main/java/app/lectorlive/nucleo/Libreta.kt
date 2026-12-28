package app.lectorlive.nucleo

import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Qué cuenta la meta de un live. */
enum class QueMeta(val nombre: String) { MONEDAS("monedas"), SEGUIDORES("seguidores nuevos"), LIKES("likes") }

data class Meta(val que: QueMeta, val cuanto: Long) {
    fun va(r: Resumen) = when (que) { QueMeta.MONEDAS -> r.monedas; QueMeta.SEGUIDORES -> r.seguidores; QueMeta.LIKES -> r.likes }
    fun cumplida(r: Resumen) = va(r) >= cuanto
    fun texto(r: Resumen) = if (cumplida(r)) "¡Meta cumplida! ${miles(va(r))} ${que.nombre}" else "${miles(va(r))} de ${miles(cuanto)} ${que.nombre}"
    val clave get() = "$que$cuanto"
}

/** Lo que pasó en un live: para la meta y para el resumen del final. */
data class Resumen(
    val usuario: String = "", val sala: String = "", val inicio: Long = 0, val fin: Long = 0,
    val monedas: Long = 0, val seguidores: Long = 0, val likes: Long = 0, val comentarios: Long = 0, val pico: Int = 0,
    /** Quién donó más, ya con el nombre limpio. */
    val mejores: List<Pair<String, Long>> = emptyList(),
    /** La última meta que ya se celebró. */
    val celebrada: String = "",
) {
    /** Algo que merezca guardarse. */
    val vale get() = usuario.isNotEmpty() && (monedas + seguidores > 0 || comentarios > 4 || (fin - inicio > 300_000 && comentarios > 0))
    val dura: String get() { val m = maxOf(1L, (fin - inicio + 30_000) / 60_000); return if (m < 60) "$m min" else "${m / 60} h ${m % 60} min" }
    val datos get() = listOf(miles(monedas) to "monedas", miles(seguidores) to "seguidores nuevos", miles(likes) to "likes", miles(comentarios) to "comentarios", miles(pico.toLong()) to "viendo a la vez", dura to "de live")

    fun escrito() = buildString {
        append("Mi live en TikTok, @$usuario")
        for ((n, que) in datos) append("\n$n $que")
        if (mejores.isNotEmpty()) append("\n\nQuién donó más:")
        mejores.forEachIndexed { i, (quien, n) -> append("\n${i + 1}. $quien, ${miles(n)}") }
    }

    /** Los de antes de una pausa y los de ahora: de cada quien, lo más alto. */
    fun con(ahora: List<Pair<String, Long>>) = copy(mejores = (mejores + ahora).groupBy({ it.first }, { it.second }).map { (q, l) -> q to l.max() }.sortedByDescending { it.second }.take(3))
}

fun miles(n: Long): String = String.format(Locale.forLanguageTag("es-MX"), "%,d", n)

/** Lleva la cuenta del live en marcha. Si se corta y se vuelve al mismo, sigue donde iba. */
class Libreta(private val anteriores: () -> List<Resumen>, private val reloj: () -> Long = System::currentTimeMillis) {
    var ahora = Resumen(); private set
    private val quienes = HashSet<String>()
    /** El live ya se venía contando: los regalos viejos que TikTok repite al conectar no se suman otra vez. */
    private var continua = false

    fun empezar(usuario: String) { ahora = Resumen(usuario, inicio = reloj(), fin = reloj()); continua = false; quienes.clear() }

    fun anotar(e: Evento) {
        if (e is Evento.Sala) {
            if (e.id.isEmpty()) return
            if (e.id == ahora.sala) { continua = true; return }
            val antes = anteriores().find { it.sala == e.id && it.usuario == ahora.usuario }
            continua = antes != null
            quienes.clear()
            ahora = antes ?: Resumen(ahora.usuario, e.id, reloj(), reloj())
            return
        }
        if (e is Evento.Monedas && e.viejo && continua) return
        ahora = when (e) {
            is Evento.Monedas -> ahora.copy(monedas = ahora.monedas + e.monedas)
            is Evento.Likes -> ahora.copy(likes = ahora.likes + e.cantidad)
            is Evento.Seguidor -> if (quienes.add(e.de.id)) ahora.copy(seguidores = ahora.seguidores + 1) else ahora
            is Evento.Comentario -> if (e.reciente) ahora.copy(comentarios = ahora.comentarios + 1) else ahora
            is Evento.Espectadores -> ahora.copy(pico = maxOf(ahora.pico, e.cantidad))
            else -> ahora
        }.copy(fin = reloj())
    }

    /** True la primera vez que se llega a esa meta en este live. */
    fun celebrar(m: Meta?): Boolean {
        if (m == null || !m.cumplida(ahora) || ahora.celebrada == m.clave) return false
        ahora = ahora.copy(celebrada = m.clave)
        return true
    }

    companion object {
        const val GUARDADOS = 10

        fun juntar(lista: List<Resumen>, r: Resumen) = (listOf(r) + lista.filter { it.inicio != r.inicio }).take(GUARDADOS)

        fun escribir(l: List<Resumen>) = JSONArray(l.map { r ->
            JSONObject().put("u", r.usuario).put("s", r.sala).put("i", r.inicio).put("f", r.fin).put("m", r.monedas).put("g", r.seguidores).put("l", r.likes).put("c", r.comentarios).put("p", r.pico).put("x", r.celebrada)
                .put("q", JSONArray(r.mejores.map { JSONArray(listOf(it.first, it.second)) }))
        }).toString()

        fun leer(t: String?): List<Resumen> = runCatching {
            val a = JSONArray(t ?: "[]")
            List(a.length()) { a.getJSONObject(it) }.map { j ->
                val q = j.getJSONArray("q")
                Resumen(j.getString("u"), j.getString("s"), j.getLong("i"), j.getLong("f"), j.getLong("m"), j.getLong("g"), j.getLong("l"), j.getLong("c"), j.getInt("p"),
                    List(q.length()) { q.getJSONArray(it).let { p -> p.getString(0) to p.getLong(1) } }, j.optString("x"))
            }
        }.getOrDefault(emptyList())
    }
}

/** La voz no dice otra vez lo mismo de la misma persona en un minuto, ni más de dos veces en veinte segundos lo que repite todo el chat. */
class Repetidos(private val reloj: () -> Long = System::currentTimeMillis) {
    private class Visto(var cuando: Long, val quien: String, val que: String)
    private val vistos = ArrayDeque<Visto>()

    fun toca(e: Evento.Comentario): Boolean {
        val t = reloj()
        val que = Texto.sinTildes(e.texto).lowercase().replace(Regex("\\s+"), " ").replace(Regex("(.)\\1+"), "$1").trim()
        vistos.removeAll { t - it.cuando >= 60_000 }
        while (vistos.size > 200) vistos.removeFirst()
        val otros = vistos.count { it.que == que && t - it.cuando < 20_000 }
        vistos.find { it.quien == e.de.id && it.que == que }?.let { it.cuando = t; return true }
        vistos.addLast(Visto(t, e.de.id, que))
        return otros >= 2
    }
}

/** Personas a las que no se quiere ver ni oír. Sus regalos sí cuentan. */
object Silencio {
    private val valido = Regex("[a-z0-9._]{2,30}")
    fun limpio(u: String) = u.trim().removePrefix("@").lowercase().takeIf(valido::matches)
    fun con(l: List<String>, u: String) = limpio(u)?.let { x -> (listOf(x) + (l - x)).take(200) } ?: l
    fun toca(l: List<String>, e: Evento): Boolean {
        if (l.isEmpty()) return false
        val de = when (e) { is Evento.Comentario -> e.de; is Evento.Entrada -> e.de; is Evento.Seguidor -> e.de; is Evento.Compartido -> e.de; else -> return false }
        return de.usuario.lowercase() in l
    }
}
