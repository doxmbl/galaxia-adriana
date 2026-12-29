package app.lectorlive.nucleo

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/** Cómo suena la voz: [tono] bajo es gruesa y alto es aguda; [suavidad] le quita el filo. */
data class Timbre(val tono: Float = 1f, val suavidad: Float = 0f) {
    /** Cambiar el tono estira el audio: se pide más rápido o más lento para que dure lo mismo. */
    fun velocidad(v: Float) = (v / tono).coerceIn(.33f, 3.2f)

    fun moldear(a: FloatArray, hercios: Int): FloatArray {
        if (this == Timbre() || a.isEmpty()) return a
        var s = a
        // Lo que al subir el tono ya no cabe en el sonido se quita antes: si no, silba.
        if (tono > 1.01f) s = filtrar(s, .45f * hercios / tono, hercios)
        if (tono != 1f) s = FloatArray((s.size / tono).toInt()) { i -> entre(s, i * tono) }
        if (suavidad > 0f) s = filtrar(s, 6_000f * (2_200f / 6_000f).pow(suavidad), hercios)
        return s
    }

    private fun entre(s: FloatArray, x: Float): Float {
        val i = x.toInt(); val t = x - i
        val b = s[i.coerceAtMost(s.size - 1)]; val a = s.getOrElse(i - 1) { b }; val c = s.getOrElse(i + 1) { b }; val d = s.getOrElse(i + 2) { c }
        return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    }

    private fun filtrar(s: FloatArray, corte: Float, hercios: Int): FloatArray {
        val w = 2 * PI * corte.coerceAtMost(.45f * hercios) / hercios
        val al = sin(w) / sqrt(2.0); val n = 1 + al
        val b = (1 - cos(w)) / 2 / n; val a1 = -2 * cos(w) / n; val a2 = (1 - al) / n
        var x1 = 0.0; var x2 = 0.0; var y1 = 0.0; var y2 = 0.0
        return FloatArray(s.size) { i ->
            val x = s[i].toDouble(); val y = b * (x + 2 * x1 + x2) - a1 * y1 - a2 * y2
            x2 = x1; x1 = x; y2 = y1; y1 = y
            y.toFloat().coerceIn(-1f, 1f)
        }
    }

    companion object {
        val TONOS = .65f..1.5f
        /** Los mismos que en el iPhone. */
        val ESTILOS = listOf("Normal" to Timbre(), "Suave" to Timbre(1f, .8f), "Gruesa" to Timbre(.85f), "Gigante" to Timbre(.7f), "Aguda" to Timbre(1.18f), "Ardilla" to Timbre(1.45f))
    }
}
