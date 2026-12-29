package app.lectorlive.servicio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import app.lectorlive.Opciones
import app.lectorlive.nucleo.ColaVoz
import app.lectorlive.nucleo.Frase
import app.lectorlive.nucleo.Toque
import kotlin.concurrent.thread

/**
 * Lee las frases de una en una, en un hilo propio para no frenar el juego. Una alerta es una frase con
 * [Toque]: así el dibujo, el sonido y la voz de cada regalo van siempre juntos y nunca se pisan.
 */
class Voz(contexto: Context, private val opciones: () -> Opciones, private val alHablar: (Boolean) -> Unit, private val alFallar: (String) -> Unit) {
    private val contexto = contexto.applicationContext
    private val principal = Handler(Looper.getMainLooper())
    private val cola = ColaVoz()
    private val turno = Object()
    @Volatile private var abierta = true
    /** El motor no arranca en este teléfono: las alertas siguen, sin texto hablado. */
    @Volatile private var muda = false
    /** Cambia al callar: lo que se estaba diciendo con otro número se corta. */
    @Volatile private var tanda = 0
    private var pista: AudioTrack? = null

    init { thread(name = "voz", isDaemon = true) { trabajar() } }

    fun decir(frase: Frase) {
        if (!opciones().vozActiva && frase.toque == null) return
        // Con pausas se dicen menos: que sean los más nuevos y no los de hace un minuto.
        if (opciones().pausa > 0) cola.poner(frase, 2) else cola.poner(frase)
        synchronized(turno) { turno.notifyAll() }
    }

    fun callar() {
        cola.vaciar()
        tanda++
    }

    fun cerrar() {
        abierta = false
        callar()
        synchronized(turno) { turno.notifyAll() }
    }

    private fun trabajar() {
        var hablando = false
        var libre = 0L
        fun avisar(si: Boolean) { if (si != hablando) { hablando = si; principal.post { alHablar(si) } } }
        while (abierta) {
            val mia = tanda
            val falta = libre - SystemClock.elapsedRealtime()
            val frase = cola.siguiente(soloUrgentes = falta > 0)
            if (frase == null) { avisar(false); synchronized(turno) { if (abierta) turno.wait(if (falta > 0) minOf(500, falta) else 500) }; continue }
            avisar(true)
            val t = frase.toque
            if (t == null) hablar(frase.texto, mia) else alertar(frase.texto, t, mia)
            libre = SystemClock.elapsedRealtime() + (opciones().pausa * 1_000).toLong()
        }
        avisar(false)
        pista?.release()
    }

    private fun alertar(texto: String, t: Toque, mia: Int) {
        val desde = SystemClock.elapsedRealtime()
        val tope = if (t.maximoMs > 0) t.maximoMs.toLong() else Long.MAX_VALUE
        fun van() = SystemClock.elapsedRealtime() - desde
        principal.post(t.alEmpezar)
        // Si se juntan muchos regalos, cada alerta se acorta para no quedarse atrás.
        fun prisa() = cola.pendientes > 4
        val fondo = t.sonido?.let { abrir(it, t.volumen) }
        val nivel = t.volumen * t.volumen
        if (texto.isNotBlank() && opciones().vozActiva && !muda) {
            if (fondo != null) { esperar(500, mia); fondo.setVolume(nivel * .35f, nivel * .35f) }
            hablar(texto, mia)
            fondo?.setVolume(nivel, nivel)
        } else if (fondo != null) esperar(700, mia)
        val propia = if (tanda == mia && !prisa()) t.voz?.let { fondo?.setVolume(nivel * .35f, nivel * .35f); abrir(it, t.volumen) } else null
        if (propia != null) {
            val empezo = SystemClock.elapsedRealtime()
            while (tanda == mia && sonando(propia) && SystemClock.elapsedRealtime() - empezo < tope) Thread.sleep(30)
            soltar(propia)
        }
        while (tanda == mia && (van() < if (prisa()) MINIMO_CON_PRISA else MINIMO)) Thread.sleep(30)
        while (tanda == mia && !prisa() && fondo != null && sonando(fondo) && van() < tope) Thread.sleep(30)
        fondo?.let(::soltar)
        principal.post(t.alTerminar)
    }

