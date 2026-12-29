'use strict';
/* El pollo: campo abierto lleno de huevos. Quien transmite lo lleva con el dedo; el chat regala huevos, ayuda o pone trampas. */
(() => {
  const { imagen, mezcla, tope, azar, corta, recorta, rotulo, opcion, poner, nodo, boton, llano, Letreros } = Juegos.util;
  const { Mundo, TODO, RADIO, alturaDe } = MundoPollo;
  const MUNDOS = [
    { clave: 'valle', nombre: 'Valle dorado', niebla: [.90, .74, .50], senda: [.80, .64, .40], matas: ['m0', 'f0'], chispa: ['#fff3b0', 18, 16], pide: 1 },
    { clave: 'volcan', nombre: 'Volcán del dragón', niebla: [.52, .20, .10], senda: [.38, .26, .22], matas: ['m1'], chispa: ['#ff9a3c', 40, 90], pide: 1.5 },
    { clave: 'nieve', nombre: 'Aldea nevada', niebla: [.42, .44, .74], senda: [.62, .66, .84], matas: ['m2'], chispa: ['#ffffff', 60, -70], pide: 2 },
    { clave: 'bosque', nombre: 'Bosque encantado', niebla: [.10, .22, .34], senda: [.42, .46, .40], matas: ['m3', 'f3'], chispa: ['#8dffe0', 34, 22], pide: 3 },
  ];
  const CASA = { x: 0, z: -46 }, G = 16, N = 6000;
  // Huevos: normal, dorado, cristal, dragón, podrido y bomba. Lo que añade cada uno.
  const EXTRA = [0, 9, 24, 49, 0, 0], COLOR = ['#fff7ea', '#ffc53d', '#8ff0ff', '#ff6a3d', '#a8d84a', '#ff5a4d'];
  const LIBRE = 0, VUELA = 1, SUELO = 2, ENTRA = 3;
  const PATAS = { e: ['e1', 'e2', 'e3', 'e2'], l: ['l1', 'l2', 'l3', 'l2'], me: ['me1', 'me2'], ml: ['ml1', 'ml2'], pe: ['pe1', 'pe2'], pl: ['pl1', 'pl2'] };
  const alAzar = l => l[Math.floor(Math.random() * l.length)], miles = n => Math.round(n).toLocaleString('es'), giroA = (de, a) => { let d = (a - de) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; };
  /** Azar que se repite: cada mundo tiene siempre sus árboles en el mismo sitio. */
  const sembrado = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

  class Pollo {
    constructor(s) {
      this.s = s; this.reloj = 0; this.px = 1; this.palanca = { x: 0, y: 0 }; this.teclas = {}; this.carteles = []; this.siguio = new Set();
      this.lienzo = nodo('canvas'); this.lienzo.setAttribute('aria-hidden', 'true'); s.sitio.insertBefore(this.lienzo, s.lienzo); this.m = Mundo.nuevo(this.lienzo, s.ruta);
      this.X = new Float32Array(N); this.Y = new Float32Array(N); this.Z = new Float32Array(N); this.VX = new Float32Array(N); this.VY = new Float32Array(N); this.VZ = new Float32Array(N); this.E = new Uint8Array(N); this.T = new Uint8Array(N); this.V = new Int32Array(N); this.A = new Float32Array(N);
      const b = this.barra = nodo('div', 'barra pollo'); b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.num = nodo('b'); b.vida.append(b.lleno, b.num); b.datos = nodo('div', 'barra-datos'); b.append(b.quien, b.vida, b.datos); s.arriba.append(b);
      this.pie = nodo('p', 'juego-pie', 'Escribe 1 para ayudar al pollo o 2 para ponerle trampas'); s.abajo.append(this.pie);
      this.mandos(); this.empezar(true);
    }
    get v() { return Juegos.edicion('pollo').v; }
    get titulos() { return { heroes: 'Casa de los héroes' }; }

    // ---------- Mandos ----------
    mandos() {
      const l = this.s.lienzo; l.style.touchAction = 'none'; let dedo = null;
      l.addEventListener('pointerdown', e => { if (dedo != null) return; dedo = e.pointerId; this.toque = { x: e.offsetX, y: e.offsetY, a: e.offsetX, b: e.offsetY }; try { l.setPointerCapture(dedo); } catch { /* ya se soltó */ } });
      l.addEventListener('pointermove', e => { if (e.pointerId !== dedo) return; const t = this.toque, R = 58; t.a = e.offsetX; t.b = e.offsetY; let x = t.a - t.x, y = t.b - t.y; const d = Math.hypot(x, y); if (d > R) { t.x += x * (1 - R / d); t.y += y * (1 - R / d); x *= R / d; y *= R / d; } this.palanca = d < 7 ? { x: 0, y: 0 } : { x: x / R, y: -y / R }; });
      const suelta = e => { if (e.pointerId !== dedo) return; dedo = null; this.toque = null; this.palanca = { x: 0, y: 0 }; }; l.addEventListener('pointerup', suelta); l.addEventListener('pointercancel', suelta);
      const K = { ArrowUp: 'y1', KeyW: 'y1', ArrowDown: 'y0', KeyS: 'y0', ArrowRight: 'x1', KeyD: 'x1', ArrowLeft: 'x0', KeyA: 'x0' };
      this.alTeclear = e => { const k = K[e.code]; if (!k || !this.s.hoja.hidden || /INPUT/.test(e.target.tagName)) return; if (e.type === 'keydown') e.preventDefault(); this.teclas[k] = e.type === 'keydown'; };
      addEventListener('keydown', this.alTeclear); addEventListener('keyup', this.alTeclear);
    }
    cerrar() { removeEventListener('keydown', this.alTeclear); removeEventListener('keyup', this.alTeclear); this.guardar(); if (this.m) this.m.cerrar(); }
    medir() { const l = this.s.lienzo; this.lienzo.width = l.width; this.lienzo.height = l.height; this.px = 1 / this.s.vista.css; }

    // ---------- Partida ----------
    empezar(retoma) {
      const g = retoma && opcion('pollo-partida', null), sirve = g && Date.now() - g.cuando < 6 * 36e5;
      this.vuelta = sirve ? g.vuelta : 0; this.canasta = sirve ? g.canasta : 0; this.guardados = sirve ? g.guardados : 0; this.total = sirve ? g.total : 0; this.plumas = 100;
      this.p = { x: 0, z: 14, y: 0, r: 0, v: 0, paso: 0 }; this.yaw = 0; this.hasta = {}; this.bichos = []; this.chorros = []; this.salto = 0; this.golpes = 0; this.sorpresa = this.v.solas; this.E.fill(LIBRE); this.gana = 0; this.velo = 1;
      this.ponerMundo(sirve ? g.mundo : 0); this.sembrar(sirve ? Math.max(g.campo, this.v.inicio) : this.v.inicio);
    }
    reiniciar() { poner('pollo-partida', null); this.siguio.clear(); for (const q of this.s.clasificacion.gente.values()) { q.toques = 0; q.bando = null; } this.empezar(false); }
    guardar() { poner('pollo-partida', { cuando: Date.now(), mundo: this.mundo, vuelta: this.vuelta, canasta: this.canasta, guardados: this.guardados, total: this.total, campo: Math.min(2e4, this.enCampo()) }); }
    ponerMundo(i) {
      this.mundo = i; const t = this.tema = MUNDOS[i], r = sembrado(77 + i * 991); this.quieto = []; this.matas = []; this.troncos = [{ x: CASA.x, z: CASA.z, r: 4.6 }];
      const cerca = (x, z) => Math.hypot(x - CASA.x, z - CASA.z) < 13 || Math.hypot(x, z - 14) < 7 || MundoPollo.caminoDe(x, z) > 0;
      const mete = (k, x, z, e, c) => { this.quieto.push({ k, x, z, y: alturaDe(x, z) - .12, e, v: r() < .5 }); if (c) this.troncos.push({ x, z, r: c }); };
      for (let k = 0; k < 120; k++) { const a = k / 120 * 6.283 + r() * .05, d = RADIO + 3 + r() * 15; mete(r() < .8 ? 'a' + i : 'r' + i, Math.sin(a) * d, Math.cos(a) * d, 2.6 + r() * 2); }
      for (let k = 0; k < 34; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 52, x = Math.sin(a) * d, z = Math.cos(a) * d; if (cerca(x, z)) continue; const roca = r() < .4; mete((roca ? 'r' : 'a') + i, x, z, roca ? 1.1 + r() * .7 : 2.2 + r() * 1.3, roca ? 1.2 : .7); }
      for (let k = 0; k < 900; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 60, x = Math.sin(a) * d, z = Math.cos(a) * d; if (MundoPollo.caminoDe(x, z) > .2) continue; this.matas.push({ k: alAzar(t.matas), x, z, y: alturaDe(x, z) - .05, e: .5 + r() * .6, v: r() < .5, f: r() * 6 }); }
      if (this.m) this.m.poner(t);
    }
    get meta() { return Math.round(this.v.meta * this.tema.pide * (1 + this.vuelta)); }
    get lleva() { return this.canasta + this.guardados; }
    enCampo() { let n = 0; for (let i = 0; i < N; i++) if (this.E[i]) n += this.V[i]; for (const c of this.chorros) n += c.n - c.dado; for (const b of this.bichos) n += b.lleva || 0; return n; }
    /** El mundo se abre con huevos repartidos en montones, y alguno que engaña. */
    sembrar(n) {
      const piezas = Math.min(n, 1500); let dado = 0;
      for (let k = 0; k < piezas;) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 50, m = Math.min(piezas - k, 4 + Math.floor(Math.random() * 12)); for (let j = 0; j < m; j++, k++) { const v = Math.round((k + 1) * n / piezas) - dado; dado += v; this.huevo(Math.sin(a) * d + azar(-3.5, 3.5), azar(4, 12), Math.cos(a) * d + azar(-3.5, 3.5), 0, 0, 0, v); } }
      for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, d = azar(12, 48); this.huevo(Math.sin(a) * d, 6, Math.cos(a) * d, 0, 0, 0, 0, k % 2 ? 4 : 5); }
    }

    // ---------- Huevos ----------
    /** Pone un huevo en el aire. Si ya no caben más dibujos, su valor se suma a otro: la cuenta nunca se pierde. */
    huevo(x, y, z, vx, vy, vz, valor, tipo = -1) {
      const lleno = (this.s.nitidez || 2) < 1 ? 2400 : N; let i = -1; for (let k = 0; k < lleno; k++) { this.libre = ((this.libre || 0) + 1) % lleno; if (this.E[this.libre] === LIBRE) { i = this.libre; break; } }
      if (i < 0) { if (!valor) return; for (let k = 0; k < 400; k++) { const j = Math.floor(Math.random() * lleno); if (this.E[j] !== ENTRA && this.T[j] < 4) { this.V[j] += valor; return; } } this.canasta += valor; return; }
      if (tipo < 0) { const r = Math.random(); tipo = r < .0012 ? 3 : r < .005 ? 2 : r < .017 ? 1 : 0; }
      this.X[i] = x; this.Y[i] = y + (y < 20 ? 0 : 0); this.Z[i] = z; this.VX[i] = vx; this.VY[i] = vy; this.VZ[i] = vz; this.T[i] = tipo; this.V[i] = valor + EXTRA[tipo]; this.E[i] = VUELA; this.A[i] = 0;
    }
    /** Muchos huevos poco a poco. `de(k, total)` dice de dónde sale cada uno y con qué fuerza. */
    chorro(n, dura, de, piezas) { if (n < 1) return; n = Math.round(n); this.chorros.push({ n, dado: 0, piezas: Math.min(n, piezas || (n <= 800 ? n : 800 + Math.min(1000, (n - 800) / 7) | 0)), hechas: 0, v: 0, dura, de }); }
    /** Los riega alrededor de un punto, como cuando algo te golpea. */
    riega(x, z, n, fuerza = 7) { this.chorro(n, .12, () => { const a = Math.random() * 6.283, f = azar(.45, 1) * fuerza; return [x, alturaDe(x, z) + 1.4, z, Math.sin(a) * f, azar(5, 9), Math.cos(a) * f]; }, 160); }
    frente(d, lado = 0) { const x = this.p.x + Math.sin(this.yaw) * d + Math.cos(this.yaw) * lado, z = this.p.z - Math.cos(this.yaw) * d + Math.sin(this.yaw) * lado, r = Math.hypot(x, z), t = RADIO - 6; return r > t ? [x * t / r, z * t / r] : [x, z]; }

    // ---------- El chat ----------
    evento(e, q) {
      if (e.tipo === 'regalo') { const p = Juegos.premioDe('pollo', e.monedas); this.premio(p.k, Math.max(1, Math.round(p.da * e.monedas / p.monedas)), q.nombre); return; }
      if (e.tipo === 'comentario') {
        const t = llano(e.texto), b = /^(1|ayuda|ayudo)$/.test(t) ? 0 : /^(2|trampa|trampas)$/.test(t) ? 1 : -1; if (b < 0) return;
        q.bando = b; if (this.reloj < (q.descansa || 0) || this.reloj < (this.descansan || 0)) return; q.descansa = this.reloj + 45; this.descansan = this.reloj + 1.5;
        if (b === 0) { this.premio('cuerpo', 1, q.nombre, true); this.pie.textContent = `${q.nombre} ayuda al pollo`; } else { const [x, z] = this.frente(azar(8, 16), azar(-6, 6)); this.bichos.push({ k: 'trampa', x, z, t: 0, dura: 35, de: q.nombre, d: 'lazo' }); this.pie.textContent = `${q.nombre} puso una trampa`; }
      } else if (e.tipo === 'likes') { q.toques = (q.toques || 0) + e.cantidad; q.sueltos = (q.sueltos || 0) + e.cantidad; const n = Math.floor(q.sueltos / 50); q.sueltos %= 50; if (n) this.premio('cuerpo', Math.min(300, n * 3), q.nombre, true); }
      else if (e.tipo === 'seguidor' || e.tipo === 'compartido' && !this.siguio.has(q.id)) { if (e.tipo === 'compartido') this.siguio.add(q.id); this.premio('cuerpo', 3, q.nombre, true); }
    }
    sirve(x, q) { return q.bando == null || (q.bando === 0) === !!x.ayuda; }
    get tituloMio() { return 'Echarme huevos'; }
    premioMio(p) { this.premio(p.k, p.da, ''); }
    /** Cómo llegan los huevos: del cuerpo, en fuente, en avión o por un portal. */
    premio(k, n, quien, callado) {
      const p = this.p, S = this.s.sonido; this.regalado = this.reloj; if (!callado) this.cartel(quien ? recorta(quien, 16) : '', `${miles(n)} ${n === 1 ? 'huevo' : 'huevos'}`, '#ffc53d');
      if (k === 'cuerpo') { this.hasta.pone = this.reloj + .7; S.suena('p-cacareo', .8, azar(.95, 1.15), 120); this.chorro(n, Math.min(2.5, .15 + n * .05), () => { const a = Math.random() * 6.283, f = azar(3, 6.5); return [p.x, p.y + 1.1, p.z, Math.sin(a) * f, azar(6, 9), Math.cos(a) * f]; }); }
      else if (k === 'fuente') { const [x, z] = this.frente(8, azar(-3, 3)); this.bichos.push({ k: 'nido', x, z, t: 0, dura: 3.4, de: quien }); S.suena('p-cacareo', .9, .85); this.chorro(n, 2.6, () => { const a = Math.random() * 6.283, f = azar(1.5, 6); return [x, alturaDe(x, z) + 1.4, z, Math.sin(a) * f, azar(9, 14), Math.cos(a) * f]; }); }
      else if (k === 'avion') {
        const [x, z] = this.frente(13), d = Math.random() < .5 ? 1 : -1, a = { k: 'avion', x, z, cx: x, cz: z, dx: Math.cos(this.yaw) * d, dz: Math.sin(this.yaw) * d, t: 0, dura: 6, de: quien, y: 0 }; this.bichos.push(a); S.suena('p-avion', 1); const cajas = n >= 40 ? Math.floor(n * .1) : 0;
        this.chorro(n - cajas * 4, 3.6, () => [a.x + azar(-1, 1), a.y - .6, a.z + azar(-1, 1), a.dx * 5 + azar(-3.5, 3.5), azar(-2, 2), a.dz * 5 + azar(-3.5, 3.5)]); this.chorros[this.chorros.length - 1].v = -1; a.cajas = cajas;
      } else {
        const ya = this.bichos.find(b => b.k === 'portal' && b.dura - b.t > 2); let a = ya;
        if (!a) { const [x, z] = this.frente(19); a = { k: 'portal', x, z, t: 0, dura: 0, de: quien, y: alturaDe(x, z) + 7 }; this.bichos.push(a); S.suena('p-portal', 1); this.s.fx.golpe(18); }
        const dura = tope(n / 900, 3, 9); a.de = quien; a.dura = Math.max(a.dura, a.t + dura + 1.6);
        this.chorro(n, dura, () => { const dx = p.x - a.x, dz = p.z - a.z, l = Math.hypot(dx, dz) || 1, f = azar(2, 13), w = azar(-8, 8); return [a.x + azar(-2.5, 2.5), a.y + azar(-2.5, 2.5), a.z, dx / l * f - dz / l * w, azar(-1, 6), dz / l * f + dx / l * w]; }); this.chorros[this.chorros.length - 1].v = -.8;
      }
    }
    lanzar(k, q) {
      const de = q ? q.nombre : '', p = this.p, S = this.s.sonido, B = this.bichos, dice = (t, c = '#ff8a6a') => this.cartel(de ? recorta(de, 16) : '', t, c);
      if (k === 'perros') { dice('¡Suelta los perros!'); S.suena('p-perro', 1); for (let i = 0; i < 3; i++) { const [x, z] = this.frente([9, -14, 12][i], [-15, 0, 15][i]); B.push({ k: 'perro', x, z, t: 0, dura: 14, de: i === 1 ? de : '', f: i * .4, r: 0 }); } }
      else if (k === 'zorro') { dice('¡Viene el zorro ladrón!'); const [x, z] = this.frente(-20, azar(-8, 8)); B.push({ k: 'zorro', x, z, t: 0, dura: 24, de, lleva: 0, f: 0, r: 0 }); }
      else if (k === 'halcon') { dice('¡Cuidado con la sombra!'); S.suena('p-halcon', .9); B.push({ k: 'halcon', x: p.x, z: p.z, t: 0, dura: 4.4, de }); }
      else if (k === 'topo') { dice('Los topos cambian los huevos de sitio'); for (let i = 0; i < 3; i++) { const [x, z] = this.frente(azar(5, 17), (i - 1) * 9 + azar(-2, 2)); B.push({ k: 'topo', x, z, t: -i * .4, dura: 8, de: i === 1 ? de : '', saca: 1.4 }); } }
      else if (k === 'lodo') { dice('¡Lodo! El pollo va lento'); S.suena('p-trampa', .8, .8); for (let i = 0; i < 6; i++) { const [x, z] = this.frente(4 + i * 4, azar(-7, 7)); B.push({ k: 'lodo', x, z, t: -i * .1, dura: 28, de: i === 1 ? de : '' }); } }
      else if (k === 'trampas') { dice('Campo con trampas'); S.suena('p-trampa', .9); for (let i = 0; i < 6; i++) { const [x, z] = this.frente(6 + i * 3.5, azar(-9, 9)); B.push({ k: 'trampa', x, z, t: 0, dura: 40, de, d: i % 2 ? 'trampa' : 'lazo' }); } }
      else if (k === 'explosion') { dice('¡Explosión de huevos!'); const [x, z] = this.frente(7); B.push({ k: 'bomba', x, z, t: 0, dura: 1.3, de }); }
      else if (k === 'iman') { dice('Radar e imán: todo viene al pollo', '#7dff8a'); this.hasta.iman = Math.max(this.hasta.iman || 0, this.reloj) + 12; S.suena('p-guarda', .8, 1.2); }
      else if (k === 'avestruz') { dice('¡A correr en avestruz!', '#7dff8a'); this.hasta.avestruz = Math.max(this.hasta.avestruz || 0, this.reloj) + 12; S.suena('p-cacareo', 1, .6); }
      else if (k === 'jefe') { const ya = B.find(b => b.k === 'jefe'); S.suena('p-gallo', 1); this.s.fx.golpe(14); if (ya) { ya.dura += 10; ya.premio += 300; dice('El gallo jefe se enfurece'); return; } dice('¡El gallo jefe! Esquívalo'); const [x, z] = this.frente(24); B.push({ k: 'jefe', x, z, t: 0, dura: 22, de, f: 0, r: 0, fase: 'camina', ft: 2.4, premio: 400 }); }
    }
    cartel(quien, t, c) { const u = this.carteles[this.carteles.length - 1]; if (u && u.quien === quien && u.t === t && u.v < 1) return; this.carteles.push({ quien, t, c, v: 0 }); if (this.carteles.length > 4) this.carteles.splice(1, 1); }

    // ---------- Lo que pasa ----------
    paso(dt) {
      this.reloj += dt; const R = this.reloj, p = this.p, S = this.s.sonido, si = k => R < (this.hasta[k] || 0);
      if (this.m && !this.m.listo && !this.s.quieto) { this.velo = 1; if (R > 12) this.sinArte = true; if (!this.sinArte) return; }
      this.velo = Math.max(0, this.velo - dt * 1.2);
      if (this.carteles[0] && (this.carteles[0].v += dt) > (this.carteles.length > 1 ? 1.4 : 2.8)) this.carteles.shift();
      this.mover(dt, si); this.volar(dt, si); this.vivir(dt, si);
      for (const c of this.chorros) { c.v += dt; if (c.v < 0) continue; const hasta = Math.min(c.piezas, Math.ceil(c.piezas * c.v / c.dura)); for (; c.hechas < hasta; c.hechas++) { const v = Math.round((c.hechas + 1) * c.n / c.piezas) - c.dado; c.dado += v; this.huevo(...c.de(), v); } }
      this.chorros = this.chorros.filter(c => c.hechas < c.piezas);
      if (this.v.solas && !this.gana && (this.sorpresa -= dt) <= 0) { this.sorpresa = this.v.solas; const l = Juegos.edicion('pollo').eventos.filter(e => e.si); if (l.length && !this.bichos.some(b => b.k === 'jefe')) this.lanzar(alAzar(l).k, null); }
      // Si nadie dona y el campo se vacía, la gallina deja unos cuantos.
      if ((this.mira = (this.mira || 0) - dt) <= 0) { this.mira = 4; this.guardar(); if (!this.gana && this.enCampo() < 25 && R - (this.regalado || 0) > 5) { const [x, z] = this.frente(11, azar(-6, 6)); this.bichos.push({ k: 'gallina', x, z, t: 0, dura: 5, de: '' }); S.suena('p-cacareo', .8, 1.2); this.chorro(40, 3, () => { const a = Math.random() * 6.283, f = azar(1, 5); return [x, alturaDe(x, z) + 1, z, Math.sin(a) * f, azar(5, 9), Math.cos(a) * f]; }); } }
      // Meta del mundo.
      if (!this.gana && this.lleva >= this.meta) { this.gana = 7; this.guardados = this.lleva; this.canasta = 0; this.bichos = this.bichos.filter(b => !['perro', 'zorro', 'jefe', 'halcon'].includes(b.k)); this.cartel('', `¡${this.tema.nombre} completado!`, '#ffc53d'); this.s.fx.confeti(this.s.vista, 140); S.suena('p-guarda', 1); S.suena('gong', .8); this.verHeroes(6); }
      if (this.gana > 0 && (this.gana -= dt) <= 0) { this.gana = 0; const campo = this.enCampo(); this.total += this.guardados; this.guardados = this.canasta = 0; if (this.mundo === MUNDOS.length - 1) this.vuelta++; this.viajar((this.mundo + 1) % MUNDOS.length, campo); }
      this.velo = Math.max(this.velo, tope(1 - this.gana * 1.6, 0, 1) * (this.gana > 0 ? 1 : 0)); this.pintarBarra();
    }
    viajar(i, campo) { this.E.fill(LIBRE); this.chorros = []; this.bichos = []; this.ponerMundo(i); this.p.x = 0; this.p.z = 14; this.yaw = this.p.r = 0; this.plumas = 100; this.velo = 1; this.sembrar(campo + this.v.inicio); this.cartel('', `Se abrió: ${this.tema.nombre}`, '#ffc53d'); }
    mover(dt, si) {
      const p = this.p, k = this.teclas; let x = this.palanca.x + (k.x1 ? 1 : 0) - (k.x0 ? 1 : 0), y = this.palanca.y + (k.y1 ? 1 : 0) - (k.y0 ? 1 : 0), rumbo = null; const m = Math.min(1, Math.hypot(x, y));
      if (m > .1) { rumbo = this.yaw + Math.atan2(x, y); this.yaw += (y < -.35 ? Math.sign(x || 1) * 2.4 : x * 1.55) * dt * m; }
      else if (opcion('pollo-solo', false) && !this.gana) { rumbo = this.solo(dt); if (rumbo != null) this.yaw += tope(giroA(this.yaw, rumbo), -1, 1) * 1.9 * dt; }
      const caido = si('caido'), preso = si('preso'), lodo = this.bichos.some(b => b.k === 'lodo' && b.t > 0 && Math.hypot(b.x - p.x, b.z - p.z) < 2.7) && !si('avestruz'); this.lento = lodo;
      const tope_ = rumbo == null || caido || preso || this.gana ? 0 : this.v.velocidad * (m > .1 ? .35 + m * .65 : .9) * (si('avestruz') ? 1.75 : 1) * (lodo ? .42 : 1); p.v += (tope_ - p.v) * Math.min(1, dt * 9);
      if (rumbo != null && !caido) p.r += giroA(p.r, rumbo) * Math.min(1, dt * 11);
      p.x += Math.sin(p.r) * p.v * dt; p.z -= Math.cos(p.r) * p.v * dt; p.paso += p.v * dt * 1.15;
      for (const t of this.troncos) { const a = p.x - t.x, b = p.z - t.z, d = Math.hypot(a, b), r = t.r + .5; if (d < r && d > .01) { p.x = t.x + a / d * r; p.z = t.z + b / d * r; } }
      const d = Math.hypot(p.x, p.z); if (d > RADIO - 2) { p.x *= (RADIO - 2) / d; p.z *= (RADIO - 2) / d; }
      if (si('salta')) this.salto = Math.sin((this.hasta.salta - this.reloj) / .5 * 3.1416) * 1.4; else this.salto = 0;
      p.y = alturaDe(p.x, p.z);
      if (caido && this.hasta.caido - this.reloj < .1) { this.hasta.caido = 0; p.x = 0; p.z = CASA.z + 11; p.r = this.yaw = 3.1416; this.plumas = 60; this.hasta.libre = this.reloj + 4; this.velo = 1; }
      // En casa lo que llevas queda a salvo.
      if (!caido && this.canasta && !this.gana && Math.hypot(p.x - CASA.x, p.z - CASA.z) < 8) { const n = this.canasta; this.guardados += n; this.canasta = 0; this.s.sonido.suena('p-guarda', 1, 1, 900); if (n >= 10) this.cartel('', `${miles(n)} a salvo en casa`, '#7dff8a'); this.plumas = Math.min(100, this.plumas + 25); if (n >= 10) this.brinca(); }
    }
    brinca() { this.hasta.salta = this.reloj + .5; }
    /** Sin nadie al mando va a donde hay más huevos, y a casa cuando lleva muchos. */
    solo(dt) {
      const p = this.p; if (this.canasta > Math.max(80, this.meta * .3)) return Math.atan2(CASA.x - p.x, p.z - CASA.z - 5);
      if (!(this.busca > 0) || !this.ira) { this.busca = .5; let mejor = 0; this.ira = null; for (let k = 0; k < 260; k++) { const i = Math.floor(Math.random() * N); if (this.E[i] !== SUELO || this.T[i] > 3) continue; const d = Math.hypot(this.X[i] - p.x, this.Z[i] - p.z), v = Math.min(12, this.V[i]) / (4 + d) * (Math.abs(giroA(p.r, Math.atan2(this.X[i] - p.x, p.z - this.Z[i]))) < 1.2 ? 1.6 : 1); if (v > mejor) { mejor = v; this.ira = [this.X[i], this.Z[i]]; } } }
      this.busca -= dt; return this.ira ? Math.atan2(this.ira[0] - p.x, p.z - this.ira[1]) : null;
    }
    volar(dt, si) {
      const { X, Y, Z, VX, VY, VZ, E, T, V, A, p } = this, caido = si('caido'), iman = si('iman'), alcance = iman ? 11 : si('avestruz') ? 2.6 : 1.75; let cogio = 0, oro = 0;
      for (let i = 0; i < N; i++) {
        const e = E[i]; if (!e) continue; A[i] += dt;
        if (e === VUELA) {
          VY[i] -= G * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt; const r = Math.hypot(X[i], Z[i]); if (r > RADIO - 3) { const f = (RADIO - 3) / r; X[i] *= f; Z[i] *= f; }
          const h = alturaDe(X[i], Z[i]); if (Y[i] <= h && VY[i] < 0) { Y[i] = h; if (VY[i] < -5) { VY[i] *= -.32; VX[i] *= .5; VZ[i] *= .5; } else { E[i] = SUELO; if (T[i] === 5) A[i] = 0; } }
        } else if (e === SUELO) {
          if (caido || this.gana) continue; const a = p.x - X[i], b = p.z - Z[i], d = a * a + b * b; if (d > alcance * alcance || T[i] > 3 && d > 1.7 || A[i] < .5) continue;
          if (iman && d > 6) { const l = Math.sqrt(d), f = Math.min(l, 22 * dt); X[i] += a / l * f; Z[i] += b / l * f; Y[i] = alturaDe(X[i], Z[i]) + .4; continue; }
          E[i] = ENTRA; A[i] = 0;
        } else {
          const k = Math.min(1, A[i] / .16); X[i] += (p.x - X[i]) * k * .6; Z[i] += (p.z - Z[i]) * k * .6; Y[i] += (p.y + 1.2 - Y[i]) * k * .7; if (k < 1) continue; E[i] = LIBRE;
          if (T[i] === 4) { const n = Math.min(this.canasta, 10); this.canasta -= n; this.dice(`-${n || 10}`, COLOR[4]); this.s.sonido.suena('p-trampa', .6, 1.3); continue; }
          if (T[i] === 5) { this.explota(p.x, p.z, 7); this.golpea(.2, 10, 15, '', '¡Era una bomba!'); continue; }
          this.canasta += V[i]; cogio += V[i]; if (T[i] > oro) oro = T[i];
        }
      }
      if (cogio) { this.plumas = Math.min(100, this.plumas + cogio * .4); this.racha = this.reloj - (this.cogia || -9) < .8 ? Math.min(14, (this.racha || 0) + 1) : 0; this.cogia = this.reloj; this.s.sonido.suena('p-huevo', .5, .9 + this.racha * .05, 50); this.junta = (this.junta || 0) + cogio; if (oro) { this.dice(`+${EXTRA[oro] + 1}`, COLOR[oro], 34); this.s.sonido.suena('p-guarda', .7, 1.4); const v = this.en(p.x, p.y + 1.4, p.z); if (v) this.s.fx.chispas(v[0], v[1], 26, [COLOR[oro], '#fff'], 420, 7); } }
      if (this.junta && (this.reloj - (this.dicho || 0) > .45)) { this.dicho = this.reloj; this.dice(`+${corta(this.junta)}`, '#fff', 22); this.junta = 0; }
    }
    dice(t, c, tam = 28) { const v = this.en(this.p.x, this.p.y + 2.6, this.p.z); if (v) this.s.fx.texto(v[0] + azar(-30, 30) * this.px, v[1], t, c, tam * this.px, .9); }
    /** Todos los huevos cercanos salen volando a otra parte. */
    explota(x, z, r) { const S = this.s; S.sonido.suena('p-revienta', 1); S.fx.golpe(16); const v = this.en(x, alturaDe(x, z) + 1, z); if (v) { S.fx.chispas(v[0], v[1], 60, ['#fff7ea', '#ffc53d', '#ff7a2a'], 700, 9); S.fx.polvo(v[0], v[1], 14); S.fx.onda(v[0], v[1], 300 * this.px, '#ffe9b8'); } for (let i = 0; i < N; i++) if (this.E[i] === SUELO) { const a = this.X[i] - x, b = this.Z[i] - z, d = Math.hypot(a, b); if (d > r) continue; const f = azar(8, 19) / (d || 1); this.VX[i] = a * f + azar(-3, 3); this.VZ[i] = b * f + azar(-3, 3); this.VY[i] = azar(8, 14); this.E[i] = VUELA; } }
    /** Algo le dio al pollo: suelta parte de la canasta y pierde plumas. */
    golpea(parte, minimo, plumas, de, t) {
      const R = this.reloj, p = this.p; if (R < (this.hasta.libre || 0) || this.gana) return false; const n = Math.min(this.canasta, Math.max(minimo, Math.round(this.canasta * parte))); this.canasta -= n; this.riega(p.x, p.z, n); this.plumas -= plumas; this.hasta.libre = R + 1.3; this.hasta.golpe = R + .6; this.brinca(); this.s.sonido.suena('p-cacareo', 1, 1.35); this.s.fx.golpe(10);
      const v = this.en(p.x, p.y + 1.3, p.z); if (v) this.s.fx.chispas(v[0], v[1], 24, ['#ffd23d', '#ff5a3d', '#fff7ea'], 460, 9); if (n) this.dice(`-${corta(n)}`, '#ff5a4d', 32); if (t) this.cartel(de ? recorta(de, 16) : '', t, '#ff8a6a');
      if (this.plumas <= 0) this.elimina(de); return true;
    }
    elimina(de) { const p = this.p; if (this.gana) return; this.golpes++; this.riega(p.x, p.z, this.canasta, 11); this.canasta = 0; this.plumas = 5; this.hasta.caido = this.reloj + 3; this.hasta.libre = this.reloj + 7; this.s.sonido.suena('ko', .7); this.s.fx.golpe(22); this.cartel(de ? recorta(de, 16) : '', de ? 'eliminó al pollo' : '¡Eliminaron al pollo!', '#ff5a4d'); }
    vivir(dt, si) {
      const p = this.p, R = this.reloj, vel = this.v.velocidad, S = this.s.sonido, caido = si('caido');
      const va = (b, x, z, v) => { const a = x - b.x, c = z - b.z, d = Math.hypot(a, c) || 1; b.vx = a / d; b.vz = c / d; b.x += b.vx * v * dt; b.z += b.vz * v * dt; b.f += v * dt; return d; }, lejos = b => Math.hypot(b.x - p.x, b.z - p.z);
      for (const b of this.bichos) {
        b.t += dt; if (b.t < 0) continue;
        if (b.k === 'perro') {
          if (b.come > 0) { b.come -= dt; if (b.come <= 0) b.t = b.dura; continue; } if (caido) { b.sienta = true; continue; } b.sienta = false;
          const d = va(b, p.x, p.z, vel * (.86 + .06 * Math.sin(b.f * .3 + b.x))); for (const o of this.bichos) if (o !== b && o.k === 'perro' && !o.come) { const x = b.x - o.x, z = b.z - o.z, l = Math.hypot(x, z); if (l < 1.9 && l > .01) { b.x += x / l * dt * 5; b.z += z / l * dt * 5; } }
          if (d < 1.5 && this.golpea(.15, 5, 24, b.de)) { b.come = 2.4; S.suena('p-perro', .9, 1.1, 300); }
        } else if (b.k === 'zorro') {
          if (!b.huye) { if (va(b, p.x, p.z, vel * 1.12) < 1.6 && !caido) { const n = Math.min(this.canasta, Math.max(12, Math.round(this.canasta * .2))); this.canasta -= n; b.lleva = n; b.huye = true; b.dura = b.t + 11; S.suena('p-cacareo', 1, 1.3); this.cartel(recorta(b.de, 16), n ? `El zorro robó ${miles(n)}: ¡alcánzalo!` : 'El zorro no halló nada', '#ff8a6a'); } }
          else { const a = Math.atan2(b.x - p.x, b.z - p.z) + Math.sin(R * 1.3) * .7, x = b.x + Math.sin(a) * 9, z = b.z + Math.cos(a) * 9, r = Math.hypot(x, z), l = RADIO - 5; va(b, r > l ? x * l / r - z * .4 : x, r > l ? z * l / r + x * .4 : z, vel * .84); if (b.t > b.dura - 10 && lejos(b) < 2 && !caido) { const n = b.lleva + 10; b.lleva = 0; this.canasta += n; b.t = b.dura; this.cartel('', `¡Atrapaste al zorro! +${miles(n)}`, '#7dff8a'); S.suena('p-guarda', 1); } }
          if (b.t >= b.dura && b.lleva) { this.riega(b.x, b.z, b.lleva, 9); b.lleva = 0; }
        } else if (b.k === 'halcon') { if (b.t < 2.6) { b.x += (p.x - b.x) * Math.min(1, dt * 2.6); b.z += (p.z - b.z) * Math.min(1, dt * 2.6); } else if (b.t > 3.1 && !b.dio) { b.dio = true; S.suena('p-halcon', 1, 1.1); if (lejos(b) < 2.3) this.golpea(.18, 8, 20, b.de, '¡Te cayó el halcón!'); } }
        else if (b.k === 'topo') {
          if (lejos(b) < 1.8 && b.t > .4 && b.t < b.dura - .5) { b.t = b.dura - .4; this.riega(b.x, b.z, 15, 5); this.dice('+15', '#7dff8a'); }
          if (b.t > b.saca && b.t < b.dura - 1) { b.saca += 1.6; let n = 0; for (let i = 0; i < N && n < 45; i++) if (this.E[i] === SUELO && Math.hypot(this.X[i] - b.x, this.Z[i] - b.z) < 8) { const a = Math.random() * 6.283, d = azar(14, 48); this.VX[i] = (Math.sin(a) * d - this.X[i]) / 1.5; this.VZ[i] = (Math.cos(a) * d - this.Z[i]) / 1.5; this.VY[i] = 12; this.E[i] = VUELA; n++; } if (n) S.suena('p-huevo', .7, .6); }
        } else if (b.k === 'trampa') { if (b.t > .6 && lejos(b) < 1.4 && !si('avestruz') && this.golpea(.1, 4, 8, b.de, b.de ? 'te atrapó' : 'Caíste en una trampa')) { this.hasta.preso = R + 1.7; S.suena('p-trampa', 1); b.t = b.dura; } }
        else if (b.k === 'bomba') { if (b.t >= b.dura && !b.dio) { b.dio = true; this.explota(b.x, b.z, 24); if (lejos(b) < 9) this.golpea(.15, 5, 10, b.de); } }
        else if (b.k === 'avion') { const k = b.t / b.dura; b.x = b.cx + b.dx * (k - .5) * 54; b.z = b.cz + b.dz * (k - .5) * 54; b.y = alturaDe(p.x, p.z) + 9.5 + Math.sin(b.t * 2) * .3; b.sueltas = b.sueltas || 0; if (b.cajas && b.sueltas < 4 && k > .3 + b.sueltas * .12) { b.sueltas++; this.bichos.push({ k: 'caja', x: b.x, z: b.z, y: b.y - 1.5, t: 0, dura: 20, lleva: b.cajas, de: '' }); } }
        else if (b.k === 'caja') { b.y -= dt * 3.4; b.x += Math.sin(b.t * 2 + b.z) * dt; if (b.y < alturaDe(b.x, b.z) + .2) { this.riega(b.x, b.z, b.lleva, 6); b.lleva = 0; b.t = b.dura; S.suena('p-revienta', .5, 1.3); } }
        else if (b.k === 'jefe') {
          b.ft -= dt; if (b.fase === 'camina') { if (!caido) va(b, p.x, p.z, vel * .66); if (b.ft <= 0) { b.fase = 'avisa'; b.ft = .95; S.suena('p-gallo', .8, 1.15); } }
          else if (b.fase === 'avisa') { const a = p.x - b.x, c = p.z - b.z, d = Math.hypot(a, c) || 1; if (b.ft > .35) { b.dx = a / d; b.dz = c / d; b.vx = b.dx; b.vz = b.dz; } if (b.ft <= 0) { b.fase = 'carga'; b.ft = 1.15; } }
          else { b.x += b.dx * vel * 2 * dt; b.z += b.dz * vel * 2 * dt; b.f += vel * 3 * dt; if (b.ft <= 0) { b.fase = 'camina'; b.ft = azar(1.8, 3); } }
          const r = Math.hypot(b.x, b.z), l = RADIO - 3; if (r > l) { b.x *= l / r; b.z *= l / r; }
          if (lejos(b) < 2.3 && !caido && R > (this.hasta.libre || 0)) { if (b.fase === 'carga') this.elimina(b.de); else this.golpea(.2, 15, 34, b.de, '¡Picotazo del jefe!'); }
          if (b.t >= b.dura && !b.dio) { b.dio = true; this.cartel('', `¡Esquivaste al jefe! +${miles(b.premio)} huevos`, '#7dff8a'); this.riega(b.x, b.z, b.premio, 10); S.suena('derrumbe', .7); this.s.fx.golpe(16); }
        }
      }
      this.bichos = this.bichos.filter(b => b.t < b.dura);
    }

    // ---------- Dibujo ----------
    /** De un punto del campo a las medidas de la pantalla. */
    en(x, y, z) { if (!this.m || !this.m.cam.F) return null; const r = this.m.ver(x, y, z), v = this.s.vista; return r && [v.x + r[0] * v.ancho, v.y + r[1] * v.alto, r[2]]; }
    camaraYa() {
      const p = this.p, v = this.s.vista, si = k => this.reloj < (this.hasta[k] || 0), lejos = (v.vertical ? 8.6 : 7.4) + (si('avestruz') ? 2 : 0), alto = (v.vertical ? 5.2 : 3.9) + (si('avestruz') ? .8 : 0), t = this.s.fx.sacudida * .012, calma = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : t;
      this.cy = mezcla(this.cy == null ? p.y : this.cy, p.y, .12); const x = p.x - Math.sin(this.yaw) * lejos, z = p.z + Math.cos(this.yaw) * lejos, y = Math.max(this.cy + alto, alturaDe(x, z) + 1.6);
      this.m.mirar([x + azar(-calma, calma), y + azar(-calma, calma), z], this.yaw, v.vertical ? .30 : .26, v.vertical ? 1.24 : .92);
    }
    /** Hacia dónde mira un bicho visto desde la cámara: de espalda, de frente o de lado. */
    cara(b) { const F = this.m.cam.F, R = this.m.cam.R, f = b.vx * F[0] + b.vz * F[2], r = b.vx * R[0] + b.vz * R[2]; return { lado: Math.abs(r) > .5, v: r < 0, espalda: f > 0 }; }
    pintarMundo() {
      const m = this.m, p = this.p, R = this.reloj, si = k => R < (this.hasta[k] || 0), y = alturaDe, som = (x, z, w, a = .36, h) => m.plano(null, x, z, w, w * .7, 0, 0, 0, a, h); this.camaraYa();
      const cx = m.cam.ojo[0], cz = m.cam.ojo[2], bx = m.cam.F[0], bz = m.cam.F[2];
      for (const q of this.quieto) { const d = (q.x - cx) * bx + (q.z - cz) * bz; m.pon('m', q.k, q.x, q.y, q.z, q.e, q.v, 0, tope((d - 2.5) / 6, .12, 1)); if (Math.abs(q.x - cx) + Math.abs(q.z - cz) < 60) som(q.x, q.z, q.e * 1.6, .3); }
      for (const q of this.matas) { const a = q.x - cx, b = q.z - cz, d = a * a + b * b; if (d > 1500 || d < 9 || a * bx + b * bz < 0) continue; m.pon('m', q.k, q.x, q.y, q.z, q.e, q.v, Math.sin(R * 1.7 + q.f) * .07, Math.min(1, (1500 - d) / 500)); }
      m.pon('m', 'casa' + this.mundo, CASA.x, y(CASA.x, CASA.z) - .3, CASA.z, 5.2); som(CASA.x, CASA.z, 12, .4);
      m.plano(null, CASA.x, CASA.z, 17, 17, 1, .78, .24, .16 + .06 * Math.sin(R * 3));
      // Huevos.
      const { X, Y, Z, E, T, V, A } = this;
      for (let i = 0; i < N; i++) { const e = E[i]; if (!e) continue; const a = X[i] - cx, b = Z[i] - cz, d = a * bx + b * bz; if (d < 0 || d > 82) continue; const t = T[i], s = (t ? .62 : .5) * (V[i] > EXTRA[t] + 1 && t < 4 ? 1.22 : 1); if (d < 34) som(X[i], Z[i], s * 1.25, e === SUELO ? .4 : .2); m.pon('p', 'h' + t, X[i], Y[i] + (t && t < 4 && e === SUELO ? .12 + Math.sin(R * 3 + i) * .1 : e === VUELA ? s * .95 : -.05), Z[i], s, false, e === VUELA ? A[i] * 6 + i : 0, 1, 1, 1, 1, 1, e === VUELA); }
      for (const b of this.bichos) this.pintarBicho(b, m, som, R);
      // El pollo.
      const caido = si('caido'), rel = giroA(this.yaw, p.r), lado = Math.abs(rel) > .62 && p.v > .5, monta = si('avestruz') && !caido, et = this.plumas > 62 ? '' : this.plumas > 30 ? 'm' : 'p', anda = p.v > .8, l = PATAS[et + (lado || monta ? 'l' : 'e')];
      let k = anda ? l[Math.floor(p.paso) % l.length] : l[1], v = (lado || monta) && rel < 0, giro = 0, est = anda ? 1 + Math.sin(p.paso * 3.14) * .035 : 1 + Math.sin(R * 3) * .02, h = this.salto + (anda ? Math.abs(Math.sin(p.paso * 1.57)) * .14 : 0);
      if (this.gana || si('salta') && !et) { k = 'gana'; if (this.gana) h = Math.abs(Math.sin(R * 6)) * .8; } if (si('golpe') && !et) k = 'golpe'; else if (si('pone') && !anda && !et) k = 'pone';
      if (caido) { giro = Math.min(1.45, (this.hasta.caido - 3 + 3 - R > 0 ? (3 - (this.hasta.caido - R)) * 6 : 0)); if (!et) k = 'golpe'; } else if (!lado && !monta) giro = tope(-rel, -.5, .5) * .25;
      if (monta) { const f = lado ? rel < 0 : Math.sin(R) < -2; m.pon('p', 'avestruz', p.x, p.y + Math.abs(Math.sin(p.paso * 1.2)) * .25, p.z, 1.45, f, Math.sin(p.paso * 1.2) * .05); m.pon('p', k, p.x - m.cam.F[0] * .05, p.y + 1.45 + Math.abs(Math.sin(p.paso * 1.2)) * .3, p.z - m.cam.F[2] * .05, .8, f); som(p.x, p.z, 3, .4); }
      else { const libre = R < (this.hasta.libre || 0) && !caido && Math.sin(R * 26) > 0; m.pon('p', k, p.x, p.y + h - (this.lento ? .25 : .03), p.z, 1.02, v, giro, libre ? .55 : 1, est); som(p.x, p.z, 1.9 - h * .5, .42); }
      if (si('iman')) m.plano(null, p.x, p.z, 22, 22, .35, 1, .55, .1 + .06 * Math.sin(R * 8));
      m.dibujar();
    }
    pintarBicho(b, m, som, R) {
      if (b.t < 0) return; const y = alturaDe(b.x, b.z), nace = Math.min(1, b.t * 3), va = Math.min(1, (b.dura - b.t) * 2.5), al = Math.min(nace, va);
      if (b.k === 'perro') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }), n = Math.floor(b.f * .9), k = b.come > 0 ? 'dplumas' : b.sienta ? 'dduerme' : c.lado ? ['d1', 'd2', 'd3'][n % 3] : c.espalda ? ['de1', 'de2'][n % 2] : ['df1', 'df2', 'df3'][n % 3]; m.pon('p', k, b.x, y + (b.come > 0 || b.sienta ? 0 : Math.abs(Math.sin(b.f * 1.4)) * .3), b.z, .95, c.lado && c.v, 0, al); som(b.x, b.z, 1.9); }
      else if (b.k === 'zorro') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }); m.pon('p', 'zorro', b.x, y + Math.abs(Math.sin(b.f * .8)) * .35, b.z, 1.1, c.v, Math.sin(b.f * .8) * .07, al); som(b.x, b.z, 2); }
      else if (b.k === 'halcon') { const cae = tope((b.t - 2.6) / .5, 0, 1), sube = Math.max(0, b.t - 3.1), h = cae < 1 ? mezcla(12 + Math.sin(R * 3), .6, cae * cae) : .6 + sube * 12; som(b.x, b.z, 2.2 + cae * 2.2, .62); m.plano(null, b.x, b.z, 4.6, 4.6, .8, .1, .1, .16 + .12 * Math.sin(R * 14)); m.pon('p', 'halcon', b.x + (cae < 1 ? Math.cos(R * 2.6) * 2.5 * (1 - cae) : sube * 6), y + h, b.z, 1.5, false, cae > 0 && cae < 1 ? -.5 : Math.sin(R * 5) * .12, nace); }
      else if (b.k === 'topo') { const s = Math.min(1, b.t * 3, (b.dura - b.t) * 3); m.pon('p', 'topo', b.x, y - .1, b.z, .95, false, Math.sin(R * 14) * .03, 1, Math.max(.05, s)); }
      else if (b.k === 'lodo') m.plano('lodo', b.x, b.z, 5.6 * Math.min(1, b.t * 2.5), 5.2 * Math.min(1, b.t * 2.5), 1, 1, 1, va);
      else if (b.k === 'trampa') { m.pon('p', b.d, b.x, y - .1, b.z, .85 * nace, false, 0, va); som(b.x, b.z, 1.8, .3); }
      else if (b.k === 'bomba') { const s = 1 + Math.sin(b.t * b.t * 26) * .13; m.pon('p', 'h5', b.x, y + Math.max(0, 1.2 - b.t * 2) * 8, b.z, 1.6 * s); som(b.x, b.z, 2.6, .5); m.plano(null, b.x, b.z, 18, 18, 1, .2, .1, .1 + .1 * Math.sin(R * 20)); }
      else if (b.k === 'nido') { m.pon('p', 'nido', b.x, y - .1, b.z, 1.3 * al, false, Math.sin(R * 22) * .03, 1, 1 + Math.sin(R * 18) * .05); som(b.x, b.z, 3); }
      else if (b.k === 'gallina') { m.pon('p', 'gallina', b.x, y + Math.abs(Math.sin(R * 7)) * .3, b.z, 1.05, Math.sin(R * 2) < 0, 0, al); som(b.x, b.z, 1.7); }
      else if (b.k === 'avion') { const v = b.dx * m.cam.R[0] + b.dz * m.cam.R[2] < 0; m.pon('p', 'avion', b.x, b.y, b.z, 3.4, v, Math.sin(R * 3) * .04 * (v ? -1 : 1)); som(b.x, b.z, 7, .2); }
      else if (b.k === 'caja') { m.pon('p', 'caja', b.x, b.y, b.z, 1.4, false, Math.sin(R * 2.4 + b.z) * .12); som(b.x, b.z, 1.8, .3); }
      else if (b.k === 'portal') { const s = Math.min(1, b.t * 1.4) * va; m.plano(null, b.x, b.z, 16 * s, 16 * s, 1, .35, .7, .3); m.pon('p', 'portal', b.x, b.y, b.z, 4.6 * s, false, R * .5, 1, 1, 1, 1, 1, true); }
      else if (b.k === 'jefe') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }), avisa = b.fase === 'avisa'; som(b.x, b.z, 4.2, .5); if (avisa) { for (let k = 1; k < 9; k++) m.plano(null, b.x + b.dx * k * 2.6, b.z + b.dz * k * 2.6, 3.2, 3.2, 1, .1, .05, .35 + .25 * Math.sin(R * 22)); } const r = avisa && Math.sin(R * 22) > 0 ? .55 : 1; m.pon('p', 'gallo', b.x, y + Math.abs(Math.sin(b.f * .5)) * .4, b.z, 2.3, c.v, avisa ? -.12 * (c.v ? -1 : 1) : Math.sin(b.f * .5) * .05, al, 1, 1, r, r); }
    }
    pinta(g) {
      const v = this.s.vista, u = this.px, R = this.reloj, t = this.tema;
      if (!this.m) { g.fillStyle = '#1c0f12'; g.fillRect(v.x, v.y, v.ancho, v.alto); rotulo(g, 'Este teléfono no puede mostrar el campo en 3D', v.x + v.ancho / 2, v.y + v.alto / 2, 17 * u); return; }
      if (!this.m.listo) { g.fillStyle = '#1c0f12'; g.fillRect(v.x, v.y, v.ancho, v.alto); rotulo(g, 'Preparando el campo…', v.x + v.ancho / 2, v.y + v.alto / 2, 24 * u, '#ffc53d'); return; }
      this.pintarMundo();
      // Polen, brasas, nieve o luciérnagas.
      const [c, n, sube] = t.chispa; g.fillStyle = c; for (let i = 0; i < n; i++) { const y = ((i * 173.3 - R * sube * (1 + i % 3 * .4)) % v.alto + v.alto) % v.alto, x = ((i * 251.7 + Math.sin(R * .8 + i) * 50 - this.yaw * 420) % v.ancho + v.ancho) % v.ancho; g.globalAlpha = .3 + .4 * Math.abs(Math.sin(R * 2 + i)); g.beginPath(); g.arc(v.x + x, v.y + y, (1 + i % 3 * .7) * u, 0, 7); g.fill(); } g.globalAlpha = 1;
      this.flecha(g, u); this.nombres(g, u);
    }
    /** Hacia dónde queda la casa cuando ya llevas huevos. */
    flecha(g, u) {
      const p = this.p, d = Math.hypot(CASA.x - p.x, CASA.z - p.z); if (this.canasta < 20 || d < 14 || this.gana) return; const a = (CASA.x - p.x) / d, b = (CASA.z - p.z) / d, q = this.en(p.x + a * 5, p.y + .3, p.z + b * 5), o = this.en(p.x + a * 4, p.y + .3, p.z + b * 4); if (!q || !o) return;
      const r = Math.atan2(q[1] - o[1], q[0] - o[0]), s = 11 * u; g.save(); g.translate(q[0], q[1]); g.rotate(r); g.beginPath(); g.moveTo(s * 1.5, 0); g.lineTo(-s, -s); g.lineTo(-s * .4, 0); g.lineTo(-s, s); g.closePath(); g.lineWidth = 4 * u; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,6,8,.85)'; g.stroke(); g.fillStyle = '#ffc53d'; g.fill(); g.restore();
    }
    nombres(g, u) {
      const L = new Letreros(), p = this.p, y = alturaDe, dice = (x, h, z, t, tam, c) => { const q = this.en(x, h, z); if (!q || q[2] > 48) return; const e = tope(16 / q[2], .55, 1.15) * tam * u; if (L.cabe(q[0], q[1], t.length * e * .56, e * 1.2)) rotulo(g, t, q[0], q[1], e, c); };
      const q = this.en(p.x, p.y + (this.reloj < (this.hasta.avestruz || 0) ? 4.6 : 2.55), p.z); if (q && this.canasta && !this.gana) { L.cabe(q[0], q[1], 120 * u, 30 * u); rotulo(g, corta(this.canasta), q[0], q[1], 24 * u, '#fff7ea'); }
      const ALTO = { perro: 2.2, zorro: 2.5, halcon: 3, topo: 2, lodo: .8, trampa: 1.7, bomba: 4, nido: 3, avion: 0, portal: 0, jefe: 5.4 };
      for (const b of this.bichos) { if (!b.de || b.t < 0) continue; const alto = b.k === 'avion' ? b.y + 4.4 : b.k === 'portal' ? b.y - 5.4 : y(b.x, b.z) + ALTO[b.k]; dice(b.x, alto, b.z, recorta(b.de, 14), b.k === 'portal' || b.k === 'avion' || b.k === 'jefe' ? 26 : 17, b.k === 'nido' || b.k === 'portal' || b.k === 'avion' ? '#ffc53d' : '#ff9d80'); }
      // Los héroes esperan fuera de su casa.
      if (Math.hypot(p.x - CASA.x, p.z - CASA.z) < 34) this.heroes().forEach((h, i) => { if (!h) return; const x = CASA.x + [-8.2, -11.4, -14.4, 8.2, 11.4][i], z = CASA.z + 3, c = this.en(x, y(x, z) + 2.4, z); if (c) this.retrato(g, h.q, c[0], c[1], tope(15 / c[2], .4, 1.4) * 24 * u, i < 3 ? '#ffc53d' : '#ff8ad0', h.t); });
    }
    retrato(g, q, x, y, r, c, t) {
      const f = q.foto && imagen(q.foto); g.beginPath(); g.arc(x, y, r * 1.14, 0, 7); g.fillStyle = c; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#2a1216'; g.fill();
      if (f && f.lista) { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(f, x - r, y - r, r * 2, r * 2); g.restore(); } else rotulo(g, [...q.nombre][0].toUpperCase(), x, y, r * 1.1, c);
      if (r > 11 * this.px) { rotulo(g, recorta(q.nombre, 10), x, y + r * 1.75, r * .62, '#fff7ea'); rotulo(g, t, x, y + r * 2.5, r * .5, c); }
    }
    encima(g) {
      const v = this.s.vista, u = this.px, k = this.carteles[0], R = this.reloj; if (!this.m || !this.m.listo) return;
      if (this.reloj < (this.hasta.preso || 0)) rotulo(g, '¡Atrapado!', v.x + v.ancho / 2, v.y + v.alto * .78, 26 * u, '#ff8a6a');
      if (k) { const y = v.y + v.alto * (v.vertical ? .27 : .34), e = Math.min(1, k.v * 6), s = (.6 + .4 * e) * u, cabe = (t, m) => Math.min(m, (v.ancho / u - 40) / (t.length * .52)); g.globalAlpha = Math.min(1, (2.8 - k.v) * 3, k.v * 8); if (k.quien) rotulo(g, k.quien, v.x + v.ancho / 2, y - 34 * u, cabe(k.quien, 34) * s, '#fff7ea'); rotulo(g, k.t, v.x + v.ancho / 2, y, cabe(k.t, 28) * s, k.c); g.globalAlpha = 1; }
      this.mapa(g, v, u, R);
      if (this.toque) { const w = this.s.lienzo.clientWidth, t = this.toque, X = a => v.x + a / w * v.ancho, Y = b => v.y + b / this.s.lienzo.clientHeight * v.alto; g.globalAlpha = .4; g.fillStyle = '#0e0709'; g.beginPath(); g.arc(X(t.x), Y(t.y), 58 * u, 0, 7); g.fill(); g.lineWidth = 3 * u; g.strokeStyle = '#ffc53d'; g.stroke(); g.globalAlpha = .85; g.fillStyle = '#ffc53d'; g.beginPath(); g.arc(X(t.x) + this.palanca.x * 58 * u, Y(t.y) - this.palanca.y * 58 * u, 22 * u, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (this.velo > .01) { g.globalAlpha = this.velo; g.fillStyle = '#0e0709'; g.fillRect(v.x - 9, v.y - 9, v.ancho + 18, v.alto + 18); g.globalAlpha = 1; }
    }
    /** El radar: el mapa del mundo, los huevos y quien te persigue. Con el evento del radar se ve grande. */
    mapa(g, v, u, R) {
      const gr = R < (this.hasta.iman || 0), r = (gr ? 62 : 40) * u, x = v.x + 14 * u + r, y = v.y + v.alto - (v.vertical ? 64 : 16) * u - r, i = imagen(`${this.s.ruta}arte/pollo-${this.tema.clave}.webp`), a = (X, Z) => [x + X / RADIO * r * .94, y + Z / RADIO * r * .94];
      if (!this.puntos || R - this.puntos.cuando > .35 || R < this.puntos.cuando) { const c = this.puntos || nodo('canvas'); c.width = c.height = 128; c.cuando = R; const q = c.getContext('2d'); for (let k = 0; k < N; k++) if (this.E[k] === SUELO && (this.T[k] < 4 || gr)) { q.fillStyle = COLOR[this.T[k]]; const s = this.T[k] ? 5 : 2.4; q.fillRect(64 + this.X[k] / RADIO * 60 - s / 2, 64 + this.Z[k] / RADIO * 60 - s / 2, s, s); } this.puntos = c; }
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#0e0709'; g.fill(); g.save(); g.clip(); if (i.lista) { g.globalAlpha = .8; g.drawImage(i, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; } g.drawImage(this.puntos, x - r, y - r, r * 2, r * 2); g.restore(); g.lineWidth = 3 * u; g.strokeStyle = gr ? '#7dff8a' : '#ffc53d'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
      for (const b of this.bichos) if (['perro', 'zorro', 'jefe'].includes(b.k)) { const [X, Y] = a(b.x, b.z); g.fillStyle = '#ff3d3d'; g.beginPath(); g.arc(X, Y, 3.4 * u, 0, 7); g.fill(); }
      const [X, Y] = a(this.p.x, this.p.z); g.translate(X, Y); g.rotate(this.p.r); g.beginPath(); g.moveTo(0, -8 * u); g.lineTo(5.5 * u, 6 * u); g.lineTo(-5.5 * u, 6 * u); g.closePath(); g.lineWidth = 2.5 * u; g.strokeStyle = '#2a1216'; g.stroke(); g.fillStyle = '#ffe14a'; g.fill(); g.restore();
    }
    pintarBarra() {
      const b = this.barra, f = Math.max(0, this.meta - this.lleva), t = `${this.mundo}|${f}|${this.canasta}|${this.guardados}`; if (t === this.barraYa) return; this.barraYa = t;
      b.quien.textContent = f ? `Faltan ${miles(f)} huevos` : '¡Meta cumplida!'; b.lleno.style.transform = `scaleX(${tope(this.lleva / this.meta, 0, 1)})`; b.num.textContent = `${miles(this.lleva)} de ${miles(this.meta)}`; b.datos.textContent = `${this.tema.nombre} · Canasta ${corta(this.canasta)} · A salvo ${corta(this.guardados)}`;
    }

    // ---------- Casa de los héroes ----------
    /** Tres que más donaron y dos que más tocaron la pantalla, sin repetir persona. */
    heroes() { const d = this.s.clasificacion.personas(3), t = [...this.s.clasificacion.gente.values()].filter(q => q.toques > 0 && !d.includes(q)).sort((a, b) => b.toques - a.toques).slice(0, 2), o = [null, null, null, null, null]; d.forEach((q, i) => { o[i] = { q, t: `${corta(q.monedas)} ${q.monedas === 1 ? 'moneda' : 'monedas'}` }; }); t.forEach((q, i) => { o[3 + i] = { q, t: `${corta(q.toques)} toques` }; }); return o; }
    sala() {
      const c = nodo('div', 'heroes'), i = nodo('img'); i.src = `${this.s.ruta}arte/pollo-heroes.webp`; i.alt = 'Sala con cinco pedestales para los héroes del live'; c.append(i);
      // Centro para quien más donó; a su lado, segundo y tercero; en las orillas, quienes más tocaron.
      const sitio = [[50, 25.8, 11.4], [30, 27, 10], [70, 27, 10], [15.5, 34.2, 9], [84.5, 34.2, 9]];
      this.heroes().forEach((h, k) => { const [x, y, w] = sitio[k], d = nodo('div', 'heroe'); d.style.left = x + '%'; d.style.top = y + '%'; d.style.width = w + '%'; const m = nodo('span', 'heroe-foto'); if (h) { if (h.q.foto) { m.style.backgroundImage = `url("${h.q.foto.replace(/["\\\n]/g, '')}")`; } else m.textContent = [...h.q.nombre][0].toUpperCase(); } else m.textContent = '?'; d.append(m); const n = nodo('div', 'heroe-nombre'); n.style.left = x + '%'; n.append(nodo('b', '', h ? recorta(h.q.nombre, 12) : 'Libre'), nodo('span', '', h ? h.t : k < 3 ? 'dona' : 'toca')); c.append(d, n); });
      return c;
    }
    pagina_heroes(c) { c.append(this.sala(), nodo('p', 'nota', 'En el centro, quienes más donaron. En las orillas, quienes más tocaron la pantalla. También salen fuera de la casa, en el campo.')); }
    verHeroes(seg) { if (!this.heroes().some(Boolean)) return; if (this.salon) this.salon.remove(); const s = this.salon = nodo('div', 'heroes-pasa'); s.append(nodo('h2', '', `Héroes de ${this.tema.nombre}`), this.sala()); this.s.sitio.insertBefore(s, this.s.hoja); setTimeout(() => s.remove(), seg * 1000); }

    // ---------- Menú ----------
    ajustes(c) {
      const b = boton('', 'hoja-inter', () => { poner('pollo-solo', !opcion('pollo-solo', false)); pinta(); }), pinta = () => { const s = opcion('pollo-solo', false); b.textContent = `Que corra solo si no lo toco: ${s ? 'sí' : 'no'}`; b.setAttribute('aria-pressed', s); }; pinta();
      c.append(boton('Casa de los héroes', 'hoja-fino', () => this.s.menu(true, 'heroes')), b, nodo('p', 'nota', 'Arrastra el dedo por cualquier parte para llevar al pollo. Pasa por la casa para poner a salvo los huevos.'));
    }
    escenarios() { return MUNDOS.map((m, i) => ({ clave: 'pollo-' + m.clave, nombre: m.nombre, puesto: i === this.mundo })); }
    escenario(k) { const i = MUNDOS.findIndex(m => 'pollo-' + m.clave === k); if (i < 0 || i === this.mundo) return; const n = this.enCampo(); this.gana = 0; this.viajar(i, Math.max(0, n - this.v.inicio)); }
    reglas() {
      const e = Juegos.edicion('pollo'), D = { cuerpo: 'pone', fuente: 'nido', avion: 'avion', portal: 'portal' }, E = { perros: 'd1', zorro: 'zorro', halcon: 'halcon', topo: 'topo', lodo: 'lodo', trampas: 'trampa', explosion: 'h5', iman: 'iman', avestruz: 'avestruz', jefe: 'gallo' }, mon = n => n === 1 ? '1 moneda, una rosa' : `${miles(n)} monedas`;
      return [...e.premios.map(p => ({ icono: D[p.k], que: mon(p.monedas), hace: `${p.nombre}: ${miles(p.da)} huevos. Si dona más, salen más.` })), ...e.eventos.filter(x => x.si && x.monedas).map(x => ({ icono: E[x.k], que: `${x.nombre}, desde ${mon(x.monedas).replace(', una rosa', '')}`, hace: x.hace })),
        { icono: 'escudo', que: 'Escribe 1 o 2', hace: 'Con 1 tus regalos ayudan al pollo. Con 2 le mandan trampas y enemigos con tu nombre.' }, { icono: 'h1', que: 'Huevos especiales', hace: 'Dorado vale 10, cristal 25 y dragón 50. El verde te quita 10 y la bomba los riega.' }, { icono: 'l2', que: 'Seguir, compartir o 50 toques', hace: '3 huevos. Seguir cuenta una sola vez por persona.' }];
    }
  }
  /** Un recorte de la lámina para la lista de reglas. */
  Pollo.icono = (ruta, k) => { const p = MundoPollo.LAMINAS.p[k], c = nodo('span', 'icono'), e = Math.min(70 / p[2], 54 / p[3]); c.style.width = p[2] * e + 'px'; c.style.height = p[3] * e + 'px'; c.style.background = `url("${ruta}arte/pollo-gente.webp") ${-p[0] * e}px ${-p[1] * e}px / ${2048 * e}px`; return c; };

  Juegos.registrar('pollo', {
    titulo: 'El pollo', musica: 'pollo', Juego: Pollo, transparente: true, icono: Pollo.icono,
    pruebas: [['Rosa', 1], ['10 monedas', 10], ['100', 100], ['1000', 1000]],
    edicion: {
      premios: [
        { k: 'cuerpo', nombre: 'Salen del pollo', monedas: 1, da: 3, unidad: 'huevos' }, { k: 'fuente', nombre: 'Fuente', monedas: 10, da: 60, unidad: 'huevos' },
        { k: 'avion', nombre: 'Avión', monedas: 100, da: 700, unidad: 'huevos' }, { k: 'portal', nombre: 'Portal', monedas: 1000, da: 8000, unidad: 'huevos' }],
      eventos: [
        { k: 'lodo', nombre: 'Lodo', hace: 'El pollo va lento.', monedas: 5 }, { k: 'trampas', nombre: 'Trampas', hace: 'Lo atrapan un momento y suelta huevos.', monedas: 10 }, { k: 'iman', nombre: 'Radar e imán', hace: 'Los huevos vienen solos durante 12 segundos.', monedas: 10, ayuda: true },
        { k: 'topo', nombre: 'Topos', hace: 'Cambian los huevos de sitio.', monedas: 20 }, { k: 'perros', nombre: 'Perros', hace: 'Muerden: suelta huevos y pierde plumas.', monedas: 30 }, { k: 'zorro', nombre: 'Zorro ladrón', hace: 'Roba de la canasta. Si lo alcanzas, lo recuperas.', monedas: 50 },
        { k: 'explosion', nombre: 'Explosión', hace: 'Riega los huevos por todas partes.', monedas: 99 }, { k: 'avestruz', nombre: 'Avestruz', hace: 'Corre rapidísimo durante 12 segundos.', monedas: 99, ayuda: true }, { k: 'halcon', nombre: 'Halcón', hace: 'Cae donde está la sombra.', monedas: 199 }, { k: 'jefe', nombre: 'Gallo jefe', hace: 'Si te embiste te elimina. Si aguantas, suelta 400 huevos.', monedas: 500 }],
      valores: [{ k: 'meta', nombre: 'Meta del primer mundo', v: 1000, min: 20, max: 1000000, unidad: 'huevos' }, { k: 'inicio', nombre: 'Huevos al empezar', v: 300, min: 0, max: 20000, unidad: 'huevos' }, { k: 'velocidad', nombre: 'Velocidad del pollo', v: 10, min: 4, max: 24, unidad: 'normal: 10' }, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
