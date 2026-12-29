// La mini pantalla: convierte el chat en un video en vivo (HLS) con voz, sin servicios de fuera.
// Un trozo dura 2.048 s: justo 64 cuadros de sonido a 32 kHz y 16 imágenes.
export const TROZO = 2048;
const HZ = 32000, CUADROS = 64, IMAGENES = 16, TIC = 90, VUELTA = 2 ** 33;
export const FORMAS = { cinta: [640, 96], ancha: [640, 352], alta: [352, 480] };

function despierta(modulo) {
  const imp = {}; for (const i of WebAssembly.Module.imports(modulo)) (imp[i.module] ??= {})[i.name] = () => 8;
  const x = new WebAssembly.Instance(modulo, imp).exports; x._initialize?.(); return x;
}
const memoria = x => new Uint8Array(x.memory.buffer);

// ---------- Voz ----------
let hablador;
function hablar(p, texto, velocidad, tono = 1, suavidad = 0) {
  if (!hablador) {
    const x = despierta(p.voz), mete = b => { const l = new Uint8Array(b), q = x.pedir(l.length); memoria(x).set(l, q); return [q, l.length]; };
    const r = x.voz_abrir(...mete(p.ta), ...mete(p.sg)); if (r) throw new Error('voz ' + r); hablador = { x, sale: x.pedir(MAXIMO * 2) };
  }
  const { x, sale } = hablador, t = new TextEncoder().encode(`<speed level="${Math.round(Math.max(33, Math.min(330, Math.max(50, Math.min(200, 100 * velocidad)) / tono)))}">${latina(texto)}</speed>\0`), q = x.pedir(t.length);
  memoria(x).set(t, q); const n = x.voz_decir(q, sale, MAXIMO); x.soltar(q); return moldear(new Int16Array(x.memory.buffer, sale, n).slice(), 16000, tono, suavidad);
}
/** Voz más gruesa, más aguda o más suave. Lo mismo que hace Timbre.kt en Android. */
export function moldear(s, hz, tono, suavidad) {
  if (tono > 1.01) s = filtrar(s, .45 * hz / tono, hz); // lo que ya no cabe al subir el tono silbaría
  if (tono !== 1) { const l = s, d = new Int16Array(l.length / tono); for (let i = 0; i < d.length; i++) { const x = i * tono, k = x | 0, t = x - k, b = l[k], a = l[k - 1] ?? b, c = l[k + 1] ?? b, e = l[k + 2] ?? c; d[i] = tope(b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)))); } s = d; }
  return suavidad > 0 ? filtrar(s, 6000 * (2200 / 6000) ** suavidad, hz) : s;
}
const MAXIMO = 16000 * 20, tope = x => Math.max(-32768, Math.min(32767, x));
function filtrar(s, corte, hz) {
  const w = 2 * Math.PI * Math.min(corte, .45 * hz) / hz, al = Math.sin(w) / Math.SQRT2, n = 1 + al, b = (1 - Math.cos(w)) / 2 / n, a1 = -2 * Math.cos(w) / n, a2 = (1 - al) / n, d = new Int16Array(s.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < s.length; i++) { const x = s[i], y = b * (x + 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = tope(y); } return d;
}
/** La voz es de España: con «s» en lugar de «z» suena latina. Y nada de lo escrito puede darle órdenes. */
export const latina = t => t.replace(/[<>&]/g, ' ').replace(/c(?=[eiéí])/g, 's').replace(/C(?=[eiéíEIÉÍ])/g, 'S').replace(/z/g, 's').replace(/Z/g, 'S').replace(/ss(?=[eiéí])/g, 'cs');

// ---------- Paquetes (MPEG-TS) ----------
const CRC = new Uint32Array(256).map((_, i) => { let c = i << 24; for (let k = 0; k < 8; k++) c = c & 0x80000000 ? c << 1 ^ 0x04c11db7 : c << 1; return c; });
const PID = { tablas: 0, mapa: 0x1000, imagen: 0x100, sonido: 0x101 };
class Paquetes {
  constructor() { this.cuenta = {}; this.b = []; }
  /** Un paquete de 188 bytes: lo que sobra se rellena por delante. */
  uno(pid, inicio, datos, reloj) {
    const p = new Uint8Array(188).fill(255), n = this.cuenta[pid] = (this.cuenta[pid] + 1 || 0) & 15, extra = reloj === undefined ? 0 : 8, cabe = Math.min(datos.length, 184 - extra), sobra = 184 - cabe;
    p[0] = 0x47; p[1] = (inicio ? 0x40 : 0) | pid >> 8; p[2] = pid & 255; p[3] = (sobra ? 0x30 : 0x10) | n;
    if (sobra) { p[4] = sobra - 1; if (sobra > 1) p[5] = 0; if (extra) { p[5] = 0x50; const c = Math.floor(reloj / 2); p[6] = c / 16777216; p[7] = c >> 16; p[8] = c >> 8; p[9] = c; p[10] = (reloj % 2) << 7 | 0x7e; p[11] = 0; } }
    p.set(datos.subarray(0, cabe), 4 + sobra); this.b.push(p); return datos.subarray(cabe);
  }
  tabla(pid, cuerpo) {
    const largo = cuerpo.length + 4 - 3, t = new Uint8Array(1 + cuerpo.length + 4); t.set(cuerpo, 1); t[2] = 0xb0 | largo >> 8; t[3] = largo; let c = -1; for (let i = 1; i <= cuerpo.length; i++) c = c << 8 ^ CRC[(c >>> 24 ^ t[i]) & 255];
    new DataView(t.buffer).setInt32(1 + cuerpo.length, c); const lleno = new Uint8Array(184).fill(255); lleno.set(t); this.uno(pid, true, lleno);
  }
  tablas() {
    this.tabla(PID.tablas, [0, 0, 0, 0, 1, 0xc1, 0, 0, 0, 1, 0xe0 | PID.mapa >> 8, PID.mapa & 255]);
    this.tabla(PID.mapa, [2, 0, 0, 0, 1, 0xc1, 0, 0, 0xe1, 0, 0xf0, 0, 0x1b, 0xe1, 0, 0xf0, 0, 0x0f, 0xe1, 1, 0xf0, 0]);
  }
  pieza(pid, id, tiempo, datos, reloj) {
    const t = tiempo % VUELTA, largo = id === 0xc0 ? datos.length + 8 : 0, c = new Uint8Array(14 + datos.length); // en imagen el largo va en cero
    c.set([0, 0, 1, id, largo >> 8, largo, 0x84, 0x80, 5, 0x21 | Math.floor(t / 2 ** 30) << 1, Math.floor(t / 2 ** 22), Math.floor(t / 2 ** 15) << 1 | 1, Math.floor(t / 2 ** 7), t << 1 | 1]); c.set(datos, 14);
    for (let r = this.uno(pid, true, c, reloj === undefined ? undefined : reloj % VUELTA); r.length;) r = this.uno(pid, false, r);
  }
  salir() { const t = new Uint8Array(this.b.length * 188); this.b.forEach((p, i) => t.set(p, i * 188)); this.b = []; return t; }
}

// ---------- Dibujo ----------
const NOCHE = [14, 7, 9], ORO = [255, 197, 61], CREMA = [255, 247, 234], SUAVE = [220, 192, 174], ALTA = [50, 25, 29];
class Lienzo {
  constructor(p, [w, h]) { this.p = p; this.w = w; this.h = h; this.px = new Uint8ClampedArray(w * h * 4); this.puntos = new Uint8Array(p.puntos); this.dibujos = new Uint8Array(p.dibujos); }
  caja(x, y, w, h, [r, g, b]) { for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x), k = (j * this.w + i) * 4; i < Math.min(this.w, x + w); i++, k += 4) { this.px[k] = r; this.px[k + 1] = g; this.px[k + 2] = b; this.px[k + 3] = 255; } }
  punto(k, a, r, g, b) { const q = this.px, z = 255 - a; q[k] = (r * a + q[k] * z) / 255; q[k + 1] = (g * a + q[k + 1] * z) / 255; q[k + 2] = (b * a + q[k + 2] * z) / 255; }
  ancho(f, t) { const m = this.p.letras.letras[f].mapa; let n = 0; for (const c of t) n += m[c]?.[5] || 0; return n; }
  /** Deja solo lo que esta letra sabe escribir: sin emojis ni otros alfabetos. */
  limpio(t) { const m = this.p.letras.letras.t.mapa; return [...t.normalize('NFKC').replaceAll('•', '·')].filter(c => m[c]).join('').replace(/\s+/g, ' ').trim(); }
  texto(f, t, x, y, [r, g, b]) {
    const m = this.p.letras.letras[f].mapa;
    for (const c of t) { const l = m[c]; if (!l) continue; const [de, w, h, dx, dy, paso] = l, X = Math.round(x) + dx, Y = y + dy;
      for (let j = 0; j < h; j++) { const v = Y + j; if (v < 0 || v >= this.h) continue; for (let i = 0; i < w; i++) { const u = X + i, a = this.puntos[de + j * w + i]; if (a && u >= 0 && u < this.w) this.punto((v * this.w + u) * 4, a, r, g, b); } }
      x += paso; } return x;
  }
  cortar(f, t, ancho) { if (this.ancho(f, t) <= ancho) return t; while (t && this.ancho(f, t + '…') > ancho) t = [...t].slice(0, -1).join(''); return t.trimEnd() + '…'; }
  dibujo(n, x, y) {
    const L = this.p.letras.lado, d = this.p.letras.dibujos[n] ?? this.p.letras.dibujos.regalo;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const s = d + (j * L + i) * 4, a = this.dibujos[s + 3]; if (a && x + i < this.w && y + j < this.h) this.punto(((y + j) * this.w + x + i) * 4, a, this.dibujos[s], this.dibujos[s + 1], this.dibujos[s + 2]); }
  }
  /** Parte un comentario en renglones; el primero deja sitio para el nombre. */
  renglones(t, primero, ancho, tope) {
    const l = ['']; let cabe = primero;
    for (let p of t.split(' ')) {
      const junto = (l.at(-1) ? l.at(-1) + ' ' : '') + p; if (this.ancho('t', junto) <= cabe) { l[l.length - 1] = junto; continue; }
      if (l.length === tope) { l[tope - 1] = this.cortar('t', junto, cabe); return l; } l.push(''); cabe = ancho; l[l.length - 1] = this.cortar('t', p, ancho);
    } return l;
  }
  pintar({ usuario, chat, regalo, aviso }) {
    const M = 14, W = this.w - M * 2, alto = 37, cinta = this.h < 200; this.caja(0, 0, this.w, this.h, NOCHE); let arriba = cinta ? 0 : 10;
    if (cinta && (regalo || aviso || !chat.length)) {
      if (!regalo) { const l = this.renglones(aviso || `Aquí sale el chat de ${usuario}`, W, W, 2); l.forEach((r, i) => this.texto('t', r, M, (this.h - l.length * alto) / 2 + i * alto | 0, SUAVE)); return; }
      const x = this.p.letras.lado + 14, cabe = this.w - x - M; this.caja(0, 0, this.w, this.h, ALTA); this.dibujo(regalo.dibujo, 4, 0); this.texto('n', this.cortar('n', this.limpio(regalo.quien) || 'Alguien', cabe), x, 0, ORO); this.texto('t', this.cortar('t', this.limpio(regalo.que), cabe), x, 48, CREMA); return;
    }
    if (regalo) {
      const L = this.p.letras.lado, banda = this.w < 500 ? L + 28 : L + 16; this.caja(0, 0, this.w, banda, ALTA); this.dibujo(regalo.dibujo, M, 8); const x = M + L + 12, cabe = this.w - x - M, que = this.limpio(regalo.que), grande = this.ancho('g', this.limpio(regalo.quien)) <= cabe ? 'g' : 'n';
      this.texto(grande, this.cortar(grande, this.limpio(regalo.quien) || 'Alguien', cabe), x, grande === 'g' ? 2 : 8, ORO); this.renglones(que, cabe, cabe, this.w < 500 ? 2 : 1).forEach((r, i) => this.texto('t', r, x, (this.w < 500 ? 50 : 58) + i * 34, CREMA)); arriba = banda + 10;
    } else if (!chat.length || aviso) {
      this.texto('n', 'DoxeoMbl', M, arriba, ORO); arriba += 54; this.renglones(aviso || `Aquí sale el chat de ${usuario}`, W, W, 4).forEach(r => { this.texto('t', r, M, arriba, SUAVE); arriba += alto; });
    }
    // De abajo hacia arriba: lo último siempre se ve entero.
    let y = this.h - (cinta ? 8 : 12);
    for (const c of chat.toReversed()) {
      const n = this.cortar('t', this.limpio(c.quien), W * .55), a = n ? this.ancho('t', n + ' ') : 0, l = this.renglones(this.limpio(c.texto) || '…', W - a, W, cinta ? 2 : this.w < 500 ? 4 : 3), alta = l.length * alto + 6;
      if (y - alta < arriba) break; y -= alta; l.forEach((r, i) => { if (!i && n) this.texto('t', n, M, y, ORO); this.texto('t', r, i ? M : M + a, y + i * alto, CREMA); });
    }
  }
}

