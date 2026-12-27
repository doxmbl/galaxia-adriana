package app.lectorlive.nucleo

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/** Lo que cambia con un ataque: celdas en orden, su color nuevo y hacia dónde mirar para verlo. */
class Golpe(val celdas: IntArray, val colores: IntArray, val hacia: FloatArray)

/** Una esfera que los equipos se reparten. Los equipos van del 1 en adelante. */
interface Mundo {
    val ancho: Int
    val alto: Int
    /** RGBA con el color ya multiplicado por el alfa; 0 = sin pintar. Por filas, del polo norte al sur. */
    val pintura: IntArray
    fun parte(equipo: Int): Float
    /** Pinta [cuanto] (de 0 a 1) para el equipo; null si ya lo tiene todo. [cara] es hacia dónde mira la cámara. */
    fun golpear(equipo: Int, cuanto: Float, cara: FloatArray?): Golpe?
}

class PlanetaColores(private val paleta: List<Int>, azar: Random = Random) : Mundo {
    private val territorio = Territorio(azar)
    override val ancho = Territorio.ANCHO
    override val alto = Territorio.ALTO
    override val pintura = IntArray(ancho * alto)
    override fun parte(equipo: Int) = territorio.parte(equipo)

    override fun golpear(equipo: Int, cuanto: Float, cara: FloatArray?): Golpe? {
        val celdas = territorio.pintar(equipo, cuanto, cara)
        if (celdas.isEmpty()) return null
        val color = paleta[equipo - 1]
        for (c in celdas) pintura[c] = color
        return Golpe(celdas, IntArray(celdas.size) { color }, territorio.direccion(celdas[0]))
    }
}

/** [mapa] es la silueta con la bandera, [LADO]×[LADO] en ARGB; transparente fuera del país. */
class Pais(val color: Int, val mapa: IntArray) {
    /** Puntos repartidos por dentro, para probar si cabe: x, y, x, y… de -1 a 1, con el norte arriba. */
    internal val dentro: FloatArray
    /** Puntos justo por fuera del contorno, para saber cuánto toca a sus vecinos. */
    internal val roce: FloatArray
    /** Distancia del centro al punto más lejano. */
    internal val alcance: Float
    /** Medida con la que el país ocupa [AREA] de la esfera, sin pasarse de largo. */
    internal val talla: Float

    init {
        val d = ArrayList<Float>(); val r = ArrayList<Float>()
        var lejos = 0f; var cuantos = 0
        for (y in 0 until LADO) for (x in 0 until LADO) {
            val u = (x + .5f) / LADO * 2 - 1; val v = 1 - (y + .5f) / LADO * 2
            if (esta(x, y)) {
                cuantos++
                lejos = max(lejos, u * u + v * v)
                val orilla = !esta(x - 2, y) || !esta(x + 2, y) || !esta(x, y - 2) || !esta(x, y + 2)
                if ((x % 9 == 4 && y % 9 == 4) || (orilla && (x * 7 + y * 13) % 11 == 0)) { d += u; d += v }
            } else if ((x + y * 3) % 7 == 0 && cerca(x, y, 9) && !cerca(x, y, 5)) { r += u; r += v }
        }
        // Barajados: si no cabe, se nota en los primeros.
        fun barajar(l: List<Float>) = l.chunked(2).shuffled(Random(1)).flatten().toFloatArray()
        dentro = barajar(d); roce = barajar(r)
        alcance = max(.1f, sqrt(lejos))
        talla = minOf(sqrt(AREA * LADO * LADO / (4 * max(1, cuantos))), .62f / alcance)
    }

    private fun esta(x: Int, y: Int) = x in 0 until LADO && y in 0 until LADO && mapa[y * LADO + x] ushr 24 > 127
    private fun cerca(x: Int, y: Int, d: Int) = esta(x - d, y) || esta(x + d, y) || esta(x, y - d) || esta(x, y + d) ||
        (d * 7 / 10).let { k -> esta(x - k, y - k) || esta(x + k, y - k) || esta(x - k, y + k) || esta(x + k, y + k) }

    companion object {
        const val LADO = 256
        /** En estereorradianes: la luna entera son 12,6. */
        private const val AREA = .55f
    }
}

/**
 * La luna es un rompecabezas de países. Cada equipo llena la silueta del suyo de abajo arriba; al completarla
 * busca dónde encajar otra, pegada a las que ya hay y tan grande como quepa. Las rendijas entre países toman
 * el color del último en llegar, así que no queda luna a la vista. Sin sitio libre, se encaja sobre los rivales.
 */
