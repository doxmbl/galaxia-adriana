'use strict';
/* Defiende la casa: cada regalo manda zombis con el nombre de quien donó. La abuela los saca a sartenazos antes de que rompan la puerta. */
(() => {
  const { tope, azar } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO } = JuegoChat;
  // Oficinista, corredor, grandote, cocinero y jefe: cuánto aguantan, qué tan rápido van y cuánto miden.
  const CLASES = [null, { vida: 1, v: 44, alto: 92, dano: 3 }, { vida: 1, v: 82, alto: 90, dano: 3 }, { vida: 3, v: 30, alto: 112, dano: 6 }, { vida: 2, v: 46, alto: 98, dano: 4 }, { vida: 14, v: 26, alto: 176, dano: 12 }], LLENO = 26;
  const EVENTOS = tabla([
    ['sarten', 'sarten', 'Sartén de fuego', 'Cada golpe tumba a los de alrededor durante 12 segundos.', 5, 1], ['rapidos', 'tenis', 'Tenis veloces', 'Los zombis corren durante 12 segundos.', 5],
    ['cafe', 'taza', 'Café', 'Corre y pega al doble durante 12 segundos.', 10, 1], ['manos', 'manos', 'Manos', 'Salen manos del piso y la frenan durante 12 segundos.', 10],
    ['tablas', 'tablas', 'Tablas', 'Arregla la puerta: 30 de vida.', 20, 1], ['niebla', 'niebla', 'Niebla', 'Casi no se ve nada durante 10 segundos.', 20],
    ['perro', 'perro', 'Perro bravo', 'Un perro persigue zombis durante 12 segundos.', 30, 1], ['gordo', 'k3', 'Gigantes', 'Llegan tres zombis enormes que aguantan mucho.', 30],
    ['cactus', 'cactus', 'Cactus', 'Cinco cactus tumban al que los pise durante 15 segundos.', 50, 1], ['murci', 'murci', 'Vampiros', 'Murciélagos que la marean durante 15 segundos si la alcanzan.', 50],
    ['torreta', 'torreta', 'Tomatero', 'Dispara sola durante 14 segundos.', 99, 1], ['fiesta', 'radio', 'Fiesta zombi', 'Bailan durante 14 segundos y así cuesta más pegarles.', 99],
    ['rayo', 'rayo', 'Rayo', 'Tumba de una vez a todos los que se ven.', 199, 1], ['horda', 'horda', 'Horda', 'Salen quince zombis de golpe.', 199],
    ['tractor', 'tractor', 'Tractor', 'Pasa tres veces y se lleva a todos por delante.', 299, 1], ['luna', 'luna', 'Luna roja', 'Los zombis aguantan y pegan el doble durante 14 segundos.', 299],
    ['sol', 'sol', 'Amanece', 'Sale el sol 12 segundos: los zombis se deshacen y la puerta queda nueva.', 500, 1], ['jefe', 'puno', 'Rey zombi', 'Llega el rey con corona. Aguanta catorce golpes y rompe la puerta rápido.', 500],
  ]);
  class Zombis extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    zona(C, u) { this.casaAlto = this.bajo ? 104 : 138; }
    midio(C) { const e = this.e; this.casa = this.casa || {}; const c = this.casa; c.x = C.x + C.w / 2; c.y = C.y + C.h - 4 * e; c.w = this.casaAlto * .62 * e; c.puerta = c.y - 22 * e; this.linea = C.y + C.h * (this.bajo ? .2 : .26); }
    mueve(f) { for (const l of [[this.p], this.z, this.gente, this.balas, this.caidos]) for (const o of l || []) if (o) [o.x, o.y] = f(o.x, o.y); }
    prepara(n, g) { this.z = []; this.gente = []; this.balas = []; this.caidos = []; this.cola = [{ k: 0, n: Math.max(1, Math.round(n)), de: '' }]; this.vida = g ? tope(g.vida ?? 100, 1, 100) : 100; this.hechosAqui = g ? g.hechosAqui || 0 : 0; this.p = { x: this.casa.x, y: this.casa.y - 120 * this.e, mira: 1, pega: 0, t: 0, vel: 0 }; this.sale = .6; this.cayo = 0; this.tiembla = 0; }
    guardaMio() { return { vida: this.vida, hechosAqui: this.hechosAqui }; }
    get faltan() { let n = 0; for (const c of this.cola || []) n += c.n; for (const z of this.z || []) n += z.n; return this.z ? n : 1; }
    set faltan(n) { }
    cambiaMeta(d) { d = Math.round(d); if (d > 0) this.cola.push({ k: 0, n: d, de: '' }); else { for (const c of this.cola) { const q = Math.min(c.n, -d); c.n -= q; d += q; } this.cola = this.cola.filter(c => c.n > 0); } }
    lleva() { return [this.v.puerta ? `Puerta ${Math.max(0, Math.ceil(this.vida))} de 100` : `Tumbados ${miles(this.puntos)}`, `Tumbados ${miles(this.puntos)}`]; }
    apoya(b, q) { if (b === 0) { const l = this.z.slice().sort((a, c) => c.y - a.y).slice(0, 3); for (const z of l) this.golpea(z, 2, 0, -1); if (this.v.puerta) this.vida = Math.min(100, this.vida + 2); this.s.avisa(`${q} ayudó a la abuela`); } else { this.cola.unshift({ k: 1, n: 2, de: q }); this.s.avisa(`${q} mandó dos zombis`); } }
    premio(k, n, quien, callado) {
      n = Math.max(1, Math.round(n)); const c = { zombi: 1, cocinero: 4, gordo: 3, jefe: 5 }[k]; if (!callado) { this.suena('n-zombi', .5, azar(.85, 1.1), 200); }
      const gen = quien ? 1 : 0; if (c === 5) { this.cola.splice(gen, 0, { k: 5, n: Math.min(n, 1), de: quien, solo: 1 }); n -= 1; this.s.fx.golpe(12); } if (n > 0) { this.cola.splice(this.cola.length ? Math.min(this.cola.length, 1) : 0, 0, { k: c === 5 ? 0 : c, n, de: quien }); } if (this.cola.length > 60) { const [a, b] = this.cola.splice(this.cola.length - 2, 2); this.cola.push({ ...b, n: a.n + b.n }); } this.turno = 0;
    }
    /** Sale uno: cuenta por uno solo o por varios si hay demasiados, así el teléfono no se traba. */
    nace(c, cual, de, n, o = {}) {
      const C = this.C, e = this.e, t = CLASES[cual], l = Math.random(), alto = C.w > C.h * 1.3, x = alto && l < .5 ? (l < .25 ? C.x - 20 * e : C.x + C.w + 20 * e) : azar(C.x + 20 * e, C.x + C.w - 20 * e), y = alto && l < .5 ? C.y + C.h * azar(.15, .6) : C.y - azar(0, 26) * e;
      const z = { c: cual, x, y, vida: t.vida * (n > 4 ? 2 : 1), n, de, v: t.v * azar(.85, 1.15), t: azar(0, 9), muerde: 0, golpe: 0, nace: this.reloj, ...o }; z.max = z.vida; this.z.push(z); return z;
    }
    ev_sarten() { this.suena('n-sarten', .8, .7); }
    ev_rapidos() { this.suena('n-zombi', .7, 1.4); }
    ev_cafe() { }
    ev_tablas() { this.vida = Math.min(100, this.vida + 30); this.suena('n-puerta', .7, 1.3); this.s.fx.chispas(this.casa.x, this.casa.puerta, 18, ['#ffe38f', '#7dff8a'], 320 * this.e, 8); }
    ev_perro(de) { this.gente.push({ k: 'perro', t: 0, dura: 12, x: this.casa.x, y: this.casa.y - 60 * this.e, de, d: 1 }); this.suena('p-perro', .8, 1.2); }
    ev_gordo(de) { this.cola.unshift({ k: 3, n: 3, de, ya: 1 }); this.s.fx.golpe(8); }
    ev_cactus(de) { const C = this.C; for (let i = 0; i < 5; i++) this.gente.push({ k: 'cactus', t: -i * .12, dura: 15, x: C.x + C.w * (.1 + i * .2), y: C.y + C.h * (.42 + (i % 2) * .14), de: i === 2 ? de : '' }); }
    ev_murci(de) { for (let i = 0; i < 4; i++) this.gente.push({ k: 'murci', t: -i * .4, dura: 15, x: i % 2 ? this.C.x - 30 : this.C.x + this.C.w + 30, y: this.C.y + this.C.h * azar(.1, .5), de: i ? '' : de, fase: i * 1.7 }); this.suena('p-halcon', .6, 1.4); }
    ev_torreta(de) { this.gente.push({ k: 'torreta', t: 0, dura: 14, x: this.casa.x + (this.p.x < this.casa.x ? 1 : -1) * this.casa.w * 1.5, y: this.casa.y - 6 * this.e, de, tira: 0 }); }
    ev_rayo() { this.suena('n-rayo', 1); this.s.fx.golpe(16); this.flash = 1; this.rayos = this.z.map(z => ({ x: z.x, y: z.y })).slice(0, 14); for (const z of [...this.z]) this.golpea(z, z.c === 5 ? 6 : 99, 0, 1, true); }
    ev_horda(de) { this.cola.unshift({ k: 0, n: 15, de, ya: 1 }); this.s.fx.golpe(10); this.suena('n-zombi', .9, .7); }
    ev_tractor(de) { for (let i = 0; i < 3; i++) this.gente.push({ k: 'tractor', t: -i * 1.9, dura: 2.2, d: i % 2 ? -1 : 1, x: 0, y: this.C.y + this.C.h * (.62 - i * .2), de: i ? '' : de }); this.suena('derrumbe', .7); }
    ev_luna() { this.suena('cuerno', .7, .6); }
    ev_sol() { this.vida = 100; this.suena('n-brilla', 1); this.hasta.luna = this.hasta.niebla = 0; }
    ev_jefe(de) { this.cola.unshift({ k: 5, n: 1, de, solo: 1, ya: 1 }); this.s.fx.golpe(18); this.suena('dragon', .9, .7, 0); }
    /** Le pega a un zombi. Si se queda sin vida sale volando. */
    golpea(z, fuerza, dx = 0, dy = -1, callado) {
      const e = this.e; if (z.ido) return; z.vida -= fuerza / (this.si('luna') ? 2 : 1); z.golpe = this.reloj; if (z.c !== 5) { z.x += dx * 20 * e; z.y += dy * 20 * e; } if (!callado) this.s.fx.chispas(z.x, z.y - 46 * e, 6, ['#ffffff', '#ffe38f', '#9be35a'], 300 * e, 7);
      if (z.vida <= 1e-6) { z.ido = 1; this.puntos += z.n; this.hechosAqui += z.n; if (this.caidos.length < 40) this.caidos.push({ c: z.c, x: z.x, y: z.y, dx: dx * 300 + azar(-60, 60), t: 0, giro: azar(-7, 7) }); this.suena('golpe3', .4, azar(.8, 1.2), 60); if (z.c === 5) { this.cartel('', '¡Cayó el rey zombi!', BIEN, 'k5'); this.suena('gong', .7); this.s.fx.golpe(16); } if (z.n > 1) this.s.fx.texto(z.x, z.y - 90 * e, `-${z.n}`, ORO, 22 * this.u); }
    }
    marea(s) { if (this.si('mareada') || this.si('ya_paso') || this.gana) return; this.hasta.mareada = this.reloj + s; this.hasta.ya_paso = this.reloj + s + 1.6; this.suena('n-resbala', .6); }
    rompe() { this.cayo = 2.4; this.vida = 0; this.cartel('', '¡Rompieron la puerta! Otra vez', MAL, 'susto'); this.s.fx.golpe(20); this.suena('derrumbe', 1); }
    /** Los que ya había tumbado aquí vuelven a faltar. */
    regresa() { const n = this.faltan + this.hechosAqui; this.hasta = {}; this.velo = 1; this.prepara(n, null); this.guardar(); }
    termina() { this.gente = []; this.balas = []; }
    juega(dt) {
      const p = this.p, e = this.e, C = this.C, R = this.reloj, casa = this.casa; p.t += dt; this.tiembla = Math.max(0, this.tiembla - dt * 4); this.flash = Math.max(0, (this.flash || 0) - dt * 2.5); for (const c of this.caidos) c.t += dt; this.caidos = this.caidos.filter(c => c.t < .9);
      if (this.cayo > 0) { if ((this.cayo -= dt) <= 0) { this.cayo = 0; this.regresa(); } return; }
      // Salen zombis: por turnos entre quienes mandaron, para que todos vean su nombre.
      if (!this.gana && this.cola.length && (this.sale -= dt) <= 0) {
        const total = this.faltan, i = this.cola[0].ya ? 0 : (this.turno = ((this.turno || 0) + 1) % this.cola.length), c = this.cola[i], prisa = c.ya || total > 120; this.sale = c.ya ? .12 : total > 400 ? .16 : total > 120 ? .32 : this.v.ritmo / 10 * azar(.75, 1.25);
        if (this.z.length < LLENO + (c.ya ? 14 : 0)) { const n = c.solo ? c.n : Math.min(c.n, total > 3000 ? 40 : total > 800 ? 12 : total > 250 ? 4 : 1), cual = c.k || (Math.random() < .45 ? 1 : Math.random() < .55 ? 2 : Math.random() < .7 ? 4 : 3); this.nace(c, cual, c.de, n, prisa ? {} : {}); if ((c.n -= n) <= 0) this.cola.splice(i, 1); }
      }
      this.anda(dt); const sol = this.si('sol'), rapido = this.si('rapidos') ? 1.75 : 1, fiesta = this.si('fiesta');
      for (const z of this.z) {
        z.t += dt; const t = CLASES[z.c], tx = tope(z.x, casa.x - casa.w * .72, casa.x + casa.w * .72), ty = casa.puerta + (Math.abs(z.x - casa.x) > casa.w ? 14 * e : 0), dx = tx - z.x, dy = ty - z.y, d = Math.hypot(dx, dy); z.dx = dx / (d || 1); if (sol) { z.vida -= dt * (z.c === 5 ? 2.4 : 1.3); if (Math.random() < dt * 5) this.s.fx.chispas(z.x, z.y - 40 * e, 1, ['#fff1a8', '#ffb43d'], 120 * e, 6); if (z.vida <= 0) { this.golpea(z, 99, 0, -1, true); continue; } }
        if (R - z.golpe < .22) continue; const lejos = 20 * e + (z.c === 5 ? 20 * e : 0);
        if (d > lejos) { const v = z.v * this.v.rapidez / 100 * rapido * e * (fiesta ? .8 : 1); z.x += dx / d * v * dt + (fiesta ? Math.sin(z.t * 9) * 80 * e * dt : Math.sin(z.t * 2) * 10 * e * dt); z.y += dy / d * v * dt; }
        else if ((z.muerde -= dt) <= 0) { z.muerde = .95; z.ataca = R; this.tiembla = 1; this.suena('n-puerta', .5, azar(.85, 1.1), 130); this.s.fx.chispas(z.x, casa.puerta - 30 * e, 4, ['#c98a4b', '#8a5a2d'], 200 * e, 6); if (this.v.puerta && !this.gana) { this.vida -= t.dano * (this.si('luna') ? 2 : 1) * 10 / this.v.puerta; if (this.vida <= 0) { this.rompe(); break; } } }
      }
      // Que no se encimen todos en el mismo punto.
      for (let i = 0; i < this.z.length; i++) for (let j = i + 1; j < this.z.length; j++) { const a = this.z[i], b = this.z[j], dx = b.x - a.x, dy = b.y - a.y, m = 26 * e, d = Math.abs(dx) + Math.abs(dy); if (d < m) { const q = (m - d) * .12 * Math.sign(dx || (i % 2 ? 1 : -1)); a.x -= q; b.x += q; } }
      this.z = this.z.filter(z => !z.ido); for (const a of this.gente) { a.t += dt; if (a.t > 0) this.actua(a, dt); } this.gente = this.gente.filter(a => a.t < a.dura);
      for (const b of this.balas) { b.t += dt; const z = b.z; if (!z.ido) { b.tx = z.x; b.ty = z.y - 46 * e; } const d = Math.hypot(b.tx - b.x, b.ty - b.y), v = 760 * e * dt; if (d <= v) { b.t = 99; if (!z.ido) this.golpea(z, 1.5, 0, -.5); this.s.fx.chispas(b.tx, b.ty, 6, ['#ff4a36', '#ffb0a0'], 240 * e, 6); } else { b.x += (b.tx - b.x) / d * v; b.y += (b.ty - b.y) / d * v; } } this.balas = this.balas.filter(b => b.t < 3);
    }
    /** La abuela: va hacia el dedo, las flechas o, sola, hacia el que está más cerca de la puerta. Pega sin que se lo pidan. */
    anda(dt) {
      const p = this.p, e = this.e, C = this.C, casa = this.casa, cafe = this.si('cafe'), f = this.flechas; p.pega = Math.max(0, p.pega - dt); p.vel = 0; if (this.si('mareada') || this.gana) return; let dx = 0, dy = 0, d = 99 * e;
      if (f) { dx = f.x; dy = f.y; } else if (this.dedo) { dx = this.dedo.x - p.x; dy = this.dedo.y + 10 * e - p.y; d = Math.hypot(dx, dy); }
      else if (this.solo) { let m = null, v = 1e9; for (const z of this.z) { if (z.y < this.linea - 26 * e) continue; const q = Math.hypot(z.x - p.x, z.y - p.y) * .8 + Math.hypot(z.x - casa.x, z.y - casa.puerta) * 1.1; if (q < v) { v = q; m = z; } } if (m) { const l = m.x > p.x ? -1 : 1; dx = m.x + l * 30 * e - p.x; dy = m.y + 4 * e - p.y; } else { dx = casa.x - p.x; dy = casa.puerta - 40 * e - p.y; } d = Math.hypot(dx, dy); }
      const n = Math.hypot(dx, dy); if (n && d > 5 * e) { const v = Math.min(this.v.velocidad * e * (cafe ? 1.7 : 1) * (this.si('manos') ? .5 : 1), d * 10); p.x = tope(p.x + dx / n * v * dt, C.x + 14 * e, C.x + C.w - 14 * e); p.y = tope(p.y + dy / n * v * dt, this.linea, C.y + C.h - 2 * e); p.vel = v; if (Math.abs(dx) > 3 * e) p.mira = Math.sign(dx); }
      if (p.pega <= 0) {
        const r = this.v.alcance * e, l = this.z.filter(z => !z.ido && Math.hypot(z.x - p.x, (z.y - p.y) * 1.15) < r + (z.c === 5 ? 34 * e : 0)); if (!l.length) return; l.sort((a, b) => b.y - a.y); const z = l[0], lado = Math.sign(z.x - p.x) || p.mira, fuego = this.si('sarten'); p.mira = lado; p.pega = cafe ? .19 : .36; p.golpe = this.reloj; this.suena('n-sarten', .45, azar(.9, 1.15), 80);
        if (this.si('fiesta') && Math.random() < .4) { this.s.fx.texto(z.x, z.y - 90 * e, '¡Falló!', MAL, 20 * this.u); return; } for (const q of fuego ? l : l.slice(0, 2)) this.golpea(q, fuego ? 2 : 1, lado, -.35); if (fuego) { this.s.fx.onda(p.x + lado * 20 * e, p.y - 40 * e, r * 1.2, '#ff9d3c'); this.s.fx.chispas(p.x + lado * 30 * e, p.y - 40 * e, 10, ['#ff9d3c', '#ff5a2d', '#ffe38f'], 420 * e, 9); }
      }
    }
    actua(a, dt) {
      const e = this.e, C = this.C, p = this.p;
      if (a.k === 'perro') { let m = null, v = 1e9; for (const z of this.z) { const d = Math.hypot(z.x - a.x, z.y - a.y); if (d < v && z.y > C.y) { v = d; m = z; } } if (m) { a.d = Math.sign(m.x - a.x) || a.d; const q = Math.min(290 * e * dt, v); a.x += (m.x - a.x) / (v || 1) * q; a.y += (m.y - a.y) / (v || 1) * q; if (v < 34 * e && (a.muerde = (a.muerde || 0) - dt) <= 0) { a.muerde = .32; this.golpea(m, 1.5, a.d, -.3); } } }
      else if (a.k === 'cactus') { for (const z of this.z) if (Math.hypot(z.x - a.x, z.y - a.y) < 34 * e && this.reloj - z.golpe > .5) this.golpea(z, 2, Math.sign(z.x - a.x) || 1, -.8); }
      else if (a.k === 'murci') { const d = Math.hypot(p.x - a.x, p.y - 50 * e - a.y) || 1, v = 120 * e; a.x += (p.x - a.x) / d * v * dt + Math.cos(a.t * 4 + a.fase) * 130 * e * dt; a.y += (p.y - 50 * e - a.y) / d * v * dt + Math.sin(a.t * 5 + a.fase) * 110 * e * dt; if (d < 30 * e) { this.marea(1.1); a.y -= 120 * e; } }
      else if (a.k === 'torreta') { if ((a.tira -= dt) <= 0 && this.z.length) { a.tira = .38; const z = this.z.reduce((m, q) => q.y > m.y ? q : m); a.x > z.x ? a.d = -1 : a.d = 1; this.balas.push({ x: a.x, y: a.y - 70 * e, z, tx: z.x, ty: z.y, t: 0 }); a.dio = this.reloj; this.suena('aire2', .35, 1.3, 90); } }
      else if (a.k === 'tractor') { const q = a.t / a.dura; a.x = C.x - 130 * e + (C.w + 260 * e) * (a.d > 0 ? q : 1 - q); for (const z of this.z) if (Math.abs(z.x - a.x) < 80 * e && Math.abs(z.y - a.y) < 84 * e) this.golpea(z, z.c === 5 ? 5 * dt * 10 : 99, a.d, -.6, true); this.s.fx.polvo(a.x - a.d * 60 * e, a.y, 2, '#c9a277'); }
    }
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, casa = this.casa; this.cubre(g, this.fondo(), v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80, .5);
      if (this.si('luna')) { g.fillStyle = 'rgba(150,10,30,.3)'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); this.pon(g, 'luna', C.x + C.w * .82, C.y + 50 * e, 84, { medio: true, giro: Math.sin(R) * .05 }); }
      const o = [];
      for (const z of this.z) o.push([z.y, () => this.pintaZombi(g, z)]);
      for (const a of this.gente) if (a.t > 0 && a.k !== 'murci') o.push([a.y, () => this.pintaActor(g, a)]); o.push([p.y, () => this.pintaYo(g)]);
      const q = this.v.puerta ? this.vida : 100, k = this.cayo ? 'c3' : q > 66 ? 'c1' : q > 33 ? 'c2' : 'c3', t = this.tiembla * Math.sin(R * 60) * 3 * e; o.push([casa.y - 44 * e, () => { this.sombra(g, casa.x, casa.y, this.casaAlto * .55, .35); this.pon(g, k, casa.x + t, casa.y + 6 * e, this.casaAlto); }]);
      o.sort((a, b) => a[0] - b[0]).forEach(x => x[1]());
      for (const c of this.caidos) { const x = c.x + c.dx * e * c.t, y = c.y - (260 * c.t - 300 * c.t * c.t) * e; this.pon(g, 'k' + c.c, x, y, CLASES[c.c].alto * .8, { giro: c.giro * c.t, al: (.9 - c.t) * 2.4 }); }
      for (const b of this.balas) { g.fillStyle = '#ff3b2d'; g.beginPath(); g.arc(b.x, b.y, 9 * e, 0, 7); g.fill(); g.fillStyle = '#ffb0a0'; g.beginPath(); g.arc(b.x - 3 * e, b.y - 3 * e, 3 * e, 0, 7); g.fill(); }
      if (this.si('manos')) for (let i = 0; i < 4; i++) this.pon(g, 'manos', p.x + Math.cos(i * 1.6) * 30 * e, p.y + Math.sin(i * 1.6) * 12 * e + 8 * e, 34, { giro: Math.sin(R * 6 + i) * .15 });
      for (const a of this.gente) if (a.k === 'murci' && a.t > 0) { this.pon(g, 'murci', a.x, a.y, 52, { medio: true, sy: 1 + Math.sin(R * 22 + a.fase) * .25, v: p.x < a.x }); this.dice(g, L, a.de, a.x, a.y - 34 * e, 14, '#ff9d80'); }
      if (this.si('fiesta')) { this.pon(g, 'radio', C.x + C.w - 50 * e, C.y + C.h * .74, 74, { sx: 1 + Math.sin(R * 12) * .06, sy: 1 - Math.sin(R * 12) * .06 }); g.globalAlpha = .13; for (let i = 0; i < 4; i++) { g.fillStyle = ['#ff4da6', '#4db4ff', '#ffe14d', '#7dff8a'][i]; const x = C.x + C.w * (i + .5) / 4 + Math.sin(R * 3 + i) * 60 * e; g.beginPath(); g.moveTo(x, v.y); g.lineTo(x - 90 * e, v.y + v.alto); g.lineTo(x + 90 * e, v.y + v.alto); g.fill(); } g.globalAlpha = 1; }
      if (this.flash > 0 && this.rayos) { g.globalAlpha = this.flash; g.lineJoin = 'round'; for (const [c, w] of [['rgba(255,226,90,.7)', 18], ['#ffffff', 6]]) { g.strokeStyle = c; g.lineWidth = w * e; for (const r of this.rayos) { g.beginPath(); for (let i = 0; i <= 7; i++) g.lineTo(r.x + (i % 7 ? Math.sin(i * 5.3 + r.x) * 24 * e : 0), v.y + (r.y - v.y) * i / 7); g.stroke(); } } g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); g.globalAlpha = 1; }
      if (this.si('sol')) { const q = Math.min(1, (this.hasta.sol - R) * 2), X = C.x + C.w / 2, Y = C.y + 60 * e, r = Math.max(v.ancho, v.alto), d = g.createRadialGradient(X, Y, 20, X, Y, r); d.addColorStop(0, `rgba(255,236,150,${.75 * q})`); d.addColorStop(1, `rgba(255,170,60,${.08 * q})`); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); this.pon(g, 'sol', X, Y, 130, { medio: true, giro: Math.sin(R) * .1 }); }
      if (this.si('niebla')) { const q = Math.min(1, (this.hasta.niebla - R) * 1.5), X = p.x, Y = p.y - 40 * e, r = 175 * e, d = g.createRadialGradient(X, Y, r * .4, X, Y, r); d.addColorStop(0, 'rgba(196,206,216,0)'); d.addColorStop(1, `rgba(196,206,216,${.9 * q})`); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); for (let i = 0; i < 6; i++) this.pon(g, 'niebla', v.x + ((i * 230 * u + R * (20 + i * 8) * u) % (v.ancho + 300 * u)) - 150 * u, C.y + C.h * (i + .7) / 6, 90, { al: .5 * q }); }
      // Los nombres encima de todo: los más cercanos a la casa primero.
      const s = this.z.slice().sort((a, b) => b.y - a.y); let n = 0; for (const z of s) if (z.y - CLASES[z.c].alto * e > C.y - 24 * u && n < 14 && (z.de || z.n > 1 || z.c === 5)) { n++; const y = z.y - (CLASES[z.c].alto + 10) * e; this.dice(g, L, (z.de || (z.c === 5 ? 'Rey zombi' : '')) + (z.n > 1 ? ` x${z.n}` : ''), z.x, y, z.c === 5 ? 18 : 15, z.c === 5 ? MAL : ORO); if (z.max > 2) { const w = (z.c === 5 ? 80 : 40) * e; g.fillStyle = 'rgba(20,6,8,.8)'; g.fillRect(z.x - w / 2 - 2 * u, z.y - (CLASES[z.c].alto + 1) * e, w + 4 * u, 7 * u); g.fillStyle = '#ff5a4d'; g.fillRect(z.x - w / 2, z.y - (CLASES[z.c].alto + 1) * e + 2 * u, w * tope(z.vida / z.max, 0, 1), 3 * u); } }
      for (const a of this.gente) if (a.t > 0 && a.k !== 'murci') this.dice(g, L, a.de, a.x, a.y - 84 * e, 14, BIEN);
      if (this.v.puerta) { const w = 96 * e, y = casa.y - this.casaAlto * e - 4 * e; g.fillStyle = 'rgba(20,6,8,.85)'; g.fillRect(casa.x - w / 2 - 3 * u, y, w + 6 * u, 12 * u); g.fillStyle = q > 60 ? '#5dde6a' : q > 30 ? '#ffc53d' : '#ff4d3d'; g.fillRect(casa.x - w / 2, y + 3 * u, w * tope(q / 100, 0, 1), 6 * u); }
      const d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(20,10,12,.8)'); d.addColorStop(1, 'rgba(20,10,12,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u);
    }
    pintaZombi(g, z) {
      const e = this.e, R = this.reloj, t = CLASES[z.c], h = R - z.golpe, muerde = R - (z.ataca || -9) < .25, r = this.si('rapidos') ? 1.6 : 1, paso = z.t * (z.v / 14) * r, k = (Math.floor(paso) % 2 ? 'b' : 'a') + z.c, fiesta = this.si('fiesta'), n = Math.min(1, (R - z.nace) * 3); this.sombra(g, z.x, z.y, t.alto * .3 * n);
      this.pon(g, k, z.x, z.y + 4 * e - Math.abs(Math.sin(paso * 3.14)) * 4 * e, t.alto * n * (z.n > 1 ? 1.08 : 1), { v: z.dx < 0 && Math.abs(z.dx) > .3, giro: (h < .22 ? Math.sin(h * 40) * .25 : 0) + Math.sin(paso * 3.14) * .07 + (muerde ? .2 : 0) + (fiesta ? Math.sin(R * 9 + z.t) * .22 : 0), sx: h < .12 ? .82 : 1, sy: h < .12 ? 1.12 : 1 }); if (this.si('rapidos')) this.pon(g, 'tenis', z.x, z.y + 8 * e, 20);
    }
    pintaActor(g, a) {
      const e = this.e, R = this.reloj, q = Math.min(1, a.t * 4, (a.dura - a.t) * 3); if (q <= 0) return;
      if (a.k === 'perro') { this.sombra(g, a.x, a.y, 28); this.pon(g, 'perro', a.x, a.y + 4 * e - Math.abs(Math.sin(R * 15)) * 10 * e, 66 * q, { v: a.d < 0, giro: Math.sin(R * 15) * .1 }); }
      else if (a.k === 'cactus') { this.sombra(g, a.x, a.y, 20); this.pon(g, 'cactus', a.x, a.y + 4 * e, 62 * q, { giro: Math.sin(R * 3 + a.x) * .06 }); }
      else if (a.k === 'torreta') { const d = R - (a.dio || -9); this.sombra(g, a.x, a.y, 30); this.pon(g, 'torreta', a.x - (d < .1 ? a.d * 4 * e : 0), a.y + 4 * e, 88 * q, { v: a.d < 0, sy: d < .1 ? .92 : 1 }); }
      else if (a.k === 'tractor') { this.sombra(g, a.x, a.y, 70); this.pon(g, 'tractor', a.x, a.y + 8 * e + Math.sin(R * 40) * 2 * e, 132, { v: a.d < 0 }); }
    }
    pintaYo(g) {
      const p = this.p, e = this.e, R = this.reloj, h = R - (p.golpe || -9); let k = 'listo', giro = 0, v = p.mira < 0, b = 0, sx = 1;
      if (this.gana) { k = 'feliz'; b = Math.abs(Math.sin(R * 6)) * 18 * e; v = false; } else if (this.cayo) { k = 'susto'; v = false; } else if (this.si('mareada')) { k = 'mareo'; giro = Math.sin(R * 8) * .1; }
      else if (h < .09) { k = 'sube'; giro = -.12 * p.mira; } else if (h < .27) { k = 'pega'; giro = .1 * p.mira; sx = 1.06; } else if (this.si('cafe') && p.vel > 0) { k = 'corre'; b = Math.abs(Math.sin(R * 18)) * 6 * e; } else if (p.vel > 0) { k = Math.floor(R * 9) % 2 ? 'corre' : 'pega' + (v ? 'i' : 'd'); if (k !== 'corre') v = false; b = Math.abs(Math.sin(R * 14)) * 5 * e; }
      this.sombra(g, p.x, p.y, 28); if (this.si('sarten') || this.si('cafe')) { const r = 70 * e, d = g.createRadialGradient(p.x, p.y - 44 * e, 6, p.x, p.y - 44 * e, r); d.addColorStop(0, this.si('sarten') ? 'rgba(255,140,40,.6)' : 'rgba(255,230,140,.55)'); d.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = d; g.fillRect(p.x - r, p.y - 44 * e - r, r * 2, r * 2); }
      this.yo(g, k, p.x, p.y + 5 * e - b, 96, { v, giro, sx }); if (h < .2) { const l = p.mira, a = h / .2; g.strokeStyle = `rgba(255,255,255,${.85 * (1 - a)})`; g.lineWidth = 9 * e * (1 - a); g.lineCap = 'round'; g.beginPath(); g.arc(p.x + l * 14 * e, p.y - 44 * e, 48 * e, l > 0 ? -1.4 : 1.4 + 3.14, l > 0 ? -1.4 + a * 2.6 : 4.54 - a * 2.6, l < 0); g.stroke(); }
    }
  }
  const O = {
    clave: 'zombis', ref: 'ok', unidad: ['zombi', 'zombis'], simple: 'zombi', poco: 1, tituloMio: 'Mandar zombis', premioIcono: 'feliz',
    mundos: [{ clave: 'jardin', nombre: 'Jardín de la abuela', pide: 1 }, { clave: 'rancho', nombre: 'El rancho', pide: 1.5 }, { clave: 'nieve', nombre: 'Cabaña nevada', pide: 2 }],
    eventos: EVENTOS, dibujos: { zombi: 'a1', cocinero: 'a4', gordo: 'a3', jefe: 'a5' }, dura: { sarten: 12, rapidos: 12, cafe: 12, manos: 12, niebla: 10, fiesta: 14, luna: 14, sol: 12 },
    opciones: [[1, 'Ayuda a la abuela'], [2, 'Manda zombis']], si: /^(1|ayuda|ayudo|abuela|defiende)$/, no: /^(2|zombi|zombis|ataca|ataque)$/, logro: t => `¡Defendió: ${t.nombre}!`, dica: 'Pelea sola. Arrastra para llevarla tú',
    mando: 'Lleva a la abuela con el dedo: pega sola al que tenga cerca. En computadora, con las flechas.', ajustes: [['meta', 'Cuántos zombis hay al empezar', n => `${miles(n)} zombis`], ['puerta', 'Qué tanto aguanta la puerta', n => n ? miles(n) : 'nunca se rompe']],
    reglas: v => [['feliz', 'Cómo se gana', 'La barra son los zombis que faltan. Cada regalo manda más con el nombre de quien donó. Al llegar a cero pasa a otra casa.'], ...(v.puerta ? [['c3', 'Si rompen la puerta', 'Empieza otra vez esa casa y vuelven los zombis que ya había tumbado.']] : []), ['escudo', 'Escribe 1 o 2', 'Con 1 le ayudan a pegar y sus regalos la defienden; con 2 mandan dos zombis con su nombre.']],
  };
  Juegos.registrar('zombis', {
    titulo: 'Defiende la casa', musica: 'zombis', Juego: Zombis, pixeles: 9e5, icono: iconos('zombis'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      formas: { zombi: 'Zombis con su nombre', cocinero: 'Zombis cocineros', gordo: 'Zombis grandotes', jefe: 'Rey zombi con su horda' }, dibujos: O.dibujos, premios: [['zombi', 1, 1], ['zombi', 5, 5], ['cocinero', 10, 10], ['gordo', 30, 30], ['zombi', 100, 100], ['jefe', 500, 500], ['jefe', 1000, 1000]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'zombis' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Zombis al empezar', v: 80, min: 5, max: 100000, unidad: 'zombis' }, { k: 'puerta', nombre: 'Aguante de la puerta', v: 25, min: 0, max: 500, unidad: 'normal: 25 (0, nunca se rompe)' }, { k: 'velocidad', nombre: 'Rapidez de la abuela', v: 210, min: 80, max: 600, unidad: 'normal: 210' }, { k: 'alcance', nombre: 'Alcance de la sartén', v: 62, min: 30, max: 200, unidad: 'normal: 62' }, { k: 'rapidez', nombre: 'Rapidez de los zombis', v: 100, min: 20, max: 400, unidad: 'normal: 100' }, { k: 'ritmo', nombre: 'Cada cuánto sale un zombi', v: 9, min: 1, max: 100, unidad: 'décimas de segundo' }, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
