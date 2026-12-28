/* La pantalla flotante. La dirección trae la clave después de #; sin ella se ve un ejemplo. */
const $ = s => document.querySelector(s), v = $('#v'), dice = t => { $('#dice').textContent = t; };
const clave = /^#([0-9a-f]{64}\/[0-9a-f]{32})$/.exec(location.hash)?.[1], base = clave && `ventana/${clave}/`, enInicio = navigator.standalone === true;
let abierta = false, quieto = 0, antes = -1;

$('#que').textContent = clave ? 'Tu chat, escrito y leído en voz alta. Llega unos segundos después.' : 'Este es un ejemplo. Míralo flotar y hablar encima de tu juego.';
$('#con-live').hidden = false; $('#sin-live').hidden = !!clave; v.loop = !clave;
try { navigator.audioSession.type = 'playback'; } catch { /* solo existe en Safari */ }
const puede = !clave || !!v.canPlayType('application/vnd.apple.mpegurl'); if (!puede) dice('Este navegador no puede abrirla. En iPhone usa Safari y en Android usa Chrome.');
const cargar = () => { if (!puede) return; v.src = clave ? base + 'lista.m3u8' : 'mini/prueba.mp4'; v.play().catch(() => {}); };

async function flotar() {
  callar(); dice(''); v.muted = false; if (clave && !abierta) fetch(base + 'hola').catch(() => {}); abierta = true;
  try {
    const suena = v.play(); if (!v.readyState) await suena; // sin video cargado, Safari no lo deja flotar
    if (v.webkitSupportsPresentationMode?.('picture-in-picture')) v.webkitSetPresentationMode('picture-in-picture');
    else if (document.pictureInPictureEnabled) await v.requestPictureInPicture(); else throw 0;
    await suena;
  } catch { dice('No se abrió. Espera a que se vea el video y toca otra vez.'); }
}
$('#flotar').onclick = flotar;

/** Solo voz: el mismo sonido, sin video que flote. */
let solo = null;
function callar() { if (solo) { solo.pause(); solo.removeAttribute('src'); solo.load(); solo = null; } $('#voz').setAttribute('aria-pressed', false); $('#voz').textContent = 'Solo voz, sin tapar nada'; }
$('#voz').onclick = async () => {
  if (solo) { callar(); v.play().catch(() => {}); return; }
  dice(''); v.pause(); if (clave) fetch(base + 'hola').catch(() => {}); solo = new Audio(clave ? base + 'lista.m3u8' : 'mini/prueba.mp4'); solo.loop = !clave;
  $('#voz').setAttribute('aria-pressed', true); $('#voz').textContent = 'Parar la voz'; try { await solo.play(); dice('Ya suena. Entra a tu juego.'); } catch { callar(); dice('No sonó. Toca otra vez.'); }
};

$('#formas').hidden = !clave;
const marcar = f => document.querySelectorAll('#formas button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
$('#formas').onclick = async e => {
  const f = e.target.dataset.f; if (!f) return; marcar(f); dice('Cambiando…');
  try { const r = await fetch(base + f); if (!r.ok) throw 0; dice(''); if (!solo) cargar(); } catch { dice('No se pudo cambiar. Toca otra vez.'); }
};
v.addEventListener('loadedmetadata', () => marcar(v.videoHeight < 200 ? 'cinta' : v.videoWidth > v.videoHeight ? 'ancha' : 'alta'));

/** Si el video se queda parado (sin internet, una llamada), se vuelve a cargar solo. */
async function revisar() {
  const suena = solo || v; if (suena.currentTime !== antes) { antes = suena.currentTime; quieto = 0; return; }
  if (!clave || suena.paused && suena.readyState > 2 && abierta && !document.hidden || ++quieto < 4) return; quieto = 0;
  try { const r = await fetch(base + 'lista.m3u8', { cache: 'no-store' }); if (r.status === 429) { quieto = -20; dice('Se acabó el cupo gratis de hoy o hay demasiadas abiertas a la vez. Sigo probando. Mientras, enciende «Avisarme mientras juego» en Alertas y los regalos te llegan como letrero.'); return; } if (r.status === 404) { dice('Tu live terminó o cambió. Vuelve a DoxeoMbl y toca «Pantalla flotante» otra vez.'); return; } if (r.ok) { if (solo) { solo.src = base + 'lista.m3u8'; solo.play().catch(() => {}); } else cargar(); } } catch { dice('Sin internet. Sigo intentando.'); }
}
v.addEventListener('playing', () => dice(''));
if (enInicio) {
  dice('Desde el icono de inicio la pantalla no flota. Ábrela en Safari.'); v.hidden = $('#flotar').hidden = true;
  const a = $('#safari'); a.hidden = false; a.href = location.href.replace(/^https:/, 'x-safari-https:');
} else { cargar(); setInterval(revisar, 3000); addEventListener('hashchange', () => location.reload()); }