class Luna(private val paises: List<Pais>, private val azar: Random = Random) : Mundo {
    /** Un país a medio pintar. [celdas] en orden: primero la bandera y luego las juntas. */
    private class Obra(val equipo: Int, val hacia: FloatArray, val celdas: IntArray, val colores: IntArray, val fondo: IntArray, val colorFondo: IntArray) {
        var hechas = 0
    }

    /** Un sitio posible en la esfera: centro, giro y tamaño. */
    private class Puesto(val c: FloatArray, val giro: Float, val talla: Float) {
        private val n = max(1e-4f, sqrt(c[0] * c[0] + c[2] * c[2]))
        private val co = cos(giro); private val se = sin(giro)
        private val e0 = floatArrayOf(c[2] / n, 0f, -c[0] / n)
        private val a0 = floatArrayOf(c[1] * e0[2], c[2] * e0[0] - c[0] * e0[2], -c[1] * e0[0])
        val e = FloatArray(3) { e0[it] * co + a0[it] * se }
        val a = FloatArray(3) { a0[it] * co - e0[it] * se }

        fun celda(u: Float, v: Float): Int {
            val x = u * talla; val y = v * talla
            val w = sqrt(max(0f, 1 - x * x - y * y))
            return celda(c[0] * w + e[0] * x + a[0] * y, c[1] * w + e[1] * x + a[1] * y, c[2] * w + e[2] * x + a[2] * y)
        }
    }

    override val ancho = ANCHO
    override val alto = ALTO
    override val pintura = IntArray(ANCHO * ALTO)
    private val dueno = ByteArray(ANCHO * ALTO)
    /** Quién tiene apartada cada celda para el país que está pintando. */
    private val reserva = ByteArray(ANCHO * ALTO)
    /** De uso interno: posición de cada celda en la lista que se esté armando, -1 fuera de ella. */
    private val indice = IntArray(ANCHO * ALTO) { -1 }
    private val suma = DoubleArray(paises.size + 1)
    private val obras = arrayOfNulls<Obra>(paises.size + 1)
    /** Equipos para los que ya se vio que no cabe ningún país más, en lo libre y sobre los rivales. */
    private val lleno = Array(2) { BooleanArray(paises.size + 1) }

    init { suma[0] = TOTAL }

    override fun parte(equipo: Int) = (suma[equipo] / TOTAL).toFloat()

    override fun golpear(equipo: Int, cuanto: Float, cara: FloatArray?): Golpe? {
        var resto = cuanto * TOTAL
        val celdas = Lista(); val colores = Lista()
        fun pinta(c: Int, color: Int) { pintura[c] = color; celdas.pon(c); colores.pon(color) }
        var hacia: FloatArray? = null
        while (resto > 0) {
            val o = obras[equipo] ?: (nueva(equipo, cara, ::pinta) ?: break).also { n ->
                obras[equipo] = n
                for (c in n.celdas) reserva[c] = equipo.toByte()
                // El país entero se reconoce desde el primer golpe: contorno blanco y su sombra por llenar.
                for (i in n.fondo.indices) pinta(n.fondo[i], n.colorFondo[i])
            }
            if (hacia == null) hacia = o.hacia
            while (resto > 0 && o.hechas < o.celdas.size) {
                val c = o.celdas[o.hechas]
                val area = AREA_FILA[c / ANCHO]
                suma[dueno[c].toInt()] -= area; suma[equipo] += area
                dueno[c] = equipo.toByte(); reserva[c] = 0
                resto -= area
                pinta(c, o.colores[o.hechas++])
            }
            if (o.hechas == o.celdas.size) obras[equipo] = null
            for (e in lleno[1].indices) if (e != equipo) lleno[1][e] = false
        }
        return Golpe(celdas.lista(), colores.lista(), hacia ?: return null)
    }

