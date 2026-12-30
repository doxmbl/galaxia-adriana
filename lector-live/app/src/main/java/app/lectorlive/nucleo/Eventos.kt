package app.lectorlive.nucleo

data class Persona(val id: String, val usuario: String, val apodo: String, val foto: String? = null) {
    val visible: String get() = apodo.ifBlank { usuario }
}

sealed interface Evento {
    /** [reciente] es falso en el historial que llega al conectar: se muestra, pero no se lee. */
    data class Comentario(
        val de: Persona, val texto: String, val reciente: Boolean = true, val traduccion: String? = null,
        /** Si sigue a quien transmite; null cuando TikTok no lo dice. */
        val sigue: Boolean? = null,
        /** Quien transmite o sus moderadores: a ellos siempre se les lee. */
        val casa: Boolean = false,
        /** Monedas que ha donado en este live. */
        val donado: Long = 0,
    ) : Evento

    /** Monedas nuevas de un regalo; suma al ranking aunque el combo siga abierto. */
    data class Monedas(val de: Persona, val monedas: Long, val cantidad: Int = 1, val regalo: String = "", /** De antes de conectar: TikTok lo repite. */ val viejo: Boolean = false) : Evento

    /** Regalo cerrado: se anuncia una sola vez, con el total del combo. */
    data class Regalo(
        val de: Persona,
        val nombre: String,
        val cantidad: Int,
        val monedas: Long,
        val imagen: String?,
    ) : Evento

    data class Likes(val de: Persona, val cantidad: Long) : Evento
    data class Entrada(val de: Persona) : Evento
    data class Seguidor(val de: Persona) : Evento
    data class Compartido(val de: Persona) : Evento
    data class Espectadores(val cantidad: Int) : Evento
    data class Sala(val id: String) : Evento
}