    private fun esperar(ms: Long, mia: Int) { val fin = SystemClock.elapsedRealtime() + ms; while (tanda == mia && SystemClock.elapsedRealtime() < fin) Thread.sleep(20) }

    private fun sonando(m: MediaPlayer) = runCatching { m.isPlaying }.getOrDefault(false)
    private fun soltar(m: MediaPlayer) { runCatching { m.stop() }; m.release() }

    /** Un audio incluido o propio. Si falta o está roto, la alerta sigue sin él. */
    private fun abrir(ruta: String, volumen: Float): MediaPlayer? {
        val m = MediaPlayer()
        return try {
            m.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            if (ruta.startsWith("/")) m.setDataSource(ruta) else contexto.assets.openFd(ruta).use { m.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
            m.setOnErrorListener { _, _, _ -> true }
            m.prepare()
            m.setVolume(volumen * volumen, volumen * volumen)
            m.start()
            m
        } catch (e: Exception) { Log.w("Voz", "No suena $ruta", e); m.release(); null }
    }

    private fun hablar(texto: String, mia: Int) {
        if (muda) return
        val o = opciones()
        var empezada = false
        for (intento in 1..5) try {
            var hz = 0
            val quien = MotorVoz.disponible(contexto, o.locutor)
            val timbre = o.timbre.para(quien.flexion)
            MotorVoz.hablar(contexto, quien, texto, timbre.velocidad(o.velocidad), { hz = it; preparar(it) }) { trozo -> empezada = true; sonar(timbre.moldear(trozo, hz), mia, o.volumen) }
            sonar(FloatArray(PAUSA), mia, o.volumen)
            return
        } catch (e: Throwable) {
            // También UnsatisfiedLinkError: un procesador para el que no hay motor.
            Log.e("Voz", "No se pudo hablar", e)
            pista?.release()
            pista = null
            if (e is LinkageError) break
            // Ya se había oído una parte: decirla otra vez desde el principio sonaría repetida.
            if (empezada) return
            // Un fallo suelto del sonido, por ejemplo al conectar unos audífonos, no apaga la voz.
            Thread.sleep(400L * intento)
            if (tanda != mia) return
        }
        muda = true
        principal.post { alFallar("La voz no pudo arrancar en este teléfono.") }
    }

    private fun preparar(hercios: Int) {
        if (pista?.sampleRate == hercios) return
        pista?.release()
        pista = null
        val formato = AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
            .setSampleRate(hercios).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()
        val minimo = AudioTrack.getMinBufferSize(hercios, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT)
        // Como contenido multimedia, para que la transmisión de pantalla pueda capturarla.
        pista = AudioTrack.Builder().setAudioFormat(formato).setBufferSizeInBytes(memoria(minimo, hercios))
            .setAudioAttributes(
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
            ).build().apply { play() }
    }

    /** Escribe a trozos pequeños para poder cortar enseguida. Devuelve false si hay que callar. */
    private fun sonar(audio: FloatArray, mia: Int, volumen: Float): Boolean {
        var p = pista ?: return false
        var rehecha = false
        p.setVolume(volumen)
        var i = 0
        while (i < audio.size) {
            if (tanda != mia) { p.pause(); p.flush(); p.play(); return false }
            val n = p.write(audio, i, minOf(2048, audio.size - i), AudioTrack.WRITE_BLOCKING)
            if (n < 0) {
                // Al abrir un juego puede cambiar la salida del sonido: se abre otra y se sigue donde iba.
                if (rehecha) return false
                rehecha = true
                val hercios = p.sampleRate
                p.release(); pista = null; preparar(hercios)
                p = pista ?: return false
                p.setVolume(volumen)
                continue
            }
            i += n
        }
        return true
    }

    internal companion object {
        private const val PAUSA = 5_000
        /** Lo que dura a la vista una alerta corta. */
        private const val MINIMO = 3_800L
        private const val MINIMO_CON_PRISA = 1_600L

        /** Un cuarto de segundo o más. Son números de 4 bytes: si no es múltiplo de 4, Android lo rechaza. */
        fun memoria(minimo: Int, hercios: Int) = (maxOf(minimo, hercios) + 3) / 4 * 4
    }
}
