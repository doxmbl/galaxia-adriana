package app.lectorlive.servicio

import android.util.Log
import com.google.android.gms.tasks.Task
import com.google.mlkit.nl.languageid.LanguageIdentification
import com.google.mlkit.nl.languageid.LanguageIdentificationOptions
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Pasa al español lo que se escribe en otro idioma, dentro del teléfono: los comentarios no salen a ningún
 * servicio. La primera vez que aparece un idioma se baja su diccionario (unos 30 MB) y mientras tanto no traduce.
 */
class Traductor(private val avisar: (String) -> Unit) {
    private val idiomas = LanguageIdentification.getClient(LanguageIdentificationOptions.Builder().setConfidenceThreshold(.6f).build())
    private val abiertos = HashMap<String, Translator>()
    private val listos = HashSet<String>()
    private val bajando = HashSet<String>()

    /** Null si ya está en español, si no se reconoce o si el idioma aún no está listo. */
    suspend fun alEspanol(texto: String, elegidos: Set<String> = emptySet()): String? = try {
        val limpio = texto.trim()
        if (limpio.count(Char::isLetter) < 3) null
        else {
            val idioma = TranslateLanguage.fromLanguageTag(idiomas.identifyLanguage(limpio).esperar().let { if (it == "fil") "tl" else it })
            if (idioma == null || idioma == TranslateLanguage.SPANISH || elegidos.isNotEmpty() && idioma !in elegidos) null
            else {
                val t = abiertos.getOrPut(idioma) { Translation.getClient(TranslatorOptions.Builder().setSourceLanguage(idioma).setTargetLanguage(TranslateLanguage.SPANISH).build()) }
                if (idioma in listos) t.translate(limpio).esperar().trim().takeIf { it.isNotEmpty() && !it.equals(limpio, true) }
                else { bajar(idioma, t); null }
            }
        }
    } catch (e: CancellationException) { throw e } catch (e: Exception) { Log.w("Traductor", "No se pudo traducir", e); null }

    private fun bajar(idioma: String, t: Translator) {
        if (!bajando.add(idioma)) return
        val nombre = java.util.Locale.forLanguageTag(idioma).getDisplayLanguage(java.util.Locale.forLanguageTag("es"))
        avisar("Preparando el traductor: $nombre…")
        t.downloadModelIfNeeded()
            .addOnSuccessListener { listos += idioma; bajando -= idioma; avisar("Traductor listo: $nombre") }
            .addOnFailureListener { bajando -= idioma; avisar("No se pudo bajar el idioma $nombre. Revisa tu internet y el espacio libre.") }
    }

    fun cerrar() { idiomas.close(); abiertos.values.forEach(Translator::close); abiertos.clear() }

    companion object {
        /** Los que se pueden elegir uno por uno. Con «Todos» entran también los demás que reconoce el teléfono. */
        val IDIOMAS = linkedMapOf("en" to "Inglés", "pt" to "Portugués", "fr" to "Francés", "it" to "Italiano", "de" to "Alemán", "ru" to "Ruso", "ar" to "Árabe",
            "zh" to "Chino", "ja" to "Japonés", "ko" to "Coreano", "tr" to "Turco", "tl" to "Filipino", "id" to "Indonesio", "hi" to "Hindi")
    }

    private suspend fun <T> Task<T>.esperar(): T = suspendCancellableCoroutine { c ->
        addOnSuccessListener { c.resume(it) }
        addOnFailureListener { c.resumeWithException(it) }
        addOnCanceledListener { c.cancel() }
    }
}
