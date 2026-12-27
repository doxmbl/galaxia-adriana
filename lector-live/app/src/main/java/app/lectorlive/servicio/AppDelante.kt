package app.lectorlive.servicio

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.Process

/** Pregunta al teléfono qué app está delante. Necesita el permiso «Acceso a datos de uso». */
class AppDelante(private val c: Context) {
    private val uso = c.getSystemService(UsageStatsManager::class.java)
    private var desde = System.currentTimeMillis() - 3_600_000

    /** La última que se abrió desde la consulta anterior, o null si no cambió. */
    fun cambio(): String? {
        val ahora = System.currentTimeMillis()
        val sucesos = uso.queryEvents(desde, ahora) ?: return null
        val s = UsageEvents.Event()
        var app: String? = null
        while (sucesos.getNextEvent(s)) if (s.eventType == ABIERTA) { app = s.packageName; desde = s.timeStamp + 1 }
        return app
    }

    companion object {
        /** ACTIVITY_RESUMED; hasta Android 9 se llamaba MOVE_TO_FOREGROUND, con el mismo número. */
        private const val ABIERTA = 1

        fun permitido(c: Context): Boolean {
            val ops = c.getSystemService(AppOpsManager::class.java)
            @Suppress("DEPRECATION")
            val modo = if (Build.VERSION.SDK_INT >= 29) ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName)
            else ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName)
            return modo == AppOpsManager.MODE_ALLOWED
        }
    }
}
