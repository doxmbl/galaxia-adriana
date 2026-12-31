package app.lectorlive.servicio

import android.content.Context
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import kotlinx.coroutines.flow.MutableStateFlow
import java.io.File

/** Lo que se ve mientras se graba: cuánto va y qué tan fuerte se oye, de 0 a 1. */
data class Toma(val clave: String, val segundos: Int, val nivel: Float)

/** Graba la voz de quien transmite para una alerta. Solo con la app delante: al salir, se queda lo que iba. */
class Grabadora(private val contexto: Context, private val archivos: Archivos) {
    val toma = MutableStateFlow<Toma?>(null)
    private val principal = Handler(Looper.getMainLooper())
    private var g: MediaRecorder? = null
    private var destino: File? = null
    private var inicio = 0L
    private var acabo: (File?) -> Unit = {}

    /** [alTerminar] recibe null si no se grabó nada que sirva. */
    fun empezar(clave: String, segundos: Int, alTerminar: (File?) -> Unit) {
        parar()
        val f = archivos.nuevo("m4a")
        @Suppress("DEPRECATION") val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(contexto) else MediaRecorder()
        try {
            r.setAudioSource(MediaRecorder.AudioSource.MIC)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4); r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setAudioSamplingRate(44_100); r.setAudioChannels(1); r.setAudioEncodingBitRate(96_000); r.setMaxDuration(segundos * 1_000)
            r.setOutputFile(f.path)
            r.setOnInfoListener { _, que, _ -> if (que == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) parar() }
            r.setOnErrorListener { _, _, _ -> parar() }
            r.prepare(); r.start()
        } catch (e: Exception) { Log.w("Grabadora", "No se pudo grabar", e); runCatching { r.release() }; f.delete(); alTerminar(null); return }
        g = r; destino = f; acabo = alTerminar; inicio = SystemClock.elapsedRealtime(); toma.value = Toma(clave, 0, 0f)
        principal.post(mide)
    }

    fun parar() {
        val r = g ?: return
        g = null; principal.removeCallbacks(mide); toma.value = null
        // Falla si se paró antes de grabar un solo instante: el archivo queda inservible.
        val bien = runCatching { r.stop() }.isSuccess && SystemClock.elapsedRealtime() - inicio > 400
        r.release()
        val f = destino?.takeIf { bien && it.length() > 0 }
        if (f == null) destino?.delete()
        destino = null; acabo(f)
    }

    private val mide = object : Runnable {
        override fun run() {
            val r = g ?: return
            val alto = runCatching { r.maxAmplitude }.getOrDefault(0) / 32_767f
            toma.value = toma.value?.copy(segundos = ((SystemClock.elapsedRealtime() - inicio) / 1_000).toInt(), nivel = (alto * 1.8f).coerceIn(0f, 1f))
            principal.postDelayed(this, 80)
        }
    }
}
