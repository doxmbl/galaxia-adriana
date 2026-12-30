'use strict';
// Dirección de la app (functions/descargar.js). Vacía, la página dice a quién pedirla.
const APK = '/descargar';
const $ = s => document.querySelector(s), nodo = (q, p = {}, ...h) => { const n = Object.assign(document.createElement(q), p); n.append(...h); return n; };

// Primero el teléfono de quien mira.
const esAndroid = /Android/i.test(navigator.userAgent), esApple = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (esAndroid) { const a = $('.accesos'); a.prepend(a.lastElementChild); $('.mitades').prepend($('#android')); }
if (!esAndroid && !esApple) $('[data-para=iphone]').textContent = 'Abrir en iPhone o computadora';
if (APK) { for (const a of [$('#descarga'), $('[data-para=android]')]) { a.href = APK; a.hidden = false; } $('#sin-enlace').hidden = true; $('#antiguo').hidden = false; }

// Regalos
const sitio = $('#escenario'), escenario = new Escenario(sitio); let turno = 0;
$('#lista').append(...ESCENAS.map(s => nodo('button', { type: 'button', onclick: async () => {
  const t = ++turno, [audio, texto] = s.frases[Math.random() * s.frases.length | 0]; Sonar.despertar(); $('#escenario > p')?.remove();
  if (sitio.getBoundingClientRect().bottom > innerHeight + 80 || sitio.getBoundingClientRect().top < -80) sitio.scrollIntoView({ block: 'center', behavior: 'smooth' });
  escenario.mostrar({ escena: s, nombre: 'Luna', detalle: `te regaló: ${s.nombre.toLowerCase()}`, dicho: texto });
  Sonar.tocar(`son/${s.sonido}.mp3`, .6, 5); await new Promise(r => setTimeout(r, 450)); if (t === turno) await Promise.all([Sonar.tocar(`voz/${audio}.mp3`, .95), new Promise(r => setTimeout(r, 2600))]); if (t === turno) escenario.ocultar();
} }, nodo('img', { src: `img/${s.clave}.webp`, alt: '', loading: 'lazy', width: 256, height: 256 }), nodo('span', {}, s.nombre))));

// Marcos
const redes = [['TikTok', '@tu_usuario'], ['Instagram', '@tu_usuario'], ['Kick', 'tu_usuario']], quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
let puestos = false; const poner = k => { for (const b of $('#estilos').children) b.setAttribute('aria-pressed', b.dataset.k === k); Marcos.poner({ estilo: k, titulo: 'TU NOMBRE', redes, datos: ['regalo', 'donador', 'seguidor'], movimiento: !quieto }); };
$('#estilos').append(...Object.entries(Marcos.ESTILOS).map(([k, e]) => { const b = nodo('button', { type: 'button', onclick: () => poner(k) }, e.nombre); b.dataset.k = k; b.style.backgroundImage = `linear-gradient(transparent 30%, #0e0709e6), url(marcos/arte/${k}-2.webp)`; return b; }));
// El dibujo en movimiento gasta: solo empieza cuando se va a ver.
new IntersectionObserver((v, o) => { if (puestos || !v.some(x => x.isIntersecting)) return; puestos = true; o.disconnect(); new Marcos.Tira($('#m-arriba'), true); new Marcos.Tira($('#m-abajo'), false); poner('vacio'); Marcos.evento({ tipo: 'seguidor', id: 'a', nombre: 'Dani' }); }, { rootMargin: '300px' }).observe($('#marcos'));
const gente = ['Sofía', 'Mateo', 'Vale', 'Nico']; let n = 0;
$('#donar').onclick = () => { Sonar.despertar(); Sonar.tocar('son/magia.mp3', .6, 4); Marcos.evento({ tipo: 'regalo', id: 'p' + n % 4, nombre: gente[n++ % 4], regalo: 'Rosa', cantidad: 5, monedas: 5 * n }); };

// Tabla
const si = 'Sí', no = 'No';
for (const [que, i, a] of [['Leer el chat en voz alta', si, si], ['Alertas con tus audios', si, si], ['Escape, El pollo, Arena, Guerra y ruletas', si, si], ['Marco para tu live, con computadora', si, si], ['Notas y fotos flotantes', si, si], ['Clasificación por personas y países', si, si], ['Avisos de regalos encima del juego', si, si], ['Chat flotando y hablando sobre el juego', si, si], ['Traducir comentarios de otros idiomas', si, si], ['Bloquear palabras en 14 idiomas', si, si], ['Planeta y luna', no, si], ['Tu música de fondo', si, si], ['Exportar tu configuración a otro teléfono', si, si], ['Un regalo que cierra tu juego', no, si]])
  $('#tabla').append(nodo('tr', {}, nodo('th', { scope: 'row' }, que), nodo('td', { className: i === si ? 'si' : 'no' }, i), nodo('td', { className: a === si ? 'si' : 'no' }, a)));