/** p: las piezas ya cargadas { voz, imagen, ta, sg, letras, puntos, dibujos } */
export class Ventana {
  constructor(p, forma, usuario) {
    this.p = p; this.lienzo = new Lienzo(p, FORMAS[forma] || FORMAS.ancha); this.usuario = usuario; this.paquetes = new Paquetes(); this.cola = []; this.chat = []; this.regalo = null; this.aviso = ''; this.cambio = true; this.antes = new Int16Array(16);
    this.s = despierta(p.voz); if (this.s.son_abrir(HZ, 64000)) throw new Error('sonido'); this.pcm = this.s.pedir(2048);
    const { w, h } = this.lienzo; this.i = despierta(p.imagen); this.e = this.i.hme_encoder_create(w, h, IMAGENES, 0, 1, 1000 * IMAGENES / TROZO, 0); if (!this.e) throw new Error('imagen'); this.i.hme_encoder_rate(this.e, 5, 26, 0, 1000 * IMAGENES / TROZO, 0);
  }
  /** Algo que contar. x: { quien, texto } para el chat o { quien, que, dibujo } para un regalo; dice: lo que se oye. */
  poner(x, dice = '') {
    if (x.dibujo) this.cola.splice(this.cola.findLastIndex(y => y.regalo) + 1, 0, { regalo: x, dice }); else { // los regalos se dicen antes que los comentarios
      if (x.texto) { this.chat.push(x); if (this.chat.length > 9) this.chat.shift(); this.cambio = true; } if (dice) this.cola.push({ dice }); }
    // Con la fila llena se saltan comentarios viejos; los regalos nunca, salvo que sean demasiados.
    while (this.cola.length > 5) { const i = this.cola.findIndex(y => !y.regalo); if (i < 0 && this.cola.length <= 25) break; this.cola.splice(Math.max(0, i), 1); }
  }
  avisar(t) { if (this.aviso !== t) { this.aviso = t; this.cambio = true; } }
  /** Las siguientes muestras a 16 kHz, con lo que toque decir. */
  suena({ velocidad = 1, volumen = 1, tono = 1, suavidad = 0, pausa = 0 }, n) {
    const s = new Int16Array(n); let i = 0;
    while (i < n) {
      if (this.pausa) { const k = Math.min(this.pausa, n - i); this.pausa -= k; i += k; continue; }
      if (this.habla?.length) { const k = Math.min(this.habla.length, n - i); for (let j = 0; j < k; j++) s[i + j] = Math.max(-32768, Math.min(32767, this.habla[j] * volumen)); this.habla = this.habla.subarray(k); i += k; if (!this.habla.length) { this.pausa = 3200; this.calla = pausa * 16000; } continue; }
      // La pausa entre comentarios: un regalo no espera, y del chat quedan los dos más nuevos.
      if (this.calla > 0 && !this.cola[0]?.regalo) { while (this.cola.length > 2) this.cola.shift(); const k = Math.min(this.calla, n - i); this.calla -= k; i += k; continue; }
      const x = this.cola.shift(); if (!x) break;
      if (x.regalo) { this.regalo = x.regalo; this.queda = 3; this.cambio = true; }
      if (x.dice) this.habla = hablar(this.p, x.dice, velocidad * (this.cola.length > 2 && !pausa ? 1.25 : 1), tono, suavidad);
    }
    return s;
  }
  /** De 16 a 32 kHz: cada muestra nueva sale de las ocho que la rodean. */
  doblar(s) {
    const t = new Int16Array(s.length + 16); t.set(this.antes); t.set(s, 16); this.antes = s.slice(-16); const d = new Int16Array(s.length * 2);
    for (let i = 0; i < s.length; i++) { const k = i + 8; d[i * 2] = t[k]; d[i * 2 + 1] = Math.max(-32768, Math.min(32767, (t[k] + t[k + 1]) * .6167 - (t[k - 1] + t[k + 2]) * .1609 + (t[k - 2] + t[k + 3]) * .0569 - (t[k - 3] + t[k + 4]) * .0127)); }
    return d;
  }
  /** El trozo número n, contado desde que se abrió. */
  trozo(n, voz = {}) {
    const inicio = n * TROZO * TIC + 126000, q = this.paquetes; q.tablas();
    const pcm = this.doblar(this.suena(voz, CUADROS * 512)); if (this.regalo && !this.habla?.length && --this.queda <= 0) { this.regalo = null; this.cambio = true; }
    if (this.cambio) { this.lienzo.pintar(this); this.cambio = false; }
    const sonido = []; for (let c = 0; c < CUADROS; c++) { new Int16Array(this.s.memory.buffer, this.pcm, 1024).set(pcm.subarray(c * 1024, c * 1024 + 1024)); const l = this.s.son_cuadro(this.pcm); if (l < 0) throw new Error('sonido'); sonido.push(memoria(this.s).slice(this.s.son_salida(), this.s.son_salida() + l)); }
    this.i.hme_encoder_begin_group(this.e, n);
    for (let k = 0; k < IMAGENES; k++) {
      const t = inicio + k * TROZO * TIC / IMAGENES; const entra = this.i.hme_encoder_input(this.e, 0); memoria(this.i).set(this.lienzo.px, entra); const l = this.i.hme_encoder_encode(this.e, 0); if (l < 0) throw new Error('imagen'); const sale = this.i.hme_encoder_output(this.e), cuadro = memoria(this.i).slice(sale, sale + l);
      q.pieza(PID.imagen, 0xe0, t, unir([[0, 0, 0, 1, 9, 0xf0], ...(k ? [] : this.cabeceras()), ...conMarcas(cuadro)]), t - 45000);
      const cada = CUADROS / IMAGENES; q.pieza(PID.sonido, 0xc0, t, unir(sonido.slice(k * cada, (k + 1) * cada)));
    }
    return q.salir();
  }
  cabeceras() { const x = this.i, de = (p, l) => memoria(x).slice(p, p + l); return [[0, 0, 0, 1], de(x.hme_encoder_sps(this.e), x.hme_encoder_sps_size(this.e)), [0, 0, 0, 1], de(x.hme_encoder_pps(this.e), x.hme_encoder_pps_size(this.e))]; }
  /** Lo que ocupa en memoria: entre todos hay 128 MB. */
  peso() { return this.s.memory.buffer.byteLength + this.i.memory.buffer.byteLength + this.lienzo.px.length; }
  cerrar() { this.i.hme_encoder_destroy(this.e); }
}
/** El codificador entrega cada parte con su largo delante; en un TS van con una marca de inicio. */
function conMarcas(b) { const v = new DataView(b.buffer, b.byteOffset), l = []; for (let i = 0; i + 4 <= b.length;) { const n = v.getUint32(i); l.push([0, 0, 0, 1], b.subarray(i + 4, i + 4 + n)); i += 4 + n; } return l; }
function unir(l) { let n = 0; for (const x of l) n += x.length; const t = new Uint8Array(n); n = 0; for (const x of l) { t.set(x, n); n += x.length; } return t; }
