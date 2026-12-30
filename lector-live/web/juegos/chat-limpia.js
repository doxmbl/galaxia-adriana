'use strict';
/* Los dos juegos de limpiar: Súper brillante (se trapea el piso) y Pared limpia (se lava un mural). El chat ensucia, ayuda o estorba. */
(() => {
  const { tope, azar, rotulo } = Juegos.util, { Base, Mugre, iconos, tabla, alAzar, miles, ORO } = JuegoChat;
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
    lleva() { return [`Limpiaste ${miles(this.puntos)}`, `${this.o.lugares}: ${miles(Juegos.util.opcion(this.o.clave + '-hechos', 0))}`]; }
    midio() { if (this.mugre) this.mugre.pintar(); }
    mueve(f) { if (!this.mugre) return; this.mugre.mueve(f); for (const o of [this.p, ...this.gente]) if (o) [o.x, o.y] = f(o.x, o.y); for (const t of this.tiros) { [t.x, t.y] = f(t.x, t.y); [t.x0, t.y0] = f(t.x0, t.y0); } }
    lugar() { const C = this.C, m = 34 * this.e; return [azar(C.x + m, C.x + C.w - m), azar(C.y + m, C.y + C.h - m)]; }
    radio(n) { return 21 + Math.min(22, 5.2 * Math.sqrt(n)); }
    premio(k, n, quien) { const u = this.cola[this.cola.length - 1]; if (u && u.k === k && u.de === quien && !u.v) u.n += n; else this.cola.push({ k, n, de: quien, v: 0 }); if (this.cola.length > 60) { const [a, b] = this.cola.splice(1, 2); this.cola.splice(1, 0, { ...b, n: a.n + b.n }); } this.llega(k, n, quien); }
    llega() { }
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
      const o = this.barre; if (o) { o.t += dt / o.dura; const C = this.C, x = C.x - 80 * this.e + (C.w + 160 * this.e) * o.t, p = 34 * this.e; for (let y = C.y; y <= C.y + C.h + p; y += p) { this.friega(x, y, p * 1.3, true); this.friega(x - p * 1.6, y, p * 1.3, true); } if (Math.random() < dt * 40) this.s.fx.chispas(x, azar(C.y, C.y + C.h), 4, ['#ffffff', '#b9f0ff'], 260, 8); if (o.t >= 1) this.barre = null; }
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

  // ====================================================================== Súper brillante
  const LADRON = [['s1', 's2', 's3'], ['s4', 's5', 's6'], ['s7', 's8', 's9']];
  const EV_SUPER = tabla([
    ['jabon', 'jabon', 'Jabón', 'El trapeador limpia casi el doble de ancho durante 12 segundos.', 5, 1], ['huellas', 'huellas', 'Pisadas', 'Alguien cruza con los zapatos llenos de lodo.', 5],
    ['patines', 'patines', 'Patines', 'Limpia mucho más rápido durante 12 segundos.', 10, 1], ['platano', 'platano', 'Cáscaras', 'Cuatro cáscaras de plátano durante 12 segundos: si pisa una, resbala.', 10],
    ['cubeta', 'cubeta', 'Cubetazo', 'Agua con jabón que limpia todo a su alrededor.', 20, 1], ['perro', 'perro', 'Perro mojado', 'Entra un perro y se sacude el lodo por todos lados.', 20],
    ['robot', 'robot', 'Robot', 'Un robot limpia a su lado durante 14 segundos.', 30, 1], ['refresco', 'refresco', 'Piso pegajoso', 'Se derrama un refresco: camina a la mitad durante 14 segundos.', 30],
    ['cera', 'cera', 'Cera', 'El lodo nuevo no se pega al piso durante 10 segundos.', 50, 1], ['apagon', 'foco', 'Apagón', 'Se va la luz durante 10 segundos.', 50],
    ['ayudantes', 'ayudantes', 'Amigos', 'Dos ayudantes limpian durante 15 segundos.', 99, 1], ['carritos', 'carrito', 'Carritos locos', 'Carritos con lodo cruzan el pasillo durante 15 segundos.', 99],
    ['maquina', 'aseo', 'Máquina', 'Se sube a la máquina de lavar pisos durante 12 segundos.', 199, 1], ['pasteles', 'pastel', 'Pasteles', 'Le llueven pasteles durante 12 segundos.', 199],
    ['ola', 'ola', 'Ola de espuma', 'Una ola barre todo el piso de una vez.', 299, 1], ['tuberia', 'tubo', 'Tubería rota', 'Una tubería escupe lodo durante 10 segundos.', 299],
    ['trofeo', 'trofeo', 'Trapeador de oro', 'Limpia el triple, nada lo ensucia y lo ayudan tres robots durante 14 segundos.', 500, 1], ['monstruo', 'monstruo', 'Monstruo de lodo', 'Lo persigue 14 segundos ensuciando todo. Si aguanta, el monstruo se rinde.', 500],
  ]);
  class Super extends Limpieza {
    constructor(s) { super(s, O_SUPER); this.empezar(true); }
    zona(C, u) { const h = (this.bajo ? 46 : 88) * u; C.y += h; C.h -= h; C.x += 8 * u; C.w -= 16 * u; this.estante = h / u; }
    nuevo() { this.p = this.p || { x: this.C.x + this.C.w / 2, y: this.C.y + this.C.h * .6, dx: 1, dy: 0, paso: 0, vel: 0 }; this.meta = null; this.pisa = []; }
    mueve(f) { super.mueve(f); for (const q of this.pisa || []) [q.x, q.y] = f(q.x, q.y); }
    get protegido() { return this.si('trofeo'); }
    get resbaloso() { return this.si('cera') || this.si('trofeo'); }
    golpea(t) { return Math.hypot(t.x - this.p.x, t.y - this.p.y) < 34 * this.e; }
    apoya(b, q) { if (b === 0) { this.circulo(...this.masSucio(), 58); this.s.avisa(`${q} ayudó a limpiar`); } else { for (let i = 0; i < 3; i++) this.tira('bola', LODOS, 3, i ? '' : q); this.s.avisa(`${q} tiró más lodo`); } }
    masSucio() { const m = this.mugre.manchas.length ? alAzar(this.mugre.manchas) : this.mugre.cerca(this.p.x, this.p.y); return m ? [m.x, m.y] : [this.p.x, this.p.y]; }
    llega(k, n, quien) { if (k === 'carrito' && n >= 20) this.carro(quien); if (k === 'monstruo') { this.gente.push({ k: 'escupe', t: 0, dura: 7, x: this.C.x + this.C.w * azar(.3, .7), y: this.C.y + 20 * this.e, de: quien, alto: 190 }); this.s.fx.golpe(12); } if (k === 'tubo') this.gente.push({ k: 'tubo', t: 0, dura: 6, x: this.C.x + 34 * this.e, y: this.C.y - 6 * this.e, de: quien, alto: 96 }); }
    boca(k) { const a = this.gente.find(a => a.k === (k === 'monstruo' ? 'escupe' : k)); return a && k !== 'bola' ? [a.x, a.y - (a.alto || 60) * .5 * this.e] : null; }
    carro(de) { const C = this.C, d = Math.random() < .5 ? 1 : -1, y = azar(C.y + C.h * .15, C.y + C.h * .92); this.gente.push({ k: 'carrito', t: 0, dura: 9, x: d > 0 ? C.x - 90 * this.e : C.x + C.w + 90 * this.e, y, d, de, alto: 74, malo: 1, deja: 0 }); }
    robot(dura, k = 'robot') { const C = this.C; this.gente.push({ k, t: 0, dura, x: azar(C.x + 40, C.x + C.w - 40), y: C.y + C.h * azar(.2, .9), alto: 46 }); }
    ev_huellas(de) { const C = this.C, d = Math.random() < .5 ? 1 : -1, y0 = azar(C.y + C.h * .2, C.y + C.h * .8), k = azar(-.3, .3); for (let i = 0; i < 9; i++) { const q = i / 8; this.tiros.push({ aire: 'bola', m: 'huellas', n: 2, de: i === 4 ? de : '', x: C.x + (d > 0 ? q : 1 - q) * C.w, y: tope(y0 + (q - .5) * k * C.h, C.y, C.y + C.h), x0: 0, y0: -9999, t: 0, dura: .2 + i * .16, alto: 0, r: 24, c: RASTRO.m, tam: 1, gira: 0 }); } }
    ev_platano(de) { for (let i = 0; i < 4; i++) { const [x, y] = this.lugar(); this.pisa.push({ k: 'platano', x, y, t: 0, dura: 12, de: i ? '' : de }); } }
    ev_perro(de) { const C = this.C; this.gente.push({ k: 'perro', t: 0, dura: 7, x: C.x - 60 * this.e, y: azar(C.y + C.h * .3, C.y + C.h * .8), de, alto: 88, malo: 1, deja: 1.4 }); this.suena('p-perro', .8); }
    ev_robot() { this.robot(14); }
    ev_cubeta() { this.circulo(this.p.x, this.p.y, 135); }
    ev_refresco(de) { const [x, y] = [this.p.x, this.p.y]; this.pisa.push({ k: 'refresco', x, y, t: 0, dura: 14, de }); this.suena('n-lodo', .8, .7); }
    ev_apagon() { this.suena('n-rayo', .6, 1.4); }
    ev_ayudantes(de) { this.robot(15, 'ayuda1'); this.robot(15, 'ayuda2'); this.gente[this.gente.length - 1].de = de; }
    ev_carritos(de) { this.carro(de); this.masCarros = 6; }
    ev_pasteles(de) { this.deTorta = de; }
    ev_ola() { this.ola(); }
    ev_tuberia(de) { this.gente.push({ k: 'tubo', t: 0, dura: 10, x: this.C.x + 34 * this.e, y: this.C.y - 6 * this.e, de, alto: 96, malo: 1, deja: 0 }); this.suena('derrumbe', .5); }
    ev_trofeo() { for (let i = 0; i < 3; i++) this.robot(14); this.suena('gong', .6); }
    ev_monstruo(de) { const C = this.C; this.gente.push({ k: 'monstruo', t: 0, dura: 16, x: C.x + C.w / 2, y: C.y + 10 * this.e, de, alto: 190, malo: 1, deja: 0 }); this.s.fx.golpe(16); this.suena('dragon', .8, .7, 0); }
    mundoVive(dt) {
      const p = this.p, e = this.e, C = this.C, preso = this.si('preso'), maq = this.si('maquina'), f = this.flechas; let dx = 0, dy = 0, lejos = 99;
      if (this.gana || preso) p.vel = 0; else {
        if (f) { dx = f.x; dy = f.y; } else if (this.dedo) { dx = this.dedo.x - p.x; dy = this.dedo.y - p.y + 20 * e; lejos = Math.hypot(dx, dy); }
        else if (this.solo) { if ((this.piensa = (this.piensa || 0) - dt) <= 0 || !this.meta) { this.piensa = .25; this.meta = this.mugre.cerca(p.x, p.y); } if (this.meta) { dx = this.meta.x - p.x; dy = this.meta.y - p.y; lejos = Math.hypot(dx, dy); if (lejos < 5 * e) this.piensa = 0; } }
        const n = Math.hypot(dx, dy), V = this.v.velocidad * e * (this.si('patines') ? 1.65 : 1) * (maq ? 1.35 : 1) * (this.si('trofeo') ? 1.3 : 1) * (this.si('refresco') ? .5 : 1); p.vel = n && lejos > 5 * e ? Math.min(V, lejos * 9) : 0; if (p.vel) { dx /= n; dy /= n; const q = 1 - Math.exp(-dt * 14); p.dx += (dx - p.dx) * q; p.dy += (dy - p.dy) * q; p.x = tope(p.x + dx * p.vel * dt, C.x + 8 * e, C.x + C.w - 8 * e); p.y = tope(p.y + dy * p.vel * dt, C.y + 6 * e, C.y + C.h); p.paso += dt * (5 + p.vel / e * .02); }
        const r = this.v.ancho * (this.si('jabon') ? 1.7 : 1) * (maq ? 2.1 : 1) * (this.si('trofeo') ? 2.4 : 1) * e, m = Math.hypot(p.dx, p.dy) || 1; this.friega(p.x + p.dx / m * 24 * e, p.y + p.dy / m * 14 * e, r); this.friega(p.x, p.y, r * .8); if (p.vel && Math.random() < dt * 9) this.s.fx.chispas(p.x + p.dx * 34 * e, p.y, 1, ['#ffffff', '#c9f6ff'], 90 * e, 4);
      }
      for (const q of this.pisa) { q.t += dt; if (q.k === 'platano' && !preso && !this.protegido && Math.hypot(q.x - p.x, q.y - p.y) < 22 * e) { q.t = 99; this.aturde(1.3); this.s.fx.texto(p.x, p.y - 90 * e, '¡Resbaló!', '#ff8a6a', 26 * this.u); } } this.pisa = this.pisa.filter(q => q.t < q.dura);
      if (this.si('carritos') && (this.otro = (this.otro || 0) - dt) <= 0) { this.otro = 2.1; this.carro(''); }
      if (this.si('pasteles') && (this.torta = (this.torta || 0) - dt) <= 0) { this.torta = .75; this.tira('pastel', ['pa'], 4, this.deTorta, { a: [tope(p.x + azar(-60, 60) * e, C.x, C.x + C.w), tope(p.y + azar(-50, 50) * e, C.y, C.y + C.h)], c: '#fff7ea', tam: 42, dura: 1.15 }); this.deTorta = ''; }
    }
    actua(a, dt) {
      const e = this.e, C = this.C, p = this.p, ayuda = /^(robot|ayuda)/.test(a.k);
      if (ayuda) { if ((a.piensa = (a.piensa || 0) - dt) <= 0) { a.piensa = .4; const l = this.mugre.manchas; a.meta = l.length > 3 ? l.reduce((m, x) => { const d = Math.hypot(x.x - a.x, x.y - a.y) + Math.max(0, 90 * e - Math.hypot(x.x - p.x, x.y - p.y)); return d < m[0] ? [d, x] : m; }, [1e9, null])[1] : this.mugre.cerca(a.x, a.y); } const m = a.meta; if (m) { const d = Math.hypot(m.x - a.x, m.y - a.y) || 1, V = (a.k === 'robot' ? 170 : 190) * e; if (d > 4 * e) { a.d = Math.sign(m.x - a.x); a.x += (m.x - a.x) / d * Math.min(V * dt, d); a.y += (m.y - a.y) / d * Math.min(V * dt, d); } else a.piensa = 0; } this.friega(a.x, a.y, 30 * e, true); }
      else if (a.k === 'carrito') { a.x += a.d * 250 * e * dt; if ((a.deja -= dt) <= 0) { a.deja = .34; if (a.x > C.x && a.x < C.x + C.w) this.cae({ x: a.x, y: a.y, m: alAzar(['m2', 'm4']), n: 3, c: RASTRO.m }); } if (Math.hypot(a.x - p.x, a.y - p.y) < 36 * e && !this.protegido) this.aturde(1.2); if (a.x < C.x - 120 * e || a.x > C.x + C.w + 120 * e) a.t = 99; }
      else if (a.k === 'perro') { const m = C.x + C.w * .5; if (a.t < 1.6) a.x += (m - a.x) * dt * 2.2; else if (a.t > 5.4) a.x += 420 * e * dt; else if ((a.deja -= dt) <= 0) { a.deja = .5; for (let i = 0; i < 3; i++) this.tira('bola', LODOS, 3, '', { de: [a.x, a.y - 40 * e], alto: 60, dura: .7, tam: 20 }); } }
      else if (a.k === 'tubo' && a.malo) { if ((a.deja -= dt) <= 0 && this.mugre.manchas.length + this.tiros.length < TAPA + 14) { a.deja = .22; this.tira('bola', LODOS, 4, '', { de: [a.x + 30 * e, a.y - 40 * e] }); } }
      else if (a.k === 'monstruo') {
        if (a.t < 14) { const d = Math.hypot(p.x - a.x, p.y - a.y) || 1, V = 118 * e; a.x += (p.x - a.x) / d * V * dt; a.y += (p.y - a.y) / d * V * dt; if (d < 48 * e) { this.aturde(1.1); if (this.si('preso')) { a.x -= (p.x - a.x) / d * 260 * e * dt; a.y -= (p.y - a.y) / d * 260 * e * dt; } } if ((a.deja -= dt) <= 0) { a.deja = .7; if (this.mugre.manchas.length < TAPA + 14) { this.cae({ x: a.x, y: a.y, m: alAzar(LODOS), n: 4, c: RASTRO.m, de: '' }); this.tira('bola', LODOS, 3, '', { de: [a.x, a.y - 110 * e] }); } } }
        else if (!a.rinde) { a.rinde = 1; this.cartel('', '¡El monstruo se rindió!', '#7dff8a', 'mareado'); this.suena('gong', .6); this.circulo(a.x, a.y, 150); }
      }
    }
    pintaMundo(g, v, L) {
      const C = this.C, u = this.u, e = this.e, R = this.reloj, p = this.p; this.cubre(g, this.fondo(), v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); this.destellos(g); this.mugre.dibuja(g);
      for (const x of [C.x, C.x + C.w]) { g.fillStyle = 'rgba(30,14,16,.55)'; g.fillRect(x < v.x + v.ancho / 2 ? v.x - 40 : x, C.y, x < v.x + v.ancho / 2 ? x - v.x + 40 : 60 * u, v.alto); }
      // Los estantes del fondo.
      const alto = this.estante * u, l = LADRON[this.mundo], w = alto * 1.12, n = Math.ceil(v.ancho / w); let d = g.createLinearGradient(0, C.y - alto, 0, C.y + 10 * u); d.addColorStop(0, '#1c0f12'); d.addColorStop(.6, 'rgba(28,15,18,.86)'); d.addColorStop(1, 'rgba(28,15,18,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u); for (let i = 0; i < n; i++) this.pon(g, l[i % 3], v.x + (i + .5) * v.ancho / n, C.y + 4 * u, this.estante * 1.04 * u / e);
      for (const q of this.pisa) { const a = Math.min(1, q.t * 4, (q.dura - q.t) * 2), W = q.k === 'refresco' ? 74 : 34; if (q.k === 'refresco') { g.fillStyle = `rgba(255,122,20,${.5 * a})`; g.beginPath(); g.ellipse(q.x, q.y, 86 * e * a, 40 * e * a, 0, 0, 7); g.fill(); } else this.sombra(g, q.x, q.y, 18, .25 * a); this.pon(g, q.k, q.x, q.y + 8 * e, W * a, { giro: q.k === 'platano' ? Math.sin(R * 3 + q.x) * .08 : 0 }); if (q.de) this.dice(g, L, q.de, q.x, q.y - 40 * e, 14, '#ff9d80'); }
      const o = [...this.gente.map(a => ({ y: a.y, f: () => this.pintaActor(g, a) })), { y: p.y, f: () => this.pintaYo(g) }].sort((a, b) => a.y - b.y); for (const x of o) x.f();
      this.pintaTiros(g, L); this.nombres(g, L);
      if (this.barre) { const x = C.x - 80 * e + (C.w + 160 * e) * this.barre.t, h = 150, k = Math.ceil(C.h / (90 * e)); for (let i = 0; i <= k; i++) this.pon(g, 'ola', x + Math.sin(R * 6 + i * 1.7) * 14 * e, C.y + 50 * e + i / k * C.h, h, { v: true }); }
      if (this.si('apagon')) { const q = Math.min(1, (this.hasta.apagon - R) * 2), a = this.dedo || p, X = a.x, Y = a.y - 30 * e, r = 135 * e, d = g.createRadialGradient(X, Y, r * .35, X, Y, r); d.addColorStop(0, 'rgba(6,3,12,0)'); d.addColorStop(1, `rgba(6,3,12,${.93 * q})`); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
    }
    pintaActor(g, a) {
      const e = this.e, R = this.reloj, q = Math.min(1, a.t * 3, (a.dura - a.t) * 2); if (q <= 0) return;
      if (a.k === 'robot') { this.sombra(g, a.x, a.y, 24); this.pon(g, 'robot', a.x, a.y + 6 * e, 44 * q, { giro: Math.sin(R * 14 + a.x) * .05 }); }
      else if (/^ayuda/.test(a.k)) { this.sombra(g, a.x, a.y, 26); this.pon(g, 'ayudantes', a.x, a.y + 4 * e - Math.abs(Math.sin(R * 10 + a.x)) * 7 * e, 76 * q, { v: a.d < 0, giro: Math.sin(R * 10) * .06 }); }
      else if (a.k === 'carrito') { this.sombra(g, a.x, a.y, 34); this.pon(g, 'carrito', a.x, a.y + 4 * e, 74, { v: a.d > 0, giro: Math.sin(R * 24) * .04 }); }
      else if (a.k === 'perro') { const s = a.t > 1.6 && a.t < 5.4; this.sombra(g, a.x, a.y, 36); this.pon(g, 'perro', a.x + (s ? Math.sin(R * 46) * 4 * e : 0), a.y + 4 * e, 88, { v: a.t > 5.4 || a.t < 1.6 ? false : Math.sin(R * 9) > 0, sx: s ? 1 + Math.sin(R * 40) * .05 : 1, giro: s ? Math.sin(R * 38) * .07 : 0 }); }
      else if (a.k === 'tubo') this.pon(g, 'tubo', a.x, a.y + 40 * e, 104 * q, { giro: Math.sin(R * 30) * .03 });
      else { const m = a.k === 'monstruo' && a.t > 14, y = a.k === 'escupe' ? (1 - q) * 120 * e : 0; this.sombra(g, a.x, a.y, 60 * q); this.pon(g, m ? 'mareado' : 'monstruo', a.x, a.y + 8 * e - y, (m ? 150 : 178) * q, { sx: 1 + Math.sin(R * 7) * .05, sy: 1 - Math.sin(R * 7) * .05, giro: m ? 0 : Math.sin(R * 3.5) * .07 }); }
    }
    pintaYo(g) {
      const p = this.p, e = this.e, R = this.reloj, anda = p.vel > 0, paso = Math.floor(p.paso) % 2, b = anda ? Math.abs(Math.sin(p.paso * 3.14)) * 5 * e : 0; let k, vira = false, giro = anda ? Math.sin(p.paso * 3.14) * .05 : 0;
      if (this.gana) { const z = Math.abs(Math.sin(R * 6)); this.sombra(g, p.x, p.y, 28); this.yo(g, this.gana < 1.6 ? 'lista' : 'feliz', p.x, p.y - z * 22 * e, 122); return; }
      if (this.si('preso')) { const s = this.hasta.preso - R; k = s > .75 ? 'resbala' : 'lodo'; giro = k === 'resbala' ? Math.sin(R * 20) * .12 : 0; }
      else if (this.si('maquina')) { k = 'maquina'; vira = p.dx < 0; giro = Math.sin(R * 30) * .012; }
      else if (this.si('patines') && Math.abs(p.dx) > .35) { k = 'patina'; vira = p.dx < 0; }
      else if (Math.abs(p.dx) >= Math.abs(p.dy) * .75) { k = paso ? 't2' : 't1'; vira = p.dx < 0; }
      else k = (p.dy > 0 ? 'f' : 'e') + (paso ? 2 : 1);
      this.sombra(g, p.x, p.y, 34); if (this.si('trofeo')) { const r = 84 * e, d = g.createRadialGradient(p.x, p.y - 50 * e, 8, p.x, p.y - 50 * e, r); d.addColorStop(0, 'rgba(255,214,90,.75)'); d.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = d; g.fillRect(p.x - r, p.y - 50 * e - r, r * 2, r * 2); }
      this.yo(g, k, p.x, p.y + 8 * e - b, 112, { v: vira, giro, al: this.si('preso') ? .75 + .25 * Math.sin(R * 30) : 1 });
    }
  }
  const O_SUPER = {
    clave: 'super', ref: 'lista', color: [118, 82, 50, .62], manchas: LODOS, unidad: ['mancha', 'manchas'], corto: 'lodo', lugares: 'Súper brillantes', simple: 'bola', poco: 5, tituloMio: 'Tirar lodo', premioIcono: 'feliz',
    mundos: [{ clave: 'mercado', nombre: 'Súper del barrio', pide: 1 }, { clave: 'panaderia', nombre: 'Panadería', pide: 1.5 }, { clave: 'noche', nombre: 'Súper de lujo', pide: 2 }],
    eventos: EV_SUPER, dibujos: { bola: 'bola', carrito: 'carrito', tubo: 'tubo', monstruo: 'monstruo' }, dura: { jabon: 12, patines: 12, refresco: 14, cera: 10, apagon: 10, carritos: 15, maquina: 12, pasteles: 12, trofeo: 14 },
    formas: { bola: { aire: ['bola'], manchas: LODOS, c: RASTRO.m }, carrito: { aire: ['bola'], manchas: LODOS, c: RASTRO.m }, tubo: { aire: ['bola'], manchas: LODOS, c: RASTRO.m }, monstruo: { aire: ['bola'], manchas: LODOS, c: RASTRO.m } },
    opciones: [[1, 'Ayuda a limpiar'], [2, 'Tira más lodo']], si: /^(1|ayuda|ayudo|limpia|limpiar)$/, no: /^(2|lodo|ensucia|sucio)$/, logro: t => `¡${t.nombre} brillante!`, dica: 'Limpia solo. Arrastra para llevarlo tú',
    mando: 'Pon el dedo donde quieras y va para allá limpiando. En computadora, con las flechas.', ajustes: [['meta', 'Cuánto lodo hay al empezar', n => `${miles(n)} manchas`], ['velocidad', 'Qué tan rápido camina', miles]],
    reglas: () => [['feliz', 'Cómo se gana', 'La barra es el lodo que falta. Cada regalo tira más y solo baja limpiando. Al llegar a cero el súper queda brillante y se abre otro.'], ['lodo', 'Si le cae lodo encima', 'Se queda aturdido un momento y el piso se sigue ensuciando.'], ['jabon', 'Escribe 1 o 2', 'Con 1 limpian un pedazo y sus regalos ayudan; con 2 tiran más lodo con su nombre.']],
  };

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
    zona(C, u) { C.h += 10 * u; }
    nuevo() { this.p = this.p || { x: this.C.x + this.C.w / 2, y: this.C.y + this.C.h }; this.ojo = this.ojo || { x: this.C.x + this.C.w / 2, y: this.C.y + this.C.h * .5 }; this.gotas = []; this.moja = 0; }
    mueve(f) { super.mueve(f); if (this.ojo) [this.ojo.x, this.ojo.y] = f(this.ojo.x, this.ojo.y); }
    get protegido() { return this.si('paraguas') || this.si('elefante'); }
    get resbaloso() { return this.si('espuma'); }
    golpea(t) { return Math.hypot(t.x - this.p.x, t.y - (this.p.y - 60 * this.e)) < 46 * this.e; }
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
        if (f) { x = o.x + f.x * 90 * e; y = o.y + f.y * 90 * e; V = this.v.velocidad * 1.1 * e; da = true; } else if (this.dedo) { x = this.dedo.x; y = this.dedo.y; V *= 3.4; da = true; }
        else if (this.solo) { if ((this.piensa = (this.piensa || 0) - dt) <= 0) { this.piensa = .12; this.busca = this.mugre.cerca(o.x, o.y); } if (this.busca) { x = this.busca.x; y = this.busca.y; da = true; } }
        const dx = tope(x, C.x, C.x + C.w) - o.x, dy = tope(y, C.y, C.y + C.h) - o.y, d = Math.hypot(dx, dy); if (d > 1) { const m = Math.min(V * dt, d); o.x += dx / d * m; o.y += dy / d * m; }
      }
      o.vx = o.x + aire * (1 - .6 * (this.solo ? 1 : 0)); this.moja = da ? Math.min(1, this.moja + dt * 6) : Math.max(0, this.moja - dt * 5); p.x += (tope(o.x, C.x + 50 * e, C.x + C.w - 50 * e) - p.x) * Math.min(1, dt * 1.8); p.mueve = Math.sin(this.reloj * 1.3) * (this.si('viento') ? 14 : 3) * e;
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
      else if (a.k === 'paloma') this.pon(g, 'paloma', a.x, a.y + Math.sin(a.t * 5) * 9 * e, 58, { medio: true, v: a.d < 0, sy: 1 + Math.sin(R * 20) * .14 });
      else if (a.k === 'robot') this.pon(g, 'robot', a.x, a.y, 66 * q, { medio: true, giro: Math.sin(R * 9) * .12 });
      else if (a.k === 'pulpo') this.pon(g, 'pulpo', a.x, a.y, 180 * q, { medio: true, sx: 1 + Math.sin(R * 8) * .05, sy: 1 - Math.sin(R * 8) * .05 });
      else { const v = a.l ? 1 : -1, y = a.y + (1 - q) * 160 * e; if (a.k === 'mono') { const m = a.t > 14; this.pon(g, m ? 'monomal' : 'mono', a.x, y, m ? 150 : 176, { v: a.l === 0, giro: m ? 0 : Math.sin(R * 7) * .08, sy: 1 + Math.sin(R * 7) * .04 }); return; }
        if (a.k !== 'camion' && a.ox != null && q === 1) this.chorro(g, a.x - v * (a.k === 'elefante' ? 34 : 30) * e, y - (a.k === 'elefante' ? 128 : 96) * e, a.ox, a.oy, (a.k === 'elefante' ? 34 : 26) * e); this.pon(g, a.k, a.x, y, a.k === 'elefante' ? 150 : 110, { v: a.k === 'elefante' ? a.l === 0 : a.l === 1, giro: Math.sin(R * 20) * .012, sy: 1 + Math.sin(R * 5) * .02 }); }
    }
  }
  const O_PARED = {
    clave: 'pared', ref: 'ok', color: [96, 86, 74, .95], manchas: LODOS, unidad: ['mancha', 'manchas'], corto: 'mugre', lugares: 'Murales limpios', simple: 'tomate', poco: 5, tituloMio: 'Tirarle cosas', premioIcono: 'feliz',
    mundos: [{ clave: 'selva', nombre: 'Mural de la selva', pide: 1 }, { clave: 'mar', nombre: 'Mural del mar', pide: 1.5 }, { clave: 'dragon', nombre: 'Mural del dragón', pide: 2 }],
    eventos: EV_PARED, dibujos: { tomate: 'cajon', huevo: 'huevos', globo: 'globos', camion: 'camion' }, dura: { presion: 12, paraguas: 12, viento: 12, espuma: 12, globos: 12, elefante: 14 },
    formas: { tomate: { aire: ['tomate'], manchas: TOMATES, c: RASTRO.t }, huevo: { aire: ['huevo'], manchas: HUEVOS, c: RASTRO.h }, globo: { aire: ['globo1', 'globo2'], manchas: PINTURAS, c: RASTRO.p }, camion: { aire: ['bola'], manchas: LODOS, c: RASTRO.m } },
    opciones: [[1, 'Ayuda a limpiar'], [2, 'Tira tomates']], si: /^(1|ayuda|ayudo|agua|limpia|limpiar)$/, no: /^(2|tomate|tomates|ensucia)$/, logro: t => `¡${t.nombre} limpio!`, dica: 'Limpia solo. Arrastra para apuntar tú',
    mando: 'Pon el dedo donde quieras y el chorro va para allá. En computadora, con las flechas.', ajustes: [['meta', 'Cuánta mugre hay al empezar', n => `${miles(n)} manchas`], ['velocidad', 'Qué tan rápido limpia solo', miles]],
    reglas: () => [['feliz', 'Cómo se gana', 'La barra es la mugre que falta. Cada regalo tira más y solo baja con el agua. Al llegar a cero se ve el mural completo y pasa a otra pared.'], ['mareo', 'Si le pegan al limpiador', 'Se marea un momento y deja de echar agua.'], ['chorro', 'Escribe 1 o 2', 'Con 1 echan agua y sus regalos ayudan; con 2 tiran tomates con su nombre.']],
  };

  const valores = (meta, vel, ancho) => [{ k: 'meta', nombre: 'Manchas al empezar', v: meta, min: 20, max: 100000, unidad: 'manchas' }, { k: 'velocidad', nombre: 'Rapidez', v: vel, min: 80, max: 1500, unidad: `normal: ${vel}` }, { k: 'ancho', nombre: 'Ancho de lo que limpia', v: ancho, min: 12, max: 120, unidad: `normal: ${ancho}` }, { k: 'mancha', nombre: 'Lo más grande que cae de una vez', v: 6, min: 1, max: 200, unidad: 'manchas' }, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }];
  const premios = l => l.map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'manchas' })), pruebas = [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]];
  Juegos.registrar('super', { titulo: 'Súper brillante', musica: 'super', Juego: Super, pixeles: 9e5, icono: iconos('super'), pruebas, edicion: { formas: { bola: 'Bolas de lodo', carrito: 'Carrito con lodo', tubo: 'Tubería de lodo', monstruo: 'Monstruo de lodo' }, dibujos: O_SUPER.dibujos, premios: premios([['bola', 1, 5], ['bola', 5, 25], ['carrito', 10, 50], ['carrito', 30, 150], ['tubo', 100, 500], ['tubo', 500, 2500], ['monstruo', 1000, 5000]]), eventos: EV_SUPER, valores: valores(1500, 150, 24) } });
  Juegos.registrar('pared', { titulo: 'Pared limpia', musica: 'pared', Juego: Pared, pixeles: 9e5, icono: iconos('pared'), pruebas, edicion: { formas: { tomate: 'Tomates', huevo: 'Huevos', globo: 'Globos de pintura', camion: 'Camión de lodo' }, dibujos: O_PARED.dibujos, premios: premios([['tomate', 1, 5], ['tomate', 5, 25], ['huevo', 10, 50], ['huevo', 30, 150], ['globo', 100, 500], ['globo', 500, 2500], ['camion', 1000, 5000]]), eventos: EV_PARED, valores: valores(1500, 170, 24) } });
})();
