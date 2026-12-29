/* Sonido, voz y animación de cada regalo. Lo usan la página y el lector. */
const Sonar = (() => {
  'use strict';
  let c = null, ganancia, clase = 'playback'; const datos = new Map();
  /** Hay que llamarlo desde un toque: los navegadores no dejan sonar antes. */
  function despertar() {
    if (!c) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      c = new C(); ganancia = c.createGain(); ganancia.connect(c.destination);
      mezclar(clase === 'ambient');
    }
    if (c.state !== 'running') c.resume().catch(() => {});
  }
  // Un audio propio llega cada vez con otra dirección: guardarlos todos llenaría la memoria en un live largo.
  const traer = ruta => { if (ruta.startsWith('blob:')) return fetch(ruta).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)); if (!datos.has(ruta)) { const p = fetch(ruta).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)); p.catch(() => datos.delete(ruta)); datos.set(ruta, p); } return datos.get(ruta); };
  /** Spotify, YouTube o una llamada pueden quitarle el sonido a la página: antes de cada alerta se pide de vuelta. */
  async function recuperar() {
    if (c.state !== 'running') await Promise.race([c.resume().catch(() => {}), new Promise(r => setTimeout(r, 600))]);
    return c.state === 'running';
  }
  /** Termina cuando acaba de sonar, o a los [tope] segundos. */
  async function tocar(ruta, volumen = 1, tope = 15) {
    if (!c || !await recuperar()) return;
    try {
      const f = c.createBufferSource(), g = c.createGain(); f.buffer = await traer(ruta); g.gain.value = volumen; f.connect(g).connect(ganancia);
      const s = Math.min(tope, f.buffer.duration); f.start(0, 0, s); await new Promise(r => { f.onended = r; setTimeout(r, s * 1000 + 300); });
    } catch { /* sin ese audio, sigue el dibujo */ }
  }
  /** Sí: convive con Spotify y otras apps. No: suena aunque el iPhone esté en silencio, pero las pausa. */
  function mezclar(si) { clase = si ? 'ambient' : 'playback'; try { navigator.audioSession.type = clase; } catch { /* solo existe en Safari */ } }
  /** Pasa un <audio> por aquí: en iPhone es la única forma de cambiarle el volumen. */
  function fuente(a) { despertar(); if (!c) return null; const g = c.createGain(); c.createMediaElementSource(a).connect(g).connect(c.destination); return g; }
  let diciendo = null;
  /** Audio ya hecho, de la voz de la app. False si el teléfono no deja sonar ahora. */
  async function decir(s, hz, volumen = 1) {
    despertar(); if (!c || !await recuperar()) return false;
    const b = c.createBuffer(1, s.length, hz), d = b.getChannelData(0), g = c.createGain(), f = diciendo = c.createBufferSource(); for (let i = 0; i < s.length; i++) d[i] = s[i] / 32768;
    f.buffer = b; g.gain.value = volumen; f.connect(g).connect(ganancia); f.start(); await new Promise(r => { f.onended = r; setTimeout(r, b.duration * 1000 + 400); }); if (diciendo === f) diciendo = null; return true;
  }
  function callar() { try { diciendo?.stop(); } catch { /* ya había terminado */ } diciendo = null; }
  return { despertar, tocar, mezclar, fuente, decir, callar };
})();