    private fun nueva(equipo: Int, cara: FloatArray?, pinta: (Int, Int) -> Unit): Obra? {
        for (vuelta in 0..1) {
            for (rivales in 0..1) {
                if (rivales == 0 && suma[0] < 1e-6 * TOTAL) continue
                if (!lleno[rivales][equipo]) {
                    encajar(equipo, rivales == 1, cara)?.let { return it }
                    lleno[rivales][equipo] = true
                }
                crecer(equipo, rivales == 1)?.let { return it }
            }
            // Lo último, lo que otros dejaron a medias: si no, nadie podría completar la luna.
            if (vuelta == 1 || obras.all { it == null }) return null
            for (e in obras.indices) obras[e]?.let { o ->
                for (i in o.hechas until o.celdas.size) {
                    val c = o.celdas[i]
                    reserva[c] = 0
                    pinta(c, dueno[c].toInt().let { if (it == 0) 0 else oscurecer(paises[it - 1].color, JUNTA, 255) })
                }
                obras[e] = null
            }
            lleno.forEach { it.fill(false) }
        }
        return null
    }

    private fun disponible(c: Int, equipo: Int, rivales: Boolean) =
        reserva[c].toInt() == 0 && (if (rivales) dueno[c].toInt() != equipo else dueno[c].toInt() == 0)

