package app.lectorlive.nucleo

import kotlin.math.PI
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
    /** Contorno del país, de [BORDE] píxeles de ancho. */
    internal val borde = BooleanArray(mapa.size)
    /** Distancia del centro al punto más lejano, en medios lados: sirve para que quepa entero en su sitio. */
    internal val alcance: Float

    init {
        var lejos = 0f
        for (y in 0 until LADO) for (x in 0 until LADO) {
            if (!dentro(x, y)) continue
            borde[y * LADO + x] = (-BORDE..BORDE).any { !dentro(x + it, y) || !dentro(x, y + it) }
            val dx = (x + .5f) / LADO * 2 - 1; val dy = (y + .5f) / LADO * 2 - 1
            lejos = max(lejos, dx * dx + dy * dy)
        }
        alcance = max(.1f, sqrt(lejos))
    }

    internal fun dentro(x: Int, y: Int) = x in 0 until LADO && y in 0 until LADO && mapa[y * LADO + x] ushr 24 > 127

    companion object {
        const val LADO = 256
        const val BORDE = 2
    }
}

/**
 * La luna se reparte en sitios. Cada equipo llena la silueta de su país de abajo arriba; al completarla
 * el sitio entero toma su color y empieza otra. Sin sitios libres, se dibuja encima de los rivales.
 */
class Luna(private val paises: List<Pais>, private val azar: Random = Random) : Mundo {
    private class Sitio(val centro: FloatArray) {
        var celdas = IntArray(0)
        /** Radio del círculo que cabe en el sitio. */
        var radio = 0f
        var dueno = 0
        /** Quien está dibujando ahora, 0 si nadie, y cuánto lleva. */
        var pintor = 0
        var lleno = 0f
        /** Interior de la silueta, de abajo arriba. */
        var silueta = IntArray(0)
    }

    override val ancho = ANCHO
    override val alto = ALTO
    override val pintura = IntArray(ANCHO * ALTO)

    private val sitios = List(SITIOS) { i ->
        val y = 1f - (2 * i + 1f) / SITIOS
        val r = sqrt(1 - y * y); val a = (i * PI * (3 - sqrt(5.0))).toFloat()
        Sitio(floatArrayOf(r * cos(a), y, r * sin(a)))
    }

    init {
        for (s in sitios) s.radio = sitios.filter { it !== s }.minOf { o ->
            sqrt((0..2).sumOf { ((s.centro[it] - o.centro[it]) * (s.centro[it] - o.centro[it])).toDouble() }).toFloat()
        } / 2
        val cerca = ByteArray(pintura.size)
        val cuenta = IntArray(SITIOS)
        val p = FloatArray(3)
        for (i in cerca.indices) {
            direccion(i, p)
            var mejor = 0; var nota = -2f
            for (s in 0 until SITIOS) {
                val c = sitios[s].centro
                val d = p[0] * c[0] + p[1] * c[1] + p[2] * c[2]
                if (d > nota) { nota = d; mejor = s }
            }
            cerca[i] = mejor.toByte(); cuenta[mejor]++
        }
        sitios.forEachIndexed { s, sitio -> sitio.celdas = IntArray(cuenta[s]) }
        for (i in cerca.indices.reversed()) { val s = cerca[i].toInt(); sitios[s].celdas[--cuenta[s]] = i }
    }

    override fun parte(equipo: Int): Float {
        var suma = 0f
        for (s in sitios) {
            if (s.pintor == equipo) suma += s.lleno
            if (s.dueno == equipo) suma += if (s.pintor == 0) 1f else 1f - s.lleno
        }
        return suma / SITIOS
    }

    override fun golpear(equipo: Int, cuanto: Float, cara: FloatArray?): Golpe? {
        val pais = paises[equipo - 1]
        var resto = cuanto * SITIOS
        val celdas = ArrayList<IntArray>(); val colores = ArrayList<IntArray>()
        var hacia: FloatArray? = null
        fun pinta(c: IntArray, color: (Int) -> Int) {
            val nuevos = IntArray(c.size) { color(c[it]) }
            for (i in c.indices) pintura[c[i]] = nuevos[i]
            celdas += c; colores += nuevos
        }
        while (resto > .001f) {
            val s = sitios.find { it.pintor == equipo } ?: elegir(equipo, cara)?.also { nuevo ->
                // El país entero se reconoce desde el primer golpe: contorno blanco y su sombra por llenar.
                nuevo.pintor = equipo; nuevo.lleno = 0f
                val m = Muestra(nuevo, pais)
                val contorno = nuevo.celdas.filter { val i = m.pixel(it); i >= 0 && pais.borde[i] }.toIntArray()
                nuevo.silueta = interior(nuevo, m, pais)
                pinta(nuevo.silueta) { oscurecer(pais.color, .22f, 205) }
                pinta(contorno) { -1 }
            } ?: break
            if (hacia == null) hacia = s.centro
            val antes = (s.lleno * s.silueta.size).toInt()
            val pone = minOf(resto, 1f - s.lleno)
            s.lleno += pone; resto -= pone
            val completo = s.lleno > .9995f
            val m = Muestra(s, pais)
            pinta(s.silueta.copyOfRange(antes, if (completo) s.silueta.size else (s.lleno * s.silueta.size).toInt())) { (pais.mapa[m.pixel(it)] shl 8) or 0xFF }
            if (completo) {
                val fuera = oscurecer(pais.color, .55f, 255)
                pinta(s.celdas.filter { val i = m.pixel(it); i < 0 || pais.mapa[i] ushr 24 <= 127 }.toIntArray()) { fuera }
                s.dueno = equipo; s.pintor = 0; s.lleno = 0f; s.silueta = IntArray(0)
            }
        }
        return Golpe(unir(celdas), unir(colores), hacia ?: return null)
    }

