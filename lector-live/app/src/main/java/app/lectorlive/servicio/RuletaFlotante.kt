package app.lectorlive.servicio

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import app.lectorlive.Ajustes
import app.lectorlive.ui.GiroRuleta
import app.lectorlive.ui.Ruleta
import app.lectorlive.ui.TemaLector
import app.lectorlive.ui.Tinta
import kotlinx.coroutines.launch

/** La ruleta en su propia ventana, para girarla sin salir del juego. */
internal class RuletaFlotante(c: Context, private val ajustes: Ajustes, private val alSalir: (String) -> Unit) {
    private val dueno = Dueno()
    private val giro = GiroRuleta()
    private val dibujo = ComposeView(c).apply {
        setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindow)
        setContent {
            val o by ajustes.opciones.collectAsState()
            val alcance = rememberCoroutineScope()
            LaunchedEffect(o.ruleta.nombre, o.ruletaActual) { titular() }
            TemaLector(1f) {
                Column(Modifier.fillMaxWidth().padding(8.dp, 0.dp, 8.dp, 8.dp), Arrangement.spacedBy(2.dp), Alignment.CenterHorizontally) {
                    Ruleta(o.ruleta.opciones, giro, Modifier.fillMaxWidth()) { alcance.launch { giro.girar(o.ruleta.opciones, alSalir) } }
                    Text(
                        giro.salio ?: if (giro.girando) "¿Qué saldrá?" else if (o.ruleta.opciones.size < 2) "Pon dos opciones en la app" else "Toca el centro para girar",
                        Modifier.fillMaxWidth().heightIn(min = 34.dp).padding(horizontal = 26.dp), color = if (giro.salio != null) Tinta.Sol else Tinta.Niebla,
                        style = if (giro.salio != null) MaterialTheme.typography.headlineSmall else MaterialTheme.typography.titleMedium,
                        textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
    val marco = Marco(c, "Ruleta", dibujo, false, "›" to "Siguiente ruleta", "✕" to "Cerrar").also { m ->
        // Compose busca a su dueño en lo más alto de la ventana.
        m.setViewTreeLifecycleOwner(dueno)
        m.setViewTreeSavedStateRegistryOwner(dueno)
        m.menos.setOnClickListener {
            if (!giro.girando) { giro.salio = null; ajustes.cambiar { it.copy(ruletaActual = (it.ruletaActual + 1) % it.ruletas.size) } }
        }
    }

    private fun titular() {
        val o = ajustes.opciones.value
        marco.titular(o.ruleta.nombre)
        marco.menos.visibility = if (o.ruletas.size > 1) android.view.View.VISIBLE else android.view.View.GONE
    }

    fun abrir() { giro.salio = null; titular(); dueno.pasar(Lifecycle.State.RESUMED) }
    fun cerrar() { giro.girando = false; dueno.pasar(Lifecycle.State.CREATED) }

    private class Dueno : SavedStateRegistryOwner {
        private val vida = LifecycleRegistry(this)
        private val guardado = SavedStateRegistryController.create(this).apply { performRestore(null) }
        override val lifecycle: Lifecycle get() = vida
        override val savedStateRegistry get() = guardado.savedStateRegistry
        fun pasar(s: Lifecycle.State) { vida.currentState = s }
    }
}
