package app.lectorlive

import android.content.Context
import androidx.core.content.edit
import app.lectorlive.nucleo.AQuien
import app.lectorlive.nucleo.AlertasJson
import app.lectorlive.nucleo.Bloque
import app.lectorlive.nucleo.Extras
import app.lectorlive.nucleo.Nota
import app.lectorlive.nucleo.UnaRuleta
import app.lectorlive.nucleo.Juego
import app.lectorlive.nucleo.Efecto
import app.lectorlive.nucleo.Libreta
import app.lectorlive.nucleo.Meta
import app.lectorlive.nucleo.Modo
import app.lectorlive.nucleo.QueMeta
import app.lectorlive.nucleo.Resumen
import app.lectorlive.nucleo.Silencio
import app.lectorlive.nucleo.Timbre
import app.lectorlive.nucleo.ModoNombre
import app.lectorlive.nucleo.OpcionesAlertas
import app.lectorlive.nucleo.OpcionesBot
import app.lectorlive.nucleo.OpcionesJuego
import app.lectorlive.nucleo.Ritmo
import app.lectorlive.nucleo.Sitio
import app.lectorlive.nucleo.Sitios
import app.lectorlive.nucleo.OpcionesVoz
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject

/** Voces incluidas en la app. La ganancia las deja a un volumen parecido. */
enum class Locutor(val carpeta: String, val ganancia: Float, /** Cuánto aguanta que le cambien el tono. */ val flexion: Float) { MEXICO("mexico", 1.7f, 1f), ESPANA("espana", 1f, .75f) }

