package app.lectorlive.servicio

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Log
import android.webkit.MimeTypeMap
import app.lectorlive.nucleo.Propio
import java.io.File
import java.util.UUID

/**
 * Audios e imágenes de cada persona para sus alertas. Se copian dentro de la app: así no hay un máximo de
 * archivos (Android solo recuerda el permiso de 128 en algunos teléfonos) y siguen aunque se borre el original.
 */
class Archivos(contexto: Context) {
    private val c = contexto.applicationContext
    private val carpeta = File(c.filesDir, "propios")

    /** Tarda según el tamaño: fuera del hilo principal. Devuelve null si no se pudo leer. */
    fun copiar(uri: Uri): Propio? {
        carpeta.mkdirs()
        val tipo = MimeTypeMap.getSingleton().getExtensionFromMimeType(c.contentResolver.getType(uri))
        val clase = c.contentResolver.getType(uri).orEmpty()
        val destino = File(carpeta, UUID.randomUUID().toString() + (tipo?.let { ".$it" } ?: ""))
        val corto = File(carpeta, UUID.randomUUID().toString())
        return try {
            c.contentResolver.openInputStream(uri)!!.use { e -> destino.outputStream().use(e::copyTo) }
            val menos = if (clase.startsWith("image/")) Recorte.foto(destino, corto) else Recorte.audio(destino, corto)
            if (menos) destino.delete() else corto.delete()
            val queda = if (menos) corto else destino
            check(!clase.startsWith("image/") || queda.length() <= MAXIMO_GIF) { "Dibujo demasiado pesado" }
            Propio(queda.path, nombre(c, uri) ?: "Archivo")
        } catch (e: Exception) { Log.w("Archivos", "No se pudo copiar", e); destino.delete(); corto.delete(); null }
    }

    /** Un archivo vacío donde grabar. */
    fun nuevo(extension: String): File { carpeta.mkdirs(); return File(carpeta, UUID.randomUUID().toString() + ".$extension") }

    /** Lo que ocupan en el teléfono los audios, fotos y GIF propios. */
    fun peso() = carpeta.listFiles()?.sumOf { it.length() } ?: 0L

    /** Borra lo que ya no usa ninguna alerta. */
    fun limpiar(enUso: Set<String>) { carpeta.listFiles()?.filter { it.path !in enUso && it.lastModified() < System.currentTimeMillis() - 60_000 }?.forEach { it.delete() } }

    companion object {
        private const val MAXIMO_GIF = 10_000_000L
        fun nombre(c: Context, uri: Uri): String? = runCatching {
            c.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null }
        }.getOrNull()?.replace(Regex("""\.\w{2,4}$"""), "")?.replace(Regex("""\s+"""), " ")?.trim()?.ifEmpty { null }
    }
}