    /** Elige dónde dibujar: primero lo libre; si no queda, encima de un rival. Prefiere lo que se está viendo. */
    private fun elegir(equipo: Int, cara: FloatArray?): Sitio? {
        val quietos = sitios.filter { it.pintor == 0 && it.dueno != equipo }
        // Lo último, un sitio que otro dejó a medias: si no, nadie podría completar la luna.
        return quietos.filter { it.dueno == 0 }.ifEmpty { quietos }.ifEmpty { sitios.filter { it.pintor != 0 } }.maxByOrNull {
            (if (cara == null) 0f else cara[0] * it.centro[0] + cara[1] * it.centro[1] + cara[2] * it.centro[2]) + azar.nextFloat() * .35f
        }
    }

    /** Celdas de dentro del contorno, de abajo arriba con un oleaje suave. */
    private fun interior(s: Sitio, m: Muestra, pais: Pais): IntArray {
        val orden = LongArray(s.celdas.size); var n = 0
        for (c in s.celdas) {
            val i = m.pixel(c)
            if (i < 0 || pais.mapa[i] ushr 24 <= 127 || pais.borde[i]) continue
            val altura = m.v + .015f * sin(m.u * 34f)
            orden[n++] = (((altura + 2f) * 1e6f).toLong() shl 32) or c.toLong()
        }
        java.util.Arrays.sort(orden, 0, n)
        return IntArray(n) { orden[it].toInt() }
    }

    /** Pasa de celdas de la luna a la imagen del país, puesta plana sobre su sitio con el norte arriba. */
    private inner class Muestra(s: Sitio, pais: Pais) {
        private val c = s.centro
        private val talla = s.radio * .97f / pais.alcance
        private val n = max(1e-4f, sqrt(c[0] * c[0] + c[2] * c[2]))
        private val e = floatArrayOf(c[2] / n, 0f, -c[0] / n)
        private val a = floatArrayOf(c[1] * e[2], c[2] * e[0] - c[0] * e[2], -c[1] * e[0])
        private val p = FloatArray(3)
        var u = 0f; private set
        var v = 0f; private set

        fun pixel(celda: Int): Int {
            direccion(celda, p)
            u = (p[0] * e[0] + p[2] * e[2]) / talla
            v = (p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) / talla
            if (u <= -1 || u >= 1 || v <= -1 || v >= 1) return -1
            return ((.5f - v * .5f) * Pais.LADO).toInt().coerceIn(0, Pais.LADO - 1) * Pais.LADO + ((u * .5f + .5f) * Pais.LADO).toInt().coerceIn(0, Pais.LADO - 1)
        }
    }

    private fun direccion(celda: Int, p: FloatArray) {
        val y = celda / ANCHO; val x = celda % ANCHO
        p[0] = COS_LAT[y] * SEN_LON[x]; p[1] = SEN_LAT[y]; p[2] = COS_LAT[y] * COS_LON[x]
    }

    companion object {
        const val SITIOS = 24
        private const val ANCHO = 2048
        private const val ALTO = 1024
        private val SEN_LAT = FloatArray(ALTO) { sin(PI * (.5 - (it + .5) / ALTO)).toFloat() }
        private val COS_LAT = FloatArray(ALTO) { cos(PI * (.5 - (it + .5) / ALTO)).toFloat() }
        private val SEN_LON = FloatArray(ANCHO) { sin(2 * PI * ((it + .5) / ANCHO - .5)).toFloat() }
        private val COS_LON = FloatArray(ANCHO) { cos(2 * PI * ((it + .5) / ANCHO - .5)).toFloat() }

        private fun oscurecer(rgba: Int, k: Float, alfa: Int): Int {
            val m = k * alfa / 255f
            return (((rgba ushr 24) * m).toInt() shl 24) or (((rgba shr 16 and 255) * m).toInt() shl 16) or
                (((rgba shr 8 and 255) * m).toInt() shl 8) or alfa
        }

        private fun unir(partes: List<IntArray>): IntArray {
            val todo = IntArray(partes.sumOf { it.size }); var n = 0
            for (p in partes) { p.copyInto(todo, n); n += p.size }
            return todo
        }
    }
}
