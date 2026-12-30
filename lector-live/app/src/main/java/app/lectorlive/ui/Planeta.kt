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
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import androidx.core.content.res.ResourcesCompat
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.math.atan2
import kotlin.math.sqrt
import app.lectorlive.LectorApp
import app.lectorlive.R
import app.lectorlive.nucleo.Ataque
import app.lectorlive.nucleo.Golpe
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Lienzo
import app.lectorlive.nucleo.Luna
import app.lectorlive.nucleo.Mundo
import app.lectorlive.nucleo.PlanetaColores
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
    private var dedo = -1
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

    /** Fuera de la vista no se dibuja nada: tapado también gastaba el teléfono. */
    private var aLaVista = false
    fun mirar(e: Encuadre) { aLaVista = e.y > -1f; if (aLaVista) { pintor.meta = e; requestRender() } }
    fun esconder() { aLaVista = false }

    /** Tamaño de las naves con sus rayos y meteoritos, y de los nombres. */
    fun tallas(naves: Float, nombres: Float) = pintor.tallas(naves, nombres)

    /** Enseña la partida; con null vuelve al planeta de la portada. */
    fun jugar(j: Juego?, sonido: Boolean) {
        pintor.conSonido = sonido
        if (pintor.juego === j) return
        pintor.juego?.alAtacar = null
        pintor.juego = j
        j?.alAtacar = pintor::recibir
    }

    private val dedos = ScaleGestureDetector(c, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
        override fun onScale(d: ScaleGestureDetector): Boolean { pintor.acercar(d.scaleFactor); return true }
    })
    private val doble = GestureDetector(c, object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(e: MotionEvent) = true
        override fun onDoubleTap(e: MotionEvent): Boolean { pintor.enderezar(); return true }
    })

    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) {
        super.onSizeChanged(w, h, ow, oh)
        // Menos píxeles que la pantalla: apenas se nota y calienta mucho menos.
        if (w > 0 && h > 0) minOf(1f, sqrt(1_200_000f / (w.toFloat() * h))).let { holder.setFixedSize((w * it).toInt(), (h * it).toInt()) }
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
        if (aLaVista && t - ultimo > if (quieto) 1_000_000_000 else 30_000_000) { ultimo = t; requestRender() } // unas 30 veces por segundo
        Choreographer.getInstance().postFrameCallback(this)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        dedos.onTouchEvent(e)
        doble.onTouchEvent(e)
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> pintor.tocando = true
            // Con dos dedos se acerca; al cambiar de dedo no debe saltar.
            MotionEvent.ACTION_MOVE -> if (e.pointerCount == 1 && e.getPointerId(0) == dedo) pintor.arrastrar((e.x - tocandoX) / width, (e.y - tocandoY) / width)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> pintor.tocando = false
        }
        dedo = if (e.pointerCount == 1) e.getPointerId(0) else -1
        tocandoX = e.x; tocandoY = e.y
        return true
    }
}

private class PintorPlaneta(private val c: Context) : GLSurfaceView.Renderer {
    @Volatile var meta = Encuadre(0f, .42f, .40f)
    @Volatile var tocando = false
    var quieto = false
    @Volatile var juego: Juego? = null
    @Volatile var conSonido = true
    /** Pasa de la vista al mundo, por columnas. Es una matriz libre: se puede girar en cualquier sentido. */
    private var giro = derecho(1.9f)
    private var zoom = 1f
    private var empujeX = 0f
    private var empujeY = 0f
    private val candado = Any()
    private var dx = 0f
    private var dy = 0f
    private var aumento = 1f
    private var endereza = false

    private var ahora: Encuadre? = null
    private var programa = 0
    private val inicio = SystemClock.elapsedRealtime()
    private var antes = 0f
    private var proxima = .6f
    private var ancho = 1f
    private var alto = 1f
    /** Celdas ya ganadas que aún se están extendiendo a la vista. */
    private val manchas = ArrayDeque<Lienzo.Mancha>()
    private val ataques = Ataques(ResourcesCompat.getFont(c, R.font.nunito_negrita)) { e -> if (conSonido && juego?.marcador?.value?.activo == true) (c.applicationContext as LectorApp).sonidos.sonar(e) }
    private val portada by lazy { PlanetaColores(PALETA) }
    private val entrantes = ConcurrentLinkedQueue<Pair<Mundo?, Ataque>>()
    private var mostrado: Mundo? = null
    private var lunaLista = false
    private lateinit var lienzo: Lienzo
    private val triangulo = ByteBuffer.allocateDirect(24).order(ByteOrder.nativeOrder()).asFloatBuffer()
        .put(floatArrayOf(-1f, -1f, 3f, -1f, -1f, 3f)).apply { position(0) }

