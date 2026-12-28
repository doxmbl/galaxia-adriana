/* La mini pantalla de iPhone. La dirección trae la clave después de #; sin ella se ve un ejemplo. */
const $ = s => document.querySelector(s), v = $('#v'), dice = t => { $('#dice').textContent = t; };
const clave = /^#([0-9a-f]{64}\/[0-9a-f]{32})$/.exec(location.hash)?.[1], base = clave && `ventana/${clave}/`, enInicio = navigator.standalone === true;
let abierta = false, quieto = 0, antes = -1;

$('#que').textContent = clave ? 'Tu chat, escrito y leído en voz alta. Llega unos segundos después.' : 'Este es un ejemplo. Míralo flotar y hablar encima de tu juego.';
$('#con-live').hidden = false; $('#sin-live').hidden = !!clave; v.loop = !clave;
try { navigator.audioSession.type = 'playback'; } catch { /* solo existe en Safari */ }
const cargar = () => { v.src = clave ? base + 'lista.m3u8' : 'mini/prueba.mp4'; v.play().catch(() => {}); };

async function flotar() {
  dice(''); v.muted = false; if (clave && !abierta) fetch(base + 'hola').catch(() => {}); abierta = true;
  try {
    const suena = v.play(); if (!v.readyState) await suena; // sin video cargado, Safari no lo deja flotar
    if (v.webkitSupportsPresentationMode?.('picture-in-picture')) v.webkitSetPresentationMode('picture-in-picture');
    else if (document.pictureInPictureEnabled) await v.requestPictureInPicture(); else throw 0;
    await suena;
  } catch { dice('No se abrió. Espera a que se vea el video y toca otra vez.'); }
}
$('#flotar').onclick = flotar;

/** Si el video se queda parado (sin internet, una llamada), se vuelve a cargar solo. */
async function revisar() {
  if (v.currentTime !== antes) { antes = v.currentTime; quieto = 0; return; }
  if (!clave || v.paused && v.readyState > 2 && abierta && !document.hidden || ++quieto < 4) return; quieto = 0;
  try { const r = await fetch(base + 'lista.m3u8', { cache: 'no-store' }); if (r.status === 404) { dice('Tu live terminó o cambió. Vuelve a DoxeoMbl y abre la mini pantalla otra vez.'); return; } if (r.ok) cargar(); } catch { dice('Sin internet. Sigo intentando.'); }
}
v.addEventListener('playing', () => dice(''));
if (enInicio) {
  dice('Desde el icono de inicio la mini pantalla no flota. Ábrela en Safari.'); v.hidden = $('#flotar').hidden = true;
  const a = $('#safari'); a.hidden = false; a.href = location.href.replace(/^https:/, 'x-safari-https:');
} else { cargar(); setInterval(revisar, 3000); addEventListener('hashchange', () => location.reload()); }
