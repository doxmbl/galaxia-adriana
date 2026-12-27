package app.lectorlive.servicio

import android.content.Context
import android.media.AudioAttributes
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import app.lectorlive.Opciones
import app.lectorlive.nucleo.ColaVoz
import app.lectorlive.nucleo.Frase
import java.util.Locale

/** Lee las frases de una en una con la voz del teléfono. Se usa desde el hilo principal. */
class Voz(contexto: Context, private val opciones: () -> Opciones, private val alFallar: (String) -> Unit) {
    private val principal = Handler(Looper.getMainLooper())
    private val cola = ColaVoz()
    private var lista = false
    private var hablando = false
    private var serie = 0

    private val motor: TextToSpeech = TextToSpeech(contexto.applicationContext) { r ->
        principal.post { preparar(r) }
    }

    private fun preparar(resultado: Int) {
        if (resultado != TextToSpeech.SUCCESS) {
            return alFallar("Este teléfono no tiene motor de voz. Instala «Servicios de voz de Google».")
        }
        val idioma = listOf(Locale.getDefault(), Locale("es", "US"), Locale("es", "ES"))
            .firstOrNull { it.language == "es" && motor.isLanguageAvailable(it) >= TextToSpeech.LANG_AVAILABLE }
        if (idioma != null) motor.language = idioma
        else alFallar("Falta la voz en español. Descárgala en Ajustes › Texto a voz.")
        // Como contenido multimedia, para que la transmisión de pantalla pueda capturarla.
        motor.setAudioAttributes(
            AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
        )
        motor.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) = Unit
            override fun onDone(id: String?) = terminar()
            @Deprecated("Deprecated in Java") override fun onError(id: String?) = terminar()
            override fun onError(id: String?, codigo: Int) = terminar()
            override fun onStop(id: String?, cortada: Boolean) = terminar()
        })
        lista = true
        seguir()
    }

    fun decir(frase: Frase) {
        if (!opciones().vozActiva) return
        cola.poner(frase.texto, frase.urgente)
        seguir()
    }

    fun callar() {
        cola.vaciar()
        if (lista) motor.stop()
    }

    fun cerrar() {
        callar()
        motor.shutdown()
    }

    private fun terminar() { principal.post { hablando = false; seguir() } }

    private fun seguir() {
        if (!lista || hablando) return
        val texto = cola.siguiente() ?: return
        val o = opciones()
        motor.setSpeechRate(o.velocidad)
        val extra = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, o.volumen) }
        hablando = motor.speak(texto, TextToSpeech.QUEUE_FLUSH, extra, "f${serie++}") == TextToSpeech.SUCCESS
    }
}
