package app.lectorlive.nucleo

enum class Orden { MONEDAS, TAPS, TIEMPO }

data class Puesto(val persona: Persona, val monedas: Long, val taps: Long, val milis: Long)

/** Ranking del live actual; se vacía al cambiar de sala. */
class Ranking(private val reloj: () -> Long = System::currentTimeMillis) {
    private class Fila(var persona: Persona, val desde: Long) {
        var monedas = 0L
        var taps = 0L
        var hasta = desde
    }

    private val filas = HashMap<String, Fila>()
    var totalMonedas = 0L; private set
    var inicio = reloj(); private set

    @Synchronized
    fun anotar(e: Evento) {
        when (e) {
            is Evento.Sala -> { filas.clear(); totalMonedas = 0; inicio = reloj() }
            is Evento.Monedas -> { fila(e.de).monedas += e.monedas; totalMonedas += e.monedas }
            is Evento.Likes -> fila(e.de).taps += e.cantidad
            is Evento.Comentario -> if (e.reciente) fila(e.de)
            is Evento.Entrada -> fila(e.de)
            is Evento.Seguidor -> fila(e.de)
            is Evento.Compartido -> fila(e.de)
            is Evento.Regalo, is Evento.Espectadores -> Unit
        }
    }

    @Synchronized
    fun top(orden: Orden, n: Int): List<Puesto> = filas.values
        .map { Puesto(it.persona, it.monedas, it.taps, it.hasta - it.desde) }
        .filter { valor(it, orden) > 0 }
        .sortedByDescending { valor(it, orden) }
        .take(n)

    private fun valor(p: Puesto, o: Orden) = when (o) {
        Orden.MONEDAS -> p.monedas
        Orden.TAPS -> p.taps
        Orden.TIEMPO -> p.milis
    }

    private fun fila(p: Persona) = filas.getOrPut(p.id) { Fila(p, reloj()) }.also {
        it.persona = p
        it.hasta = reloj()
    }
}
