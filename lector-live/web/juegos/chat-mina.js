'use strict';
/* Topo minero: Beto cava solo hacia abajo y con el dedo se abre paso a los lados. Junta minerales, mejora el pico y esquiva la lava. El chat le presta el taladro o le echa rocas, murciélagos y barriles. */
(() => {
  const { tope, azar, rotulo, recorta, dibujo } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat, TAU = Math.PI * 2;
  const EVENTOS = tabla([
    ['monedas', 'moneda', 'Lluvia de monedas', 'Oro para mejorar el pico.', 5, 1], ['telarana', 'telarana', 'Telaraña', 'Lo deja pegado 3 segundos.', 5],
    ['pico', 'pico', 'Pico de oro', 'Rompe todo de un golpe durante 10 segundos.', 10, 1], ['gas', 'gas', 'Nube de gas', 'Cava a la mitad durante 8 segundos.', 10],
    ['dinamita', 'dinamita', 'Dinamita', 'Vuela cuatro capas de tierra.', 20, 1], ['granito', 'granito', 'Capa de granito', 'Tres capas durísimas justo abajo.', 20],
    ['corazon', 'corazon', 'Burbuja', 'Aguanta el próximo golpe y recupera una vida.', 30, 1], ['murcielagos', 'murcielago', 'Cinco murciélagos', 'Salen a buscarlo.', 30],
    ['agua', 'agua', 'Cubeta de agua', 'La lava y el granito se vuelven oro.', 50, 1], ['gusanos', 'gusano', 'Tres gusanos', 'Salen de las paredes.', 50],
    ['taladro', 'perforadora', 'Taladro', 'Baja 15 capas de un jalón.', 99, 1], ['reves', 'mareo', 'Al revés', 'Izquierda es derecha durante 12 segundos.', 99],
    ['vagoneta', 'vagoneta', 'Vagoneta de oro', 'El pico sube dos niveles.', 199, 1], ['rocas', 'roca', 'Lluvia de rocas', 'Caen rocas durante 10 segundos.', 199],
    ['casco', 'casco', 'Casco de oro', 'Nada lo lastima durante 15 segundos.', 299, 1], ['lava', 'cubeta', 'Río de lava', 'Cinco capas llenas de lava.', 299],
    ['tunel', 'trofeo', 'Túnel directo', 'Baja 45 capas con el taladro.', 500, 1], ['barriles', 'barril', 'Seis barriles', 'Caen uno tras otro y explotan.', 500],
  ]);
  /** Cada bloque: golpes que aguanta, color al romperse y oro que da. */
  const BLOQUES = { tierra: [1, '#a8703f', 0], piedra: [2, '#a3a9b3', 0], granito: [7, '#6b7684', 0], obsidiana: [2.4, '#6a4a50', 0], hielo: [1, '#b6ecff', 0], carbon: [1.4, '#4a4a55', 1], hongo: [1, '#4fe3d0', 2], fosil: [1.4, '#efe3c8', 3], oro: [2, '#ffc53d', 4], cristal: [2, '#b98aff', 4], esmeralda: [2.4, '#3fe07a', 5], diamante: [3, '#8fe0ff', 8], rubi: [3, '#ff5268', 8], cofre: [1.4, '#ffd45a', 16], lava: [1, '#ff7a2d', 0], tnt: [1, '#ff5a3d', 0] };
  /** Qué tan seguido sale cada uno en cada mina. */
  const VETAS = [{ tierra: 60, piedra: 16, granito: 3, carbon: 7, oro: 6, hongo: 4, fosil: 3, cofre: 1, tnt: 2, lava: 1.5 }, { tierra: 24, piedra: 26, hielo: 20, granito: 4, cristal: 9, esmeralda: 6, diamante: 4, cofre: 1, tnt: 2, lava: 2 }, { obsidiana: 38, piedra: 20, tierra: 12, granito: 5, rubi: 7, oro: 6, diamante: 3, cofre: 1, tnt: 3, lava: 7 }, { tierra: 32, piedra: 20, hongo: 14, esmeralda: 7, carbon: 6, fosil: 5, granito: 4, cofre: 1.5, tnt: 2, lava: 1.5 }, { piedra: 32, tierra: 14, granito: 7, oro: 13, fosil: 7, rubi: 5, diamante: 3, cofre: 2.5, tnt: 3, lava: 3.5 }];
  /** Lado de un bloque, columnas que se guardan a cada lado del centro y la caída. */
  const LADO = 56, COLS = 14, G = 1900, columna = x => Math.round(x / LADO);
  class Mina extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    /** Parado caben siete columnas; acostado, las que alcancen. Beto siempre queda a la misma altura. */
    midio(C) { const v = this.s.vista; this.e = v.vertical ? v.ancho / (7 * LADO) : Math.max(C.h / (4.4 * LADO), v.ancho / ((COLS * 2 + 1) * LADO)); this.K = Math.max(3, Math.floor((v.ancho / this.e / LADO - 1) / 2 + .02)); this.cx = C.x + C.w / 2; this.cy = C.y + C.h * (v.vertical ? .5 : .46); if (this.p) { this.p.x = tope(this.p.x, -this.K * LADO, this.K * LADO); this.hueco(this.p.x, this.p.y); } }
    en(x, y) { return [this.cx + x * this.e, this.cy + (y - this.cam) * this.e]; }
    prepara(n, g) {
      this.faltan = n; this.golpes = g ? g.golpes || 0 : 0; this.lote = Math.max(1, Math.round(this.base / 280)); if (g && g.nivel) { this.nivel = tope(g.nivel, 1, 99); this.oro = g.oro || 0; } else if (this.nuevo !== false) { this.nivel = this.v.nivel; this.oro = 0; } this.nuevo = undefined;
      this.p = { x: 0, y: 0, vx: 0, vy: 0, mira: 1, t: 0, kO: 0, pega: .5, golpe: 9, pisa: true, lado: 0 }; this.cam = 0; this.hondo = 0; this.capas = new Map(); this.males = []; this.monedas = []; this.luces = []; this.turbo = 0; this.tunel = 0; this.burbuja = 0; this.calma0 = 14; this.zape = 0; this.cada = 0; this.va = null; this.crece();
    }
    sigue() { this.golpes = 0; this.nuevo = false; super.sigue(); }
    escenario(k) { this.golpes = 0; this.nuevo = false; super.escenario(k); this.nuevo = undefined; }
    guardaMio() { return { golpes: this.golpes, nivel: this.nivel, oro: Math.round(this.oro) }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get pide() { return 14 + this.nivel * 12; }
    lleva() { return [`Pico nivel ${this.nivel}`, this.victorias]; }
    get seguro() { return this.si('a_salvo') || this.si('casco') || this.gana > 0 || this.turbo > 0 || this.tunel > 0; }

    // ---------- La tierra ----------
    /** Va haciendo capas conforme baja y olvida las de arriba. */
    crece() { const r0 = Math.floor(this.p.y / LADO); for (let r = Math.max(0, this.fin0(r0)); r < r0 + 18; r++) if (!this.capas.has(r)) this.capas.set(r, this.capa(r)); for (const r of this.capas.keys()) if (r < r0 - 14) this.capas.delete(r); }
    fin0(r) { return Math.max(0, r - 12); }
    capa(r) {
      const l = [], V = VETAS[this.mundo], k = Object.keys(V), total = k.reduce((a, b) => a + V[b], 0); for (let c = 0; c <= COLS * 2; c++) { let n = Math.random() * total, i = 0; while ((n -= V[k[i]]) > 0) i++; let q = k[i]; if (r < 7 && /lava|granito|tnt/.test(q)) q = 'tierra'; if (q === 'lava' && c && l[c - 1] && l[c - 1].k === 'lava' && Math.random() < .6) q = 'piedra'; l.push(this.bloque(q)); }
      // De vez en cuando hay una cueva con monedas.
      if (r > 5 && Math.random() < .2) { const c = Math.floor(Math.random() * (COLS * 2 - 3)), n = 2 + Math.floor(Math.random() * 3); for (let i = c; i < c + n; i++) { l[i] = null; if (Math.random() < .6) this.monedas.push({ x: (i - COLS) * LADO, y: r * LADO + 30, t: 0 }); } } return l;
    }
    bloque(k) { return { k, hp: BLOQUES[k][0], dio: -9 }; }
    hay(r, c) { if (r < 0) return false; if (Math.abs(c) > this.K) return true; const l = this.capas.get(r); return !!(l && l[c + COLS]); }
    ve(r, c) { const l = this.capas.get(r); return l && Math.abs(c) <= COLS ? l[c + COLS] : null; }
    pone(r, c, k) { const l = this.capas.get(r); if (l && Math.abs(c) <= COLS) l[c + COLS] = k && this.bloque(k); }
    /** Deja libre donde está parado: al girar la pantalla no puede quedar enterrado. */
    hueco(x, y) { const r = Math.floor((y - 12) / LADO), c = columna(x); if (this.ve(r, c)) this.pone(r, c, null); }
    rompe(r, c, callado) {
      const b = this.ve(r, c); if (!b) return; this.pone(r, c, null); const [x, y] = this.en(c * LADO, (r + .5) * LADO), d = BLOQUES[b.k], v = this.s.vista; if (y > v.y - 60 && y < v.y + v.alto + 60) { this.s.fx.chispas(x, y, d[2] > 3 ? 10 : 5, [d[1], d[1], '#ffffff'], 250 * this.e, 7); if (!callado && Math.random() < .5) this.s.fx.polvo(x, y + 10 * this.e, 2, d[1]); }
      if (d[2]) { this.gana_oro(d[2]); if (!callado || d[2] > 7) this.suena('e-moneda', .2, azar(1, 1.5), 60); if (b.k === 'cofre') { this.s.fx.texto(x, y - 20 * this.e, '¡Cofre!', ORO, 24 * this.u); for (let i = 0; i < 6; i++) this.monedas.push({ x: c * LADO + azar(-30, 30), y: r * LADO + azar(0, 40), t: 0, va: 1 }); } } if (b.k === 'tnt') this.luces.push({ k: 'mecha', r, c, t: 0, dura: .3 });
    }
    gana_oro(n) { if (this.gana) return; this.oro += n; while (this.oro >= this.pide) { this.oro -= this.pide; this.mejora(1); } }
    mejora(n) { this.nivel = Math.min(99, this.nivel + n); const [x, y] = this.en(this.p.x, this.p.y - 30); this.s.fx.onda(x, y, 120 * this.e, '#ffc53d'); this.s.fx.chispas(x, y, 14, ['#ffc53d', '#fff1a8'], 380 * this.e, 7); this.s.fx.texto(x, y - 40 * this.e, `¡Pico nivel ${this.nivel}!`, ORO, 26 * this.u); this.suena('n-poder', .5, 1.2, 200); }
    boom(x, y, r, malo, de) {
      const [X, Y] = this.en(x, y), R0 = Math.floor((y - r) / LADO), R1 = Math.floor((y + r) / LADO); for (let a = Math.max(0, R0); a <= R1; a++) for (let c = columna(x - r); c <= columna(x + r); c++) if (Math.hypot(c * LADO - x, (a + .5) * LADO - y) < r + 14) this.rompe(a, c, 1);
      this.luces.push({ k: 'boom', x, y, r, t: 0, dura: .45 }); this.s.fx.chispas(X, Y, 18, ['#ff5a2d', '#ffb43d', '#fff1a8'], 480 * this.e, 9); this.s.fx.golpe(9); this.suena('p-revienta', .7, .7, 90); if (malo && Math.hypot(this.p.x - x, this.p.y - 28 - y) < r + 10) this.hiere(de);
    }

    // ---------- Lo que manda el chat ----------
    apoya(b, q) { if (b === 0) { this.llueven(4); this.s.avisa(`${q} le tiró oro`); } else { this.suelta('roca', { de: q, x: this.p.x }); this.s.avisa(`${q} tiró una roca`); } }
    llueven(n) { for (let i = 0; i < n; i++) this.monedas.push({ x: tope(this.p.x + azar(-120, 120), -this.K * LADO, this.K * LADO), y: this.p.y - azar(60, 260), t: -i * .05, va: 1 }); }
    quita(k, n, quien, callado) {
      this.faltan = Math.max(0, this.faltan - n); if (callado) { this.llueven(2); return; } const [x, y] = this.en(this.p.x, this.p.y); this.s.fx.onda(x, y, 150 * this.e, '#7dff8a'); if (quien) this.nombre = { t: quien, v: 0 };
      if (k === 'moneda') this.llueven(5); else if (k === 'dinamita') { this.turbo += 2; this.boom(this.p.x, this.p.y + 60, 90); } else if (k === 'perforadora') this.turbo += 7; else if (k === 'vagoneta') { this.turbo += 12; this.llueven(18); } else { this.turbo += 22; this.durar('casco', 10); this.mejora(1); this.s.fx.confeti(this.s.vista, 70); this.suena('gong', .6); } this.turbo = Math.min(this.turbo, 50);
    }
    /** Estorba: el fondo queda más lejos y sale algo con el nombre de quien lo mandó. */
    premio(k, n, quien, callado) { this.faltan += n; if (callado) { this.suelta('roca', { x: this.p.x + azar(-90, 90) }); return; } if (k === 'cubeta') { this.ev_lava(quien); this.suelta('barril', { de: quien }); return; } for (let i = 0; i < ({ murcielago: 3, gusano: 2 }[k] || 1); i++) this.suelta(k, { de: i ? '' : quien, t: -i * .5 }); if (k === 'barril') this.suelta('barril', { t: -1.2 }); }
    /** Las rocas y los barriles caen por su columna; los murciélagos y los gusanos salen de los lados. */
    suelta(k, o = {}) {
      if (this.males.length > 26) return null; const p = this.p, d = Math.random() < .5 ? 1 : -1, W = (this.K + 1.5) * LADO, cae = k === 'roca' || k === 'barril'; const m = { k, x: cae ? columna(tope(o.x ?? p.x, -this.K * LADO, this.K * LADO)) * LADO : -d * W, y: cae ? 0 : p.y + azar(-60, 130), d, t: 0, vy: 0, hp: k === 'gusano' ? 2 : 1, f: azar(0, 9), ...o }; if (cae) m.x = columna(tope(m.x, -this.K * LADO, this.K * LADO)) * LADO; this.males.push(m); return m;
    }
    ev_monedas() { this.llueven(16); }
    ev_telarana() { this.suena('n-lodo', .6); this.hasta.telarana = this.reloj + 3; }
    ev_gas() { this.suena('n-ola', .5, .7); }
    ev_dinamita() { for (let i = 0; i < 4; i++) for (let c = -1; c <= 1; c++) this.rompe(Math.floor(this.p.y / LADO) + i, columna(this.p.x) + c, 1); this.boom(this.p.x, this.p.y + 90, 100); }
    ev_granito() { const r = Math.floor(this.p.y / LADO); for (let i = 2; i < 5; i++) for (let c = -COLS; c <= COLS; c++) this.pone(r + i, c, 'granito'); this.suena('roca', .6); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.burbuja = 1; }
    ev_murcielagos(de) { for (let i = 0; i < 5; i++) this.suelta('murcielago', { de: i ? '' : de, t: -i * .35 }); }
    ev_agua() { for (const l of this.capas.values()) l.forEach((b, i) => { if (b && (b.k === 'lava' || b.k === 'granito')) l[i] = this.bloque('oro'); }); const v = this.s.vista; this.s.fx.chispas(v.x + v.ancho / 2, this.cy, 30, ['#6fc8ff', '#d8f2ff', '#ffc53d'], 700 * this.e, 8); this.suena('n-agua', .7); }
    ev_gusanos(de) { for (let i = 0; i < 3; i++) this.suelta('gusano', { de: i ? '' : de, t: -i * .8, d: i % 2 ? 1 : -1, x: (i % 2 ? -1 : 1) * (this.K + 1.5) * LADO }); }
    ev_taladro() { this.tunel += 15; }
    ev_tunel() { this.tunel += 45; }
    ev_vagoneta() { this.mejora(2); this.llueven(20); }
    ev_lava() { const r = Math.floor(this.p.y / LADO); for (let i = 3; i < 8; i++) for (let c = -COLS; c <= COLS; c++) if (Math.random() < .5) this.pone(r + i, c, 'lava'); this.suena('p-revienta', .5, .6); this.s.fx.golpe(7); }
    ev_barriles(de) { for (let i = 0; i < 6; i++) this.suelta('barril', { de: i ? '' : de, t: -i * 1.1, x: this.p.x + (i % 3 - 1) * LADO }); }
    hiere(de) {
      const p = this.p; if (this.seguro || p.kO > 0) return; const [x, y] = this.en(p.x, p.y - 30);
      if (this.burbuja) { this.burbuja = 0; this.hasta.a_salvo = this.reloj + 1.8; this.suena('n-poder', .6); this.s.fx.onda(x, y, 110 * this.e, '#ff9ff0'); return; }
      if (this.v.golpes) this.golpes++; p.kO = .8; p.vy = -260; p.pisa = false; this.hasta.a_salvo = this.reloj + 2.6; this.oro = Math.max(0, this.oro - this.pide * .15); this.suena('n-cae', .7, .9); this.s.fx.golpe(11); this.s.fx.chispas(x, y, 14, ['#ff5a4d', '#ffe38f', '#ffffff'], 380 * this.e, 8); if (de) this.s.avisa(`${de} le pegó a Beto`);
      if (this.v.golpes && this.golpes >= this.v.golpes) { this.cartel('', 'Sin vidas: empieza el pozo otra vez', MAL, 'mareo'); const n = Math.max(this.faltan, this.base); this.golpes = 0; this.nuevo = undefined; this.prepara(n, null); this.p.kO = 1.6; this.hasta.a_salvo = this.reloj + 4; }
    }
    termina() { for (const m of this.males) this.adios(m); this.males = []; this.turbo = this.tunel = 0; this.p.kO = 0; }
    adios(m) { m.fin = 1; const [x, y] = this.en(m.x, m.y); this.s.fx.chispas(x, y, 7, ['#c9a6ff', '#ffffff', '#ffc53d'], 280 * this.e, 6); }

    // ---------- Cada instante ----------
    juega(dt) {
      const p = this.p, R = this.reloj, V = this.v, quieto = this.gana > 0; p.t += dt; p.pasos = (p.pasos || 0) + Math.abs(p.vx) * dt / 70; p.golpe += dt; p.kO = Math.max(0, p.kO - dt); if (this.nombre && (this.nombre.v += dt) > 2.4) this.nombre = null;
      let q = 0; if (p.kO <= 0 && !quieto && !this.si('telarana')) { const m = this.mando; if (m) { q = m.x * m.m; if (this.si('reves')) q = -q; } else if (this.solo) q = this.guia(dt); }
      if (Math.abs(q) > .3) p.mira = Math.sign(q); if ((this.turbo > 0 || this.tunel > 0) && !quieto) this.taladra(dt, q); else this.cava(dt, q, V.velocidad / 100);
      const fondo = Math.floor(p.y / LADO); if (fondo > this.hondo) { const n = fondo - this.hondo; this.hondo = fondo; for (let i = 0; i < n; i++) { if (this.turbo > 0) this.turbo--; else { if (this.tunel > 0) this.tunel--; if (!quieto) { const a = Math.min(Math.ceil(this.faltan), this.lote); this.faltan -= a; this.puntos += a; } } } }
      this.cam += (p.y - 28 - this.cam) * Math.min(1, dt * (this.turbo || this.tunel ? 14 : 7)); this.crece();
      if (!quieto) { if ((this.calma0 -= dt) <= 0) { this.calma0 = azar(7, 12) / (1 + this.duro * .25 + this.vuelta * .2); this.suelta(alAzar(['murcielago', 'roca', 'murcielago', 'gusano'])); } if (this.si('rocas') && (this.cada -= dt) <= 0) { this.cada = .55; this.suelta('roca', { x: p.x + azar(-150, 150) }); } }
      this.viven(dt); this.junta(dt); for (const l of this.luces) { l.t += dt; if (l.k === 'mecha' && l.t >= l.dura && !l.ya) { l.ya = 1; this.boom(l.c * LADO, (l.r + .5) * LADO, 84); } } this.luces = this.luces.filter(l => l.t < l.dura);
    }
    /** El taladro baja solo y abre tres columnas; con el dedo se lleva a los lados. */
    taladra(dt, q) { const p = this.p; p.kO = 0; p.pisa = false; p.vy = 240; p.x = tope(p.x + q * 230 * dt, -this.K * LADO, this.K * LADO); p.y += 700 * dt; for (const r of [Math.floor((p.y - 30) / LADO), Math.floor((p.y + 26) / LADO)]) for (let c = -1; c <= 1; c++) this.rompe(r, columna(p.x) + c, 1); this.suena('roca', .16, azar(1.2, 1.6), 130); if (Math.random() < dt * 20) this.s.fx.polvo(...this.en(p.x, p.y), 2); }
    cava(dt, q, rapido) {
      const p = this.p, quiere = Math.abs(q) > .3, W = 17; let choca = null; if (this.gana) q = 0;
      if (quiere) p.vx += (q * 165 * Math.sqrt(rapido) - p.vx) * Math.min(1, dt * 16); else { p.vx = 0; if (p.kO <= 0) p.x += (columna(p.x) * LADO - p.x) * Math.min(1, dt * 11); }
      if (p.vx) { let x = p.x + p.vx * dt; const s = Math.sign(p.vx), r = Math.floor((p.y - 12) / LADO), c = columna(x + s * W); if (this.hay(r, c)) { x = c * LADO - s * (LADO / 2 + W); choca = [r, c]; p.vx = 0; } p.x = tope(x, -this.K * LADO - 10, this.K * LADO + 10); }
      // Cae hasta el primer bloque que tenga debajo.
      p.vy = Math.min(900, p.vy + G * dt); let y = p.y + p.vy * dt; const r = Math.floor(y / LADO); p.pisa = false; if (p.vy >= 0 && p.y <= r * LADO + 1 && (this.hay(r, columna(p.x - 11)) || this.hay(r, columna(p.x + 11)))) { if (p.vy > 420) { const [a, b] = this.en(p.x, r * LADO); this.s.fx.polvo(a, b, 3); } y = r * LADO; p.vy = 0; p.pisa = true; } p.y = y; p.lado = choca ? Math.sign(choca[1] * LADO - p.x) : 0;
      if ((p.pega -= dt) > 0 || p.kO > 0 || this.gana || this.si('telarana')) return; const b = choca || !quiere && p.pisa && [r, columna(p.x)]; if (!b) return; if (Math.abs(b[1]) > this.K) return; const o = this.ve(b[0], b[1]); if (!o) return;
      p.pega = .2 / rapido * (this.si('gas') ? 2.1 : 1); p.golpe = 0; if (o.k === 'lava') { if (this.seguro) this.rompe(...b); else { this.pone(b[0], b[1], 'obsidiana'); this.hiere(''); } return; }
      o.hp -= this.si('pico') ? 9 : 1 + (this.nivel - 1) * .16; o.dio = this.reloj; if (o.hp <= 0) { this.rompe(...b); this.suena('roca', .12, azar(1.3, 1.9), 90); } else { const [X, Y] = this.en(choca ? p.x + p.lado * 24 : p.x, choca ? p.y - 24 : p.y); this.s.fx.chispas(X, Y, 3, [BLOQUES[o.k][1], '#ffffff'], 200 * this.e, 5); this.suena('golpe' + (1 + Math.floor(Math.random() * 3)), .1, azar(1.5, 1.9), 100); }
    }
    /** El cuerpo de lo que lo ataca, tal como se dibuja. */
    bulto(m) { return m.k === 'murcielago' ? this.cuerpo('murcielago', m.x, m.y, 46, { medio: true, v: m.d < 0 }) : m.k === 'gusano' ? this.cuerpo('gusano', m.x, m.y, 54, { medio: true, v: m.d > 0 }) : m.k === 'roca' ? this.cuerpo('roca', m.x, m.y, 54, { medio: true, giro: m.y / 40 }) : this.cuerpo('barril', m.x, m.y + 4, 54, { giro: m.quieto ? 0 : m.y / 90 }); }
    viven(dt) {
      const p = this.p, R = this.reloj, W = (this.K + 2) * LADO; this.zape = Math.max(0, this.zape - dt);
      for (const m of this.males) {
        if ((m.t += dt) < 0) continue; const X = p.x - m.x, Y = p.y - 26 - m.y, d = Math.hypot(X, Y) || 1;
        if (m.k === 'murcielago') { m.d = Math.sign(X) || 1; const v = 118 + this.duro * 14; m.x += (X / d * v + Math.cos(m.t * 5 + m.f) * 46) * dt; m.y += (Y / d * v + Math.sin(m.t * 6 + m.f) * 60) * dt; if (m.t > 14) m.fin = 1; }
        else if (m.k === 'gusano') { m.x += m.d * 125 * dt; m.y += tope(Y, -40, 40) * dt * .5; const r = Math.floor(m.y / LADO), c = columna(m.x + m.d * 20); if (Math.abs(c) <= this.K && this.ve(r, c)) this.rompe(r, c, 1); if (Math.abs(m.x) > W + 40) m.fin = 1; }
        else { // Avisa con una sombra arriba y luego cae por su columna, rompiendo lo que encuentre.
          if (m.t < .9) { m.y = this.cam - (this.cy - this.s.vista.y) / this.e - 60; continue; } if (m.quieto) { if ((m.quieto -= dt) <= 0) { m.fin = 1; this.boom(m.x, m.y - 20, 104, 1, m.de); } continue; } m.vy = Math.min(560, m.vy + 1100 * dt); m.y += m.vy * dt; const r = Math.floor((m.y + 22) / LADO), c = columna(m.x);
          if (this.ve(r, c)) { if (m.k === 'barril') { if (m.y > p.y - 170) { m.y = r * LADO - 4; m.quieto = 1.25; this.suena('roca', .5, 1, 100); } } else if (m.y > p.y - 60) { m.rompio = (m.rompio || 0) + 1; this.rompe(r, c, 1); m.vy *= .6; this.s.fx.golpe(3); if (m.rompio > 3) this.adios(m); } else this.rompe(r, c, 1); } if (m.y > p.y + 700) m.fin = 1;
        }
        if (m.fin || this.gana) continue;
        // Con el pico se quita de encima lo que se acerque, pero solo de uno en uno.
        if (d < 66 && this.zape <= 0 && p.kO <= 0 && (m.k === 'murcielago' || m.k === 'gusano') && !this.si('telarana')) { this.zape = this.si('pico') ? .12 : .75; p.golpe = 0; p.zas = R; p.mira = -Math.sign(X) || 1; this.suena('aire1', .3, 1.2, 80); m.hp--; m.x -= X / d * 44; m.y -= Y / d * 30; if (m.hp <= 0) this.adios(m); continue; } if (this.turbo || this.tunel || this.si('casco')) { if (d < 70 && !m.fin) this.adios(m); } else if (d < 120 && this.chocan(this.cuerpoYo(p.x, p.y + 2, 63), this.bulto(m))) { this.hiere(m.de); if (m.k !== 'gusano') this.adios(m); }
      } this.males = this.males.filter(m => !m.fin);
    }
    junta(dt) { const p = this.p; for (const c of this.monedas) { if ((c.t += dt) < 0) continue; const X = p.x - c.x, Y = p.y - 28 - c.y, d = Math.hypot(X, Y) || 1; if (c.va || d < 74) { c.va = 1; const v = 240 + c.t * 260; c.x += X / d * Math.min(d, v * dt); c.y += Y / d * Math.min(d, v * dt); } if (d < 22) { c.fin = 1; this.gana_oro(1); this.suena('e-moneda', .16, azar(1.3, 1.7), 60); } if (c.y < p.y - 800) c.fin = 1; } this.monedas = this.monedas.filter(c => !c.fin).slice(-90); }
    /** Juega solo: busca la columna con más mineral y sin lava, y se quita de donde va a caer algo. */
    guia(dt) {
      const p = this.p, c0 = columna(p.x), cae = this.males.find(m => (m.k === 'roca' || m.k === 'barril') && m.t > 0 && Math.abs(m.x - p.x) < (m.quieto ? 120 : 40) && (m.quieto || m.y < p.y)); if (cae && !this.huye && Math.random() < .9) this.huye = { c: tope(c0 + (Math.abs(c0) >= this.K ? -Math.sign(c0) : p.x >= cae.x && c0 < this.K ? 1 : -1) * (cae.quieto ? 2 : 1), -this.K, this.K), t: 1 }; if (this.huye && ((this.huye.t -= dt) <= 0 || Math.abs(p.x - this.huye.c * LADO) < 6 && !cae)) this.huye = null;
      if (this.huye) { const x = this.huye.c * LADO - p.x; return Math.abs(x) < 6 ? 0 : Math.sign(x); }
      if (!this.va || (this.va.t -= dt) <= 0) { const r = Math.floor(p.y / LADO); let mejor = -1e9, c = c0; for (let i = -2; i <= 2; i++) { const a = c0 + i; if (Math.abs(a) > this.K) continue; let s = -Math.abs(i) * 5.5 + Math.random(); for (let k = 0; k < 3; k++) { const b = this.ve(r + k, a), f = 1 - k * .28; if (!b) { s += 3 * f; continue; } s += (b.k === 'lava' ? this.seguro ? 0 : -26 : BLOQUES[b.k][2] * 1.5 - b.hp * 2.2) * f; } const lado = this.ve(r - 1, c0 + Math.sign(i)); if (i && lado && lado.k === 'lava') s -= 30; if (s > mejor) { mejor = s; c = a; } } this.va = { c, t: c === c0 ? .22 : 1.4 }; }
      const x = this.va.c * LADO - p.x; if (Math.abs(x) < 7) { this.va.t = Math.min(this.va.t, .3); return 0; } return Math.sign(x);
    }

    // ---------- Dibujo ----------
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, i = this.fondo(), S = LADO * e, halo = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }; this.halo = halo;
      if (i) { const w = Math.max(v.ancho, v.alto * .9), h = w * i.height / i.width, y0 = v.y - ((this.cam * e * .55) % (h * 2) + h * 2) % (h * 2); for (let k = 0; y0 + k * h < v.y + v.alto + 40; k++) { g.save(); g.translate(v.x + (v.ancho - w) / 2, y0 + k * h + (k % 2 ? h : 0)); if (k % 2) g.scale(1, -1); g.drawImage(i, -1, -1, w + 2, h + 2); g.restore(); } } else { g.fillStyle = '#1c0f12'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
      this.pintaBloques(g, v, S);
      for (const c of this.monedas) if (c.t > 0) { const [x, y] = this.en(c.x, c.y); this.pon(g, 'moneda', x, y + Math.sin(R * 4 + c.x) * 2 * e, 24, { medio: true, sx: Math.abs(Math.cos(R * 3 + c.x)) * .8 + .2 }); }
      const [px, py] = this.en(p.x, p.y); for (const m of this.males) if (m.t > 0) this.pintaMal(g, L, m, v);
      halo(px + p.mira * 10 * e, py - 40 * e, 170 * e, '255,226,150', .3); this.pintaBeto(g, px, py);
      for (const l of this.luces) if (l.k === 'boom') { const [x, y] = this.en(l.x, l.y), k = l.t / l.dura; halo(x, y, l.r * e * (.7 + k * .8), '255,150,50', .9 * (1 - k)); }
      if (this.si('gas')) for (let k = 0; k < 7; k++) { const a = R * .5 + k * .9; this.pon(g, 'gas', px + Math.cos(a) * (26 + k * 9) * e, py - 26 * e + Math.sin(a * 1.3) * 36 * e, 78, { medio: true, al: .5, giro: a * .3 }); }
      const q = g.createRadialGradient(px, py - 30 * e, 120 * e, px, py - 30 * e, Math.max(v.ancho, v.alto) * .62); q.addColorStop(0, 'rgba(8,4,8,0)'); q.addColorStop(1, 'rgba(8,4,8,.62)'); g.fillStyle = q; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80);
      if (this.nombre) { const k = this.nombre; g.globalAlpha = tope(Math.min(k.v * 6, (2.4 - k.v) * 2), 0, 1); if (!(this.carteles[0] && this.carteles[0].quien)) rotulo(g, recorta(k.t, 16), px, py - 92 * e, 19 * u, BIEN); g.globalAlpha = 1; }
      const d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(12,6,8,.85)'); d.addColorStop(1, 'rgba(12,6,8,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u); this.pintaOro(g, v);
    }
    pintaBloques(g, v, S) {
      const e = this.e, R = this.reloj, hoja = dibujo(`${this.s.ruta}arte/mina-gente.webp`), D = LAMINAS_CHAT.mina, r0 = Math.floor((this.cam - (this.cy - v.y) / e) / LADO) - 1, r1 = r0 + Math.ceil(v.alto / S) + 3, cs = Math.min(COLS, Math.ceil(v.ancho / S / 2) + 1), meta = this.hondo + Math.ceil(this.faltan / this.lote) + (this.turbo > 0 ? this.turbo : 0); if (!hoja) return;
      const [, y0] = this.en(0, 0); if (y0 > v.y) { g.fillStyle = 'rgba(255,214,130,.12)'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, y0 - v.y + 40); }
      for (let r = Math.max(0, r0); r <= r1; r++) for (let c = -cs; c <= cs; c++) {
        const b = this.ve(r, c); if (!b) continue; const [x, y] = this.en((c - .5) * LADO, r * LADO), t = R - b.dio, m = t < .12 ? Math.sin(t * 90) * 2.4 * e : 0, d = D[b.k]; g.drawImage(hoja, d[0], d[1], d[2], d[3], x + m, y, S + .8, S + .8);
        if (b.k === 'lava') this.halo(x + S / 2, y + S / 2, S * (.8 + .1 * Math.sin(R * 4 + c)), '255,120,30', .34); else if (BLOQUES[b.k][2] > 3 && Math.sin(R * 2.4 + r * 3 + c * 5) > .93) { g.fillStyle = 'rgba(255,255,255,.9)'; g.save(); g.translate(x + S * .66, y + S * .34); g.rotate(R); g.beginPath(); for (let k = 0; k < 8; k++) { const q = (k % 2 ? 1.6 : 7) * e; g.lineTo(Math.cos(k * Math.PI / 4) * q, Math.sin(k * Math.PI / 4) * q); } g.fill(); g.restore(); }
        const roto = 1 - b.hp / BLOQUES[b.k][0]; if (roto > .05) { g.strokeStyle = `rgba(12,6,8,${.4 + roto * .5})`; g.lineWidth = 2.4 * e; g.beginPath(); for (let k = 0; k < 2 + roto * 4; k++) { const a = k * 2.3 + r + c * 2; g.moveTo(x + S / 2, y + S / 2); g.lineTo(x + S / 2 + Math.cos(a) * S * .24, y + S / 2 + Math.sin(a) * S * .2); g.lineTo(x + S / 2 + Math.cos(a + .5) * S * .45, y + S / 2 + Math.sin(a + .5) * S * .45); } g.stroke(); }
      }
      // Donde acaba el pozo hay una línea dorada: ahí se gana.
      if (!this.gana && meta <= r1) { const [, y] = this.en(0, meta * LADO); g.fillStyle = 'rgba(255,205,70,.9)'; g.fillRect(v.x - 40, y - 3 * e, v.ancho + 80, 6 * e); for (let c = -cs; c <= cs; c += 2) this.pon(g, 'trofeo', this.cx + c * S, y - 4 * e, 34); }
    }
    pintaMal(g, L, m, v) {
      const e = this.e, u = this.u, R = this.reloj, [x, y] = this.en(m.x, m.y), cae = m.k === 'roca' || m.k === 'barril', cabe = y > v.y - 80 * e && y < v.y + v.alto + 80 * e;
      if (cae && m.t < .9) { if (Math.sin(R * 18) > -.3) { const Y = this.C.y + 26 * u; g.fillStyle = MAL; g.beginPath(); g.moveTo(x - 13 * u, Y); g.lineTo(x + 13 * u, Y); g.lineTo(x, Y + 20 * u); g.fill(); } this.pon(g, m.k, x, this.C.y + 18 * u, 32, { medio: true, al: .8 }); return; } if (!cabe) return;
      if (m.k === 'murcielago') this.pon(g, 'murcielago', x, y, 46, { medio: true, v: m.d < 0, paso: m.t * 2.9, modo: 'vuela' }); else if (m.k === 'gusano') this.pon(g, 'gusano', x, y, 54, { medio: true, v: m.d > 0, sx: 1 + Math.sin(m.t * 9) * .04, sy: 1 - Math.sin(m.t * 9) * .04, paso: m.t * 1.6, modo: 'nada' }); else if (m.k === 'roca') this.pon(g, 'roca', x, y, 54, { medio: true, giro: m.y / 40, cuerpo: 1 }); else { const k = m.quieto ? 1 + Math.sin(m.quieto * 30) * .07 : 1; if (m.quieto) this.halo(x, y - 22 * e, 104 * e, '255,80,40', .3 + .2 * Math.sin(m.quieto * 24)); this.pon(g, 'barril', x, y + 4 * e, 54, { sx: k, sy: k, giro: m.quieto ? 0 : m.y / 90, cuerpo: 1 }); } this.dice(g, L, m.de, x, y - 42 * e, 14, '#ff9d80');
    }
    pintaBeto(g, x, y) {
      const p = this.p, e = this.e, R = this.reloj, baja = this.turbo > 0 || this.tunel > 0; let k = 'quieto', giro = 0, sy = 1, alto = 63, mueve = {};
      if (this.gana) { k = 'feliz'; sy = 1 + Math.sin(R * 9) * .04; } else if (baja) { k = 'taladro'; y += 14 * e; x += Math.sin(R * 60) * 1.6 * e; } else if (p.kO > .45) k = 'hiere'; else if (p.kO > 0) k = 'mareo'; else if (this.si('telarana')) k = 'miedo'; else if (R - (p.zas || -9) < .16) k = 'lado'; else if (p.lado) { k = p.golpe < .1 ? 'lado' : 'anda'; if (k === 'anda') mueve = { paso: R * .5, modo: 'respira' }; } else if (!p.pisa && p.vy > 260) k = 'cae'; else if (Math.abs(p.vx) > 30) { k = 'anda'; giro = Math.sin(p.pasos * 12.57) * .03; mueve = { paso: p.pasos }; } else if (p.golpe < .3) { k = p.golpe < .1 ? 'pica' : 'alza'; } else { sy = 1 + Math.sin(R * 3) * .012; mueve = { paso: R * .48, modo: 'respira' }; }
      if (this.si('a_salvo') && p.kO <= 0 && Math.sin(R * 26) > .3) g.globalAlpha = .55; if (this.si('casco')) this.halo(x, y - 28 * e, 62 * e, '255,205,70', .5 + .15 * Math.sin(R * 8)); this.yo(g, k, x, y + 2 * e, alto, { v: p.mira < 0, giro, sy, ...mueve }); g.globalAlpha = 1;
      if (this.burbuja) this.pon(g, 'escudo', x, y - 28 * e, 86 + Math.sin(R * 4) * 3, { medio: true, al: .5 }); if (this.si('casco')) this.pon(g, 'casco', x, y - (62 + Math.abs(Math.sin(R * 4)) * 4) * e, 22, { v: p.mira < 0 }); if (this.si('pico')) this.pon(g, 'pico', x - p.mira * 30 * e, y - 44 * e, 28, { medio: true, giro: Math.sin(R * 8) * .4 }); if (this.si('telarana')) this.pon(g, 'telarana', x, y - 26 * e, 96, { medio: true, al: .95 });
    }
    /** Abajo: cuánto oro falta para mejorar el pico. */
    pintaOro(g, v) { const u = this.u, C = this.C, w = Math.min(210 * u, v.ancho * .5), h = 8 * u, x = v.x + v.ancho / 2 - w / 2, y = C.y + C.h - 12 * u, caja = (X, Y, W, H, r) => { g.beginPath(); g.roundRect ? g.roundRect(X, Y, W, H, r) : g.rect(X, Y, W, H); g.fill(); }; g.fillStyle = 'rgba(10,6,16,.75)'; caja(x - 2 * u, y - 2 * u, w + 4 * u, h + 4 * u, 6 * u); g.fillStyle = ORO; caja(x, y, Math.max(h, w * tope(this.oro / this.pide, 0, 1)), h, 4 * u); this.pon(g, 'moneda', x - 6 * u, y + h / 2, 22 * u / this.e, { medio: true }); this.pon(g, 'pico', x + w + 8 * u, y + h / 2, 24 * u / this.e, { medio: true }); }
  }
  const O = {
    clave: 'mina', ref: 'quieto', renglones: true, columnas: ['CAVAR', 'ESTORBAR'], unidad: ['metro', 'metros'], simple: 'roca', simpleBien: 'moneda', poco: 5, tituloMio: 'Cavar o estorbar', premioIcono: 'trofeo', palanca: true,
    mundos: [{ clave: 'mina', nombre: 'Mina vieja', pide: 1 }, { clave: 'cristal', nombre: 'Cueva de cristal', pide: 1.5 }, { clave: 'volcan', nombre: 'Dentro del volcán', pide: 2 }, { clave: 'hongos', nombre: 'Cueva de hongos', pide: 2.5 }, { clave: 'templo', nombre: 'Templo perdido', pide: 3 }],
    eventos: EVENTOS, bien: ['moneda', 'dinamita', 'perforadora', 'vagoneta', 'casco'], dibujos: { moneda: 'moneda', dinamita: 'dinamita', perforadora: 'perforadora', vagoneta: 'vagoneta', casco: 'casco', roca: 'roca', murcielago: 'murcielago', gusano: 'gusano', barril: 'barril', cubeta: 'cubeta' }, dura: { pico: 10, gas: 8, reves: 12, rocas: 10, casco: 15 },
    opciones: [[1, 'Ayudar a Beto'], [2, 'Tirarle rocas']], si: /^(1|ayuda|ayudo|beto|topo|cava)$/, no: /^(2|roca|rocas|trampa|ataca)$/, logro: t => `¡Llegó al fondo! ${t.nombre}`, dica: 'Cava solo. Arrastra para llevarlo tú',
    mando: 'Beto cava hacia abajo. Arrastra a un lado para abrir camino a los lados y suelta para seguir bajando. En computadora, con las flechas.', ajustes: [['meta', 'Metros por cavar', n => miles(n)], ['golpes', 'Empieza el pozo otra vez con', n => n ? `${n} ${n === 1 ? 'golpe' : 'golpes'}` : 'ninguno, se levanta y sigue'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['trofeo', 'Cómo se gana', 'Beto cava hasta la línea dorada del fondo. Cada capa que rompe suma metros.'], ['diamante', 'Mejorar el pico', 'El oro, las gemas y los cofres llenan la barra dorada. Cada vez que se llena, el pico sube de nivel y rompe más rápido.'], ['lava', 'Cuidado con la lava', v.golpes ? `Quema. Con ${v.golpes} ${v.golpes === 1 ? 'golpe' : 'golpes'} empieza el pozo otra vez.` : 'Quema, pero se levanta y sigue. Con el casco de oro pasa sin quemarse.'], ['tnt', 'Cajas de dinamita', 'Al romperlas vuelan lo que hay alrededor y le abren camino.'], ['roca', 'Escribe 1 o 2', 'Con 1 le tiran oro y sus regalos ayudan a cavar; con 2 le tiran una roca y sus regalos estorban.']],
  };
  Juegos.registrar('mina', {
    titulo: 'Topo minero', musica: 'mina', Juego: Mina, pixeles: 9e5, icono: iconos('mina'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { moneda: 'Cava: monedas', dinamita: 'Cava: dinamita', perforadora: 'Cava: taladro', vagoneta: 'Cava: vagoneta de oro', casco: 'Cava: casco de oro', roca: 'Estorba: roca', murcielago: 'Estorba: murciélagos', gusano: 'Estorba: gusanos', barril: 'Estorba: barriles', cubeta: 'Estorba: río de lava' }, dibujos: O.dibujos,
      premios: [['moneda', 1, 5], ['roca', 1, 5], ['dinamita', 10, 30], ['murcielago', 10, 30], ['perforadora', 30, 100], ['gusano', 30, 100], ['vagoneta', 100, 300], ['barril', 100, 300], ['casco', 500, 999], ['cubeta', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'metros' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Metros por cavar', v: 600, min: 20, max: 1000000, unidad: 'metros' }, { k: 'golpes', nombre: 'Golpes para empezar el pozo otra vez', v: 0, min: 0, max: 100, unidad: 'golpes (0, nunca)' }, { k: 'nivel', nombre: 'Nivel del pico al empezar', v: 1, min: 1, max: 40, unidad: 'nivel' }, { k: 'velocidad', nombre: 'Rapidez para cavar', v: 100, min: 40, max: 300, unidad: 'normal: 100' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
