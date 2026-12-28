package app.lectorlive

import android.view.View
import android.view.ViewGroup
import android.widget.Switch
import androidx.test.core.app.ApplicationProvider
import app.lectorlive.nucleo.Evento
import app.lectorlive.nucleo.Filtro
import app.lectorlive.nucleo.Frases
import app.lectorlive.nucleo.OpcionesVoz
import app.lectorlive.nucleo.Persona
import app.lectorlive.red.Cuenta
import app.lectorlive.servicio.VistaPanel
import kotlinx.coroutines.runBlocking
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class IdiomasTest {
    private val app = ApplicationProvider.getApplicationContext<LectorApp>()

    @Test fun `las palabras prohibidas valen en todos los idiomas`() {
        val f = Filtro(listOf("plátano", "liga de quito", "банан", "香蕉", "banana"))
        for (t in listOf("Банан!", "我喜欢香蕉啊", "I love BANANAS", "viva la Liga de Quito", "viva la l1ga de quito", "сука", "du bist ein Arschloch", "你是傻逼吗", "씨발아")) assertTrue(t, f.sucia(t))
        for (t in listOf("me gusta la liga", "quito de la liga", "спасибо", "你好主播", "안녕하세요", "qué buena computadora", "qué bobo", "merhaba")) assertFalse(t, f.sucia(t))
        assertEquals("v••• l• L••• d• Q••••", f.tapar("viva la Liga de Quito"))
        assertEquals("••••• ••••••", f.tapar("hello friend", "hola plátano"))
        assertEquals("hello friend", f.tapar("hello friend", "hola amigo"))
    }

    @Test fun `las variantes cuentan solo si se pide en todos los idiomas`() {
        val c = Evento.Comentario(Persona("1", "a", "Ana"), "I like banana")
        val v = OpcionesVoz(palabras = listOf("plátano", "feo"), variantes = mapOf("plátano" to listOf("banana")))
        assertNull(Frases.de(c, v)); assertNotNull(Frases.de(c, v.copy(enTodos = false)))
        assertEquals(listOf("feo"), v.porBuscar); assertEquals(emptyList<String>(), v.copy(enTodos = false).porBuscar)
    }

    @Test fun `los idiomas y las variantes se guardan y se reparten`() {
        val a = app.ajustes
        a.cambiar { it.copy(traducir = true, idiomas = setOf("pt", "ru"), voz = it.voz.copy(palabras = listOf("feo"), variantes = mapOf("feo" to listOf("ugly", "уродливый"), "ya no está" to listOf("x")))) }
        val otra = Ajustes(app).opciones.value
        assertEquals(setOf("pt", "ru"), otra.idiomas); assertEquals(mapOf("feo" to listOf("ugly", "уродливый")), otra.voz.variantes)
        val reparto = JSONObject(a.exportar().toString())
        a.cambiar { it.copy(traducir = false, idiomas = emptySet(), voz = OpcionesVoz()) }
        a.importar(reparto)
        a.opciones.value.let { assertTrue(it.traducir); assertEquals(setOf("pt", "ru"), it.idiomas); assertEquals(listOf("ugly", "уродливый"), it.voz.variantes["feo"]) }
    }

    @Test fun `pide las variantes con la sesion de la cuenta`() = MockWebServer().use { web ->
        val u = web.url("").toString().trimEnd('/'); val c = Cuenta(app, OkHttpClient(), u, "clave")
        web.enqueue(MockResponse().setBody("""{"access_token":"t1","refresh_token":"r1","user":{"id":"u1","email":"a@b.c"}}"""))
        web.enqueue(MockResponse().setBody("""{"palabras":{"feo":["ugly","laid"]}}""")); web.enqueue(MockResponse().setResponseCode(503).setBody("{}"))
        runBlocking {
            c.entrar("a@b.c", "x"); web.takeRequest()
            assertEquals(mapOf("feo" to listOf("ugly", "laid")), c.variantes(listOf("feo"), u))
            web.takeRequest().let { assertEquals("/variantes", it.path); assertEquals("Bearer t1", it.getHeader("authorization")); assertEquals("""{"palabras":["feo"]}""", it.body.readUtf8()) }
            assertNull(c.variantes(listOf("feo"), u))
        }
    }

    @Test fun `el traductor se enciende desde la hoja de la burbuja`() {
        val p = VistaPanel(app) { _, _ -> }; val pedidos = mutableListOf<Boolean>(); p.alTraducir = { pedidos += it }
        fun hojas(v: View): List<View> = if (v is ViewGroup) (0 until v.childCount).flatMap { hojas(v.getChildAt(it)) } else listOf(v)
        val s = hojas(p).filterIsInstance<Switch>().single { it.text.startsWith("Traducir") }
        p.traduciendo(false); assertEquals(View.VISIBLE, s.visibility); assertFalse(s.isChecked)
        s.performClick(); assertEquals(listOf(true), pedidos)
        p.traduciendo(true); assertTrue(s.isChecked); p.traduciendo(null); assertEquals(View.GONE, s.visibility)
    }
}
