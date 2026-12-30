package app.lectorlive.ui

import android.graphics.Bitmap
import app.lectorlive.nucleo.Equipo
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.opengl.GLES30.*
import android.opengl.GLUtils
import app.lectorlive.servicio.Efecto
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/** Punto o dirección mirando desde la cámara: x a la derecha, y arriba, z hacia ti; el planeta mide 1. */
private class V(val x: Float, val y: Float, val z: Float) {
    operator fun plus(o: V) = V(x + o.x, y + o.y, z + o.z)
    operator fun minus(o: V) = V(x - o.x, y - o.y, z - o.z)
    operator fun times(k: Float) = V(x * k, y * k, z * k)
    infix fun punto(o: V) = x * o.x + y * o.y + z * o.z
    infix fun cruz(o: V) = V(y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x)
    fun largo() = sqrt(this punto this)
    fun unidad() = this * (1f / max(largo(), 1e-5f))
    /** Lo tapa el planeta. */
    fun oculto() = z < 0 && x * x + y * y < 1f
}

private fun mezcla(a: V, b: V, t: Float) = a * (1 - t) + b * t
private fun suave(a: Float, b: Float, x: Float) = ((x - a) / (b - a)).coerceIn(0f, 1f).let { it * it * (3 - 2 * it) }

/** Naves y meteoritos: llegan, disparan al planeta y avisan en el momento del impacto. */
internal class Ataques(private val letra: Typeface?, private val sonar: (Efecto) -> Unit) {
    /** [objetivo] es una dirección fija en el planeta, que sigue girando debajo de la nave. */
    private inner class Ataque(val color: FloatArray, val objetivo: FloatArray, val meteorito: Boolean, val nombre: String?, espera: Float, val alPegar: () -> Unit) {
        val lado = if (Random.nextBoolean()) 1f else -1f
        val alto = Random.nextFloat() * 1.1f - .2f
        var edad = -espera
        /** La primera de un grupo va delante y es mayor. */
        val talla = if (espera > 0) .175f else .24f
        var rotulo: Rotulo? = null
        var pego = false
        val dura get() = if (meteorito) 2.1f else 3.6f
    }

    /** Nombre ya convertido en textura; [forma] es ancho entre alto. */
    private class Rotulo(val textura: Int, val forma: Float)

    private class Chispa(var p: V, val v: V, val vida: Float, val talla: Float, val color: FloatArray, var edad: Float = 0f)