    /** El país más grande que quepa. A igual tamaño, donde más toque a los de al lado y, si se puede, a la vista. */
    private fun encajar(equipo: Int, rivales: Boolean, cara: FloatArray?): Obra? {
        val pais = paises[equipo - 1]
        val vuelta = azar.nextFloat() * 6.283f
        val centros = (0 until CENTROS).map { i ->
            val y = 1f - (2 * i + 1f) / CENTROS
            val r = sqrt(1 - y * y); val g = (i * PI * (3 - sqrt(5.0))).toFloat() + vuelta
            floatArrayOf(r * cos(g), y, r * sin(g))
        }.filter { disponible(celda(it[0], it[1], it[2]), equipo, rivales) }

        fun nota(p: Puesto): Float {
            val d = pais.dentro
            var fallas = d.size / 2 / 40
            for (i in d.indices step 2) if (!disponible(p.celda(d[i], d[i + 1]), equipo, rivales) && --fallas < 0) return -9f
            var toca = 0
            for (i in pais.roce.indices step 2) if (!disponible(p.celda(pais.roce[i], pais.roce[i + 1]), equipo, rivales)) toca++
            return toca * 2f / max(1, pais.roce.size / 2) - abs(p.giro) * .35f +
                (if (cara == null) 0f else .3f * (cara[0] * p.c[0] + cara[1] * p.c[1] + cara[2] * p.c[2]))
        }

        for (escala in ESCALAS) {
            val talla = pais.talla * escala
            if (talla * pais.alcance < .06f) break
            var mejor: Puesto? = null; var alta = -5f
            // Los grandes no necesitan probar en tantos sitios.
            for (i in centros.indices step (if (escala > .6f) 4 else if (escala > .3f) 2 else 1)) for (giro in GIROS) {
                val c = centros[i]
                val p = Puesto(c, giro, talla)
                val n = nota(p)
                if (n > alta) { alta = n; mejor = p }
            }
            var puesto = mejor ?: continue
            // Lo arrima a sus vecinos a base de empujoncitos.
            var paso = talla * .25f
            repeat(160) {
                fun f() = (azar.nextFloat() - .5f) * 2 * paso
                val x = f(); val y = f()
                val c = FloatArray(3) { puesto.c[it] + puesto.e[it] * x + puesto.a[it] * y }
                val l = sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2])
                for (i in 0..2) c[i] /= l
                val p = Puesto(c, (puesto.giro + (azar.nextFloat() - .5f) * .2f).coerceIn(-.6f, .6f), talla)
                val n = nota(p)
                if (n > alta) { alta = n; puesto = p }
                paso *= .985f
            }
            return armar(equipo, pais, puesto, rivales)
        }
        return null
    }

    private fun armar(equipo: Int, pais: Pais, puesto: Puesto, rivales: Boolean): Obra {
        val c = puesto.c; val talla = puesto.talla
        val radio = talla * pais.alcance * 1.02f
        val minimo = sqrt(max(0f, 1 - radio * radio))
        val silueta = Lista(); val pixel = Lista(); val alturas = Lista()
        val p = FloatArray(3)
        for (y in 0 until ALTO) {
            if (abs(asin(c[1]) - asin(SEN_LAT[y])) > asin(radio) + .01f) continue
            for (x in 0 until ANCHO) {
                val i = y * ANCHO + x
                direccion(i, p)
                if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] < minimo) continue
                val e = puesto.e; val a = puesto.a
                val u = (p[0] * e[0] + p[1] * e[1] + p[2] * e[2]) / talla
                val v = (p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) / talla
                if (u <= -1 || u >= 1 || v <= -1 || v >= 1) continue
                val k = ((.5f - v * .5f) * Pais.LADO).toInt().coerceIn(0, Pais.LADO - 1) * Pais.LADO + ((u * .5f + .5f) * Pais.LADO).toInt().coerceIn(0, Pais.LADO - 1)
                if (pais.mapa[k] ushr 24 <= 127 || !disponible(i, equipo, rivales)) continue
                indice[i] = silueta.n
                silueta.pon(i); pixel.pon(k); alturas.pon(((v + .015f * sin(u * 34f) + 2f) * 1e6f).toInt())
            }
        }
        val grosor = if (radio > .2f) 2 else 1
        val orilla = BooleanArray(silueta.n) { n ->
            val i = silueta[n]; val y = i / ANCHO; val x = i % ANCHO
            // Hacia los polos las celdas se estrechan: el contorno cuenta más para medir lo mismo.
            val dx = (grosor / max(.02f, COS_LAT[y]) + .5f).toInt()
            indice[y * ANCHO + (x + dx) % ANCHO] < 0 || indice[y * ANCHO + (x - dx + ANCHO) % ANCHO] < 0 ||
                y < grosor || y >= ALTO - grosor || indice[i - grosor * ANCHO] < 0 || indice[i + grosor * ANCHO] < 0
        }
        val junta = junta(silueta, equipo, rivales)
        for (n in 0 until silueta.n) indice[silueta[n]] = -1

        val orden = LongArray(silueta.n) { (alturas[it].toLong() shl 32) or it.toLong() }.also { it.sort() }
        val celdas = IntArray(silueta.n + junta.size); val colores = IntArray(celdas.size)
        for ((k, o) in orden.withIndex()) {
            val n = o.toInt()
            celdas[k] = silueta[n]
            colores[k] = if (orilla[n]) -1 else (pais.mapa[pixel[n]] shl 8) or 0xFF
        }
        junta.copyInto(celdas, silueta.n)
        colores.fill(oscurecer(pais.color, JUNTA, 255), silueta.n)
        val sombra = oscurecer(pais.color, .22f, 205)
        return Obra(equipo, c, celdas, colores, silueta.lista(), IntArray(silueta.n) { if (orilla[it]) -1 else sombra })
    }

    /** Rendijas entre este país y los de al lado: celdas por las que se pasa de uno a otro en menos de [RENDIJA]. */
    private fun junta(silueta: Lista, equipo: Int, rivales: Boolean): IntArray {
        val vistas = Lista(); val origen = Lista(); val lejos = Lista()
        val p = FloatArray(3); val q = FloatArray(3)
        fun distancia(a: Int, b: Int): Float {
            direccion(a, p); direccion(b, q)
            return sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]) + (p[2] - q[2]) * (p[2] - q[2]))
        }
        val base = silueta.n
        fun ver(c: Int, de: Int) {
            if (indice[c] >= 0 || !disponible(c, equipo, rivales)) return
            if (distancia(c, de) > RENDIJA) return
            indice[c] = base + vistas.n
            vistas.pon(c); origen.pon(de)
        }
        for (n in 0 until silueta.n) vecinas(silueta[n]) { ver(it, silueta[n]) }
        var i = 0
        while (i < vistas.n) { val o = origen[i]; vecinas(vistas[i]) { ver(it, o) }; i++ }
        // De vuelta desde los vecinos.
        val otro = IntArray(vistas.n) { -1 }
        for (n in 0 until vistas.n) {
            var toca = -1
            vecinas(vistas[n]) { if (indice[it] < 0 && !disponible(it, equipo, rivales)) toca = it }
            if (toca >= 0) { otro[n] = toca; lejos.pon(n) }
        }
        i = 0
        while (i < lejos.n) {
            val n = lejos[i++]
            vecinas(vistas[n]) { c ->
                val k = indice[c] - base
                if (k >= 0 && otro[k] < 0 && distancia(c, otro[n]) < RENDIJA) { otro[k] = otro[n]; lejos.pon(k) }
            }
        }
        val sale = Lista()
        for (n in 0 until vistas.n) if (otro[n] >= 0 && distancia(vistas[n], origen[n]) + distancia(vistas[n], otro[n]) < RENDIJA) sale.pon(vistas[n])
        for (n in 0 until vistas.n) indice[vistas[n]] = -1
        return sale.lista()
    }

    /** Donde ya no cabe un país, el color avanza desde lo propio y, si no hay nada propio al lado, desde cualquier hueco. */
    private fun crecer(equipo: Int, rivales: Boolean): Obra? {
        val celdas = Lista()
        var area = 0.0
        fun toma(c: Int) {
            if (area > TOTAL * .015 || indice[c] >= 0 || !disponible(c, equipo, rivales)) return
            indice[c] = 0; celdas.pon(c); area += AREA_FILA[c / ANCHO]
        }
        for (c in dueno.indices) if (dueno[c].toInt() == equipo) vecinas(c) { toma(it) }
        if (celdas.n == 0) {
            val desde = azar.nextInt(dueno.size)
            for (k in dueno.indices) { toma((k + desde) % dueno.size); if (celdas.n > 0) break }
        }
        var i = 0
        while (i < celdas.n) vecinas(celdas[i++]) { toma(it) }
        if (celdas.n == 0) return null
        for (n in 0 until celdas.n) indice[celdas[n]] = -1
        val hacia = FloatArray(3).also { direccion(celdas[celdas.n / 2], it) }
        val color = oscurecer(paises[equipo - 1].color, JUNTA, 255)
        return Obra(equipo, hacia, celdas.lista(), IntArray(celdas.n) { color }, IntArray(0), IntArray(0))
    }

    /** Enteros que crecen sin envolverlos en objetos. */
    private class Lista {
        private var datos = IntArray(1024)
        var n = 0; private set
        fun pon(v: Int) { if (n == datos.size) datos = datos.copyOf(n * 2); datos[n++] = v }
        operator fun get(i: Int) = datos[i]
        fun lista(): IntArray = datos.copyOf(n)
    }

    companion object {
        private const val ANCHO = 2048
        private const val ALTO = 1024
        private const val CENTROS = 2200
        /** Hueco más ancho que se rellena entre dos países, en radios de la luna. */
        private const val RENDIJA = .085f
        /** Brillo del color entre países: algo más oscuro que las banderas para que destaquen. */
        private const val JUNTA = .72f
        private val ESCALAS = floatArrayOf(1f, .84f, .7f, .58f, .48f, .39f, .32f, .26f, .21f, .17f)
        private val GIROS = floatArrayOf(0f, -.22f, .22f, -.45f, .45f)
        private val SEN_LAT = FloatArray(ALTO) { sin(PI * (.5 - (it + .5) / ALTO)).toFloat() }
        private val COS_LAT = FloatArray(ALTO) { cos(PI * (.5 - (it + .5) / ALTO)).toFloat() }
        private val SEN_LON = FloatArray(ANCHO) { sin(2 * PI * ((it + .5) / ANCHO - .5)).toFloat() }
        private val COS_LON = FloatArray(ANCHO) { cos(2 * PI * ((it + .5) / ANCHO - .5)).toFloat() }
        private val AREA_FILA = DoubleArray(ALTO) { COS_LAT[it].toDouble() }
        private val TOTAL = AREA_FILA.sum() * ANCHO

        private fun direccion(celda: Int, p: FloatArray) {
            val y = celda / ANCHO; val x = celda % ANCHO
            p[0] = COS_LAT[y] * SEN_LON[x]; p[1] = SEN_LAT[y]; p[2] = COS_LAT[y] * COS_LON[x]
        }

        private fun celda(x: Float, y: Float, z: Float): Int {
            val columna = ((atan2(x, z) / (2 * PI.toFloat()) + .5f) * ANCHO).toInt().coerceIn(0, ANCHO - 1)
            val fila = ((.5f - asin(y.coerceIn(-1f, 1f)) / PI.toFloat()) * ALTO).toInt().coerceIn(0, ALTO - 1)
            return fila * ANCHO + columna
        }

        private inline fun vecinas(c: Int, f: (Int) -> Unit) {
            val y = c / ANCHO; val x = c % ANCHO
            f(if (x == ANCHO - 1) c - x else c + 1)
            f(if (x == 0) c + ANCHO - 1 else c - 1)
            if (y > 0) f(c - ANCHO)
            if (y < ALTO - 1) f(c + ANCHO)
        }

        private fun oscurecer(rgba: Int, k: Float, alfa: Int): Int {
            val m = k * alfa / 255f
            return (((rgba ushr 24) * m).toInt() shl 24) or (((rgba shr 16 and 255) * m).toInt() shl 16) or
                (((rgba shr 8 and 255) * m).toInt() shl 8) or alfa
        }
    }
}
