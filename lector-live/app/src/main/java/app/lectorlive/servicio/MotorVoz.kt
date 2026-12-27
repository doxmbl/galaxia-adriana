package app.lectorlive.servicio

import android.content.Context
import app.lectorlive.Locutor
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import java.io.File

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
        val carpeta = "voces/${quien.carpeta}"
        val vits = OfflineTtsVitsModelConfig(model = "$carpeta/voz.onnx", tokens = "$carpeta/tokens.txt", dataDir = pronunciacion(c).path)
        return OfflineTts(c.assets, OfflineTtsConfig(OfflineTtsModelConfig(vits, numThreads = 2)))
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
