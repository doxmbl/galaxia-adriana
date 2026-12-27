package app.lectorlive.nucleo

/** Decide si la cortina debe estar puesta, según la app que hay delante y lo que la persona toque. */
class Vigia(private val propia: String) {
    private var manual = false
    private var delante: String? = null
    /** App en la que la persona quitó la cortina automática: se respeta hasta que cambie de app. */
    private var perdonada: String? = null

    /** Apps que sí se ven; null si la cortina no es automática. */
    var visibles: Set<String>? = null

    val puesta get() = manual || automatica

    private val automatica: Boolean get() {
        val v = visibles ?: return false
        val d = delante ?: return false
        return d != propia && d !in v && d != perdonada
    }

    fun cambio(app: String) {
        if (app == delante) return
        delante = app
        perdonada = null
    }

    fun alternar() {
        if (puesta) { manual = false; if (automatica) perdonada = delante } else { manual = true; perdonada = null }
    }
}
