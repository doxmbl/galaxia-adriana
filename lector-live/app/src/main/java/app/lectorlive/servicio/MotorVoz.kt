package app.lectorlive.servicio

import android.content.Context
import android.util.Log
import app.lectorlive.BuildConfig
import app.lectorlive.LectorApp
import app.lectorlive.Locutor
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import kotlinx.coroutines.flow.MutableStateFlow
import okhttp3.Request
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * El motor, en C++, busca aquí el método `Integer invoke(float[])` por su nombre. Tiene que ser una
 * clase de verdad: una lambda no lo tiene y cierra la app. Protegida en proguard-rules.pro.
 */
internal class Oyente(private val ganancia: Float, private val alSonar: (FloatArray) -> Boolean) : (FloatArray) -> Int {
    override fun invoke(trozo: FloatArray): Int {
        for (i in trozo.indices) trozo[i] = (trozo[i] * ganancia).coerceIn(-1f, 1f)
        return if (alSonar(trozo)) 1 else 0
    }
}

/**
 * La voz que viene dentro de la app: funciona sin internet y sin instalar nada.
 * Hay un solo motor en memoria, compartido por la pantalla y la burbuja.
 */
object MotorVoz {
    private var motor: OfflineTts? = null
    private var cargado: Locutor? = null

    sealed interface Bajada { data object No : Bajada; data class Va(val parte: Int) : Bajada; data object Lista : Bajada; data object Fallo : Bajada }
    val bajada = MutableStateFlow<Bajada>(Bajada.No)
    private val bajando = AtomicBoolean()
    private const val HUELLA = "473e4eef69deb9e85b23fd423e033c2bc8ea23b4e53e5fc6a0d432f62d8af36f"
    private var fallo = 0L

    /** La voz de España se baja una vez y se queda en la app; al desinstalarla se borra. */
    private fun archivo(c: Context) = File(c.filesDir, "voz-espana-1.onnx")

    /** Quién puede hablar ahora: si la voz elegida todavía no llegó, la de México, que viene dentro. */
    fun disponible(c: Context, quien: Locutor): Locutor {
        if (quien != Locutor.ESPANA || archivo(c).exists()) return quien
        if (System.currentTimeMillis() - fallo > 60_000) pedir(c)
        return Locutor.MEXICO
    }

    fun pedir(c: Context) {
        if (archivo(c).exists()) { bajada.value = Bajada.Lista; return }
        val app = c.applicationContext as? LectorApp ?: return
        if (!bajando.compareAndSet(false, true)) return
        bajada.value = Bajada.Va(0)
        thread(name = "voz-espana") {
            val previo = File(app.filesDir, "voz-espana.tmp")
            bajada.value = try {
                val suma = MessageDigest.getInstance("SHA-256")
                app.http.newCall(Request.Builder().url("${BuildConfig.WEB}/voz-espana-1").build()).execute().use { r ->
                    check(r.isSuccessful) { "La voz respondió ${r.code}" }
                    val cuerpo = r.body!!; val total = cuerpo.contentLength().coerceAtLeast(1); var van = 0L
                    previo.outputStream().use { a -> cuerpo.byteStream().use { e ->
                        val trozo = ByteArray(64 * 1024)
                        while (true) { val n = e.read(trozo); if (n < 0) break; a.write(trozo, 0, n); suma.update(trozo, 0, n); van += n; bajada.value = Bajada.Va((van * 100 / total).toInt().coerceIn(0, 100)) }
                    } }
                }
                check(suma.digest().joinToString("") { "%02x".format(it) } == HUELLA) { "La voz llegó incompleta" }
                check(previo.renameTo(archivo(app))) { "No se pudo guardar la voz" }
                Bajada.Lista
            } catch (e: Exception) { Log.w("Voz", "No bajó la voz", e); previo.delete(); fallo = System.currentTimeMillis(); Bajada.Fallo } finally { bajando.set(false) }
        }
    }

    /** Genera [texto] y entrega el audio frase a frase; [alSonar] devuelve false para cortar. */
    @Synchronized
    fun hablar(c: Context, quien: Locutor, texto: String, velocidad: Float, alEmpezar: (hercios: Int) -> Unit, alSonar: (FloatArray) -> Boolean) {
        val m = motor.takeIf { cargado == quien } ?: cargar(c, quien)
        alEmpezar(m.sampleRate())
        m.generateWithCallback(texto, 0, velocidad, Oyente(quien.ganancia, alSonar))
    }

    private fun cargar(c: Context, quien: Locutor): OfflineTts {
        motor?.release()
        motor = null
        val carpeta = "voces/${quien.carpeta}"; val fuera = quien == Locutor.ESPANA
        val tokens = if (fuera) File(c.filesDir, "espana-tokens.txt").also { if (!it.exists()) copiar(c, "$carpeta/tokens.txt", it) }.path else "$carpeta/tokens.txt"
        val vits = OfflineTtsVitsModelConfig(model = if (fuera) archivo(c).path else "$carpeta/voz.onnx", tokens = tokens, dataDir = pronunciacion(c).path)
        return OfflineTts(if (fuera) null else c.assets, OfflineTtsConfig(OfflineTtsModelConfig(vits, numThreads = 2)))
            .also { motor = it; cargado = quien }
    }

    /** Las reglas de pronunciación tienen que estar en disco, no dentro de la APK. */
    private fun pronunciacion(c: Context): File {
        val destino = File(c.filesDir, "pronunciacion-1")
        if (destino.exists()) return destino
        val previo = File(c.filesDir, "pronunciacion.tmp").apply { deleteRecursively() }
        copiar(c, "voces/espeak-ng-data", previo)
        check(previo.renameTo(destino)) { "No se pudo preparar la voz" }
        return destino
    }

    private fun copiar(c: Context, de: String, a: File) {
        val hijos = c.assets.list(de).orEmpty()
        if (hijos.isEmpty()) {
            a.parentFile?.mkdirs()
            c.assets.open(de).use { e -> a.outputStream().use(e::copyTo) }
        } else hijos.forEach { copiar(c, "$de/$it", File(a, it)) }
    }
}
