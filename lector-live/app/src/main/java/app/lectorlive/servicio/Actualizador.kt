package app.lectorlive.servicio

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import app.lectorlive.BuildConfig
import app.lectorlive.red.Servicio
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.security.MessageDigest

/** Baja la versión nueva, comprueba que es la publicada y que la firmó la misma persona, y abre el instalador. */
class Actualizador(contexto: Context, private val http: OkHttpClient) {
    sealed interface Paso {
        data object Nada : Paso
        data class Bajando(val parte: Float) : Paso
        data class Lista(val archivo: File) : Paso
        data class Fallo(val mensaje: String) : Paso
    }

    private val c = contexto.applicationContext
    val paso = MutableStateFlow<Paso>(Paso.Nada)

    suspend fun bajar(s: Servicio) {
        if (paso.value is Paso.Bajando) return
        val carpeta = File(c.cacheDir, "actualizar").apply { mkdirs() }
        val destino = File(carpeta, "doxeombl-${s.version}.apk")
        paso.value = Paso.Bajando(0f)
        paso.value = withContext(Dispatchers.IO) {
            try {
                if (!destino.exists() || huella(destino) != s.sha256.lowercase()) {
                    carpeta.listFiles()?.forEach { it.delete() }
                    descargar(s.url, destino)
                }
                when {
                    huella(destino) != s.sha256.lowercase() -> { destino.delete(); Paso.Fallo("La descarga llegó incompleta o cambiada. Inténtalo otra vez.") }
                    !mismaFirma(destino) -> { destino.delete(); Paso.Fallo("Ese archivo no es de DoxeoMbl. No se instaló.") }
                    else -> Paso.Lista(destino)
                }
            } catch (e: Exception) { Log.w("Actualizador", "No se pudo bajar", e); Paso.Fallo("No se pudo bajar. Revisa tu internet y el espacio libre.") }
        }
    }

    private fun descargar(url: String, destino: File) {
        require(url.startsWith("https://"))
        http.newCall(Request.Builder().url(url).build()).execute().use { r ->
            check(r.isSuccessful) { "HTTP ${r.code}" }
            val cuerpo = r.body!!
            val total = cuerpo.contentLength()
            destino.outputStream().use { sale ->
                val trozo = ByteArray(64 * 1024); var van = 0L
                cuerpo.byteStream().use { entra ->
                    while (true) {
                        val n = entra.read(trozo); if (n < 0) break
                        sale.write(trozo, 0, n); van += n
                        if (total > 0) paso.value = Paso.Bajando(van / total.toFloat())
                    }
                }
            }
        }
    }

    /** El archivo de una versión ya instalada solo ocupa sitio. */
    fun limpiar() { File(c.cacheDir, "actualizar").listFiles()?.filter { (it.name.removePrefix("doxeombl-").removeSuffix(".apk").toIntOrNull() ?: 0) <= BuildConfig.VERSION_CODE }?.forEach { it.delete() } }

    /** Android pide una vez permiso para instalar desde esta app. */
    fun puedeInstalar() = c.packageManager.canRequestPackageInstalls()
    fun permiso() = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${c.packageName}"))
    fun instalar(archivo: File) = Intent(Intent.ACTION_VIEW)
        .setDataAndType(FileProvider.getUriForFile(c, "${c.packageName}.archivos", archivo), "application/vnd.android.package-archive")
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)

    private fun mismaFirma(apk: File): Boolean {
        val nueva = firmas(c.packageManager.getPackageArchiveInfo(apk.path, BANDERA) ?: return false)
        // Algunos Android no saben leer la firma de un archivo suelto; el instalador la exige igual.
        return nueva.isEmpty() || nueva == firmasPropias(c)
    }

    companion object {
        fun huella(f: File): String = f.inputStream().use { e ->
            val m = MessageDigest.getInstance("SHA-256"); val trozo = ByteArray(64 * 1024)
            while (true) { val n = e.read(trozo); if (n < 0) break; m.update(trozo, 0, n) }
            m.digest().joinToString("") { "%02x".format(it) }
        }

        @Suppress("DEPRECATION") private val BANDERA = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

        @Suppress("DEPRECATION")
        private fun firmas(i: PackageInfo): Set<String> =
            (if (Build.VERSION.SDK_INT >= 28) i.signingInfo?.apkContentsSigners else i.signatures).orEmpty()
                .map { s -> MessageDigest.getInstance("SHA-256").digest(s.toByteArray()).joinToString("") { "%02x".format(it) } }.toSet()

        @SuppressLint("PackageManagerGetSignatures")
        private fun firmasPropias(c: Context) = firmas(c.packageManager.getPackageInfo(c.packageName, BANDERA))

        /** Falso si alguien modificó la app y la volvió a firmar. */
        fun esOficial(c: Context) = BuildConfig.FIRMA.isEmpty() || firmasPropias(c) == setOf(BuildConfig.FIRMA)
    }
}
