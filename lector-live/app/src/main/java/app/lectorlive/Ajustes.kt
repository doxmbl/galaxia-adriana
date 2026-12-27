package app.lectorlive

import android.content.Context
import androidx.core.content.edit
import app.lectorlive.nucleo.ModoNombre
import app.lectorlive.nucleo.OpcionesVoz
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

data class Opciones(
    val usuario: String = "",
    val voz: OpcionesVoz = OpcionesVoz(),
    val vozActiva: Boolean = true,
    val velocidad: Float = 1.1f,
    val volumen: Float = 1f,
    val tamanoTexto: Float = 14f,
    val opacidad: Float = 0.75f,
    val vibrar: Boolean = true,
    val x: Int = 24,
    val y: Int = 220,
    val ancho: Int = 0,
    val alto: Int = 0,
)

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
            putFloat("velocidad", o.velocidad)
            putFloat("volumen", o.volumen)
            putFloat("tamanoTexto", o.tamanoTexto)
            putFloat("opacidad", o.opacidad)
            putBoolean("vibrar", o.vibrar)
            putInt("x", o.x); putInt("y", o.y); putInt("ancho", o.ancho); putInt("alto", o.alto)
            putBoolean("comentarios", o.voz.leerComentarios)
            putBoolean("regalos", o.voz.leerRegalos)
            putBoolean("agradecer", o.voz.agradecer)
            putBoolean("seguidores", o.voz.leerSeguidores)
            putBoolean("entradas", o.voz.leerEntradas)
            putString("modoNombre", o.voz.modoNombre.name)
            putInt("letras", o.voz.letras)
        }
    }

    private fun leer(): Opciones {
        val d = Opciones()
        val v = d.voz
        return Opciones(
            vozActiva = datos.getBoolean("vozActiva", d.vozActiva),
            velocidad = datos.getFloat("velocidad", d.velocidad),
            volumen = datos.getFloat("volumen", d.volumen),
            tamanoTexto = datos.getFloat("tamanoTexto", d.tamanoTexto),
            opacidad = datos.getFloat("opacidad", d.opacidad),
            vibrar = datos.getBoolean("vibrar", d.vibrar),
            x = datos.getInt("x", d.x), y = datos.getInt("y", d.y),
            ancho = datos.getInt("ancho", d.ancho), alto = datos.getInt("alto", d.alto),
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