    fun arrastrar(x: Float, y: Float) = synchronized(candado) { dx += x; dy += y }
    fun acercar(k: Float) = synchronized(candado) { aumento *= k }
    fun tallas(naves: Float, nombres: Float) { ataques.tallaNaves = naves; ataques.tallaNombres = nombres }
    fun enderezar() = synchronized(candado) { endereza = true }
    /** Si la pantalla no se ve, se acumulan: pasado el tope se tiran y se copia el mundo entero. */
    fun recibir(a: Ataque) {
        if (entrantes.size < 200) entrantes.add(juego?.mundo to a) else { entrantes.clear(); atrasado = true }
    }
    @Volatile private var atrasado = false

    /** Gira como una bola bajo el dedo: [x] a la derecha e [y] hacia abajo, en radios. */
    private fun rodar(x: Float, y: Float) { giro = por(giro, por(girarY(-x), girarX(-y))) }

    private fun mover(dt: Float) {
        val e = ahora ?: meta
        synchronized(candado) {
            if (dx != 0f || dy != 0f) {
                rodar(dx / e.radio, dy / e.radio)
                if (dt > 0) { empujeX = dx / e.radio / dt * .5f + empujeX * .5f; empujeY = dy / e.radio / dt * .5f + empujeY * .5f }
                dx = 0f; dy = 0f
            } else if (tocando) { empujeX *= .7f; empujeY *= .7f }
            zoom = (zoom * aumento).coerceIn(.7f, 3f); aumento = 1f
            if (endereza) { endereza = false; zoom = 1f; empujeX = 0f; empujeY = 0f; giro = derecho(atan2(giro[6], giro[8])) }
        }
        if (tocando) return
        val freno = exp(-2.2f * dt)
        rodar(empujeX * dt, empujeY * dt)
        empujeX *= freno; empujeY *= freno
        if (!quieto) giro = por(girarY(.10f * dt), giro) // gira solo sobre su propio eje
        giro = ortogonal(giro)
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
        for ((i, n) in listOf("uTierra", "uRelieve", "uNubes", "uPintura").withIndex()) glUniform1i(glGetUniformLocation(programa, n), i)
        // Cada imagen queda fija en su unidad; la luna usa las suyas para no recargar al cambiar.
        imagen(0, R.drawable.tierra); imagen(1, R.drawable.relieve); imagen(2, R.drawable.nubes)
        lunaLista = false
        glActiveTexture(GL_TEXTURE0 + PINTURA)
        glBindTexture(GL_TEXTURE_2D, IntArray(1).also { glGenTextures(1, it, 0) }[0])
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
        mostrado = null
    }

    private fun imagen(unidad: Int, recurso: Int) {
        glActiveTexture(GL_TEXTURE0 + unidad)
        glBindTexture(GL_TEXTURE_2D, IntArray(1).also { glGenTextures(1, it, 0) }[0])
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
        val b = BitmapFactory.decodeResource(c.resources, recurso)
        GLUtils.texImage2D(GL_TEXTURE_2D, 0, b, 0)
        b.recycle()
    }

