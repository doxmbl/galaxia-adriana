package app.lectorlive

import android.graphics.Point
import android.view.View
import android.view.WindowManager.LayoutParams
import android.view.inspector.WindowInspector
import app.lectorlive.nucleo.MarcoLive
import app.lectorlive.servicio.Franjas
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

@RunWith(RobolectricTestRunner::class)
class MarcoAcostadoTest {
    private val c = RuntimeEnvironment.getApplication()
    private val vistas: List<View> get() = WindowInspector.getGlobalWindowViews()
    private fun sitio(i: Int) = (vistas[i].layoutParams as LayoutParams).let { listOf(it.x, it.y, it.width, it.height) }
    private fun pasa(i: Int) = (vistas[i].layoutParams as LayoutParams).flags and LayoutParams.FLAG_NOT_TOUCHABLE != 0

    @Test fun `al girar el marco pasa a los lados sin empezar de nuevo`() {
        val f = Franjas(c)
        val m = MarcoLive(activo = true, arriba = .3f, abajo = .3f, acostado = true, lado = .2f)
        assertTrue(f.poner(m, true, Point(1000, 2000)))
        assertEquals(listOf(0, 0, 1000, 600), sitio(0)); assertEquals(listOf(0, 1400, 1000, 600), sitio(1))
        val antes = vistas.toList()
        assertTrue(!pasa(0) && !pasa(1))

        f.poner(m, true, Point(2000, 1000))
        assertEquals(listOf(0, 0, 400, 1000), sitio(0)); assertEquals(listOf(1600, 0, 400, 1000), sitio(1))
        assertTrue("los mandos del juego siguen sirviendo", pasa(0) && pasa(1))
        antes.forEachIndexed { i, v -> assertSame(v, vistas[i]) }

        f.poner(m, true, Point(1000, 2000))
        assertEquals(listOf(0, 1400, 1000, 600), sitio(1)); assertTrue(!pasa(0))

        f.poner(m.copy(acostado = false), true, Point(2000, 1000))
        assertTrue(vistas.isEmpty())
    }

    @Test fun `de fabrica no tapa el juego acostado y vuelve al ponerlo de pie`() {
        val f = Franjas(c)
        val m = MarcoLive(activo = true)
        assertTrue(f.poner(m, true, Point(1000, 2000))); assertEquals(2, vistas.size)
        f.poner(m, true, Point(2000, 1000)); assertTrue(vistas.isEmpty())
        assertTrue(f.poner(m, true, Point(1000, 2000))); assertEquals(2, vistas.size)
        f.cerrar()
    }

    @Test fun `el ancho acostado se guarda y lo guardado antes sigue sirviendo`() {
        val m = MarcoLive(activo = true, acostado = true, lado = .2f)
        assertEquals(m, MarcoLive.leer(m.json().toString()))
        val viejo = m.json().apply { remove("columnas"); remove("lado"); put("acostado", true) }.toString()
        assertTrue("a quien ya lo tenía puesto también se le quita", !MarcoLive.leer(viejo).acostado); assertEquals(.17f, MarcoLive.leer(viejo).lado)
    }
}
