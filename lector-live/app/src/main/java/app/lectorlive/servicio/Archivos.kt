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
        val destino = File(carpeta, UUID.randomUUID().toString() + (tipo?.let { ".$it" } ?: ""))
        return try {
            c.contentResolver.openInputStream(uri)!!.use { e -> destino.outputStream().use(e::copyTo) }
            Propio(destino.path, nombre(c, uri) ?: "Archivo")
        } catch (e: Exception) { Log.w("Archivos", "No se pudo copiar", e); destino.delete(); null }
    }

    /** Borra lo que ya no usa ninguna alerta. */
    fun limpiar(enUso: Set<String>) { carpeta.listFiles()?.filter { it.path !in enUso && it.lastModified() < System.currentTimeMillis() - 60_000 }?.forEach { it.delete() } }

    companion object {
        fun nombre(c: Context, uri: Uri): String? = runCatching {
            c.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null }
        }.getOrNull()?.replace(Regex("""\.\w{2,4}$"""), "")?.replace(Regex("""\s+"""), " ")?.trim()?.ifEmpty { null }
    }
}
