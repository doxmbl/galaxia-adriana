package app.lectorlive.nucleo

enum class Orden { MONEDAS, TAPS, TIEMPO, PAISES }

data class Puesto(val persona: Persona, val monedas: Long, val taps: Long, val milis: Long, val pais: String? = null)

/** Ranking del live actual; se vacía al cambiar de sala, y sigue si se vuelve a la misma. */
class Ranking(private val paises: Paises? = null, private val reloj: () -> Long = System::currentTimeMillis) {
    private class Fila(var persona: Persona, val desde: Long) {
        var monedas = 0L
        var taps = 0L
        var hasta = desde
        var pais: String? = null
    }

    private val filas = HashMap<String, Fila>()
    private var sala = ""
    private var continua = false
    var totalMonedas = 0L; private set
    var inicio = reloj(); private set

    @Synchronized
    fun anotar(e: Evento) {
        when (e) {
            is Evento.Sala -> { continua = e.id.isNotEmpty() && e.id == sala; sala = e.id; if (!continua) { filas.clear(); totalMonedas = 0; inicio = reloj() } }
            is Evento.Monedas -> if (!e.viejo || !continua) { fila(e.de).monedas += e.monedas; totalMonedas += e.monedas }
            is Evento.Likes -> fila(e.de).taps += e.cantidad
            is Evento.Comentario -> { val f = if (e.reciente) fila(e.de) else filas[e.de.id]; if (f != null) paises?.deTexto(e.texto)?.let { f.pais = it } }
            is Evento.Entrada -> fila(e.de)
            is Evento.Seguidor -> fila(e.de)
            is Evento.Compartido -> fila(e.de)
            is Evento.Regalo, is Evento.Espectadores -> Unit
        }
    }

    @Synchronized
    fun top(orden: Orden, n: Int): List<Puesto> = filas.values
        .map { Puesto(it.persona, it.monedas, it.taps, it.hasta - it.desde, it.pais) }
        .filter { valor(it, orden) > 0 }
        .sortedByDescending { valor(it, orden) }
        .take(n)

    /** Países de más a menos monedas, cada uno con su gente ordenada. */
    @Synchronized
    fun paises(): List<PuestoPais> = top(Orden.MONEDAS, Int.MAX_VALUE).groupBy { it.pais.orEmpty() }
        .map { (c, gente) -> PuestoPais(c, paises?.nombre(c) ?: "Sin país", gente.sumOf { it.monedas }, gente) }
        .sortedWith(compareBy({ it.codigo.isEmpty() }, { -it.monedas }))

    /** Quien elige país en la luna es de ese país. */
    @Synchronized
    fun esDe(id: String, codigo: String) { filas[id]?.pais = codigo }

    @Synchronized
    fun monedasDe(id: String) = filas[id]?.monedas ?: 0

    @Synchronized
    fun paisDe(id: String) = filas[id]?.pais

    private fun valor(p: Puesto, o: Orden) = when (o) {
        Orden.MONEDAS, Orden.PAISES -> p.monedas
        Orden.TAPS -> p.taps
        Orden.TIEMPO -> p.milis
    }

    private fun fila(p: Persona) = filas.getOrPut(p.id) { Fila(p, reloj()) }.also {
        it.persona = p
        if (it.pais == null) it.pais = paises?.deNombre(p.apodo)
        it.hasta = reloj()
    }
}
