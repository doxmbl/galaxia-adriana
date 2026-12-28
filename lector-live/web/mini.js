/* Prueba: ¿un video flotante se ve y se oye encima del juego en iPhone? */
const v = document.querySelector('#v'), dice = t => { document.querySelector('#dice').textContent = t; };
const enInicio = navigator.standalone === true;
/** clase: cómo le pide Safari el sonido al iPhone. «playback» manda sola; «ambient» convive con el juego. */
async function flotar(clase) {
  dice(''); try { navigator.audioSession.type = clase; } catch { /* solo existe en Safari */ }
  try {
    const suena = v.play(); if (!v.readyState) await suena; // sin video cargado, Safari no lo deja flotar
    if (v.webkitSupportsPresentationMode?.('picture-in-picture')) v.webkitSetPresentationMode('picture-in-picture');
    else if (document.pictureInPictureEnabled) await v.requestPictureInPicture(); else throw 0;
    await suena;
  } catch { dice(enInicio ? 'Desde el icono de inicio no se puede. Abre esta página en Safari.' : 'No se abrió la mini pantalla. Prueba otra vez, o toca el video y busca el botón de los dos cuadritos.'); }
}
document.querySelector('#uno').onclick = () => flotar('playback'); document.querySelector('#dos').onclick = () => flotar('ambient');
if (enInicio) { dice('Desde el icono de inicio la mini pantalla no sale. Ábrela en Safari.'); const a = document.querySelector('#safari'); a.hidden = false; a.href = location.href.replace(/^https:/, 'x-safari-https:'); document.querySelector('#uno').hidden = document.querySelector('#dos').hidden = true; }
