package app.lectorlive

import androidx.test.core.app.ApplicationProvider
import app.lectorlive.nucleo.Evento
import app.lectorlive.red.*
import kotlinx.coroutines.*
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
    private val sesion = """{"access_token":"t1","refresh_token":"r1","user":{"email":"a@b.c"}}"""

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
        assertEquals(Estado.APROBADO, c.estado())
        repeat(3) { web.takeRequest() }
        assertEquals("Bearer t2", web.takeRequest().getHeader("authorization"))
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
