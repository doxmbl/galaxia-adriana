package app.lectorlive.ui

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.BitmapFactory
import android.opengl.EGLExt.EGL_OPENGL_ES3_BIT_KHR as EGL_OPENGL_ES3_BIT
import android.opengl.GLES30.*
import android.opengl.GLSurfaceView
import android.opengl.GLUtils
import android.os.SystemClock
import android.provider.Settings
import android.view.Choreographer
import android.view.MotionEvent
import app.lectorlive.R
import app.lectorlive.nucleo.Territorio
import java.nio.ByteBuffer
import java.nio.ByteOrder
import javax.microedition.khronos.egl.EGL10
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.egl.EGLDisplay
import javax.microedition.khronos.opengles.GL10
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

/** Dónde está el planeta en cada pestaña: centro y radio en anchos de pantalla. */
data class Encuadre(val x: Float, val y: Float, val radio: Float)

/** Tierra 3D que gira, se va conquistando a colores y viaja cuando cambia el [Encuadre]. */
@SuppressLint("ViewConstructor")
class VistaPlaneta(c: Context) : GLSurfaceView(c), Choreographer.FrameCallback {
    private val pintor = PintorPlaneta(c)
    private var activa = false
    private var ultimo = 0L
    private var tocandoX = 0f
    private var tocandoY = 0f
    private val quieto = Settings.Global.getFloat(c.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

    init {
        setEGLContextClientVersion(3)
        setEGLConfigChooser(::bordesSuaves)
        setRenderer(pintor)
        renderMode = RENDERMODE_WHEN_DIRTY
        preserveEGLContextOnPause = true
        pintor.quieto = quieto
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }

    /** Cuatro muestras por punto para que las naves no salgan dentadas; si el teléfono no puede, sin ellas. */
    private fun bordesSuaves(egl: EGL10, pantalla: EGLDisplay): EGLConfig {
        for (muestras in intArrayOf(4, 0)) {
            val pide = intArrayOf(
                EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT, EGL10.EGL_RED_SIZE, 8, EGL10.EGL_GREEN_SIZE, 8, EGL10.EGL_BLUE_SIZE, 8,
                EGL10.EGL_DEPTH_SIZE, 16, EGL10.EGL_SAMPLE_BUFFERS, if (muestras > 0) 1 else 0, EGL10.EGL_SAMPLES, muestras, EGL10.EGL_NONE,
            )
            val hay = IntArray(1)
            val elegida = arrayOfNulls<EGLConfig>(1)
            if (egl.eglChooseConfig(pantalla, pide, elegida, 1, hay) && hay[0] > 0) return elegida[0]!!
        }
        error("Este teléfono no tiene OpenGL ES 3")
    }

    fun mirar(e: Encuadre) { pintor.meta = e; requestRender() }

    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) {
        super.onSizeChanged(w, h, ow, oh)
        // Menos píxeles que la pantalla: apenas se nota y calienta mucho menos.
        if (w > 0 && h > 0) minOf(1f, 720f / w).let { holder.setFixedSize((w * it).toInt(), (h * it).toInt()) }
    }

    override fun onAttachedToWindow() { super.onAttachedToWindow(); activar(true) }
    override fun onDetachedFromWindow() { activar(false); super.onDetachedFromWindow() }
    override fun onWindowVisibilityChanged(v: Int) { super.onWindowVisibilityChanged(v); activar(v == VISIBLE) }

    private fun activar(si: Boolean) {
        if (si == activa) return
        activa = si
        if (si) Choreographer.getInstance().postFrameCallback(this) else Choreographer.getInstance().removeFrameCallback(this)
    }

    override fun doFrame(t: Long) {
        if (!activa) return
        if (t - ultimo > if (quieto) 1_000_000_000 else 30_000_000) { ultimo = t; requestRender() } // unas 30 veces por segundo
        Choreographer.getInstance().postFrameCallback(this)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> pintor.tocando = true
            MotionEvent.ACTION_MOVE -> pintor.arrastrar((e.x - tocandoX) / width, (e.y - tocandoY) / width)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> pintor.tocando = false
        }
        tocandoX = e.x; tocandoY = e.y
        return true
    }
}

private class PintorPlaneta(private val c: Context) : GLSurfaceView.Renderer {
    /** Celdas ya ganadas que aún se están extendiendo a la vista. */
    private class Mancha(val celdas: IntArray, var hechas: Int = 0)

    @Volatile var meta = Encuadre(0f, .42f, .40f)
    @Volatile var tocando = false
    var quieto = false
    @Volatile private var giro = 1.9f
    @Volatile private var inclinacion = .28f
    @Volatile private var inercia = 0f

    private var ahora: Encuadre? = null
    private var programa = 0
    private val inicio = SystemClock.elapsedRealtime()
    private var antes = 0f
    private var proxima = .6f
    private var ancho = 1f
    private var alto = 1f
    private val manchas = ArrayDeque<Mancha>()
    private val ataques = Ataques()
    private val territorio = Territorio()
    private val pintura = ByteBuffer.allocateDirect(Territorio.ANCHO * Territorio.ALTO * 4)
    private val triangulo = ByteBuffer.allocateDirect(24).order(ByteOrder.nativeOrder()).asFloatBuffer()
        .put(floatArrayOf(-1f, -1f, 3f, -1f, -1f, 3f)).apply { position(0) }

    fun arrastrar(dx: Float, dy: Float) {
        giro -= dx * 3f
        inclinacion = (inclinacion + dy * 2f).coerceIn(-1.1f, 1.1f)
        inercia = -dx * 60f
    }

