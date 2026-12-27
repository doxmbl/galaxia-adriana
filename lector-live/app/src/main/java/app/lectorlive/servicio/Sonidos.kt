package app.lectorlive.servicio

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.SystemClock
import app.lectorlive.R

enum class Efecto(internal val archivo: Int, internal val volumen: Float, internal val pausa: Long) {
    LASER(R.raw.laser, .35f, 110), IMPACTO(R.raw.impacto, .7f, 180), TIC(R.raw.tic, .5f, 40), GANA(R.raw.gana, .8f, 500)
}

/** Efectos cortos. Se puede llamar desde cualquier hilo; si llegan muy seguidos, se saltan. */
class Sonidos(c: Context) {
    private val mezcla = SoundPool.Builder().setMaxStreams(6).setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    ).build()
    private val ids = Efecto.entries.associateWith { mezcla.load(c, it.archivo, 1) }
    private val ultimo = LongArray(Efecto.entries.size)

    @Synchronized
    fun sonar(e: Efecto) {
        val ahora = SystemClock.elapsedRealtime()
        if (ahora - ultimo[e.ordinal] < e.pausa) return
        ultimo[e.ordinal] = ahora
        mezcla.play(ids.getValue(e), e.volumen, e.volumen, 1, 0, 1f)
    }
}
