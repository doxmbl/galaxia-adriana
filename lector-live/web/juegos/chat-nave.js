'use strict';
/* Nave estelar: Vera vuela con el dedo y dispara sola. Las oleadas entran formadas, se balancean y se lanzan en picada; los cristales mejoran el arma. El chat manda aliadas, misiles o jefes con su nombre. */
(() => {
  const { tope, azar } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, VICTORIAS } = JuegoChat;
  const EVENTOS = tabla([
    ['turbo', 'turbo', 'Turbo', 'Vuela y dispara más rápido durante 10 segundos.', 5, 1], ['baba', 'moco', 'Baba espacial', 'La nave se pone pesada 7 segundos.', 5],
    ['cristales', 'cristal', 'Lluvia de cristales', 'Seis cristales para mejorar el arma.', 10, 1], ['asteroides', 'asteroide', 'Asteroides', 'Ocho rocas de lado a lado.', 10],
    ['satelites', 'satelite', 'Dos satélites', 'Giran a su lado y disparan 14 segundos.', 20, 1], ['cohetes', 'cohete', 'Cinco cohetes', 'La persiguen hasta chocar.', 20],
    ['corazon', 'corazon', 'Escudo', 'Aguanta el próximo golpe y recupera una vida.', 30, 1], ['tormenta', 'tormenta', 'Tormenta solar', 'Dispara a la mitad durante 10 segundos.', 30],
    ['hielo', 'hielo', 'Congela a todos', 'Los invasores casi no se mueven 7 segundos.', 50, 1], ['prisa', 'rayo', 'Con prisa', 'Los invasores van más rápido 10 segundos.', 50],
    ['aliadas', 'aliada', 'Dos aliadas', 'Vuelan a su lado y disparan 14 segundos.', 99, 1], ['reves', 'preocupa', 'Al revés', 'Izquierda es derecha durante 12 segundos.', 99],
    ['laser', 'plasma', 'Rayo continuo', 'Atraviesa todo durante 8 segundos.', 199, 1], ['hoyo', 'hoyo', 'Hoyo negro', 'La jala durante 9 segundos.', 199],
    ['oro', 'naveoro', 'Nave de oro', 'Nada la toca y cada invasor vale triple, 12 segundos.', 299, 1], ['nodrizas', 'nodriza', 'Dos nodrizas', 'Sueltan cohetes sin parar.', 299],
    ['bomba', 'bomba', 'Bomba estelar', 'Limpia la pantalla tres veces.', 500, 1], ['jefes', 'calavera', 'Dos jefes', 'El pulpo y la calavera al mismo tiempo.', 500],
  ]);
  /** Cada invasor: golpes que aguanta, cuánto vale, tamaño y si dispara. */
  const TIPOS = { gelatina: [1, 1, 40, 0], ojon: [1, 1, 44, 0], calamar: [2, 1, 48, 1], robot: [3, 2, 48, 1], pez: [2, 2, 46, 0], cangrejo: [4, 2, 50, 1], cohete: [1, 1, 40, 0], asteroide: [3, 1, 54, 0], meteoro: [2, 1, 44, 0], nodriza: [26, 8, 88, 0], pulpo: [80, 20, 140, 2], calavera: [95, 24, 140, 2] };
  const OLEADAS = [['gelatina', 'ojon', 'calamar'], ['ojon', 'robot', 'pez', 'calamar'], ['robot', 'cangrejo', 'pez', 'calamar'], ['gelatina', 'pez', 'calamar', 'ojon'], ['ojon', 'cangrejo', 'robot', 'pez']], COLOR = { gelatina: '#7dff8a', ojon: '#ffb05a', calamar: '#c08bff', robot: '#cfd8e6', pez: '#5ad4ff', cangrejo: '#ff7a5a', pulpo: '#b06bff', calavera: '#ff5a7a', nodriza: '#8ee6ff' };
  const NIVELES = 6, jefe = k => k === 'pulpo' || k === 'calavera';
  class Nave extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    midio(C) { const v = this.s.vista; if (!v.vertical) this.e = C.h / 330; this.W = C.w / this.e; this.H = C.h / this.e; this.borde = v.vertical ? this.W / 2 - 22 : Math.min(this.W / 2 - 96, 400); if (this.p) { this.p.x = tope(this.p.x, -this.borde, this.borde); this.p.y = tope(this.p.y, this.H * .3, this.H - 34); } }
    en(x, y) { const C = this.C; return [C.x + C.w / 2 + x * this.e, C.y + y * this.e]; }
    prepara(n, g) {
      this.faltan = n; this.golpes = g ? g.golpes || 0 : 0; this.lote = Math.max(1, Math.round(this.base / 290)); if (g && g.nivel) { this.nivel = tope(g.nivel, 1, NIVELES); this.gemas = g.gemas || 0; } else if (this.nuevo !== false) { this.nivel = 1; this.gemas = 0; } this.nuevo = undefined;
      this.p = { x: 0, y: this.H - 60, vx: 0, vy: 0, t: 0, kO: 0 }; this.inv = []; this.balas = []; this.bolas = []; this.misiles = []; this.cosas = []; this.ola = 0; this.pausa = .8; this.sale0 = 0; this.salva = 0; this.escudo = 0; this.bombas = 0; this.bombaT = 0; this.cada = 0; this.cadaM = 0; this.guiaT = 0; this.va = null; this.cara = null; this.rayoT = 0;
    }
    sigue() { this.golpes = 0; this.nuevo = false; super.sigue(); }
    escenario(k) { this.golpes = 0; this.nuevo = false; super.escenario(k); this.nuevo = undefined; }
    guardaMio() { return { golpes: this.golpes, nivel: this.nivel, gemas: this.gemas }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get pide() { return 3 + this.nivel * 2; }
    lleva() { return [this.nivel >= NIVELES ? 'Arma al máximo' : `Arma nivel ${this.nivel}`, this.victorias]; }
    get seguro() { return this.si('a_salvo') || this.si('oro') || this.gana > 0; }

    // ---------- Los invasores ----------
    /** Pone uno. `modo`: forma (llega a su lugar), cae (roca), sigue (cohete) o jefe. */
    nace(k, modo, o = {}) { if (this.inv.length > 54) return null; const T = TIPOS[k], gordo = T[0] > 20 ? (.55 + this.nivel * .16) : 1, hp = T[0] * gordo * (1 + this.duro * .12 + this.vuelta * .25), i = { k, modo, x: azar(-this.borde, this.borde), y: -60, vx: 0, vy: 0, hp, max: hp, t: 0, fase: azar(0, 6), giro: 0, dio: -9, tira: azar(1.2, 4), ...o }; this.inv.push(i); return i; }
    /** Una formación con filas parejas; entra en curva desde un lado. */
    onda0(k2, n, de) {
      const ancho = Math.min(this.borde * 2, 560), cols = Math.max(3, Math.min(n || 9, Math.floor(ancho / 62))), filas = n ? Math.ceil(n / cols) : 2 + (this.ola > 1 ? 1 : 0), l = OLEADAS[this.mundo], lado = Math.random() < .5 ? -1 : 1; let q = 0;
      for (let f = 0; f < filas; f++) { const k = k2 || l[(this.ola + f) % l.length], c = n ? Math.min(cols, n - q) : cols - (f % 2); for (let i = 0; i < c; i++, q++) this.nace(k, 'forma', { sx: (i - (c - 1) / 2) * 60, sy: 58 + f * 52 + (n ? 26 : 0), x: lado * (this.borde + 70 + i * 26), y: 40 + azar(0, 60) - f * 30, tarda: i * .09 + f * .22, de: de && q === Math.floor(c / 2) ? de : '' }); }
    }
    siguiente() { this.ola++; const n = this.ola % 4; if (n === 0) { const k = this.ola % 8 ? 'pulpo' : 'calavera'; this.nace(k, 'jefe', { x: 0, sx: 0 }); this.cartel('', k === 'pulpo' ? '¡Llegó el emperador!' : '¡La calavera!', MAL, k); this.suena('n-zombi', .5, .6, 400); } else { this.onda0(); if (n === 3) this.nace('nodriza', 'jefe', { sx: azar(-60, 60) }); } }
    golpea(i, d, x, y) {
      if (i.fin || i.y < -30) return; i.hp -= d; i.dio = this.reloj; if (i.hp > 0) { if (Math.random() < .4) { const [X, Y] = this.en(x ?? i.x, y ?? i.y); this.s.fx.chispas(X, Y, 2, ['#ffffff', '#8fe8ff'], 180 * this.e, 4); } return; } i.fin = 1;
      const T = TIPOS[i.k], [X, Y] = this.en(i.x, i.y), c = COLOR[i.k] || '#ffb43d', gordo = T[0] > 20; this.s.fx.chispas(X, Y, gordo ? 30 : 8, [c, '#ffffff', '#ffd27a'], (gordo ? 560 : 300) * this.e, gordo ? 10 : 6); this.cosas.push({ k: 'boom', x: i.x, y: i.y, r: T[2] * .75, t: 0, dura: gordo ? .6 : .32 }); this.suena(gordo ? 'p-revienta' : 'golpe2', gordo ? .7 : .16, gordo ? .6 : azar(1.2, 1.7), 70); if (gordo) this.s.fx.golpe(jefe(i.k) ? 12 : 7);
      if (!this.gana) { const n = Math.min(Math.ceil(this.faltan), this.lote * T[1] * (this.si('oro') ? 3 : 1)); this.faltan -= n; this.puntos += n; if (gordo) this.s.fx.texto(X, Y, `+${miles(n)}`, ORO, 30 * this.u); }
      if (gordo) for (let q = 0; q < (jefe(i.k) ? 6 : 3); q++) this.suelta('cristal', i.x + azar(-40, 40), i.y + azar(-20, 20)); else if (Math.random() < .13) this.suelta('cristal', i.x, i.y); else if (Math.random() < .022) this.suelta('capsula', i.x, i.y); if (i.de) this.s.avisa(`Vera venció lo de ${i.de}`);
    }
    suelta(k, x, y) { this.cosas.push({ k, x: tope(x, -this.borde, this.borde), y, t: 0, vy: -40 }); }
    junta(c) { const [x, y] = this.en(c.x, c.y); this.s.fx.chispas(x, y, 6, ['#8fe8ff', '#ffffff'], 220 * this.e, 5); if (c.k === 'capsula') { const k = alAzar(['satelites', 'laser', 'escudo']); if (k === 'escudo') this.escudo = 1; else this.durar(k, k === 'laser' ? 3.5 : 9); this.s.fx.texto(x, y - 30 * this.e, k === 'escudo' ? '¡Escudo!' : k === 'laser' ? '¡Rayo!' : '¡Satélites!', BIEN, 24 * this.u); this.suena('n-poder', .5, 1.2); return; } this.suena('e-moneda', .2, azar(1.2, 1.7), 60); this.mejora(1); }
    mejora(n) { if (this.nivel >= NIVELES) return; this.gemas += n; while (this.gemas >= this.pide && this.nivel < NIVELES) { this.gemas -= this.pide; this.nivel++; const [x, y] = this.en(this.p.x, this.p.y); this.s.fx.onda(x, y, 130 * this.e, '#8fe8ff'); this.s.fx.texto(x, y - 50 * this.e, this.nivel >= NIVELES ? '¡Arma al máximo!' : `¡Arma nivel ${this.nivel}!`, ORO, 26 * this.u); this.suena('n-poder', .5, 1.2, 200); this.mira0('rie'); } if (this.nivel >= NIVELES) this.gemas = 0; }
    mira0(k) { this.cara = { k, t: 0 }; }
    hiere(de) {
      if (this.seguro || this.p.kO > 0) return; const p = this.p, [x, y] = this.en(p.x, p.y); this.durar('a_salvo', 1.8); this.s.fx.golpe(9); if (this.escudo) { this.escudo = 0; this.s.fx.onda(x, y, 120 * this.e, '#7de3ff'); this.suena('n-poder', .5, .8); return; }
      this.s.fx.chispas(x, y, 18, ['#ff8a2d', '#ffe38f', '#ffffff'], 420 * this.e, 8); this.suena('p-revienta', .6, 1); p.kO = .55; this.mira0('grita'); this.gemas = 0; if (this.nivel > 1) { this.nivel--; this.s.fx.texto(x, y - 50 * this.e, de ? `¡Le dio ${de}!` : `Arma nivel ${this.nivel}`, MAL, 23 * this.u); }
      if (!this.v.golpes) return; this.golpes++; if (this.golpes >= this.v.golpes) { this.cartel('', 'Cayó la nave: empieza otra vez', MAL, 'rota'); const n = Math.max(this.faltan, this.base); this.prepara(n, null); this.durar('a_salvo', 3); }
    }

    // ---------- Lo que manda el chat ----------
    apoya(b, q) { if (b === 0) { this.lanzaM(2); this.s.avisa(`${q} disparó dos misiles`); } else { this.nace('cohete', 'sigue', { de: q }); this.s.avisa(`${q} mandó un cohete`); } }
    lanzaM(n) { for (let i = 0; i < n && this.misiles.length < 24; i++) this.misiles.push({ x: this.p.x + (i % 2 ? 22 : -22), y: this.p.y, vx: (i % 2 ? 1 : -1) * azar(80, 240), vy: azar(-60, 80), t: -i * .05 }); this.suena('n-salto', .3, 1.5, 120); }
    quita(k, n, quien, callado) {
      this.faltan = Math.max(0, this.faltan - n); const [x, y] = this.en(this.p.x, this.p.y); if (callado) { this.s.fx.chispas(x, y, 8, ['#7dff8a', '#ffffff'], 300 * this.e, 6); return; } this.s.fx.onda(x, y, 150 * this.e, '#7dff8a'); this.suena('n-poder', .5, 1.1, 100); if (quien) this.nombre = { t: quien, v: 0 };
      if (k === 'cristal') for (let i = 0; i < 2; i++) this.suelta('cristal', this.p.x + azar(-60, 60), this.p.y - azar(120, 190)); else if (k === 'misil') this.lanzaM(8); else if (k === 'bomba') this.bombas++; else if (k === 'canon') this.durar('laser', 6); else { this.durar('oro', 10); this.bombas++; this.s.fx.confeti(this.s.vista, 80); this.suena('gong', .6); }
    }
    premio(k, n, quien, callado) { this.faltan += n; if (callado) { this.nace('gelatina', 'cae0', {}); return; } if (jefe(k)) { this.nace(k, 'jefe', { de: quien, sx: this.inv.some(i => jefe(i.k)) ? azar(-1, 1) * this.borde * .5 : 0 }); this.suena('n-zombi', .5, .6, 400); } else this.onda0(k, { gelatina: 4, ojon: 6, cangrejo: 7 }[k] || 4, quien); }
    ev_cristales() { for (let i = 0; i < 6; i++) this.suelta('cristal', azar(-.8, .8) * this.borde, azar(-80, 60)); }
    ev_asteroides(de) { for (let i = 0; i < 8; i++) this.nace(i % 3 ? 'asteroide' : 'meteoro', 'cae', { x: (i / 7 - .5) * this.borde * 1.9 + azar(-20, 20), y: -50 - i % 4 * 70, vx: azar(-40, 40), vy: azar(120, 190), giro: azar(0, 6), de: i === 3 ? de : '' }); this.suena('roca', .5); }
    ev_cohetes(de) { for (let i = 0; i < 5; i++) this.nace('cohete', 'sigue', { x: (i / 4 - .5) * this.borde * 1.8, y: -40 - i * 26, de: i === 2 ? de : '' }); this.suena('n-salto', .5, .8); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = 1; }
    ev_hielo() { this.suena('n-agua', .6, 1.4); } ev_tormenta() { this.suena('n-rayo', .6); } ev_laser() { this.suena('laser', .6); }
    ev_hoyo() { this.agujero = { x: azar(-.6, .6) * this.borde, y: this.H * .5 }; this.suena('p-portal', .7, .7); }
    ev_oro() { this.s.fx.confeti(this.s.vista, 40); }
    ev_nodrizas(de) { for (const d of [-1, 1]) this.nace('nodriza', 'jefe', { sx: d * this.borde * .5, x: d * this.borde * .5, de: d < 0 ? de : '' }); this.suena('cuerno', .4, .8); }
    ev_bomba() { this.bombas += 3; this.s.fx.confeti(this.s.vista, 40); }
    ev_jefes(de) { this.nace('pulpo', 'jefe', { sx: -this.borde * .48, x: -this.borde * .48, de }); this.nace('calavera', 'jefe', { sx: this.borde * .48, x: this.borde * .48 }); this.suena('n-zombi', .7, .6); this.s.fx.golpe(9); }
    termina() { for (const i of this.inv) { const [x, y] = this.en(i.x, i.y); if (i.y > -30) this.s.fx.chispas(x, y, 8, [COLOR[i.k] || '#ffb43d', '#ffffff'], 340 * this.e, 7); } this.inv = []; this.bolas = []; this.agujero = null; this.p.kO = 0; this.mira0('saluda'); }

    // ---------- Cada instante ----------
    juega(dt) {
      const p = this.p, R = this.reloj, W = this.borde, H = this.H, frio = this.si('hielo') ? .1 : this.si('prisa') ? 1.55 : 1, dE = dt * frio * this.v.velocidad / 100; p.t += dt; p.kO = Math.max(0, p.kO - dt); if (this.nombre && (this.nombre.v += dt) > 2.4) this.nombre = null; if (this.cara && (this.cara.t += dt) > 1.6) this.cara = null;
      // La nave va un poco arriba del dedo, para que no la tape.
      let va = null; const f = this.flechas; if (this.gana) va = [0, this.H * .55]; else if (f) va = [p.x + f.x * 160, p.y + f.y * 160]; else if (this.dedo) { const C = this.C; va = [(this.dedo.x - C.x - C.w / 2) / this.e, (this.dedo.y - C.y) / this.e - 62]; } else if (this.solo) va = this.guia(dt); if (va && this.si('reves') && !this.solo && !this.gana) va = f ? [p.x - f.x * 160, va[1]] : [-va[0], va[1]];
      const V = this.v.mueve * (this.si('baba') ? .4 : 1) * (this.si('turbo') ? 1.35 : 1), q = [0, 0]; if (va) { const x = tope(va[0], -W, W) - p.x, y = tope(va[1], H * .3, H - 34) - p.y, d = Math.hypot(x, y) || 1, m = Math.min(V, d * 13); q[0] = x / d * m; q[1] = y / d * m; }
      if (this.si('hoyo') && this.agujero) { const a = this.agujero, x = a.x - p.x, y = a.y - p.y, d = Math.hypot(x, y) || 1, m = 210 * tope(1.4 - d / 420, .25, 1); q[0] += x / d * m; q[1] += y / d * m; if (d < 34) this.hiere(''); } const z = Math.min(1, dt * 18); p.vx += (q[0] - p.vx) * z; p.vy += (q[1] - p.vy) * z; p.x = tope(p.x + p.vx * dt, -W, W); p.y = tope(p.y + p.vy * dt, H * .3, H - 34);
      if (!this.gana) { this.dispara(dt); if (!this.inv.some(i => !i.de && i.modo !== 'cae' && i.modo !== 'sigue') || this.inv.length < 3) { if ((this.pausa -= dt) <= 0) { this.pausa = .7; this.siguiente(); } } }
      if (this.bombas && (this.bombaT -= dt) <= 0) { this.bombas--; this.bombaT = .9; const [x, y] = this.en(0, H * .4); this.s.fx.onda(x, y, 460 * this.e, '#ffffff'); this.s.fx.golpe(13); this.suena('p-revienta', .8, .6); this.blanco = R; this.bolas = []; for (const i of [...this.inv]) this.golpea(i, TIPOS[i.k][0] > 20 ? 30 : 12); }
      this.vuelan(dt); this.invaden(dE, dt); this.recoge(dt);
      if (this.gana && Math.random() < dt * 4) { const [x, y] = this.en(azar(-W, W), azar(20, H * .6)); this.s.fx.chispas(x, y, 14, ['#ffc53d', '#8fe8ff', '#ff8ad0', '#ffffff'], 360 * this.e, 7); }
    }
    dispara(dt) {
      const p = this.p, n = this.nivel, cada = (n > 3 ? .15 : .19) / (this.si('turbo') ? 1.6 : 1) * (this.si('tormenta') ? 2 : 1), pon = (x, y, a) => this.balas.push({ x, y, vx: Math.sin(a) * 720, vy: -Math.cos(a) * 720 }); if (p.kO > 0) return;
      if (this.si('laser')) { this.rayoT -= dt; if (this.rayoT <= 0) { this.rayoT = .07; this.suena('laser', .12, 1.5, 420); for (const i of [...this.inv]) if (i.y < p.y && Math.abs(i.x - p.x) < 20 + TIPOS[i.k][2] && this.bulto(i).some((x, k, l) => k % 3 === 0 && Math.abs(x - p.x) < l[k + 2] + 13)) this.golpea(i, 2.4, p.x, i.y + 10); } }
      if ((this.cada -= dt) <= 0) { this.cada = cada; const y = p.y - 26; if (n === 1) pon(p.x, y, 0); else if (n === 2) { pon(p.x - 9, y, 0); pon(p.x + 9, y, 0); } else { pon(p.x, y - 6, 0); for (const d of [-1, 1]) { pon(p.x + d * 12, y, d * .07); if (n > 4) pon(p.x + d * 18, y + 6, d * .2); } } this.suena('golpe6', .05, 2, 150); this.salva++; const s = this.salva; if (this.si('aliadas') && s % 2 === 0) for (const d of [-1, 1]) { pon(p.x + d * 64, p.y - 8, 0); pon(p.x + d * 64, p.y + 8, d * .1); } if (this.si('satelites') && s % 2) for (const [x, y] of this.lunas()) pon(x, y, 0); }
      if (n >= NIVELES && (this.cadaM -= dt) <= 0) { this.cadaM = 1.3; this.lanzaM(2); }
    }
    lunas() { return [0, Math.PI].map(a => [this.p.x + Math.cos(this.reloj * 3 + a) * 52, this.p.y + Math.sin(this.reloj * 3 + a) * 34]); }
    vuelan(dt) {
      for (const b of this.balas) { b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < -30 || Math.abs(b.x) > this.W / 2 + 20) { b.fin = 1; continue; } for (const i of this.inv) { if (i.fin) continue; const r = TIPOS[i.k][2] * .75 + 8; if (Math.abs(b.x - i.x) < r && Math.abs(b.y - i.y) < r && this.chocan([b.x, b.y, 5, b.x, b.y + 8, 5], this.bulto(i))) { b.fin = 1; this.golpea(i, 1, b.x, b.y); break; } } } this.balas = this.balas.filter(b => !b.fin);
      for (const m of this.misiles) { m.t += dt; if (m.t < 0) continue; if (!m.o || m.o.fin) m.o = this.inv.filter(i => !i.fin && i.y > 0).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0]; const x = m.o ? m.o.x - m.x : 0, y = m.o ? m.o.y - m.y : -100, d = Math.hypot(x, y) || 1, k = Math.min(1, dt * (3 + m.t * 5)); m.vx += (x / d * 520 - m.vx) * k; m.vy += (y / d * 520 - m.vy) * k; m.x += m.vx * dt; m.y += m.vy * dt; if (m.o && d < TIPOS[m.o.k][2] * .5 + 8) { m.fin = 1; const [X, Y] = this.en(m.x, m.y); this.s.fx.chispas(X, Y, 8, ['#ff8a2d', '#ffe38f'], 300 * this.e, 6); this.golpea(m.o, 6); } if (m.t > 4 || m.y < -60) m.fin = 1; } this.misiles = this.misiles.filter(m => !m.fin);
    }
    /** Hacia dónde está girado un invasor, igual al dibujarlo que al tocarlo. */
    ladea(i) { return i.modo === 'sigue' || i.modo === 'cae' ? i.giro : i.modo === 'pica' ? Math.sin(i.t * 5) * .3 : Math.sin(this.reloj * 2 + i.fase) * .07; }
    bulto(i) { return this.cuerpo(i.k, i.x, i.y, TIPOS[i.k][2], { medio: true, giro: this.ladea(i) }); }
    /** La nave: solo su casco, no la orilla de las alas. Así esquivar por poquito sí cuenta. */
    get casco() { const p = this.p; return this.cuerpo(this.si('oro') ? 'naveoro' : 'nave', p.x, p.y, 68, { medio: true, giro: tope(p.vx / 2600, -.16, .16), justo: .74 }); }
    tira(i, a, v = 165, k = 'bola') { if (this.bolas.length < 60) this.bolas.push({ x: i.x, y: i.y + TIPOS[i.k][2] * .3, vx: Math.sin(a) * v, vy: Math.cos(a) * v, k, de: i.de }); }
    invaden(dE, dt) {
      const p = this.p, H = this.H, R = this.reloj, W = this.borde, viva = !this.gana, casco = this.casco; let pican = 0; for (const i of this.inv) if (i.modo === 'pica') pican++;
      for (const i of this.inv) {
        i.t += dE; const T = TIPOS[i.k];
        if (i.modo === 'forma') { if (i.t < (i.tarda || 0)) continue; const u = i.t - (i.tarda || 0), gx = Math.sin(i.t * .8) * Math.max(0, W - Math.abs(i.sx) - 10) * .32, gy = Math.sin(i.t * .5) * 14 + Math.min(H * .16, i.t * 3), k = 1 - Math.exp(-dE * (1.6 + u * 1.4)); i.x += (i.sx + gx - i.x) * k; i.y += (i.sy + gy - i.y) * k; if (u > 2.2 && viva && pican < 2 + Math.round(this.duro) + (this.inv.length > 24 ? 2 : 0) && Math.random() < dE * (i.k === 'pez' ? .2 : .055)) { i.modo = 'pica'; i.t = 0; pican++; this.suena('n-salto', .12, .7, 300); } }
        else if (i.modo === 'pica') { const s = Math.sign(p.x - i.x); i.vx += (s * 90 - i.vx) * Math.min(1, dE * 1.6); i.x = tope(i.x + (i.vx + Math.sin(i.t * 5) * 90) * dE, -W - 10, W + 10); i.y += (120 + Math.min(110, i.t * 90)) * dE; if (i.y > H + 60) { i.y = -50; i.modo = 'forma'; i.t = 0; i.tarda = 0; } }
        else if (i.modo === 'cae0') { i.y += 90 * dE; i.x += Math.sin(i.t * 3) * 60 * dE; if (i.y > H + 50) i.y = -50; }
        else if (i.modo === 'cae') { i.x += i.vx * dE; i.y += i.vy * dE; i.giro += dE * 1.6; if (i.y > H + 90) i.fin = 1; }
        else if (i.modo === 'sigue') { const x = p.x - i.x, y = p.y - i.y, d = Math.hypot(x, y) || 1, k = Math.min(1, dE * 2.2); i.vx += (x / d * 215 - i.vx) * k; i.vy += (y / d * 215 - i.vy) * k; if (i.t > 5) i.vy = 260; i.x += i.vx * dE; i.y += i.vy * dE; i.giro = Math.atan2(-i.vx, i.vy); if (i.y > H + 60) i.fin = 1; }
        else { const alto = jefe(i.k) ? 96 : 66; i.x += (tope((i.sx || 0) + Math.sin(i.t * .7 + i.fase) * W * .3, -W + 30, W - 30) - i.x) * Math.min(1, dE * 1.8); i.y += (alto + Math.sin(i.t * 1.4) * 12 - i.y) * Math.min(1, dE * 1.6); }
        // Dispara apuntando; los jefes abren abanico y la nodriza suelta cohetes.
        if (viva && i.y > 0 && i.y < H * .7 && (i.tira -= dE) <= 0) { const a = Math.atan2(p.x - i.x, p.y - i.y); if (i.k === 'pulpo') { i.tira = 1.9; for (let n = -3; n <= 3; n++) this.tira(i, a * .4 + n * .27, 150); this.suena('n-lodo', .25, .8, 200); } else if (i.k === 'calavera') { i.salva = (i.salva || 0) + 1; i.tira = i.salva % 4 ? .28 : 1.8; this.tira(i, a, 235); } else if (i.k === 'nodriza') { i.tira = 2.6; this.nace('cohete', 'sigue', { x: i.x, y: i.y + 30, vy: 80 }); } else if (T[3]) { i.tira = azar(3, 6.5) / (1 + this.duro * .15); this.tira(i, a, 160 + this.duro * 15); } else i.tira = 9; }
        if (viva && !i.fin && p.kO <= 0 && Math.hypot(i.x - p.x, i.y - p.y) < T[2] + 50 && this.chocan(casco, this.bulto(i))) { if (this.si('oro')) this.golpea(i, 30); else if (!this.si('a_salvo')) { this.hiere(i.de); if (T[0] < 20) this.golpea(i, 30); } }
      }
      this.inv = this.inv.filter(i => !i.fin); for (const b of this.bolas) { b.x += b.vx * dE; b.y += b.vy * dE; if (b.y > H + 40 || b.y < -80 || Math.abs(b.x) > this.W / 2 + 40) b.fin = 1; else if (viva && Math.hypot(b.x - p.x, b.y - p.y) < 60 && this.chocan(casco, [b.x, b.y, 8])) { b.fin = 1; this.hiere(b.de); } } this.bolas = this.bolas.filter(b => !b.fin);
    }
    recoge(dt) { const p = this.p; for (const c of this.cosas) { c.t += dt; if (c.k === 'boom') { if (c.t > c.dura) c.fin = 1; continue; } const x = p.x - c.x, y = p.y - c.y, d = Math.hypot(x, y) || 1; c.vy = Math.min(115, c.vy + 160 * dt); c.y += c.vy * dt; if (d < 105 && !this.gana) { c.x += x / d * 330 * dt; c.y += y / d * 330 * dt; } if (d < 30) { c.fin = 1; this.junta(c); } else if (c.y > this.H + 40) c.fin = 1; } this.cosas = this.cosas.filter(c => !c.fin); }
    /** Vuela sola: prueba varios lugares y va al que tiene un blanco enfrente y menos peligro cerca. */
    guia(dt) {
      if ((this.guiaT -= dt) > 0 && this.va) return this.va; this.guiaT = .09; const p = this.p, H = this.H, W = this.borde; let mejor = null, m = 1e9; const cristal = this.cosas.filter(c => c.k !== 'boom' && c.y > 60).sort((a, b) => b.y - a.y)[0], blanco = this.inv.filter(i => i.y > -10 && i.y < H - 110).sort((a, b) => (b.y - a.y) * 1.2 + Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      for (let n = 0; n < 22; n++) { const x = tope(p.x + ((n % 11) - 5) * 34, -W, W), y = n < 11 ? H - 58 : H - 118; let c = Math.abs(x - p.x) * .12 + (n < 11 ? 0 : 12); if (blanco) c += Math.min(160, Math.abs(blanco.x - x)) * .55; if (cristal) c += Math.min(200, Math.hypot(cristal.x - x, cristal.y - y)) * .3; const mira = (X, Y, vx, vy, r) => { for (let t = 0; t < .8; t += .16) { const d = Math.hypot(X + vx * t - x, Y + vy * t - y); if (d < r) c += (r - d) * (3.2 - t * 2); } }; for (const b of this.bolas) if (b.y > H * .35) mira(b.x, b.y, b.vx, b.vy, 52); for (const i of this.inv) if (i.y > H * .35) mira(i.x, i.y, i.vx, i.modo === 'pica' ? 190 : i.vy, 40 + TIPOS[i.k][2] * .6); if (this.si('hoyo') && this.agujero) mira(this.agujero.x, this.agujero.y, 0, 0, 120); if (c < m) { m = c; mejor = [x, y]; } } return this.va = mejor;
    }

    // ---------- Dibujo ----------
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, i0 = this.fondo(), k = 1.14, W = v.ancho * k, H = v.alto * k; this.cubre(g, i0, v.x - (W - v.ancho) / 2 + Math.sin(R * .07) * v.ancho * .05 - p.x * e * .02, v.y - (H - v.alto) * (.5 + .5 * Math.cos(R * .05)), W, H);
      // Las estrellas pasan a tres velocidades: así se siente que avanza.
      const pasa = this.gana || this.si('turbo') ? 3 : 1; this.corre = (this.corre || 0) + pasa * .016; for (let c = 0; c < 3; c++) { g.fillStyle = ['rgba(255,255,255,.35)', 'rgba(200,225,255,.55)', 'rgba(255,255,255,.85)'][c]; const vel = (26 + c * 48) * u, t = (1 + c * .6) * u; g.beginPath(); for (let n = c; n < 66; n += 3) { const x = v.x + (n * 97.3 * u) % v.ancho, y = v.y + ((n * 151.7 * u + this.corre * vel) % v.alto); g.rect(x, y, t, t * (1 + pasa * c)); } g.fill(); }
      if (this.si('hoyo') && this.agujero) { const [x, y] = this.en(this.agujero.x, this.agujero.y), q = g.createRadialGradient(x, y, 10 * e, x, y, 130 * e); q.addColorStop(0, 'rgba(20,0,40,.8)'); q.addColorStop(1, 'rgba(20,0,40,0)'); g.fillStyle = q; g.fillRect(x - 130 * e, y - 130 * e, 260 * e, 260 * e); this.pon(g, 'hoyo', x, y, 140 + Math.sin(R * 5) * 8, { medio: true, giro: -R * 2.4 }); }
      for (const c of this.cosas) { const [x, y] = this.en(c.x, c.y); if (c.k === 'boom') { const q = c.t / c.dura; g.globalAlpha = 1 - q; g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(x, y, c.r * (.35 + q * .5) * e, 0, 7); g.fill(); g.strokeStyle = '#ff9a3d'; g.lineWidth = 7 * (1 - q) * e; g.beginPath(); g.arc(x, y, c.r * (.5 + q * .9) * e, 0, 7); g.stroke(); g.globalAlpha = 1; } else this.pon(g, c.k, x, y, 30 + Math.sin(R * 7 + c.x) * 2, { medio: true, giro: Math.sin(R * 3 + c.x) * .25 }); }
      this.pintaRayos(g, v); for (const i of this.inv) if (!jefe(i.k)) this.pintaInvasor(g, L, i); for (const i of this.inv) if (jefe(i.k)) this.pintaInvasor(g, L, i);
      for (const m of this.misiles) if (m.t >= 0) { const [x, y] = this.en(m.x, m.y); this.pon(g, 'misil', x, y, 30, { medio: true, giro: Math.atan2(m.vx, -m.vy) }); } for (const b of this.bolas) { const [x, y] = this.en(b.x, b.y); this.pon(g, 'bola', x, y, 25, { medio: true, giro: R * 4 }); }
      this.pintaNave(g); if (this.si('tormenta')) { g.fillStyle = `rgba(255,170,60,${.07 + .05 * Math.sin(R * 13)})`; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); } if (this.si('hielo')) { g.fillStyle = 'rgba(120,205,255,.13)'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); } const b = 1 - (R - (this.blanco || -9)) / .4; if (b > 0) { g.fillStyle = `rgba(255,255,255,${b * .55})`; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
      if (this.nombre) { const n = this.nombre; g.globalAlpha = tope(Math.min(n.v * 6, (2.4 - n.v) * 2), 0, 1); this.dice(g, L, n.t, ...this.en(p.x, p.y + 44), 17, BIEN); g.globalAlpha = 1; }
      if (this.cara) { const c = this.cara, x = v.x + (v.vertical ? 44 : 150) * u, y = C.y + C.h - 44 * u, s = tope(Math.min(c.t * 7, (1.6 - c.t) * 7), 0, 1); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = 'rgba(12,20,48,.82)'; g.strokeStyle = c.k === 'grita' ? MAL : '#8fe8ff'; g.lineWidth = 3 * u; g.beginPath(); g.arc(0, 0, 33 * u, 0, 7); g.fill(); g.stroke(); this.pon(g, c.k, 0, 0, 56 * u / e, { medio: true }); g.restore(); }
      const d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(6,8,24,.7)'); d.addColorStop(1, 'rgba(6,8,24,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u);
    }
    pintaRayos(g, v) {
      const e = this.e, p = this.p; if (this.balas.length) { g.lineCap = 'round'; g.beginPath(); for (const b of this.balas) { const [x, y] = this.en(b.x, b.y); g.moveTo(x, y); g.lineTo(x - b.vx * .026 * e, y - b.vy * .026 * e); } g.strokeStyle = this.si('oro') ? 'rgba(255,190,60,.75)' : 'rgba(64,170,255,.75)'; g.lineWidth = 8 * e; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 3 * e; g.stroke(); }
      if (this.si('laser') && p.kO <= 0) { const [x, y] = this.en(p.x, p.y - 24), a = 1 + Math.sin(this.reloj * 50) * .14; for (const [c, w] of [['rgba(120,60,255,.35)', 40], ['rgba(110,200,255,.75)', 24], ['#ffffff', 10]]) { g.fillStyle = c; g.fillRect(x - w / 2 * a * e, v.y - 40, w * a * e, y - v.y + 40); } g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 13 * a * e, 0, 7); g.fill(); }
    }
    pintaInvasor(g, L, i) {
      const R = this.reloj, e = this.e, T = TIPOS[i.k], [x, y] = this.en(i.x, i.y), roca = i.k === 'asteroide' || i.k === 'meteoro', vivo = !roca && this.vivo(i.k), dos = !roca && !vivo && Math.floor(R * 4 + i.fase) % 2, gordo = T[0] > 20; let h = T[2]; if (R - i.dio < .07) h *= 1.1; const giro = this.ladea(i), mueve = vivo ? { paso: this.si('hielo') ? 0 : R * (i.modo === 'pica' ? 1.7 : .8) + i.fase / 6.28, modo: /cangrejo|robot/.test(i.k) ? 'anda' : 'nada' } : { cuerpo: 1 };
      if (gordo) { g.fillStyle = i.k === 'nodriza' ? 'rgba(120,220,255,.16)' : 'rgba(200,90,255,.17)'; g.beginPath(); g.arc(x, y, h * (.62 + Math.sin(R * 3) * .03) * e, 0, 7); g.fill(); } this.pon(g, i.k + (dos ? '2' : ''), x, y, h, { medio: true, giro, ...mueve }); if (R - i.dio < .06) { g.globalCompositeOperation = 'lighter'; this.pon(g, i.k + (dos ? '2' : ''), x, y, h, { medio: true, giro, al: .6, ...mueve }); g.globalCompositeOperation = 'source-over'; }
      if (this.si('hielo') && !roca) { g.fillStyle = 'rgba(170,228,255,.32)'; g.beginPath(); g.arc(x, y, h * .5 * e, 0, 7); g.fill(); } if (gordo) { const w = (jefe(i.k) ? 110 : 70) * e, Y = y + h * .56 * e; g.fillStyle = 'rgba(8,8,24,.75)'; g.fillRect(x - w / 2 - 2 * e, Y - 2 * e, w + 4 * e, 10 * e); g.fillStyle = MAL; g.fillRect(x - w / 2, Y, w * tope(i.hp / i.max, 0, 1), 6 * e); } this.dice(g, L, i.de, x, y - (h * .5 + 12) * e, jefe(i.k) ? 18 : 15, '#ffd0a0');
    }
    pintaNave(g) {
      const p = this.p, R = this.reloj, e = this.e, [x, y] = this.en(p.x, p.y), oro = this.si('oro'); if (oro) { const q = g.createRadialGradient(x, y, 6 * e, x, y, 80 * e); q.addColorStop(0, 'rgba(255,206,80,.7)'); q.addColorStop(1, 'rgba(255,206,80,0)'); g.fillStyle = q; g.fillRect(x - 80 * e, y - 80 * e, 160 * e, 160 * e); }
      if (this.si('aliadas')) for (const d of [-1, 1]) { const [X, Y] = this.en(p.x + d * 64, p.y + 10 + Math.sin(R * 5 + d) * 4); this.fuego(g, X, Y + 16 * e, .6); this.pon(g, 'aliada', X, Y, 40, { medio: true }); } if (this.si('satelites')) for (const [a, b] of this.lunas()) this.pon(g, 'satelite', ...this.en(a, b), 27, { medio: true, giro: Math.sin(R * 3) * .3 });
      if (this.si('a_salvo') && !oro && !this.gana && Math.floor(R * 14) % 2) return; const k = p.kO > 0 ? 'rota' : oro ? 'naveoro' : p.vx < -130 ? 'izq' : p.vx > 130 ? 'der' : 'nave'; this.fuego(g, x, y + 27 * e, (this.si('turbo') ? 1.7 : 1) * (p.vy < -60 ? 1.3 : 1)); this.pon(g, k, x, y, 68, { medio: true, cuerpo: 1, giro: p.kO > 0 ? Math.sin(p.kO * 18) * .35 : tope(p.vx / 2600, -.16, .16) });
      if (this.si('baba')) this.pon(g, 'moco', x, y, 58, { medio: true, al: .8 }); if (this.escudo) this.pon(g, 'escudo', x, y, 98 + Math.sin(R * 4) * 4, { medio: true, al: .55 });
      if (this.nivel < NIVELES && !this.gana) { const w = 44 * e; g.fillStyle = 'rgba(8,10,30,.6)'; g.fillRect(x - w / 2, y + 42 * e, w, 5 * e); g.fillStyle = '#8fe8ff'; g.fillRect(x - w / 2, y + 42 * e, w * Math.min(1, this.gemas / this.pide), 5 * e); }
    }
    fuego(g, x, y, s) { const e = this.e * s, h = (20 + Math.sin(this.reloj * 46) * 6) * e; for (const [c, w, a] of [['rgba(255,120,30,.85)', 8, 1], ['#ffe38f', 4.4, .65]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - w * e, y); g.quadraticCurveTo(x - w * .6 * e, y + h * a * .6, x, y + h * a); g.quadraticCurveTo(x + w * .6 * e, y + h * a * .6, x + w * e, y); g.fill(); } }
  }
  const O = {
    clave: 'nave', ref: 'nave', renglones: true, columnas: ['DEFENDER', 'INVADIR'], unidad: ['invasor', 'invasores'], simple: 'gelatina', simpleBien: 'cristal', poco: 5, tituloMio: 'Defender o invadir', premioIcono: 'trofeo',
    mundos: [{ clave: 'nebulosa', nombre: 'Nebulosa rosa', pide: 1 }, { clave: 'asteroides', nombre: 'Campo de asteroides', pide: 1.5 }, { clave: 'sol', nombre: 'Junto al sol', pide: 2 }, { clave: 'aurora', nombre: 'Planeta de la aurora', pide: 2.5 }, { clave: 'galaxia', nombre: 'Centro de la galaxia', pide: 3 }],
    eventos: EVENTOS, bien: ['cristal', 'misil', 'bomba', 'canon', 'naveoro'], dibujos: { cristal: 'cristal', misil: 'misil', bomba: 'bomba', canon: 'canon', naveoro: 'naveoro', gelatina: 'gelatina', ojon: 'ojon', cangrejo: 'cangrejo', pulpo: 'pulpo', calavera: 'calavera' }, dura: { turbo: 10, baba: 7, satelites: 14, tormenta: 10, hielo: 7, prisa: 10, aliadas: 14, reves: 12, laser: 8, hoyo: 9, oro: 12 },
    opciones: [[1, 'Ayudar a Vera'], [2, 'Invadir']], si: /^(1|ayuda|ayudo|vera|nave|defiende)$/, no: /^(2|invade|invadir|invasor|ataca|ataco)$/, logro: t => `¡Galaxia a salvo! ${t.nombre}`, dica: 'Vuela sola. Arrastra para llevarla tú',
    mando: 'La nave va un poco arriba de tu dedo y dispara sola. En computadora, con las flechas.', ajustes: [['meta', 'Invasores por derrotar', n => miles(n)], ['golpes', 'Empieza el mundo otra vez con', n => n ? `${n} ${n === 1 ? 'golpe' : 'golpes'}` : 'ninguno, siempre sigue'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['trofeo', 'Cómo se gana', 'Vera derriba a todos los invasores que faltan. Los más duros valen por varios.'], ['cristal', 'El arma', 'Junta cristales y dispara mejor: seis niveles, hasta lanzar misiles. Un golpe le baja un nivel.'], ['pulpo', 'Los jefes', 'Cada cuatro oleadas llega un jefe. Su barra roja dice cuánto le queda y suelta muchos cristales.'], ['rota', 'Los golpes', v.golpes ? `Con ${v.golpes} ${v.golpes === 1 ? 'golpe' : 'golpes'} empieza el mundo otra vez.` : 'Un golpe la deja sin disparar un momento, pero la partida sigue.'], ['gelatina', 'Escribe 1 o 2', 'Con 1 disparan misiles y sus regalos defienden; con 2 mandan un cohete con su nombre y sus regalos traen invasores.']],
  };
  Juegos.registrar('nave', {
    titulo: 'Nave estelar', musica: 'nave', Juego: Nave, pixeles: 9e5, icono: iconos('nave'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { cristal: 'Defiende: cristales', misil: 'Defiende: misiles', bomba: 'Defiende: bomba', canon: 'Defiende: cañón', naveoro: 'Defiende: nave de oro', gelatina: 'Invade: gelatinas', ojon: 'Invade: ojones', cangrejo: 'Invade: cangrejos', pulpo: 'Invade: pulpo emperador', calavera: 'Invade: calavera' }, dibujos: O.dibujos,
      premios: [['cristal', 1, 5], ['gelatina', 1, 5], ['misil', 10, 30], ['ojon', 10, 30], ['bomba', 30, 100], ['cangrejo', 30, 100], ['canon', 100, 300], ['pulpo', 100, 300], ['naveoro', 500, 999], ['calavera', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'invasores' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Invasores por derrotar', v: 600, min: 20, max: 1000000, unidad: 'invasores' }, { k: 'golpes', nombre: 'Golpes para empezar el mundo otra vez', v: 0, min: 0, max: 100, unidad: 'golpes (0, nunca)' }, { k: 'velocidad', nombre: 'Rapidez de los invasores', v: 100, min: 40, max: 250, unidad: 'normal: 100' }, { k: 'mueve', nombre: 'Rapidez de la nave', v: 640, min: 200, max: 1200, unidad: 'normal: 640' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
