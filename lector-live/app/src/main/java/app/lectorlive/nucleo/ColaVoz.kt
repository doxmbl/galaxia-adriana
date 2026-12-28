package app.lectorlive.nucleo

/**
 * Turnos de la voz: los regalos pasan delante y nunca se descartan; de los comentarios se
 * conservan solo los últimos, para que la voz no se quede atrás en un chat rápido.
 */
class ColaVoz(private val maximoComentarios: Int = 4) {
    private val urgentes = ArrayDeque<Frase>()
    private val normales = ArrayDeque<Frase>()

    @Synchronized
    fun poner(frase: Frase) {
        if (frase.texto.isBlank() && frase.toque == null) return
        if (frase.urgente) urgentes.addLast(frase) else {
            normales.addLast(frase)
            while (normales.size > maximoComentarios) normales.removeFirst()
        }
    }

    @Synchronized
    fun siguiente(): Frase? = urgentes.removeFirstOrNull() ?: normales.removeFirstOrNull()

    /** Regalos esperando turno. */
    val pendientes @Synchronized get() = urgentes.size

    @Synchronized
    fun vaciar() { urgentes.clear(); normales.clear() }
}
