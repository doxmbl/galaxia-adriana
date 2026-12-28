package app.lectorlive.nucleo

/** Una canción guardada en el teléfono. */
data class Pista(val uri: String, val nombre: String) {
    val incluida get() = uri.startsWith("alertas/")

    companion object {
        /** Vienen con la app y son originales: no hay problema de derechos en el live. */
        val INCLUIDAS = listOf(Pista("alertas/musica/batalla.ogg", "Batalla espacial"), Pista("alertas/musica/charla.ogg", "Charla tranquila"), Pista("alertas/musica/fiesta.ogg", "Fiesta latina"))
    }
}

/** Lista de canciones y cuál toca. Al terminar la última vuelve a la primera. */
data class ListaMusica(val pistas: List<Pista> = emptyList(), val actual: Int = 0, val sonando: Boolean = false) {
    val pista get() = pistas.getOrNull(actual)

    fun mas(nuevas: List<Pista>) = copy(pistas = (pistas + nuevas).distinctBy { it.uri }.take(MAXIMO))

    fun mover(pasos: Int) = if (pistas.isEmpty()) this else copy(actual = (actual + pasos).mod(pistas.size))

    fun sin(uri: String): ListaMusica {
        val i = pistas.indexOfFirst { it.uri == uri }
        if (i < 0) return this
        val quedan = pistas - pistas[i]
        val sigue = if (i < actual) actual - 1 else actual
        return ListaMusica(quedan, if (sigue >= quedan.size) 0 else sigue, sonando && quedan.isNotEmpty())
    }

    companion object {
        /** Android 10 solo recuerda el permiso de 128 archivos por app. */
        const val MAXIMO = 120
    }
}