    /** Las pone la pantalla y las lee quien dibuja. */
    @Volatile var tallaNaves = 1f
    @Volatile var tallaNombres = 1f
    private val ataques = ArrayList<Ataque>()
    private val chispas = ArrayDeque<Chispa>()
    private var progNave = 0
    private var progLuz = 0
    private var progNombre = 0
    private val nombres = ArrayList<Triple<V, Rotulo, Float>>()
    private val placa = ByteBuffer.allocateDirect(6 * 5 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
    val cuantos get() = ataques.size
    private val nave = nave()
    private val luces = ByteBuffer.allocateDirect(MAX_LUCES * 6 * CAMPOS * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
    private var giro = FloatArray(9)
    private val cuerpo = satelite()

    /** Cada equipo con gente tiene el suyo dando vueltas alrededor, con su bandera, y dispara cuando alguien dona. */
    private inner class Satelite(val equipo: Equipo) {
        val color = tinta(equipo.color)
        val tiros = ArrayDeque<Ataque>()
        var marca: Rotulo? = null
        var sitio = -1f
        var talla = 0f
    }
    private var satelites = emptyList<Satelite>()

    fun equipos(l: List<Equipo>) {
        if (l.size == satelites.size && l.indices.all { l[it] == satelites[it].equipo }) return
        val viejos = satelites
        satelites = l.map { e -> viejos.find { it.equipo == e } ?: Satelite(e) }
        // Los disparos de uno que se va no se pierden: el terreno ya es suyo.
        for (v in viejos) if (v !in satelites) { v.tiros.forEach { if (!it.pego) it.alPegar(); borrar(it) }; v.marca?.let { glDeleteTextures(1, intArrayOf(it.textura), 0) } }
    }

    private fun tinta(color: Int) = floatArrayOf((color ushr 24) / 255f, (color shr 16 and 255) / 255f, (color shr 8 and 255) / 255f)

    fun lanzar(color: Int, objetivo: FloatArray, meteorito: Boolean, nombre: String? = null, espera: Float = 0f, alPegar: () -> Unit) {
        val a = Ataque(tinta(color), objetivo, meteorito, nombre, espera, alPegar)
        val s = if (meteorito || espera > 0) null else satelites.find { it.equipo.color == color }
        if (s != null && s.tiros.size < 4) s.tiros.addLast(a) else ataques += a
    }

    fun preparar() {
        progNave = programa(NAVE_V, NAVE_F, "p", "n", "m")
        progLuz = programa(LUZ_V, LUZ_F, "p", "uv", "c")
        progNombre = programa(NOMBRE_V, NOMBRE_F, "p", "uv")
        // Las texturas viejas murieron con el contexto.
        ataques.forEach { it.rotulo = null }
        for (s in satelites) { s.marca = null; s.tiros.forEach { it.rotulo = null } }
    }

    /** Otro mundo: lo que esté en vuelo ya no vale. */
    fun vaciar() { equipos(emptyList()); ataques.forEach(::borrar); ataques.clear(); chispas.clear() }

    private fun borrar(a: Ataque) { a.rotulo?.let { glDeleteTextures(1, intArrayOf(it.textura), 0) }; a.rotulo = null }

    /** [g] pasa de la vista al planeta, por columnas. */
    fun dibujar(e: Encuadre, forma: Float, g: FloatArray, t: Float, dt: Float) {
        giro = g
        luces.clear()
        glUseProgram(progNave)
        glUniform4f(glGetUniformLocation(progNave, "uMarco"), e.x, e.y, e.radio, forma)
        glEnable(GL_DEPTH_TEST)
        glClear(GL_DEPTH_BUFFER_BIT)
        satelites.forEachIndexed { i, s -> orbitar(s, i, t, dt) }
        for (a in ataques) {
            a.edad += dt
            if (a.edad < 0) continue
            if (a.meteorito) meteorito(a, dt) else volar(a, t, dt)
        }
        ataques.removeAll { (it.edad >= it.dura).also { fin -> if (fin) borrar(it) } }
        glDisable(GL_DEPTH_TEST)
        moverChispas(dt)

        luces.flip()
        if (luces.limit() > 0) dibujarLuces(e, forma)
        dibujarNombres(e, forma)
    }

    private fun dibujarLuces(e: Encuadre, forma: Float) {
        glUseProgram(progLuz)
        glUniform4f(glGetUniformLocation(progLuz, "uMarco"), e.x, e.y, e.radio, forma)
        glEnable(GL_BLEND)
        glBlendFunc(GL_ONE, GL_ONE) // la luz se suma
        atributos(luces, CAMPOS, 2, 3, 4)
        glDrawArrays(GL_TRIANGLES, 0, luces.limit() / CAMPOS)
        glDisable(GL_BLEND)
        soltar()
    }

    private fun rotular(a: Ataque, sitio: V) {
        val nombre = a.nombre ?: return
        if (sitio.oculto()) return
        nombres += Triple(sitio, a.rotulo ?: hacerRotulo(nombre, a.color).also { a.rotulo = it }, tallaNombres)
    }

    private fun hacerRotulo(nombre: String, c: FloatArray): Rotulo {
        val tinta = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 44f; typeface = letra }
        val ancho = (tinta.measureText(nombre) + 44).toInt().coerceIn(64, 720)
        val b = Bitmap.createBitmap(ancho, 68, Bitmap.Config.ARGB_8888)
        Canvas(b).apply {
            tinta.color = 0xD91C0F12.toInt()
            drawRoundRect(0f, 0f, ancho.toFloat(), 68f, 26f, 26f, tinta)
            tinta.color = android.graphics.Color.rgb((c[0] * 255).toInt(), (c[1] * 255).toInt(), (c[2] * 255).toInt())
            drawRoundRect(22f, 58f, ancho - 22f, 63f, 3f, 3f, tinta)
            tinta.color = -1
            drawText(nombre, 22f, 47f, tinta)
        }
        return subir(b)
    }

    private fun subir(b: Bitmap): Rotulo {
        val forma = b.width.toFloat() / b.height
        val t = IntArray(1).also { glGenTextures(1, it, 0) }
        glActiveTexture(GL_TEXTURE0 + TEXTO)
        glBindTexture(GL_TEXTURE_2D, t[0])
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
        GLUtils.texImage2D(GL_TEXTURE_2D, 0, b, 0)
        b.recycle()
        return Rotulo(t[0], forma)
    }

    private fun dibujarNombres(e: Encuadre, forma: Float) {
        if (nombres.isEmpty()) return
        glUseProgram(progNombre)
        glUniform4f(glGetUniformLocation(progNombre, "uMarco"), e.x, e.y, e.radio, forma)
        glUniform1i(glGetUniformLocation(progNombre, "uTexto"), TEXTO)
        glActiveTexture(GL_TEXTURE0 + TEXTO)
        glEnable(GL_BLEND)
        glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA)
        for ((p, r, k) in nombres) {
            placa.clear()
            for (i in ESQUINAS.indices step 2) {
                val x = ESQUINAS[i]; val y = ESQUINAS[i + 1]
                placa.put(p.x + x * ALTO_NOMBRE * k * r.forma).put(p.y + y * ALTO_NOMBRE * k).put((x + 1) / 2).put((1 - y) / 2)
            }
            placa.flip()
            glBindTexture(GL_TEXTURE_2D, r.textura)
            atributos(placa, 4, 2, 2)
            glDrawArrays(GL_TRIANGLES, 0, 6)
        }
        glDisable(GL_BLEND)
        soltar()
        nombres.clear()
    }

