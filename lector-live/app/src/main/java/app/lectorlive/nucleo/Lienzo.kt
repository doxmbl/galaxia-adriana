package app.lectorlive.nucleo

import java.nio.ByteBuffer

/**
 * Lo que se ve de un [Mundo] mientras los golpes se extienden poco a poco. Una nave puede llegar antes que
 * otra que salió primero: en cada celda manda el golpe más nuevo, no el último en llegar.
 */
class Lienzo(mundo: Mundo) {
    /** Un golpe a medio extender. El orden se fija al crearla, no al llegar. */
    class Mancha internal constructor(internal val golpe: Golpe, internal val orden: Int) {
        internal var hechas = 0
        val falta get() = hechas < golpe.celdas.size
    }

    private val ancho = mundo.ancho
    val pixeles: ByteBuffer = ByteBuffer.allocateDirect(mundo.pintura.size * 4).also { it.asIntBuffer().put(mundo.pintura) }
    private val turno = IntArray(mundo.pintura.size)
    private var ordenes = 0

    /** Filas cambiadas desde la última vez que se subió la imagen; vacío si [abajo] es menor que [arriba]. */
    var arriba = Int.MAX_VALUE; private set
    var abajo = -1; private set

    fun mancha(golpe: Golpe) = Mancha(golpe, ++ordenes)

    /** Extiende la mancha: [parte] es la fracción del golpe que aparece ahora. */
    fun extender(m: Mancha, parte: Float) {
        val total = m.golpe.celdas.size
        val hasta = minOf(total, m.hechas + 1 + (total * parte).toInt())
        for (i in m.hechas until hasta) {
            val celda = m.golpe.celdas[i]
            if (turno[celda] > m.orden) continue
            turno[celda] = m.orden
            pixeles.putInt(celda * 4, m.golpe.colores[i])
            val y = celda / ancho
            if (y < arriba) arriba = y
            if (y > abajo) abajo = y
        }
        m.hechas = hasta
    }

    fun subido() { arriba = Int.MAX_VALUE; abajo = -1 }
}
