package app.lectorlive.nucleo

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sign
import kotlin.math.sqrt
import kotlin.math.tanh

enum class Efecto(val nombre: String) { NINGUNO("Ninguno"), ROBOT("Robot"), MONSTRUO("Monstruo"), ECO("Eco"), RADIO("Radio") }

/** Cómo suena la voz: [tono] bajo es gruesa y alto es aguda; [suavidad] le quita el filo. */
data class Timbre(val tono: Float = 1f, val suavidad: Float = 0f, val efecto: Efecto = Efecto.NINGUNO) {
    /** Hay voces que ya son graves o se entienden menos: con [flexion] menor que 1 el tono se mueve menos. */
    fun para(flexion: Float) = if (flexion == 1f) this else copy(tono = 1 + (tono - 1) * flexion)

    /** Cambiar el tono estira el audio: se pide más rápido o más lento para que dure lo mismo. */
    fun velocidad(v: Float) = (v / tono).coerceIn(.33f, 3.2f)

    fun moldear(a: FloatArray, hercios: Int): FloatArray {
        if (this == Timbre() || a.isEmpty()) return a
        var s = a
        // Lo que al subir el tono ya no cabe en el sonido se quita antes: si no, silba.
        if (tono > 1.01f) s = filtrar(s, .45f * hercios / tono, hercios)
        if (tono != 1f) s = FloatArray((s.size / tono).toInt()) { i -> entre(s, i * tono) }
        if (suavidad > 0f) s = filtrar(s, 6_000f * (1_700f / 6_000f).pow(suavidad), hercios)
        return when (efecto) {
            Efecto.NINGUNO -> s
            Efecto.ROBOT -> volver(s, hercios, .0085f, .6f, .03f).also { for (i in it.indices) it[i] = (it[i] * .62f * (.72f + .28f * sign(onda(58, hercios, i)))).coerceIn(-1f, 1f) }
            Efecto.MONSTRUO -> FloatArray(s.size) { i -> .8f * tanh(2.4f * s[i] * (.62f + .55f * onda(36, hercios, i))) }
            Efecto.RADIO -> filtrar(filtrar(filtrar(s, 650f, hercios, true), 650f, hercios, true), 2_600f, hercios).also { for (i in it.indices) it[i] = .75f * tanh(7 * it[i]) }
            Efecto.ECO -> volver(s, hercios, .19f, .5f, .8f).also { for (i in it.indices) it[i] = (it[i] * .8f).coerceIn(-1f, 1f) }
        }
    }

    private fun onda(f: Int, hercios: Int, i: Int) = sin(2 * PI * f * i / hercios).toFloat()

    /** Lo que ya sonó vuelve cada [cada] segundos, más bajo. [cola]: segundos de más al final. */
    private fun volver(s: FloatArray, hercios: Int, cada: Float, fuerza: Float, cola: Float): FloatArray {
        val k = (hercios * cada).toInt()
        val y = FloatArray(s.size + (hercios * cola).toInt())
        for (i in y.indices) y[i] = s.getOrElse(i) { 0f } + if (i >= k) fuerza * y[i - k] else 0f
        return y
    }

    private fun entre(s: FloatArray, x: Float): Float {
        val i = x.toInt(); val t = x - i
        val b = s[i.coerceAtMost(s.size - 1)]; val a = s.getOrElse(i - 1) { b }; val c = s.getOrElse(i + 1) { b }; val d = s.getOrElse(i + 2) { c }
        return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    }

    private fun filtrar(s: FloatArray, corte: Float, hercios: Int, alto: Boolean = false): FloatArray {
        val w = 2 * PI * corte.coerceAtMost(.45f * hercios) / hercios
        val al = sin(w) / sqrt(2.0); val n = 1 + al
        val m = if (alto) -2 else 2; val b = (if (alto) 1 + cos(w) else 1 - cos(w)) / 2 / n; val a1 = -2 * cos(w) / n; val a2 = (1 - al) / n
        var x1 = 0.0; var x2 = 0.0; var y1 = 0.0; var y2 = 0.0
        return FloatArray(s.size) { i ->
            val x = s[i].toDouble(); val y = b * (x + m * x1 + x2) - a1 * y1 - a2 * y2
            x2 = x1; x1 = x; y2 = y1; y1 = y
            y.toFloat().coerceIn(-1f, 1f)
        }
    }

    companion object {
        val TONOS = .6f..1.7f
        /** Los mismos que en el iPhone. */
        val ESTILOS = listOf(
            "Normal" to Timbre(), "Suave" to Timbre(.95f, 1f), "Gruesa" to Timbre(.8f), "Gigante" to Timbre(.65f), "Monstruo" to Timbre(.72f, efecto = Efecto.MONSTRUO),
            "Aguda" to Timbre(1.25f), "Ardilla" to Timbre(1.6f), "Robot" to Timbre(efecto = Efecto.ROBOT), "Eco" to Timbre(efecto = Efecto.ECO), "Radio" to Timbre(efecto = Efecto.RADIO),
        )
    }
}