    private fun aLaVista(o: FloatArray) = V(
        giro[0] * o[0] + giro[1] * o[1] + giro[2] * o[2],
        giro[3] * o[0] + giro[4] * o[1] + giro[5] * o[2],
        giro[6] * o[0] + giro[7] * o[1] + giro[8] * o[2],
    )

    private fun orbitar(s: Satelite, i: Int, t: Float, dt: Float) {
        val n = satelites.size
        // Se reparten solos: cuando entra otro equipo, los demás se corren.
        val quiere = i.toFloat() / n
        s.sitio = if (s.sitio < 0) quiere else s.sitio + (quiere - s.sitio) * (1 - kotlin.math.exp(-2f * dt))
        s.talla += ((if (n > 6) .15f else .19f) * tallaNaves - s.talla) * (1 - kotlin.math.exp(-3f * dt))
        val a = s.sitio * 2 * PI.toFloat() + t * .10f
        val p = V(1.0f * cos(a), 1.13f * sin(a) + .02f * sin(t * 1.3f + i), .62f + .10f * sin(a * 2))
        val tiro = s.tiros.firstOrNull()
        val blanco = tiro?.let { aLaVista(it.objetivo) }?.takeIf { it.z > .05f } ?: (p * -.15f + V(0f, 0f, .98f)).unidad()
        val f = (blanco - p).unidad()
        val l = (f cruz V(0f, 1f, .25f)).unidad()
        val u = l cruz f
        val k = s.talla * if (tiro != null && tiro.edad in .25f..1.6f) 1.12f else 1f
        glUniform3f(glGetUniformLocation(progNave, "uPos"), p.x, p.y, p.z)
        glUniform3fv(glGetUniformLocation(progNave, "uColor"), 1, s.color, 0)
        glUniformMatrix3fv(glGetUniformLocation(progNave, "uEjes"), 1, false, floatArrayOf(f.x * k, f.y * k, f.z * k, u.x * k, u.y * k, u.z * k, l.x * k, l.y * k, l.z * k), 0)
        atributos(cuerpo, 7, 3, 3, 1)
        glDrawArrays(GL_TRIANGLES, 0, cuerpo.limit() / 7)
        soltar()
        val marca = s.marca ?: insignia(s.equipo).also { s.marca = it }
        nombres += Triple(p + V(0f, 0f, .2f), marca, s.talla * 6.2f)
        brillo(p, s.talla * 1.5f / tallaNaves, s.color, .16f)

        tiro ?: return
        tiro.edad += dt
        val e = tiro.edad
        val boca = p + f * (.62f * k)
        val carga = suave(0f, .32f, e) * (1 - suave(1.45f, 1.7f, e))
        brillo(boca, .05f + .13f * carga, s.color, carga); brillo(boca, .02f + .05f * carga, BLANCO, carga)
        val fuego = suave(.30f, .36f, e) * (1 - suave(1.35f, 1.6f, e))
        if (fuego > 0) {
            if (!tiro.pego) { tiro.pego = true; sonar(Efecto.LASER); tiro.alPegar() }
            val pulso = fuego * (.8f + .2f * sin(t * 47f))
            // Tres capas: el haz grande, el núcleo y dos hilos que se enroscan.
            rayo(boca, blanco, .125f, s.color, pulso * .75f)
            rayo(boca, blanco, .050f, s.color, pulso)
            val lado = V(-(blanco.y - boca.y), blanco.x - boca.x, 0f).unidad()
            for (q in intArrayOf(-1, 1)) rayo(boca + lado * (q * .035f * sin(t * 21f)), blanco + lado * (q * .05f * cos(t * 17f)), .018f, BLANCO, pulso * .8f)
            brillo(blanco * 1.01f, .34f, s.color, pulso); brillo(blanco * 1.01f, .13f, BLANCO, pulso)
            aro(blanco, (e * 1.6f) % 1f, .46f, s.color, fuego); aro(blanco, (e * 1.6f + .5f) % 1f, .34f, NARANJA, fuego * .7f)
            repeat((dt * 170 + Random.nextFloat()).toInt()) {
                chispa(blanco, (blanco * .6f + azar(1f)).unidad() * (.3f + Random.nextFloat() * .9f), .35f + Random.nextFloat() * .5f, .026f, if (it % 3 == 0) NARANJA else s.color)
            }
        }
        rotular(tiro, p + V(0f, s.talla * .95f, .2f))
        // Con cola, el disparo se acorta para que nadie espere.
        if (e > if (s.tiros.size > 1) 1.1f else 1.9f) { if (!tiro.pego) tiro.alPegar(); borrar(tiro); s.tiros.removeFirst() }
    }

