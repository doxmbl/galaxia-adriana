'use strict';
/* Defiende la casa: cinco carriles, plantas que ayudan y la abuela con su sartén. El chat siembra o manda zombis con su nombre. */
(() => {
  const { tope, azar, nodo, opcion } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, VICTORIAS } = JuegoChat;
  // Oficinista, corredor, grandote, cocinero y rey: cuánto aguantan, qué tan rápido van, cuánto miden y cuánto muerden.
  const CLASES = [null, { vida: 2, v: 44, alto: 92, dano: 3 }, { vida: 1, v: 78, alto: 90, dano: 3 }, { vida: 6, v: 30, alto: 106, dano: 6 }, { vida: 3, v: 46, alto: 98, dano: 4 }, { vida: 26, v: 24, alto: 140, dano: 12 }], LLENO = 26, FILAS = 5, COLS = 6;
  const PLANTAS = { flor: { i: 'girasol', nombre: 'Caléndula', da: 'da soles', cuesta: 50, vida: 6, alto: 74, cada: 6 }, tomate: { i: 'tira1', nombre: 'Tomatera', da: 'dispara', cuesta: 100, vida: 7, alto: 82, cada: 1.15 }, muro: { i: 'calabaza', nombre: 'Calabaza', da: 'los detiene', cuesta: 50, vida: 34, alto: 74, cada: 9 }, pega: { i: 'pega5', nombre: 'Cactus', da: 'pega de cerca', cuesta: 75, vida: 12, alto: 78, cada: .7 }, menta: { i: 'menta', nombre: 'Menta', da: 'los congela', cuesta: 125, vida: 7, alto: 72, cada: 2.4 }, chile: { i: 'chile', nombre: 'Chile', da: 'limpia el carril', cuesta: 150, vida: 99, alto: 80, cada: .9 } };
  const PASTO = [['#7cc244', '#6bb038', '#4f8a2a', '#c99a5b'], ['#d8b25c', '#c79c48', '#9a7430', '#8a5a34'], ['#e6f3fb', '#cfe4f2', '#9fc0d6', '#8fb0c8'], ['#f4dca0', '#e9cd88', '#c9a25c', '#b98d52'], ['#7d9a52', '#6c8a46', '#46622e', '#56452f']], CASAS = ['ca1', 'ca2', 'ca3', 'ca1', 'ca2'];
  const EVENTOS = tabla([
    ['sarten', 'sarten', 'Sartén de fuego', 'Cada golpe tumba a los de alrededor durante 12 segundos.', 5, 1], ['rapidos', 'tenis', 'Tenis veloces', 'Los zombis corren durante 12 segundos.', 5],
    ['cafe', 'taza', 'Café', 'La abuela corre y pega al doble durante 12 segundos.', 10, 1], ['manos', 'manos', 'Manos', 'Salen manos del piso y la frenan durante 12 segundos.', 10],
    ['tablas', 'tablas', 'Tablas', 'Arregla la puerta: 30 de vida.', 20, 1], ['niebla', 'niebla', 'Niebla', 'Casi no se ve nada durante 10 segundos.', 20],
    ['perro', 'perro', 'Perro bravo', 'Un perro persigue zombis durante 12 segundos.', 30, 1], ['gordo', 'k3', 'Gigantes', 'Llegan tres zombis enormes que aguantan mucho.', 30],
    ['cactus', 'cactus', 'Cactus', 'Un cactus boxeador en cada carril.', 50, 1], ['murci', 'murci', 'Vampiros', 'Murciélagos que marean a la abuela durante 15 segundos si la alcanzan.', 50],
    ['torreta', 'tira1', 'Tomateras', 'Una tomatera en cada carril.', 99, 1], ['fiesta', 'radio', 'Fiesta zombi', 'Bailan durante 14 segundos y así cuesta más pegarles.', 99],
    ['rayo', 'rayo', 'Rayo', 'Tumba de una vez a todos los que se ven.', 199, 1], ['horda', 'horda', 'Horda', 'Salen quince zombis de golpe.', 199],
    ['tractor', 'tractor', 'Tractor', 'Pasa por los cinco carriles y se lleva a todos por delante.', 299, 1], ['luna', 'luna', 'Luna roja', 'Los zombis aguantan y pegan el doble durante 14 segundos.', 299],
    ['sol', 'sol', 'Amanece', 'Los zombis se deshacen durante 12 segundos y la puerta queda nueva.', 500, 1], ['jefe', 'puno', 'Rey zombi', 'Llega el rey con corona. Aguanta muchísimo y rompe la puerta rápido.', 500],
  ]);
  class Zombis extends Base {
    constructor(s) {
      super(s, O); const t = this.bandeja = nodo('div', 'semillas'), v = Juegos.lista.zombis.icono; t.setAttribute('role', 'group'); t.setAttribute('aria-label', 'Plantas para sembrar'); this.sol = nodo('b', 'semilla-sol', '0'); const c = nodo('span', 'semilla-soles'); c.append(v(s.ruta, 'gota', 24), this.sol); t.append(c); this.eligio = -99;
      this.cartas = Object.entries(PLANTAS).map(([k, p]) => { const b = nodo('button', 'semilla'); b.type = 'button'; b.setAttribute('aria-label', `${p.nombre}: ${p.da}. Cuesta ${p.cuesta} soles`); b.append(v(s.ruta, p.i, 30), nodo('small', '', String(p.cuesta))); b.addEventListener('click', () => { this.elige = this.elige === k ? null : k; this.eligio = this.toco = this.reloj; this.pintarCartas(); if (this.elige) s.avisa(`${p.nombre}, ${p.da}. Toca un cuadro para sembrarla`); }); b.k = k; t.append(b); return b; }); s.sitio.insertBefore(t, s.hoja); this.empezar(true);
    }
    cerrar() { super.cerrar(); this.bandeja.remove(); }
    pintarCartas() { const n = Math.floor(this.soles), t = `${n}|${this.elige}`; if (t === this.cartasYa) return; this.cartasYa = t; this.sol.textContent = String(n); for (const b of this.cartas) { b.classList.toggle('no', n < PLANTAS[b.k].cuesta); b.setAttribute('aria-pressed', this.elige === b.k); } }

    // ---------- El campo ----------
    /** Parado, los regalos y las plantas van en renglones arriba; acostado, en columnas a los lados. */
    zona(C, u) { if (this.s.vista.vertical) { C.y += 158 * u; C.h -= 164 * u; return; } C.x += 138 * u; C.w -= 224 * u; const w = Math.min(C.w, C.h / FILAS * 11.4); C.x += (C.w - w) / 2; C.w = w; }
    midio(C) { this.lh = C.h / FILAS; const v = this.s.vista.vertical; this.X0 = C.x + (v ? C.w * .12 : this.lh * 1.7); this.cw = (C.x + C.w - this.X0) / (COLS + (v ? .25 : .9)); this.e = Math.min(this.lh * .98, this.cw * 1.4) / 92; if (this.plantas) for (const z of this.z) z.y = this.pisoDe(z.f); this.suelo = null; }
    mueve(f) { for (const l of [[this.p], this.z, this.gente, this.balas, this.caidos, this.gotas]) for (const o of l || []) if (o) [o.x, o.y] = f(o.x, o.y); }
    pisoDe(f) { return this.C.y + (f + .9) * this.lh; }
    celda(f, c) { return [this.X0 + (c + .5) * this.cw, this.pisoDe(f)]; }
    carril(y) { return tope(Math.floor((y - this.C.y) / this.lh), 0, FILAS - 1); }
    planta(f, c) { return this.plantas.get(f * COLS + c); }

    // ---------- Partida ----------
    prepara(n, g) { this.z = []; this.gente = []; this.balas = []; this.caidos = []; this.gotas = []; this.plantas = new Map(); this.soles = 150; this.brilla = 3; this.cola = [{ k: 0, n: Math.max(1, Math.round(n)), de: '' }]; this.vida = g ? tope(g.vida ?? 100, 1, 100) : 100; this.hechosAqui = g ? g.hechosAqui || 0 : 0; if (g && Array.isArray(g.siembra)) for (const [k, i, de] of g.siembra) if (PLANTAS[k] && i >= 0 && i < FILAS * COLS) this.siembra(k, Math.floor(i / COLS), i % COLS, de, true); if (!this.plantas.size) { this.siembra('tomate', 2, 1, '', true); this.siembra('flor', 1, 0, '', true); this.siembra('flor', 3, 0, '', true); } this.p = { x: this.X0 + this.cw * 2.5, y: this.pisoDe(2), mira: 1, pega: 0, t: 0, vel: 0, paso: 0, anda: 0 }; this.sale = .6; this.cayo = 0; this.tiembla = 0; this.suelo = null; this.pintarCartas(); }
    guardaMio() { return { vida: this.vida, hechosAqui: this.hechosAqui, siembra: [...this.plantas].map(([i, p]) => [p.k, i, p.de]) }; }
    get faltan() { let n = 0; for (const c of this.cola || []) n += c.n; for (const z of this.z || []) n += z.n; return this.z ? n : 1; }
    set faltan(n) { }
    cambiaMeta(d) { d = Math.round(d); if (d > 0) this.cola.push({ k: 0, n: d, de: '' }); else { for (const c of this.cola) { const q = Math.min(c.n, -d); c.n -= q; d += q; } this.cola = this.cola.filter(c => c.n > 0); } }
    lleva() { return [miles(this.faltan), `${this.v.puerta ? `Puerta ${Math.max(0, Math.ceil(this.vida))} de 100. ` : ''}${this.victorias}`]; }

    // ---------- Las plantas ----------
    siembra(k, f, c, de = '', callado) { const p = PLANTAS[k], q = { k, f, c, de, vida: p.vida, t: 0, espera: k === 'chile' ? .9 : azar(.3, .8) * p.cada, golpe: -9 }; this.plantas.set(f * COLS + c, q); if (!callado) { const [x, y] = this.celda(f, c); this.s.fx.polvo(x, y, 6, '#a9743e'); this.suena('p-guarda', .5, 1.2, 60); } return q; }
    /** Un cuadro libre donde esa planta sirve más. Si todo está lleno, cambia la más gastada de su clase. */
    sitio(k, fila) {
      const cols = { flor: [0, 1], tomate: [1, 0, 2, 3], muro: [4, 3, 5], pega: [3, 4, 2], menta: [2, 1, 3], chile: [5, 4, 3, 2, 1, 0] }[k], carga = Array(FILAS).fill(0), mios = Array(FILAS).fill(0); for (const z of this.z) carga[z.f] += z.vida * (1.4 - tope((z.x - this.X0) / (this.cw * COLS), 0, 1)); for (const p of this.plantas.values()) if (p.k === k) mios[p.f]++; let m = null, v = -1e9;
      for (let f = 0; f < FILAS; f++) if (fila == null || f === fila) for (const [i, c] of cols.entries()) { if (this.planta(f, c) || this.z.some(z => z.f === f && Math.abs(z.x - this.celda(f, c)[0]) < this.cw * .5)) continue; const n = (k === 'chile' ? carga[f] * 3 : carga[f] * .6) - mios[f] * 6 - i * 1.5 + Math.random(); if (n > v) { v = n; m = [f, c]; } } return m;
    }
    regala(k, de, n = 1) { for (let i = 0; i < n; i++) { let q = this.sitio(k); if (!q) { const l = [...this.plantas.values()].sort((a, b) => a.vida - b.vida); if (!l.length) return; q = [l[0].f, l[0].c]; } this.siembra(k, q[0], q[1], i ? '' : de); } }
    toque(q) {
      if (!this.elige || this.gana || this.cayo) return; const k = this.elige, p = PLANTAS[k], f = this.carril(q.y), c = Math.floor((q.x - this.X0) / this.cw); this.eligio = this.reloj; if (c < 0 || c >= COLS || q.y < this.C.y || q.y > this.C.y + this.C.h) return;
      if (this.planta(f, c)) { this.s.avisa('Ese cuadro ya está sembrado'); return; } if (this.soles < p.cuesta) { this.s.avisa(`Faltan ${Math.ceil(p.cuesta - this.soles)} soles`); return; } this.soles -= p.cuesta; this.siembra(k, f, c); if (this.soles < p.cuesta) this.elige = null; this.pintarCartas();
    }
    /** Si no eliges plantas, el jardín se siembra solo. */
    sola() {
      let flores = 0, tiran = 0, muros = 0, mentas = 0; for (const p of this.plantas.values()) { flores += p.k === 'flor'; tiran += p.k === 'tomate'; muros += p.k === 'muro' || p.k === 'pega'; mentas += p.k === 'menta'; } const aprieta = this.z.some(z => z.x < this.X0 + this.cw * 1.6), k = aprieta && this.soles >= 150 ? 'chile' : flores < 4 ? 'flor' : tiran < 5 ? 'tomate' : muros < 4 ? alAzar(['muro', 'pega']) : mentas < 2 ? 'menta' : tiran < 11 ? 'tomate' : 'muro'; if (this.soles < PLANTAS[k].cuesta) return; const q = this.sitio(k); if (q) { this.soles -= PLANTAS[k].cuesta; this.siembra(k, q[0], q[1]); }
    }
    crece(p, dt) {
      const [x, y] = this.celda(p.f, p.c), P = PLANTAS[p.k], e = this.e; p.t += dt; if ((p.espera -= dt) > 0) return; p.espera = P.cada; const ve = this.z.filter(z => z.f === p.f && !z.ido && z.x > x - 14 * e && z.x < this.C.x + this.C.w + 4 * e);
      if (p.k === 'flor') { this.gotas.push({ x, y: y - 40 * e, t: 0 }); p.dio = this.reloj; }
      else if (p.k === 'tomate') { if (ve.length) { p.dio = this.reloj; this.balas.push({ x: x + 34 * e, y: y - 46 * e, f: p.f, t: 0 }); this.suena('aire2', .22, azar(1.2, 1.5), 110); } else p.espera = .2; }
      else if (p.k === 'pega') { const z = ve.find(z => z.x - x < this.cw * .95); if (z) { p.dio = this.reloj; this.golpea(z, 1.6, .5, 0); this.suena('golpe2', .35, azar(.95, 1.2), 90); } else p.espera = .1; }
      else if (p.k === 'menta') { if (ve.length) { p.dio = this.reloj; for (const z of ve) { z.frio = this.reloj + 3.2; this.golpea(z, .4, 0, 0, true); } for (let i = 0; i < 6; i++) this.s.fx.chispas(x + this.cw * (i * .6 + .4), y - 34 * e, 2, ['#d8f6ff', '#8fdcff', '#ffffff'], 130 * e, 7); this.suena('n-ola', .25, 1.7, 300); } else p.espera = .25; }
      else if (p.k === 'chile') { p.vida = 0; this.suena('derrumbe', .7, 1.4); this.s.fx.golpe(10); this.llamas = { f: p.f, t: 0 }; for (const z of [...this.z]) if (z.f === p.f) this.golpea(z, z.c === 5 ? 9 : 99, .6, -.4, true); }
    }

    // ---------- El chat ----------
    apoya(b, q) { if (b === 0) { this.soles += 25; this.regala('flor', q); const l = this.z.slice().sort((a, c) => a.x - c.x).slice(0, 3); for (const z of l) this.golpea(z, 2, .4, 0); this.s.avisa(`${q} sembró una flor`); } else { this.cola.unshift({ k: 1, n: 2, de: q }); this.s.avisa(`${q} mandó dos zombis`); } }
    premio(k, n, quien, callado) {
      n = Math.max(1, Math.round(n)); const c = { zombi: 1, cocinero: 4, gordo: 3, jefe: 5 }[k]; if (!callado) this.suena('n-zombi', .5, azar(.85, 1.1), 200);
      if (c === 5) { this.cola.unshift({ k: 5, n: 1, de: quien, solo: 1 }); n -= 1; this.s.fx.golpe(12); } if (n > 0) this.cola.splice(Math.min(this.cola.length, 1), 0, { k: c === 5 ? 0 : c, n, de: quien }); if (this.cola.length > 60) { const [a, b] = this.cola.splice(this.cola.length - 2, 2); this.cola.push({ ...b, n: a.n + b.n }); } this.turno = 0;
    }
    /** Los regalos que ayudan siembran con el nombre de quien donó y tumban justo esos zombis. */
    quita(k, n, quien, callado) {
      n = Math.max(1, Math.round(n)); if (!callado) { const que = { tomate: ['tomate', 1], cala: ['muro', 2], boxeo: ['pega', 3], pica: ['menta', 2], dorada: ['tomate', 5] }[k]; if (que) this.regala(que[0], quien, que[1]); if (k === 'pica') this.llamas = { f: this.masLleno(), t: 0 }; if (k === 'dorada') { this.durar('sarten'); this.suena('gong', .7); } this.suena('golpe3', .5); this.s.fx.golpe(5); }
      for (const z of this.z.slice().sort((a, b) => a.x - b.x)) { if (n <= 0) break; if (z.ido || z.c === 5 && n < 100) continue; if (z.n > n) { z.n -= n; this.puntos += n; this.hechosAqui += n; this.s.fx.texto(z.x, z.y - 90 * this.e, `-${n}`, BIEN, 20 * this.u); n = 0; } else { n -= z.n; this.golpea(z, 999, .6, -.5); } }
      for (const c of [...this.cola].reverse()) { const q = Math.min(c.n, n); c.n -= q; n -= q; this.puntos += q; this.hechosAqui += q; } this.cola = this.cola.filter(c => c.n > 0);
    }
    masLleno() { const n = Array(FILAS).fill(0); for (const z of this.z) n[z.f] += z.n; return n.indexOf(Math.max(...n)); }
    /** Sale uno: cuenta por uno solo o por varios si hay demasiados, así el teléfono no se traba. */
    nace(cual, de, n) { const t = CLASES[cual], f = Math.floor(Math.random() * FILAS), z = { c: cual, f, x: this.C.x + this.C.w + azar(16, 60) * this.e, y: this.pisoDe(f), vida: t.vida * (n > 4 ? 2 : 1), n, de, v: t.v * azar(.88, 1.12), t: azar(0, 9), muerde: 0, golpe: -9, nace: this.reloj }; z.max = z.vida; this.z.push(z); return z; }
    ev_sarten() { this.suena('n-sarten', .8, .7); }
    ev_rapidos() { this.suena('n-zombi', .7, 1.4); }
    ev_tablas() { this.vida = Math.min(100, this.vida + 30); this.suena('n-puerta', .7, 1.3); this.s.fx.chispas(this.X0, this.C.y + this.C.h / 2, 18, ['#ffe38f', '#7dff8a'], 320 * this.e, 8); }
    ev_perro(de) { this.gente.push({ k: 'perro', t: 0, dura: 12, x: this.X0, y: this.pisoDe(2), de, d: 1 }); this.suena('p-perro', .8, 1.2); }
    ev_gordo(de) { this.cola.unshift({ k: 3, n: 3, de, ya: 1 }); this.s.fx.golpe(8); }
    enCada(k, de) { for (let f = 0; f < FILAS; f++) { let q = this.sitio(k, f); if (!q) { for (let c = COLS - 1; c >= 0 && !q; c--) if (this.planta(f, c)?.k !== k) q = [f, c]; } if (q) this.siembra(k, q[0], q[1], f === 2 ? de : ''); } }
    ev_cactus(de) { this.enCada('pega', de); }
    ev_torreta(de) { this.enCada('tomate', de); }
    ev_murci(de) { for (let i = 0; i < 4; i++) this.gente.push({ k: 'murci', t: -i * .4, dura: 15, x: this.C.x + this.C.w + 30, y: this.C.y + this.C.h * azar(.1, .9), de: i ? '' : de, fase: i * 1.7 }); this.suena('p-halcon', .6, 1.4); }
    ev_rayo() { this.suena('n-rayo', 1); this.s.fx.golpe(16); this.flash = 1; this.rayos = this.z.map(z => ({ x: z.x, y: z.y })).slice(0, 14); for (const z of [...this.z]) this.golpea(z, z.c === 5 ? 10 : 99, 0, 1, true); }
    ev_horda(de) { this.cola.unshift({ k: 0, n: 15, de, ya: 1 }); this.s.fx.golpe(10); this.suena('n-zombi', .9, .7); }
    ev_tractor(de) { for (let i = 0; i < FILAS; i++) this.gente.push({ k: 'tractor', t: -i * .55, dura: 1.8, f: i, x: 0, y: this.pisoDe(i), de: i ? '' : de }); this.suena('derrumbe', .7); }
    ev_luna() { this.suena('cuerno', .7, .6); }
    ev_sol() { this.vida = 100; this.soles += 200; this.suena('n-brilla', 1); this.hasta.luna = this.hasta.niebla = 0; }
    ev_jefe(de) { this.cola.unshift({ k: 5, n: 1, de, solo: 1, ya: 1 }); this.s.fx.golpe(18); this.suena('dragon', .9, .7, 0); }

    // ---------- Lo que pasa ----------
    /** Le pega a un zombi. Si se queda sin vida sale volando. */
    golpea(z, fuerza, dx = 0, dy = -1, callado) {
      const e = this.e; if (z.ido) return; z.vida -= fuerza / (this.si('luna') ? 2 : 1); z.golpe = this.reloj; if (z.c !== 5) z.x = Math.min(z.x + dx * 26 * e, this.C.x + this.C.w + 50 * e); if (!callado) this.s.fx.chispas(z.x, z.y - 46 * e, 6, ['#ffffff', '#ffe38f', '#9be35a'], 300 * e, 7);
      if (z.vida <= 1e-6) { z.ido = 1; this.puntos += z.n; this.hechosAqui += z.n; if (this.caidos.length < 40) this.caidos.push({ c: z.c, x: z.x, y: z.y, dx: dx * 300 + azar(-60, 60), t: 0, giro: azar(-7, 7) }); this.suena('golpe3', .4, azar(.8, 1.2), 60); if (z.c === 5) { this.cartel('', '¡Cayó el rey zombi!', BIEN, 'k5'); this.suena('gong', .7); this.s.fx.golpe(16); } if (z.n > 1) this.s.fx.texto(z.x, z.y - 90 * e, `-${z.n}`, ORO, 22 * this.u); }
    }
    marea(s) { if (this.si('mareada') || this.si('ya_paso') || this.gana) return; this.hasta.mareada = this.reloj + s; this.hasta.ya_paso = this.reloj + s + 1.6; this.suena('n-resbala', .6); }
    rompe() { this.cayo = 2.4; this.vida = 0; this.cartel('', '¡Rompieron la puerta! Otra vez', MAL, 'susto'); this.s.fx.golpe(20); this.suena('derrumbe', 1); }
    /** Los que ya había tumbado aquí vuelven a faltar. */
    regresa() { const n = this.faltan + this.hechosAqui; this.hasta = {}; this.velo = 1; this.prepara(n, null); this.guardar(); }
    termina() { this.gente = []; this.balas = []; }
    juega(dt) {
      const p = this.p, e = this.e, C = this.C, R = this.reloj; p.t += dt; this.tiembla = Math.max(0, this.tiembla - dt * 4); this.flash = Math.max(0, (this.flash || 0) - dt * 2.5); if (this.llamas && (this.llamas.t += dt) > .8) this.llamas = null; for (const c of this.caidos) c.t += dt; this.caidos = this.caidos.filter(c => c.t < .9);
      if (this.cayo > 0) { if ((this.cayo -= dt) <= 0) { this.cayo = 0; this.regresa(); } return; }
      // Soles: caen solos cada tanto y los dan las flores.
      if ((this.brilla -= dt) <= 0) { this.brilla = 5; this.gotas.push({ x: this.X0 + azar(1, COLS - 1) * this.cw, y: C.y + 10 * e, t: 0 }); } for (const s of this.gotas) { s.t += dt; if (s.t > 1.1 && !s.ya) { s.ya = 1; this.soles = Math.min(9999, this.soles + 25); this.suena('e-moneda', .16, 1.3, 120); } } this.gotas = this.gotas.filter(s => !s.ya); if (R - this.eligio > 12 && !this.gana && (this.piensa = (this.piensa || 0) - dt) <= 0) { this.piensa = 1; this.elige = null; this.sola(); } this.pintarCartas();
      // Salen zombis: por turnos entre quienes mandaron, para que todos vean su nombre.
      if (!this.gana && this.cola.length && (this.sale -= dt) <= 0) {
        const total = this.faltan, i = this.cola[0].ya ? 0 : (this.turno = ((this.turno || 0) + 1) % this.cola.length), c = this.cola[i]; this.sale = c.ya ? .12 : total > 400 ? .16 : total > 120 ? .32 : this.v.ritmo / 10 * azar(.75, 1.25);
        if (this.z.length < LLENO + (c.ya ? 14 : 0)) { const n = c.solo ? c.n : Math.min(c.n, total > 3000 ? 40 : total > 800 ? 12 : total > 250 ? 4 : 1), cual = c.k || (Math.random() < .45 ? 1 : Math.random() < .55 ? 2 : Math.random() < .7 ? 4 : 3); this.nace(cual, c.de, n); if ((c.n -= n) <= 0) this.cola.splice(i, 1); }
      }
      this.anda(dt); if (!this.gana) for (const q of this.plantas.values()) this.crece(q, dt); const sol = this.si('sol'), rapido = this.si('rapidos') ? 1.8 : 1, fiesta = this.si('fiesta'), ancho = this.cw * COLS / 520;
      for (const z of this.z) {
        z.t += dt * (z.frio > R ? .45 : 1); const t = CLASES[z.c]; if (sol) { z.vida -= dt * (z.c === 5 ? 3 : 1.6); if (Math.random() < dt * 5) this.s.fx.chispas(z.x, z.y - 40 * e, 1, ['#fff1a8', '#ffb43d'], 120 * e, 6); if (z.vida <= 0) { this.golpea(z, 99, 0, -1, true); continue; } }
        z.y += (this.pisoDe(z.f) - z.y) * Math.min(1, dt * 6); if (R - z.golpe < .2) continue;
        // Muerde la planta que tiene enfrente; si llega a la casa, muerde la puerta.
        const col = Math.floor((z.x - 26 * e - this.X0) / this.cw), q = col >= 0 && col < COLS ? this.planta(z.f, col) : null, casa = z.x < this.X0 + 22 * e; z.come = !!(q || casa);
        if (!z.come) z.x -= z.v * this.v.rapidez / 100 * rapido * ancho * (fiesta ? .7 : 1) * (z.frio > R ? .4 : 1) * dt * .8;
        else if ((z.muerde -= dt * (z.frio > R ? .5 : 1)) <= 0) { z.muerde = .9; z.ataca = R; const f = this.si('luna') ? 2 : 1; if (casa) { this.tiembla = 1; this.suena('n-puerta', .5, azar(.85, 1.1), 130); this.s.fx.chispas(z.x, z.y - 40 * e, 4, ['#c98a4b', '#8a5a2d'], 200 * e, 6); if (this.v.puerta && !this.gana) { this.vida -= t.dano * f * 10 / this.v.puerta; if (this.vida <= 0) { this.rompe(); break; } } } else { q.vida -= t.dano * f / 1.6; q.golpe = R; this.suena('p-huevo', .25, azar(.8, 1.1), 120); this.s.fx.chispas(z.x - 26 * e, z.y - 34 * e, 4, ['#7cc244', '#ffb43d'], 180 * e, 6); } }
      }
      for (const [i, q] of this.plantas) if (q.vida <= 0) { this.plantas.delete(i); const [x, y] = this.celda(q.f, q.c); this.s.fx.polvo(x, y, 8, '#7cc244'); }
      this.z = this.z.filter(z => !z.ido); for (const a of this.gente) { a.t += dt; if (a.t > 0) this.actua(a, dt); } this.gente = this.gente.filter(a => a.t < a.dura);
      for (const b of this.balas) { b.t += dt; b.x += 560 * e * dt; const X = b.x - 10 * e, z = this.z.find(z => z.f === b.f && !z.ido && Math.abs(z.x - X) < 70 * e && this.chocan([X, b.y, 8 * e], this.bulto(z))); if (z) { b.t = 99; this.golpea(z, 1, .15, 0, true); this.s.fx.chispas(b.x, b.y, 5, ['#ff4a36', '#ffb0a0'], 220 * e, 6); } else if (b.x > C.x + C.w + 20 * e) b.t = 99; } this.balas = this.balas.filter(b => b.t < 9 && b.t !== 99); this.z = this.z.filter(z => !z.ido);
    }
    /** El cuerpo del zombi tal como se dibuja. */
    bulto(z) { const e = this.e; return this.cuerpo('p' + z.c, z.x, z.y + 4 * e, CLASES[z.c].alto * (z.n > 1 ? 1.08 : 1) * e); }
    /** La abuela: pegada al dedo, con las flechas o, sola, al que está más cerca de la casa. Pega sin que se lo pidan. */
    anda(dt) {
      const p = this.p, e = this.e, C = this.C, cafe = this.si('cafe'), f = this.flechas, dedo = this.dedo && !(this.elige && this.palo && this.palo.lejos < 12); p.pega = Math.max(0, p.pega - dt); p.paso += dt * (p.vel ? tope(p.vel / e * .075, 7, 19) : 0); p.anda += ((p.vel > 14 * e ? 1 : 0) - p.anda) * Math.min(1, dt * 14); p.vel = 0; if (this.si('mareada') || this.gana) return; let dx = 0, dy = 0, d = 99 * e, m = 1;
      if (f) { dx = f.x; dy = f.y; m = 1.8; } else if (dedo) { dx = this.dedo.x - p.x; dy = this.dedo.y + 34 * e - p.y; d = Math.hypot(dx, dy); m = 5; }
      else if (this.solo) { let z = null, v = 1e9; for (const q of this.z) { if (q.x > C.x + C.w - 6 * e) continue; const n = (q.x - this.X0) + Math.hypot(q.x - p.x, q.y - p.y) * .55; if (n < v) { v = n; z = q; } } if (z) { dx = Math.min(z.x - 34 * e, this.X0 + this.cw * 4.6) - p.x; dy = z.y + 2 * e - p.y; } else { dx = this.X0 + this.cw * 3 - p.x; dy = this.pisoDe(2) - p.y; } d = Math.hypot(dx, dy); m = 1.3; }
      const n = Math.hypot(dx, dy); if (n && d > 3 * e) { const v = Math.min(this.v.velocidad * m * e * (cafe ? 1.7 : 1) * (this.si('manos') ? .4 : 1), d * 26); p.x = tope(p.x + dx / n * v * dt, this.X0 - this.cw * .2, C.x + C.w - 10 * e); p.y = tope(p.y + dy / n * v * dt, C.y + this.lh * .7, C.y + C.h - 2 * e); p.vel = v; if (Math.abs(dx) > 4 * e) p.mira = Math.sign(dx); }
      if (p.pega <= 0) {
        const r = this.v.alcance * e * 1.1, l = this.z.filter(z => !z.ido && Math.abs(z.y - p.y) < r * .95 && Math.abs(z.x - p.x) < r + 70 * e && this.chocan([p.x, p.y - 40 * e, r * .84], this.bulto(z))); if (!l.length) return; l.sort((a, b) => a.x - b.x); const z = l[0], lado = Math.sign(z.x - p.x) || p.mira, fuego = this.si('sarten'); p.mira = lado; p.pega = cafe ? .17 : .32; p.golpe = this.reloj; this.suena('n-sarten', .45, azar(.9, 1.15), 80);
        if (this.si('fiesta') && Math.random() < .4) { this.s.fx.texto(z.x, z.y - 90 * e, '¡Falló!', MAL, 20 * this.u); return; } for (const q of fuego ? l : l.slice(0, 2)) this.golpea(q, fuego ? 3 : 1.5, 1, -.35); if (fuego) { this.s.fx.onda(p.x + lado * 20 * e, p.y - 40 * e, r * 1.2, '#ff9d3c'); this.s.fx.chispas(p.x + lado * 30 * e, p.y - 40 * e, 10, ['#ff9d3c', '#ff5a2d', '#ffe38f'], 420 * e, 9); }
      }
    }
    actua(a, dt) {
      const e = this.e, C = this.C, p = this.p;
      if (a.k === 'perro') { let m = null, v = 1e9; for (const z of this.z) { const d = Math.hypot(z.x - a.x, z.y - a.y); if (d < v && z.x < C.x + C.w) { v = d; m = z; } } if (m) { a.d = Math.sign(m.x - a.x) || a.d; const q = Math.min(330 * e * dt, v); a.x += (m.x - a.x) / (v || 1) * q; a.y += (m.y - a.y) / (v || 1) * q; if (v < 34 * e && (a.muerde = (a.muerde || 0) - dt) <= 0) { a.muerde = .3; this.golpea(m, 2, .7, -.3); } } }
      else if (a.k === 'murci') { const d = Math.hypot(p.x - a.x, p.y - 50 * e - a.y) || 1, v = 120 * e; a.x += (p.x - a.x) / d * v * dt + Math.cos(a.t * 4 + a.fase) * 130 * e * dt; a.y += (p.y - 50 * e - a.y) / d * v * dt + Math.sin(a.t * 5 + a.fase) * 110 * e * dt; if (d < 90 * e && this.chocan(this.cuerpo('ok', p.x, p.y + 5 * e, 96 * e, { v: p.mira < 0, justo: .8 }), this.cuerpo('murci', a.x, a.y, 52 * e, { medio: true, v: p.x < a.x }))) { this.marea(1.1); a.x += 140 * e; } }
      else if (a.k === 'tractor') { const q = a.t / a.dura; a.x = C.x - 60 * e + (C.w + 160 * e) * q; for (const z of this.z) if (z.f === a.f && Math.abs(z.x - a.x) < 110 * e && this.chocan(this.cuerpo('tractor', a.x, a.y + 6 * e, 92 * e, { justo: 1 }), this.bulto(z))) this.golpea(z, z.c === 5 ? 50 * dt : 99, 1, -.6, true); this.s.fx.polvo(a.x - 50 * e, a.y, 2, '#c9a277'); }
    }

    // ---------- Dibujo ----------
    /** El jardín a cuadros se dibuja una vez y se guarda. */
    tierra(v) {
      const C = this.C, k = 1.5 / this.u, id = `${this.mundo}|${C.w | 0}|${C.h | 0}`; if (this.suelo && this.suelo.id === id) return this.suelo; const c = document.createElement('canvas'), X = this.X0, W = v.x + v.ancho - X + 4, H = C.h, g = c.getContext('2d'), t = PASTO[this.mundo]; c.width = Math.round(W * k); c.height = Math.round(H * k); g.scale(k, k); g.fillStyle = t[2]; g.fillRect(0, 0, W, H);
      for (let f = 0; f < FILAS; f++) for (let q = 0; q < COLS; q++) { const x = q * this.cw, y = f * this.lh; g.fillStyle = t[(f + q) % 2]; g.beginPath(); g.roundRect ? g.roundRect(x + 1, y + 1, this.cw - 2, this.lh - 2, 7 * this.e) : g.rect(x + 1, y + 1, this.cw - 2, this.lh - 2); g.fill(); for (let i = 0; i < 7; i++) { const a = (i * 71 + f * 53 + q * 97) % 100 / 100, b = (i * 37 + f * 89 + q * 41) % 100 / 100, X1 = x + 6 + a * (this.cw - 12), Y1 = y + 8 + b * (this.lh - 14); g.strokeStyle = i % 3 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.22)'; g.lineWidth = 2 * this.e; g.beginPath(); g.moveTo(X1 - 3 * this.e, Y1); g.lineTo(X1 - 5 * this.e, Y1 - 7 * this.e); g.moveTo(X1, Y1); g.lineTo(X1, Y1 - 9 * this.e); g.moveTo(X1 + 3 * this.e, Y1); g.lineTo(X1 + 5 * this.e, Y1 - 7 * this.e); g.stroke(); } }
      const x1 = COLS * this.cw; if (W > x1) this.camposanto(g, x1, W, H, t); const d = g.createLinearGradient(0, 0, 26 * this.e, 0); d.addColorStop(0, 'rgba(40,20,10,.4)'); d.addColorStop(1, 'rgba(40,20,10,0)'); g.fillStyle = d; g.fillRect(0, 0, W, H); const h = g.createLinearGradient(W, 0, Math.min(x1, W - this.cw), 0); h.addColorStop(0, 'rgba(30,10,40,.55)'); h.addColorStop(1, 'rgba(30,10,40,0)'); g.fillStyle = h; g.fillRect(0, 0, W, H); return this.suelo = { id, c, W, H };
    }
    /** Por donde llegan: tierra oscura con lápidas, para que se note dónde termina el jardín. */
    camposanto(g, x, W, H, t) {
      const e = this.e; g.fillStyle = t[3]; g.fillRect(x, 0, W - x, H); g.fillStyle = 'rgba(34,18,30,.42)'; g.fillRect(x, 0, W - x, H); for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,220,.07)' : 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(x + (i * 61 % 97) / 97 * (W - x), (i * 37 % 89) / 89 * H, (3 + i % 5) * e, (2 + i % 3) * e, 0, 0, 7); g.fill(); }
      for (let i = 0; i < FILAS * 3; i++) { const X = x + this.cw * (1.15 + (i * 7 % 11) * .5), y = (i % FILAS + .86) * this.lh, a = 30 * e, h = (30 + i * 5 % 9) * e; if (X + a > W) continue; g.save(); g.translate(X, y); g.rotate((i % 3 - 1) * .07); g.fillStyle = 'rgba(12,6,14,.45)'; g.beginPath(); g.ellipse(2 * e, 0, a * .72, 5 * e, 0, 0, 7); g.fill(); g.fillStyle = '#8d8a96'; g.beginPath(); g.moveTo(-a / 2, 0); g.lineTo(-a / 2, -h * .6); g.arc(0, -h * .6, a / 2, Math.PI, 0); g.lineTo(a / 2, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-a / 2, -h * .6, 4 * e, h * .6); g.fillStyle = '#5d5a68'; g.fillRect(-2 * e, -h * .85, 4 * e, h * .45); g.fillRect(-7 * e, -h * .72, 14 * e, 4 * e); g.restore(); }
      g.fillStyle = 'rgba(30,14,10,.35)'; g.fillRect(x, 0, 4 * e, H);
    }
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, t = PASTO[this.mundo], X = this.X0, fin = v.x + v.ancho; this.cubre(g, this.fondo(), v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80, .5); const s = this.tierra(v); g.fillStyle = t[3]; g.fillRect(v.x - 40, C.y - 7 * u, v.ancho + 80, C.h + 14 * u); g.drawImage(s.c, X, C.y, s.W, s.H);
      if (this.llamas) { const y = C.y + this.llamas.f * this.lh, q = 1 - this.llamas.t / .8; g.globalAlpha = q; const d = g.createLinearGradient(0, y, 0, y + this.lh); d.addColorStop(0, 'rgba(255,90,20,0)'); d.addColorStop(.5, '#ffb02e'); d.addColorStop(1, 'rgba(255,60,20,.4)'); g.fillStyle = d; g.fillRect(X, y, fin - X, this.lh); for (let i = 0; i < 12; i++) { const x = X + (fin - X) * (i + .5) / 12, h = this.lh * (.5 + .45 * Math.abs(Math.sin(R * 20 + i * 2))); g.fillStyle = i % 2 ? '#ff7a1f' : '#ffd84d'; g.beginPath(); g.moveTo(x - 16 * e, y + this.lh); g.quadraticCurveTo(x, y + this.lh - h * 2, x + 16 * e, y + this.lh); g.fill(); } g.globalAlpha = 1; }
      if (this.elige) for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) if (!this.planta(f, c)) { g.fillStyle = `rgba(255,255,255,${.16 + .1 * Math.sin(R * 5)})`; g.fillRect(X + c * this.cw + 3 * u, C.y + f * this.lh + 3 * u, this.cw - 6 * u, this.lh - 6 * u); }
      if (this.si('luna')) { g.fillStyle = 'rgba(150,10,30,.3)'; g.fillRect(v.x - 40, C.y, v.ancho + 80, C.h); this.pon(g, 'luna', C.x + C.w * .86, C.y + 40 * e, 84, { medio: true, giro: Math.sin(R) * .05 }); }
      // La casa, de lado, ocupa todo el borde izquierdo.
      const q = this.v.puerta ? this.vida : 100, k = CASAS[this.mundo], D = LAMINAS_CHAT.zombis[k], H = C.h * 1.06, w = H * D[2] / D[3], cabe = X - v.x + 16 * u, sx = tope(cabe / w, .62, 1.3), tb = this.tiembla * Math.sin(R * 60) * 3 * e; g.fillStyle = 'rgba(30,14,10,.55)'; g.fillRect(v.x - 40, C.y, X - v.x + 40, C.h); this.pon(g, k, X + 9 * u - w * sx / 2 + tb, C.y + C.h + 3 * u, H / e, { sx }); if (q < 66 || this.cayo) { g.strokeStyle = 'rgba(20,8,6,.8)'; g.lineWidth = 3 * u; g.lineCap = 'round'; for (let i = 0; i < (this.cayo ? 9 : q > 33 ? 3 : 6); i++) { const y = C.y + C.h * ((i * .37 + .12) % 1), x = X - 8 * u - (i % 3) * 12 * u; g.beginPath(); g.moveTo(x, y - 14 * u); g.lineTo(x + 7 * u, y - 3 * u); g.lineTo(x - 5 * u, y + 5 * u); g.lineTo(x + 4 * u, y + 17 * u); g.stroke(); } }
      const o = []; for (const a of this.plantas.values()) o.push([this.pisoDe(a.f) - 2, () => this.pintaPlanta(g, a)]); for (const z of this.z) o.push([z.y, () => this.pintaZombi(g, z)]); for (const a of this.gente) if (a.t > 0 && a.k !== 'murci') o.push([a.y + 1, () => this.pintaActor(g, a)]); o.push([p.y + 2, () => this.pintaYo(g)]); o.sort((a, b) => a[0] - b[0]).forEach(x => x[1]());
      for (const c of this.caidos) { const x = c.x + c.dx * e * c.t, y = c.y - (260 * c.t - 300 * c.t * c.t) * e; this.pon(g, 'k' + c.c, x, y, CLASES[c.c].alto * .8, { giro: c.giro * c.t, al: (.9 - c.t) * 2.4 }); }
      for (const b of this.balas) this.pon(g, 'bala', b.x - 10 * e, b.y, 20, { medio: true }); for (const s of this.gotas) { const f = tope((s.t - .55) / .55, 0, 1), a = f * f, x = s.x + (X - 10 * u - s.x) * a, y = s.y + (C.y - 14 * u - s.y) * a - Math.sin(Math.min(1, s.t * 2) * 3.14) * 12 * e; this.pon(g, 'gota', x, y, 38 * Math.min(1, s.t * 5), { medio: true, giro: Math.sin(R * 3) * .2 }); }
      if (this.si('manos')) for (let i = 0; i < 4; i++) this.pon(g, 'manos', p.x + Math.cos(i * 1.6) * 30 * e, p.y + Math.sin(i * 1.6) * 12 * e + 8 * e, 34, { giro: Math.sin(R * 6 + i) * .15 });
      for (const a of this.gente) if (a.k === 'murci' && a.t > 0) { this.pon(g, 'murci', a.x, a.y, 52, { medio: true, paso: R * 3.2 + a.fase, modo: 'vuela', v: p.x < a.x }); this.dice(g, L, a.de, a.x, a.y - 34 * e, 14, '#ff9d80'); }
      if (this.si('fiesta')) { this.pon(g, 'radio', C.x + C.w - 50 * e, C.y + C.h - 4 * e, 74, { sx: 1 + Math.sin(R * 12) * .06, sy: 1 - Math.sin(R * 12) * .06 }); g.globalAlpha = .13; for (let i = 0; i < 4; i++) { g.fillStyle = ['#ff4da6', '#4db4ff', '#ffe14d', '#7dff8a'][i]; const x = C.x + C.w * (i + .5) / 4 + Math.sin(R * 3 + i) * 60 * e; g.beginPath(); g.moveTo(x, v.y); g.lineTo(x - 90 * e, v.y + v.alto); g.lineTo(x + 90 * e, v.y + v.alto); g.fill(); } g.globalAlpha = 1; }
      if (this.flash > 0 && this.rayos) { g.globalAlpha = this.flash; g.lineJoin = 'round'; for (const [c, w] of [['rgba(255,226,90,.7)', 18], ['#ffffff', 6]]) { g.strokeStyle = c; g.lineWidth = w * e; for (const r of this.rayos) { g.beginPath(); for (let i = 0; i <= 7; i++) g.lineTo(r.x + (i % 7 ? Math.sin(i * 5.3 + r.x) * 24 * e : 0), v.y + (r.y - v.y) * i / 7); g.stroke(); } } g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); g.globalAlpha = 1; }
      if (this.si('sol')) { const q = Math.min(1, (this.hasta.sol - R) * 2), x = C.x + C.w / 2, y = C.y + 50 * e, r = Math.max(v.ancho, v.alto), d = g.createRadialGradient(x, y, 20, x, y, r); d.addColorStop(0, `rgba(255,236,150,${.7 * q})`); d.addColorStop(1, `rgba(255,170,60,${.08 * q})`); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); this.pon(g, 'sol', x, y, 110, { medio: true, giro: Math.sin(R) * .1 }); }
      if (this.si('niebla')) { const q = Math.min(1, (this.hasta.niebla - R) * 1.5), x = p.x, y = p.y - 40 * e, r = 175 * e, d = g.createRadialGradient(x, y, r * .4, x, y, r); d.addColorStop(0, 'rgba(196,206,216,0)'); d.addColorStop(1, `rgba(196,206,216,${.9 * q})`); g.fillStyle = d; g.fillRect(v.x - 40, C.y - 7 * u, v.ancho + 80, C.h + 14 * u); for (let i = 0; i < 6; i++) this.pon(g, 'niebla', v.x + ((i * 230 * u + R * (20 + i * 8) * u) % (v.ancho + 300 * u)) - 150 * u, C.y + C.h * (i + .9) / 6, 80, { al: .5 * q }); }
      // Los nombres encima de todo: los más cercanos a la casa primero.
      const l = this.z.slice().sort((a, b) => a.x - b.x); let n = 0; for (const z of l) if (z.x < fin && n < 14 && (z.de || z.n > 1 || z.c === 5)) { n++; const h = CLASES[z.c].alto; this.dice(g, L, (z.de || (z.c === 5 ? 'Rey zombi' : '')) + (z.n > 1 ? ` x${z.n}` : ''), z.x, z.y - (h + 8) * e, z.c === 5 ? 18 : 15, z.c === 5 ? MAL : ORO); } for (const z of this.z) if (z.vida < z.max && z.max > 2 || z.c === 5) { const w = (z.c === 5 ? 80 : 36) * e, y = z.y - (CLASES[z.c].alto - 2) * e; g.fillStyle = 'rgba(20,6,8,.8)'; g.fillRect(z.x - w / 2 - 2 * u, y, w + 4 * u, 6 * u); g.fillStyle = '#ff5a4d'; g.fillRect(z.x - w / 2, y + 1.5 * u, w * tope(z.vida / z.max, 0, 1), 3 * u); }
      for (const a of this.plantas.values()) if (a.de) { const [x, y] = this.celda(a.f, a.c); this.dice(g, L, a.de, x, y + 4 * e, 13, BIEN); } for (const a of this.gente) if (a.t > 0 && a.k !== 'murci') this.dice(g, L, a.de, a.x, a.y - 78 * e, 14, BIEN);
      if (this.v.puerta) { const w = 9 * u, x = X - 4 * u; g.fillStyle = 'rgba(20,6,8,.85)'; g.fillRect(x - 2 * u, C.y + 6 * u, w + 4 * u, C.h - 12 * u); const h = (C.h - 16 * u) * tope(q / 100, 0, 1); g.fillStyle = q > 60 ? '#5dde6a' : q > 30 ? '#ffc53d' : '#ff4d3d'; g.fillRect(x, C.y + C.h - 8 * u - h, w, h); }
      const d = g.createLinearGradient(0, v.y, 0, C.y); d.addColorStop(0, 'rgba(20,10,12,.86)'); d.addColorStop(1, 'rgba(20,10,12,.35)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 33 * u);
    }
    pintaPlanta(g, a) {
      const e = this.e, R = this.reloj, [x, y] = this.celda(a.f, a.c), P = PLANTAS[a.k], n = Math.min(1, a.t * 5), d = R - (a.dio ?? -9), h = R - a.golpe; let k = P.i, sx = 1, sy = 1, giro = Math.sin(R * 2.4 + a.c * 1.7 + a.f) * .05, alto = P.alto * .84; this.sombra(g, x, y, 24 * n);
      if (a.k === 'tomate') k = d < .16 ? 'tira3' : a.espera < .3 ? 'tira2' : 'tira1'; else if (a.k === 'muro' && a.vida < P.vida * .5) k = 'calarota'; else if (a.k === 'pega' && d < .2) { sx = 1.18; giro = .12; } else if (a.k === 'menta' && d < .4) { sx = 1.14; sy = .94; } else if (a.k === 'flor') { const b = d < .5 ? d * 2 : a.espera < .8 ? .4 : 0; sy = 1 + Math.sin(b * 3.14) * .14; } else if (a.k === 'chile') { alto *= 1 + (.9 - a.espera) * .5; giro = Math.sin(R * 40) * .1; }
      if (h < .16) { sx *= .9; giro += Math.sin(h * 50) * .12; } this.pon(g, k, x, y + 4 * e, alto * n, { sx, sy: sy * (1 + (1 - n) * .3), giro, paso: R * .4 + a.c * .3 + a.f * .2, modo: 'respira' });
    }
    pintaZombi(g, z) {
      const e = this.e, R = this.reloj, t = CLASES[z.c], h = R - z.golpe, frio = z.frio > R, fiesta = this.si('fiesta'), paso = z.t * (z.v / 15) * (this.si('rapidos') ? 1.6 : 1), muerde = z.come && (R - (z.ataca ?? -9) < .3 || Math.sin(z.t * 9) > 0), k = (muerde ? 'r' : 'p') + z.c; this.sombra(g, z.x, z.y, t.alto * .28);
      this.pon(g, k, z.x, z.y + 4 * e - (z.come ? 0 : Math.abs(Math.sin(paso * 3.14)) * 4 * e), t.alto * (z.n > 1 ? 1.08 : 1), { paso: muerde ? null : z.come ? R * .5 : paso / 2, modo: z.come ? 'respira' : 'anda', cuerpo: 1, giro: (h < .22 ? Math.sin(h * 40) * .2 + .12 : 0) + Math.sin(paso * 3.14) * .03 + (fiesta ? Math.sin(R * 9 + z.t) * .22 : 0), sx: h < .12 ? .86 : 1, sy: h < .12 ? 1.1 : 1 }); if (frio) { g.globalAlpha = .55; g.fillStyle = '#9fe4ff'; g.beginPath(); g.ellipse(z.x, z.y - 2 * e, 30 * e, 10 * e, 0, 0, 7); g.fill(); g.globalAlpha = 1; for (let i = 0; i < 3; i++) { g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(z.x + Math.sin(R * 2 + i * 2.1) * 22 * e, z.y - (20 + i * 22) * e, 3.4 * e, 0, 7); g.fill(); } } if (this.si('rapidos')) this.pon(g, 'tenis', z.x, z.y + 8 * e, 20, { v: true });
    }
    pintaActor(g, a) { const e = this.e, R = this.reloj, q = Math.min(1, a.t * 4, (a.dura - a.t) * 3); if (q <= 0) return; if (a.k === 'perro') { this.sombra(g, a.x, a.y, 28); this.pon(g, 'perro', a.x, a.y + 4 * e - Math.abs(Math.sin(R * 15)) * 5 * e, 66 * q, { v: a.d < 0, giro: Math.sin(R * 15) * .05, paso: R * 2.4 }); } else if (a.k === 'tractor') { this.sombra(g, a.x, a.y, 50); this.pon(g, 'tractor', a.x, a.y + 6 * e + Math.sin(R * 40) * 2 * e, 92); } }
    pintaYo(g) {
      const p = this.p, e = this.e, R = this.reloj, h = R - (p.golpe ?? -9); let k = 'ok', giro = 0, v = p.mira < 0, b = 0, sx = 1;
      if (this.gana) { k = 'feliz'; b = Math.abs(Math.sin(R * 6)) * 18 * e; v = false; } else if (this.cayo) { k = 'susto'; v = false; } else if (this.si('mareada')) { k = 'mareo'; giro = Math.sin(R * 8) * .1; }
      else if (p.anda > .3) return this.camina(g, h);
      else if (h < .07) { k = 'corre'; giro = -.16 * p.mira; } else if (h < .26) { k = 'pega'; giro = .1 * p.mira; sx = 1.06; } else sx = 1 + Math.sin(R * 3) * .015;
      this.alrededor(g); this.yo(g, k, p.x, p.y + 5 * e - b, 96, { v, giro, sx }); this.barrido(g, h);
    }
    /** Camina de verdad: el cuerpo va encima y las dos piernas se turnan desde la cadera. `h` es hace cuánto pegó. */
    camina(g, h) {
      const p = this.p, e = this.e, q = 96 * e / 276, pega = h < .26, D = donde => LAMINAS_CHAT.abuela[donde], i = Juegos.util.dibujo(`${this.s.ruta}arte/abuela.webp`), a = p.paso, abre = .74 * p.anda, L = 73 * q; if (!i) return; this.alrededor(g);
      const cadera = L * Math.cos(abre * Math.sin(a)) + 3 * e * Math.abs(Math.cos(a)), y = p.y + 9 * e - cadera, pieza = (k, cx, cy, sy = 1) => { const d = D(k); g.drawImage(i, d[0], d[1], d[2], d[3], -cx * q, -cy * q * sy, d[2] * q, d[3] * q * sy); };
      g.save(); g.translate(p.x, y); g.scale(p.mira < 0 ? -1 : 1, 1); for (const [k, f, x] of [['pierna2', 3.1416, 7], ['pierna', 0, -5]]) { const s = Math.sin(a + f), sube = Math.max(0, Math.cos(a + f)) * p.anda; g.save(); g.translate(x * q, 0); g.rotate(-abre * s + sube * .22); pieza(k, 17, 36, 1 - sube * .2); g.restore(); }
      g.rotate(.05 + Math.sin(a * 2) * .035 + (pega ? .06 : 0)); if (pega) pieza('andapega', 82, 172); else pieza('anda', 81, 175); g.restore(); this.barrido(g, h);
    }
    /** Lo que lleva a los pies y a su alrededor. */
    alrededor(g) {
      const p = this.p, e = this.e; this.sombra(g, p.x, p.y, 28); if (this.si('sarten') || this.si('cafe')) { const r = 70 * e, d = g.createRadialGradient(p.x, p.y - 44 * e, 6, p.x, p.y - 44 * e, r); d.addColorStop(0, this.si('sarten') ? 'rgba(255,140,40,.6)' : 'rgba(255,230,140,.55)'); d.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = d; g.fillRect(p.x - r, p.y - 44 * e - r, r * 2, r * 2); }
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.5 * this.u; g.beginPath(); g.ellipse(p.x, p.y, 27 * e, 9 * e, 0, 0, 7); g.stroke();
    }
    barrido(g, h) {
      const p = this.p, e = this.e; if (h < .2) { const l = p.mira, a = h / .2; g.strokeStyle = `rgba(255,255,255,${.85 * (1 - a)})`; g.lineWidth = 9 * e * (1 - a); g.lineCap = 'round'; g.beginPath(); g.arc(p.x + l * 14 * e, p.y - 44 * e, 48 * e, l > 0 ? -1.4 : 1.4 + 3.14, l > 0 ? -1.4 + a * 2.6 : 4.54 - a * 2.6, l < 0); g.stroke(); }
    }
  }
  const O = {
    clave: 'zombis', ref: 'ok', renglones: true, columnas: ['PLANTAS', 'ZOMBIS'], rotulo: 'ZOMBIS QUE FALTAN', unidad: ['zombi', 'zombis'], simple: 'zombi', simpleBien: 'tomate', poco: 1, tituloMio: 'Sembrar o mandar zombis', premioIcono: 'feliz',
    mundos: [{ clave: 'jardin', nombre: 'Jardín de la abuela', pide: 1 }, { clave: 'rancho', nombre: 'El rancho', pide: 1.5 }, { clave: 'nieve', nombre: 'Cabaña nevada', pide: 2 }, { clave: 'playa', nombre: 'Casa de playa', pide: 2.5 }, { clave: 'pantano', nombre: 'Pantano neblinoso', pide: 3 }],
    bien: ['tomate', 'cala', 'boxeo', 'pica', 'dorada'], eventos: EVENTOS, dibujos: { tomate: 'tira1', cala: 'calabaza', boxeo: 'pega5', pica: 'menta', dorada: 'sarten', zombi: 'p1', cocinero: 'p4', gordo: 'p3', jefe: 'p5' }, dura: { sarten: 12, rapidos: 12, cafe: 12, manos: 12, niebla: 10, fiesta: 14, luna: 14, sol: 12 },
    opciones: [[1, 'Sembrar'], [2, 'Mandar zombis']], si: /^(1|ayuda|ayudo|abuela|defiende|planta|sembrar|siembra)$/, no: /^(2|zombi|zombis|ataca|ataque)$/, logro: t => `¡Defendió: ${t.nombre}!`, dica: 'Pelea sola. Arrastra para llevarla tú',
    mando: 'Lleva a la abuela con el dedo: pega sola al que tenga cerca. Para sembrar, toca una planta y luego un cuadro; si no tocas ninguna, el jardín se siembra solo.', ajustes: [['meta', 'Cuántos zombis hay al empezar', n => `${miles(n)} zombis`], ['puerta', 'Qué tanto aguanta la puerta', n => n ? miles(n) : 'nunca se rompe'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['feliz', 'Cómo se gana', 'El número son los zombis que faltan. Vienen por cinco carriles hacia la casa. Al llegar a cero suma una victoria y pasa a otra casa.'], ...Object.values(PLANTAS).map(p => [p.i, `${p.nombre}: ${p.cuesta} soles`, `En su carril ${p.da}.`]), ...(v.puerta ? [['susto', 'Si rompen la puerta', 'Empieza otra vez esa casa y vuelven los zombis que ya había tumbado.']] : []), ['escudo', 'Escribe 1 o 2', 'Con 1 siembran una flor y sus regalos traen plantas que tumban zombis; con 2 mandan dos zombis y sus regalos mandan más.']],
  };
  Juegos.registrar('zombis', {
    titulo: 'Defiende la casa', musica: 'zombis', Juego: Zombis, pixeles: 9e5, icono: iconos('zombis'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { tomate: 'Siembra: tomatera', cala: 'Siembra: calabazas', boxeo: 'Siembra: cactus boxeadores', pica: 'Siembra: mentas de hielo', dorada: 'Siembra: tomateras y sartén de fuego', zombi: 'Manda: zombis con su nombre', cocinero: 'Manda: zombis cocineros', gordo: 'Manda: zombis grandotes', jefe: 'Manda: rey zombi con su horda' }, dibujos: O.dibujos,
      premios: [['tomate', 1, 1], ['zombi', 1, 1], ['cala', 10, 10], ['cocinero', 10, 10], ['boxeo', 30, 30], ['gordo', 30, 30], ['pica', 100, 100], ['zombi', 100, 100], ['dorada', 500, 500], ['jefe', 500, 500]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'zombis' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Zombis al empezar', v: 80, min: 5, max: 100000, unidad: 'zombis' }, { k: 'puerta', nombre: 'Aguante de la puerta', v: 25, min: 0, max: 500, unidad: 'normal: 25 (0, nunca se rompe)' }, { k: 'velocidad', nombre: 'Rapidez de la abuela', v: 210, min: 80, max: 600, unidad: 'normal: 210' }, { k: 'alcance', nombre: 'Alcance de la sartén', v: 62, min: 30, max: 200, unidad: 'normal: 62' }, { k: 'rapidez', nombre: 'Rapidez de los zombis', v: 100, min: 20, max: 400, unidad: 'normal: 100' }, { k: 'ritmo', nombre: 'Cada cuánto sale un zombi', v: 9, min: 1, max: 100, unidad: 'décimas de segundo' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
