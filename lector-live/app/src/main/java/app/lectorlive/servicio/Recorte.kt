package app.lectorlive.servicio

import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Build
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Deja en la app solo lo que se usa de cada archivo propio, sin volver a comprimirlo: un audio de 5 minutos no ocupa 5 MB. */
object Recorte {
    /** Lo más que suena una alerta, en segundos. */
    const val TOPE = 30
    private const val LADO = 1080

    /** Escribe en [destino] el principio de [origen]. False si ya es corto o su formato no se sabe cortar: entonces vale el original. */
    fun audio(origen: File, destino: File, segundos: Int = TOPE): Boolean {
        val e = MediaExtractor()
        try {
            e.setDataSource(origen.path)
            val pista = (0 until e.trackCount).firstOrNull { e.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("audio/") } ?: return false
            val f = e.getTrackFormat(pista); val tipo = f.getString(MediaFormat.KEY_MIME)!!
            if (f.containsKey(MediaFormat.KEY_DURATION) && f.getLong(MediaFormat.KEY_DURATION) <= (segundos + 1) * 1_000_000L) return false
            e.selectTrack(pista)
            val trozo = ByteBuffer.allocateDirect(1 shl 20); val fin = segundos * 1_000_000L
            /** Pasa cada pedazo del audio, con su momento, hasta llegar al tope. */
            fun recorrer(usar: (ByteBuffer, Int, Long) -> Unit) {
                while (true) {
                    trozo.clear(); val n = e.readSampleData(trozo, 0)
                    if (n < 0 || e.sampleTime >= fin) return
                    trozo.position(0); trozo.limit(n); usar(trozo, n, e.sampleTime); e.advance()
                }
            }
            when (tipo) {
                MediaFormat.MIMETYPE_AUDIO_MPEG -> destino.outputStream().channel.use { s -> recorrer { b, _, _ -> while (b.hasRemaining()) s.write(b) } }
                MediaFormat.MIMETYPE_AUDIO_RAW -> {
                    if (f.containsKey(MediaFormat.KEY_PCM_ENCODING) && f.getInteger(MediaFormat.KEY_PCM_ENCODING) != AudioFormat.ENCODING_PCM_16BIT) return false
                    val hz = f.getInteger(MediaFormat.KEY_SAMPLE_RATE); val canales = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                    val datos = java.io.ByteArrayOutputStream()
                    recorrer { b, n, _ -> datos.write(ByteArray(n).also(b::get)) }
                    destino.outputStream().use { it.write(wav(datos.size(), hz, canales)); datos.writeTo(it) }
                }
                MediaFormat.MIMETYPE_AUDIO_AAC, MediaFormat.MIMETYPE_AUDIO_VORBIS, MediaFormat.MIMETYPE_AUDIO_OPUS -> {
                    val m = MediaMuxer(destino.path, if (tipo == MediaFormat.MIMETYPE_AUDIO_AAC) MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4 else MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM)
                    try {
                        val t = m.addTrack(f); val info = MediaCodec.BufferInfo(); m.start()
                        recorrer { b, n, cuando -> info.set(0, n, cuando.coerceAtLeast(0), MediaCodec.BUFFER_FLAG_KEY_FRAME); m.writeSampleData(t, b, info) }
                        m.stop()
                    } finally { m.release() }
                }
                else -> return false
            }
            return destino.length() in 1 until origen.length()
        } catch (_: Exception) { return false } finally { e.release() }
    }

    fun wav(bytes: Int, hz: Int, canales: Int): ByteArray = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
        put("RIFF".toByteArray()); putInt(36 + bytes); put("WAVEfmt ".toByteArray()); putInt(16); putShort(1); putShort(canales.toShort())
        putInt(hz); putInt(hz * canales * 2); putShort((canales * 2).toShort()); putShort(16); put("data".toByteArray()); putInt(bytes)
    }.array()

    /** Una foto de la cámara pesa varios megas y aquí se ve pequeña. False: ya es ligera, se mueve o este Android no sabe. */
    fun foto(origen: File, destino: File): Boolean {
        if (Build.VERSION.SDK_INT < 28 || origen.length() < 300_000) return false
        return try {
            var anima = false
            val b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(origen)) { d, info, _ ->
                anima = info.isAnimated; val lado = maxOf(info.size.width, info.size.height)
                d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                if (lado > LADO) d.setTargetSize((info.size.width * LADO / lado).coerceAtLeast(1), (info.size.height * LADO / lado).coerceAtLeast(1))
            }
            @Suppress("DEPRECATION")
            if (anima) false else destino.outputStream().use { b.compress(Bitmap.CompressFormat.WEBP, 88, it) } && destino.length() in 1 until origen.length()
        } catch (_: Exception) { false }
    }
}
