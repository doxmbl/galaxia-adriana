package app.lectorlive

import android.app.Application
import app.lectorlive.red.Cuenta
import app.lectorlive.red.EstadoLive
import kotlinx.coroutines.flow.MutableStateFlow
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit

class LectorApp : Application() {
    val http by lazy {
        OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).pingInterval(20, TimeUnit.SECONDS).build()
    }
    val ajustes by lazy { Ajustes(this).also { it.usarCuenta(cuenta.correo) } }
    val cuenta by lazy { Cuenta(this, http, BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_CLAVE) }

    /** Lo publica el servicio y lo muestra la pantalla principal. */
    val estado = MutableStateFlow<EstadoLive>(EstadoLive.Parado)
}