    override fun onSurfaceCreated(gl: GL10?, cfg: EGLConfig?) {
        ataques.preparar()
        val vertice = "#version 300 es\nin vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }"
        val fragmento = c.resources.openRawResource(R.raw.planeta).bufferedReader().readText()
        programa = glCreateProgram()
        for ((tipo, codigo) in listOf(GL_VERTEX_SHADER to vertice, GL_FRAGMENT_SHADER to fragmento)) {
            val s = glCreateShader(tipo)
            glShaderSource(s, codigo)
            glCompileShader(s)
            val bien = IntArray(1).also { glGetShaderiv(s, GL_COMPILE_STATUS, it, 0) }
            if (bien[0] == 0) android.util.Log.e("Planeta", glGetShaderInfoLog(s))
            glAttachShader(programa, s)
        }
        glBindAttribLocation(programa, 0, "p")
        glLinkProgram(programa)
        glUseProgram(programa)
        listOf(R.drawable.tierra to "uTierra", R.drawable.relieve to "uRelieve", R.drawable.nubes to "uNubes").forEachIndexed { i, (r, n) ->
            val t = IntArray(1).also { glGenTextures(1, it, 0) }
            glActiveTexture(GL_TEXTURE0 + i)
            glBindTexture(GL_TEXTURE_2D, t[0])
            glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
            glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
            glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT)
            glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
            val b = BitmapFactory.decodeResource(c.resources, r)
            GLUtils.texImage2D(GL_TEXTURE_2D, 0, b, 0)
            b.recycle()
            glUniform1i(glGetUniformLocation(programa, n), i)
        }
        val t = IntArray(1).also { glGenTextures(1, it, 0) }
        glActiveTexture(GL_TEXTURE0 + PINTURA)
        glBindTexture(GL_TEXTURE_2D, t[0])
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, Territorio.ANCHO, Territorio.ALTO, 0, GL_RGBA, GL_UNSIGNED_BYTE, pintura)
        glUniform1i(glGetUniformLocation(programa, "uPintura"), PINTURA)
    }

    override fun onSurfaceChanged(gl: GL10?, w: Int, h: Int) { glViewport(0, 0, w, h); ancho = w.toFloat(); alto = h.toFloat() }

    override fun onDrawFrame(gl: GL10?) {
        val t = (SystemClock.elapsedRealtime() - inicio) / 1000f
        val dt = (t - antes).coerceIn(0f, .1f)
        antes = t
        if (!tocando) {
            inercia *= exp(-2.5f * dt)
            giro += (inercia + if (quieto) 0f else .10f) * dt
        }
        val m = meta
        val a = ahora
        val k = if (quieto) 1f else 1f - exp(-5f * dt)
        val e = if (a == null) m else Encuadre(a.x + (m.x - a.x) * k, a.y + (m.y - a.y) * k, a.radio + (m.radio - a.radio) * k)
        ahora = e

        // Vista → mundo: inclinación y luego giro.
        val cg = cos(giro); val sg = sin(giro); val ci = cos(inclinacion); val si = sin(inclinacion)
        val g = floatArrayOf(cg, 0f, -sg, sg * si, ci, cg * si, sg * ci, -si, cg * ci) // por columnas
        if (t > proxima) { proxima = t + 1.5f + Random.nextFloat(); conquistar(g) }
        if (manchas.isNotEmpty()) {
            for (mancha in manchas) {
                val hasta = if (quieto) mancha.celdas.size else minOf(mancha.celdas.size, mancha.hechas + 1 + (mancha.celdas.size * dt / .9f).toInt())
                for (i in mancha.hechas until hasta) {
                    val celda = mancha.celdas[i]
                    pintura.putInt(celda * 4, PALETA[territorio.dueno[celda] - 1])
                }
                mancha.hechas = hasta
            }
            manchas.removeAll { it.hechas == it.celdas.size }
            subirPintura()
        }

        glUseProgram(programa)
        glUniform2f(glGetUniformLocation(programa, "uPantalla"), ancho, alto)
        glUniform2f(glGetUniformLocation(programa, "uCentro"), e.x, e.y)
        glUniform1f(glGetUniformLocation(programa, "uRadio"), e.radio)
        glUniform1f(glGetUniformLocation(programa, "uTiempo"), t)
        glUniformMatrix3fv(glGetUniformLocation(programa, "uGiro"), 1, false, g, 0)
        glEnableVertexAttribArray(0)
        glVertexAttribPointer(0, 2, GL_FLOAT, false, 0, triangulo)
        glDrawArrays(GL_TRIANGLES, 0, 3)
        ataques.dibujar(e, ancho / alto, g, t, dt)
    }

    private fun subirPintura() {
        glActiveTexture(GL_TEXTURE0 + PINTURA)
        glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, Territorio.ANCHO, Territorio.ALTO, GL_RGBA, GL_UNSIGNED_BYTE, pintura)
    }

    /** Un color al azar manda una nave, o a veces un meteorito, a ganar terreno en la cara visible. */
    private fun conquistar(g: FloatArray) {
        val color = Random.nextInt(PALETA.size) + 1
        val meteorito = Random.nextInt(5) == 0
        val cuanto = if (meteorito) .07f else .014f + Random.nextFloat() * .03f
        val mancha = Mancha(territorio.pintar(color, cuanto, floatArrayOf(g[6], g[7], g[8])))
        if (mancha.celdas.isEmpty()) return
        if (quieto) manchas.addLast(mancha)
        else ataques.lanzar(PALETA[color - 1], territorio.direccion(mancha.celdas[0]), meteorito) { manchas.addLast(mancha) }
    }

    private companion object {
        const val PINTURA = 3
        /** RGBA */
        val PALETA = intArrayOf(0xFF4542FF.toInt(), 0xFFC424FF.toInt(), 0x2ED67AFF, 0xFF61AEFF.toInt(), 0x29BFFFFF, 0x9B6BFFFF.toInt())
    }
}