data class Opciones(
    val usuario: String = "",
    val voz: OpcionesVoz = OpcionesVoz(),
    val vozActiva: Boolean = true,
    val locutor: Locutor = Locutor.MEXICO,
    val velocidad: Float = 1.1f,
    val timbre: Timbre = Timbre(),
    /** Segundos callada entre un comentario y otro. */
    val pausa: Float = 0f,
    val volumen: Float = 1f,
    val volumenMusica: Float = .6f,
    /** Bajar también Spotify y otras apps mientras habla la voz. */
    val bajarOtras: Boolean = false,
    val tamanoTexto: Float = 13f,
    val opacidad: Float = 0.72f,
    /** Letra de la app; la del teléfono no cuenta. */
    val letra: Float = 1f,
    /** Los bloques flotantes no se mueven aunque se arrastren. */
    val posicionFija: Boolean = false,
    /** El juego tapa toda la pantalla; si no, deja ver la hora, la batería y el chat. */
    val pantallaGrande: Boolean = true,
    val regalosAparte: Boolean = false,
    val rankingAparte: Boolean = false,
    val letraRegalos: Float = 1f,
    val letraRanking: Float = 13f,
    /** Sitios de los bloques del juego, según [Sitios.clave]. */
    val sitios: Map<String, Sitio> = emptyMap(),
    /** Cambia cada vez que se pide volver a los sitios originales. */
    val reinicios: Int = 0,
    val vibrar: Boolean = true,
    /** Tapar la transmisión al salir de las apps de [visibles]. */
    val cortinaSola: Boolean = false,
    val visibles: Set<String> = emptySet(),
    /** Un regalo de [cierreDesde] monedas o más saca de [appCierre]; vacío, de lo que haya delante. */
    val cierra: Boolean = false,
    val cierreDesde: Int = 1_000,
    val appCierre: String = "",
    val juego: OpcionesJuego = OpcionesJuego(),
    val ruletas: List<UnaRuleta> = listOf(UnaRuleta("Mi ruleta", listOf("Saludo", "Canción", "Reto", "Baile", "Pregunta", "Otra vez"))),
    val ruletaActual: Int = 0,
    val notas: List<Nota> = emptyList(),
    /** Traducir al español los comentarios en otros idiomas. */
    val traducir: Boolean = false,
    /** De qué idiomas se traduce; vacío, de todos. */
    val idiomas: Set<String> = emptySet(),
    val alertas: OpcionesAlertas = OpcionesAlertas(),
    /** Usuarios de TikTok a los que no se ve ni se oye. */
    val silenciados: List<String> = emptyList(),
    val meta: Meta? = null,
    val bot: OpcionesBot = OpcionesBot(),
) {
    /** La ruleta elegida: es la que gira en la app y en su ventana flotante. */
    val ruleta: UnaRuleta get() = ruletas.getOrElse(ruletaActual) { ruletas.first() }

    fun conRuleta(f: (UnaRuleta) -> UnaRuleta) = copy(ruletas = ruletas.map { if (it === ruleta) f(it) else it })
}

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
            putFloat("pausa", o.pausa)
            putFloat("tono", o.timbre.tono)
            putFloat("suavidad", o.timbre.suavidad)
            putString("efecto", if (o.timbre.efecto == Efecto.NINGUNO) "" else o.timbre.efecto.name.lowercase())
            putFloat("volumen", o.volumen)
            putFloat("volumenMusica", o.volumenMusica)
            putBoolean("bajarOtras", o.bajarOtras)
            putFloat("tamanoTexto", o.tamanoTexto)
            putFloat("opacidad", o.opacidad)
            putFloat("letra", o.letra)
            putBoolean("posicionFija", o.posicionFija)
            putBoolean("pantallaGrande", o.pantallaGrande)
            putBoolean("regalosAparte", o.regalosAparte)
            putBoolean("rankingAparte", o.rankingAparte)
            putFloat("letraRegalos", o.letraRegalos)
            putFloat("letraRanking", o.letraRanking)
            putString("sitios", Sitios.escribir(o.sitios))
            putBoolean("vibrar", o.vibrar)
            putBoolean("cortinaSola", o.cortinaSola)
            putStringSet("visibles", o.visibles)
            putBoolean("cierra", o.cierra)
            putInt("cierreDesde", o.cierreDesde)
            putString("appCierre", o.appCierre)
            putBoolean("comentarios", o.voz.leerComentarios)
            putBoolean("regalos", o.voz.leerRegalos)
            putBoolean("agradecer", o.voz.agradecer)
            putBoolean("seguidores", o.voz.leerSeguidores)
            putBoolean("entradas", o.voz.leerEntradas)
            putString("modoNombre", o.voz.modoNombre.name)
            putInt("letras", o.voz.letras)
            putBoolean("filtrar", o.voz.filtrar)
            putString("palabras", o.voz.palabras.joinToString("\n"))
            putInt("juegoMinutos", o.juego.minutos)
            putBoolean("juegoSonido", o.juego.sonido)
            putString("juegoModo", o.juego.modo.name)
            putString("juegoPaises", o.juego.paises.joinToString(","))
            putString("juegoRitmo", o.juego.ritmo.name)
            putString("juegoEscalones", Juego.escribirEscalones(o.juego.escalones))
            putInt("juegoLlenar", o.juego.llenar)
            putInt("juegoTaps", o.juego.taps)
            putInt("juegoSeguir", o.juego.porSeguir)
            putFloat("juegoTallaMundo", o.juego.tallaMundo)
            putFloat("juegoTallaNaves", o.juego.tallaNaves)
            putFloat("juegoTallaNombres", o.juego.tallaNombres)
            putString("ruletas", Extras.escribirRuletas(o.ruletas))
            putInt("ruletaActual", o.ruletaActual)
            putString("notas", Extras.escribirNotas(o.notas))
            putString("bot", o.bot.escribir().toString())
            remove("marco") // ahora el marco va en la computadora
            putBoolean("traducir", o.traducir)
            putString("idiomas", o.idiomas.joinToString(","))
            putBoolean("enTodos", o.voz.enTodos)
            putString("variantes", JSONObject(o.voz.variantes.filterKeys { it in o.voz.palabras }.mapValues { JSONArray(it.value) }).toString())
            putBoolean("saltarRepetidos", o.voz.saltarRepetidos)
            putString("aQuien", o.voz.aQuien.name)
            putInt("donaDesde", o.voz.donaDesde)
            putInt("regaloDesde", o.voz.regaloDesde)
            putString("silenciados", o.silenciados.joinToString(","))
            putString("meta", o.meta?.let { "${it.que.name},${it.cuanto}" }.orEmpty())
            putBoolean("leerTraduccion", o.voz.leerTraduccion)
            putString("alertas", AlertasJson.escribir(o.alertas).toString())
        }
    }

    /** Lo que un administrador reparte: gustos de la app, nunca su @, sus archivos ni lo que protege su pantalla. */
    fun exportar(): JSONObject {
        cambiar { it }
        return JSONObject().apply {
            for ((k, v) in datos.all) if (seReparte(k)) put(k, if (v is Float) v.toDouble() else v)
            put("alertas", AlertasJson.escribir(opciones.value.alertas.sinArchivos()))
        }
    }

    /** Aplica lo repartido. Lo que no se conoce se ignora, y los audios e imágenes propios se conservan. */
    fun importar(j: JSONObject) {
        cambiar { it }
        val ahora = datos.all
        val mias = opciones.value
        datos.edit {
            for (k in j.keys()) if (seReparte(k)) when (ahora[k]) {
                is Boolean -> putBoolean(k, j.optBoolean(k)); is Int -> putInt(k, j.optInt(k)); is String -> putString(k, j.optString(k))
                is Float -> j.optDouble(k).takeIf { it.isFinite() }?.let { putFloat(k, it.toFloat()) }
                else -> Unit
            }
        }
        val nuevas = AlertasJson.leer(j.optJSONObject("alertas")).sinArchivos()
        val conMios = mias.alertas.cambios.entries.fold(nuevas) { a, (k, c) ->
            if (c.audios.isEmpty() && c.imagen == null) a else a.con(k, a.cambio(k).copy(audios = c.audios, imagen = c.imagen))
        }
        cambiar { leer().copy(usuario = mias.usuario, reinicios = mias.reinicios, alertas = if (j.has("alertas")) conMios else mias.alertas) }
    }

    /** La configuración de una persona en un archivo, para llevarla a otro teléfono, también a un iPhone. Sin contraseñas, audios ni fotos. */
    fun exportarMio(): String = exportar().apply {
        val o = opciones.value
        put("doxeombl", 1)
        put("personal", JSONObject().put("bot", o.bot.escribir()).put("usuario", o.usuario).put("silenciados", JSONArray(o.silenciados))
            .put("meta", o.meta?.let { JSONObject().put("que", it.que.name.lowercase()).put("cuanto", it.cuanto) } ?: JSONObject.NULL)
            .put("notas", JSONArray(Extras.escribirNotas(o.notas.filter { it.imagen == null && it.texto.isNotBlank() }))))
    }.toString(1)

    /** False si el archivo no es de DoxeoMbl. Lo que traiga cambia lo de aquí; los audios, las fotos y las notas de este teléfono se quedan. */
    fun importarMio(texto: String): Boolean {
        val j = runCatching { JSONObject(texto) }.getOrNull()?.takeIf { it.optInt("doxeombl") > 0 } ?: return false
        importar(j)
        val p = j.optJSONObject("personal") ?: return true
        cambiar { o ->
            val suyas = Extras.notas(p.optJSONArray("notas")?.toString()).orEmpty().filter { n -> n.imagen == null && o.notas.none { it.texto == n.texto } }.take(50)
            val callados = p.optJSONArray("silenciados")?.let { a -> List(a.length(), a::optString) }.orEmpty()
            val meta = p.optJSONObject("meta")?.let { m -> QueMeta.entries.find { it.name.equals(m.optString("que"), true) }?.let { q -> m.optLong("cuanto").takeIf { it > 0 }?.let { Meta(q, it) } } }
            o.copy(bot = p.optJSONObject("bot")?.let { OpcionesBot.leer(it) } ?: o.bot, silenciados = callados.fold(o.silenciados, Silencio::con), meta = meta ?: o.meta, usuario = p.optString("usuario").trim().removePrefix("@").take(40).ifEmpty { o.usuario }, notas = suyas.map { it.copy(id = java.util.UUID.randomUUID().toString()) } + o.notas)
        }
        return true
    }

    private fun seReparte(k: String) = ':' !in k && !k.startsWith("ventana") && k !in setOf("visibles", "cierra", "cierreDesde", "appCierre", "cortinaSola", "alertas", "usuario", "notas", "marco", "silenciados", "meta", "bot")

    /** Los últimos lives de esta cuenta. Unos pocos números cada uno. */
    var lives: List<Resumen>
        get() = Libreta.leer(datos.getString("lives:$cuenta", null))
        set(v) = datos.edit { putString("lives:$cuenta", Libreta.escribir(v)) }

    /** Para no aplicar dos veces lo que repartió el administrador. */
    var versionRepartida: Int
        get() = datos.getInt("repartida:$cuenta", 0)
        set(v) = datos.edit { putInt("repartida:$cuenta", v) }

    /** Se guarda aparte en vertical y en horizontal: cada juego deja libre un hueco distinto. */
    fun ventana(horizontal: Boolean, b: String = Bloque.CHAT.name): Ventana? {
        val v = datos.getString(claveVentana(horizontal, b), null)?.split(',')?.mapNotNull(String::toIntOrNull) ?: return null
        return if (v.size == 4) Ventana(v[0], v[1], v[2], v[3]) else null
    }

    fun guardar(horizontal: Boolean, v: Ventana, b: String = Bloque.CHAT.name) = datos.edit {
        putString(claveVentana(horizontal, b), "${v.x},${v.y},${v.ancho},${v.alto}")
    }

    /** Devuelve los bloques flotantes a su sitio y tamaño originales. */
    fun olvidarVentanas() {
        datos.edit { for (k in datos.all.keys) if (k.startsWith("ventana")) remove(k) }
        cambiar { it.copy(reinicios = it.reinicios + 1) }
    }

    private fun claveVentana(horizontal: Boolean, b: String) = "ventana$horizontal" + if (b == Bloque.CHAT.name) "" else b

    private fun leer(): Opciones {
        val d = Opciones()
        val v = d.voz
        return Opciones(
            vozActiva = datos.getBoolean("vozActiva", d.vozActiva),
            locutor = Locutor.entries.find { it.name == datos.getString("locutor", null) } ?: d.locutor,
            velocidad = datos.getFloat("velocidad", d.velocidad),
            pausa = datos.getFloat("pausa", d.pausa).coerceIn(0f, 15f),
            timbre = Timbre(datos.getFloat("tono", 1f).coerceIn(Timbre.TONOS), datos.getFloat("suavidad", 0f).coerceIn(0f, 1f), Efecto.entries.find { it.name.equals(datos.getString("efecto", ""), true) } ?: Efecto.NINGUNO),
            volumen = datos.getFloat("volumen", d.volumen),
            volumenMusica = datos.getFloat("volumenMusica", d.volumenMusica),
            bajarOtras = datos.getBoolean("bajarOtras", d.bajarOtras),
            tamanoTexto = datos.getFloat("tamanoTexto", d.tamanoTexto),
            opacidad = datos.getFloat("opacidad", d.opacidad),
            letra = datos.getFloat("letra", d.letra),
            posicionFija = datos.getBoolean("posicionFija", d.posicionFija),
            pantallaGrande = datos.getBoolean("pantallaGrande", d.pantallaGrande),
            regalosAparte = datos.getBoolean("regalosAparte", d.regalosAparte),
            rankingAparte = datos.getBoolean("rankingAparte", d.rankingAparte),
            letraRegalos = datos.getFloat("letraRegalos", d.letraRegalos),
            letraRanking = datos.getFloat("letraRanking", d.letraRanking),
            sitios = Sitios.leer(datos.getString("sitios", "")!!),
            vibrar = datos.getBoolean("vibrar", d.vibrar),
            cortinaSola = datos.getBoolean("cortinaSola", d.cortinaSola),
            visibles = datos.getStringSet("visibles", null)?.toSet() ?: d.visibles,
            cierra = datos.getBoolean("cierra", d.cierra),
            cierreDesde = datos.getInt("cierreDesde", d.cierreDesde),
            appCierre = datos.getString("appCierre", "")!!,
            juego = OpcionesJuego(
                modo = Modo.entries.find { it.name == datos.getString("juegoModo", null) } ?: d.juego.modo,
                paises = datos.getString("juegoPaises", null)?.split(',')
                    ?.filter { c -> Juego.PAISES.any { it.codigo == c } }?.takeIf { it.size == 9 } ?: d.juego.paises,
                ritmo = Ritmo.entries.find { it.name == datos.getString("juegoRitmo", null) } ?: d.juego.ritmo,
                minutos = datos.getInt("juegoMinutos", d.juego.minutos),
                sonido = datos.getBoolean("juegoSonido", d.juego.sonido),
                escalones = datos.getString("juegoEscalones", null)?.let(Juego::leerEscalones) ?: d.juego.escalones,
                llenar = datos.getInt("juegoLlenar", 0).coerceIn(0, 1_000_000),
                taps = datos.getInt("juegoTaps", d.juego.taps).coerceIn(0, 10_000),
                porSeguir = datos.getInt("juegoSeguir", d.juego.porSeguir).coerceIn(0, 10_000),
                tallaMundo = datos.getFloat("juegoTallaMundo", 1f).coerceIn(Sitios.MUNDO),
                tallaNaves = datos.getFloat("juegoTallaNaves", 1f).coerceIn(Sitios.NAVES),
                tallaNombres = datos.getFloat("juegoTallaNombres", 1f).coerceIn(Sitios.NAVES),
            ),
            // Antes había una sola, guardada con otro nombre.
            ruletas = Extras.ruletas(datos.getString("ruletas", null))
                ?: datos.getString("ruleta", null)?.split('\n')?.filter { it.isNotEmpty() }?.let { listOf(UnaRuleta("Mi ruleta", it)) } ?: d.ruletas,
            ruletaActual = datos.getInt("ruletaActual", 0),
            notas = Extras.notas(datos.getString("notas", null)),
            bot = OpcionesBot.leer(datos.getString("bot", null)),
            traducir = datos.getBoolean("traducir", d.traducir),
            idiomas = datos.getString("idiomas", "")!!.split(',').filter { it.isNotEmpty() }.toSet(),
            silenciados = datos.getString("silenciados", "")!!.split(',').filter { it.isNotEmpty() },
            meta = datos.getString("meta", "")!!.split(',').let { l -> QueMeta.entries.find { it.name == l[0] }?.let { q -> l.getOrNull(1)?.toLongOrNull()?.takeIf { it > 0 }?.let { Meta(q, it) } } },
            alertas = AlertasJson.leer(datos.getString("alertas", null)?.let { runCatching { JSONObject(it) }.getOrNull() }),
            voz = OpcionesVoz(
                leerComentarios = datos.getBoolean("comentarios", v.leerComentarios),
                leerRegalos = datos.getBoolean("regalos", v.leerRegalos),
                agradecer = datos.getBoolean("agradecer", v.agradecer),
                leerSeguidores = datos.getBoolean("seguidores", v.leerSeguidores),
                leerEntradas = datos.getBoolean("entradas", v.leerEntradas),
                modoNombre = ModoNombre.entries.find { it.name == datos.getString("modoNombre", null) } ?: v.modoNombre,
                letras = datos.getInt("letras", v.letras),
                filtrar = datos.getBoolean("filtrar", v.filtrar),
                palabras = datos.getString("palabras", null)?.split('\n')?.filter { it.isNotEmpty() } ?: v.palabras,
                saltarRepetidos = datos.getBoolean("saltarRepetidos", v.saltarRepetidos),
                aQuien = AQuien.entries.find { it.name == datos.getString("aQuien", null) } ?: v.aQuien,
                donaDesde = datos.getInt("donaDesde", v.donaDesde).coerceIn(1, 1_000_000),
                regaloDesde = datos.getInt("regaloDesde", v.regaloDesde).coerceIn(1, 1_000_000),
                leerTraduccion = datos.getBoolean("leerTraduccion", v.leerTraduccion),
                enTodos = datos.getBoolean("enTodos", v.enTodos),
                variantes = runCatching {
                    val j = JSONObject(datos.getString("variantes", "{}")!!)
                    j.keys().asSequence().associateWith { k -> j.getJSONArray(k).let { a -> List(a.length(), a::getString) } }
                }.getOrDefault(emptyMap()),
            ),
        )
    }
}
