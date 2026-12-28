package app.lectorlive.servicio

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.KeyEvent
import androidx.core.content.edit
import app.lectorlive.Opciones
import app.lectorlive.nucleo.ListaMusica
import app.lectorlive.nucleo.Pista
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Canciones que la persona eligió de su teléfono. No pide el sonido en exclusiva, para no callar el juego
 * ni el live, y baja sola mientras habla la voz. Todo ocurre en el hilo principal.
 */
class Musica(contexto: Context, private val opciones: () -> Opciones) {
    private val c = contexto.applicationContext
    private val datos = c.getSharedPreferences("musica", Context.MODE_PRIVATE)
    private val audio = c.getSystemService(AudioManager::class.java)
    private val principal = Handler(Looper.getMainLooper())
    private val flujo = MutableStateFlow(leer())
    val lista = flujo.asStateFlow()
    val aviso = MutableStateFlow<String?>(null)

    private var tocador: MediaPlayer? = null
    private var listo = false
    private var fallos = 0
    /** 1 normal; menos mientras habla la voz. */
    private var nivel = 1f
    private var hablando = false

    private val formato = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
    private val bajarOtras = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(formato.setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()).build()
    private var bajadas = false

    fun agregar(uris: List<Uri>) {
        val nuevas = uris.mapNotNull { uri ->
            try {
                c.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                Pista(uri.toString(), nombre(uri))
            } catch (e: SecurityException) { Log.w("Musica", "Sin permiso duradero", e); null }
        }
        aviso.value = if (nuevas.size < uris.size) "Algunas canciones no se pudieron añadir. Descárgalas primero en el teléfono." else null
        val antes = flujo.value
        cambiar(antes.mas(nuevas))
        // Lo que no entró en la lista no debe gastar permisos.
        for (p in nuevas) if (flujo.value.pistas.none { it.uri == p.uri }) soltar(p.uri)
    }

    /** Pone o quita de la lista una de las canciones que trae la app. */
    fun incluida(p: Pista) { if (flujo.value.pistas.any { it.uri == p.uri }) quitar(p.uri) else { cambiar(flujo.value.mas(listOf(p))) } }

    fun quitar(uri: String) {
        val antes = flujo.value
        val ahora = antes.sin(uri)
        soltar(uri)
        cambiar(ahora)
        if (antes.pista?.uri == uri) { cerrar(); if (ahora.sonando) abrir() }
    }

    fun alternar() = if (flujo.value.sonando) pausar() else tocar()

    fun tocar(i: Int = flujo.value.actual) {
        val l = flujo.value
        if (l.pistas.isEmpty()) return
        fallos = 0
        if (i != l.actual) cerrar()
        cambiar(l.copy(actual = i.coerceIn(l.pistas.indices), sonando = true))
        if (tocador == null) abrir() else if (listo) tocador?.start()
    }

    fun pausar() {
        if (listo) tocador?.pause()
        cambiar(flujo.value.copy(sonando = false))
    }

    fun siguiente(pasos: Int = 1) {
        fallos = 0
        saltar(pasos)
    }

    /** Lo llama la voz al empezar y al terminar de hablar. */
    fun hablar(si: Boolean) {
        hablando = si
        val otras = si && opciones().bajarOtras
        if (otras && !bajadas) { audio.requestAudioFocus(bajarOtras); bajadas = true }
        if (!otras && bajadas) { audio.abandonAudioFocusRequest(bajarOtras); bajadas = false }
        principal.removeCallbacks(paso)
        paso.run()
    }

    fun volumen() {
        val v = opciones().volumenMusica * nivel
        // El oído no es lineal: al cuadrado, medio deslizador suena a la mitad.
        if (listo) tocador?.setVolume(v * v, v * v)
    }

    /** Pausa o salta en la app de música que esté sonando, por ejemplo Spotify, sin abrirla. */
    fun mandar(tecla: Int) {
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, tecla))
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, tecla))
    }

    private val paso = object : Runnable {
        override fun run() {
            val meta = if (hablando) BAJA else 1f
            nivel = if (hablando) maxOf(meta, nivel - .12f) else minOf(meta, nivel + .05f)
            volumen()
            if (nivel != meta) principal.postDelayed(this, 40)
        }
    }

    private fun saltar(pasos: Int) {
        cerrar()
        cambiar(flujo.value.mover(pasos))
        if (flujo.value.sonando) abrir()
    }

    private fun abrir() {
        val p = flujo.value.pista ?: return
        val t = MediaPlayer()
        tocador = t
        t.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
        t.setOnPreparedListener { if (it === tocador) { listo = true; fallos = 0; volumen(); if (flujo.value.sonando) it.start() } }
        t.setOnCompletionListener { if (it === tocador) saltar(1) }
        t.setOnErrorListener { quien, que, extra -> Log.w("Musica", "Error $que $extra"); if (quien === tocador) fallo(p); true }
        try {
            if (p.incluida) c.assets.openFd(p.uri).use { t.setDataSource(it.fileDescriptor, it.startOffset, it.length) } else t.setDataSource(c, Uri.parse(p.uri))
            t.prepareAsync()
        } catch (e: Exception) {
            Log.w("Musica", "No se pudo abrir", e)
            principal.post { if (t === tocador) fallo(p) }
        }
    }

    /** Se salta la que no suena; si ninguna suena, para. */
    private fun fallo(p: Pista) {
        aviso.value = "No se pudo tocar «${p.nombre}». Puede que la hayas borrado o que esté protegida."
        if (++fallos >= flujo.value.pistas.size) { cerrar(); cambiar(flujo.value.copy(sonando = false)); fallos = 0 } else saltar(1)
    }

    private fun cerrar() { tocador?.release(); tocador = null; listo = false }

    private fun soltar(uri: String) {
        if (Pista(uri, "").incluida) return
        runCatching { c.contentResolver.releasePersistableUriPermission(Uri.parse(uri), Intent.FLAG_GRANT_READ_URI_PERMISSION) }
    }

    private fun nombre(uri: Uri) = Archivos.nombre(c, uri) ?: "Canción"

    private fun cambiar(l: ListaMusica) {
        val antes = flujo.value
        flujo.value = l
        if (l.pistas != antes.pistas || l.actual != antes.actual) datos.edit {
            putString("pistas", l.pistas.joinToString("\n") { "${it.uri}\t${it.nombre}" })
            putInt("actual", l.actual)
        }
    }

    private fun leer(): ListaMusica {
        val pistas = datos.getString("pistas", null).orEmpty().split('\n').filter { '\t' in it }.map { Pista(it.substringBefore('\t'), it.substringAfter('\t')) }
        return ListaMusica(pistas, datos.getInt("actual", 0).coerceIn(0, maxOf(0, pistas.size - 1)))
    }

    private companion object { const val BAJA = .45f }
}
