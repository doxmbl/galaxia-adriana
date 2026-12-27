package app.lectorlive.servicio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Handler
import android.os.Looper
import android.util.Log
import app.lectorlive.Opciones
import app.lectorlive.nucleo.ColaVoz
import app.lectorlive.nucleo.Frase
import kotlin.concurrent.thread

/** Lee las frases de una en una, en un hilo propio para no frenar el juego. */
class Voz(contexto: Context, private val opciones: () -> Opciones, private val alHablar: (Boolean) -> Unit, private val alFallar: (String) -> Unit) {
    private val contexto = contexto.applicationContext
    private val principal = Handler(Looper.getMainLooper())
    private val cola = ColaVoz()
    private val turno = Object()
    @Volatile private var abierta = true
    /** Cambia al callar: lo que se estaba diciendo con otro número se corta. */
    @Volatile private var tanda = 0
    private var pista: AudioTrack? = null

    init { thread(name = "voz", isDaemon = true) { trabajar() } }

    fun decir(frase: Frase) {
        if (!opciones().vozActiva) return
        cola.poner(frase.texto, frase.urgente)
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
        var fallos = 0
        fun avisar(si: Boolean) { if (si != hablando) { hablando = si; principal.post { alHablar(si) } } }
        while (abierta) {
            val mia = tanda
            val texto = cola.siguiente()
            if (texto == null) { avisar(false); synchronized(turno) { if (abierta) turno.wait(500) }; continue }
            val o = opciones()
            avisar(true)
            try {
                MotorVoz.hablar(contexto, o.locutor, texto, o.velocidad, { preparar(it) }) { trozo ->
                    sonar(trozo, mia, o.volumen)
                }
                sonar(FloatArray(PAUSA), mia, o.volumen)
                fallos = 0
            } catch (e: Throwable) {
                // También UnsatisfiedLinkError: un procesador para el que no hay motor.
                Log.e("Voz", "No se pudo hablar", e)
                pista?.release()
                pista = null
                // Un fallo suelto del sonido, por ejemplo al conectar unos audífonos, no apaga la voz.
                if (e !is LinkageError && ++fallos < 5) { Thread.sleep(400L * fallos); continue }
                abierta = false
                principal.post { alFallar("La voz no pudo arrancar en este teléfono.") }
            }
        }
        avisar(false)
        pista?.release()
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
        val p = pista ?: return false
        p.setVolume(volumen)
        var i = 0
        while (i < audio.size) {
            if (tanda != mia) { p.pause(); p.flush(); p.play(); return false }
            val n = p.write(audio, i, minOf(2048, audio.size - i), AudioTrack.WRITE_BLOCKING)
            if (n < 0) return false
            i += n
        }
        return true
    }

    internal companion object {
        private const val PAUSA = 5_000

        /** Un cuarto de segundo o más. Son números de 4 bytes: si no es múltiplo de 4, Android lo rechaza. */
        fun memoria(minimo: Int, hercios: Int) = (maxOf(minimo, hercios) + 3) / 4 * 4
    }
}
