'use strict';
/* Pesca loca: el capitán Tito baja el anzuelo con el dedo, engancha peces y los sube a la lancha. Entre más lleva, más vale el viaje, pero los tiburones se los comen. El chat manda lombrices, redes, medusas o un kraken. */
(() => {
  const { tope, azar } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, VICTORIAS } = JuegoChat, L0 = LAMINAS_CHAT.pesca;
  const EVENTOS = tabla([
    ['lombriz', 'lombriz', 'Lombriz sabrosa', 'Los peces van solitos al anzuelo 12 segundos.', 5, 1], ['tinta', 'tinta', 'Tinta', 'Se ve poquito durante 8 segundos.', 5],
    ['anzuelo', 'anzueloro', 'Anzuelo de oro', 'Carga el doble de peces durante 14 segundos.', 10, 1], ['basura', 'bota', 'Basura', 'Seis botas y latas que ocupan lugar.', 10],
    ['banco', 'sardina', 'Banco de peces', 'Pasan catorce peces juntos.', 20, 1], ['medusas', 'medusa', 'Cinco medusas', 'Dan toques y sueltan los peces.', 20],
    ['corazon', 'corazon', 'Escudo', 'Aguanta el próximo ataque y recupera una vida.', 30, 1], ['ola', 'ola', 'Oleaje', 'Las olas empujan el anzuelo 10 segundos.', 30],
    ['reloj', 'reloj', 'Mar tranquilo', 'Los ataques van lentos durante 8 segundos.', 50, 1], ['cangrejos', 'cangrejo', 'Cuatro cangrejos', 'Cortan el hilo si lo alcanzan.', 50],
    ['iman', 'iman', 'Imán', 'Jala todo lo bueno durante 12 segundos.', 99, 1], ['reves', 'mareo', 'Al revés', 'Izquierda es derecha durante 12 segundos.', 99],
    ['red', 'redllena', 'Red gigante', 'Sube todos los peces que se ven.', 199, 1], ['minas', 'mina', 'Campo de minas', 'Siete minas: no las toques.', 199],
    ['triple', 'arponoro', 'Pesca triple', 'Cada pez vale triple durante 15 segundos.', 299, 1], ['remolino', 'remolino', 'Remolino', 'Se traga los peces y jala el anzuelo 9 segundos.', 299],
    ['fiebre', 'dorado', 'Fiebre dorada', 'Todos los peces son de oro y nada lo ataca, 12 segundos.', 500, 1], ['tiburones', 'tiburon2', 'Cuatro tiburones', 'Llegan con mucha hambre.', 500],
  ]);
  /** Cada pez: cuánto vale, tamaño, rapidez, entre qué alturas nada y qué tan seguido sale. */
  const PECES = { sardina: [1, 21, 78, .1, .55, 9], payaso: [1, 30, 52, .12, .7, 8], rayado: [1, 36, 46, .15, .75, 8], pargo: [2, 40, 60, .3, .85, 6], calamar: [2, 40, 70, .35, .9, 4], langosta: [2, 38, 26, .97, 1, 3], atun: [3, 44, 110, .3, .85, 3], espada: [3, 42, 150, .25, .8, 2], bagre: [4, 50, 34, .75, .95, 2], dorado: [6, 40, 125, .2, .9, .9], bota: [0, 34, 0, .3, .9, .5], lata: [0, 30, 0, .3, .9, .5], cofre: [7, 40, 0, 1, 1, 0] };
  const MALOS = { medusa: 50, globo: 46, cangrejo: 46, morena: 44, tiburon: 64, mina: 42, kraken: 170 }, basura = k => k === 'bota' || k === 'lata', NADAN = Object.keys(PECES);
  /** Dónde queda la punta de la caña en cada postura: desde la izquierda y desde abajo, en partes del dibujo. */
  const PUNTA = { espera: [.98, .8], recoge: [.97, .98], jala: [.97, .91], susto: [.97, .89], triste: [.98, .7], rie: [.975, .755], chispa: [.955, .75], mareo: [.98, .66], fiesta: [.88, .98], pescado: [.6, .5], red: [.4, .6], arpon: [.9, .75] };
  const CIELOS = [['#5ec8ff', '#c9f1ff', '#fff3b0'], ['#e8734a', '#ffd08a', '#ffe9b8'], ['#0b1038', '#3a3f8a', '#f2f4ff']], AGUA = ['#1592d6', '#0f5b78', '#241a5e'];
  class Pesca extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    midio(C) { const v = this.s.vista, p = v.vertical; this.e = p ? v.ancho / 390 : C.h / 320; this.W = v.ancho / this.e; this.agua = C.y + C.h * (p ? .19 : .36); this.H = (C.y + C.h - this.agua) / this.e; this.borde = p ? this.W / 2 - 20 : this.W / 2 - 110; if (this.p) { this.p.x = tope(this.p.x, -this.borde, this.borde); this.p.y = tope(this.p.y, 0, this.H - 16); for (const q of [...this.peces, ...this.malos]) q.y = Math.min(q.y, this.H - 12); } }
    en(x, y) { const v = this.s.vista; return [v.x + v.ancho / 2 + x * this.e, this.agua + y * this.e]; }
    prepara(n, g) { this.faltan = n; this.golpes = g ? g.golpes || 0 : 0; this.lote = Math.max(1, Math.round(this.base / 420)); this.p = { x: 0, y: 40, vx: 0, vy: 0, kO: 0, t: 0 }; this.bote = { x: -20, vx: 0, d: 1, k: '', hasta: 0 }; this.peces = []; this.malos = []; this.sarta = []; this.vuelan = []; this.escudo = 0; this.redT = 0; this.nace0 = 0; this.malT = 6; this.cofreT = 5; this.hondo = 0; for (let i = 0; i < 9; i++) this.pez(null, { x: azar(-1, 1) * this.W * .45 }); }
    sigue() { this.golpes = 0; super.sigue(); }
    escenario(k) { this.golpes = 0; super.escenario(k); }
    guardaMio() { return { golpes: this.golpes }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get cupo() { return this.v.cupo * (this.si('anzuelo') || this.si('fiebre') ? 2 : 1); }
    lleva() { const n = this.sarta.length; return [n >= this.cupo ? '¡Lleno! Súbelo' : n ? `En el hilo ${n} de ${this.cupo}` : 'Baja el anzuelo', this.victorias]; }
    get seguro() { return this.si('a_salvo') || this.si('fiebre') || this.gana > 0; }
    pose(k, t) { this.bote.k = k; this.bote.hasta = this.reloj + t; }

    // ---------- Lo que nada ----------
    pez(k, o = {}) {
      if (this.peces.length > 60) return null; if (!k) { const m = x => PECES[x][5] * (PECES[x][0] > 1 ? 1 + this.mundo * .7 : 1); let n = Math.random() * NADAN.reduce((a, x) => a + m(x), 0), i = 0; while ((n -= m(NADAN[i])) > 0) i++; k = NADAN[i]; }
      const P = PECES[k], d = Math.random() < .5 ? -1 : 1, q = { k, d, x: -d * (this.W / 2 + 50), y: k === 'langosta' || k === 'cofre' ? this.H - 18 : tope(azar(P[3], P[4]) * this.H, 34, this.H - 24), v: P[2] * azar(.8, 1.2), t: azar(0, 9), ...o }; if (basura(k) && o.x == null) { q.x = azar(-1, 1) * this.borde; q.y = -20; q.v = 0; } this.peces.push(q); return q;
    }
    malo(k, o = {}) { if (this.malos.length > 34) return null; const d = Math.random() < .5 ? -1 : 1, m = { k, d, x: -d * (this.W / 2 + 60), y: azar(.25, .85) * this.H, t: 0, fase: azar(0, 6), vx: 0, vy: 0, ...o }; if (k === 'cangrejo') m.y = this.H - 18; if (k === 'mina') { m.x = o.x ?? azar(-1, 1) * this.borde; m.y = -20; m.hasta = azar(.2, .85) * this.H; } if (k === 'kraken') { m.x = o.x ?? azar(-.4, .4) * this.W; m.y = this.H + 130; } if (k === 'medusa' && o.x == null) { m.x = azar(-1, 1) * this.borde; m.y = this.H + 40; } this.malos.push(m); return m; }
    engancha(f) {
      const p = this.p; f.fin = 1; this.sarta.push({ k: f.k, oro: this.si('fiebre') || f.oro, x: f.x, y: f.y, t: 0 }); const [x, y] = this.en(f.x, f.y); this.s.fx.chispas(x, y, 5, ['#ffffff', '#bfefff'], 170 * this.e, 5); this.suena(basura(f.k) ? 'n-cae' : 'n-agua', basura(f.k) ? .3 : .22, 1.1 + this.sarta.length * .07, 50); if (basura(f.k)) { this.s.fx.texto(x, y - 24 * this.e, '¡Basura!', MAL, 19 * this.u); this.pose('triste', .7); } else if (f.k === 'cofre') { this.s.fx.texto(x, y - 30 * this.e, '¡Tesoro!', ORO, 25 * this.u); this.pose('jala', 1); } if (this.sarta.length === this.cupo) this.s.fx.texto(...this.en(p.x, p.y - 30), '¡Lleno! Súbelo', BIEN, 22 * this.u);
    }
    /** Lo que vale cada pez que llega a la lancha. */
    precio(f) { return (f.oro ? 6 : PECES[f.k][0]) * (this.si('triple') ? 3 : 1); }
    entrega(l, extra) {
      let n = 0; l.forEach((f, i) => { n += this.precio(f); this.vuelan.push({ k: f.oro && !basura(f.k) ? 'dorado' : f.k, x: f.x, y: f.y, t: -i * .06, a: azar(50, 110) }); }); n = Math.round(n * this.lote * (extra ? 1.5 : 1)); if (!this.gana && n) { const m = Math.min(n, Math.ceil(this.faltan)); this.faltan -= m; this.puntos += m; }
      const [x, y] = this.en(this.bote.x, 34); this.s.fx.texto(x, y, n ? `${extra ? '¡Viaje lleno! ' : ''}+${miles(n)}` : 'Pura basura', n ? ORO : MAL, (extra ? 25 : 23) * this.u); this.suena(n ? 'e-moneda' : 'n-cae', .4, 1.1, 60); if (extra) this.suena('n-brilla', .4, 1.2, 200); this.pose(n ? l.length > 3 ? 'pescado' : 'fiesta' : 'triste', .9);
    }
    /** Un ataque suelta `n` peces del hilo. */
    ataca(n, m, pose = 'susto') {
      if (this.seguro || this.p.kO > 0) return false; const p = this.p, [x, y] = this.en(p.x, p.y); this.durar('a_salvo', 1.3); if (this.escudo) { this.escudo = 0; this.s.fx.onda(x, y, 110 * this.e, '#7de3ff'); this.suena('n-poder', .5, .8); return false; }
      const van = this.sarta.splice(Math.max(0, this.sarta.length - n)); for (const f of van) if (!m || m.k !== 'tiburon') this.pez(f.k, { x: f.x, y: f.y, d: Math.random() < .5 ? -1 : 1, v: PECES[f.k][2] * 1.9, libre: this.reloj + .8 }); p.kO = m && m.k === 'tiburon' ? .25 : .7; this.pose(pose, 1); this.s.fx.golpe(7); if (van.length) this.s.fx.texto(x, y - 34 * this.e, m && m.de ? `¡${m.de} le quitó ${van.length}!` : `−${van.length} ${van.length === 1 ? 'pez' : 'peces'}`, MAL, 21 * this.u);
      if (this.v.golpes && !this.gana) { this.golpes++; if (this.golpes >= this.v.golpes) { this.cartel('', 'Perdió el anzuelo: empieza otra vez', MAL, 'mareo'); const q = Math.max(this.faltan, this.base); this.prepara(q, null); this.durar('a_salvo', 3); this.pose('mareo', 2); } } return true;
    }

    // ---------- Lo que manda el chat ----------
    apoya(b, q) { if (b === 0) { this.durar('lombriz', 3); this.pez('dorado', { y: this.H * .4 }); this.s.avisa(`${q} puso una lombriz`); } else { this.malo('medusa', { de: q }); this.s.avisa(`${q} mandó una medusa`); } }
    quita(k, n, quien, callado) {
      this.faltan = Math.max(0, this.faltan - n); const [x, y] = this.en(this.bote.x, -30); if (callado) { this.s.fx.chispas(x, y, 8, ['#7dff8a', '#ffffff'], 300 * this.e, 6); return; } this.s.fx.onda(x, y, 140 * this.e, '#7dff8a'); this.suena('n-poder', .5, 1.1, 100); if (quien) this.nombre = { t: quien, v: 0 };
      if (k === 'lombriz') this.durar('lombriz', 5); else if (k === 'delfin') { this.durar('delfin', 9); this.suena('n-brilla', .5, 1.5); } else if (k === 'redllena') this.redT = .35; else if (k === 'cofre') { for (let i = 0; i < 7; i++) this.pez('dorado', { x: (i - 3) * 34, y: this.H * (.35 + i % 3 * .12), v: 50 }); this.durar('iman', 5); } else { this.durar('fiebre', 10); this.redT = .35; this.s.fx.confeti(this.s.vista, 80); this.suena('gong', .6); }
    }
    premio(k, n, quien, callado) { this.faltan += n; if (callado) { this.malo('globo', {}); return; } const c = { globo: 2, medusa: 3, morena: 2, tiburon: 2, kraken: 1 }[k] || 1; for (let i = 0; i < c; i++) this.malo(k, { de: i ? '' : quien, t: -i * .5 }); this.suena(k === 'kraken' || k === 'tiburon' ? 'n-zombi' : 'n-lodo', .5, k === 'kraken' ? .5 : .8, 300); if (k === 'kraken') this.s.fx.golpe(9); }
    ev_tinta() { this.suena('n-lodo', .6, .8); } ev_ola() { this.suena('n-ola', .7); } ev_reloj() { this.suena('n-brilla', .4, .8); }
    ev_banco() { const d = Math.random() < .5 ? -1 : 1, y = this.H * azar(.3, .6); for (let i = 0; i < 14; i++) this.pez(alAzar(['sardina', 'sardina', 'payaso', 'rayado']), { d, x: -d * (this.W / 2 + 30 + i % 5 * 30 + azar(0, 12)), y: y + (Math.floor(i / 5) - 1) * 32 + azar(-6, 6), v: 88 }); }
    ev_basura() { for (let i = 0; i < 6; i++) this.pez(i % 2 ? 'lata' : 'bota', { x: (i / 5 - .5) * this.borde * 1.7, y: -20 - i % 3 * 40, v: 0 }); this.suena('n-cae', .5); }
    ev_medusas(de) { for (let i = 0; i < 5; i++) this.malo('medusa', { x: (i / 4 - .5) * this.borde * 1.8, y: this.H + 30 + i % 2 * 50, de: i === 2 ? de : '' }); this.suena('n-rayo', .4, 1.3); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = 1; }
    ev_cangrejos(de) { for (let i = 0; i < 4; i++) { const d = i % 2 ? 1 : -1; this.malo('cangrejo', { d, x: -d * (this.W / 2 + 40 + i * 24), de: i ? '' : de }); } this.suena('n-sarten', .4, 1.3); }
    ev_red() { this.redT = .4; }
    ev_minas(de) { for (let i = 0; i < 7; i++) this.malo('mina', { x: (i / 6 - .5) * this.borde * 1.9, t: -i * .12, de: i === 3 ? de : '' }); this.suena('p-trampa', .6); }
    ev_remolino() { this.vuelta0 = { x: azar(-.4, .4) * this.borde, y: this.H * .55 }; this.suena('p-portal', .6, .7); }
    ev_fiebre() { this.s.fx.confeti(this.s.vista, 60); this.suena('gong', .5); }
    ev_tiburones(de) { for (let i = 0; i < 4; i++) this.malo('tiburon', { t: -i * .5, y: this.H * (.25 + i * .18), de: i ? '' : de, gordo: 1 }); this.suena('n-zombi', .7, .6); this.s.fx.golpe(9); }
    termina() { this.malos = []; if (this.sarta.length) this.sarta = []; this.p.kO = 0; }

    // ---------- Cada instante ----------
    juega(dt) {
      const p = this.p, R = this.reloj, H = this.H, W = this.borde, b = this.bote; p.t += dt; p.kO = Math.max(0, p.kO - dt); if (this.nombre && (this.nombre.v += dt) > 2.4) this.nombre = null;
      // El anzuelo va un poco arriba del dedo, para que no lo tape.
      let va = null; const f = this.flechas; if (this.gana) va = [b.x + 40 * b.d, 4]; else if (p.kO <= 0) { if (f) va = [p.x + f.x * 160, p.y + f.y * 160]; else if (this.dedo) { const v = this.s.vista; va = [(this.dedo.x - v.x - v.ancho / 2) / this.e, (this.dedo.y - this.agua) / this.e - 34]; } else if (this.solo) va = this.guia(); if (va && this.si('reves') && !this.solo) va = f ? [p.x - f.x * 160, va[1]] : [-va[0], va[1]]; }
      const V = this.v.mueve * Math.max(.6, 1 - this.sarta.length * .035), q = [0, 0]; if (va) { const x = tope(va[0], -W, W) - p.x, y = tope(va[1], 0, H - 16) - p.y, d = Math.hypot(x, y) || 1, m = Math.min(V, d * 12); q[0] = x / d * m; q[1] = y / d * m; } else if (!f && p.kO <= 0) q[1] = Math.sin(R * 2) * 6; if (this.si('ola')) q[0] += Math.sin(R * 1.7) * 210; const r = this.si('remolino') && this.vuelta0; if (r) { const x = r.x - p.x, y = r.y - p.y, d = Math.hypot(x, y) || 1; q[0] += (x / d * 150 - y / d * 90) * tope(1.5 - d / 300, 0, 1); q[1] += (y / d * 150 + x / d * 90) * tope(1.5 - d / 300, 0, 1); }
      const z = Math.min(1, dt * 16); p.vx += (q[0] - p.vx) * z; p.vy += (q[1] - p.vy) * z; p.x = tope(p.x + p.vx * dt, -W, W); p.y = tope(p.y + p.vy * dt, 0, H - 16); if (p.y > 60) this.hondo = 1;
      // La lancha sigue al anzuelo con calma.
      const bx = tope(p.x - b.d * 58, -this.W / 2 + 60, this.W / 2 - 60); if (Math.abs(p.x - b.x) > 14) { const d = p.x > b.x ? 1 : -1; if (d !== b.d && Math.abs(p.x - b.x) > 60) b.d = d; } b.vx += (tope((bx - b.x) * 3, -190, 190) - b.vx) * Math.min(1, dt * 4); b.x += b.vx * dt;
      // Los enganchados cuelgan en fila y se mecen.
      let ax = p.x, ay = p.y + 12; for (const s of this.sarta) { s.t += dt; const h = 19 + PECES[s.k][1] * .12, X = ax - p.vx * .035 + Math.sin(R * 6 + s.t) * 1.5, Y = Math.min(H + 6, ay + h * .8), k = Math.min(1, dt * 15); s.x += (X - s.x) * k; s.y += (Y - s.y) * k; ax = s.x; ay = s.y; }
      if (p.y < 14 && this.sarta.length && !this.gana) { const l = this.sarta, buenos = l.filter(s => !basura(s.k)).length; this.sarta = []; this.entrega(l, l.length >= this.cupo && buenos > l.length / 2); this.hondo = 0; }
      if (this.redT > 0 && (this.redT -= dt) <= 0 && !this.gana) this.barre(); this.nadan(dt); if (!this.gana) this.atacan(dt * (this.si('reloj') ? .3 : 1) * this.v.velocidad / 100, dt); for (const c of this.vuelan) { c.t += dt * 1.9; if (c.t > 1) c.fin = 1; } this.vuelan = this.vuelan.filter(c => !c.fin);
      if (this.gana && Math.random() < dt * 3) this.s.fx.confeti(this.s.vista, 6);
    }
    /** La red sube de un jalón todo lo que se ve. */
    barre() { const l = this.peces.filter(q => Math.abs(q.x) < this.W / 2 + 10 && !basura(q.k)); for (const q of l) q.fin = 1; this.pose('red', 1.1); this.suena('n-ola', .6, 1.2); this.barrio = this.reloj; const [x, y] = this.en(0, this.H * .5); this.s.fx.onda(x, y, 320 * this.e, '#ffffff'); if (l.length) { this.entrega(l.map(q => ({ k: q.k, oro: q.oro || this.si('fiebre'), x: q.x, y: q.y }))); this.bote.k = 'red'; } }
    nadan(dt) {
      const p = this.p, R = this.reloj, H = this.H, W = this.W, quiere = Math.round(tope(W * H / 19000, 9, 20)) + (this.si('lombriz') ? 4 : 0); if ((this.nace0 -= dt) <= 0 && this.peces.length < quiere) { this.nace0 = this.peces.length < quiere * .6 ? .12 : .4; this.pez(); } if ((this.cofreT -= dt) <= 0) { this.cofreT = 15; if (!this.peces.some(q => q.k === 'cofre')) this.pez('cofre', { x: azar(-1, 1) * this.borde * .9 }); }
      const jala = this.gana ? 0 : this.si('iman') ? 250 : this.si('lombriz') ? 95 : 0, rem = this.si('remolino') && this.vuelta0, lleno = this.sarta.length >= this.cupo;
      for (const q of this.peces) {
        q.t += dt; const P = PECES[q.k]; if (basura(q.k)) { const y = tope(P[3] + (Math.abs(q.t * 7) % 5) * .1, .3, .85) * H; q.piso = q.piso || y; if (q.y < q.piso) q.y += 60 * dt; else q.y = q.piso + Math.sin(q.t * 1.3) * 5; if (q.t > 26) q.fin = 1; } else if (q.k !== 'cofre') { q.x += q.d * q.v * dt; q.y += Math.sin(q.t * 2.2) * (q.k === 'langosta' ? 0 : 9) * dt; if (q.x * q.d > W / 2 + 60) q.fin = 1; }
        const x = p.x - q.x, y = p.y + 8 - q.y, d = Math.hypot(x, y) || 1; if (jala && !lleno && !basura(q.k) && d < (this.si('iman') ? 260 : 190)) { q.x += x / d * jala * dt; q.y += y / d * jala * dt; q.d = Math.sign(x) || q.d; } if (rem) { const a = rem.x - q.x, c = rem.y - q.y, m = Math.hypot(a, c) || 1; if (m < 230) { q.x += (a / m * 120 - c / m * 100) * dt; q.y += (c / m * 120 + a / m * 100) * dt; if (m < 24) q.fin = 1; } }
        q.y = Math.min(q.y, H - 12); if (!q.fin && !this.gana && p.kO <= 0 && !lleno && this.sarta.length < this.cupo && R > (q.libre || 0) && q.y > 12 && Math.abs(x) < P[1] * .62 + 11 && Math.abs(y) < P[1] * .42 + 13) this.engancha(q);
      } this.peces = this.peces.filter(q => !q.fin);
    }
    atacan(dt, real) {
      const p = this.p, H = this.H, W = this.W, R = this.reloj, n = this.malos.filter(m => !m.de).length; if ((this.malT -= real) <= 0) { this.malT = azar(5.5, 8.5) / (1 + this.mundo * .22 + this.vuelta * .12); if (n < 5 + this.mundo) this.malo(alAzar([['medusa', 'globo', 'tiburon'], ['medusa', 'tiburon', 'mina', 'cangrejo'], ['medusa', 'tiburon', 'morena', 'morena', 'mina']][this.mundo])); }
      const cola = this.sarta, toca = (m, r) => { if (Math.hypot(m.x - p.x, m.y - p.y - 6) < r + 9) return true; return cola.some(s => Math.hypot(m.x - s.x, m.y - s.y) < r + 6); }, delfin = this.si('delfin');
      for (const m of this.malos) {
        m.t += dt; if (m.t < 0) continue; const r = MALOS[m.k] * .4, dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1; if (delfin && d < 105 && m.k !== 'kraken') { m.fin = 1; const [x, y] = this.en(m.x, m.y); this.s.fx.chispas(x, y, 10, ['#ffffff', '#bfefff'], 300 * this.e, 7); this.suena('golpe3', .4, 1.4, 90); continue; } if (this.si('fiebre') && d < 60 && m.k !== 'kraken') { m.fin = 1; continue; }
        if (m.k === 'medusa') { const y0 = H * (.3 + (m.fase % 1.1) * .45); m.y += (y0 + Math.sin(m.t * .9 + m.fase) * 46 - m.y) * Math.min(1, dt * .9); m.x += Math.sin(m.t * .5 + m.fase) * 26 * dt; if (m.t > 22) m.fin = 1; if (toca(m, r * .85) && this.ataca(3, m, 'chispa')) { this.suena('n-rayo', .5, 1.4); const [x, y] = this.en(p.x, p.y); this.s.fx.chispas(x, y, 14, ['#7df6ff', '#ffffff', '#ffe38f'], 330 * this.e, 6); } }
        else if (m.k === 'globo') { m.x += dx / d * 42 * dt; m.y += (dy / d * 42 + Math.sin(m.t * 3) * 14) * dt; m.d = Math.sign(dx) || 1; if (m.t > 16) m.fin = 1; if (toca(m, r) && this.ataca(1, m)) { this.suena('p-revienta', .4, 1.5); p.vx = dx / d * 260; m.fin = 1; } }
        else if (m.k === 'cangrejo') { m.d = Math.sign(dx) || 1; m.x += m.d * 74 * dt; const cerca = Math.abs(dx) < 70 && p.y > H * .6; m.y += ((cerca ? Math.max(H * .62, p.y) : H - 18) - m.y) * Math.min(1, dt * 2.6); if (m.t > 15) m.fin = 1; if (toca(m, r) && this.ataca(99, m)) this.suena('acero', .4, 1.5); }
        else if (m.k === 'mina') { m.y += (m.hasta - m.y) * Math.min(1, dt * .9); m.x += Math.sin(m.t * .8 + m.fase) * 10 * dt; if (m.t > 20) m.fin = 1; if (toca(m, r)) { m.fin = 1; const [x, y] = this.en(m.x, m.y); this.s.fx.chispas(x, y, 22, ['#ff5a2d', '#ffb43d', '#fff1a8'], 480 * this.e, 9); this.suena('p-revienta', .7, .7); this.ataca(99, m, 'chispa'); } }
        else if (m.k === 'morena') { if (m.t < .9) { m.x = -m.d * (W / 2 - 4 + Math.sin(m.t * 20) * 4); m.y += (p.y - m.y) * Math.min(1, dt * 4); } else { m.x += m.d * 400 * dt; if (m.x * m.d > W / 2 + 90) { m.d *= -1; m.t = 0; m.pasa = (m.pasa || 0) + 1; if (m.pasa > 2) m.fin = 1; } } if (m.t > .9 && toca(m, r * .8) && this.ataca(2, m)) this.suena('n-miau', .3, .6); }
        else if (m.k === 'tiburon') { const s = cola[cola.length - 1], a = s && !m.lleno && !this.seguro ? s : null; m.muerde = 0; if (a) { const x = a.x - m.x, y = a.y - m.y, q = Math.hypot(x, y) || 1, v = m.gordo ? 172 : 128 + this.mundo * 12; m.vx += (x / q * v - m.vx) * Math.min(1, dt * 2.2); m.vy += (y / q * v - m.vy) * Math.min(1, dt * 2.2); m.muerde = q < 95; if (q < r + 14 && a.y > 10) { if (this.ataca(m.gordo ? 4 : 3, m)) { m.lleno = 1; this.suena('n-trapo', .6, .6); this.suena('golpe1', .4, .7); } else if (this.seguro) m.lleno = this.escudo ? 0 : m.lleno; } } else { m.vx += (m.d * (m.lleno ? 170 : 70) - m.vx) * Math.min(1, dt * 1.5); m.vy += (Math.sin(m.t) * 14 - m.vy) * Math.min(1, dt * 1.5); } m.x += m.vx * dt; m.y = tope(m.y + m.vy * dt, 26, H - 30); if (Math.abs(m.vx) > 12) m.d = Math.sign(m.vx); if (m.x * m.d > W / 2 + 80) { if (m.lleno || m.t > 14) m.fin = 1; else m.d *= -1; } if (m.x * m.d > W / 2 + 60) m.vx *= .5; }
        else { const sube = m.t < 9 ? H - 56 : H + 170; m.y += (sube - m.y) * Math.min(1, dt * 1.6); m.x += (m.t < 9 ? tope(dx, -40, 40) : 0) * dt; if (m.t > 11.5) m.fin = 1; if (m.t < 9 && toca(m, 78) && this.ataca(99, m)) this.suena('n-lodo', .7, .6); if (m.t < 9 && Math.floor(m.t / 3) !== m.eco) { m.eco = Math.floor(m.t / 3); if (m.eco) this.durar('tinta', 1.6); } }
      } this.malos = this.malos.filter(m => !m.fin);
    }
    /** Pesca solo: busca el pez que más conviene, se aleja del peligro y sube cuando ya lleva bastante. */
    guia() {
      const p = this.p, H = this.H, n = this.sarta.length, carga = this.sarta.reduce((a, s) => a + this.precio(s), 0) * this.lote, tib = this.malos.some(m => m.k === 'tiburon' && !m.lleno && m.t > 0 && Math.hypot(m.x - p.x, m.y - p.y) < 190), sube = n >= this.cupo || n && carga >= this.faltan || n > 1 && tib; let va = [p.x, 0];
      if (!sube) { let mejor = null, m = -1; for (const q of this.peces) { if (basura(q.k) || Math.abs(q.x) > this.borde || q.y < 14 || this.reloj < (q.libre || 0)) continue; const x = q.x + q.d * q.v * .35, d = Math.hypot(x - p.x, q.y - p.y), malo = this.malos.some(k => Math.hypot(k.x - q.x, k.y - q.y) < MALOS[k.k] * .5 + 46); const c = (PECES[q.k][0] + .8) / (55 + d) * (malo ? .12 : 1); if (c > m) { m = c; mejor = [x, q.y - 6]; } } va = mejor || [0, H * .4]; }
      let fx = 0, fy = 0; for (const m of this.malos) { const x = p.x - m.x, y = p.y - m.y, d = Math.hypot(x, y) || 1, r = MALOS[m.k] * .5 + 58; if (d < r && !m.lleno) { fx += x / d * (r - d) * 2.6; fy += y / d * (r - d) * 2.6; } } return [va[0] + fx, va[1] + fy];
    }

    // ---------- Dibujo ----------
    ondas(x) { const R = this.reloj, a = this.si('ola') ? 11 : 3.4; return (Math.sin(x * .021 + R * 1.6) + Math.sin(x * .047 - R * 2.3) * .5) * a; }
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, Y = this.agua, X0 = v.x - 40, W0 = v.ancho + 80, c = CIELOS[this.mundo];
      let d = g.createLinearGradient(0, v.y, 0, Y); d.addColorStop(0, c[0]); d.addColorStop(1, c[1]); g.fillStyle = d; g.fillRect(X0, v.y - 40, W0, Y - v.y + 60 * e); const sx = v.x + v.ancho * .2, sy = Y - (v.vertical ? 74 : 46) * u; g.fillStyle = c[2]; g.globalAlpha = .3; g.beginPath(); g.arc(sx, sy, 34 * u, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(sx, sy, 21 * u, 0, 7); g.fill();
      g.fillStyle = this.mundo === 2 ? 'rgba(120,130,200,.35)' : 'rgba(255,255,255,.75)'; for (let i = 0; i < 4; i++) { const w = v.ancho + 160 * u, x = v.x - 80 * u + ((i * 173 * u + R * (6 + i * 2) * u) % w), y = Y - (38 + i % 3 * 26) * u, s = (.7 + i % 2 * .35) * u; g.beginPath(); for (const [a, b, r] of [[-20, 3, 11], [-6, -4, 15], [11, 0, 13], [25, 5, 8]]) { g.moveTo(x + (a + r) * s, y + b * s); g.arc(x + a * s, y + b * s, r * s, 0, 7); } g.fill(); }
      const pe = R % 23; if (pe < 9) { const x = v.x - 60 * u + pe / 9 * (v.ancho + 120 * u); this.pon(g, 'pelicano', x, Y - (64 + Math.sin(R * 3) * 6) * u, 38 * u / e, { medio: true, giro: Math.sin(R * 7) * .1 }); }
      const punta = this.pintaTito(g); const i = this.fondo(), bajo = v.y + v.alto + 40 - Y; g.save(); g.beginPath(); g.moveTo(X0, v.y + v.alto + 40); g.lineTo(X0, Y); for (let x = X0; x <= X0 + W0; x += 12 * u) g.lineTo(x, Y + this.ondas((x - v.x) / e) * e); g.lineTo(X0 + W0, v.y + v.alto + 40); g.closePath(); g.fillStyle = AGUA[this.mundo]; g.fill(); g.clip(); if (i) this.cubre(g, i, X0, Y - 14 * e, W0, bajo + 14 * e, .9);
      if (!this.si('tinta')) { g.globalAlpha = this.mundo === 2 ? .05 : .09; g.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { const x = v.x + ((k * .23 + .08 + Math.sin(R * .2 + k) * .03) * v.ancho), w = (16 + k % 3 * 12) * u; g.beginPath(); g.moveTo(x, Y); g.lineTo(x + w, Y); g.lineTo(x + w * 2.6 + 50 * u, Y + bajo * .8); g.lineTo(x + 20 * u, Y + bajo * .8); g.fill(); } g.globalAlpha = 1; }
      g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); for (let k = 0; k < 20; k++) { const s = (14 + k % 4 * 9) * u, y = v.y + v.alto - ((k * 89 * u + R * s) % bajo), x = v.x + (k * 71.3 * u) % v.ancho + Math.sin(R * 2 + k) * 5 * u, r = (1.4 + k % 3) * u; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); g.restore();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3 * e; g.beginPath(); for (let x = X0; x <= X0 + W0; x += 12 * u) g.lineTo(x, Y + this.ondas((x - v.x) / e) * e); g.stroke();
      const rem = this.si('remolino') && this.vuelta0; if (rem) this.pon(g, 'remolino', ...this.en(rem.x, rem.y), 170 + Math.sin(R * 4) * 8, { medio: true, giro: R * 3, al: .9 }); if (R - (this.barrio || -9) < .7) { const k = (R - this.barrio) / .7; this.pon(g, 'redllena', ...this.en(0, this.H * (1 - k) * .8), 210, { medio: true, al: 1.4 - k }); }
      for (const m of this.malos) if (m.k === 'kraken') this.pintaMalo(g, L, m); for (const q of this.peces) this.pintaPez(g, q); this.pintaHilo(g, punta); for (const m of this.malos) if (m.k !== 'kraken' && m.t >= 0) this.pintaMalo(g, L, m);
      if (this.si('delfin')) { const a = R * 3.4, [x, y] = this.en(p.x + Math.cos(a) * 66, Math.max(12, p.y + Math.sin(a) * 40)); this.pon(g, 'delfin', x, y, 56, { medio: true, v: Math.sin(a) > 0, giro: Math.cos(a) * (Math.sin(a) > 0 ? -.5 : .5) }); }
      if (this.si('tinta')) { const [x, y] = this.en(p.x, p.y), k = tope((this.hasta.tinta - R) * 1.5, 0, 1), q = g.createRadialGradient(x, y, 55 * e, x, y, 190 * e); q.addColorStop(0, 'rgba(6,6,16,0)'); q.addColorStop(1, `rgba(6,6,16,${.86 * k})`); g.fillStyle = q; g.fillRect(X0, Y, W0, bajo); }
      for (const f of this.vuelan) if (f.t >= 0) { const [x, y] = this.en(f.x, f.y), [a, b] = this.en(this.bote.x, -26), k = f.t; this.pon(g, f.k, x + (a - x) * k, y + (b - y) * k - Math.sin(k * 3.14) * f.a * e * .5, PECES[f.k][1] * (1 - k * .35), { medio: true, giro: k * 5 }); }
      if (this.nombre) { const k = this.nombre; g.globalAlpha = tope(Math.min(k.v * 6, (2.4 - k.v) * 2), 0, 1); this.dice(g, L, k.t, ...this.en(this.bote.x, 24), 17, BIEN); g.globalAlpha = 1; }
      d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(8,14,34,.7)'); d.addColorStop(1, 'rgba(8,14,34,0)'); g.fillStyle = d; g.fillRect(X0, v.y - 40, W0, C.y - v.y + 50 * u);
    }
    /** Dibuja a Tito en su lancha y devuelve dónde queda la punta de la caña. */
    pintaTito(g) {
      const b = this.bote, R = this.reloj, e = this.e, n = this.sarta.length; let k = this.gana ? Math.floor(R * 2) % 2 ? 'fiesta' : 'pescado' : b.hasta > R ? b.k : this.p.kO > 0 ? 'susto' : n >= this.cupo ? 'jala' : n > 1 || this.p.vy < -60 ? 'recoge' : this.si('fiebre') ? 'rie' : this.si('reves') ? 'mareo' : 'espera'; if (!L0[k]) k = 'espera';
      const [, , w, h] = L0[k], s = 78 / L0.espera[3], y = 13 + this.ondas(b.x + this.W / 2) * .8, giro = Math.sin(R * 1.6 + 1) * (this.si('ola') ? .13 : .035) + (k === 'jala' ? -b.d * .06 : 0), [X, Y] = this.en(b.x + b.d * (w / 2 - 102) * s, y); this.pon(g, k, X, Y, h * s, { v: b.d < 0, giro }); const t = PUNTA[k]; return this.en(b.x + b.d * (t[0] * w - 102) * s, y - t[1] * h * s);
    }
    pintaHilo(g, punta) {
      const p = this.p, e = this.e, R = this.reloj, [x, y] = this.en(p.x, p.y), oro = this.si('anzuelo') || this.si('fiebre'); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.8 * e; g.beginPath(); g.moveTo(...punta); g.quadraticCurveTo(punta[0] + (x - punta[0]) * .3, punta[1] + (y - punta[1]) * .55, x, y - 13 * e); g.stroke();
      if (this.sarta.length) { g.lineWidth = 1.4 * e; g.beginPath(); g.moveTo(x, y); for (const s of this.sarta) g.lineTo(...this.en(s.x, s.y)); g.stroke(); } for (let i = this.sarta.length - 1; i >= 0; i--) { const s = this.sarta[i], k = s.oro && !basura(s.k) ? 'dorado' : s.k; this.pon(g, k, ...this.en(s.x, s.y), PECES[k][1] * .8, { medio: true, giro: s.k === 'cofre' || basura(s.k) ? Math.sin(R * 4 + i) * .15 : -1.35 + Math.sin(R * 9 + i * 1.7) * .22 }); }
      if (this.si('iman')) { g.strokeStyle = 'rgba(255,120,120,.5)'; g.lineWidth = 3 * e; for (let i = 0; i < 2; i++) { const q = (R * .9 + i * .5) % 1; g.globalAlpha = q; g.beginPath(); g.arc(x, y, (1 - q) * 120 * e + 14 * e, 0, 7); g.stroke(); } g.globalAlpha = 1; } if (this.si('triple') || this.si('fiebre')) { const q = g.createRadialGradient(x, y, 3, x, y, 46 * e); q.addColorStop(0, 'rgba(255,214,90,.75)'); q.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = q; g.fillRect(x - 46 * e, y - 46 * e, 92 * e, 92 * e); }
      this.pon(g, this.si('iman') ? 'iman' : oro ? 'anzueloro' : 'anzuelo', x, y, this.si('iman') ? 36 : 34, { medio: true, giro: p.kO > 0 ? Math.sin(p.kO * 40) * .5 : tope(-p.vx / 1500, -.3, .3) + (this.si('iman') ? 3.14 : 0) }); if (this.si('lombriz')) this.pon(g, 'lombriz', x + 6 * e, y + 14 * e, 24 + Math.sin(R * 9) * 2, { medio: true }); if (this.escudo) this.pon(g, 'escudo', x, y + 2 * e, 66 + Math.sin(R * 4) * 3, { medio: true, al: .55 });
    }
    pintaPez(g, q) { const R = this.reloj, oro = (this.si('fiebre') || q.oro) && !basura(q.k) && q.k !== 'cofre', k = oro ? 'dorado' : q.k, [x, y] = this.en(q.x, q.y), quieto = basura(q.k) || q.k === 'cofre'; if (k === 'cofre') { g.fillStyle = 'rgba(255,214,90,.2)'; g.beginPath(); g.arc(x, y, (30 + Math.sin(R * 4) * 4) * this.e, 0, 7); g.fill(); } this.pon(g, k, x, y, PECES[k][1], { medio: true, v: !quieto && q.d < 0, giro: quieto ? Math.sin(q.t * 1.5) * .12 : Math.sin(q.t * 7) * .05, sx: quieto ? 1 : 1 + Math.sin(q.t * 11) * .035 }); }
    pintaMalo(g, L, m) {
      const e = this.e, h = MALOS[m.k] * (m.gordo ? 1.25 : 1), [x, y] = this.en(m.x, m.y), R = this.reloj, k = m.k === 'tiburon' && m.muerde ? 'tiburon2' : m.k; let giro = Math.sin(m.t * 3) * .06, sy = 1; if (m.k === 'medusa') { sy = 1 + Math.sin(m.t * 4) * .09; g.fillStyle = `rgba(110,240,255,${.13 + .06 * Math.sin(R * 9 + m.fase)})`; g.beginPath(); g.arc(x, y, h * .72 * e, 0, 7); g.fill(); } else if (m.k === 'tiburon') giro = tope(m.vy / 300, -.45, .45) * m.d; else if (m.k === 'cangrejo') sy = 1 + Math.sin(m.t * 14) * .06; else if (m.k === 'globo') sy = 1 + Math.sin(m.t * 5) * .06; else if (m.k === 'morena' && m.t < .9) { g.fillStyle = MAL; g.globalAlpha = .5 + .5 * Math.sin(R * 25); g.fillRect(this.s.vista.x - 40, y - 2 * e, this.s.vista.ancho + 80, 3 * e); g.globalAlpha = 1; }
      this.pon(g, k, x, y, h, { medio: true, v: m.d < 0 && m.k !== 'kraken' && m.k !== 'mina', giro, sy }); this.dice(g, L, m.de, x, y - (h * .5 + 11) * e, m.k === 'kraken' ? 19 : 15, '#ffd0a0');
    }
  }
  const O = {
    clave: 'pesca', ref: 'espera', columnas: ['PESCAR', 'ESPANTAR'], unidad: ['pez', 'peces'], simple: 'globo', simpleBien: 'lombriz', poco: 5, tituloMio: 'Pescar o espantar', premioIcono: 'trofeo',
    mundos: [{ clave: 'laguna', nombre: 'Laguna azul', pide: 1 }, { clave: 'barcos', nombre: 'Barcos hundidos', pide: 1.5 }, { clave: 'abismo', nombre: 'El abismo', pide: 2 }],
    eventos: EVENTOS, bien: ['lombriz', 'delfin', 'redllena', 'cofre', 'trofeo'], dibujos: { lombriz: 'lombriz', delfin: 'delfin', redllena: 'redllena', cofre: 'cofre', trofeo: 'trofeo', globo: 'globo', medusa: 'medusa', morena: 'morena', tiburon: 'tiburon2', kraken: 'kraken' }, dura: { lombriz: 12, tinta: 8, anzuelo: 14, ola: 10, reloj: 8, iman: 12, reves: 12, triple: 15, remolino: 9, fiebre: 12 },
    opciones: [[1, 'Ayudar a Tito'], [2, 'Espantarle peces']], si: /^(1|ayuda|ayudo|tito|pesca|pescar)$/, no: /^(2|espanta|espantar|tiburon|medusa)$/, logro: t => `¡Qué pescador! ${t.nombre}`, dica: 'Pesca solo. Arrastra para llevar el anzuelo',
    mando: 'El anzuelo va un poco arriba de tu dedo. Engancha peces y súbelos al agua de arriba para que cuenten. En computadora, con las flechas.', ajustes: [['meta', 'Peces por pescar', n => miles(n)], ['cupo', 'Peces por viaje', n => miles(n)], ['golpes', 'Empieza el mar otra vez con', n => n ? `${n} ${n === 1 ? 'ataque' : 'ataques'}` : 'ninguno, siempre sigue'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['trofeo', 'Cómo se gana', 'Tito sube a la lancha todos los peces que faltan. Solo cuentan cuando salen del agua.'], ['cofre', 'Cuánto valen', 'Los grandes valen por varios, el dorado por seis y el cofre del fondo por siete. Las botas y las latas no valen nada.'], ['pescado', 'Viaje lleno', `Si sube con ${v.cupo} de un jalón, todo vale la mitad más.`], ['tiburon2', 'Los ataques', v.golpes ? `Con ${v.golpes} ${v.golpes === 1 ? 'ataque' : 'ataques'} empieza el mar otra vez.` : 'El tiburón se come lo que cuelga; la medusa, la mina y el cangrejo sueltan los peces. La pesca sigue.'], ['globo', 'Escribe 1 o 2', 'Con 1 le ponen lombriz y sus regalos pescan; con 2 mandan una medusa con su nombre y sus regalos espantan.']],
  };
  Juegos.registrar('pesca', {
    titulo: 'Pesca loca', musica: 'pesca', Juego: Pesca, pixeles: 9e5, icono: iconos('pesca'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { lombriz: 'Pesca: lombriz', delfin: 'Pesca: delfín que cuida', redllena: 'Pesca: red', cofre: 'Pesca: cofre', trofeo: 'Pesca: fiebre dorada', globo: 'Espanta: peces globo', medusa: 'Espanta: medusas', morena: 'Espanta: morenas', tiburon: 'Espanta: tiburones', kraken: 'Espanta: kraken' }, dibujos: O.dibujos,
      premios: [['lombriz', 1, 5], ['globo', 1, 5], ['delfin', 10, 30], ['medusa', 10, 30], ['redllena', 30, 100], ['morena', 30, 100], ['cofre', 100, 300], ['tiburon', 100, 300], ['trofeo', 500, 999], ['kraken', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'peces' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Peces por pescar', v: 600, min: 20, max: 1000000, unidad: 'peces' }, { k: 'cupo', nombre: 'Peces por viaje', v: 6, min: 1, max: 20, unidad: 'peces' }, { k: 'golpes', nombre: 'Ataques para empezar el mar otra vez', v: 0, min: 0, max: 100, unidad: 'ataques (0, nunca)' }, { k: 'velocidad', nombre: 'Rapidez de los ataques', v: 100, min: 40, max: 250, unidad: 'normal: 100' }, { k: 'mueve', nombre: 'Rapidez del anzuelo', v: 520, min: 200, max: 1000, unidad: 'normal: 520' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
