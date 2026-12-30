package app.lectorlive

import androidx.test.core.app.ApplicationProvider
import app.lectorlive.nucleo.Evento
import app.lectorlive.red.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import okhttp3.OkHttpClient
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class RedTest {
    private val web = MockWebServer()
    private val http = OkHttpClient()
    @After fun cerrar() = web.shutdown()

    private fun json(codigo: Int, cuerpo: String) = MockResponse().setResponseCode(codigo).setBody(cuerpo)
    private fun cuenta() = Cuenta(ApplicationProvider.getApplicationContext(), http, web.url("").toString().trimEnd('/'), "clave")
    private val sesion = """{"access_token":"t1","refresh_token":"r1","user":{"id":"u1","email":"a@b.c"}}"""

    private fun cierra(codigo: Int, vararg tramas: String) = MockResponse().withWebSocketUpgrade(object : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) {
            tramas.forEach(webSocket::send); webSocket.close(codigo, "x")
        }
    })
    private val chat = """{"messages":[{"type":"WebcastChatMessage","data":{"common":{"msgId":"1"},"user":{"userId":"1","uniqueId":"a","nickname":"A"},"comment":"hola"}}]}"""

    private fun conectar(pases: MutableList<String> = mutableListOf(), pase: suspend (String) -> String = { "p" }): Pair<List<EstadoLive>, List<Evento>> {
        val estados = mutableListOf<EstadoLive>(); val eventos = mutableListOf<Evento>()
        runBlocking { withTimeout(20_000) {
            ConexionLive(http, { pases += it; pase(it) }, web.url("/").toString(), espera = {}).mantener("ana", estados::add, eventos::add)
        } }
        return estados to eventos
    }

    @Test fun `reconecta sola, no repite mensajes y reutiliza el pase`() {
        web.enqueue(cierra(1011, chat)); web.enqueue(MockResponse().setResponseCode(500)); web.enqueue(cierra(1011, chat))
        repeat(5) { web.enqueue(cierra(4005)) }
        val pases = mutableListOf<String>()
        val (estados, eventos) = conectar(pases)
        assertEquals(2, estados.count { it is EstadoLive.Conectado })
        assertEquals(1, eventos.filterIsInstance<Evento.Comentario>().size)
        assertEquals(1, pases.size)
        assertTrue((estados.last() as EstadoLive.Error).mensaje.startsWith("El live terminó"))
        assertEquals("/?uniqueId=ana&jwtKey=p", web.takeRequest().path)
    }

    @Test fun `si no esta en vivo deja de insistir`() {
        repeat(25) { web.enqueue(cierra(4404)) }
        val (estados, _) = conectar()
        assertTrue((estados.last() as EstadoLive.Error).mensaje.contains("no está en vivo"))
        assertEquals(20, web.requestCount)
    }

    @Test fun `sin internet espera sin gastar intentos y vuelve sola`() {
        repeat(5) { web.enqueue(cierra(4005)) }
        val red = MutableStateFlow(0L); val estados = mutableListOf<EstadoLive>()
        runBlocking { withTimeout(20_000) {
            val t = launch { ConexionLive(http, { "p" }, web.url("/").toString(), espera = {}, red = red).mantener("ana", estados::add) {} }
            delay(300); assertEquals(0, web.requestCount); assertEquals(EstadoLive.Conectando("Sin internet"), estados.last())
            red.value = 7; t.join()
        } }
        assertEquals(5, web.requestCount)
    }

    @Test fun `al cambiar de red abre otra conexion enseguida`() {
        val callada = MockResponse().withWebSocketUpgrade(object : WebSocketListener() { override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { webSocket.close(1000, null) } }); web.enqueue(callada); repeat(5) { web.enqueue(cierra(4005)) }
        val red = MutableStateFlow(1L)
        runBlocking { withTimeout(20_000) {
            val t = launch { ConexionLive(http, { "p" }, web.url("/").toString(), espera = {}, red = red).mantener("ana", {}) {} }
            while (web.requestCount == 0) delay(20)
            red.value = 2; t.join()
        } }
        assertEquals(6, web.requestCount)
    }

    @Test fun `cuenta sin aprobar para enseguida`() {
        val (estados, _) = conectar { throw ErrorCuenta("espera", true) }
        assertEquals(EstadoLive.Error("espera"), estados.last())
        assertEquals(0, web.requestCount)
    }

    @Test fun `entrar, renovar la sesion caducada y leer el estado`() = runBlocking {
        val c = cuenta()
        web.enqueue(json(200, sesion))
        c.entrar(" a@b.c ", "12345678")
        assertTrue(c.conSesion); assertEquals("a@b.c", c.correo)
        web.enqueue(json(401, "{}")); web.enqueue(json(200, sesion.replace("t1", "t2"))); web.enqueue(json(200, """[{"estado":"aprobado"}]"""))
        assertEquals(Estado.APROBADO, c.actualizar().estado)
        repeat(3) { web.takeRequest() }
        val pedido = web.takeRequest()
        assertEquals("Bearer t2", pedido.getHeader("authorization"))
        assertTrue("solo su propia fila", pedido.path!!.endsWith("&id=eq.u1"))
    }

    @Test fun `una sesion guardada por la version anterior pide solo su fila`() = runBlocking {
        val sub = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString("""{"sub":"viejo"}""".toByteArray())
        ApplicationProvider.getApplicationContext<android.content.Context>().getSharedPreferences("sesion", 0).edit().clear().putString("token", "x.$sub.y").putString("renovar", "r").commit()
        web.enqueue(json(200, "[]"))
        assertEquals(Estado.PENDIENTE, cuenta().actualizar().estado)
        assertTrue(web.takeRequest().path!!.endsWith("&id=eq.viejo"))
    }

    @Test fun `el perfil trae permisos, fin de acceso y ajustes`() {
        val ahora = 1_800_000_000_000L
        fun leer(s: String) = Perfil.leer(org.json.JSONObject(s), ahora)
        val p = leer("""{"estado":"aprobado","es_admin":false,"nombre":null,"acceso_hasta":"2020-01-01T00:00:00+00:00","puede_juego":false,"config":{"a":1},"config_version":3}""")
        assertEquals(Estado.VENCIDO, p.estado); assertFalse(p.puede(Permiso.JUEGO)); assertTrue(p.puede(Permiso.CHAT)); assertEquals("", p.nombre); assertEquals(3, p.version)
        assertEquals(Estado.APROBADO, leer("""{"estado":"aprobado","acceso_hasta":null}""").estado)
        assertEquals(Estado.BLOQUEADO, leer("""{"estado":"bloqueado"}""").estado)
        assertTrue("el administrador puede todo", leer("""{"estado":"aprobado","es_admin":true,"puede_juego":false}""").puede(Permiso.JUEGO))
    }

    @Test fun `el panel explica cuando la cuenta no manda`() = runBlocking {
        val c = cuenta()
        web.enqueue(json(200, sesion)); c.entrar("a@b.c", "12345678")
        web.enqueue(json(403, """{"error":"no"}"""))
        assertEquals("Esta cuenta no es de administrador.", runCatching { c.admin("ver") }.exceptionOrNull()!!.message)
        web.enqueue(json(400, """{"mensaje":"Falta la clave"}"""))
        assertEquals("Falta la clave", runCatching { c.admin("crear") }.exceptionOrNull()!!.message)
    }

    @Test fun `un cambio del panel corta el live`() {
        val bien = Perfil(Estado.APROBADO, hasta = 2_000)
        assertEquals(null, bien.corte(false, 1_000))
        assertTrue(bien.corte(true, 1_000)!!.contains("mantenimiento"))
        assertTrue(bien.corte(false, 3_000)!!.contains("terminó"))
        assertTrue(bien.copy(estado = Estado.BLOQUEADO).corte(false, 1_000)!!.contains("bloqueada"))
        assertTrue(bien.copy(permisos = setOf(Permiso.JUEGO)).corte(false, 1_000)!!.contains("apagó"))
        assertEquals(null, Perfil(Estado.APROBADO, esAdmin = true, permisos = emptySet()).corte(true, 1_000))
    }

    @Test fun `estado del servicio y version nueva`() = runBlocking {
        val fila = """[{"mantenimiento":true,"mensaje":"Vuelvo a las 5","caido":false,"version":9,"version_minima":2,"version_nombre":"1.0","version_url":"https://x/y","version_sha256":"ab","version_sha256_32":"cd","version_notas":null}]"""
        web.enqueue(json(200, fila))
        val s = cuenta().servicio(de32 = false)
        assertTrue(s.mantenimiento); assertEquals("Vuelvo a las 5", s.mensaje); assertEquals(9, s.version); assertEquals("", s.notas); assertEquals("https://x/y", s.url); assertEquals("ab", s.sha256)
        web.enqueue(json(200, fila))
        val viejo = cuenta().servicio(de32 = true)
        assertEquals("https://x/y-32", viejo.url); assertEquals("cd", viejo.sha256)
    }

    @Test fun `errores de cuenta con mensaje claro`() = runBlocking {
        val c = cuenta()
        web.enqueue(json(400, """{"error_code":"invalid_credentials"}"""))
        assertEquals("El correo o la contraseña no son correctos.", runCatching { c.entrar("a@b.c", "x") }.exceptionOrNull()!!.message)
        web.enqueue(json(200, sesion)); c.entrar("a@b.c", "x")
        web.enqueue(json(403, """{"error":"pendiente"}"""))
        assertTrue((runCatching { c.pase("ana") }.exceptionOrNull() as ErrorCuenta).definitivo)
        web.enqueue(json(401, "{}")); web.enqueue(json(400, "{}"))
        assertTrue((runCatching { c.pase("ana") }.exceptionOrNull() as ErrorCuenta).definitivo)
        assertFalse(c.conSesion)
    }
}
