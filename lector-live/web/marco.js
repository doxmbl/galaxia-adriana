'use strict';
/* Aquí se prepara el marco. La contraseña solo va a la cuenta; la sesión que nace es la del marco y esta página no la guarda. */
const SERVIDOR = 'https://mqkhkywzedvcnlgbdlou.supabase.co', PUBLICA = 'sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w';
const $ = s => document.querySelector(s), f = $('#aspecto'), sitio = $('#live'), dice = t => { $('#dice').textContent = t; };
const nodo = (q, p = {}, ...h) => { const n = Object.assign(document.createElement(q), p); n.append(...h); return n; };
const leer = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin memoria */ } };
const REDES = ['TikTok', 'Instagram', 'Kick', 'YouTube', 'Facebook', 'Discord', 'WhatsApp', 'Twitch'];
const o = { ...MarcoPC.FABRICA, ...leer('doxeombl-marco-pc') }; let clave = leer('doxeombl-marco-clave'), espera = 0;

if (/Android|iPhone|iPod/i.test(navigator.userAgent)) { document.body.classList.add('en-telefono'); $('#en-telefono').hidden = false; $('#direccion').textContent = location.host + '/marco'; }

$('#estilos').append(...Object.entries(Marcos.ESTILOS).map(([k, e]) => { const s = nodo('span', {}, e.nombre); s.style.backgroundImage = `linear-gradient(transparent 30%, #0e0709e6), url(marcos/arte/${k}-2.webp)`; return nodo('label', {}, nodo('input', { type: 'radio', name: 'estilo', value: k }), s); }));
$('#redes').append(...[0, 1, 2].map(i => { const s = nodo('select', { name: 'red' + i, ariaLabel: `Red ${i + 1}` }, ...REDES.map(r => nodo('option', {}, r))); return nodo('div', { className: 'par' }, s, nodo('input', { name: 'quien' + i, maxLength: 24, autocomplete: 'off', ariaLabel: `Tu usuario en la red ${i + 1}`, placeholder: 'Tu usuario' })); }));
$('#datos').append(...Object.entries(Marcos.DATOS).map(([k, n]) => nodo('label', {}, nodo('input', { type: 'checkbox', name: 'datos', value: k }), n)));
f.estilo.value = o.estilo; f.titulo.value = o.titulo; f.pc.value = o.floja ? 'floja' : 'buena'; f.alto.value = o.alto; f.largo.checked = o.largo; for (const x of f.datos) x.checked = o.datos.includes(x.value);
o.redes.forEach(([r, q], i) => { f['red' + i].value = r; f['quien' + i].value = q; });

MarcoPC.poner(sitio, o); MarcoPC.montar(sitio);
/** Sin nombre todavía, la vista previa enseña dónde va. */
const ver = () => MarcoPC.poner(sitio, { ...o, titulo: o.titulo || 'TU NOMBRE', redes: o.redes.some(x => x[1]) ? o.redes : [['TikTok', '@tu_usuario'], ['Instagram', '@tu_usuario'], ['Kick', 'tu_usuario']] }); ver();
f.onsubmit = e => e.preventDefault();
f.oninput = () => {
  Object.assign(o, { estilo: f.estilo.value, titulo: f.titulo.value.trim(), redes: [0, 1, 2].map(i => [f['red' + i].value, f['quien' + i].value.trim()]), datos: [...f.datos].filter(x => x.checked).map(x => x.value), floja: f.pc.value === 'floja', alto: +f.alto.value, largo: f.largo.checked });
  guardar('doxeombl-marco-pc', o); ver(); if (clave) { clearTimeout(espera); espera = setTimeout(mandar, 700); }
};
const pedir = (cuerpo, token) => fetch('marco', { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify(cuerpo) });
async function mandar() {
  try { const r = await pedir({ accion: 'poner', clave, o }); if (r.status === 404) { clave = null; guardar('doxeombl-marco-clave', null); pintar(); dice('Tu enlace ya no sirve. Entra otra vez para crear otro.'); } else dice(r.ok ? '' : 'No se guardó el último cambio. Espera un minuto y cambia algo otra vez.'); }
  catch { dice('Sin internet. El último cambio no llegó a LIVE Studio.'); }
}
function pintar() { $('#entrar').hidden = !!clave; $('#listo').hidden = !clave; if (clave) $('#enlace').value = `${location.origin}/marco/${clave}`; }
pintar();

