package app.lectorlive.nucleo

import org.json.JSONException
import org.json.JSONObject

/** Convierte los mensajes JSON (esquema v2) de Euler Stream en [Evento]s. No es seguro entre hilos. */
class LectorEuler(private val reloj: () -> Long = System::currentTimeMillis) {
    private val combos = Combos(reloj)
    private val vistos = object : LinkedHashMap<String, Unit>() {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Unit>) = size > 3000
    }
    private var sala = ""
    private val donado = HashMap<String, Long>()
    /** Hora del live al conectar por primera vez: lo de antes ya se dijo o llegó tarde. */
    private var desde = 0L

    fun leer(trama: String): List<Evento> {
        val raiz = try { JSONObject(trama) } catch (_: JSONException) { return emptyList() }
        val mensajes = raiz.optJSONArray("messages") ?: return emptyList()
        val ahora = milis(raiz.optLong("timestamp")).takeIf { it > 0 } ?: reloj()
        if (desde == 0L) desde = ahora - MARGEN
        return buildList {
            for (i in 0 until mensajes.length()) {
                val m = mensajes.optJSONObject(i) ?: continue
                val datos = m.optJSONObject("data") ?: continue
                addAll(interpretar(m.optString("type"), datos, ahora))
            }
        }
    }

    /** Cierra combos sin noticias; hay que llamarlo cada segundo, más o menos. */
    fun cerrarCombos(): List<Evento> = combos.vencidos()

    private fun interpretar(tipo: String, d: JSONObject, ahora: Long): List<Evento> {
        val comun = d.optJSONObject("common")
        val id = comun?.optString("msgId").orEmpty()
        // Al reconectar TikTok repite mensajes recientes.
        if (id.isNotEmpty() && id != "0" && vistos.put(id, Unit) != null) return emptyList()

        val salida = mutableListOf<Evento>()
        val idSala = comun?.optString("roomId").orEmpty()
        if (idSala.isNotEmpty() && idSala != "0" && idSala != sala) {
            sala = idSala; donado.clear()
            salida += Evento.Sala(idSala)
        }
        if (tipo == "WebcastRoomUserSeqMessage") {
            return salida + Evento.Espectadores(d.optInt("viewerCount"))
        }
        val de = persona(d.optJSONObject("user")) ?: return salida
        val creado = milis(comun?.optLong("createTime") ?: 0)
        when (tipo) {
            "WebcastChatMessage" -> {
                val texto = d.optString("comment").trim()
                val reciente = creado == 0L || (ahora - creado < 20_000 && creado >= desde)
                if (texto.isNotEmpty()) {
                    val q = d.optJSONObject("userIdentity")
                    salida += Evento.Comentario(
                        de, texto, reciente, sigue = q?.run { optBoolean("isFollowerOfAnchor") || optBoolean("isMutualFollowingWithAnchor") },
                        casa = q?.run { optBoolean("isAnchor") || optBoolean("isModeratorOfAnchor") } == true, donado = donado[de.id] ?: 0,
                    )
                }
            }
            // Al conectar llegan otra vez los últimos regalos: suman sus monedas, pero la voz no los repite.
            "WebcastGiftMessage" -> {
                val l = combos.recibir(de, d, creado in 1 until desde); salida += l
                for (m in l) if (m is Evento.Monedas) donado.merge(de.id, m.monedas, Long::plus)
            }
            "WebcastLikeMessage" -> d.optLong("likeCount").takeIf { it > 0 }?.let { salida += Evento.Likes(de, it) }
            "WebcastMemberMessage" -> salida += Evento.Entrada(de)
            "WebcastSocialMessage" -> when (d.optString("action")) {
                "1" -> salida += Evento.Seguidor(de)
                "3" -> salida += Evento.Compartido(de)
            }
        }
        return salida
    }

    private fun persona(u: JSONObject?): Persona? {
        u ?: return null
        val usuario = u.optString("uniqueId")
        val id = u.optString("userId").takeIf { it.isNotEmpty() && it != "0" } ?: usuario
        if (id.isEmpty()) return null
        val foto = u.optJSONObject("profilePicture")?.optJSONArray("url")?.optString(0)?.ifBlank { null }
        return Persona(id, usuario, u.optString("nickname"), foto)
    }

    private fun milis(t: Long) = if (t in 1 until 100_000_000_000) t * 1000 else t

    private companion object { const val MARGEN = 5_000L }
}

/**
 * Un regalo con combo llega varias veces con la cantidad acumulada. Aquí se suman solo las
 * monedas nuevas y se anuncia el total una vez: al cerrar el combo o tras [ESPERA] sin noticias.
 */
private class Combos(private val reloj: () -> Long) {
    private class Combo(val de: Persona, val nombre: String, val valor: Long, val imagen: String?) {
        var cantidad = 0
        var anunciado = 0
        var ultimo = 0L
    }

    private val abiertos = LinkedHashMap<String, Combo>()

    fun recibir(de: Persona, d: JSONObject, viejo: Boolean): List<Evento> {
        val g = d.optJSONObject("giftDetails") ?: JSONObject()
        val idRegalo = d.optString("giftId")
        val valor = g.optLong("diamondCount")
        val nombre = g.optString("giftName").ifBlank { "regalo" }
        val imagen = g.optJSONObject("giftImage")?.optJSONArray("url")?.optString(0)?.ifBlank { null }
        val cantidad = d.optInt("repeatCount").coerceAtLeast(1)

        if (g.optInt("giftType") != 1) {
            val total = valor * cantidad
            return listOfNotNull(Evento.Monedas(de, total, cantidad, nombre, viejo), if (viejo) null else Evento.Regalo(de, nombre, cantidad, total, imagen))
        }
        val c = abiertos.getOrPut("${de.id}/$idRegalo/${d.optString("groupId")}") { Combo(de, nombre, valor, imagen) }
        c.ultimo = reloj()
        val nuevas = cantidad - c.cantidad
        return buildList {
            if (nuevas > 0) {
                c.cantidad = cantidad
                add(Evento.Monedas(de, valor * nuevas, nuevas, nombre, viejo))
            }
            if (viejo) c.anunciado = c.cantidad
            if (d.optInt("repeatEnd") == 1) anunciar(c)?.let(::add)
        }
    }

    fun vencidos(): List<Evento> {
        val ahora = reloj()
        val salida = abiertos.values.filter { ahora - it.ultimo >= ESPERA }.mapNotNull(::anunciar)
        // Se recuerdan un rato para no repetir avisos tardíos.
        abiertos.values.removeAll { ahora - it.ultimo >= OLVIDO }
        return salida
    }

    private fun anunciar(c: Combo): Evento? {
        val n = c.cantidad - c.anunciado
        if (n <= 0) return null
        c.anunciado = c.cantidad
        return Evento.Regalo(c.de, c.nombre, n, c.valor * n, c.imagen)
    }

    private companion object {
        const val ESPERA = 6_000L
        const val OLVIDO = 120_000L
    }
}