class Escenario {
  /** [sitio]: elemento donde sale la alerta. */
  constructor(sitio) {
    this.caja = document.createElement('div'); this.caja.className = 'alerta'; this.caja.hidden = true; this.caja.setAttribute('aria-live', 'polite');
    this.caja.innerHTML = '<canvas></canvas><img alt=""><p class="quien"></p><p class="que"></p><p class="dicho"></p>'; sitio.append(this.caja);
    [this.lienzo, this.dibujo, this.quien, this.que, this.dicho] = this.caja.children; this.g = this.lienzo.getContext('2d'); this.turno = 0;
  }
  mostrar({ escena, nombre, detalle, dicho = '', grande = false }) {
    this.caja.hidden = false; this.caja.style.setProperty('--tinte', escena.color); this.caja.classList.toggle('grande', grande);
    this.dibujo.src = `img/${escena.clave}.webp`; this.quien.textContent = nombre; this.que.textContent = detalle; this.dicho.textContent = dicho;
    this.dibujo.className = ''; void this.dibujo.offsetWidth; this.dibujo.className = 'e-' + escena.entrada; this.caja.classList.remove('sale'); this.caja.style.animation = 'none'; void this.caja.offsetWidth; this.caja.style.animation = '';
    const t = ++this.turno; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.chispas(escena, grande, t);
  }
  ocultar() { const t = ++this.turno; this.caja.classList.add('sale'); setTimeout(() => { if (t === this.turno) { this.caja.hidden = true; this.caja.classList.remove('sale'); } }, 260); }
  chispas(escena, grande, turno) {
    const L = this.lienzo, g = this.g, d = Math.min(2, devicePixelRatio || 1), w = L.width = L.clientWidth * d, h = L.height = L.clientHeight * d, r = () => Math.random();
    const forma = { corazones: '♥', petalos: 'p', estrellas: '★', monedas: 'm', confeti: 'c', copos: '❄', rayos: 'r', fuego: 'f', burbujas: 'b', notas: '♪' }[escena.chispa];
    const colores = { corazones: ['#ff5c8a', '#ffd0dc'], petalos: ['#ff4d6d', '#b8142f'], estrellas: ['#ffd75e', '#fff7ea'], monedas: ['#ffc53d'], confeti: ['#ffc53d', '#e0243f', '#3fd58a', '#7ab8ff', '#fff7ea'], copos: ['#d9f6ff'], rayos: ['#ffe14d'], fuego: ['#ff7a3d', '#ffc53d', '#ff3b2e'], burbujas: ['#c9b3ff'], notas: ['#ffc53d', '#fff7ea'] }[escena.chispa];
    const lista = Array.from({ length: grande ? 90 : 46 }, () => { const a = r() * 6.283, v = (.25 + r() * .75) * h * .62; return { x: w / 2, y: h * .42, vx: Math.cos(a) * v, vy: Math.sin(a) * v - h * .18, t: (10 + r() * 16) * d, g: r() * 6.28, vg: (r() - .5) * 6, c: colores[r() * colores.length | 0], e: r() * .35 }; });
    const inicio = performance.now(); let antes = inicio;
    const paso = ahora => {
      if (turno !== this.turno) return g.clearRect(0, 0, w, h);
      const dt = Math.min(.05, (ahora - antes) / 1000), s = (ahora - inicio) / 1000; antes = ahora; g.clearRect(0, 0, w, h);
      for (const p of lista) {
        const v = (s - p.e) / 2.2; if (v < 0 || v > 1) continue;
        p.vx *= 1 - dt * 1.5; p.vy += h * .42 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.g += p.vg * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.g); g.globalAlpha = Math.min(1, (1 - v) * 2.4); g.fillStyle = p.c; const t = p.t;
        if (forma === 'c') g.fillRect(-t / 2, -t / 4, t, t / 2);
        else if (forma === 'p') { g.beginPath(); g.ellipse(0, 0, t * .7, t * .38, 0, 0, 7); g.fill(); }
        else if (forma === 'm') { g.scale(Math.cos(p.g * 2), 1); g.beginPath(); g.arc(0, 0, t * .6, 0, 7); g.fill(); g.fillStyle = '#a86a00'; g.fillRect(-t * .08, -t * .3, t * .16, t * .6); }
        else if (forma === 'b') { g.strokeStyle = p.c; g.lineWidth = 2 * d; g.beginPath(); g.arc(0, 0, t * .7, 0, 7); g.stroke(); }
        else if (forma === 'f') { g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(0, 0, t * .7 * (1 - v), 0, 7); g.fill(); }
        else if (forma === 'r') { g.beginPath(); g.moveTo(t * .2, -t); g.lineTo(-t * .5, t * .15); g.lineTo(0, t * .15); g.lineTo(-t * .2, t); g.lineTo(t * .5, -t * .15); g.lineTo(0, -t * .15); g.fill(); }
        else { g.font = `${t * 1.7}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(forma, 0, 0); }
        g.restore();
      }
      if (s < 3) requestAnimationFrame(paso); else g.clearRect(0, 0, w, h);
    };
    requestAnimationFrame(paso);
  }
}
