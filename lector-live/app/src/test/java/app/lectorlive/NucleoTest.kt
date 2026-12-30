package app.lectorlive

import app.lectorlive.nucleo.*
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class NucleoTest {
    private var ahora = 1_800_000_000_000L
    private var serie = 0
    private val ana = Persona("1", "ana_1", "Ana")

    private fun trama(tipo: String, id: String = "m${serie++}", creado: Long = ahora, sala: String = "r1", cuerpo: JSONObject.() -> Unit = {}) =
        JSONObject().put("timestamp", ahora).put("messages", JSONArray().put(JSONObject().put("type", tipo).put("data",
            JSONObject().put("common", JSONObject().put("msgId", id).put("roomId", sala).put("createTime", "$creado"))
                .put("user", JSONObject().put("userId", "1").put("uniqueId", "ana_1").put("nickname", "Ana")).apply(cuerpo)))).toString()

    private fun regalo(n: Int, fin: Int, tipo: Int = 1, grupo: String = "g1") = trama("WebcastGiftMessage") {
        put("giftId", 5655); put("groupId", grupo); put("repeatCount", n); put("repeatEnd", fin)
        put("giftDetails", JSONObject().put("giftName", "Rose").put("diamondCount", 1).put("giftType", tipo)
            .put("giftImage", JSONObject().put("url", JSONArray().put("https://x/rosa.webp"))))
    }

    private fun List<Evento>.regalos() = filterIsInstance<Evento.Regalo>()
    private fun List<Evento>.monedas() = filterIsInstance<Evento.Monedas>().sumOf { it.monedas }

    @Test fun `el corazon real llega en dos avisos y cuenta una vez`() {
        val l = LectorEuler { ahora }
        val todo = l.leer(regalo(1, 0)) + l.leer(regalo(1, 1)) + l.cerrarCombos()
        assertEquals(1, todo.regalos().size)
        assertEquals(1L, todo.monedas())
        assertEquals("https://x/rosa.webp", todo.regalos()[0].imagen)
    }

    @Test fun `un combo de veinte se anuncia una vez con el total`() {
        val l = LectorEuler { ahora }
        val todo = (1..20).flatMap { l.leer(regalo(it, 0)) } + l.leer(regalo(20, 1))
        assertEquals(listOf(20), todo.regalos().map { it.cantidad })
        assertEquals(20L, todo.monedas())
    }

    @Test fun `un combo sin aviso final se cierra solo y no se repite`() {
        val l = LectorEuler { ahora }
        assertTrue(l.leer(regalo(3, 0)).regalos().isEmpty())
        assertTrue(l.cerrarCombos().isEmpty())
        ahora += 7_000
        assertEquals(3, l.cerrarCombos().regalos().single().cantidad)
        assertTrue(l.leer(regalo(3, 1)).regalos().isEmpty())
        assertEquals(2, l.leer(regalo(5, 1)).regalos().single().cantidad)
    }

    @Test fun `al volver a conectar no se repite lo que ya se dijo`() {
        val viejo = JSONObject(regalo(1, 1, tipo = 2)).apply { getJSONArray("messages").getJSONObject(0).getJSONObject("data").getJSONObject("common").put("createTime", "${ahora - 15_000}") }.toString()
        val l = LectorEuler { ahora }
        val e = l.leer(viejo)
        assertTrue(e.regalos().isEmpty()); assertEquals(1L, e.monedas()) // cuenta, pero no se dice
        assertFalse(l.leer(trama("WebcastChatMessage", creado = ahora - 15_000) { put("comment", "hola") }).filterIsInstance<Evento.Comentario>().single().reciente)
        // Lo que pasó durante un corte de red, con el mismo lector, sí se dice.
        ahora += 60_000
        val corte = JSONObject(regalo(1, 1, tipo = 2, grupo = "g2")).apply { getJSONArray("messages").getJSONObject(0).getJSONObject("data").getJSONObject("common").put("createTime", "${ahora - 30_000}") }.toString()
        assertEquals(1, l.leer(corte).regalos().size)
    }

    @Test fun `regalo sin combo se anuncia al momento`() {
        val e = LectorEuler { ahora }.leer(regalo(1, 0, tipo = 2))
        assertEquals(1, e.regalos().size)
    }

    @Test fun `mensajes repetidos al reconectar se ignoran`() {
        val l = LectorEuler { ahora }
        val t = trama("WebcastChatMessage", id = "x") { put("comment", "hola") }
        assertEquals(1, l.leer(t).filterIsInstance<Evento.Comentario>().size)
        assertTrue(l.leer(t).isEmpty())
    }

    @Test fun `el historial se muestra pero no se lee`() {
        val c = LectorEuler { ahora }.leer(trama("WebcastChatMessage", creado = ahora - 60_000) { put("comment", "viejo") })
            .filterIsInstance<Evento.Comentario>().single()
        assertFalse(c.reciente)
        assertNull(Frases.de(c, OpcionesVoz()))
    }

    @Test fun `tramas rotas o desconocidas no rompen nada`() {
        val l = LectorEuler { ahora }
        for (t in listOf("", "hola", "{}", "[]", """{"messages":[null,1,{"type":"X"},{"type":"WebcastGiftMessage","data":{}}]}"""))
            assertTrue(l.leer(t).isEmpty())
    }

    @Test fun `likes seguidores y espectadores`() {
        val l = LectorEuler { ahora }
        assertEquals(15L, l.leer(trama("WebcastLikeMessage") { put("likeCount", 15) }).filterIsInstance<Evento.Likes>().single().cantidad)
        assertTrue(l.leer(trama("WebcastSocialMessage") { put("action", "1") }).single() is Evento.Seguidor)
        assertEquals(31, (l.leer(trama("WebcastRoomUserSeqMessage") { put("viewerCount", 31) }).single() as Evento.Espectadores).cantidad)
    }

    @Test fun `nombres con letras raras`() {
        val casos = mapOf(
            "𝓐𝓷𝓪✨" to "Ana", "ʟᴜɴᴀ" to "luna", "🅺🅰🆃🅴" to "KATE", "Ⓜⓐⓡⓘⓐ" to "Maria", "ＳＯＬ" to "SOL",
            "Z̷̢̛a̸l̵g̶o̷" to "Zalgo", "꧁༺ José ༻꧂" to "José", "ana_99281" to "ana", "L u n a" to "Luna",
            "Лена" to "Лена", "محمد" to "محمد", "हिन्दी" to "हिन्दी", "桜" to "桜", "★彡[ᴘᴇᴅʀᴏ]彡★" to "彡 pedro 彡",
            "Peñáñoó" to "Peñáñoó",
            // Emojis: se quitan enteros, también los que esconden letras o números.
            "👑Sofi👑" to "Sofi", "Caro🇵🇪" to "Caro", "Leo1️⃣" to "Leo", "Ana™" to "Ana", "👨‍👩‍👧‍👦 Los Pérez ❤️‍🔥" to "Los Pérez",
            "👍🏽Luis🫶🏿" to "Luis", "ℹ️nfo Paz" to "nfo Paz", "🆗 Mia" to "Mia", "(◕‿◕) Eva" to "Eva",
        )
        for ((raro, bien) in casos) assertEquals(raro, bien, Texto.nombreLimpio(raro))
        assertEquals("pepe", Texto.nombreLimpio("🔥🔥🔥", "pepe_2024"))
        assertEquals("alguien", Texto.nombreLimpio("🔥", ""))
        assertEquals("Mapia", Texto.nombreLimpio("Mаріa")) // cirílico mezclado: р se ve como p
    }

    @Test fun `modos de nombre`() {
        val p = Persona("1", "u", "𝓕𝓮𝓻𝓷𝓪𝓷𝓭𝓪")
        assertEquals("Fernanda", Texto.nombreHablado(p, ModoNombre.COMPLETO, 4))
        assertEquals("Fern", Texto.nombreHablado(p, ModoNombre.PRIMERAS_LETRAS, 4))
        assertNull(Texto.nombreHablado(p, ModoNombre.SIN_NOMBRE, 4))
    }

    @Test fun `mensajes para la voz`() {
        assertEquals("hola", Texto.mensajeHablado("hola 😂😂😂"))
        assertEquals("", Texto.mensajeHablado("😂🔥"))
        assertEquals("mira enlace", Texto.mensajeHablado("mira https://malo.com/x?y=1"))
        assertEquals("holaa", Texto.mensajeHablado("holaaaaaaaa"))
        assertEquals("jajaja", Texto.mensajeHablado("jajajajajajajajaja"))
        assertTrue(Texto.mensajeHablado("palabra ".repeat(100)).length <= 160)
    }

    @Test fun `la voz lee solo a quien se elige`() {
        val l = LectorEuler { 1_000_000_000_000 }
        fun manda(tipo: String, datos: String) = l.leer("""{"messages":[{"type":"$tipo","data":$datos}]}""")
        fun chat(id: String, q: String?) = manda("WebcastChatMessage", """{"user":{"userId":"$id","uniqueId":"$id"},"comment":"hola"${q?.let { ",\"userIdentity\":$it" }.orEmpty()}}""").filterIsInstance<Evento.Comentario>().single()
        val nadie = chat("1", "{}"); val sigue = chat("2", """{"isFollowerOfAnchor":true}"""); val mod = chat("4", """{"isModeratorOfAnchor":true}"""); val sinDato = chat("5", null)
        manda("WebcastGiftMessage", """{"user":{"userId":"6","uniqueId":"6"},"giftId":"1","repeatCount":3,"repeatEnd":1,"giftDetails":{"giftType":1,"diamondCount":10,"giftName":"Rose"}}""")
        val dono = chat("6", "{}"); assertEquals(30L, dono.donado)
        fun lee(q: AQuien, desde: Int = 1) = listOf(nadie, sigue, mod, sinDato, dono).map { Frases.de(it, OpcionesVoz(aQuien = q, donaDesde = desde)) != null }
        assertEquals(listOf(true, true, true, true, true), lee(AQuien.TODOS))
        assertEquals(listOf(false, true, true, true, false), lee(AQuien.SEGUIDORES))
        assertEquals(listOf(false, false, true, false, true), lee(AQuien.DONARON, 30))
        assertEquals(listOf(false, false, true, false, false), lee(AQuien.DONARON, 31))
        assertEquals(listOf(false, true, true, true, true), lee(AQuien.AMBOS))
    }

    @Test fun `frases de regalo`() {
        val r = Evento.Regalo(ana, "Rose", 20, 20, null)
        assertEquals("Ana te regaló 20 rosas. ¡Gracias, Ana!", Frases.de(r, OpcionesVoz())!!.texto)
        assertEquals("Alguien te regaló 20 rosas. ¡Muchas gracias!",
            Frases.de(r, OpcionesVoz(modoNombre = ModoNombre.SIN_NOMBRE))!!.texto)
        assertNull(Frases.de(r, OpcionesVoz(leerRegalos = false, agradecer = false)))
        assertNull(Frases.de(r, OpcionesVoz(regaloDesde = 21))); assertNotNull(Frases.de(r, OpcionesVoz(regaloDesde = 20)))
    }

    @Test fun `los regalos pasan delante y los comentarios viejos se descartan`() {
        val c = ColaVoz(2)
        for (t in listOf("a", "b", "c")) c.poner(Frase(t, false))
        c.poner(Frase("regalo", true))
        assertEquals(listOf("regalo", "b", "c", null), List(4) { c.siguiente()?.texto })
        for (t in listOf("a", "b", "c")) c.poner(Frase(t, false), 1)
        assertNull("en la pausa el chat espera", c.siguiente(soloUrgentes = true)); c.poner(Frase("regalo", true))
        assertEquals("regalo", c.siguiente(soloUrgentes = true)?.texto); assertEquals(listOf("c", null), List(2) { c.siguiente()?.texto })
    }

    @Test fun `ranking ordena y se vacia en otra sala`() {
        val r = Ranking { ahora }
        val leo = Persona("2", "leo", "Leo")
        r.anotar(Evento.Monedas(ana, 5)); r.anotar(Evento.Monedas(leo, 30)); r.anotar(Evento.Likes(ana, 40))
        ahora += 60_000
        r.anotar(Evento.Comentario(ana, "x"))
        assertEquals(listOf("Leo", "Ana"), r.top(Orden.MONEDAS, 3).map { it.persona.visible })
        assertEquals(listOf("Ana"), r.top(Orden.TAPS, 3).map { it.persona.visible })
        assertEquals(60_000L, r.top(Orden.TIEMPO, 3).single().milis)
        assertEquals(35L, r.totalMonedas)
        r.anotar(Evento.Sala("otra"))
        assertTrue(r.top(Orden.MONEDAS, 3).isEmpty())
    }

    @Test fun `lo repetido se dice una vez y lo de quien esta en silencio no llega`() {
        var t = 0L
        val r = Repetidos { t }
        fun c(id: String, x: String) = r.toca(Evento.Comentario(Persona(id, id, id), x))
        assertEquals(listOf(false, true, false, false, true), listOf(c("1", "Hola"), c("1", "  holaaa "), c("1", "otra"), c("2", "hola"), c("3", "hola")))
        t = 50_000; assertTrue(c("1", "hola")); t = 100_000; assertTrue("insistir no lo libra", c("1", "hola")); t = 161_000; assertFalse(c("1", "hola"))
        val malo = Persona("9", "Malo_1", "Pesado"); val l = Silencio.con(emptyList(), " @MALO_1 ")
        assertEquals(listOf("malo_1"), l); assertEquals(l, Silencio.con(l, "no vale!")); assertEquals(l, Silencio.con(l, "malo_1"))
        assertTrue(Silencio.toca(l, Evento.Comentario(malo, "x"))); assertFalse(Silencio.toca(l, Evento.Regalo(malo, "Rose", 1, 1, null))); assertFalse(Silencio.toca(l, Evento.Comentario(ana, "x")))
    }

    @Test fun `la libreta sigue el mismo live no cuenta dos veces y celebra una vez`() {
        var t = 1_000_000L; var guardados = emptyList<Resumen>()
        var l = Libreta({ guardados }) { t }
        l.empezar("ana"); l.anotar(Evento.Sala("7"))
        assertFalse(l.ahora.vale)
        l.anotar(Evento.Monedas(ana, 5, viejo = true)); l.anotar(Evento.Monedas(ana, 40)); repeat(2) { l.anotar(Evento.Seguidor(ana)) }; l.anotar(Evento.Likes(ana, 12)); l.anotar(Evento.Espectadores(9)); l.anotar(Evento.Espectadores(3))
        val meta = Meta(QueMeta.MONEDAS, 50)
        assertEquals("45 de 50 monedas", meta.texto(l.ahora)); assertFalse(l.celebrar(meta))
        l.anotar(Evento.Monedas(ana, 5)); assertTrue(l.celebrar(meta)); assertFalse(l.celebrar(meta))
        t += 65 * 60_000; l.anotar(Evento.Comentario(ana, "x")); assertEquals("1 h 5 min", l.ahora.dura)
        guardados = Libreta.leer(Libreta.escribir(Libreta.juntar(guardados, l.ahora.con(listOf("Ana" to 50L)))))
        assertEquals(listOf(50L, 1L, 12L, 1L), guardados.single().let { listOf(it.monedas, it.seguidores, it.likes, it.comentarios) }); assertEquals(9, guardados.single().pico)
        // El teléfono mató la app: al volver al mismo live sigue; lo viejo ya estaba contado.
        l = Libreta({ guardados }) { t }; l.empezar("ana"); l.anotar(Evento.Sala("7")); l.anotar(Evento.Monedas(ana, 5, viejo = true)); l.anotar(Evento.Monedas(ana, 1)); assertEquals(51L, l.ahora.monedas); assertFalse(l.celebrar(meta))
        l.anotar(Evento.Sala("7")); l.anotar(Evento.Monedas(ana, 5, viejo = true)); assertEquals(51L, l.ahora.monedas)
        assertEquals("un live por renglón", 1, Libreta.juntar(guardados, l.ahora).size)
        l.anotar(Evento.Sala("8")); assertEquals(0L, l.ahora.monedas); assertEquals("ana", l.ahora.usuario)
        assertTrue("Ana, 50" in guardados.single().escrito()); assertEquals(emptyList<Resumen>(), Libreta.leer("roto"))
        val r = Ranking { t }; r.anotar(Evento.Sala("7")); r.anotar(Evento.Monedas(ana, 5, viejo = true)); r.anotar(Evento.Sala("7")); r.anotar(Evento.Monedas(ana, 5, viejo = true)); assertEquals(5L, r.totalMonedas)
    }

    @Test fun `el timbre sube y baja el tono sin cambiar lo que dura`() {
        val hz = 22_050
        fun onda(f: Double, n: Int = hz) = FloatArray(n) { (.5 * kotlin.math.sin(2 * Math.PI * f * it / hz)).toFloat() }
        fun cruces(a: FloatArray) = (1 until a.size).count { a[it - 1] < 0 && a[it] >= 0 } * hz.toDouble() / a.size
        fun fuerza(a: FloatArray) = kotlin.math.sqrt(a.drop(500).sumOf { (it * it).toDouble() } / (a.size - 500))
        val igual = onda(200.0); assertSame(igual, Timbre().moldear(igual, hz))
        for (t in listOf(.6f, .8f, 1.25f, 1.7f)) { val s = Timbre(t).moldear(onda(200.0), hz); assertEquals(200.0 * t, cruces(s), 3.0); assertEquals(hz / t, s.size.toFloat(), 2f); assertEquals("ni más fuerte ni más bajo", fuerza(igual), fuerza(s), .03)
            assertEquals("dura lo mismo", 1.1f, Timbre(t).velocidad(1.1f) * t, .001f) }
        val suave = Timbre(1f, 1f); assertTrue(fuerza(suave.moldear(onda(200.0), hz)) > .33); assertTrue("quita el filo", fuerza(suave.moldear(onda(7_000.0), hz)) < .05)
        assertTrue("no silba", fuerza(Timbre(1.7f).moldear(onda(10_000.0), hz)) < .15); assertEquals(0, Timbre(1.5f).moldear(FloatArray(0), hz).size)
        // Con algo parecido a una voz: cada efecto se nota y ninguno revienta ni enmudece.
        val voz = FloatArray(hz) { i -> (1..12).sumOf { k -> kotlin.math.sin(2 * Math.PI * 180 * k * i / hz) / k }.toFloat() * .2f }
        val todos = Efecto.entries.map { Timbre(efecto = it).moldear(voz, hz) }
        for ((i, s) in todos.withIndex()) { assertTrue("${Efecto.entries[i]} ${fuerza(s) / fuerza(voz)}", fuerza(s) / fuerza(voz) in .45..2.2); assertTrue(s.all { it in -1f..1f }); for (o in todos.take(i)) assertTrue("${Efecto.entries[i]} casi no cambia", voz.indices.sumOf { kotlin.math.abs(s[it] - o[it]).toDouble() } / voz.size > .02) }
        assertEquals(.7375f, Timbre(.65f).para(.75f).tono, .001f); assertEquals(Timbre.ESTILOS.size, Timbre.ESTILOS.map { it.second }.toSet().size)
    }

    @Test fun `la lista de musica da la vuelta y aguanta que se quiten canciones`() {
        val l = ListaMusica().mas(listOf(Pista("a", "A"), Pista("b", "B"), Pista("c", "C"), Pista("a", "A")))
        assertEquals(3, l.pistas.size)
        assertEquals("a", l.mover(3).pista?.uri); assertEquals("c", l.mover(-1).pista?.uri)
        assertEquals("sigue la misma", "c", l.mover(2).sin("a").pista?.uri)
        assertEquals("quitar la que suena pasa a la siguiente", "c", l.mover(1).sin("b").pista?.uri)
        assertEquals("a", l.mover(2).sin("c").pista?.uri)
        val vacia = l.copy(sonando = true).sin("a").sin("b").sin("c")
        assertNull(vacia.pista); assertFalse(vacia.sonando); assertEquals(vacia, vacia.mover(1))
        assertEquals(ListaMusica.MAXIMO, ListaMusica().mas(List(200) { Pista("$it", "") }).pistas.size)
    }

    @Test fun `la cortina cae al salir del juego y respeta lo que toque la persona`() {
        val v = Vigia("yo")
        v.cambio("whatsapp"); assertFalse("sin automática no cae", v.puesta)
        v.alternar(); assertTrue(v.puesta); v.cambio("juego"); assertTrue("la manual sigue", v.puesta); v.alternar(); assertFalse(v.puesta)
        v.visibles = setOf("juego")
        assertFalse(v.puesta)
        v.cambio("inicio"); assertTrue(v.puesta); v.cambio("whatsapp"); assertTrue(v.puesta)
        v.alternar(); assertFalse("se puede quitar", v.puesta); v.cambio("whatsapp"); assertFalse(v.puesta)
        v.cambio("banco"); assertTrue("en otra vuelve a caer", v.puesta)
        v.cambio("juego"); assertFalse(v.puesta); v.cambio("yo"); assertFalse(v.puesta)
        v.cambio("banco"); v.visibles = null; assertFalse(v.puesta)
    }

    @Test fun sitiosDeLosBloques() {
        val m = mapOf(Sitios.clave(Bloque.MARCADOR, true) to Sitio(.2f, .5f, 1.4f, 1.2f), Sitios.clave(Bloque.BOTONES, false) to Sitio(tamano = .8f))
        assertEquals(m, Sitios.leer(Sitios.escribir(m)))
        assertEquals(emptyMap<String, Sitio>(), Sitios.leer(""))
        assertEquals("lo roto se ignora y lo exagerado se recorta", mapOf("A" to Sitio(1f, 0f, 1.6f, .8f)), Sitios.leer("basura;B=1,2;A=9,-3,50,0"))
        for (centro in listOf(0f, .5f, 1f)) for (largo in listOf(10, 500, 1000)) {
            val b = Sitios.borde(centro, largo, 1000)
            assertTrue("$centro $largo", b >= 0 && b + largo <= 1000)
        }
        assertEquals(1f, Sitios.encoger(100, 100, 300, 200))
        assertEquals(.5f, Sitios.encoger(400, 400, 300, 200))
    }
}
