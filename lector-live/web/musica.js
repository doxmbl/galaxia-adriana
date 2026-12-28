/* La música del lector: canciones propias o incluidas, y YouTube en una pieza flotante. */
const INCLUIDAS = [['batalla', 'Batalla espacial'], ['charla', 'Charla tranquila'], ['fiesta', 'Fiesta latina']];

/** Saca el video y la lista de un enlace de YouTube o YouTube Music. Null si no lo es. */
function enlaceYT(texto) {
  let u; try { u = new URL(/^https?:/i.test(texto.trim()) ? texto.trim() : 'https://' + texto.trim()); } catch { return null; }
  const casa = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), bien = (x, r) => r.test(x || '') ? x : '';
  if (casa !== 'youtube.com' && casa !== 'youtu.be' && casa !== 'youtube-nocookie.com') return null;
  const p = u.pathname.split('/').filter(Boolean);
  const video = bien(casa === 'youtu.be' ? p[0] : u.searchParams.get('v') || (['shorts', 'live', 'embed'].includes(p[0]) ? p[1] : ''), /^[\w-]{11}$/), lista = bien(u.searchParams.get('list'), /^[\w-]{10,64}$/);
  return video || lista ? { video, lista } : null;
}
function rutaYT({ video, lista }, origen) {
  const q = new URLSearchParams({ enablejsapi: 1, playsinline: 1, autoplay: 1, loop: 1, rel: 0, hl: 'es', origin: origen });
  if (lista) q.set('list', lista); else q.set('playlist', video);
  return `https://www.youtube-nocookie.com/embed/${video || 'videoseries'}?${q}`;
}

class Musica {
  /** [d]: { o (ajustes de música), apuntar, baul, fuente(audio) → ganancia, flotar, nodo, alCambiar, decir } */
  constructor(d) { Object.assign(this, d); this.a = null; this.nivel = 1; this.sonando = false; this.yt = null; this.turno = 0; }
  get pista() { return this.o.lista[this.o.actual] || null; }
  async tocar(i = this.o.actual) {
    if (!this.o.lista.length) return; this.o.actual = (i + this.o.lista.length) % this.o.lista.length; const p = this.pista, turno = ++this.turno;
    if (!this.a) { this.a = new Audio(); this.a.onended = () => this.tocar(this.o.actual + 1); this.a.onpause = () => { if (!this.a.ended && this.sonando && !this.a.dataset.cambia) { this.sonando = false; this.alCambiar(); } }; this.gana = this.fuente(this.a); this.volumen(); }
    this.sonando = true; this.apuntar(); this.alCambiar();
    if (this.a.dataset.id !== p.id) {
      this.a.dataset.cambia = 1;
      try { const ruta = p.incluida ? `musica/${p.incluida}.mp3` : URL.createObjectURL(await this.baul('readonly', b => b.get('musica-' + p.id))); if (turno !== this.turno) return; if (this.a.src.startsWith('blob:')) URL.revokeObjectURL(this.a.src); this.a.src = ruta; this.a.dataset.id = p.id; }
      catch { if (turno === this.turno) { this.sonando = false; this.alCambiar(); this.decir(`«${p.nombre}» ya no está guardada en este navegador. Añádela otra vez.`); } return; }
    }
    try { await this.a.play(); } catch (e) { if (turno === this.turno && e.name !== 'AbortError') { this.sonando = false; this.alCambiar(); if (e.name !== 'NotAllowedError') this.decir(`El navegador no puede tocar «${p.nombre}». Prueba con un MP3 o M4A.`); } }
    if (turno === this.turno) delete this.a.dataset.cambia;
  }
  pausar() { this.sonando = false; this.turno++; this.a?.pause(); if (this.a) delete this.a.dataset.cambia; this.alCambiar(); }
  alternar() { this.sonando ? this.pausar() : this.tocar(); }
  volumen() { const v = this.o.volumen * this.nivel; if (this.gana) this.gana.gain.value = v; this.manda('setVolume', [Math.round(v * 100)]); }
  /** Mientras habla la voz o suena una alerta, la música baja. */
  baja(si) { const n = si && this.o.bajar ? .25 : 1; if (n !== this.nivel) { this.nivel = n; this.volumen(); } }
  async agregar(archivos) {
    let mal = 0;
    for (const f of archivos) { if (this.o.lista.length >= 60) { this.decir('Caben 60 canciones. Quita alguna para añadir más.'); break; } const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; try { await this.baul('readwrite', b => b.put(f, 'musica-' + id)); this.o.lista.push({ id, nombre: f.name.replace(/\.\w+$/, '') }); } catch { mal++; } }
    navigator.storage?.persist?.(); this.apuntar(); this.alCambiar(); if (mal) this.decir('Algunas canciones no entraron: no queda sitio en el navegador.');
  }
  incluir(k, nombre) { const i = this.o.lista.findIndex(p => p.incluida === k); if (i >= 0) return this.quitar(i); this.o.lista.push({ id: 'i-' + k, nombre, incluida: k }); this.apuntar(); this.alCambiar(); }
  quitar(i) {
    const p = this.o.lista[i], era = i === this.o.actual, seguia = this.sonando; if (!p) return; if (era) this.pausar();
    this.o.lista.splice(i, 1); if (i < this.o.actual || this.o.actual >= this.o.lista.length) this.o.actual = Math.max(0, this.o.actual - 1);
    if (!p.incluida) this.baul('readwrite', b => b.delete('musica-' + p.id)).catch(() => {}); this.apuntar(); if (era && seguia && this.o.lista.length) this.tocar(); this.alCambiar();
  }
  // ---------- YouTube ----------
  manda(func, args = []) { this.yt?.marco.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com'); }
  abrirYT() {
    const e = enlaceYT(this.o.yt || ''); if (!e) return false; this.cerrarYT(); this.pausar(); const { nodo } = this;
    const marco = nodo('iframe', { src: rutaYT(e, location.origin), title: 'YouTube', allow: 'autoplay; encrypted-media; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin' });
    const falla = nodo('p', { role: 'alert' }), p = this.flotar('youtube', nodo('div.mini-yt', {}, marco, falla, nodo('div.asa', {}, nodo('span', {}, 'Mover'), nodo('button', { type: 'button', onclick: () => this.cerrarYT() }, 'Cerrar'))), .96, .8);
    this.yt = { p, marco, falla }; this.o.ytAbierto = true; this.apuntar();
    marco.onload = () => { marco.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), 'https://www.youtube-nocookie.com'); this.manda('addEventListener', ['onError']); this.volumen(); };
    this.alCambiar(); return true;
  }
  cerrarYT() { if (!this.yt) return; this.yt.p.remove(); this.yt = null; this.o.ytAbierto = false; this.apuntar(); this.alCambiar(); }
  oir(m) {
    if (!this.yt || m.source !== this.yt.marco.contentWindow || typeof m.data !== 'string') return; let j; try { j = JSON.parse(m.data); } catch { return; }
    if (j.event === 'onReady') this.volumen();
    if (j.event === 'onError') this.yt.falla.textContent = [101, 150].includes(+j.info) ? 'Este video no se deja usar fuera de YouTube. Prueba con otro.' : 'YouTube no pudo abrir este enlace.';
  }
  parar() { this.pausar(); this.cerrarYT(); }
}
if (typeof module !== 'undefined') module.exports = { enlaceYT, rutaYT };
