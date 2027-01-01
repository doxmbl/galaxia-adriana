'use strict';
/*
 * Lo común de Súper brillante, Pared limpia, Sube, gato y Defiende la casa: escenarios, carteles, regalos, eventos,
 * guardado, ajustes, reglas y mandos. Cada juego solo pone lo suyo: `juega`, `pintaMundo`, `premio` (estorba), `quita` (ayuda) y `lanzar`.
 */
const JuegoChat = (() => {
  const { tope, azar, corta, recorta, rotulo, opcion, poner, nodo, boton, llano, calma, dibujo, Letreros } = Juegos.util;
  const BIEN = '#7dff8a', MAL = '#ff8a6a', ORO = '#ffc53d', CREMA = '#fff7ea', SOLO = 5;
  const alAzar = l => l[Math.floor(Math.random() * l.length)], miles = n => Math.round(n).toLocaleString('es');
  const tabla = l => l.map(([k, icono, nombre, hace, monedas, ayuda]) => ({ k, icono, nombre, hace, monedas, ayuda: !!ayuda }));
  const HOJAS = { super: ['super', 'manchas'], pared: ['pared', 'manchas'], gato: ['gato'], zombis: ['zombis', 'abuela'], brincos: ['gato'], cocina: ['cocina'], bichos: ['bichos'], mina: ['mina'], portero: ['portero'], nave: ['nave'], pesca: ['pesca'] };
  const archivo = h => h === 'manchas' || h === 'abuela' ? h : `${h}-gente`;
  const donde = {}; for (const [j, l] of Object.entries(HOJAS)) { donde[j] = {}; for (const h of l) for (const k in LAMINAS_CHAT[h]) donde[j][k] = [archivo(h), ...LAMINAS_CHAT[h][k]]; }
  const huesos = {}; for (const [j, l] of Object.entries(HOJAS)) { huesos[j] = {}; for (const h of l) Object.assign(huesos[j], HUESOS_CHAT[h]); }
  /** Un recorte de la lámina para las listas y las pistas. */
  const iconos = clave => (ruta, k, alto = 56) => {
    const [h, x, y, w, a] = donde[clave][k], e = Math.min(alto / w, alto / a), c = nodo('canvas', 'icono'), i = Juegos.util.imagen(`${ruta}arte/${h}.webp`), pinta = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(i, x, y, w, a, 0, 0, c.width, c.height); };
    c.width = w * e * 2; c.height = a * e * 2; c.style.width = w * e + 'px'; c.style.height = a * e + 'px'; c.setAttribute('aria-hidden', 'true'); if (i.complete && i.naturalWidth) pinta(); else i.addEventListener('load', pinta); return c;
  };

  class Base {
    /** o: { clave, mundos: [{ clave, nombre, pide }], eventos, dibujos, dura, unidad: [una, varias], ... } */
    constructor(s, o) {
      this.s = s; this.o = o; this.reloj = 0; this.carteles = []; this.siguio = new Set(); this.toco = -99; this.teclas = new Set(); this.hasta = {}; this.C = null; this.listo = false; this.velo = 1;
      const b = this.barra = nodo('div', 'barra pollo'); b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.num = nodo('b'); b.vida.append(b.lleno, b.num); b.datos = nodo('div', 'barra-datos'); b.golpes = nodo('span', 'corazones'); b.golpes.setAttribute('role', 'img'); b.golpes.hidden = true; b.monedas = nodo('span'); b.datos.append(b.golpes, b.monedas); b.append(b.quien, b.vida, b.datos); s.arriba.append(b); if (o.columnas) { this.lados = new Juegos.Lados(s, o.clave, o.columnas, o.renglones); b.classList.add('grande'); }
      this.mandos();
    }
    get v() { return Juegos.edicion(this.o.clave).v; }
    get tema() { return this.o.mundos[this.mundo]; }
    get base() { return Math.max(1, Math.round(this.v.meta * this.tema.pide * (1 + this.vuelta))); }
    get filas() { return 2; }
    get titulos() { return {}; }
    get opciones() { return this.o.opciones; }
    si(k) { return this.reloj < (this.hasta[k] || 0); }
    durar(k, t = this.o.dura[k]) { this.hasta[k] = Math.max(this.hasta[k] || 0, this.reloj) + t; }
    cuanto(n) { return `${miles(n)} ${Math.round(n) === 1 ? this.o.unidad[0] : this.o.unidad[1]}`; }
    /** Los regalos van en dos lados: los que ayudan restan y los que estorban suman, siempre por igual. */
    ayuda(k) { return this.o.bien.includes(k); }
    pistas() { const e = Juegos.edicion(this.o.clave); return [...this.o.columnas ? [] : e.porValor.map(p => [this.o.dibujos[p.k], p.monedas, `${this.signo(p.k)}${corta(p.da)} ${this.o.corto || (p.da === 1 ? this.o.unidad[0] : this.o.unidad[1])}`, !this.ayuda(p.k)]), ...e.eventos.filter(x => x.si && x.monedas).sort((a, b) => a.monedas - b.monedas).map(x => [x.icono, x.monedas, x.nombre, !x.ayuda])]; }

    signo(k) { return this.ayuda(k) === !this.o.sube ? '\u2212' : '+'; }
    pintarLados() { if (this.lados) this.lados.pintar(); }

    // ---------- Mandos: el dedo dice a dónde ir o hace de palanca; en computadora, las flechas ----------
    mandos() {
      const l = this.s.lienzo; l.style.touchAction = 'none'; let id = null;
      const lee = e => { const q = l.getBoundingClientRect(), v = this.s.vista; this.dedo = { x: v.x + (e.clientX - q.left) / v.css, y: v.y + (e.clientY - q.top) / v.css }; this.toco = this.reloj; };
      l.addEventListener('pointerdown', e => { if (id != null) return; id = e.pointerId; try { l.setPointerCapture(id); } catch { /* ya se soltó */ } lee(e); this.palo = { x: e.clientX, y: e.clientY, a: 0, b: 0, t: performance.now(), lejos: 0, en: this.dedo }; });
      // La palanca nace donde se apoya el dedo y lo sigue: así responde desde el primer milímetro.
      l.addEventListener('pointermove', e => { if (e.pointerId !== id) return; lee(e); const p = this.palo, R = 46; let x = e.clientX - p.x, y = e.clientY - p.y; const d = Math.hypot(x, y); p.lejos = Math.max(p.lejos, d); if (d > R) { p.x += x * (1 - R / d); p.y += y * (1 - R / d); x *= R / d; y *= R / d; } p.a = x / R; p.b = y / R; p.en = { x: this.dedo.x - x / this.s.vista.css, y: this.dedo.y - y / this.s.vista.css }; });
      const suelta = e => { if (e.pointerId === id) { id = null; const p = this.palo, q = this.dedo; this.dedo = this.palo = null; this.toco = this.reloj; if (e.type === 'pointerup' && p.lejos < 12 && performance.now() - p.t < 350 && this.toque) this.toque(q); } }; l.addEventListener('pointerup', suelta); l.addEventListener('pointercancel', suelta);
      const K = { ArrowUp: 'y-', KeyW: 'y-', ArrowDown: 'y+', KeyS: 'y+', ArrowRight: 'x+', KeyD: 'x+', ArrowLeft: 'x-', KeyA: 'x-' };
      this.baja = e => { const k = K[e.code]; if (!k || !this.s.hoja.hidden || /INPUT|BUTTON|SELECT/.test(e.target.tagName)) return; e.preventDefault(); this.teclas.add(k); }; this.sube = e => this.teclas.delete(K[e.code]); this.pierde = () => this.teclas.clear();
      addEventListener('keydown', this.baja); addEventListener('keyup', this.sube); addEventListener('blur', this.pierde);
    }
    /** Hacia dónde empujan las flechas, o null. */
    get flechas() { const t = this.teclas; if (!t.size) return null; this.toco = this.reloj; const x = t.has('x+') - t.has('x-'), y = t.has('y+') - t.has('y-'), n = Math.hypot(x, y) || 1; return { x: x / n, y: y / n }; }
    /** Lo que piden la palanca o las flechas: { x, y, m }, con m de 0 a 1. */
    get mando() { const f = this.flechas; if (f) return { x: f.x, y: f.y, m: f.x || f.y ? 1 : 0 }; const p = this.palo; if (!p) return null; const m = Math.hypot(p.a, p.b); return m < .12 ? { x: 0, y: 0, m: 0 } : { x: p.a / m, y: p.b / m, m: Math.min(1, m * 1.25) }; }
    get solo() { return opcion(this.o.clave + '-solo', true) && !this.dedo && this.reloj - this.toco > SOLO; }
    cerrar() { removeEventListener('keydown', this.baja); removeEventListener('keyup', this.sube); removeEventListener('blur', this.pierde); this.guardar(); if (this.lados) this.lados.cerrar(); }

    // ---------- Medidas ----------
    /** `u`, un punto de la pantalla; `e`, el tamaño de las cosas: el mismo juego cabe igual parado o acostado. */
    medir() {
      const v = this.s.vista, q = this.s.sitio.getBoundingClientRect(), alto = v.alto * v.css, u = 1 / v.css, bajo = alto < 500; this.bajo = bajo; this.u = u;
      const arriba = tope(this.s.arriba.getBoundingClientRect().bottom - q.top, 40, alto * .3) || 90, tam = `${v.ancho | 0}x${v.alto | 0}`; if (tam !== this.tam) { this.tam = tam; this.ocupa = 0; } const abajo = this.ocupa = Math.max(this.ocupa, tope(q.bottom - this.s.abajo.getBoundingClientRect().top, bajo ? 78 : 100, alto * .36));
      const antes = this.C, C = this.C = { x: v.x, y: v.y + (arriba + 6) * u, w: v.ancho, h: v.alto - (arriba + 6 + abajo) * u }; this.zona(C, u);
      this.e = Math.sqrt(C.w * C.h / (390 * 560)); if (antes && antes.w > 0) this.mueve((x, y) => [C.x + (x - antes.x) / antes.w * C.w, C.y + (y - antes.y) / antes.h * C.h]); this.midio(C);
    }
    /** Lo de abajo cambia de alto según el turno: el campo se queda con el más alto y ya no brinca. */
    alGuiar() { this.pintarLados(); if (this.C && this.s.abajo.offsetHeight > this.ocupa - 8) { const n = this.s.sitio.getBoundingClientRect().bottom - this.s.abajo.getBoundingClientRect().top; if (n > this.ocupa + 3) this.medir(); } }
    /** El juego puede recortar el campo, y acomodar lo suyo si cambia el tamaño. */
    /** Parado, los regalos van en dos renglones arriba y el campo queda libre de orilla a orilla. */
    zona(C, u) { if (this.o.renglones && this.s.vista.vertical) { C.y += 110 * u; C.h -= 110 * u; } } mueve() { } midio() { }

    // ---------- Partida ----------
    empezar(retoma) {
      const g = retoma && opcion(this.o.clave + '-partida', null), sirve = g && Date.now() - g.cuando < 6 * 36e5 && this.o.mundos[g.mundo];
      this.vuelta = sirve ? g.vuelta || 0 : 0; this.mundo = sirve ? g.mundo : 0; this.puntos = sirve ? g.puntos || 0 : 0; this.ganadas = sirve ? g.ganadas || 0 : 0; this.saldo = 0; this.hasta = {}; this.gana = 0; this.velo = 1; this.sorpresa = this.v.solas; this.metaDe = this.v.meta;
      if (!this.s.vista) this.s.medir(); if (!this.C) this.medir(); this.prepara(sirve ? g.faltan : this.base, sirve ? g : null);
    }
    reiniciar() { poner(this.o.clave + '-partida', null); this.siguio.clear(); for (const q of this.s.clasificacion.gente.values()) { q.toques = 0; q.bando = null; q.descansa = 0; } this.empezar(false); }
    guardar() { poner(this.o.clave + '-partida', { cuando: Date.now(), mundo: this.mundo, vuelta: this.vuelta, puntos: this.puntos, ganadas: this.ganadas, faltan: Math.ceil(this.faltan), ...this.guardaMio() }); }
    guardaMio() { return {}; }

    // ---------- El chat ----------
    ladoDe(q, monedas) { return Juegos.ladoDe(this, q, monedas); }
    evento(e, q) {
      if (e.tipo === 'regalo') { const p = this.tocado = Juegos.regaloDe(this.o.clave, e.monedas, this.ladoDe(q, e.monedas)); q.lado = this.ayuda(p.k) ? 0 : 1; this.da(p.k, Math.max(1, Math.round(p.da * e.monedas / p.monedas)), q.nombre); return; }
      if (e.tipo === 'comentario') {
        const t = llano(e.texto), b = this.o.si.test(t) ? 0 : this.o.no.test(t) ? 1 : -1; if (b < 0) return;
        q.bando = b; if (this.reloj < (q.descansa || 0) || this.reloj < (this.descansan || 0) || this.gana) return; q.descansa = this.reloj + 45; this.descansan = this.reloj + 1.5; this.apoya(b, q.nombre);
      } else if (e.tipo === 'likes') { q.toques = (q.toques || 0) + e.cantidad; q.sueltos = (q.sueltos || 0) + e.cantidad; const n = Math.floor(q.sueltos / 50); q.sueltos %= 50; if (n) this.poquito(Math.min(100, n), q); }
      else if (e.tipo === 'seguidor' || e.tipo === 'compartido' && !this.siguio.has(q.id)) { if (e.tipo === 'compartido') this.siguio.add(q.id); this.poquito(1, q); }
    }
    poquito(n, q) { this.da(this.ladoDe(q) ? this.o.simpleBien : this.o.simple, n * this.o.poco, q.nombre, true); }
    /** El evento que trae un regalo va del mismo lado que el regalo. */
    sirve(x, q) { const b = q.lado ?? q.bando; return b == null || (b === 0) === !!x.ayuda; }
    get tituloMio() { return this.o.tituloMio; }
    premioMio(p) { this.da(p.k, p.da, ''); }
    da(k, n, quien, callado) { const b = this.ayuda(k); if (this.gana && !b) this.gana = Math.min(this.gana, .5); if (!callado) this.cartel(quien, `${this.signo(k)}${this.cuanto(n)}`, b ? BIEN : ORO, this.o.dibujos[k]); this.brinca(); if (b) { if (!this.gana) this.quita(k, n, quien, callado); } else this.premio(k, n, quien, callado); }
    lanzar(k, q) { const x = this.o.eventos.find(e => e.k === k); if (!x) return; const de = q ? q.nombre : ''; this.cartel(de, x.grita || x.nombre, x.ayuda ? BIEN : MAL, x.icono); if (x.ayuda) this.suena('n-poder', .6); if (this.o.dura[k]) this.durar(k); if (this['ev_' + k]) this['ev_' + k](de); }
    suena(n, vol, tono, espera) { this.s.sonido.suena(n, vol, tono, espera); }
    cartel(quien, t, c, i) { quien = quien ? recorta(quien, 16) : ''; const u = this.carteles[this.carteles.length - 1]; if (u && u.quien === quien && u.t === t && u.v < 1) return; this.carteles.push({ quien, t, c, i, v: 0 }); if (this.carteles.length > 4) this.carteles.splice(1, 1); }

    // ---------- Lo que pasa ----------
    paso(dt) {
      this.reloj += dt; if (!this.listo) { this.listo = this.hojas().every(Boolean); if (!this.listo && this.reloj < 12) return; this.listo = true; this.pintarBarra(); this.pintarLados(); this.medir(); }
      this.velo = Math.max(0, this.velo - dt * 1.6); if (this.carteles[0] && (this.carteles[0].v += dt) > (this.carteles.length > 1 ? 1.4 : 2.6)) this.carteles.shift();
      if (this.v.solas && !this.gana && (this.sorpresa -= dt) <= 0) { this.sorpresa = this.v.solas; const l = Juegos.edicion(this.o.clave).eventos.filter(e => e.si); if (l.length) this.lanzar(alAzar(l).k, null); }
      if ((this.apunta = (this.apunta || 0) - dt) <= 0) { this.apunta = 4; this.guardar(); }
      if (this.v.meta !== this.metaDe && this.s.hoja.hidden && !this.gana) { const d = (this.v.meta - this.metaDe) * this.tema.pide * (1 + this.vuelta); this.metaDe = this.v.meta; this.cambiaMeta(d); }
      this.juega(dt);
      if (!this.gana && this.faltan <= 0) this.logra();
      if (this.gana > 0 && (this.gana -= dt) <= 0) this.sigue();
      if (this.gana > 0) this.velo = Math.max(this.velo, tope(1 - this.gana * 1.8, 0, 1));
      this.pintarBarra();
    }
    cambiaMeta(d) { this.faltan = Math.max(1, this.faltan + d); }
    /** Victorias seguidas; al juntar las que pide el ajuste, gran fiesta y vuelve a contar. */
    get victorias() { const n = this.v.victorias; return n ? `Victorias ${this.ganadas} de ${n}` : `Victorias ${miles(this.ganadas)}`; }
    logra() { this.gana = 5.5; const n = this.v.victorias; if (n && this.ganadas >= n) this.ganadas = 0; this.ganadas++; if (n && this.ganadas >= n) { this.cartel('', `¡${n} ${n === 1 ? 'victoria' : 'victorias'}! Campeón`, ORO, this.o.premioIcono); this.s.fx.confeti(this.s.vista, 160); this.suena('gong', .8); } dibujo(`${this.s.ruta}arte/${this.o.fondos || this.o.clave}-${this.o.mundos[(this.mundo + 1) % this.o.mundos.length].clave}.webp`); this.hechos = opcion(this.o.clave + '-hechos', 0) + 1; poner(this.o.clave + '-hechos', this.hechos); this.hasta = {}; this.cartel('', this.o.logro(this.tema), ORO, this.o.premioIcono); this.s.fx.confeti(this.s.vista, 130); this.suena('n-gana', 1); this.termina(); }
    termina() { }
    sigue() { this.gana = 0; const mas = Math.max(0, this.faltan); if (this.mundo === this.o.mundos.length - 1) this.vuelta++; this.mundo = (this.mundo + 1) % this.o.mundos.length; this.metaDe = this.v.meta; this.velo = 1; this.prepara(mas + this.base, null); this.cartel('', this.tema.nombre, ORO); this.guardar(); }
    escenarios() { return this.o.mundos.map((m, i) => ({ clave: `${this.o.fondos || this.o.clave}-${m.clave}`, nombre: m.nombre, puesto: i === this.mundo })); }
    escenario(k) { const i = this.o.mundos.findIndex(m => `${this.o.fondos || this.o.clave}-${m.clave}` === k); if (i < 0 || i === this.mundo) return; this.gana = 0; this.mundo = i; this.metaDe = this.v.meta; this.velo = 1; this.hasta = {}; this.prepara(this.base, null); this.guardar(); }

    // ---------- Dibujo ----------
    hojas() { return [...HOJAS[this.o.clave].map(h => dibujo(`${this.s.ruta}arte/${archivo(h)}.webp`)), this.fondo()]; }
    fondo() { return dibujo(`${this.s.ruta}arte/${this.o.fondos || this.o.clave}-${this.tema.clave}.webp`); }
    /**
     * Pone un dibujo. `alto` en puntos del juego. Por defecto (x, y) es donde pisa; con `medio`, el centro.
     * Con `paso` (vueltas) se mueve con su esqueleto: `modo` es anda, nada, vuela, respira o cierra.
     */
    pon(g, k, x, y, alto, o = {}) {
      const C = this.o.clave, d = donde[C][k], i = d && dibujo(`${this.s.ruta}arte/${d[0]}.webp`); if (!i) return; const h = alto * this.e, w = h * d[3] / d[4], H = huesos[C][k], f = o.paso == null || calma.matches ? null : CuerpoChat.cuadro(`${C}|${k}`, i, d, H, o.modo || 'anda', o.paso, h * (this.pixeles || 1), C === 'zombis' && /^[pqr]\d$/.test(k) ? -1 : 1);
      g.save(); g.translate(x, y); if (o.giro) { if (!o.medio) g.translate(0, -h / 2); g.rotate(o.giro); if (!o.medio) g.translate(0, h / 2); }
      if (o.al != null) g.globalAlpha *= tope(o.al, 0, 1); g.scale((o.v ? -1 : 1) * (o.sx || 1), o.sy || 1); const Y = o.medio ? -h / 2 : -h; if (f) { const q = h / f.h; g.drawImage(f.l, -w / 2 - f.m * q, Y - f.m * q, f.l.width * q, f.l.height * q); } else g.drawImage(i, d[1], d[2], d[3], d[4], -w / 2, Y, w, h);
      if (this.verHuesos && (o.paso != null || o.cuerpo)) { g.translate(-w / 2, Y); CuerpoChat.muestra(g, H, w, h, this.u); } g.restore();
    }
    /** Una postura del personaje: todas a la misma escala que la de referencia, que mide `alto`. Se guarda para saber dónde le pegan. */
    yo(g, k, x, y, alto, o = {}) { const d = donde[this.o.clave], a = alto * d[k][4] / d[this.o.ref][4]; this.enPose = { k, alto: a, v: o.v, giro: o.giro, medio: o.medio }; this.pon(g, k, x, y, a, { cuerpo: 1, ...o }); }
    /** El cuerpo de un dibujo puesto en (x, y): los círculos donde de verdad se le puede tocar. Misma posición que al dibujarlo. */
    cuerpo(k, x, y, alto, o) { const C = this.o.clave; return CuerpoChat.circulos(huesos[C][k], donde[C][k], x, y, alto, o); }
    /** El cuerpo del personaje en la postura que se está viendo. `alto` es el de la referencia, por si todavía no se dibuja. */
    cuerpoYo(x, y, alto, o = {}) { const p = this.enPose || { k: this.o.ref, alto }; return this.cuerpo(p.k, x, y, p.alto * (o.por || 1), { ...p, justo: .8, ...o }); }
    /** ¿Este dibujo tiene brazos, patas o alas que mover? */
    vivo(k) { const h = huesos[this.o.clave][k]; return !!h && h[1].length > 0; }
    /** Qué tan duro es el mundo: sube parejo, sin que los últimos se vuelvan imposibles. */
    get duro() { return [0, .8, 1.4, 1.9, 2.3][this.mundo] ?? 2.3; }
    chocan(a, b) { return CuerpoChat.chocan(a, b); }
    /** Los cuadros de un héroe que corre: cada postura dibujada y, en medio, otra con las piernas a medio cerrar. */
    zancada(f, a, b, c) { const q = [[a, 0], [a, .5], [b, 0], [c, .5], [c, 0], [c, .5], [b, 0], [a, .5]][Math.floor((f % 1 + 1) % 1 * 8)]; return { k: q[0], o: q[1] ? { paso: q[1], modo: 'cierra' } : {} }; }
    sombra(g, x, y, w, al = .3) { g.fillStyle = `rgba(20,8,10,${al})`; g.beginPath(); g.ellipse(x, y, w * this.e, w * this.e * .32, 0, 0, 7); g.fill(); }
    /** El fondo cubre todo sin estirarse. Devuelve dónde quedó. */
    cubre(g, i, x, y, w, h, fy = .5) { if (!i) { g.fillStyle = '#1c0f12'; g.fillRect(x, y, w, h); return; } const e = Math.max(w / i.width, h / i.height); g.drawImage(i, (i.width - w / e) / 2, (i.height - h / e) * fy, w / e, h / e, x, y, w, h); }
    /** Nombre de quien donó; si taparía a otro, no sale. */
    dice(g, L, t, x, y, tam = 15, c = ORO) { if (!t) return; t = recorta(t, 14); const h = tam * this.u, v = this.s.vista, m = t.length * h * .28; x = tope(x, v.x + m, v.x + v.ancho - m); if (L.cabe(x, y, m * 2, h * 1.2)) rotulo(g, t, x, y, h, c); }
    pinta(g) {
      const v = this.s.vista; if (!this.listo || !this.C) { g.fillStyle = '#1c0f12'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); rotulo(g, 'Preparando…', v.x + v.ancho / 2, v.y + v.alto / 2, 24 * this.u, ORO); return; }
      CuerpoChat.nuevoCuadro(); const m = g.getTransform(); this.pixeles = Math.hypot(m.a, m.b) || 1; this.verHuesos = opcion('ver-cuerpo', false);
      // El aviso y el cartel apartan su sitio primero: así ningún nombre se les encima.
      const L = new Letreros(), u = this.u, k = this.carteles[0]; if (k) L.cabe(v.x + v.ancho / 2, this.C.y + this.C.h * (v.vertical ? .24 : .17) - 24 * u, v.ancho * .56, 92 * u); else if (this.avisa) { const a = this.sitioDica; L.cabe(a.x, a.y, a.w, a.h); }
      // También las columnas de regalos y los botones de abajo: un nombre ahí saldría cortado.
      if (!this.o.renglones || !v.vertical) for (const x of [v.x, v.x + v.ancho]) L.cabe(x, v.vertical ? v.y + 302 * u : this.C.y + this.C.h / 2, 168 * u, v.vertical ? 236 * u : this.C.h); L.cabe(v.x + v.ancho / 2, this.C.y + this.C.h + 60 * u, v.ancho, 120 * u);
      this.pintaMundo(g, v, L);
    }
    /** Cuándo y dónde va el aviso de cómo se juega: arriba, donde no tapa al personaje. */
    get avisa() { return !this.carteles[0] && this.solo && !this.gana && Math.floor(this.reloj / 6) % 2 === 0; }
    get sitioDica() { const v = this.s.vista, u = this.u, t = Math.min(15 * u, (v.ancho - 60 * u) / (this.o.dica.length * .5)); return { x: v.x + v.ancho / 2, y: this.o.clave === 'pesca' ? this.C.y + this.C.h - 22 * u : this.C.y + (v.vertical ? this.o.clave === 'pared' ? 44 : this.o.clave === 'zombis' ? 34 : 17 : 20) * u, w: this.o.dica.length * t * .45 + 24 * u, h: t + 13 * u, t }; }
    encima(g) {
      if (!this.listo) return; const v = this.s.vista, u = this.u, k = this.carteles[0], R = this.reloj, bajo = this.bajo;
      this.o.eventos.filter(x => this.o.dura[x.k] && this.si(x.k)).slice(0, 5).forEach((x, n) => rotulo(g, `${x.corto || x.nombre} ${Math.ceil(this.hasta[x.k] - R)}`, v.x + v.ancho - (bajo ? 90 : 12) * u, bajo ? v.y + (102 + n * 22) * u : (this.o.renglones ? this.C.y + 46 * u : v.y + 424 * u) + n * 22 * u, 16 * u, x.ayuda ? BIEN : MAL, 'Lilita', 'right'));
      if (this.avisa) { const a = this.sitioDica; g.fillStyle = 'rgba(14,7,9,.62)'; g.beginPath(); g.roundRect ? g.roundRect(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h, a.h / 2) : g.rect(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h); g.fill(); rotulo(g, this.o.dica, a.x, a.y, a.t, CREMA); }
      if (k) {
        const U = bajo ? u * .72 : u, y = this.C.y + this.C.h * (v.vertical ? .24 : .17), s = (.6 + .4 * Math.min(1, k.v * 6)) * U, cabe = (t, m) => Math.min(m, (v.ancho / U - (v.vertical && this.o.renglones ? 60 : 172)) / (t.length * .52)); g.globalAlpha = tope(Math.min((2.6 - k.v) * 3, k.v * 8), 0, 1);
        const cx = v.x + v.ancho / 2, fN = cabe(k.quien || ' ', 32) * s, fT = cabe(k.t, 27) * s;
        if (bajo && k.i) {
          // Horizontal: el icono a la izquierda y el texto a su derecha, pero el grupo entero centrado (antes el texto se iba a la derecha).
          g.font = `${fN}px Lilita, sans-serif`; const wN = k.quien ? g.measureText(k.quien).width : 0;
          g.font = `${fT}px Lilita, sans-serif`; const wT = g.measureText(k.t).width;
          const tW = Math.max(wN, wT), iW = 62 * s, gap = 10 * U, orilla = (iW + gap + tW) / 2, tx = cx + orilla - tW / 2;
          this.pon(g, k.i, cx - orilla + iW / 2, y - (k.quien ? 16 : 0) * U, 62 * s / this.e, { medio: true });
          if (k.quien) rotulo(g, k.quien, tx, y - 33 * U, fN, CREMA); rotulo(g, k.t, tx, y, fT, k.c);
        } else {
          if (k.i) this.pon(g, k.i, cx, y - (k.quien ? 82 : 56) * U, 62 * s / this.e, { medio: true });
          if (k.quien) rotulo(g, k.quien, cx, y - 33 * U, fN, CREMA); rotulo(g, k.t, cx, y, fT, k.c);
        }
        g.globalAlpha = 1;
      }
      const p = this.o.palanca && this.palo; if (p && p.lejos > 6) { const r = 46 * u; g.globalAlpha = .34; g.fillStyle = '#0e0709'; g.beginPath(); g.arc(p.en.x, p.en.y, r, 0, 7); g.fill(); g.lineWidth = 3 * u; g.strokeStyle = CREMA; g.stroke(); g.globalAlpha = .9; g.fillStyle = CREMA; g.beginPath(); g.arc(p.en.x + p.a * r, p.en.y + p.b * r, 21 * u, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (this.velo > .01) { g.globalAlpha = this.velo; g.fillStyle = '#0e0709'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); g.globalAlpha = 1; }
    }
    pintarBarra() {
      const b = this.barra, f = Math.max(0, Math.ceil(this.faltan - 1e-6)), l = this.lleva(), t = `${this.mundo}|${f}|${this.avance}|${l.join('|')}|${this.corazones}|${this.victorias}`; if (t === this.barraYa) return; this.barraYa = t; const sube = this.avance != null, k = sube ? this.avance : f / (f + this.base);
      b.quien.textContent = !f ? this.o.logro(this.tema) : this.o.rotulo || `Faltan ${this.cuanto(f)}`; b.lleno.style.transform = `scaleX(${k})`; b.lleno.style.background = sube ? 'linear-gradient(#8dea6a, #2f9e3f)' : k > .75 ? 'linear-gradient(#ff8a4d, #e0263c)' : ''; b.num.textContent = l[0]; b.monedas.textContent = l[1];
      const h = this.corazones, m = this.v.golpes, g = b.golpes; g.hidden = h == null; if (h == null) return; const n = Math.max(m, h), junto = n > 5; g.setAttribute('aria-label', `Le quedan ${h} de ${m} vidas`); g.replaceChildren(...Array.from({ length: junto ? 1 : n }, (_, i) => nodo('i', i < h || junto ? '' : 'ido'))); if (junto) g.append(String(h));
      if (this.antesH > h && g.animate && !calma.matches) g.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.7)', offset: .25 }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' }); this.antesH = h;
    }
    brinca() { const b = this.barra; if (this.reloj - (this.brinco || -9) < .5 || !b.animate || calma.matches) return; this.brinco = this.reloj; b.vida.animate([{ transform: 'scale(1)', filter: 'brightness(1.9)' }, { transform: 'scale(1.06, 1.35)', offset: .3 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 450, easing: 'ease-out' }); }

    // ---------- Menú ----------
    ajustes(c) {
      const K = this.o.clave, b = boton('', 'hoja-inter', () => { poner(K + '-solo', !opcion(K + '-solo', true)); pinta(); }), pinta = () => { const s = opcion(K + '-solo', true); b.textContent = `Que juegue solo si no lo toco: ${s ? 'sí' : 'no'}`; b.setAttribute('aria-pressed', s); }; pinta();
      const cuanto = nodo('p', 'nota'), ves = [], ve = () => { ves.forEach(f => f()); cuanto.textContent = `Cada escenario pide un poco más: ${this.o.mundos.map(m => `${m.nombre} ${miles(this.v.meta * m.pide * (1 + this.vuelta))}`).join(', ')}.`; };
      for (const [k, texto, dice] of this.o.ajustes) { const x = Juegos.lista[K].edicion.valores.find(y => y.k === k), q = boton('', 'hoja-inter', () => this.s.teclado(x.nombre, this.v[k], x.min, x.max, n => { Juegos.editar(K, 'v', k, 0, n); ve(); })); ves.push(() => { q.textContent = `${texto}: ${dice(this.v[k])}`; }); c.append(q); }
      const h = boton('', 'hoja-inter', () => { poner('ver-cuerpo', !opcion('ver-cuerpo', false)); huesitos(); }), huesitos = () => { const s = opcion('ver-cuerpo', false); h.textContent = `Ver esqueleto y golpes: ${s ? 'sí' : 'no'}`; h.setAttribute('aria-pressed', s); }; huesitos();
      ve(); c.append(cuanto, b, h, nodo('p', 'nota', `${this.o.mando} Veces que lo lograste: ${miles(opcion(K + '-hechos', 0))}.`));
    }
    reglas() {
      const e = Juegos.edicion(this.o.clave), mon = n => n === 1 ? '1 moneda, una rosa' : `${miles(n)} monedas`;
      return [...e.porValor.map(p => ({ icono: this.o.dibujos[p.k], que: mon(p.monedas), hace: `${p.nombre}: ${this.signo(p.k)}${this.cuanto(p.da)}. ${this.ayuda(p.k) ? 'Ayuda' : 'Estorba'}; si dona más, vale más.` })), ...e.eventos.filter(x => x.si && x.monedas).map(x => ({ icono: x.icono, que: `${x.nombre}, desde ${mon(x.monedas).replace(', una rosa', '')}`, hace: x.hace })), ...this.o.reglas(this.v).map(([icono, que, hace]) => ({ icono, que, hace })),
        { icono: this.o.dibujos[this.o.simple], que: 'Seguir, compartir o 50 toques', hace: `${this.cuanto(this.o.poco)}, a favor o en contra según el lado que eligió. Seguir cuenta una sola vez por persona.` },
        { icono: this.o.premioIcono, que: 'Premios y castigos parejos', hace: 'Quien escribe 1 o 2 elige su lado. Si no eligió, su regalo cae del lado que lleve menos monedas.' }];
    }
  }

  // ---------- La mugre: una capa que se borra al limpiar y deja ver lo brillante ----------
  const LADO = 14, brocha = (() => { let c; return () => { if (c) return c; c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, '#000'); d.addColorStop(.72, '#000'); d.addColorStop(1, 'transparent'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); return c; }; })();
  class Mugre {
    /** color: [r, g, b, a] de la capa; manchas más oscuras y claras la hacen ver sucia de verdad. */
    constructor(j, color) { this.j = j; this.color = color; this.lienzo = document.createElement('canvas'); this.g = this.lienzo.getContext('2d'); this.celdas = new Float32Array(LADO * LADO); this.manchas = []; this.suma = 0; }
    pone(total) { this.manchas = []; const n = Math.min(1, total / this.celdas.length); this.celdas.fill(n); this.suma = n * this.celdas.length; this.pintar(); return total - this.suma; }
    /** Vuelve a dibujar la capa entera; hace falta al empezar y al girar la pantalla. */
    pintar() {
      const C = this.j.C, k = Math.min(1, 620 / Math.max(C.w, C.h)); this.k = k; this.lienzo.width = Math.max(1, Math.round(C.w * k)); this.lienzo.height = Math.max(1, Math.round(C.h * k)); this.sucio = this.celdas.some(n => n > 0); const g = this.g, w = this.lienzo.width, h = this.lienzo.height, [r, v, b, a] = this.color;
      if (this.sucio) {
        g.fillStyle = `rgba(${r},${v},${b},${a})`; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) { const x = (i * 173.3) % w, y = (i * 97.7 + i * i * 3.1) % h, t = (14 + (i * 37) % 60) * this.j.e * k, s = i % 3; const d = g.createRadialGradient(x, y, 0, x, y, t); d.addColorStop(0, s ? `rgba(${r * .55 | 0},${v * .5 | 0},${b * .45 | 0},.34)` : `rgba(${Math.min(255, r * 1.5) | 0},${Math.min(255, v * 1.45) | 0},${Math.min(255, b * 1.3) | 0},.26)`); d.addColorStop(1, 'transparent'); g.fillStyle = d; g.fillRect(x - t, y - t, t * 2, t * 2); }
        const R = Math.max(w, h) / LADO * .95; for (let i = 0; i < this.celdas.length; i++) if (this.celdas[i] <= 0) this.borra(C.x + (i % LADO + .5) / LADO * C.w, C.y + (Math.floor(i / LADO) + .5) / LADO * C.h, R / k);
      }
      for (const m of this.manchas) this.estampa(m);
    }
    borra(x, y, r) { const g = this.g, C = this.j.C, k = this.k; g.globalCompositeOperation = 'destination-out'; g.drawImage(brocha(), (x - C.x - r) * k, (y - C.y - r) * k, r * 2 * k, r * 2 * k); g.globalCompositeOperation = 'source-over'; }
    estampa(m) { const d = donde[this.j.o.clave][m.i], i = dibujo(`${this.j.s.ruta}arte/${d[0]}.webp`), C = this.j.C, k = this.k, r = m.r * this.j.e * k; if (!i) return; const g = this.g, e = 2 * r / Math.max(d[3], d[4]); g.save(); g.translate((m.x - C.x) * k, (m.y - C.y) * k); g.rotate(m.giro); g.drawImage(i, d[1], d[2], d[3], d[4], -d[3] * e / 2, -d[4] * e / 2, d[3] * e, d[4] * e); g.restore(); }
    mancha(x, y, r, i, n, giro = azar(0, 6.28)) { const C = this.j.C, R = r * this.j.e * .7; const m = { x: tope(x, C.x + R, C.x + C.w - R), y: tope(y, C.y + R, C.y + C.h - R), r, i, n, giro, queda: 127 }; this.manchas.push(m); this.suma += n; this.estampa(m); return m; }
    /** Limpia un círculo. Devuelve cuánto quitó y las manchas que terminó. */
    limpia(x, y, r) {
      const C = this.j.C, e = this.j.e, cw = C.w / LADO, ch = C.h / LADO; let quita = 0; const listas = [];
      if (this.sucio) { let hay = false; const a0 = tope(Math.floor((x - r - C.x) / cw), 0, LADO - 1), a1 = tope(Math.floor((x + r - C.x) / cw), 0, LADO - 1), b0 = tope(Math.floor((y - r - C.y) / ch), 0, LADO - 1), b1 = tope(Math.floor((y + r - C.y) / ch), 0, LADO - 1); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = b * LADO + a; if (this.celdas[i] > 0 && Math.hypot(C.x + (a + .5) * cw - x, C.y + (b + .5) * ch - y) < Math.max(r, Math.min(cw, ch) * .8)) { quita += this.celdas[i]; this.celdas[i] = 0; hay = true; } } if (hay) this.sucio = this.celdas.some(n => n > 0); }
      for (const m of this.manchas) { const M = m.r * e; if (Math.hypot(m.x - x, m.y - y) > r + M) continue; for (let p = 0; p < 7; p++) if (m.queda & 1 << p) { const a = p * 1.047, q = p ? M * .55 : 0; if (Math.hypot(m.x + Math.cos(a) * q - x, m.y + Math.sin(a) * q - y) < r + M * .12) m.queda &= ~(1 << p); } if (!m.queda) { quita += m.n; listas.push(m); } }
      this.borra(x, y, r * 1.12); if (listas.length) { this.manchas = this.manchas.filter(m => m.queda); for (const m of listas) this.borra(m.x, m.y, m.r * e * 1.25); if (this.manchas.length < 24) for (const m of this.manchas) if (listas.some(l => Math.hypot(l.x - m.x, l.y - m.y) < (l.r * 1.25 + m.r) * e)) this.estampa(m); }
      this.suma = Math.max(0, this.suma - quita); if (!this.manchas.length && !this.sucio) { this.suma = 0; this.g.clearRect(0, 0, this.lienzo.width, this.lienzo.height); } return { quita, listas };
    }
    /** Lo sucio más cercano: ahí va quien limpia solo. */
    cerca(x, y, peso = 1) {
      const C = this.j.C; let mejor = null, d = 1e9; for (const m of this.manchas) { const q = Math.hypot(m.x - x, m.y - y) * peso; if (q < d) { d = q; mejor = m; } } if (this.sucio) for (let i = 0; i < this.celdas.length; i++) if (this.celdas[i] > 0) { const X = C.x + (i % LADO + .5) / LADO * C.w, Y = C.y + (Math.floor(i / LADO) + .5) / LADO * C.h, q = Math.hypot(X - x, Y - y) * 1.15; if (q < d) { d = q; mejor = { x: X, y: Y }; } } return mejor;
    }
    mueve(f) { for (const m of this.manchas) [m.x, m.y] = f(m.x, m.y); }
    dibuja(g) { const C = this.j.C; g.drawImage(this.lienzo, C.x, C.y, C.w, C.h); }
  }

  /** El recorte de un dibujo: [x, y, ancho, alto], y en qué lámina de ese juego está. */
  const recorte = (clave, k) => { const d = donde[clave][k]; return [HOJAS[clave].findIndex(h => archivo(h) === d[0]), d.slice(1)]; };
  const VICTORIAS = { k: 'victorias', nombre: 'Victorias para ser campeón', v: 10, min: 0, max: 1000, unidad: 'veces (0, sin meta)' };
  return { Base, Mugre, recorte, archivo, VICTORIAS, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA };
})();
