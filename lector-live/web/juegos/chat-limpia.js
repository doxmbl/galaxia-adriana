'use strict';
/* Pared limpia: se lava un mural con el chorro de agua. El chat limpia o ensucia. */
(() => {
  const { tope, azar, rotulo } = Juegos.util, { Base, Mugre, iconos, tabla, alAzar, miles, ORO, VICTORIAS } = JuegoChat;
  const TAPA = 46, LODOS = ['m1', 'm2', 'm3', 'm4'], TOMATES = ['to1', 'to2'], HUEVOS = ['hu1', 'hu2'], PINTURAS = ['az', 've', 'am', 'vi'], RASTRO = { m: '#6b4226', t: '#ff4a36', h: '#ffd25a', p: '#5fd0ff', n: '#2a2030' };

  /** Lo que comparten: la mugre, lo que viene por el aire y la fila de lo que falta por caer. */
  class Limpieza extends Base {
    prepara(n, g) {
      this.mugre = new Mugre(this, this.o.color); this.tiros = []; this.cola = []; this.gente = []; this.barre = null; this.espera = .8; this.nuevo(g);
      this.mugre.pone(n * .5); let resto = n - this.mugre.suma; for (let i = 0; i < 12 && resto >= 1; i++) { const m = Math.min(12, Math.ceil(resto / (12 - i))), [x, y] = this.lugar(); this.mugre.mancha(x, y, this.radio(m), alAzar(this.o.manchas), m); resto -= m; } if (resto > 0) this.cola.push({ k: this.o.simple, n: resto, de: '' });
    }
    nuevo() { }
    get faltan() { let n = this.mugre ? this.mugre.suma : 1; for (const c of this.cola || []) n += c.n; for (const t of this.tiros || []) n += t.n; return n < .01 ? 0 : n; }
    set faltan(n) { }
    cambiaMeta(d) { if (d > 0) this.cola.push({ k: this.o.simple, n: d, de: '' }); else for (const c of this.cola) { const q = Math.min(c.n, -d); c.n -= q; d += q; } this.cola = this.cola.filter(c => c.n > 0); }
    lleva() { return [miles(Math.ceil(this.faltan)), this.victorias]; }
    midio() { if (this.mugre) this.mugre.pintar(); }
    mueve(f) { if (!this.mugre) return; this.mugre.mueve(f); for (const o of [this.p, ...this.gente]) if (o) [o.x, o.y] = f(o.x, o.y); for (const t of this.tiros) { [t.x, t.y] = f(t.x, t.y); [t.x0, t.y0] = f(t.x0, t.y0); } }
    lugar() { const C = this.C, m = 34 * this.e; return [azar(C.x + m, C.x + C.w - m), azar(C.y + m, C.y + C.h - m)]; }
    radio(n) { return 21 + Math.min(22, 5.2 * Math.sqrt(n)); }
    premio(k, n, quien) { const u = this.cola[this.cola.length - 1]; if (u && u.k === k && u.de === quien && !u.v) u.n += n; else this.cola.push({ k, n, de: quien, v: 0 }); if (this.cola.length > 60) { const [a, b] = this.cola.splice(1, 2); this.cola.splice(1, 0, { ...b, n: a.n + b.n }); } this.llega(k, n, quien); }
    llega() { }
    /** Los regalos que ayudan quitan justo lo que valen, empezando por lo que está más cerca del chorro. */
    quita(k, n, quien, callado) {
      const M = this.mugre, o = this.ojo, e = this.e, l = M.manchas.slice().sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y)), van = new Set(), antes = n; let X = o.x, Y = o.y;
      for (const m of l) { if (n < .01) break; const q = Math.min(m.n, n); m.n -= q; n -= q; M.suma -= q; if (m.n < .01) van.add(m); if (van.size < 7) this.s.fx.chispas(m.x, m.y, 7, ['#ffffff', '#9fe8ff', '#7dff8a'], 300 * e, 7); [X, Y] = [m.x, m.y]; } M.manchas = M.manchas.filter(m => !van.has(m));
      if (n > .01 && M.sucio) { const C = this.C, a = M.cerca(o.x, o.y), d = i => Math.hypot(C.x + (i % 14 + .5) / 14 * C.w - a.x, C.y + (Math.floor(i / 14) + .5) / 14 * C.h - a.y); for (const i of [...M.celdas.keys()].filter(i => M.celdas[i] > 0).sort((a, b) => d(a) - d(b))) { if (n < .01) break; const q = Math.min(M.celdas[i], n); M.celdas[i] -= q; if (M.celdas[i] < .001) M.celdas[i] = 0; n -= q; M.suma -= q; } [X, Y] = [a.x, a.y]; }
      for (const c of [...this.cola, ...this.tiros]) { const q = Math.min(c.n, Math.max(0, n)); c.n -= q; n -= q; } this.cola = this.cola.filter(c => c.n > .01); this.tiros = this.tiros.filter(t => t.n > .001 || t.n === 0); M.suma = Math.max(0, M.suma); this.puntos += antes - n; M.pintar();
      this.s.fx.onda(X, Y, 90 * e, '#d9f7ff'); if (callado) return; this.suena('n-ola', .7, 1.2); if (quien) this.s.fx.texto(tope(X, this.C.x + 70 * this.u, this.C.x + this.C.w - 70 * this.u), Y, quien.slice(0, 14), '#7dff8a', 20 * this.u); this.ayudo(k, quien);
    }
    ayudo() { }
    /** Lanza algo que ensucia. `aire`, cómo se ve volando; `mancha`, lo que deja. */
    tira(aire, manchas, n, de, o = {}) { const [x, y] = o.a || this.lugar(), [x0, y0] = o.de || this.desde(); this.tiros.push({ aire, m: alAzar(manchas), n, de, x, y, x0, y0, t: 0, dura: o.dura || azar(.75, 1), alto: o.alto ?? 130, r: o.r, c: o.c || RASTRO.m, tam: o.tam || 26 + Math.min(20, n), gira: azar(-9, 9) }); }
    desde() { const v = this.s.vista, C = this.C, l = Math.random(); return l < .4 ? [v.x - 30, azar(C.y, C.y + C.h * .8)] : l < .8 ? [v.x + v.ancho + 30, azar(C.y, C.y + C.h * .8)] : [azar(C.x, C.x + C.w), v.y - 30]; }
    juega(dt) {
      if ((this.espera -= dt) <= 0 && this.cola.length && !this.gana) {
        const c = this.cola[0], mucho = this.faltan > 400; this.espera = mucho ? .09 : azar(.14, .3);
        if (this.mugre.manchas.length + this.tiros.length < TAPA) { const n = Math.min(c.n, this.v.mancha * (mucho ? 1 : azar(.5, 1))), f = this.o.formas[c.k]; this.tira(alAzar(f.aire), f.manchas, n, c.v++ < 3 ? c.de : '', { c: f.c, de: this.boca && this.boca(c.k) }); if ((c.n -= n) < .01) this.cola.shift(); }
      }
      const caen = this.tiros.filter(t => (t.t += dt) >= t.dura); if (caen.length) { this.tiros = this.tiros.filter(t => t.t < t.dura); for (const t of caen) this.cae(t); }
      this.mundoVive(dt); for (const a of this.gente) { a.t += dt; this.actua(a, dt); } this.gente = this.gente.filter(a => a.t < a.dura);
      const o = this.barre; if (o) { o.t += dt / o.dura; const C = this.C, x = C.x - 80 * this.e + (C.w + 160 * this.e) * o.t, p = 34 * this.e; for (let y = C.y; y <= C.y + C.h + p; y += p) if (!o.solo) { this.friega(x, y, p * 1.3, true); this.friega(x - p * 1.6, y, p * 1.3, true); } if (Math.random() < dt * 40) this.s.fx.chispas(x, azar(C.y, C.y + C.h), 4, ['#ffffff', '#b9f0ff'], 260, 8); if (o.t >= 1) this.barre = null; }
    }
    cae(t) {
      if (this.gana) return; const e = this.e, fx = this.s.fx; this.suena('n-lodo', .4 + Math.min(.4, t.n * .03), azar(.8, 1.2), 70); fx.chispas(t.x, t.y, 7, [t.c, t.c, '#fff7ea'], 210 * e, 6);
      if (this.golpea(t)) { if (this.protegido) { fx.texto(t.x, t.y - 40 * e, '¡Bloqueado!', '#7dff8a', 22 * this.u); return; } this.aturde(1.1, t); }
      if (this.resbaloso) { fx.chispas(t.x, t.y, 8, ['#ffffff', '#ffe38f'], 260 * e, 6); return; } const m = this.mugre.mancha(t.x, t.y, t.r || this.radio(t.n), t.m, t.n); m.de = t.de; m.nace = this.reloj;
    }
    aturde(s, t) { if (this.si('preso') || this.gana) return; this.hasta.preso = this.reloj + s; this.suena(t && t.n ? 'n-lodo' : 'n-resbala', .8); this.s.fx.golpe(6); }
    friega(x, y, r, callado) {
      const { quita, listas } = this.mugre.limpia(x, y, r); if (!quita) return 0; this.puntos += quita; if (listas.length) { if (!callado) this.suena('n-trapo', .3, azar(.9, 1.25), 90); for (const m of listas.slice(0, 5)) this.s.fx.chispas(m.x, m.y, 5, ['#ffffff', '#c9f6ff', '#ffe38f'], 200 * this.e, 5); } return quita;
    }
    circulo(x, y, r) { this.friega(x, y, r * this.e); this.s.fx.onda(x, y, r * this.e * 1.3, '#d9f7ff'); this.s.fx.chispas(x, y, 26, ['#ffffff', '#9fe8ff'], 420 * this.e, 9); this.suena('n-ola', .6, 1.3); }
    ola() { this.barre = { t: 0, dura: 2.2 }; this.suena('n-ola', 1); }
    mundoVive() { } actua() { }
    termina() { this.gente = []; this.tiros = []; this.barre = null; this.suena('n-brilla', .9); }
    /** Destellos donde ya está limpio. */
    destellos(g) { const C = this.C, R = this.reloj; for (let i = 0; i < 16; i++) { const k = Math.floor(R * .55 + i / 16), a = (i * 7 + k * 5) % 14, b = (i * 3 + k * 9) % 14, q = (R * .55 + i / 16) % 1; if (this.mugre.celdas[b * 14 + a] > 0) continue; const x = C.x + (a + .5) / 14 * C.w, y = C.y + (b + .5) / 14 * C.h; if (this.mugre.manchas.some(m => Math.hypot(m.x - x, m.y - y) < m.r * this.e * 1.3)) continue; const s = Math.sin(q * 3.14) * 13 * this.e; g.save(); g.translate(x, y); g.rotate(q); g.fillStyle = '#ffffff'; g.beginPath(); for (let p = 0; p < 8; p++) { const an = p * .785, r = p % 2 ? s * .2 : s; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.fill(); g.restore(); } }
    pintaTiros(g, L, pared) {
      for (const t of this.tiros) { const q = t.t / t.dura, x = t.x0 + (t.x - t.x0) * q, y = t.y0 + (t.y - t.y0) * q, h = Math.sin(q * 3.14) * t.alto * this.e; if (!pared) this.sombra(g, x, y, 13, .18 + q * .2); this.pon(g, t.aire, x, y - h, t.tam * (pared ? 1.9 - q * .9 : 1), { medio: true, giro: t.gira * q }); if (t.de) this.dice(g, L, t.de, x, y - h - t.tam * this.e, 15); }
    }
    nombres(g, L) { const m = this.mugre.manchas; for (let i = m.length - 1, n = 0; i >= 0 && n < 9; i--) if (m[i].de && this.reloj - m[i].nace < 14) { this.dice(g, L, m[i].de, m[i].x, m[i].y, 13, '#fff7ea'); n++; } for (const a of this.gente) if (a.de) this.dice(g, L, a.de, a.x, Math.max(this.C.y + 14 * this.u, a.y - (a.alto || 80) * this.e), 15, a.malo ? '#ff9d80' : ORO); }
  }

  // ====================================================================== Pared limpia
  const EV_PARED = tabla([
    ['presion', 'chorro', 'Más presión', 'El chorro limpia mucho más ancho durante 12 segundos.', 5, 1], ['tomates', 'tomate', 'Tomates', 'Le tiran ocho tomates a la pared.', 5],
    ['esponja', 'esponja', 'Esponja gigante', 'Una esponja limpia toda una franja.', 10, 1], ['huevos', 'huevos', 'Huevos', 'Le tiran diez huevos a la pared.', 10],
    ['lluvia', 'nube', 'Nube de lluvia', 'Llueve y se va limpiando durante 10 segundos.', 20, 1], ['palomas', 'paloma', 'Palomas', 'Pasan palomas y dejan su recuerdo durante 10 segundos.', 20],
    ['paraguas', 'paraguas', 'Paraguas', 'Nada lo golpea durante 12 segundos.', 30, 1], ['grafiti', 'lata', 'Grafiti', 'Alguien pinta un rayón enorme.', 30],
    ['companero', 'robot', 'Robot', 'Un robot trepa y limpia durante 12 segundos.', 50, 1], ['viento', 'viento', 'Viento fuerte', 'El andamio se mueve y el chorro se desvía durante 12 segundos.', 50],
    ['espuma', 'espuma', 'Espuma mágica', 'Lo que tiren no se pega durante 12 segundos.', 99, 1], ['globos', 'globos', 'Globos de pintura', 'Caen globos de colores durante 12 segundos.', 99],
    ['bomberos', 'bomberos', 'Bombero', 'Un camión de bomberos ayuda con otro chorro durante 10 segundos.', 199, 1], ['camion', 'camion', 'Camión de lodo', 'Un camión lanza lodo durante 10 segundos.', 199],
    ['arcoiris', 'arcoiris', 'Arcoíris', 'Cruza un arcoíris y limpia toda la pared.', 299, 1], ['pulpo', 'pulpo', 'Pulpo', 'Llena la pared de tinta con siete manchas gigantes.', 299],
    ['elefante', 'elefante', 'Elefante', 'Lava con su trompa durante 14 segundos y nada golpea al limpiador.', 500, 1], ['mono', 'mono', 'Mono gigante', 'Lanza lodo sin parar durante 14 segundos. Si aguantas, se rinde.', 500],
  ]);
  class Pared extends Limpieza {
    constructor(s) { super(s, O_PARED); this.empezar(true); }
    zona(C, u) { C.h += 10 * u; if (this.s.vista.vertical) { C.y += 78 * u; C.h -= 78 * u; } else { C.x += 80 * u; C.w -= 160 * u; } }
    ayudo(k, de) { if (k === 'robot') this.gente.push({ k: 'robot', t: 0, dura: 5, x: this.ojo.x, y: this.ojo.y, de, alto: 62 }); if (k === 'bomberos') this.vehiculo('bomberos', 4, de, 112); if (k === 'arcoiris') { this.barre = { t: 0, dura: 2, solo: true }; this.suena('n-brilla', 1); } if (k === 'esponja') this.gente.push({ k: 'esponja', t: 0, dura: .9, x: this.C.x, y: this.ojo.y, alto: 90, de }); }
    nuevo() { this.p = this.p || { x: this.C.x + this.C.w / 2, y: this.C.y + this.C.h }; this.ojo = this.ojo || { x: this.C.x + this.C.w / 2, y: this.C.y + this.C.h * .5 }; this.gotas = []; this.moja = 0; }
    mueve(f) { super.mueve(f); if (this.ojo) [this.ojo.x, this.ojo.y] = f(this.ojo.x, this.ojo.y); }
    get protegido() { return this.si('paraguas') || this.si('elefante'); }
    get resbaloso() { return this.si('espuma'); }
    golpea(t) { const e = this.e, p = this.p; return Math.hypot(t.x - p.x, t.y - p.y + 50 * e) < 130 * e && this.chocan(this.cuerpoYo(p.x + (p.mueve || 0), p.y + 14 * e, 106, { por: e }), [t.x, t.y, 13 * e]); }
    desde() { const C = this.C, v = this.s.vista; return [azar(C.x - 40, C.x + C.w + 40), v.y + v.alto + 40]; }
    apoya(b, q) { if (b === 0) { const m = this.mugre.manchas.length ? alAzar(this.mugre.manchas) : this.mugre.cerca(this.ojo.x, this.ojo.y); if (m) this.circulo(m.x, m.y, 58); this.s.avisa(`${q} echó agua`); } else { for (let i = 0; i < 3; i++) this.tira('tomate', TOMATES, 3, i ? '' : q, { c: RASTRO.t }); this.s.avisa(`${q} tiró tomates`); } }
    llega(k, n, de) { if (k === 'camion') this.vehiculo('camion', 7, de, 96); if (k === 'globo' && n > 200) this.s.fx.golpe(8); }
    boca(k) { const a = k === 'camion' && this.gente.find(a => a.k === 'camion'); return a ? [a.x, a.y - 60 * this.e] : null; }
    vehiculo(k, dura, de, alto, o = {}) { const C = this.C, l = this.p.x > C.x + C.w / 2 ? 0 : 1; this.gente.push({ k, t: 0, dura, l, x: C.x + (l ? C.w - 74 * this.e : 74 * this.e), y: C.y + C.h + 4 * this.e, de, alto, deja: .6, ...o }); }
    varios(n, aire, manchas, c, de, cada = 3) { for (let i = 0; i < n; i++) { this.tira(alAzar(aire), manchas, cada, i % 4 ? '' : de, { c }); const t = this.tiros[this.tiros.length - 1]; t.t = -i * .13; } this.suena('aire1', .6, 1.2); }
    ev_tomates(de) { this.varios(8, ['tomate'], TOMATES, RASTRO.t, de); }
    ev_huevos(de) { this.varios(10, ['huevo'], HUEVOS, RASTRO.h, de); }
    ev_esponja() { const C = this.C; let y = this.ojo.y; const m = this.mugre.manchas; if (m.length) y = m[Math.floor(m.length / 2)].y; this.gente.push({ k: 'esponja', t: 0, dura: 1.5, x: C.x, y, alto: 90 }); this.suena('n-ola', .6, 1.4); }
    ev_lluvia(de) { this.gente.push({ k: 'nube', t: 0, dura: 10, x: this.C.x + this.C.w / 2, y: this.C.y + 74 * this.e, de, alto: 86 }); this.suena('n-agua', .6, .7); }
    ev_palomas(de) { for (let i = 0; i < 3; i++) this.gente.push({ k: 'paloma', t: -i * 1.1, dura: 10, x: this.C.x - 60 * this.e, y: this.C.y + (30 + i * 46) * this.e, d: 1, de: i ? '' : de, alto: 46, malo: 1, deja: 1 }); }
    ev_grafiti(de) { const C = this.C, x = azar(C.x + C.w * .2, C.x + C.w * .5), y = azar(C.y + C.h * .25, C.y + C.h * .6), c = alAzar(PINTURAS); for (let i = 0; i < 9; i++) this.tiros.push({ aire: 'lata', m: i % 3 ? c : alAzar(PINTURAS), n: 4, de: i === 4 ? de : '', x: tope(x + i * 26 * this.e, C.x, C.x + C.w), y: y + Math.sin(i * 1.3) * 52 * this.e, x0: x + i * 26 * this.e, y0: y + Math.sin(i * 1.3) * 52 * this.e, t: 0, dura: .2 + i * .14, alto: 0, r: 34, c: RASTRO.p, tam: i ? 1 : 60, gira: 0 }); this.suena('aire2', .8, .7); }
    ev_companero(de) { this.gente.push({ k: 'robot', t: 0, dura: 12, x: this.C.x + this.C.w * azar(.2, .8), y: this.C.y + this.C.h * .4, de, alto: 62 }); }
    ev_viento() { this.suena('n-ola', .7, .6); }
    ev_globos(de) { this.deGlobo = de; }
    ev_bomberos(de) { this.vehiculo('bomberos', 10, de, 112); this.suena('n-agua', .9); }
    ev_camion(de) { this.vehiculo('camion', 10, de, 96, { malo: 1 }); this.suena('derrumbe', .5); }
    ev_arcoiris() { this.ola(); this.suena('n-brilla', 1); }
    ev_pulpo(de) { const C = this.C; this.gente.push({ k: 'pulpo', t: 0, dura: 4, x: C.x + C.w / 2, y: C.y + 160 * this.e, de, alto: 170, malo: 1 }); for (let i = 0; i < 7; i++) { this.tira('bola', ['ti'], 10, '', { de: [C.x + C.w / 2, C.y + 90 * this.e], dura: .9, c: RASTRO.n, r: 62, tam: 30 }); this.tiros[this.tiros.length - 1].t = -.8 - i * .2; } this.s.fx.golpe(10); }
    ev_elefante(de) { this.vehiculo('elefante', 14, de, 150); this.suena('cuerno', .7, 1.3); }
    ev_mono(de) { this.vehiculo('mono', 16, de, 170, { malo: 1 }); this.s.fx.golpe(16); this.suena('dragon', .8, .75, 0); }
    mundoVive(dt) {
      const p = this.p, o = this.ojo, e = this.e, C = this.C, preso = this.si('preso'), f = this.flechas, aire = this.si('viento') ? Math.sin(this.reloj * 1.7) * 90 * e : 0; let x = o.x, y = o.y, V = this.v.velocidad * e, da = false; p.y = C.y + C.h - 30 * e;
      if (!preso && !this.gana) {
        if (f) { x = o.x + f.x * 90 * e; y = o.y + f.y * 90 * e; V = this.v.velocidad * 1.1 * e; da = true; } else if (this.dedo) { x = this.dedo.x; y = this.dedo.y; V = 99e4; da = true; }
        else if (this.solo) { if ((this.piensa = (this.piensa || 0) - dt) <= 0) { this.piensa = .12; this.busca = this.mugre.cerca(o.x, o.y); } if (this.busca) { x = this.busca.x; y = this.busca.y; da = true; } }
        const dx = tope(x, C.x, C.x + C.w) - o.x, dy = tope(y, C.y, C.y + C.h) - o.y, d = Math.hypot(dx, dy); if (d > 1) { const m = Math.min(V * dt, d), paso = this.v.ancho * e; if (this.dedo) for (let k = paso; k < m; k += paso) this.friega(o.x + dx / d * k, o.y + dy / d * k, paso, true); o.x += dx / d * m; o.y += dy / d * m; }
      }
      o.vx = o.x + aire * (1 - .6 * (this.solo ? 1 : 0)); this.moja = da ? Math.min(1, this.moja + dt * 6) : Math.max(0, this.moja - dt * 5); p.x += (tope(o.x, C.x + 50 * e, C.x + C.w - 50 * e) - p.x) * Math.min(1, dt * (this.dedo ? 9 : 3)); p.mueve = Math.sin(this.reloj * 1.3) * (this.si('viento') ? 14 : 3) * e;
      if (da) { this.friega(o.vx, o.y, this.v.ancho * (this.si('presion') ? 1.75 : 1) * e); if (Math.random() < dt * 40) this.s.fx.chispas(o.vx, o.y, 2, ['#ffffff', '#9fe8ff'], 230 * e, 6); this.suena('n-agua', .22, 1, 950); }
      if (this.si('globos') && (this.otro = (this.otro || 0) - dt) <= 0) { this.otro = .7; this.tira(alAzar(['globo1', 'globo2']), PINTURAS, 4, this.deGlobo, { c: RASTRO.p, tam: 40 }); this.deGlobo = ''; }
    }
    actua(a, dt) {
      const e = this.e, C = this.C, o = this.ojo; if (a.t < 0) return;
      if (a.k === 'esponja') { a.x = C.x + a.t / a.dura * C.w; this.friega(a.x, a.y + Math.sin(a.t * 14) * 16 * e, 60 * e); }
      else if (a.k === 'nube') { a.x = C.x + C.w * (.5 + .42 * Math.sin(a.t * 1.3)); for (let i = 0; i < 2; i++) { const x = a.x + azar(-50, 50) * e, y = azar(a.y, C.y + C.h); this.friega(x, y, 19 * e, true); if (this.gotas.length < 60) this.gotas.push({ x, y: a.y, v: azar(600, 900) * e }); } }
      else if (a.k === 'paloma') { a.x += a.d * 150 * e * dt; if (a.x > C.x + C.w + 50 * e) a.d = -1; if (a.x < C.x - 60 * e) a.d = 1; if ((a.deja -= dt) <= 0) { a.deja = azar(.8, 1.4); if (a.x > C.x && a.x < C.x + C.w) this.tira('huevo', ['caca'], 2, '', { a: [a.x, azar(a.y + 60 * e, C.y + C.h * .8)], de: [a.x, a.y], alto: 0, dura: .6, tam: 12, c: '#fff7ea' }); } }
      else if (a.k === 'robot') { if ((a.piensa = (a.piensa || 0) - dt) <= 0) { a.piensa = .4; const l = this.mugre.manchas; a.meta = l.length ? l.reduce((m, x) => { const d = Math.hypot(x.x - a.x, x.y - a.y) + Math.max(0, 120 * e - Math.hypot(x.x - o.x, x.y - o.y)); return d < m[0] ? [d, x] : m; }, [1e9, null])[1] : this.mugre.cerca(a.x, a.y); } const m = a.meta; if (m) { const d = Math.hypot(m.x - a.x, m.y - a.y) || 1, q = Math.min(190 * e * dt, d); a.x += (m.x - a.x) / d * q; a.y += (m.y - a.y) / d * q; if (d < 5 * e) a.piensa = 0; } this.friega(a.x, a.y, 30 * e, true); }
      else if (a.k === 'bomberos' || a.k === 'elefante') { const g = a.k === 'elefante'; if ((a.piensa = (a.piensa || 0) - dt) <= 0) { a.piensa = .15; const m = this.mugre.manchas; a.meta = m.length ? m[m.length - 1] : this.mugre.cerca(a.x, a.y - 200 * e); } a.ox = a.ox ?? a.x; a.oy = a.oy ?? C.y + C.h * .5; const m = a.meta; if (m) { const d = Math.hypot(m.x - a.ox, m.y - a.oy) || 1, q = Math.min((g ? 620 : 520) * e * dt, d); a.ox += (m.x - a.ox) / d * q; a.oy += (m.y - a.oy) / d * q; } this.friega(a.ox, a.oy, (g ? 74 : 54) * e, true); if (Math.random() < dt * 30) this.s.fx.chispas(a.ox, a.oy, 2, ['#ffffff', '#9fe8ff'], 260 * e, 7); }
      else if (a.k === 'camion' && a.malo) { if ((a.deja -= dt) <= 0 && this.mugre.manchas.length + this.tiros.length < TAPA + 12) { a.deja = .3; this.tira('bola', LODOS, 4, '', { de: [a.x, a.y - 60 * e] }); } }
      else if (a.k === 'mono') { if (a.t < 14) { if ((a.deja -= dt) <= 0) { a.deja = .55; if (this.mugre.manchas.length < TAPA + 12) this.tira('bola', LODOS, 5, '', { de: [a.x, a.y - 150 * e], a: Math.random() < .35 ? [this.p.x, this.p.y - 60 * e] : undefined }); } } else if (!a.rinde) { a.rinde = 1; this.cartel('', '¡El mono se rindió!', '#7dff8a', 'monomal'); this.suena('gong', .6); this.circulo(C.x + C.w / 2, C.y + C.h / 2, 170); } }
    }
    chorro(g, x0, y0, x1, y1, ancho, al = 1) {
      const R = this.reloj, d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, mx = (x0 + x1) / 2 + nx * d * .06, my = (y0 + y1) / 2 + ny * d * .06 - d * .05; g.save(); g.lineCap = 'round'; g.globalAlpha = al;
      const n = 12, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = Math.sin(R * 38 - i * 1.6) * ancho * .08 * t; return [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1 + nx * s, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1 + ny * s]; });
      for (const [c, k] of [['rgba(90,190,255,.45)', 1.25], ['rgba(170,228,255,.85)', .85], ['#ffffff', .36]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= n; i++) { const w = ancho * k * (.18 + .5 * i / n); g.lineTo(P[i][0] + nx * w, P[i][1] + ny * w); } for (let i = n; i >= 0; i--) { const w = ancho * k * (.18 + .5 * i / n); g.lineTo(P[i][0] - nx * w, P[i][1] - ny * w); } g.fill(); }
      const s = ancho * (1.05 + Math.sin(R * 30) * .1), q = g.createRadialGradient(x1, y1, 0, x1, y1, s * 1.5); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.45, 'rgba(200,240,255,.6)'); q.addColorStop(1, 'rgba(160,225,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x1, y1, s * 1.5, 0, 7); g.fill(); g.restore();
    }
    pintaMundo(g, v, L) {
      const C = this.C, u = this.u, e = this.e, R = this.reloj, p = this.p, o = this.ojo; this.cubre(g, this.fondo(), v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80, .4); this.destellos(g); this.mugre.dibuja(g);
      let d = g.createLinearGradient(0, v.y, 0, C.y + 14 * u); d.addColorStop(0, 'rgba(20,10,12,.92)'); d.addColorStop(.75, 'rgba(20,10,12,.6)'); d.addColorStop(1, 'rgba(20,10,12,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 54 * u); d = g.createLinearGradient(0, C.y + C.h - 20 * u, 0, C.y + C.h + 30 * u); d.addColorStop(0, 'rgba(28,18,20,0)'); d.addColorStop(1, 'rgba(28,18,20,.94)'); g.fillStyle = d; g.fillRect(v.x - 40, C.y + C.h - 20 * u, v.ancho + 80, v.alto);
      const atras = this.gente.filter(a => /robot|esponja|nube|paloma|pulpo/.test(a.k)), delante = this.gente.filter(a => !atras.includes(a)); this.nombres(g, L);
      for (const a of atras) this.pintaActor(g, a); g.strokeStyle = 'rgba(190,232,255,.8)'; g.lineWidth = 3 * u; g.beginPath(); for (const q of this.gotas) { g.moveTo(q.x, q.y); g.lineTo(q.x, q.y + 16 * e); q.y += q.v / 60; } g.stroke(); this.gotas = this.gotas.filter(q => q.y < C.y + C.h);
      // El andamio con sus cuerdas, y quien limpia.
      const X = p.x + p.mueve, Y = p.y + 14 * e; g.strokeStyle = '#d9c2a0'; g.lineWidth = 3.4 * e; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(X + s * 62 * e - p.mueve * 1.6, v.y - 20); g.lineTo(X + s * 62 * e, Y - 34 * e); } g.stroke();
      const preso = this.si('preso'), an = Math.atan2(o.y - (Y - 70 * e), o.vx - X), k = this.gana ? 'feliz' : preso ? this.hasta.preso - R > .55 ? 'tomatazo' : 'mareo' : this.moja < .1 && !this.solo ? this.si('paraguas') ? 'sombrilla' : 'ok' : an > -.32 && an < 1.6 ? 'ladod' : an < -2.82 || an > 1.6 ? 'ladoi' : an < -1.88 ? 'izq' : an > -1.26 ? 'der' : 'arr';
      const punta = { arr: [0, 128], izq: [-46, 118], der: [46, 118], ladoi: [-56, 78], ladod: [56, 78] }[k], salta = this.gana ? Math.abs(Math.sin(R * 6)) * 16 * e : 0; g.fillStyle = '#3a3034'; g.fillRect(X - 74 * e, Y - 2 * e, 148 * e, 9 * e); this.yo(g, k, X, Y - salta, 106, { giro: preso ? Math.sin(R * 18) * .05 : 0 });
      if (punta && this.moja > .1) this.chorro(g, X + punta[0] * e, Y - punta[1] * e, o.vx, o.y, 17 * e * (this.si('presion') ? 1.7 : 1), this.moja); this.pon(g, 'andamio', X, Y + 34 * e, 96, { sx: 1.3 });
      if (this.si('paraguas') && k !== 'sombrilla') this.pon(g, 'paraguas', X, Y - 108 * e, 92, { medio: true, giro: .72 + Math.sin(R * 4) * .05 });
      for (const a of delante) this.pintaActor(g, a); this.pintaTiros(g, L, true);
      if (this.barre) { const x = C.x - 80 * e + (C.w + 160 * e) * this.barre.t, w = 130 * e; ['#ff4d4d', '#ff9d3c', '#ffe14d', '#5dde6a', '#4db4ff', '#a06bff'].forEach((c, i) => { g.fillStyle = c; g.globalAlpha = .85; g.beginPath(); g.moveTo(x - i * w / 6, C.y - 10 * u); g.quadraticCurveTo(x + 60 * e - i * w / 6, C.y + C.h / 2, x - i * w / 6, C.y + C.h); g.lineTo(x - (i + 1) * w / 6, C.y + C.h); g.quadraticCurveTo(x + 60 * e - (i + 1) * w / 6, C.y + C.h / 2, x - (i + 1) * w / 6, C.y - 10 * u); g.fill(); }); g.globalAlpha = 1; this.pon(g, 'arcoiris', x, C.y + C.h * .4, 110, { medio: true }); }
    }
    pintaActor(g, a) {
      const e = this.e, R = this.reloj; if (a.t < 0) return; const q = Math.min(1, a.t * 3, (a.dura - a.t) * 2); if (q <= 0) return;
      if (a.k === 'esponja') this.pon(g, 'esponja', a.x, a.y + Math.sin(a.t * 14) * 16 * e, 104, { medio: true, giro: Math.sin(a.t * 14) * .2 });
      else if (a.k === 'nube') this.pon(g, 'nube', a.x, a.y - 30 * e, 104 * q, { medio: true, sx: 1 + Math.sin(R * 4) * .04 });
      else if (a.k === 'paloma') this.pon(g, 'paloma', a.x, a.y + Math.sin(a.t * 5) * 9 * e, 58, { medio: true, v: a.d < 0, paso: R * 2.6, modo: 'vuela' });
      else if (a.k === 'robot') this.pon(g, 'robot', a.x, a.y, 66 * q, { medio: true, giro: Math.sin(R * 9) * .05, paso: R * 1.5 });
      else if (a.k === 'pulpo') this.pon(g, 'pulpo', a.x, a.y, 180 * q, { medio: true, paso: R * .9, modo: 'respira' });
      else { const v = a.l ? 1 : -1, y = a.y + (1 - q) * 160 * e; if (a.k === 'mono') { const m = a.t > 14; this.pon(g, m ? 'monomal' : 'mono', a.x, y, m ? 150 : 176, { v: a.l === 0, giro: m ? 0 : Math.sin(R * 7) * .05, paso: R * 1.1, modo: 'respira' }); return; }
        if (a.k !== 'camion' && a.ox != null && q === 1) this.chorro(g, a.x - v * (a.k === 'elefante' ? 34 : 30) * e, y - (a.k === 'elefante' ? 128 : 96) * e, a.ox, a.oy, (a.k === 'elefante' ? 34 : 26) * e); this.pon(g, a.k, a.x, y, a.k === 'elefante' ? 150 : 110, { v: a.k === 'elefante' ? a.l === 0 : a.l === 1, giro: Math.sin(R * 20) * .012, sy: 1 + Math.sin(R * 5) * .02 }); }
    }
  }
  const O_PARED = {
    clave: 'pared', ref: 'ok', renglones: true, columnas: ['LIMPIAR', 'ENSUCIAR'], rotulo: 'SUCIEDAD RESTANTE', simpleBien: 'agua', bien: ['agua', 'esponja', 'robot', 'bomberos', 'arcoiris'], color: [96, 86, 74, .95], manchas: LODOS, unidad: ['mancha', 'manchas'], corto: 'mugre', lugares: 'Murales limpios', simple: 'tomate', poco: 5, tituloMio: 'Limpiar o ensuciar', premioIcono: 'feliz',
    mundos: [{ clave: 'selva', nombre: 'Mural de la selva', pide: 1 }, { clave: 'mar', nombre: 'Mural del mar', pide: 1.5 }, { clave: 'dragon', nombre: 'Mural del dragón', pide: 2 }, { clave: 'fiesta', nombre: 'Mural de la fiesta', pide: 2.5 }, { clave: 'espacio', nombre: 'Mural del espacio', pide: 3 }],
    eventos: EV_PARED, dibujos: { agua: 'chorro', esponja: 'esponja', robot: 'robot', bomberos: 'bomberos', arcoiris: 'arcoiris', tomate: 'cajon', huevo: 'huevos', globo: 'globos', camion: 'camion' }, dura: { presion: 12, paraguas: 12, viento: 12, espuma: 12, globos: 12, elefante: 14 },
    formas: { tomate: { aire: ['tomate'], manchas: TOMATES, c: RASTRO.t }, huevo: { aire: ['huevo'], manchas: HUEVOS, c: RASTRO.h }, globo: { aire: ['globo1', 'globo2'], manchas: PINTURAS, c: RASTRO.p }, camion: { aire: ['bola'], manchas: LODOS, c: RASTRO.m } },
    opciones: [[1, 'Echar agua'], [2, 'Tirar tomates']], si: /^(1|ayuda|ayudo|agua|limpia|limpiar)$/, no: /^(2|tomate|tomates|ensucia|ensuciar)$/, logro: t => `¡${t.nombre} limpio!`, dica: 'Limpia solo. Arrastra para apuntar tú',
    mando: 'Pon el dedo donde quieras y el chorro va para allá. En computadora, con las flechas.', ajustes: [['meta', 'Cuánta mugre hay al empezar', n => `${miles(n)} manchas`], ['velocidad', 'Qué tan rápido limpia solo', miles], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: () => [['feliz', 'Cómo se gana', 'El número es la suciedad que falta. Baja con el agua y con los regalos de limpiar; sube con los de ensuciar. Al llegar a cero suma una victoria y pasa a otra pared.'], ['mareo', 'Si le pegan al limpiador', 'Se marea un momento y deja de echar agua.'], ['chorro', 'Escribe 1 o 2', 'Con 1 echan agua y sus regalos limpian; con 2 tiran tomates con su nombre y sus regalos ensucian.']],
  };

  const valores = (meta, vel, ancho) => [{ k: 'meta', nombre: 'Manchas al empezar', v: meta, min: 20, max: 100000, unidad: 'manchas' }, { k: 'velocidad', nombre: 'Rapidez', v: vel, min: 80, max: 1500, unidad: `normal: ${vel}` }, { k: 'ancho', nombre: 'Ancho de lo que limpia', v: ancho, min: 12, max: 120, unidad: `normal: ${ancho}` }, { k: 'mancha', nombre: 'Lo más grande que cae de una vez', v: 6, min: 1, max: 200, unidad: 'manchas' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }];
  const premios = l => l.map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'manchas' })), pruebas = [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]];
  Juegos.registrar('pared', { titulo: 'Pared limpia', musica: 'pared', Juego: Pared, pixeles: 9e5, icono: iconos('pared'), pruebas, edicion: { bien: O_PARED.bien, formas: { agua: 'Limpia: cubetazo de agua', esponja: 'Limpia: esponja', robot: 'Limpia: robot', bomberos: 'Limpia: bomberos', arcoiris: 'Limpia: arcoíris', tomate: 'Ensucia: tomates', huevo: 'Ensucia: huevos', globo: 'Ensucia: globos de pintura', camion: 'Ensucia: camión de lodo' }, dibujos: O_PARED.dibujos, premios: premios([['agua', 1, 5], ['tomate', 1, 5], ['esponja', 10, 50], ['huevo', 10, 50], ['robot', 30, 150], ['globo', 30, 150], ['bomberos', 100, 500], ['camion', 100, 500], ['arcoiris', 500, 2500], ['camion', 500, 2500]]), eventos: EV_PARED, valores: valores(1500, 170, 24) } });
})();
