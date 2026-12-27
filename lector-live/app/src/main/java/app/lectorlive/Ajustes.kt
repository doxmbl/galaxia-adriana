package app.lectorlive

import android.content.Context
import androidx.core.content.edit
import app.lectorlive.nucleo.ModoNombre
import app.lectorlive.nucleo.OpcionesVoz
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Voces incluidas en la app. La ganancia las deja a un volumen parecido. */
enum class Locutor(val carpeta: String, val ganancia: Float) { MEXICO("mexico", 1.7f), ESPANA("espana", 1f) }

data class Opciones(
    val usuario: String = "",
    val voz: OpcionesVoz = OpcionesVoz(),
    val vozActiva: Boolean = true,
    val locutor: Locutor = Locutor.MEXICO,
    val velocidad: Float = 1.1f,
    val volumen: Float = 1f,
    val tamanoTexto: Float = 13f,
    val opacidad: Float = 0.72f,
    val vibrar: Boolean = true,
)

/** Sitio de la burbuja y tamaño del panel, en píxeles. */
data class Ventana(val x: Int, val y: Int, val ancho: Int, val alto: Int)

class Ajustes(contexto: Context) {
    private val datos = contexto.getSharedPreferences("ajustes", Context.MODE_PRIVATE)
    private val flujo = MutableStateFlow(leer())
    val opciones = flujo.asStateFlow()

    private var cuenta = ""

    /** Cada cuenta recuerda su propio @ de TikTok; el resto de ajustes son del teléfono. */
    fun usarCuenta(correo: String?) {
        cuenta = correo.orEmpty()
        flujo.value = flujo.value.copy(usuario = datos.getString("usuario:$cuenta", "")!!)
    }

    fun cambiar(f: (Opciones) -> Opciones) {
        val o = f(flujo.value)
        flujo.value = o
        datos.edit {
            putString("usuario:$cuenta", o.usuario)
            putBoolean("vozActiva", o.vozActiva)
            putString("locutor", o.locutor.name)
            putFloat("velocidad", o.velocidad)
            putFloat("volumen", o.volumen)
            putFloat("tamanoTexto", o.tamanoTexto)
            putFloat("opacidad", o.opacidad)
            putBoolean("vibrar", o.vibrar)
            putBoolean("comentarios", o.voz.leerComentarios)
            putBoolean("regalos", o.voz.leerRegalos)
            putBoolean("agradecer", o.voz.agradecer)
            putBoolean("seguidores", o.voz.leerSeguidores)
            putBoolean("entradas", o.voz.leerEntradas)
            putString("modoNombre", o.voz.modoNombre.name)
            putInt("letras", o.voz.letras)
        }
    }

    /** Se guarda aparte en vertical y en horizontal: cada juego deja libre un hueco distinto. */
    fun ventana(horizontal: Boolean): Ventana? {
        val v = datos.getString("ventana$horizontal", null)?.split(',')?.mapNotNull(String::toIntOrNull) ?: return null
        return if (v.size == 4) Ventana(v[0], v[1], v[2], v[3]) else null
    }

    fun guardar(horizontal: Boolean, v: Ventana) = datos.edit {
        putString("ventana$horizontal", "${v.x},${v.y},${v.ancho},${v.alto}")
    }

    private fun leer(): Opciones {
        val d = Opciones()
        val v = d.voz
        return Opciones(
            vozActiva = datos.getBoolean("vozActiva", d.vozActiva),
            locutor = Locutor.entries.find { it.name == datos.getString("locutor", null) } ?: d.locutor,
            velocidad = datos.getFloat("velocidad", d.velocidad),
            volumen = datos.getFloat("volumen", d.volumen),
            tamanoTexto = datos.getFloat("tamanoTexto", d.tamanoTexto),
            opacidad = datos.getFloat("opacidad", d.opacidad),
            vibrar = datos.getBoolean("vibrar", d.vibrar),
            voz = OpcionesVoz(
                leerComentarios = datos.getBoolean("comentarios", v.leerComentarios),
                leerRegalos = datos.getBoolean("regalos", v.leerRegalos),
                agradecer = datos.getBoolean("agradecer", v.agradecer),
                leerSeguidores = datos.getBoolean("seguidores", v.leerSeguidores),
                leerEntradas = datos.getBoolean("entradas", v.leerEntradas),
                modoNombre = ModoNombre.entries.find { it.name == datos.getString("modoNombre", null) } ?: v.modoNombre,
                letras = datos.getInt("letras", v.letras),
            ),
        )
    }
}