    /** Cambia de mundo, o vuelve a copiarlo entero si se acumuló demasiado sin verse. */
    private fun mostrar(m: Mundo) {
        mostrado = m
        ataques.vaciar(); manchas.clear()
        lienzo = Lienzo(m)
        glActiveTexture(GL_TEXTURE0 + PINTURA)
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, m.ancho, m.alto, 0, GL_RGBA, GL_UNSIGNED_BYTE, lienzo.pixeles)
        if (m is Luna && !lunaLista) { imagen(LUNA, R.drawable.luna); imagen(LUNA + 1, R.drawable.luna_relieve); lunaLista = true }
        glUseProgram(programa)
        glUniform1i(glGetUniformLocation(programa, "uTierra"), if (m is Luna) LUNA else 0)
        glUniform1i(glGetUniformLocation(programa, "uRelieve"), if (m is Luna) LUNA + 1 else 1)
        glUniform1f(glGetUniformLocation(programa, "uLuna"), if (m is Luna) 1f else 0f)
    }

    override fun onSurfaceChanged(gl: GL10?, w: Int, h: Int) { glViewport(0, 0, w, h); ancho = w.toFloat(); alto = h.toFloat() }

    override fun onDrawFrame(gl: GL10?) {
        val t = (SystemClock.elapsedRealtime() - inicio) / 1000f
        val dt = (t - antes).coerceIn(0f, .2f)
        antes = t
        mover(dt)
        val m = meta
        val a = ahora
        val k = if (quieto) 1f else 1f - exp(-5f * dt)
        val e = if (a == null) m else Encuadre(a.x + (m.x - a.x) * k, a.y + (m.y - a.y) * k, a.radio + (m.radio - a.radio) * k)
        ahora = e
        val v = e.copy(radio = e.radio * zoom)

        val g = giro
        val partida = juego
        partida?.cara = floatArrayOf(g[6], g[7], g[8])
        ataques.equipos(partida?.marcador?.value?.let { m -> if (m.activo) m.puntos.filter { it.gente > 0 || it.parte > 0f }.map { it.equipo } else null }.orEmpty())
        val m2 = (if (partida == null) portada else partida.mundo) ?: mostrado ?: portada
        if (m2 !== mostrado || atrasado) { atrasado = false; mostrar(m2) }
        while (true) {
            val (mundo, a2) = entrantes.poll() ?: break
            if (mundo !== m2) continue
            val mancha = lienzo.mancha(a2.golpe)
            if (quieto || ataques.cuantos >= 24) manchas.addLast(mancha)
            else ataques.lanzar(a2.equipo.color, a2.golpe.hacia, a2.meteorito, a2.nombre, a2.espera) { manchas.addLast(mancha) }
        }
        if (partida == null && t > proxima) { proxima = t + 1.5f + Random.nextFloat(); conquistar(g) }
        if (manchas.isNotEmpty()) {
            for (mancha in manchas) lienzo.extender(mancha, if (quieto) 1f else dt / .9f)
            manchas.removeAll { !it.falta }
            glActiveTexture(GL_TEXTURE0 + PINTURA)
            // Solo las filas que cambiaron: el mapa entero son varios megas por fotograma.
            if (lienzo.abajo >= 0) glTexSubImage2D(
                GL_TEXTURE_2D, 0, 0, lienzo.arriba, m2.ancho, lienzo.abajo - lienzo.arriba + 1, GL_RGBA, GL_UNSIGNED_BYTE,
                lienzo.pixeles.position(lienzo.arriba * m2.ancho * 4),
            )
            lienzo.pixeles.position(0)
            lienzo.subido()
        }

        glUseProgram(programa)
        glUniform2f(glGetUniformLocation(programa, "uPantalla"), ancho, alto)
        glUniform2f(glGetUniformLocation(programa, "uCentro"), v.x, v.y)
        glUniform1f(glGetUniformLocation(programa, "uRadio"), v.radio)
        glUniform1f(glGetUniformLocation(programa, "uTiempo"), t)
        glUniformMatrix3fv(glGetUniformLocation(programa, "uGiro"), 1, false, g, 0)
        glEnableVertexAttribArray(0)
        glVertexAttribPointer(0, 2, GL_FLOAT, false, 0, triangulo)
        glDrawArrays(GL_TRIANGLES, 0, 3)
        ataques.dibujar(v, ancho / alto, g, t, dt)
    }

    /** En la portada, un color al azar manda una nave o a veces un meteorito a la cara visible. */
    private fun conquistar(g: FloatArray) {
        val color = Random.nextInt(PALETA.size)
        val meteorito = Random.nextInt(5) == 0
        val golpe = portada.golpear(color + 1, if (meteorito) .07f else .014f + Random.nextFloat() * .03f, floatArrayOf(g[6], g[7], g[8])) ?: return
        val mancha = lienzo.mancha(golpe)
        if (quieto) manchas.addLast(mancha)
        else ataques.lanzar(PALETA[color], golpe.hacia, meteorito) { manchas.addLast(mancha) }
    }

    private companion object {
        const val PINTURA = 3
        const val LUNA = 5 // la 4 es de los nombres
        val PALETA = Juego.COLORES.map { it.color }.filterIndexed { i, _ -> i in setOf(0, 2, 3, 4, 5, 6) }

        fun girarY(a: Float): FloatArray { val c = cos(a); val s = sin(a); return floatArrayOf(c, 0f, -s, 0f, 1f, 0f, s, 0f, c) }
        fun girarX(a: Float): FloatArray { val c = cos(a); val s = sin(a); return floatArrayOf(1f, 0f, 0f, 0f, c, s, 0f, -s, c) }
        fun derecho(a: Float) = por(girarY(a), girarX(.28f))
        fun por(a: FloatArray, b: FloatArray) = FloatArray(9) { i -> val f = i % 3; val k = i / 3 * 3; a[f] * b[k] + a[f + 3] * b[k + 1] + a[f + 6] * b[k + 2] }

        /** Corrige el redondeo acumulado para que la bola no se deforme. */
        fun ortogonal(m: FloatArray): FloatArray {
            fun n(x: Float, y: Float, z: Float): FloatArray { val l = sqrt(x * x + y * y + z * z); return floatArrayOf(x / l, y / l, z / l) }
            val z = n(m[6], m[7], m[8])
            val d = m[0] * z[0] + m[1] * z[1] + m[2] * z[2]
            val x = n(m[0] - d * z[0], m[1] - d * z[1], m[2] - d * z[2])
            return floatArrayOf(x[0], x[1], x[2], z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0], z[0], z[1], z[2])
        }
    }
}
