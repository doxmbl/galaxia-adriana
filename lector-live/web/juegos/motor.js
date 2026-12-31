'use strict';
/*
 * Motor común de los juegos del live. Un juego recibe los eventos del chat y dibuja en un lienzo.
 *   Juegos.abrir(sitio, 'arena' | 'guerra', { salir, ruta })
 *   Juegos.evento({ tipo, id, nombre, foto, pais, monedas, cantidad, regalo, texto })
 * tipo: regalo, comentario, likes, seguidor, compartido, entrada.
 */
// Teléfonos con un navegador interno viejo.
if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function (...h) { this.textContent = ''; this.append(...h); };
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
const Juegos = (() => {
  const lista = {};
  let actual = null;
  let senal = '';
  const guardado = (() => { try { return JSON.parse(localStorage.getItem('doxeombl-juegos') || '{}') || {}; } catch { return {}; } })();
  const guardar = () => { try { localStorage.setItem('doxeombl-juegos', JSON.stringify(guardado)); } catch { /* sin espacio o en privado */ } };
  const opcion = (k, d) => guardado[k] ?? d;
  const poner = (k, v) => { guardado[k] = v; guardar(); };

  // ---------- Países ----------
  const llano = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const claves = new Map();
  for (const [c, n, o] of PAISES) for (const k of [llano(n), ...o.split(',')]) if (!claves.has(k)) claves.set(k, c);
  const nombrePais = c => (PAISES.find(p => p[0] === c) || [, c.toUpperCase()])[1];
  const bandera = c => c ? String.fromCodePoint(...[...c.toUpperCase()].map(x => 0x1F1A5 + x.charCodeAt(0))) : '';
  /** País por la bandera, o por escribirlo solo o tras «soy de», «saludos desde»… */
  function pais(texto) {
    const b = /([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/u.exec(texto || '');
    if (b) { const c = [b[1], b[2]].map(x => String.fromCharCode(x.codePointAt(0) - 0x1F1A5)).join('').toLowerCase(); if (PAISES.some(p => p[0] === c)) return c; }
    const t = llano(texto);
    if (claves.has(t)) return claves.get(t);
    const m = /(?:\bsoy de|\bdesde|\bde aqui de|\bviva|\barriba|\baguante|\bvamos)\s+(.+)$/.exec(t);
    if (!m) return null;
    const p = m[1].split(' ');
    for (let n = Math.min(4, p.length); n > 0; n--) { const c = claves.get(p.slice(0, n).join(' ')); if (c) return c; }
    return null;
  }

  // ---------- Quién ha dado qué ----------
  class Clasificacion {
    constructor() { this.gente = new Map(); }
    de(e) {
      let g = this.gente.get(e.id);
      if (!g) this.gente.set(e.id, g = { id: e.id, nombre: e.nombre || 'Alguien', foto: e.foto, pais: null, monedas: 0, bando: null });
      g.nombre = e.nombre || g.nombre; g.foto = e.foto || g.foto;
      const c = e.pais || (e.tipo === 'comentario' && pais(e.texto)) || g.pais || pais(e.apodo || e.nombre);
      if (c) g.pais = c;
      if (e.tipo === 'regalo') g.monedas += e.monedas;
      return g;
    }
    personas(n = 50) { return [...this.gente.values()].filter(g => g.monedas > 0).sort((a, b) => b.monedas - a.monedas).slice(0, n); }
    paises() {
      const m = new Map();
      for (const g of this.personas(1e4)) { const k = g.pais || ''; const p = m.get(k) || { pais: k, monedas: 0, gente: [] }; p.monedas += g.monedas; p.gente.push(g); m.set(k, p); }
      return [...m.values()].sort((a, b) => (!a.pais) - (!b.pais) || b.monedas - a.monedas);
    }
  }

  // ---------- Sonido ----------
  class Sonido {
    constructor(ruta) { this.ruta = ruta; this.datos = new Map(); this.ultimo = {}; this.lugar = null; }
    arrancar() {
      if (!this.c) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        this.c = new C();
        this.salida = this.c.createDynamicsCompressor(); this.salida.connect(this.c.destination);
        this.efectos = this.c.createGain(); this.efectos.connect(this.salida);
        this.musica = this.c.createGain(); this.musica.connect(this.salida);
        this.volumen();
        if (this.pista) this.tocar(this.pista);
      }
      if (this.c.state === 'suspended') this.c.resume().catch(() => {});
    }
    volumen() { if (!this.c) return; const b = this.callado ? .4 : 1; this.efectos.gain.value = opcion('sonido', true) ? .9 * b : 0; this.musica.gain.value = opcion('musica', true) ? .34 * b : 0; }
    /** Mientras el lector lee un regalo, el locutor del juego no habla encima y lo demás suena bajito. */
    hablan(si) { this.callado = si; if (si && this.locutor) { try { this.locutor.stop(); } catch { /* ya había terminado */ } this.locutor = null; } this.volumen(); }
    cargar(n) {
      if (!this.datos.has(n)) this.datos.set(n, fetch(`${this.ruta}son/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((bien, mal) => { const p = this.c.decodeAudioData(b, bien, mal); if (p) p.catch(() => {}); })).catch(() => { setTimeout(() => this.datos.delete(n), 4000); return null; })); // si no llegó, se intenta otra vez más tarde
      return this.datos.get(n);
    }
    async suena(n, vol = 1, tono = 1, espera = 45) {
      const ya = performance.now();
      if (!this.c || !opcion('sonido', true) || document.hidden || ya - (this.ultimo[n] || -1e9) < espera) return;
      this.ultimo[n] = ya;
      const b = await this.cargar(n);
      if (!b || performance.now() - ya > 700 || this.cerrado || (this.callado && n.startsWith('voz-'))) return;
      const s = this.c.createBufferSource(), g = this.c.createGain();
      s.buffer = b; s.playbackRate.value = tono; g.gain.value = vol; s.connect(g).connect(this.efectos); s.start(); if (n.startsWith('voz-')) this.locutor = s;
    }
    uno(n, cuantos, vol, tono) { this.suena(n + (1 + Math.floor(Math.random() * cuantos)), vol, (tono || 1) * (.94 + Math.random() * .12), 30); }
    /** El locutor habla de uno en uno y sin repetirse. */
    voz(n, importante = false) {
      if (this.callado) return;
      const ya = performance.now();
      if (ya < (this.hablando || 0) && !importante || ya - (this.ultimo['dicho' + n] || -1e9) < 6000 && !importante) return;
      this.hablando = ya + 1500; this.ultimo['dicho' + n] = ya; this.suena('voz-' + n, 1.15, 1, 0);
    }
    async tocar(n) {
      this.pista = n;
      if (!this.c) return;
      const b = await this.cargar('musica-' + n);
      if (!b || this.sonando || this.cerrado) return;
      this.sonando = this.c.createBufferSource(); this.sonando.buffer = b; this.sonando.loop = true; this.sonando.connect(this.musica); this.sonando.start();
    }
    cerrar() { this.cerrado = true; if (this.c) this.c.close().catch(() => {}); }
  }

  // ---------- Dibujo ----------
  const imagenes = new Map(), rotas = new Set();
  /** Con mala señal una lámina puede no llegar: se vuelve a pedir sola, cada vez más espaciado, y en cuanto regresa el internet. */
  function insiste(i, url) {
    let van = 0; const tope = /^https?:/.test(url) ? 3 : 40, pide = () => { rotas.delete(pide); i.src = url; };
    i.addEventListener('load', () => rotas.delete(pide)); i.addEventListener('error', () => { if (++van > tope) return; rotas.add(pide); setTimeout(() => { if (rotas.has(pide)) pide(); }, Math.min(20000, 1000 * 1.6 ** van)); });
    i.src = url; return i;
  }
  addEventListener('online', () => { for (const pide of [...rotas]) pide(); });
  function imagen(url) {
    let i = imagenes.get(url);
    if (!i) { i = new Image(); i.decoding = 'async'; i.lista = false; i.onload = () => { const ya = () => { i.lista = true; }; i.decode ? i.decode().then(ya, ya) : ya(); }; insiste(i, url); imagenes.set(url, i); if (imagenes.size > 400) imagenes.delete(imagenes.keys().next().value); }
    return i;
  }
  /** Un dibujo grande, ya listo para pintar sin tirones la primera vez que sale. */
  const listos = new Map();
  function dibujo(url) {
    if (listos.has(url)) return listos.get(url);
    const i = imagen(url); if (!i.lista) return null;
    if (!window.createImageBitmap) { listos.set(url, i); return i; }
    listos.set(url, null); createImageBitmap(i).then(b => listos.set(url, b), () => listos.set(url, i)); return null;
  }
  const mezcla = (a, b, t) => a + (b - a) * t;
  const tope = (v, a, b) => Math.max(a, Math.min(b, v));
  const azar = (a, b) => a + Math.random() * (b - a);
  const corta = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' M' : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : String(Math.round(n));
  const recorta = (t, n) => { const l = [...(t || '')]; return l.length > n ? l.slice(0, n - 1).join('').trim() + '…' : l.join(''); };

  /** Chispas, polvo, rayos y letras que saltan. Todo muere solo. */
  class Efectos {
    constructor() { this.p = []; this.t = []; this.o = []; this.sacudida = 0; }
    chispas(x, y, n, colores, fuerza = 400, tam = 7) {
      n = Math.min(n, 420 - this.p.length);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = fuerza * (.25 + Math.random()); this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fuerza * .35, g: 1100, d: .3 + Math.random() * .5, v: 0, r: tam * (.4 + Math.random()), c: colores[i % colores.length], luz: true }); }
    }
    polvo(x, y, n = 8, c = '#cbb9a4') { for (let i = 0; i < n && this.p.length < 420; i++) this.p.push({ x: x + azar(-24, 24), y, vx: azar(-120, 120), vy: azar(-70, -10), g: -20, d: azar(.4, .9), v: 0, r: azar(9, 22), c, crece: true }); }
    texto(x, y, t, c = '#fff', tam = 46, dura = 1.1) { for (const o of this.t) if (o.v < .3 && Math.abs(o.x - x) < 170 && Math.abs(o.y - y) < tam) y = o.y - tam * 1.05; if (this.t.length < 60) this.t.push({ x, y, t, c, tam, dura, v: 0, vx: azar(-26, 26) }); }
    golpe(n) { this.sacudida = Math.min(26, this.sacudida + n); }
    /** Papelitos que caen desde arriba de lo que se ve. */
    confeti(v, n = 60, c = ['#ffc53d', '#e0243f', '#fff7ea', '#4fd8ff', '#7dff8a']) { for (let i = 0; i < n && this.p.length < 420; i++) this.p.push({ x: v.x + Math.random() * v.ancho, y: v.y - azar(10, v.alto * .5), vx: azar(-40, 40), vy: azar(230, 430), g: 0, d: azar(2.2, 3.6), v: 0, r: azar(7, 13), c: c[i % c.length], papel: azar(3, 9) }); }
    /** Un anillo que se abre, para lo que cae con fuerza. */
    onda(x, y, r = 200, c = '#ffe9b8') { if (this.o.length < 12) this.o.push({ x, y, r, c, v: 0 }); }
    paso(dt) {
      this.sacudida *= Math.exp(-dt * 9);
      for (const p of this.p) { p.v += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.crece) p.r += dt * 26; }
      this.p = this.p.filter(p => p.v < p.d);
      for (const o of this.o) o.v += dt * 2.4;
      this.o = this.o.filter(o => o.v < 1);
      for (const t of this.t) t.v += dt;
      this.t = this.t.filter(t => t.v < t.dura);
    }
    pinta(g) {
      for (const o of this.o) { const k = 1 - (1 - o.v) ** 3; g.globalAlpha = (1 - o.v) * .8; g.strokeStyle = o.c; g.lineWidth = 16 * (1 - o.v) + 1; g.beginPath(); g.ellipse(o.x, o.y, o.r * k, o.r * k * .26, 0, 0, 7); g.stroke(); }
      for (const p of this.p) {
        if (p.papel) { g.globalAlpha = Math.min(1, (p.d - p.v) * 2); g.globalCompositeOperation = 'source-over'; g.fillStyle = p.c; const b = Math.cos(p.v * p.papel); g.save(); g.translate(p.x + Math.sin(p.v * 3 + p.papel) * 22, p.y); g.rotate(p.v * p.papel * .4); g.fillRect(-p.r * .5, -p.r * b * .8, p.r, p.r * 1.6 * b); g.restore(); continue; }
        g.globalAlpha = (1 - p.v / p.d) * (p.crece ? .35 : 1); g.fillStyle = p.c;
        g.globalCompositeOperation = p.luz ? 'lighter' : 'source-over';
        if (p.crece) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); continue; }
        g.strokeStyle = p.c; g.lineCap = 'round'; g.lineWidth = Math.max(.5, p.r * (1 - p.v / p.d)); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke();
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    letras(g, v) {
      for (const t of this.t) {
        t.tam = Math.min(t.tam, v.ancho * .92 / (t.t.length * .56)); const m = Math.min(v.ancho / 2, t.t.length * t.tam * .34); t.x = tope(t.x, v.x + m, v.x + v.ancho - m);
        const k = t.v / t.dura, s = k < .12 ? .4 + k / .12 * .85 : 1.25 - Math.min(1, (k - .12) * 5) * .25;
        g.globalAlpha = k > .65 ? (1 - k) / .35 : 1;
        rotulo(g, t.t, tope(t.x + t.vx * k * 2, v.x + m, v.x + v.ancho - m), t.y - 110 * k, t.tam * s, t.c);
      }
      g.globalAlpha = 1;
    }
  }

  /** Letra con borde oscuro: se lee sobre cualquier escenario. */
  function rotulo(g, t, x, y, tam, c = '#fff', fuente = 'Lilita', lado = 'center') {
    g.font = `${tam}px ${fuente}, sans-serif`; g.textAlign = lado; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = tam * .26; g.strokeStyle = 'rgba(20,6,8,.92)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y);
  }

  /** Pájaros a lo lejos, para que el cielo no esté quieto. */
  function aves(g, t, v, y, c, n = 5) {
    g.strokeStyle = c; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < n; i++) { const x = v.x - 80 + (i * 331 + t * (46 + i * 9)) % (v.ancho + 160), h = y + (i * 97) % 150 + Math.sin(t + i) * 14, a = Math.sin(t * 7 + i * 2) * 11, w = 13 + i % 3 * 5; g.beginPath(); g.moveTo(x - w, h - a); g.quadraticCurveTo(x - w * .4, h - 6, x, h); g.quadraticCurveTo(x + w * .4, h - 6, x + w, h - a); g.stroke(); }
  }

  /** Nombres sobre cabezas: si uno taparía a otro, se salta. */
  class Letreros {
    constructor() { this.cajas = []; }
    cabe(x, y, w, h) { const c = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (this.cajas.some(o => c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1])) return false; this.cajas.push(c); return true; }
  }

  const COLORES = ['#ffc53d', '#ff5a4d', '#4fd8ff', '#7dff8a', '#ff8ad0', '#b99bff', '#ff9d3c', '#5affc8', '#f4f0e6', '#d8ff4a'];
  const colorDe = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.codePointAt(0)) >>> 0; return COLORES[h % COLORES.length]; };

  // ---------- Lo que cada quien edita ----------
  /*
   * Un juego puede traer `edicion`: { premios, eventos, valores }.
   *   premios: [{ k, nombre, monedas, da?, unidad? }]  lo que manda cada regalo
   *   eventos: [{ k, nombre, hace, monedas, ayuda? }]  lo que ocurre además; 0 monedas es que no sale con regalos
   *   valores: [{ k, nombre, v, min, max }]
   *   formas: { k: nombre }  si está, quien transmite puede quitar y agregar regalos, y elegir qué pasa además con cada uno (`ev`)
   */
  const cfgs = {};
  function edicion(clave) {
    if (cfgs[clave]) return cfgs[clave];
    const e = lista[clave].edicion, c = opcion('cfg-' + clave, {}), n = (v, d) => Number.isFinite(v) ? v : d;
    let premios = (e.premios || []).map(p => ({ ...p, monedas: n(c.p?.[p.k]?.[0], p.monedas), da: n(c.p?.[p.k]?.[1], p.da) }));
    if (e.formas) {
      const suyos = Array.isArray(c.l) && c.l.filter(f => f && e.formas[f.k] && f.monedas > 0 && f.da > 0).slice(0, 20); if (suyos && suyos.length) { premios = suyos; if (e.bien) for (const s of [true, false]) if (!suyos.some(f => e.bien.includes(f.k) === s)) premios = [...premios, ...e.premios.filter(f => e.bien.includes(f.k) === s)]; }
      premios = premios.map(f => ({ k: f.k, monedas: f.monedas, da: f.da, ev: f.ev ?? 'auto', nombre: e.formas[f.k], unidad: e.premios[0].unidad, icono: e.dibujos[f.k], corto: `${e.bien ? e.bien.includes(f.k) === !e.sube ? '\u2212' : '+' : ''}${corta(f.da)} ${e.premios[0].unidad}` }));
    }
    return cfgs[clave] = { premios, porValor: [...premios].sort((a, b) => a.monedas - b.monedas), eventos: (e.eventos || []).map(x => ({ ...x, si: c.e?.[x.k]?.[0] ?? true, monedas: n(c.e?.[x.k]?.[1], x.monedas) })), v: Object.fromEntries((e.valores || []).map(x => [x.k, n(c.v?.[x.k], x.v)])) };
  }
  function editar(clave, grupo, k, lugar, valor) { const c = JSON.parse(JSON.stringify(opcion('cfg-' + clave, {}))); if (grupo === 'v') (c.v = c.v || {})[k] = valor; else ((c[grupo] = c[grupo] || {})[k] = c[grupo][k] || [null, null])[lugar] = valor; poner('cfg-' + clave, c); delete cfgs[clave]; }
  function guardarPremios(clave, filas) { const c = { ...opcion('cfg-' + clave, {}), l: filas.map(({ k, monedas, da, ev }) => ({ k, monedas, da, ev })) }; delete c.p; poner('cfg-' + clave, c); delete cfgs[clave]; }
  /** El premio más alto que alcanza ese regalo. */
  /** Los regalos van en dos lados parejos: unos ayudan y otros estorban. Cae del lado que la persona eligió con 1 o 2; si no eligió, del que lleve menos monedas. */
  const ladoDe = (j, q, monedas = 1) => { const b = q.bando != null ? q.bando === 0 : j.saldo ? j.saldo < 0 : Math.random() < .5; j.saldo = (j.saldo || 0) + (b ? monedas : -monedas); return b; };
  /** El regalo más alto que alcanza de ese lado. */
  const regaloDe = (clave, monedas, bien) => { const e = lista[clave].edicion, l = edicion(clave).porValor, t = l.filter(p => e.bien.includes(p.k) === bien), s = t.length ? t : l; let r = s[0]; for (const p of s) if (monedas >= p.monedas) r = p; return r; };
  /** Dos columnas siempre a la vista: qué hace cada regalo de cada lado. */
  class Lados {
    constructor(s, clave, titulos, renglones) { this.s = s; this.clave = clave; this.titulos = titulos; this.d = ['bien', 'mal'].map(k => nodo('div', `lado-regalos ${k}${renglones ? ' renglon' : ''}`)); for (const d of this.d) s.sitio.insertBefore(d, s.hoja); }
    pintar() {
      const e = edicion(this.clave), o = lista[this.clave]; if (e === this.ya) return; this.ya = e;
      this.d.forEach((d, i) => d.replaceChildren(nodo('b', '', this.titulos[i]), ...e.porValor.filter(p => o.edicion.bien.includes(p.k) === !i).slice(0, 5).map(p => { const f = nodo('span', 'lado-fila'), t = nodo('span'), m = nodo('small', 'moneda', corta(p.monedas)), n = p.corto.split(' ')[0]; t.append(nodo('b', n.length > 4 ? 'largo' : '', n), m); f.append(o.icono(this.s.ruta, p.icono, 26), t); return f; })));
    }
    cerrar() { for (const d of this.d) d.remove(); }
  }
  const premioDe = (clave, monedas) => { const l = edicion(clave).porValor; let r = l[0]; for (const p of l) if (monedas >= p.monedas) r = p; return r; };
  /** El evento encendido más caro que alcanza. Si al mismo precio hay ayudas y estorbos, primero se sortea el lado: así salen parejos aunque uno tenga más. */
  function eventoDe(clave, monedas, sirve = () => true) {
    const l = edicion(clave).eventos.filter(e => e.si && e.monedas > 0 && e.monedas <= monedas && sirve(e)), m = Math.max(...l.map(e => e.monedas)), t = l.filter(e => e.monedas === m), a = t.filter(e => e.ayuda), b = t.filter(e => !e.ayuda), x = a.length && b.length ? Math.random() < .5 ? a : b : t;
    return x[Math.floor(Math.random() * x.length)] || null;
  }

  /** Quien deja de seguir y vuelve a seguir no cobra dos veces: cada persona cuenta una sola vez en todos los juegos. */
  const siguio = new Set(opcion('siguieron', []));
  function esNuevo(id) { if (id.startsWith('prueba-')) return true; if (siguio.has(id)) return false; siguio.add(id); poner('siguieron', [...siguio].slice(-4000)); return true; }

  // ---------- Pantalla ----------
  const nodo = (t, clase, txt) => { const e = document.createElement(t); if (clase) e.className = clase; if (txt != null) e.textContent = txt; return e; };
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const boton = (txt, clase, f) => { const b = nodo('button', clase, txt); b.type = 'button'; b.addEventListener('click', f); return b; };

  /** Dibujos de los eventos que comparten Arena y Guerra, en una lámina de 5 por 2; lo demás es un dibujo suelto. */
  const COMUNES = ['lluvia', 'escudo', 'curacion', 'doble', 'congelar', 'terremoto', 'meteoritos', 'robo', 'revancha', 'jefe'];
  function icono(ruta, k, alto = 50) {
    const n = COMUNES.indexOf(k.replace('ev-', '')); if (!k.startsWith('ev-') || n < 0) { const i = nodo('img', 'icono'); insiste(i, `${ruta}arte/${k}.webp`); i.alt = ''; i.style.width = alto * 1.2 + 'px'; i.style.height = alto + 'px'; return i; }
    const c = nodo('canvas', 'icono'), i = imagen(`${ruta}arte/eventos.webp`), pinta = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(i, n % 5 * 128, n > 4 ? 128 : 0, 128, 128, 0, 0, c.width, c.height); };
    c.width = c.height = alto * 2; c.style.width = c.style.height = alto + 'px'; c.setAttribute('aria-hidden', 'true'); if (i.complete && i.naturalWidth) pinta(); else i.addEventListener('load', pinta); return c;
  }

  class Sesion {
    constructor(sitio, clave, o) {
      this.sitio = sitio; this.o = o; this.clave = clave; this.ruta = o.ruta || '';
      this.clasificacion = o.clasificacion || new Clasificacion();
      this.sonido = new Sonido(this.ruta); this.fx = new Efectos();
      sitio.replaceChildren(); sitio.classList.add('juego');
      this.lienzo = nodo('canvas'); this.lienzo.setAttribute('role', 'img'); this.lienzo.setAttribute('aria-label', lista[clave].titulo);
      this.arriba = nodo('div', 'juego-arriba'); this.abajo = nodo('div', 'juego-abajo');
      const mandos = nodo('div', 'juego-mandos');
      this.bMenu = boton('', 'juego-boton', () => this.menu(true)); this.bMenu.setAttribute('aria-label', 'Menú del juego');
      this.bMenu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
      mandos.append(this.bMenu);
      if (lista[clave].edicion) { const b = boton('', 'juego-boton', () => this.menu(true, 'lanzar')); b.setAttribute('aria-label', 'Lanzar algo yo'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6z"/></svg>'; mandos.append(b); }
      if (o.tamano) {
        this.grande = o.grande !== false;
        this.bTamano = boton('', 'juego-boton', () => this.cambiarTamano()); mandos.append(this.bTamano); this.pintarTamano();
      }
      this.hoja = nodo('div', 'juego-hoja'); this.hoja.hidden = true;
      sitio.append(this.lienzo, this.arriba, this.abajo, mandos, this.hoja);
      this.eleccion = nodo('div', 'eleccion'); this.guia = nodo('div', 'guia'); this.abajo.append(this.eleccion, this.guia);
      this.g = this.lienzo.getContext('2d', { alpha: !!lista[clave].transparente });
      this.ojo = new ResizeObserver(() => this.medir()); this.ojo.observe(sitio);
      this.despierta = () => this.sonido.arrancar();
      sitio.addEventListener('pointerdown', this.despierta);
      this.tecla = e => { if (e.key === 'Escape') { e.preventDefault(); this.hoja.hidden ? this.menu(true) : this.menu(false); } };
      addEventListener('keydown', this.tecla);
      this.juego = new lista[clave].Juego(this);
      this.eleccion.append(...(this.juego.opciones || []).map(([n, t], i) => { const c = nodo('span', 'opcion' + (i ? ' dos' : '')), d = nodo('span'); d.append(nodo('small', '', `Escribe ${n}`), nodo('b', '', t)); c.append(nodo('i', '', n), d); return c; }));
      this.medir(); this.sonido.arrancar(); this.sonido.tocar(lista[clave].musica);
      this.antes = performance.now();
      this.cuadro = requestAnimationFrame(t => this.vuelta(t));
    }
    /** Grande tapa toda la pantalla; normal deja ver el resto de la app o de la página. */
    cambiarTamano() { this.grande = !this.grande; this.pintarTamano(); this.o.tamano(this.grande); }
    pintarTamano() {
      this.bTamano.setAttribute('aria-label', this.grande ? 'Pantalla normal' : 'Pantalla grande'); this.bTamano.title = this.grande ? 'Pantalla normal' : 'Pantalla grande';
      this.bTamano.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${this.grande ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}"/></svg>`;
    }
    /** Puntos por píxel: con tope, para que una pantalla grande no cueste más que un teléfono. */
    puntos(w = this.sitio.clientWidth || 360, h = this.sitio.clientHeight || 640) { return Math.min(this.nitidez || 2, devicePixelRatio || 1, Math.sqrt((lista[this.clave].pixeles || 1.1e6) / (w * h))); }
    /** El mundo mide siempre 1080 de alto (o 1920 de ancho en pantallas muy anchas) y se ve su centro. */
    medir() {
      const w = this.sitio.clientWidth || 360, h = this.sitio.clientHeight || 640, d = this.puntos(w, h);
      this.lienzo.width = Math.round(w * d); this.lienzo.height = Math.round(h * d);
      const k = Math.max(h / 1080, w / 1920);
      this.vista = { k: k * d, css: k, ancho: w / k, alto: h / k, x: 960 - w / k / 2, y: (1080 - h / k) * .6, vertical: h > w };
      this.sitio.classList.toggle('vertical', h > w);
      if (this.juego) { if (this.juego.medir) this.juego.medir(); this.guiar(false); }
    }
    /** Lo de abajo de todos los juegos: por turnos, qué da cada cantidad de monedas y qué toca hacer. Siempre cabe en la pantalla. */
    guiar(pasa = true) {
      const j = this.juego; if (!j.pistas) return; if (pasa) this.pagina = (this.pagina || 0) + 1; this.turno = 5; this.avisando = false;
      const v = this.vista, lado = !v.vertical && j.reserva || 0, w = v.ancho * v.css - 20 - lado, col = tope(Math.floor(w / 117), 2, 6), n = col * (v.alto * v.css > 600 && v.vertical ? j.filas || 1 : 1), l = j.pistas(), paginas = Math.ceil(l.length / n), orden = [];
      for (let k = 0; k < paginas; k++) { orden.push(k); if (this.texto && (k % 2 || k === paginas - 1)) orden.push(-1); } if (!orden.length) orden.push(-1);
      const k = orden[(this.pagina || 0) % orden.length]; this.abajo.style.paddingLeft = lado + 'px'; this.abajo.style.paddingRight = w > 600 ? lado * .6 + 'px' : ''; this.guia.style.gridTemplateColumns = k < 0 ? '' : `repeat(${Math.min(col, l.length)}, minmax(0, 150px))`;
      if (k < 0) this.guia.replaceChildren(nodo('p', 'juego-pie', this.texto || ''));
      else this.guia.replaceChildren(...Array.from({ length: Math.min(n, l.length) }, (_, i) => l[(k * n + i) % l.length]).map(([d, m, t, mala]) => { const c = nodo('span', 'pista' + (mala ? ' mala' : '')), x = nodo('span'), b = nodo('b', 'moneda', corta(m)); b.setAttribute('aria-label', m === 1 ? '1 moneda' : `${m} monedas`); x.append(b, nodo('span', 'da', t)); c.append((lista[this.clave].icono || icono)(this.ruta, d, 26), x); return c; }));
      if (j.alGuiar) j.alGuiar();
    }
    /** Lo que toca hacer ahora. Entra en los turnos. */
    lema(t) { if (t === this.texto) return; this.texto = t; if (this.guia.querySelector('.juego-pie') && !this.avisando) this.guia.firstChild.textContent = t; }
    /** Algo que acaba de pasar: sale un momento y luego vuelven las pistas, aunque el chat no pare. */
    avisa(t, dura) { if (this.descanso > 0 && !this.avisando && !dura) return; const p = nodo('p', 'juego-pie', t); this.guia.style.gridTemplateColumns = ''; this.guia.replaceChildren(p); if (dura || !this.avisando) this.turno = dura || 2.6; this.avisando = true; this.descanso = 9; }
    vuelta(t) {
      this.cuadro = requestAnimationFrame(x => this.vuelta(x));
      let dt = (t - this.antes) / 1000; this.antes = t;
      if (dt <= 0) return;
      if (this.hoja.hidden) this.alivio(dt); this.descanso = Math.max(0, (this.descanso || 0) - dt); if (this.turno > 0 && (this.turno -= dt) <= 0) this.guiar(!this.avisando);
      // Tras una pausa larga se sigue desde donde estaba, a pasos cortos para no atravesar nada.
      dt = Math.min(dt, .25);
      if (!this.quieto) for (; dt > 0; dt -= .034) { const p = Math.min(dt, .034); const r = this.juego.ritmo || 1; this.juego.paso(p * r); this.fx.paso(p * r); }
      // A un equipo ahogado se le deja un respiro entre dibujo y dibujo, para que alcance a mostrarlos.
      this.turnos = (this.turnos || 0) + 1; if (this.turnos % (this.cada || 1) !== 0) return;
      // Con el menú abierto lo de atrás casi no se dibuja: así los botones responden al instante, aunque el teléfono sea flojo.
      if (!this.hoja.hidden && t - (this.pintado || 0) < 700) return; this.pintado = t; this.pinta();
    }
    /** Si el teléfono va lento se dibuja con menos detalle; el juego sigue al mismo ritmo. */
    alivio(dt) {
      const m = this.muestras = this.muestras || []; if (document.hidden || (this.vivo = (this.vivo || 0) + Math.min(dt, .5)) < 2) { m.length = 0; return; }
      // La mediana, para que un tirón suelto no cuente.
      if (m.push(dt) < 11) return;
      const media = m.sort((a, b) => a - b)[5]; m.length = 0;
      if (media < .023) { this.intento = null; return; }
      const d = this.puntos(), i = this.intento; this.intento = null;
      // Con el ahorro de batería el teléfono no pasa de 30 por segundo: si bajar el detalle no ayudó, se devuelve y se deja en paz.
      if (media < .036 && (this.conforme || i && media > i.media * .9)) { if (!this.conforme && i) { this.nitidez = i.nitidez; this.medir(); } this.conforme = true; return; }
      if (media < .036) this.intento = { media, nitidez: this.nitidez };
      if (d > .7) { this.nitidez = Math.max(.7, d * (media > .09 ? .5 : .75)); this.medir(); } else if (media > .06) this.cada = Math.min(4, (this.cada || 1) + 1);
    }
    pinta() {
      const g = this.g, v = this.vista, s = this.fx.sacudida, quieta = calma.matches;
      const sx = quieta ? 0 : azar(-s, s), sy = quieta ? 0 : azar(-s, s) * .6;
      g.setTransform(v.k, 0, 0, v.k, (-v.x + sx) * v.k, (-v.y + sy) * v.k);
      // La cámara se acerca a lo importante.
      if (lista[this.clave].transparente) g.clearRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80);
      const c = this.juego.camara; g.save(); if (c && c.z > 1.002 && !quieta) { g.translate(c.x, c.y); g.scale(c.z, c.z); g.translate(-c.x, -c.y); }
      this.juego.pinta(g);
      this.fx.pinta(g); this.fx.letras(g, this.vista); g.restore();
      if (this.juego.encima) this.juego.encima(g);
    }
    recibir(e) { if (e.tipo === 'seguidor' && !esNuevo(e.id)) return; const quien = this.clasificacion.de(e); this.juego.evento(e, quien);
      // Además de su premio, un regalo puede desatar un evento.
      if (e.tipo === 'regalo' && lista[this.clave].edicion) { const ev = lista[this.clave].edicion.formas ? (this.juego.tocado || premioDe(this.clave, e.monedas)).ev : 'auto', x = ev === 'auto' ? eventoDe(this.clave, e.monedas, x => !this.juego.sirve || this.juego.sirve(x, quien)) : ev && edicion(this.clave).eventos.find(x => x.k === ev); if (x) this.juego.lanzar(x.k, quien); }
      this.pintarTop(); }
    pintaSenal() { let s = this.avisoSenal; if (!s) { s = this.avisoSenal = nodo('p', 'juego-senal'); s.setAttribute('role', 'status'); this.sitio.insertBefore(s, this.hoja); } s.textContent = senal; s.hidden = !senal; }
    pintarTop() {
      if (this.topPuesto) return;
      this.topPuesto = setTimeout(() => {
        this.topPuesto = 0;
        if (this.cerrada) return;
        const tres = this.clasificacion.personas(3);
        this.top = this.top || this.sitio.insertBefore(nodo('ol', 'juego-top'), this.hoja);
        this.top.replaceChildren(...tres.map(p => { const li = nodo('li'); li.append(nodo('span', 'bandera', bandera(p.pais)), nodo('span', 'quien', recorta(p.nombre, 14)), nodo('b', '', corta(p.monedas))); return li; }));
        if (this.verClasificacion) this.verClasificacion();
      }, 250);
    }

    // ---------- Menú ----------
    menu(si, pagina = 'inicio') {
      this.hoja.hidden = !si; this.verClasificacion = null; if (this.o.menu) this.o.menu(si);
      if (!si) { this.bMenu.focus({ preventScroll: true }); return; }
      const caja = nodo('div', 'hoja-caja'); caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true');
      const cabeza = nodo('div', 'hoja-cabeza');
      const titulos = { inicio: lista[this.clave].titulo, escenarios: 'Escenario', clasificacion: 'Quién ha donado más', regalos: 'Qué hace cada regalo', lanzar: 'Lanzar algo yo', editar: 'Cambiar regalos y eventos', ...this.juego.titulos };
      const h = nodo('h2', '', titulos[pagina]); caja.setAttribute('aria-label', titulos[pagina]);
      cabeza.append(h, boton(pagina === 'inicio' ? 'Cerrar' : 'Volver', 'hoja-fino', () => pagina === 'inicio' ? this.menu(false) : this.menu(true)));
      const cuerpo = nodo('div', 'hoja-cuerpo');
      caja.append(cabeza, cuerpo); this.hoja.replaceChildren(caja);
      (this['pagina_' + pagina] || this.juego['pagina_' + pagina]).call(this['pagina_' + pagina] ? this : this.juego, cuerpo);
      (caja.querySelector('.principal') || caja.querySelector('button')).focus({ preventScroll: true });
    }
    pagina_inicio(c) {
      const inter = (t, k) => { const b = boton('', 'hoja-inter', () => { poner(k, !opcion(k, true)); this.sonido.volumen(); pinta(); }); const pinta = () => { b.textContent = `${t}: ${opcion(k, true) ? 'sí' : 'no'}`; b.setAttribute('aria-pressed', opcion(k, true)); }; pinta(); return b; };
      const fila = nodo('div', 'hoja-fila'); fila.append(inter('Sonido', 'sonido'), inter('Música', 'musica'));
      c.append(boton('Seguir jugando', 'hoja-gordo principal', () => this.menu(false)));
      if (this.juego.escenarios) c.append(boton('Cambiar de escenario', 'hoja-fino', () => this.menu(true, 'escenarios')));
      const dos = nodo('div', 'hoja-fila dos'); c.append(dos);
      dos.append(boton('Quién ha donado más', 'hoja-fino', () => this.menu(true, 'clasificacion')), boton('Qué hace cada regalo', 'hoja-fino', () => this.menu(true, 'regalos')));
      if (lista[this.clave].edicion) dos.append(boton('Cambiar regalos y eventos', 'hoja-fino', () => this.menu(true, 'editar')), boton('Lanzar algo yo', 'hoja-fino', () => this.menu(true, 'lanzar')));
      c.append(fila);
      if (this.o.tamano) {
        const t = nodo('div', 'hoja-fila');
        const pinta = () => t.replaceChildren(...[['Pantalla normal', false], ['Pantalla grande', true]].map(([txt, v]) => { const b = boton(txt, 'hoja-inter', () => { if (v !== this.grande) this.cambiarTamano(); pinta(); }); b.setAttribute('aria-pressed', v === this.grande); return b; }));
        pinta(); c.append(t);
      }
      const plegable = (t, abierto) => { const d = nodo('details', 'hoja-plegable'); d.open = !!abierto; d.append(nodo('summary', '', t)); const q = nodo('div', 'hoja-dentro'); d.append(q); c.append(d); return q; };
      if (this.juego.ajustes) this.juego.ajustes(plegable('Ajustes de la partida'));
      const prueba = plegable('Probar regalos', !!this.ultimaPrueba); prueba.append(nodo('p', 'nota', 'Para ver cómo queda sin gastar monedas:'));
      const f = nodo('div', 'hoja-fila');
      for (const [t, m] of lista[this.clave].pruebas) f.append(boton(t, 'hoja-fino', () => { this.ultimaPrueba = regaloDePrueba(m); this.recibir(this.ultimaPrueba); if (repite) repite.hidden = false; }));
      const repite = lista[this.clave].repite && boton(lista[this.clave].repite, 'hoja-fino', () => this.recibir({ ...this.ultimaPrueba }));
      prueba.append(f); if (repite) { repite.hidden = !this.ultimaPrueba; f.append(repite); }
      c.append(boton('Empezar de cero', 'hoja-fino', () => { this.juego.reiniciar(); this.menu(false); }));
      if (this.o.salir) c.append(boton('Salir del juego', 'hoja-fino', () => this.o.salir()));
    }
    /** Botones de quien transmite. Lo que lanza no suma en la lista de donadores. */
    pagina_lanzar(c) {
      const e = edicion(this.clave), tira = f => { this.menu(false); f(); };
      const grupo = (t, l, f) => { if (!l.length) return; const d = nodo('div', 'hoja-fila dos'); for (const x of l) { const b = boton('', 'hoja-fino', () => tira(() => f(x))), i = x.icono && lista[this.clave].icono && lista[this.clave].icono(this.ruta, x.icono, 38); if (i) { b.classList.add('con-icono'); b.append(i); } b.append(nodo('span', '', x.corto || x.nombre)); d.append(b); } c.append(nodo('h3', '', t), d); };
      if (this.juego.premioMio) grupo(this.juego.tituloMio || 'Regalos', e.premios, x => this.juego.premioMio(x));
      grupo('Eventos', e.eventos, x => this.juego.lanzar(x.k, null));
      c.append(nodo('p', 'nota', 'Lo que lances aquí no cuenta como donación.'));
    }
    /** Una ventanita encima del menú. `llena` recibe dónde poner las cosas y cómo cerrarla. */
    encima(titulo, llena) {
      const f = nodo('div', 'hoja-encima'), q = nodo('div', 'hoja-mini'), cierra = () => { f.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); }, antes = document.activeElement, h = nodo('div', 'hoja-cabeza'), c = nodo('div', 'hoja-cuerpo');
      q.setAttribute('role', 'dialog'); q.setAttribute('aria-modal', 'true'); q.setAttribute('aria-label', titulo); h.append(nodo('b', '', titulo), boton('Cerrar', 'hoja-fino', cierra)); q.append(h, c); f.append(q); f.addEventListener('click', e => { if (e.target === f) cierra(); }); llena(c, cierra); this.hoja.append(f); return cierra;
    }
    /** Los números del juego: se escribe sin que salga el teclado del teléfono. */
    teclado(titulo, v, min, max, f) {
      this.encima(titulo, (c, cierra) => {
        let t = '', toco = false; const ve = nodo('output', 'teclado-ve'), nota = nodo('p', 'nota', `De ${min} a ${max.toLocaleString('es')}`), g = nodo('div', 'teclado'), n = () => tope(Number(toco ? t : v) || 0, min, max), pinta = () => { ve.textContent = toco ? t || '0' : v; };
        const tecla = (x, hace, k = '') => { const b = boton(x, 'teclado-tecla ' + k, hace); g.append(b); return b; };
        for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9]) tecla(d, () => { t = String(Number((toco ? t : '') + d)); if (Number(t) > max) t = String(max); toco = true; pinta(); });
        tecla('⌫', () => { t = (toco ? t : String(v)).slice(0, -1); toco = true; pinta(); }).setAttribute('aria-label', 'Borrar'); tecla(0, () => { t = String(Number((toco ? t : '') + '0')); if (Number(t) > max) t = String(max); toco = true; pinta(); }); tecla('Listo', () => { f(n()); cierra(); }, 'listo');
        pinta(); c.append(ve, g, nota);
      });
    }
    pagina_editar(c) {
      const clave = this.clave, e = edicion(clave), L = lista[clave].edicion, dedo = matchMedia('(pointer: coarse)').matches;
      /** Un número que se escribe o se cambia con − y +, sin abrir el teclado. Dejar apretado sigue contando. */
      const numero = (v, etiqueta, max, f, min = 0) => {
        const c = nodo('span', 'hoja-cuenta'), i = nodo('input', 'hoja-num'); i.type = 'number'; i.inputMode = 'numeric'; i.min = min; i.max = max; i.value = v; i.setAttribute('aria-label', etiqueta);
        // Con el dedo salen los números del propio juego: el teclado del teléfono taparía justo lo que se cambia.
        if (dedo) { i.readOnly = true; i.inputMode = 'none'; i.addEventListener('click', () => { i.blur(); this.teclado(etiqueta, lee(), min, max, n => { i.value = n; f(n); }); }); }
        const lee = () => Math.round(tope(Number(i.value) || 0, min, max)); i.addEventListener('input', () => { if (i.value !== '') f(lee()); }); i.addEventListener('change', () => { i.value = lee(); f(lee()); });
        const paso = s => { const n = lee(), a = s < 0 ? n - 1 : n, u = a < 10 ? 1 : a < 100 ? 5 : a < 1000 ? 50 : a < 10000 ? 500 : 5000, m = tope(s < 0 ? Math.ceil(n / u - 1) * u : Math.floor(n / u + 1) * u, min, max); i.value = m; f(m); };
        const tecla = (t, s) => { let r = 0, ya = 0; const b = boton(t, 'hoja-paso', () => { if (!ya) paso(s); ya = 0; }), para = () => clearInterval(r); b.setAttribute('aria-label', `${etiqueta}: ${s < 0 ? 'menos' : 'más'}`);
          b.addEventListener('pointerdown', () => { ya = 0; para(); r = setInterval(() => { if (!b.isConnected) return para(); if (++ya > 3) paso(s); }, 110); }); for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, () => { para(); if (ya <= 3) ya = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
        c.append(tecla('−', -1), i, tecla('+', 1)); return c;
      };
      const elige = (etiqueta, l, v, f) => {
        if (dedo) { const b = boton('', 'hoja-elige', () => this.encima(etiqueta, (c, cierra) => c.append(...l.map(([k, t]) => { const o = boton(t, 'hoja-inter', () => { v = k; f(k); pinta(); cierra(); }); o.setAttribute('aria-pressed', k === v); return o; })))), pinta = () => { b.textContent = (l.find(x => x[0] === v) || l[0])[1]; b.setAttribute('aria-label', `${etiqueta}: ${b.textContent}`); }; pinta(); return b; }
        const s = nodo('select', 'hoja-elige'); s.setAttribute('aria-label', etiqueta); for (const [k, t] of l) { const o = nodo('option', '', t); o.value = k; s.append(o); } s.value = v; s.addEventListener('change', () => f(s.value)); return s; };
      const campo = (i, t) => { const l = nodo('div', 'hoja-campo'); l.append(i, nodo('span', '', t)); return l; };
      // Cada cosa en su pestaña, siempre a la vista arriba: nada queda escondido al final de una lista larga.
      const tabs = nodo('div', 'hoja-partes'), hojas = []; tabs.setAttribute('role', 'tablist'); c.append(tabs);
      const ver = n => { this.pestana = n; hojas.forEach(([b, q], i) => { b.setAttribute('aria-selected', i === n); q.hidden = i !== n; }); c.scrollTop = 0; };
      const seccion = t => { const q = nodo('div', 'hoja-dentro sin'), n = hojas.length, b = boton(t, 'hoja-parte', () => ver(n)); b.setAttribute('role', 'tab'); q.setAttribute('role', 'tabpanel'); q.setAttribute('aria-label', t); hojas.push([b, q]); tabs.append(b); c.append(q); return q; };
      if (L.formas) {
        const s = seccion('Regalos'), filas = e.premios.map(p => ({ ...p })), guarda = () => guardarPremios(clave, filas), lista_ = nodo('div', 'hoja-dentro sin'), pone = () => {
          lista_.replaceChildren(...filas.map((p, n) => {
            const f = nodo('div', 'hoja-regalo'), a = nodo('div', 'fila-regalo'), icono = lista[clave].icono, dibujo = () => icono(this.ruta, L.dibujos[p.k], 46); let i = dibujo();
            a.append(campo(numero(p.monedas, `Monedas del regalo ${n + 1}`, 1e5, v => { p.monedas = v; guarda(); }, 1), 'monedas')); if (filas.length > 1) { const x = boton('×', 'hoja-paso quita', () => { filas.splice(n, 1); guarda(); pone(); }); x.setAttribute('aria-label', `Quitar el regalo ${n + 1}`); a.append(x); }
            const b = nodo('div', 'fila-regalo'); b.append(i, elige(`Cómo llega el regalo ${n + 1}`, Object.entries(L.formas), p.k, k => { p.k = k; guarda(); const o = dibujo(); i.replaceWith(o); i = o; }), campo(numero(p.da, `Cuánto da el regalo ${n + 1}`, 1e5, v => { p.da = v; guarda(); }, 1), p.unidad));
            const d = nodo('div', 'fila-regalo'); d.append(nodo('span', 'nota', 'Y además'), elige(`Qué más pasa con el regalo ${n + 1}`, [['auto', 'evento automático'], ['', 'nada más'], ...e.eventos.map(x => [x.k, x.nombre])], p.ev, v => { p.ev = v; guarda(); }));
            f.append(a, b, d); return f;
          }));
        };
        pone(); s.append(nodo('p', 'nota', 'Se guarda solo. Un regalo usa la fila más alta que alcance. «Evento automático» lanza el más caro que pague.'), lista_, boton('Agregar otro regalo', 'hoja-fino', () => { const u = filas[filas.length - 1]; if (filas.length >= 20) return; filas.push({ ...u, monedas: Math.min(1e5, u.monedas * 2), da: Math.min(1e5, u.da * 2) }); guarda(); pone(); lista_.lastChild.scrollIntoView({ block: 'nearest' }); }));
      } else if (e.premios.length) { const s = seccion('Regalos'); for (const p of e.premios) { const f = nodo('div', 'hoja-edita'); if (p.icono) { const i = lista[clave].icono(this.ruta, p.icono, 40); i.classList.add('ic'); f.append(i); } f.append(nodo('b', '', p.nombre), campo(numero(p.monedas, `Monedas para ${p.nombre}`, 1e5, n => editar(clave, 'p', p.k, 0, n), 1), 'monedas')); if (p.da != null) f.append(campo(numero(p.da, `Cuánto da ${p.nombre}`, 1e5, n => editar(clave, 'p', p.k, 1, n), 1), p.unidad)); s.append(f); } }
      if (e.eventos.length) {
        const s = seccion('Eventos'); s.append(nodo('p', 'nota', 'Cada regalo lanza el evento más caro que alcance. Con 0 monedas solo sale cuando tú lo lanzas o por sorpresa.'));
        for (const x of e.eventos) { const f = nodo('div', 'hoja-edita'), b = boton('', 'hoja-inter', () => { x.si = !x.si; editar(clave, 'e', x.k, 0, x.si); pinta(); }), pinta = () => { b.textContent = x.si ? 'Sí' : 'No'; b.setAttribute('aria-pressed', x.si); b.setAttribute('aria-label', `${x.nombre}: ${x.si ? 'encendido' : 'apagado'}`); }; pinta(); const t = nodo('div'); t.append(nodo('b', '', x.nombre), nodo('span', '', x.hace)); if (x.icono) { const i = lista[clave].icono(this.ruta, x.icono, 40); i.classList.add('ic'); f.append(i); } f.append(t, b, campo(numero(x.monedas, `Monedas para ${x.nombre}`, 1e5, n => editar(clave, 'e', x.k, 1, n)), 'monedas')); s.append(f); }
      }
      if ((L.valores || []).length) { const s = seccion('Partida'); for (const x of L.valores) { const f = nodo('div', 'hoja-edita'); f.append(nodo('b', '', x.nombre), campo(numero(e.v[x.k] / (x.por || 1), x.nombre, x.max / (x.por || 1), n => editar(clave, 'v', x.k, 0, n * (x.por || 1)), Math.ceil(x.min / (x.por || 1))), x.unidad || '')); s.append(f); } }
      ver(Math.min(this.pestana || 0, hojas.length - 1));
      c.append(boton('Volver a lo normal', 'hoja-fino', () => { poner('cfg-' + clave, {}); delete cfgs[clave]; this.menu(true, 'editar'); }));
    }
    pagina_escenarios(c) {
      const r = nodo('div', 'hoja-escenarios');
      for (const e of this.juego.escenarios()) {
        const b = boton('', 'escenario', () => { this.juego.escenario(e.clave); this.menu(false); });
        b.setAttribute('aria-pressed', e.puesto);
        if (e.clave !== 'azar') b.style.backgroundImage = `linear-gradient(transparent 45%, rgba(14,6,8,.9)), url("${this.ruta}arte/${e.clave}.webp")`;
        b.append(nodo('span', '', e.nombre)); r.append(b);
      }
      c.append(r);
    }
    pagina_clasificacion(c) {
      let porPais = opcion('porPais', false);
      const tabs = nodo('div', 'hoja-tabs'), cuerpo = nodo('div');
      const fila = (n, izq, nombre, monedas, clase = '') => { const d = nodo('div', 'puesto ' + clase); d.append(nodo('span', 'numero', n), nodo('span', 'bandera', izq), nodo('span', 'quien', nombre), nodo('b', '', corta(monedas))); return d; };
      const pinta = () => {
        tabs.replaceChildren(...[['Personas', false], ['Países', true]].map(([t, v]) => { const b = boton(t, 'hoja-tab', () => { porPais = v; poner('porPais', v); pinta(); }); b.setAttribute('aria-pressed', v === porPais); return b; }));
        const abiertos = new Set([...cuerpo.querySelectorAll('details[open]')].map(d => d.dataset.pais));
        const primera = !cuerpo.childElementCount;
        if (!this.clasificacion.personas(1).length) { cuerpo.replaceChildren(nodo('p', 'vacio', 'Aquí saldrá quien regale monedas en este live.')); return; }
        cuerpo.replaceChildren(...(porPais ? this.clasificacion.paises().map((p, i) => {
          const d = nodo('details'); d.dataset.pais = p.pais; d.open = primera ? i === 0 : abiertos.has(p.pais);
          const s = nodo('summary'); s.append(fila(p.pais ? i + 1 : '', bandera(p.pais) || '🌎', p.pais ? nombrePais(p.pais) : 'Sin país', p.monedas)); d.append(s, ...p.gente.slice(0, 20).map((g, j) => fila(j + 1, '', g.nombre, g.monedas, 'dentro'))); return d;
        }) : this.clasificacion.personas().map((g, i) => fila(i + 1, bandera(g.pais), g.nombre, g.monedas, i < 3 ? 'podio' : ''))));
        if (porPais) cuerpo.append(nodo('p', 'nota', 'TikTok no dice de qué país es cada quien. Cuenta la bandera del nombre, o que escriban su país en el chat.'));
      };
      this.verClasificacion = pinta; pinta(); c.append(tabs, cuerpo);
    }
    pagina_regalos(c) {
      if (lista[this.clave].edicion) c.append(boton('Cambiar regalos y eventos', 'hoja-fino', () => this.menu(true, 'editar')));
      const d = nodo('div', 'hoja-regalos');
      for (const r of this.juego.reglas()) { const f = nodo('div', 'regla'); let i; if (r.icono) i = lista[this.clave].icono(this.ruta, r.icono); else { i = nodo('img'); insiste(i, `${this.ruta}arte/${r.dibujo}.webp`); i.alt = ''; } const t = nodo('div'); t.append(nodo('b', '', r.que), nodo('span', '', r.hace)); f.append(i, t); d.append(f); }
      c.append(d);
    }
    cerrar() {
      this.cerrada = true; if (this.juego.cerrar) this.juego.cerrar(); cancelAnimationFrame(this.cuadro); this.ojo.disconnect(); removeEventListener('keydown', this.tecla); this.sitio.removeEventListener('pointerdown', this.despierta);
      this.sonido.cerrar(); this.sitio.replaceChildren(); this.sitio.classList.remove('juego', 'vertical');
    }
  }

  const GENTE = [['Luna', 'pe'], ['Mateo', 'mx'], ['Sofi', 'co'], ['Kate', 'us'], ['Dani', 'ar'], ['Bruno', 'cl'], ['Vale', 've'], ['Nico', 'ec'], ['Abi', 'es'], ['Thiago', 'br'], ['Rafa', 'do'], ['Mía', 'uy']];
  let turno = 0;
  function regaloDePrueba(monedas, cantidad = 1) {
    const [nombre, p] = GENTE[turno++ % GENTE.length];
    return { tipo: 'regalo', id: 'prueba-' + nombre, nombre, pais: p, monedas, cantidad, regalo: monedas === 1 ? 'Rose' : 'Regalo' };
  }

  /** Deja solo lo que un juego entiende: lo que venga raro no puede romper la partida. */
  function limpio(e) {
    if (!e || typeof e !== 'object' || !e.tipo || e.id == null) return null;
    const n = v => Math.max(0, Math.min(1e7, Number(v) || 0));
    return { tipo: String(e.tipo), id: String(e.id), nombre: recorta(String(e.nombre || 'alguien'), 24), apodo: String(e.apodo || ''), foto: /^(https:|data:image\/)/.test(e.foto || '') ? e.foto : null, pais: /^[a-z]{2}$/.test(e.pais || '') ? e.pais : null, monedas: n(e.monedas), cantidad: Math.max(1, n(e.cantidad)), regalo: String(e.regalo || ''), texto: recorta(String(e.texto || ''), 90) };
  }

  return {
    registrar: (clave, j) => { lista[clave] = j; }, lista,
    abrir(sitio, clave, o = {}) { if (!lista[clave]) clave = 'arena'; this.cerrar(); actual = new Sesion(sitio, clave, o); if (senal) actual.pintaSenal(); return actual; },
    cerrar() { if (actual) actual.cerrar(); actual = null; },
    evento(e) { const l = limpio(e); if (l && actual) try { actual.recibir(l); } catch (x) { console.error(x); } }, // un fallo del juego no puede cortar la lectura del live
    /** Un cartelito mientras el live está sin señal. Vacío, se quita. */
    senal(t) { senal = t || ''; if (actual) actual.pintaSenal(); },
    hablan(si) { if (actual) actual.sonido.hablan(!!si); },
    get actual() { return actual; },
    /** Atrás de Android: cierra la hoja o la abre. Devuelve si hizo algo. */
    atras() { if (!actual || actual.hoja.hidden) return false; const f = actual.hoja.querySelector('.hoja-encima'); if (f) { f.remove(); return true; } actual.menu(false); return true; },
    edicion, editar, premioDe, eventoDe, ladoDe, regaloDe, Lados,
    util: { insiste, aves, dibujo, imagen, mezcla, tope, azar, corta, recorta, rotulo, colorDe, bandera, nombrePais, pais, llano, opcion, poner, nodo, boton, calma, icono, regaloDePrueba, Clasificacion, Letreros },
  };
})();