$('#entrar').onsubmit = async e => {
  e.preventDefault(); const x = e.target, b = $('#entrar button'), usuario = x.usuario.value.trim().replace(/^@/, ''); if (!/^[a-z0-9._]{2,24}$/i.test(usuario)) return dice('Ese usuario de TikTok no es válido. Escríbelo sin espacios, como sale en tu perfil.');
  b.disabled = true; dice('');
  try {
    const r = await fetch(SERVIDOR + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: PUBLICA, 'content-type': 'application/json' }, body: JSON.stringify({ email: x.correo.value.trim(), password: x.clave.value }) }), j = await r.json().catch(() => ({}));
    if (!r.ok) return dice({ invalid_credentials: 'El correo o la contraseña no son correctos.', over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.' }[j.error_code] || `No se pudo entrar (${r.status}). Inténtalo de nuevo.`);
    const s = await pedir({ accion: 'crear', usuario, renovar: j.refresh_token, o }, j.access_token), k = await s.json().catch(() => ({}));
    if (!s.ok) return dice(s.status === 401 ? 'Tu cuenta no tiene acceso ahora. Pregúntale al administrador.' : 'No se pudo crear el enlace. Prueba otra vez en un minuto.');
    clave = k.clave; guardar('doxeombl-marco-clave', clave); x.clave.value = ''; pintar(); $('#copiar').focus();
  } catch { dice('Sin conexión a internet.'); } finally { b.disabled = false; }
};
$('#copiar').onclick = async () => { try { await navigator.clipboard.writeText($('#enlace').value); } catch { $('#enlace').select(); document.execCommand('copy'); } $('#copiar').textContent = 'Copiado'; setTimeout(() => { $('#copiar').textContent = 'Copiar enlace'; }, 2000); };
$('#otra').onclick = () => { $('#entrar').hidden = false; $('#listo').hidden = true; $('#entrar').usuario.focus(); };
const gente = ['Sofía', 'Mateo', 'Vale', 'Nico']; let n = 0;
$('#probar').onclick = () => Marcos.evento({ tipo: 'regalo', id: 'p' + n % 4, nombre: gente[n++ % 4], regalo: '5 rosas', cantidad: 1, monedas: 5 * n });

// ---------- El marco como imagen: para la computadora más floja ----------
const cargar = u => new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = no; i.src = u; });
async function dibujar() {
  const W = 1080, H = 1920, c = nodo('canvas', { width: W, height: H }), x = c.getContext('2d'), e = Marcos.ESTILOS[o.estilo], letra = `m-${o.estilo}`, h1 = Math.round(H * o.alto / 100), h2 = Math.round(H * MarcoPC.juego(o) / 100), y2 = h1 + h2;
  const [a, b] = await Promise.all([1, 2].map(i => cargar(`marcos/arte/${o.estilo}-${i}.webp`))); await Promise.all([document.fonts.load(`80px ${letra}`), document.fonts.load('700 40px Nunito')]);
  const cubre = (i, y, h, dx, dy) => { const k = Math.max(W / i.width, h / i.height), w = W / k, z = h / k; x.drawImage(i, (i.width - w) * dx, (i.height - z) * dy, w, z, 0, y, W, h); };
  cubre(a, 0, h1, .5, .6); cubre(b, y2, H - y2, 1, .12); const s = x.createLinearGradient(0, 0, W * .6, 0); s.addColorStop(0, '#000b'); s.addColorStop(1, '#0000'); x.fillStyle = s; x.fillRect(0, y2, W, H - y2);
  x.shadowColor = e.c; x.shadowBlur = 24; x.fillStyle = e.k; x.fillRect(0, h1 - 5, W, 5); x.fillRect(0, y2, W, 5); x.shadowBlur = 0; x.textBaseline = 'middle';
  if (o.titulo) {
    let t = 130; do { x.font = `${t}px ${letra}`; t -= 4; } while (x.measureText(o.titulo).width > W * .76 && t > 30);
    x.save(); x.textAlign = 'center'; x.translate(W / 2, H * .14 + (h1 - H * .14) / 2); if (o.estilo !== 'cubos') x.rotate(-.04); x.lineJoin = 'round'; x.lineWidth = t * .24; x.strokeStyle = '#0a0304'; x.shadowColor = e.c; x.shadowBlur = 20; x.strokeText(o.titulo, 0, 0); x.shadowBlur = 0;
    const g = x.createLinearGradient(0, -t / 2, 0, t / 2); g.addColorStop(.3, '#fff'); g.addColorStop(.7, e.k); g.addColorStop(1, e.c); x.fillStyle = g; x.fillText(o.titulo, 0, 0); x.restore();
  }
  o.redes.filter(r => r[1]).forEach(([red, quien], i) => {
    const w = 500, h = 112, X = W * .1, Y = y2 + 44 + i * 142; x.save(); x.translate(X, Y); const p = new Path2D(Marcos.FORMAS[o.estilo](w, h, h * .13)); x.fillStyle = '#0a0405d0'; x.fill(p); x.strokeStyle = e.c; x.lineWidth = 4; x.shadowColor = e.c; x.shadowBlur = 12; x.stroke(p); x.shadowBlur = 0;
    x.save(); x.translate(34, h / 2 - 26); x.scale(52 / 24, 52 / 24); x.fillStyle = e.c; x.fill(new Path2D(Marcos.ICONOS[red] || Marcos.ICONOS.comentario), 'evenodd'); x.restore();
    x.fillStyle = e.k; x.font = `30px ${letra}`; x.fillText(red, 108, 38); x.fillStyle = '#fff'; let t = 40; do { x.font = `700 ${t}px Nunito`; t -= 2; } while (x.measureText(quien).width > w - 150 && t > 16); x.fillText(quien, 108, 78); x.restore();
  });
  return c;
}
$('#imagen').onclick = async () => {
  try { const c = await dibujar(), u = URL.createObjectURL(await new Promise(r => c.toBlob(r, 'image/png'))); nodo('a', { href: u, download: 'marco-doxeombl.png' }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
  catch { dice('No se pudo hacer la imagen. Recarga la página y prueba otra vez.'); }
};
