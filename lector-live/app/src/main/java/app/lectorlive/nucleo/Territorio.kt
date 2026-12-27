package app.lectorlive.nucleo

import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/**
 * Quién es dueño de cada trozo del planeta.
 * Regla: mientras quede sitio libre solo se pinta sitio libre; sin sitio, se le quita a los demás.
 */
class Territorio(private val azar: Random = Random) {
    /** 0 = libre; si no, el número del color. Por filas, del polo norte al sur. */
    val dueno = ByteArray(ANCHO * ALTO)
    private val dir = FloatArray(dueno.size * 3)
    private val irregular = FloatArray(dueno.size)
    private val peso = DoubleArray(ALTO)
    private val area = DoubleArray(128)
    private val total: Double

    init {
        val ondas = List(6) { i ->
            val f = 6f * (1 shl i / 2)
            floatArrayOf(azar.nextFloat() * f - f / 2, azar.nextFloat() * f - f / 2, azar.nextFloat() * f - f / 2, azar.nextFloat() * 6f, .13f / (1 + i / 2))
        }
        for (y in 0 until ALTO) {
            val lat = PI * (.5 - (y + .5) / ALTO)
            peso[y] = cos(lat)
            for (x in 0 until ANCHO) {
                val lon = 2 * PI * ((x + .5) / ANCHO - .5)
                val i = y * ANCHO + x
                val dx = (cos(lat) * sin(lon)).toFloat(); val dy = sin(lat).toFloat(); val dz = (cos(lat) * cos(lon)).toFloat()
                dir[i * 3] = dx; dir[i * 3 + 1] = dy; dir[i * 3 + 2] = dz
                var n = 1f
                for (o in ondas) n += o[4] * sin((o[0] * dx + o[1] * dy + o[2] * dz) * 2f + o[3])
                irregular[i] = n
            }
        }
        total = peso.sum() * ANCHO
        area[0] = total
    }

    /** Parte del planeta, de 0 a 1. El color 0 es lo que queda libre. */
    fun parte(color: Int): Float = (area[color] / total).toFloat().coerceIn(0f, 1f)

    /** Hacia dónde está una celda desde el centro del planeta. */
    fun direccion(celda: Int) = floatArrayOf(dir[celda * 3], dir[celda * 3 + 1], dir[celda * 3 + 2])

    /**
     * Pinta [cuanto] (parte del planeta) y devuelve las celdas en el orden en que se extiende la mancha.
     * [cara] es hacia dónde mira la cámara, para que la mancha caiga donde se ve si allí hay sitio.
     */
    fun pintar(color: Int, cuanto: Float, cara: FloatArray? = null): IntArray {
        require(color in 1..127)
        val meta = minOf(cuanto.toDouble(), 1.0) * total
        val libres = if (area[0] > MINIMO) extender(color, meta, cara) { it == LIBRE } else IntArray(0)
        val falta = meta - libres.sumOf { peso[it / ANCHO] }
        // Un resto menor que una celda no justifica invadir a nadie.
        if (falta <= 1 || area[color] > total - MINIMO) return libres
        return libres + extender(color, falta, cara) { it != LIBRE && it != color.toByte() }
    }

    private inline fun extender(color: Int, meta: Double, cara: FloatArray?, vale: (Byte) -> Boolean): IntArray {
        val semilla = semilla(color, cara, vale)
        if (semilla < 0) return IntArray(0)
        val sx = dir[semilla * 3]; val sy = dir[semilla * 3 + 1]; val sz = dir[semilla * 3 + 2]
        // Ordena por distancia con borde irregular (por cubetas: son 131 000 celdas).
        val cubeta = ShortArray(dueno.size)
        val inicio = IntArray(CUBETAS + 1)
        for (i in dueno.indices) {
            if (!vale(dueno[i])) { cubeta[i] = -1; continue }
            val punto = dir[i * 3] * sx + dir[i * 3 + 1] * sy + dir[i * 3 + 2] * sz
            val c = (sqrt(maxOf(0f, 2f - 2f * punto)) * irregular[i] * (CUBETAS / 3.2f)).toInt().coerceIn(0, CUBETAS - 1)
            cubeta[i] = c.toShort()
            inicio[c + 1]++
        }
        for (c in 0 until CUBETAS) inicio[c + 1] += inicio[c]
        val orden = IntArray(inicio[CUBETAS])
        for (i in dueno.indices) if (cubeta[i] >= 0) orden[inicio[cubeta[i].toInt()]++] = i
        var hecho = 0.0
        var n = 0
        while (n < orden.size && hecho < meta) {
            val i = orden[n++]
            val p = peso[i / ANCHO]
            area[dueno[i].toInt()] -= p
            area[color] += p
            dueno[i] = color.toByte()
            hecho += p
        }
        return orden.copyOf(n)
    }

    /** Dónde cae: en el hueco más despejado o, si se invade, pegado al terreno propio. */
    private inline fun semilla(color: Int, cara: FloatArray?, vale: (Byte) -> Boolean): Int {
        var mejor = -1
        var nota = -1
        for (intento in 0 until 400) {
            val y = ((.5 - asin(azar.nextDouble() * 2 - 1) / PI) * ALTO).toInt().coerceIn(0, ALTO - 1)
            val i = y * ANCHO + azar.nextInt(ANCHO)
            if (!vale(dueno[i])) continue
            var puntos = 0
            for (v in 0 until 8) {
                val a = v * PI / 4
                val x2 = Math.floorMod(i % ANCHO + (cos(a) * 14 / maxOf(peso[y], .1)).toInt(), ANCHO)
                val d = dueno[(y + (sin(a) * 14).toInt()).coerceIn(0, ALTO - 1) * ANCHO + x2]
                if (if (dueno[i] == LIBRE) d == LIBRE else d == color.toByte()) puntos++
            }
            // Al invadir basta tocar la frontera; estar casi rodeado no da más ventaja.
            if (dueno[i] != LIBRE) puntos = minOf(puntos, 3)
            if (cara != null && dir[i * 3] * cara[0] + dir[i * 3 + 1] * cara[1] + dir[i * 3 + 2] * cara[2] > .45f) puntos += 6
            if (puntos > nota) { nota = puntos; mejor = i }
        }
        if (mejor >= 0) return mejor
        // Quedan muy pocas: búscalas una a una.
        for (i in dueno.indices) if (vale(dueno[i])) return i
        return -1
    }

    companion object {
        const val ANCHO = 512
        const val ALTO = 256
        private const val CUBETAS = 4096
        private const val LIBRE: Byte = 0
        /** Menos que la celda más pequeña: absorbe el redondeo de las sumas. */
        private const val MINIMO = 1e-6
    }
}