    /** Bandera del país, o el número del color, para pegarla al satélite. */
    private fun insignia(e: Equipo): Rotulo {
        val b = Bitmap.createBitmap(96, 68, Bitmap.Config.ARGB_8888)
        val tinta = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER; typeface = letra }
        Canvas(b).apply {
            val c = tinta(e.color)
            tinta.color = 0xF21C0F12.toInt(); drawRoundRect(0f, 0f, 96f, 68f, 18f, 18f, tinta)
            tinta.color = android.graphics.Color.rgb((c[0] * 255).toInt(), (c[1] * 255).toInt(), (c[2] * 255).toInt())
            if (e.codigo == null) drawRoundRect(6f, 6f, 90f, 62f, 13f, 13f, tinta)
            else { tinta.style = Paint.Style.STROKE; tinta.strokeWidth = 5f; drawRoundRect(3f, 3f, 93f, 65f, 16f, 16f, tinta); tinta.style = Paint.Style.FILL }
            tinta.textSize = 50f
            tinta.color = if (e.codigo == null) 0xFF1C0F12.toInt() else -1
            drawText(e.codigo?.let(app.lectorlive.nucleo.Paises::bandera) ?: "${e.numero}", 48f, 52f, tinta)
        }
        return subir(b)
    }

    private fun volar(a: Ataque, t: Float, dt: Float) {
        val blanco = aLaVista(a.objetivo)
        val k = a.edad / a.dura
        // Entra por un lado, frena junto al blanco y sale acelerando por el otro.
        val desde = V(2.7f * a.lado, a.alto + .9f, .9f)
        val hasta = V(-2.9f * a.lado, a.alto + .5f, 1.3f)
        val junto = blanco * 1.22f + V(.62f * a.lado, .40f, .30f)
        val control = junto * 2f - (desde + hasta) * .5f
        fun sitio(q: Float): V {
            val u = (q + .115f * sin(2 * PI.toFloat() * q)).coerceIn(0f, 1f)
            return desde * ((1 - u) * (1 - u)) + control * (2 * u * (1 - u)) + hasta * (u * u)
        }
        val p = sitio(k)
        val rumbo = (sitio(minOf(1f, k + .02f)) - sitio(max(0f, k - .02f))).unidad()
        val apunta = suave(.24f, .38f, k) * (1 - suave(.62f, .74f, k))
        val f = mezcla(rumbo, (blanco - p).unidad(), apunta * .8f).unidad()
        val fuera = mezcla(V(0f, .35f, 1f), p.unidad(), .35f).unidad()
        val inclina = (1 - apunta) * a.lado * .55f + sin(t * 2.3f) * .06f
        val s0 = (f cruz fuera).unidad()
        val u0 = s0 cruz f
        val s = s0 * cos(inclina) + u0 * sin(inclina)
        val u = u0 * cos(inclina) - s0 * sin(inclina)
        val talla = a.talla * tallaNaves
        fun punta(x: Float, y: Float, z: Float) = p + f * (x * talla) + u * (y * talla) + s * (z * talla)

        glUniform3f(glGetUniformLocation(progNave, "uPos"), p.x, p.y, p.z)
        glUniform3fv(glGetUniformLocation(progNave, "uColor"), 1, a.color, 0)
        glUniformMatrix3fv(glGetUniformLocation(progNave, "uEjes"), 1, false,
            floatArrayOf(f.x * talla, f.y * talla, f.z * talla, u.x * talla, u.y * talla, u.z * talla, s.x * talla, s.y * talla, s.z * talla), 0)
        atributos(nave, 7, 3, 3, 1)
        glDrawArrays(GL_TRIANGLES, 0, nave.limit() / 7)
        soltar()

        rotular(a, p + V(0f, talla + .03f, 0f))

        // Motores.
        for (lado in intArrayOf(-1, 1)) {
            val m = punta(-1.02f, 0f, .27f * lado)
            brillo(m, .085f + .02f * sin(t * 40 + lado), a.color, .9f)
            brillo(m, .035f, BLANCO, 1f)
            if (Random.nextFloat() < dt * 45) chispa(m, f * -.55f + azar(.05f), .55f, .040f, a.color)
        }

        // Ráfaga: el rayo barre alrededor del blanco.
        val fuego = suave(.36f, .385f, k) * (1 - suave(.60f, .63f, k))
        if (fuego > 0) {
            if (!a.pego) { a.pego = true; sonar(Efecto.LASER); a.alPegar() }
            val e1 = (blanco cruz V(0f, 1f, .1f)).unidad(); val e2 = blanco cruz e1
            val barrido = t * 7f
            val cae = (blanco + e1 * (.075f * cos(barrido)) + e2 * (.075f * sin(barrido))).unidad()
            val pulso = fuego * (.78f + .22f * sin(t * 55f))
            if (cae.z > 0) {
                for (lado in intArrayOf(-1, 1)) rayo(punta(.42f, -.04f, .60f * lado), cae, .050f, a.color, pulso)
                brillo(cae * 1.01f, .20f, a.color, pulso)
                brillo(cae * 1.01f, .07f, BLANCO, pulso)
                aro(blanco, (t * 1.7f % 1f), .30f, a.color, fuego * .8f)
                repeat((dt * 110 + Random.nextFloat()).toInt()) {
                    chispa(cae, (cae * .5f + azar(.9f)).unidad() * (.25f + Random.nextFloat() * .65f), .35f + Random.nextFloat() * .4f, .020f, a.color)
                }
            }
        }
    }

    private fun meteorito(a: Ataque, dt: Float) {
        val blanco = aLaVista(a.objetivo)
        val cae = 1.15f
        if (a.edad < cae) {
            val q = (a.edad / cae).pow(1.7f)
            val p = mezcla(blanco * 1.2f + V(2.3f * a.lado, 1.9f, .9f), blanco, q)
            brillo(p, .23f, a.color, .85f)
            brillo(p, .12f, NARANJA, .9f)
            brillo(p, .055f, BLANCO, 1f)
            rotular(a, p + V(0f, .22f, 0f))
            repeat((dt * 130 + Random.nextFloat()).toInt()) {
                chispa(p + azar(.03f), azar(.14f), .45f + Random.nextFloat() * .45f, .055f, if (Random.nextBoolean()) a.color else NARANJA)
            }
            return
        }
        if (!a.pego) {
            a.pego = true
            sonar(Efecto.IMPACTO)
            a.alPegar()
            if (blanco.z > -.1f) repeat(90) {
                chispa(blanco, (blanco * .7f + azar(1f)).unidad() * (.2f + Random.nextFloat() * 1.1f), .5f + Random.nextFloat() * .7f, .030f,
                    if (it % 3 == 0) NARANJA else a.color)
            }
        }
        val q = (a.edad - cae) / (a.dura - cae)
        val queda = (1 - q) * (1 - q)
        brillo(blanco * 1.01f, .30f + .35f * q, a.color, queda)
        brillo(blanco * 1.01f, .16f, BLANCO, queda * queda)
        aro(blanco, q, .75f, a.color, 1f)
        aro(blanco, (q * 1.25f - .25f).coerceAtLeast(0f), .55f, BLANCO, .6f)
    }

    private fun moverChispas(dt: Float) {
        for (c in chispas) {
            c.edad += dt
            c.p = c.p + c.v * dt
            val queda = 1 - c.edad / c.vida
            if (queda > 0) brillo(c.p, c.talla * (.5f + .5f * queda), c.color, queda * .9f)
        }
        chispas.removeAll { it.edad >= it.vida }
    }

    private fun chispa(p: V, v: V, vida: Float, talla: Float, color: FloatArray) {
        if (chispas.size > 320) chispas.removeFirst()
        chispas.addLast(Chispa(p, v, vida, talla, color))
    }

    private fun azar(k: Float) = V(Random.nextFloat() * 2 - 1, Random.nextFloat() * 2 - 1, Random.nextFloat() * 2 - 1) * k

    private fun brillo(p: V, r: Float, color: FloatArray, fuerza: Float) {
        if (!p.oculto()) (r * tallaNaves).let { cuadro(p, V(it, 0f, 0f), V(0f, it, 0f), color, fuerza, 0f) }
    }

    /** Onda que se abre pegada al suelo; [q] va de 0 a 1. */
    private fun aro(centro: V, q: Float, r: Float, color: FloatArray, fuerza: Float) {
        if (centro.z < .05f) return
        val e1 = (centro cruz V(0f, 1f, .1f)).unidad(); val e2 = centro cruz e1
        val radio = (r * (1 - (1 - q) * (1 - q)) + .02f) * tallaNaves
        cuadro(centro * 1.005f, e1 * radio, e2 * radio, color, fuerza * (1 - q), 2f)
    }

    private fun rayo(a: V, b: V, ancho: Float, color: FloatArray, fuerza: Float) {
        val largo = (b - a) * .5f
        val n = sqrt(largo.x * largo.x + largo.y * largo.y).coerceAtLeast(1e-4f)
        cuadro(a + largo, largo, V(-largo.y / n * ancho, largo.x / n * ancho, 0f) * tallaNaves, color, fuerza, 1f)
    }

    private fun cuadro(c: V, ex: V, ey: V, color: FloatArray, fuerza: Float, tipo: Float) {
        if (luces.remaining() < 6 * CAMPOS) return
        for (i in ESQUINAS.indices step 2) {
            val a = ESQUINAS[i]; val b = ESQUINAS[i + 1]
            luces.put(c.x + ex.x * a + ey.x * b).put(c.y + ex.y * a + ey.y * b)
            luces.put(a).put(b).put(tipo)
            luces.put(color[0]).put(color[1]).put(color[2]).put(fuerza)
        }
    }

    private fun atributos(datos: FloatBuffer, campos: Int, vararg tamanos: Int) {
        var desde = 0
        tamanos.forEachIndexed { i, n ->
            datos.position(desde)
            glEnableVertexAttribArray(i)
            glVertexAttribPointer(i, n, GL_FLOAT, false, campos * 4, datos)
            desde += n
        }
        datos.position(0)
    }

    private fun soltar() { glDisableVertexAttribArray(1); glDisableVertexAttribArray(2) }

    private companion object {
        const val CAMPOS = 9
        const val MAX_LUCES = 640
        const val TEXTO = 4
        const val ALTO_NOMBRE = .062f
        const val NOMBRE_V = """#version 300 es
            in vec2 p; in vec2 uv; uniform vec4 uMarco; out vec2 q;
            void main() { q = uv; vec2 s = (uMarco.xy + uMarco.z * p) * 2.; gl_Position = vec4(s.x, s.y * uMarco.w, 0., 1.); }"""
        const val NOMBRE_F = """#version 300 es
            precision mediump float; in vec2 q; uniform sampler2D uTexto; out vec4 color;
            void main() { color = texture(uTexto, q); }"""
        val BLANCO = floatArrayOf(1f, 1f, 1f)
        val NARANJA = floatArrayOf(1f, .55f, .15f)
        val ESQUINAS = floatArrayOf(-1f, -1f, 1f, -1f, 1f, 1f, -1f, -1f, 1f, 1f, -1f, 1f)

        const val NAVE_V = """#version 300 es
            in vec3 p; in vec3 n; in float m;
            uniform vec4 uMarco; uniform vec3 uPos; uniform mat3 uEjes;
            out vec3 sitio; out vec3 normal; flat out int parte;
            void main() {
                sitio = uPos + uEjes * p; normal = uEjes * n; parte = int(m + .5);
                vec2 q = (uMarco.xy + uMarco.z * sitio.xy) * 2.;
                gl_Position = vec4(q.x, q.y * uMarco.w, -sitio.z * .25, 1.);
            }"""
        const val NAVE_F = """#version 300 es
            precision highp float;
            in vec3 sitio; in vec3 normal; flat in int parte;
            uniform vec3 uColor; out vec4 color;
            void main() {
                float r2 = dot(sitio.xy, sitio.xy);
                if (r2 < 1. && sitio.z < sqrt(1. - r2)) discard; // detrás del planeta
                vec3 n = normalize(normal), luz = normalize(vec3(-.55, .6, .62));
                if (n.z < 0.) n = -n;
                vec3 base = parte == 0 ? vec3(.80, .84, .93) : parte == 1 ? uColor : parte == 2 ? vec3(.05, .09, .20) : parte == 5 ? vec3(.07, .16, .42) : vec3(.22, .25, .34);
                float brillo = pow(max(dot(n, normalize(luz + vec3(0, 0, 1))), 0.), parte == 2 ? 60. : 24.);
                vec3 c = base * (.30 + .85 * max(dot(n, luz), 0.)) + brillo * (parte == 2 ? 1. : .35);
                c += uColor * pow(1. - n.z, 3.) * .45;
                if (parte == 4) c = mix(uColor, vec3(1), .65);
                color = vec4(c, 1);
            }"""
        const val LUZ_V = """#version 300 es
            in vec2 p; in vec3 uv; in vec4 c;
            uniform vec4 uMarco; out vec3 q; out vec4 tinte;
            void main() { q = uv; tinte = c; vec2 s = (uMarco.xy + uMarco.z * p) * 2.; gl_Position = vec4(s.x, s.y * uMarco.w, 0., 1.); }"""
        const val LUZ_F = """#version 300 es
            precision highp float;
            in vec3 q; in vec4 tinte; out vec4 color;
            void main() {
                float f; vec3 c = tinte.rgb;
                if (q.z < .5) { float r = length(q.xy); f = pow(max(0., 1. - r), 2.2); }
                else if (q.z < 1.5) {
                    float y = abs(q.y), nucleo = smoothstep(.22, .06, y);
                    f = pow(max(0., 1. - y), 2.5) * .9 + nucleo; c = mix(c, vec3(1), nucleo * .85);
                } else { float r = length(q.xy); f = smoothstep(.62, .93, r) * smoothstep(1., .95, r); }
                color = vec4(c * f * tinte.a, 1);
            }"""

        fun programa(v: String, f: String, vararg campos: String): Int {
            val p = glCreateProgram()
            for ((tipo, codigo) in listOf(GL_VERTEX_SHADER to v, GL_FRAGMENT_SHADER to f)) {
                val s = glCreateShader(tipo)
                glShaderSource(s, codigo)
                glCompileShader(s)
                val bien = IntArray(1).also { glGetShaderiv(s, GL_COMPILE_STATUS, it, 0) }
                if (bien[0] == 0) android.util.Log.e("Planeta", glGetShaderInfoLog(s))
                glAttachShader(p, s)
            }
            campos.forEachIndexed { i, n -> glBindAttribLocation(p, i, n) }
            glLinkProgram(p)
            return p
        }

        /** Satélite: x hacia donde dispara, z hacia los paneles. */
        fun satelite(): FloatBuffer {
            val d = ArrayList<Float>()
            fun cara(parte: Int, vararg v: V) {
                val n = ((v[1] - v[0]) cruz (v[2] - v[0])).unidad()
                for (i in 1 until v.size - 1) for (q in arrayOf(v[0], v[i], v[i + 1])) d += listOf(q.x, q.y, q.z, n.x, n.y, n.z, parte.toFloat())
            }
            fun caja(parte: Int, a: V, b: V) {
                fun q(i: Int) = V(if (i and 1 == 0) a.x else b.x, if (i and 2 == 0) a.y else b.y, if (i and 4 == 0) a.z else b.z)
                for (f in arrayOf(intArrayOf(0, 1, 3, 2), intArrayOf(4, 5, 7, 6), intArrayOf(0, 1, 5, 4), intArrayOf(2, 3, 7, 6), intArrayOf(0, 2, 6, 4), intArrayOf(1, 3, 7, 5))) cara(parte, *f.map(::q).toTypedArray())
            }
            fun cono(parte: Int, x0: Float, r0: Float, x1: Float, r1: Float) {
                for (j in 0 until 12) {
                    fun q(x: Float, r: Float, k: Int): V { val a = 2 * PI.toFloat() * k / 12; return V(x, r * cos(a), r * sin(a)) }
                    cara(parte, q(x0, r0, j), q(x1, r1, j), q(x1, r1, j + 1), q(x0, r0, j + 1))
                }
            }
            caja(0, V(-.34f, -.27f, -.27f), V(.22f, .27f, .27f))
            caja(1, V(-.20f, -.285f, -.285f), V(-.08f, .285f, .285f)); caja(1, V(.06f, -.285f, -.285f), V(.12f, .285f, .285f))
            cono(3, .22f, .20f, .34f, .12f); cono(3, .34f, .10f, .52f, .10f); cono(1, .50f, .12f, .60f, .15f); cono(4, .56f, 0f, .58f, .11f) // cañón
            cono(0, -.34f, .06f, -.46f, .06f); cono(0, -.44f, .05f, -.60f, .34f); cono(3, -.61f, .33f, -.45f, .04f) // antena
            for (l in intArrayOf(-1, 1)) {
                fun v(x: Float, y: Float, z: Float) = V(x, y, z * l)
                caja(3, v(-.09f, -.03f, .27f), v(-.03f, .03f, .44f))
                for (m in 0 until 2) {
                    val z = .44f + m * .52f
                    caja(3, v(-.36f, -.018f, z), v(.24f, .018f, z + .49f))
                    for (i in 0 until 3) for (j in 0 until 3) caja(5, v(-.34f + i * .193f, -.028f, z + .02f + j * .153f), v(-.34f + i * .193f + .178f, .028f, z + .02f + j * .153f + .14f))
                }
            }
            return ByteBuffer.allocateDirect(d.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().put(d.toFloatArray()).apply { flip() }
        }

        /** Caza de alas en flecha: x adelante, y arriba, z a la derecha. Partes: 0 casco, 1 color, 2 cabina, 3 metal, 4 motor. */
        fun nave(): FloatBuffer {
            val d = ArrayList<Float>()
            fun cara(parte: Int, vararg v: V) {
                val n = ((v[1] - v[0]) cruz (v[2] - v[0])).unidad()
                for (i in 1 until v.size - 1) for (q in arrayOf(v[0], v[i], v[i + 1])) d += listOf(q.x, q.y, q.z, n.x, n.y, n.z, parte.toFloat())
            }
            /** Tubo por secciones: x, medio ancho y medio alto. */
            fun tubo(cy: Float, cz: Float, lados: Int, secciones: List<Triple<Float, Float, Float>>, parte: (Int) -> Int) {
                fun q(i: Int, j: Int): V {
                    val (x, w, h) = secciones[i]; val a = 2 * PI.toFloat() * j / lados
                    return V(x, cy + h * sin(a), cz + w * cos(a))
                }
                for (i in 0 until secciones.size - 1) for (j in 0 until lados) cara(parte(i), q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1))
            }
            fun placa(parte: Int, grosor: V, vararg v: V) {
                val a = v.map { it + grosor }.toTypedArray(); val b = v.map { it - grosor }.toTypedArray()
                cara(parte, *a); cara(parte, *b)
                for (i in v.indices) { val j = (i + 1) % v.size; cara(parte, a[i], a[j], b[j], b[i]) }
            }
            tubo(0f, 0f, 12, listOf(Triple(1.15f, .005f, .005f), Triple(.88f, .07f, .05f), Triple(.45f, .14f, .10f), Triple(0f, .19f, .14f), Triple(-.55f, .17f, .13f), Triple(-.92f, .10f, .08f), Triple(-.92f, 0f, 0f))) { if (it == 0 || it == 3) 1 else if (it > 4) 3 else 0 }
            tubo(.10f, 0f, 10, listOf(Triple(.52f, .01f, .01f), Triple(.38f, .075f, .07f), Triple(.18f, .10f, .10f), Triple(-.05f, .08f, .08f), Triple(-.22f, .01f, .01f))) { 2 }
            for (l in intArrayOf(-1, 1)) {
                fun v(x: Float, y: Float, z: Float) = V(x, y, z * l)
                val g = V(0f, .022f, 0f)
                placa(1, g, v(.22f, 0f, .15f), v(-.50f, -.03f, 1.02f), v(-.78f, -.03f, 1.02f), v(-.66f, 0f, .15f))
                placa(0, V(0f, .030f, 0f), v(.02f, 0f, .36f), v(-.17f, -.01f, .58f), v(-.70f, -.01f, .58f), v(-.68f, 0f, .36f))
                placa(1, V(0f, 0f, .016f), v(-.42f, -.03f, 1.02f), v(-.74f, .27f, 1.07f), v(-.92f, .27f, 1.07f), v(-.80f, -.03f, 1.02f)) // aleta
                tubo(-.02f, .27f * l, 10, listOf(Triple(.02f, .05f, .05f), Triple(-.15f, .10f, .10f), Triple(-.80f, .10f, .10f), Triple(-1f, .075f, .075f), Triple(-.97f, .06f, .06f), Triple(-.97f, 0f, 0f))) { if (it >= 4) 4 else if (it == 1) 0 else 3 }
                tubo(-.05f, .60f * l, 6, listOf(Triple(.42f, .015f, .015f), Triple(-.10f, .022f, .022f), Triple(-.45f, .035f, .035f), Triple(-.45f, 0f, 0f))) { 3 }
            }
            placa(1, V(0f, 0f, .016f), V(-.40f, .12f, 0f), V(-.80f, .42f, 0f), V(-.98f, .42f, 0f), V(-.86f, .08f, 0f))
            return ByteBuffer.allocateDirect(d.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().put(d.toFloatArray()).apply { flip() }
        }
    }
}
