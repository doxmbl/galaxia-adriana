package app.lectorlive.servicio

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import app.lectorlive.nucleo.Evento
import kotlinx.coroutines.delay

/**
 * Un regalo caro saca a la persona de su juego. Android no deja que una app cierre a otra («am force-stop» es solo de adb),
 * pero sí llevar a la pantalla de inicio y, hasta Android 13, cerrar lo que quedó detrás.
 * TikTok sigue transmitiendo en segundo plano, así que con él se abre su ficha, donde está «Forzar detención».
 */
object Cierre {
    private val TIKTOK = setOf("com.zhiliaoapp.musically", "com.ss.android.ugc.trill", "com.zhiliaoapp.musically.go")
    val DESDE = listOf(1, 10, 30, 100, 500, 1_000, 5_000, 10_000, 29_999)

    fun esTiktok(paquete: String) = paquete in TIKTOK
    fun toca(e: Evento, activo: Boolean, desde: Int) = activo && e is Evento.Regalo && e.monedas >= desde

    fun nombre(c: Context, paquete: String): String? =
        if (paquete.isEmpty()) null else runCatching { c.packageManager.run { getApplicationLabel(getApplicationInfo(paquete, 0)).toString() } }.getOrNull()

    suspend fun sacar(c: Context, paquete: String) {
        if (esTiktok(paquete) && ver(c, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$paquete")))) return
        ver(c, Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME))
        if (paquete.isEmpty()) return
        delay(1_500) // hasta que el juego pasa a segundo plano, Android no lo cierra
        runCatching { c.getSystemService(ActivityManager::class.java).killBackgroundProcesses(paquete) }
    }

    private fun ver(c: Context, i: Intent) = runCatching { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess
}
