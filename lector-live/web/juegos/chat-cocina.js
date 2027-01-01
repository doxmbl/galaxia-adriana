'use strict';
/* Taquería loca: visto de lado, don Chuy corre y salta entre repisas, noquea ingredientes con el cucharón y los echa a la olla. El chat cocina con él o le hace más pedidos. */
(() => {
  const { tope, azar, rotulo, recorta } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat;
  // Todo mide en puntos del juego, con la altura hacia arriba.
  const G = 1900, SALTO = 765, SUELO = 54, COMIDA = ['tomate', 'cebolla', 'limon', 'aguacate', 'elote', 'queso', 'chile', 'hongo', 'camaron', 'bistec'], REPISAS = [['r1', 'r2'], ['r3', 'r4'], ['r5', 'r6'], ['r2', 'r1'], ['r1', 'r5']];
  const EVENTOS = tabla([
    ['tenis', 'tenis', 'Tenis con alas', 'Corre más y salta más alto durante 8 segundos.', 5, 1], ['aceite', 'aceite', 'Piso con aceite', 'Se resbala durante 8 segundos.', 5],
    ['tortillas', 'tortilla', 'Tortillas voladoras', 'Ocho tortillas noquean ingredientes.', 10, 1], ['vapor', 'vapor', 'Mucho vapor', 'El vapor tapa la cocina durante 10 segundos.', 10],
    ['manos', 'tacos', 'Manos llenas', 'Carga seis ingredientes a la vez durante 15 segundos.', 20, 1], ['cascaras', 'cascara', 'Cáscaras de plátano', 'Cinco cáscaras regadas para que se resbale.', 20],
    ['corazon', 'corazon', 'Escudo', 'Aguanta el próximo golpe y recupera una vida.', 30, 1], ['moscas', 'mosca', 'Moscas', 'Cinco moscas lo persiguen.', 30],
    ['reloj', 'reloj', 'Todo quieto', 'Los ingredientes y las plagas se congelan 6 segundos.', 50, 1], ['hielo', 'hielo', 'Pies helados', 'Camina lento durante 8 segundos.', 50],
    ['lumbre', 'lumbre', 'Lumbre alta', 'Cada ingrediente rinde el doble durante 15 segundos.', 99, 1], ['reves', 'mareo', 'Al revés', 'Izquierda es derecha durante 12 segundos.', 99],
    ['gallo', 'gallo', 'Gallo ayudante', 'Un gallo cocinero junta ingredientes durante 12 segundos.', 199, 1], ['ratas', 'rata', 'Ratas ladronas', 'Tres ratas le quitan lo que carga.', 199],
    ['salsa', 'salsa', 'Salsa picante', 'Gira con el cucharón durante 10 segundos y nada lo golpea.', 299, 1], ['chiles', 'habanero', 'Lluvia de habaneros', 'Caen ocho habaneros y explotan. Primero avisan dónde.', 299],
    ['mole', 'mole', 'Gran festín', 'Todo lo que anda suelto se va directo a la olla.', 500, 1], ['rey', 'rey', 'Rey Tomate', 'Un tomate gigante lo persigue durante 16 segundos.', 500],
  ]);
  class Cocina extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    /** Acostado, el campo deja libres las columnas de regalos. */
    zona(C, u) { super.zona(C, u); const n = (this.s.vista.vertical ? 8 : 92) * u; C.x += n; C.w -= n * 2; }
    midio(C) {
      const w = Math.min(C.w, C.h * 2.7), antes = this.W, y0 = this.H; this.e = Math.sqrt(w * (C.h + 60 * this.u) / (390 * 640)); this.W = w / this.e; this.H = C.h / this.e; this.X0 = C.x + (C.w - w) / 2; if (!this.p) return;
      // Al girar la pantalla la cocina se vuelve a armar: cada quien queda en el suelo, a la misma distancia de la orilla.
      this.lote = Math.max(1, Math.round(this.base / (this.W > 470 ? 200 : 120))); if (Math.abs(antes - this.W) > 2 || Math.abs(y0 - this.H) > 2) { this.armar(); const k = this.W / antes; for (const o of [this.p, ...this.comida, ...this.malos]) { o.x *= k; if (o.x0) o.x0 *= k; o.y = SUELO; o.r = null; } }
    }
    /** Repisas a la altura de un salto. */
    armar() {
      const { W, H } = this, n = tope(Math.floor((H - SUELO - 110) / 100), 1, 5), alto = tope((H - SUELO - 110) / n, 96, 122); this.repisas = []; this.olla = { x: W / 2 };
      for (let i = 1; i <= n; i++) for (const [x, w] of W < 470 ? i % 2 ? [[.21, .35], [.79, .35]] : [[.5, .5]] : i % 2 ? [[.22, .3], [.78, .3]] : [[.1, .2], [.5, .26], [.9, .2]]) this.repisas.push({ x: x * W, w: w * W, y: SUELO + i * alto, k: REPISAS[this.mundo][i % 2 ? 0 : 1], n: i });
      this.piso = { x: W / 2, w: W + 80, y: SUELO, n: 0 };
    }
    prepara(n, g) {
      this.faltan = n; this.golpes = g ? g.golpes || 0 : 0; this.lote = Math.max(1, Math.round(this.base / (this.W > 470 ? 200 : 120))); this.escudo = 0; this.comida = []; this.malos = []; this.vuelan = []; this.ayudas = []; this.sale = 0; this.manda = null; this.hierve = 0;
      this.p = { x: 0, y: SUELO, vx: 0, vy: 0, mira: 1, t: 0, r: null, pega: 0, kO: 0, baja: 0, lleva: [] }; this.armar(); this.p.r = this.piso; this.p.x = this.W * .3; this.receta = this.pide(); for (let i = 0; i < 5; i++) this.nace();
    }
    pide() { const l = [...COMIDA].sort(() => Math.random() - .5).slice(0, 3); return l.map(k => ({ k, ya: 0 })); }
    guardaMio() { return { golpes: this.golpes }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    lleva() { return [this.cuanto(Math.ceil(this.faltan)), this.victorias]; }
    get cabe() { return this.si('manos') ? 6 : 3; }
    get seguro() { return this.si('a_salvo') || this.si('salsa') || this.gana > 0; }
    /** Un ingrediente más, casi siempre de los que pide la receta. */
    nace(o = {}) {
      const falta = this.receta.filter(r => !r.ya && !this.comida.some(c => c.k === r.k)), k = o.k || (falta.length && Math.random() < .75 ? alAzar(falta).k : alAzar(COMIDA)), r = o.r || (Math.random() < .3 ? this.piso : alAzar(this.repisas)), d = Math.random() < .5 ? 1 : -1;
      const x = o.x ?? (r.n ? r.x + azar(-.35, .35) * r.w : d > 0 ? -70 : this.W + 70), c = { k, x: r.n || o.x != null ? tope(x, 24, this.W - 24) : x, y: r.y, r, d, v: azar(38, 66), e: 'anda', t: 0, brinco: azar(1, 4), ...o }; this.comida.push(c); return c;
    }
    noquea(c, d = 1) { if (c.e !== 'anda') return; c.e = 'ko'; c.t = 0; c.vy = 270; c.vx = d * azar(30, 80); c.r = null; const [x, y] = this.en(c.x, c.y + 26); this.s.fx.chispas(x, y, 7, ['#ffe38f', '#ffffff', '#ff9d5a'], 260 * this.e, 6); this.suena(`golpe${1 + Math.floor(Math.random() * 6)}`, .4, azar(1, 1.3), 60); }
    /** Va por el aire hasta la olla. */
    echa(c, de) { this.comida = this.comida.filter(x => x !== c); this.vuelan.push({ k: c.k + '_ko', c: c.k, x: c.x, y: c.y + 20, x0: c.x, y0: c.y + 20, t: 0, de: de || c.de }); }
    cuece(q) {
      this.hierve = this.reloj; const [x, y] = this.en(this.olla.x, SUELO + 92); this.s.fx.chispas(x, y, 6, ['#ff7a3d', '#ffc53d', '#ffffff'], 260 * this.e, 6); if (q.nada) { this.suena('n-brilla', .4, azar(.9, 1.2), 80); return; } if (this.gana) return;
      let n = this.lote * (this.si('lumbre') ? 2 : 1); const r = this.receta.find(r => r.k === q.c && !r.ya); let t = ''; if (r) { r.ya = 1; n *= 2; } if (this.receta.every(r => r.ya)) { n += this.lote * 4; this.receta = this.pide(); t = '¡Receta completa!'; this.suena('n-poder', .7, 1.15); this.s.fx.onda(x, y, 130 * this.e, '#ffc53d'); } else this.suena('e-moneda', .45, r ? 1.25 : .95, 50);
      n = Math.min(n, Math.ceil(this.faltan)); this.faltan -= n; this.puntos += n; if (n > 0) this.letrero(n, t, r || t ? BIEN : ORO, x, y - 34 * this.e);
    }

    /** Los tacos seguidos se suman en un solo letrero: así no se enciman. */
    letrero(n, t, c, x, y) { const fx = this.s.fx, a = this.letra; if (a && fx.t.includes(a.o) && a.o.v < .55) { a.n += n; if (t) a.t = t; a.o.t = a.t || `${a.n} tacos`; a.o.c = c; a.o.v = Math.min(a.o.v, .1); return; } fx.texto(x, y, t || `${n} ${n === 1 ? 'taco' : 'tacos'}`, c, 24 * this.u, 1.1); this.letra = { o: fx.t[fx.t.length - 1], n, t }; }

    // ---------- Lo que manda el chat ----------
    apoya(b, q) { const p = this.p; if (b === 0) { const f = this.receta.find(r => !r.ya), c = this.nace({ k: f ? f.k : 'tomate', x: tope(p.x + p.mira * 70, 30, this.W - 30), r: this.piso, y: this.H - 40, de: q }); this.noquea(c, 0); this.s.avisa(`${q} le pasó un ingrediente`); } else { this.cascara(q, tope(p.x + p.mira * 95, 30, this.W - 30), p.y + 20); this.s.avisa(`${q} tiró una cáscara`); } }
    /** Ayuda: salen tacos sin que don Chuy se mueva. */
    quita(k, n, quien, callado) {
      this.faltan = Math.max(0, this.faltan - n); const x = Math.random() < .5 ? -30 : this.W + 30, H = this.H; if (callado) { this.tira('tortilla', x, H * .6); return; }
      if (k === 'tortilla') for (let i = 0; i < 3; i++) this.tira('tortilla', x, H * azar(.3, .8), i * .14, i ? '' : quien); else if (k === 'tacos') for (let i = 0; i < 6; i++) this.tira('tacos', i % 2 ? -30 : this.W + 30, H * azar(.3, .9), i * .12, i ? '' : quien);
      else if (k === 'gallo') this.ayudas.push({ k: 'corre', x: -50, y: SUELO, t: 0, de: quien }); else if (k === 'salsa') { this.durar('salsa', 4); this.barre(quien); } else { this.festin(quien); this.s.fx.confeti(this.s.vista, 70); this.s.fx.golpe(8); this.suena('gong', .6); }
    }
    tira(k, x, y, espera = 0, de = '') { if (this.vuelan.length < 40) this.vuelan.push({ k, nada: 1, x, y, x0: x, y0: y, t: -espera, de }); }
    barre(de) { for (const c of this.comida) if (c.e === 'anda') { this.noquea(c, 0); c.de = c.de || de; } for (const m of this.malos) m.fin = 1; }
    festin(de) { for (const c of [...this.comida]) this.echa(c, de); for (const m of this.malos) this.hunde(m); }
    /** Estorba: más pedidos, y una plaga con el nombre de quien la mandó. */
    premio(k, n, quien, callado) { this.faltan += n; if (this.malos.length > 13) return; if (callado) { if (this.malos.filter(m => m.k === 'mosca').length < 2) this.mosca(''); return; } if (k === 'mosca') this.mosca(quien); else if (k === 'cascara') for (let i = 0; i < 3; i++) this.cascara(i ? '' : quien); else if (k === 'rata') this.rata(quien); else if (k === 'habanero') for (let i = 0; i < 4; i++) this.habanero(i ? '' : quien, i * .5); else this.ev_rey(quien); }
    mosca(de, t = 0) { this.malos.push({ k: 'mosca', x: Math.random() < .5 ? -30 : this.W + 30, y: azar(.4, .9) * this.H, t: -t, de, vida: 1, r: 20 }); this.suena('n-brilla', .2, .5, 300); }
    cascara(de, x, y) { const r = alAzar([this.piso, ...this.repisas]); this.malos.push({ k: 'cascara', x: x ?? (r.n ? r.x + azar(-.35, .35) * r.w : azar(.08, .92) * this.W), y: y ?? this.H + azar(0, 60), vy: 0, t: 0, de, vida: 1, r: 16, cae: 1 }); }
    rata(de, t = 0) { const d = Math.random() < .5 ? 1 : -1; this.malos.push({ k: 'rata', x: d > 0 ? -40 : this.W + 40, y: SUELO, d, t: -t, de, vida: 2, r: 24 }); }
    habanero(de, t = 0, x = azar(.06, .94) * this.W) { this.malos.push({ k: 'habanero', x, y: this.H + 50, vy: 0, t: -t, de, vida: 9, r: 24 }); }
    ev_tortillas(de) { const l = this.comida.filter(c => c.e === 'anda').slice(0, 8); l.forEach((c, i) => this.ayudas.push({ k: 'tortilla', c, x: -40, y: azar(.4, .9) * this.H, t: -i * .16, de: i ? '' : de })); }
    ev_cascaras(de) { for (let i = 0; i < 5; i++) this.cascara(i ? '' : de); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = 1; }
    ev_moscas(de) { for (let i = 0; i < 5; i++) this.mosca(i ? '' : de, i * .5); }
    ev_gallo(de) { this.ayudas = this.ayudas.filter(a => a.k !== 'gallo'); this.ayudas.push({ k: 'gallo', x: -40, y: SUELO, t: 0, de }); this.suena('p-gallo', .7); }
    ev_ratas(de) { for (let i = 0; i < 3; i++) this.rata(i ? '' : de, i * 1.1); }
    ev_salsa() { this.p.kO = 0; this.suena('n-poder', .7, .8); }
    ev_chiles(de) { for (let i = 0; i < 8; i++) this.habanero(i % 4 ? '' : de, i * .7, i % 2 ? undefined : this.p.x); }
    ev_mole(de) { this.festin(de); }
    ev_rey(de) { this.malos = this.malos.filter(m => m.k !== 'rey'); this.malos.push({ k: 'rey', x: this.p.x > this.W / 2 ? -70 : this.W + 70, y: SUELO, vy: 0, t: 0, de, vida: 12, r: 46, brinco: 2.4 }); this.suena('n-zombi', .8, .7); this.s.fx.golpe(10); }
    ev_aceite() { this.suena('n-resbala', .6); }
    ev_vapor() { this.suena('n-ola', .5, 1.4); }
    ev_hielo() { this.suena('n-agua', .6, 1.4); }
    hunde(m) { m.fin = 1; const [x, y] = this.en(m.x, m.y + 24); this.s.fx.chispas(x, y, 12, ['#ffffff', '#ffc53d', '#ff7a5a'], 360 * this.e, 7); }
    hiere(de, fuerte) {
      const p = this.p; if (this.seguro || p.kO > 0) return; if (this.escudo) { this.escudo = 0; this.hasta.a_salvo = this.reloj + 1.5; this.suena('n-poder', .6); return; } if (this.v.golpes) this.golpes++; p.kO = fuerte ? 1.3 : .8; this.hasta.a_salvo = this.reloj + p.kO + 1.6; p.vy = 260; p.vx = -p.mira * 120; p.r = null; this.suelta(); this.suena('n-cae', .8); this.s.fx.golpe(12); const [x, y] = this.en(p.x, p.y + 40); this.s.fx.chispas(x, y, 14, ['#ff5a4d', '#ffe38f', '#ffffff'], 400 * this.e, 8); if (de) this.s.avisa(`${de} le pegó a don Chuy`);
      if (this.v.golpes && this.golpes >= this.v.golpes) { this.golpes = 0; this.faltan = Math.max(this.faltan, this.base); this.malos = []; this.cartel('', 'Sin vidas: empieza el pedido otra vez', MAL, 'mareo'); }
    }
    suelta() { const p = this.p; p.lleva.forEach((c, i) => { Object.assign(c, { e: 'ko', t: 0, x: p.x, y: p.y + 40, vy: azar(220, 360), vx: (i % 2 ? 1 : -1) * azar(50, 130), r: null }); this.comida.push(c); }); p.lleva = []; }
    termina() { this.malos.forEach(m => this.hunde(m)); this.p.kO = 0; }
    sigue() { this.golpes = 0; super.sigue(); }
    escenario(k) { this.golpes = 0; super.escenario(k); }
    en(x, y) { return [this.X0 + x * this.e, this.C.y + (this.H - y) * this.e]; }

    // ---------- Cada instante ----------
    /** Cae y se para en la repisa que tenga debajo. */
    cae(o, dt, ancho = 10) {
      const antes = o.y; o.vy = Math.max(-900, (o.vy || 0) - G * dt); o.y += o.vy * dt; if (o.vy > 0) return false;
      if (!(o.baja > 0)) for (const r of this.repisas) if (antes >= r.y - 2 && o.y <= r.y && Math.abs(o.x - r.x) < r.w / 2 + ancho) { o.y = r.y; o.vy = 0; o.r = r; return true; }
      if (o.y <= SUELO) { o.y = SUELO; o.vy = 0; o.r = this.piso; return true; } return false;
    }
    toque() { this.salta = this.reloj; }
    juega(dt) {
      const p = this.p, R = this.reloj, W = this.W, V = this.v, quieto = this.si('reloj'); p.t += dt; p.pasos = (p.pasos || 0) + Math.abs(p.vx) * dt / 104; p.kO = Math.max(0, p.kO - dt); p.pega = Math.max(0, p.pega - dt); p.baja = Math.max(0, p.baja - dt);
      let q = 0, sube = false, baja = false; const m = this.mando; if (p.kO <= 0 && !this.gana) { if (m) { q = m.x * m.m; sube = m.y * m.m < -.5; baja = m.y * m.m > .65; if (this.si('reves')) q = -q; } else if (this.solo) [q, sube, baja] = this.guia(); if (this.salta && R - this.salta < .18) sube = true; }
      // Camina, salta y baja.
      const v = V.velocidad * (this.si('tenis') ? 1.4 : 1) * (this.si('hielo') ? .45 : 1), agarre = this.si('aceite') ? 1.5 : this.mundo === 1 ? 6 : 13; p.vx += (q * v - p.vx) * Math.min(1, dt * (p.kO > 0 ? 2 : agarre)); p.x = tope(p.x + p.vx * dt, 18, W - 18); if (Math.abs(q) > .15) p.mira = Math.sign(q);
      if (p.r) { if (p.r.n && Math.abs(p.x - p.r.x) > p.r.w / 2 + 10) p.r = null; else if (sube) { this.salta = 0; p.vy = SALTO * (this.si('tenis') ? 1.15 : 1); p.r = null; this.suena('n-salto', .35, azar(.85, 1), 80); const [x, y] = this.en(p.x, p.y); this.s.fx.polvo(x, y, 4, '#ffffff'); } else if (baja && p.r.n) { p.r = null; p.baja = .16; p.vy = -120; } }
      if (!p.r && this.cae(p, dt, 12)) p.piso = R;
      if (!this.gana) this.golpea(dt);
      // Recoge lo noqueado y lo echa a la olla.
      const yo = this.cuerpoYo(p.x, p.y, 90, { sube: true, justo: 1.15 }); if (p.kO <= 0 && !this.gana) for (const c of this.comida) if (c.e === 'ko' && c.t > .12 && p.lleva.length < this.cabe && Math.abs(c.x - p.x) < 80 && Math.abs(c.y - p.y) < 110 && this.chocan(yo, this.cuerpo(c.k + '_ko', c.x, c.y, 38, { sube: true, justo: 1.3 }))) { c.ya = 1; c.e = 'carga'; p.lleva.push(c); this.suena('p-guarda', .4, azar(1, 1.25), 60); if (c.de) this.s.fx.texto(...this.en(p.x, p.y + 120), `¡${recorta(c.de, 14)}!`, ORO, 20 * this.u); }
      this.comida = this.comida.filter(c => c.e !== 'carga');
      if (p.lleva.length && p.kO <= 0 && !this.gana && Math.abs(p.x - this.olla.x) < 74 && p.y < SUELO + 90 && R - (this.solto || 0) > .11) { this.solto = R; const c = p.lleva.pop(); c.x = p.x; c.y = p.y + 78; this.echa(c); }
      for (const o of this.vuelan) { o.t += dt; if (o.t < 0) continue; const k = Math.min(1, o.t / .55), a = this.olla.x, b = SUELO + 78; o.x = o.x0 + (a - o.x0) * k; o.y = o.y0 + (b - o.y0) * k + Math.sin(k * 3.14) * 90; if (k >= 1) { o.fin = 1; this.cuece(o); } } this.vuelan = this.vuelan.filter(o => !o.fin);
      const hay = W > 470 ? 9 : 7; if ((this.sale -= dt) <= 0) { this.sale = .8; if (this.comida.length + p.lleva.length < hay && !quieto) this.nace(); }
      for (const c of this.comida) this.anda(c, dt, quieto); this.comida = this.comida.filter(c => !c.fin);
      for (const a of this.ayudas) this.auxilia(a, dt); this.ayudas = this.ayudas.filter(a => !a.fin);
      for (const x of this.malos) if (!quieto || x.t < 0) this.vive(x, dt); this.malos = this.malos.filter(x => !x.fin);
    }
    /** El cuerpo de cada quien tal como se dibuja: por ahí le pega el cucharón y por ahí toca. */
    bulto(o) { const v = o.d < 0; if (o.e) return this.cuerpo(o.k, o.x, o.y, 52, { sube: true, v }); if (o.k === 'mosca') return this.cuerpo('mosca', o.x, o.y, 38, { sube: true, medio: true, v }); if (o.k === 'habanero') return this.cuerpo('habanero', o.x, o.y, 50, { sube: true, medio: true, giro: o.t * 5 }); return this.cuerpo(o.k, o.x, o.y, o.k === 'rey' ? 122 : 56, { sube: true, v }); }
    /** El cucharón pega solo a lo que tenga cerca. */
    golpea() {
      const p = this.p, gira = this.si('salsa'), cucharon = s => [p.x + s * 42, p.y + 46, 27, p.x + s * 20, p.y + 34, 26]; if (p.kO > 0 || p.pega > 0 && !gira) return; let toca = null, d = 1e9; const cerca = o => { const x = o.x - p.x, y = o.y - p.y, rey = o.k === 'rey' ? 40 : 0; return Math.abs(y) < 96 + rey && Math.abs(x) < 104 + rey && this.chocan(cucharon(Math.sign(x) || p.mira), this.bulto(o)) ? Math.abs(x) : 1e9; };
      for (const o of [...this.comida.filter(c => c.e === 'anda'), ...this.malos.filter(m => m.t > 0 && m.k !== 'cascara' && m.k !== 'habanero')]) { const n = cerca(o); if (n < d) { d = n; toca = o; } } if (!toca) return; if (!gira) { p.pega = .4; if (Math.abs(toca.x - p.x) > 8) p.mira = Math.sign(toca.x - p.x); this.suena('aire1', .3, azar(.9, 1.2), 90); }
      for (const o of [...this.comida, ...this.malos]) { if (o.e === 'ko' || o.k === 'cascara' || o.k === 'habanero' || o.t < 0 || cerca(o) > 999 || !gira && (o.x - p.x) * p.mira < -26) continue; if (o.e === 'anda') this.noquea(o, Math.sign(o.x - p.x) || 1); else if (this.reloj - (o.dio || -9) > .3) { o.dio = this.reloj; o.vida--; if (o.k !== 'rey') o.x += p.mira * 26; this.suena(`golpe${1 + Math.floor(Math.random() * 6)}`, .5, .9, 60); if (o.vida <= 0) { this.hunde(o); if (o.k === 'rey') { this.cartel('', '¡Venció al Rey Tomate!', BIEN, 'rey'); this.s.fx.golpe(12); for (let i = 0; i < 4; i++) this.noquea(this.nace({ k: 'tomate', x: tope(o.x + azar(-60, 60), 24, this.W - 24), y: SUELO + 60, r: this.piso }), i % 2 ? 1 : -1); } } } }
    }
    anda(c, dt, quieto) {
      const p = this.p; c.t += dt; if (c.e === 'ko') { if (!c.r) { c.x = tope(c.x + c.vx * dt, 18, this.W - 18); if (this.cae(c, dt, 4)) c.vx = 0; } if (c.t > 9) { c.e = 'anda'; c.t = 0; c.r = c.r || this.piso; } return; } if (quieto) return;
      const r = c.r, huye = Math.abs(c.y - p.y) < 50 && Math.abs(c.x - p.x) < 130; if (huye && Math.random() < dt * 4) c.d = Math.sign(c.x - p.x) || 1; if (r) { c.x += c.d * c.v * (huye ? 1.55 : 1) * dt; const a = r.n ? r.x - r.w / 2 + 14 : 16, b = r.n ? r.x + r.w / 2 - 14 : this.W - 16; if (c.x < a && c.d < 0) c.d = 1; if (c.x > b && c.d > 0) c.d = -1; if ((c.brinco -= dt) <= 0) { c.brinco = azar(2, 6); c.vy = 330; c.r = null; c.ya0 = r; } } else if (this.cae(c, dt, 14)) { /* ya pisó */ }
    }
    auxilia(a, dt) {
      a.t += dt; if (a.t < 0) return; const R = this.reloj;
      if (a.k === 'tortilla') { const c = a.c; if (c.e !== 'anda' || !this.comida.includes(c)) { a.fin = 1; return; } const d = Math.hypot(c.x - a.x, c.y + 24 - a.y) || 1, v = 620 * dt; if (d < v + 12) { a.fin = 1; this.noquea(c, 1); if (a.de) c.de = a.de; } else { a.x += (c.x - a.x) / d * v; a.y += (c.y + 24 - a.y) / d * v; } }
      else if (a.k === 'corre') { a.x += 330 * dt; for (const c of this.comida) if (c.e === 'anda' && Math.abs(c.x - a.x) < 40 && c.y < a.y + 60) { this.noquea(c, 1); c.de = c.de || a.de; } for (const m of this.malos) if (Math.abs(m.x - a.x) < 40 && m.y < a.y + 80 && m.k !== 'rey') this.hunde(m); if (!a.canta) { a.canta = 1; this.suena('p-gallo', .7); } if (a.x > this.W + 60) a.fin = 1; }
      else { if (!this.si('gallo')) { a.fin = 1; return; } let c = a.va; if (!c || !this.comida.includes(c)) { let n = 1e9; c = null; for (const o of this.comida) { const d = Math.hypot(o.x - a.x, o.y - a.y); if (d < n) { n = d; c = o; } } a.va = c; } if (!c) return; const d = Math.hypot(c.x - a.x, c.y - a.y) || 1, v = 290 * dt; a.d = Math.sign(c.x - a.x) || 1; if (d < v + 14) { this.echa(c, a.de); a.va = null; this.suena('p-cacareo', .35, 1.2, 900); } else { a.x += (c.x - a.x) / d * v; a.y += (c.y - a.y) / d * v; } }
    }
    vive(m, dt) {
      m.t += dt; if (m.t < 0) return; const p = this.p, R = this.reloj, W = this.W; let toca = m.k !== 'cascara' && Math.abs(m.x - p.x) < 130 && Math.abs(m.y - p.y) < 150 && this.chocan(this.cuerpoYo(p.x, p.y, 90, { sube: true }), this.bulto(m));
      if (m.k === 'mosca') { const d = Math.hypot(p.x - m.x, p.y + 40 - m.y) || 1; m.d = Math.sign(p.x - m.x) || 1; m.x += ((p.x - m.x) / d * 92 + Math.sin(R * 5 + m.y) * 60) * dt; m.y += ((p.y + 40 - m.y) / d * 92 + Math.cos(R * 6 + m.x) * 60) * dt; if (m.t > 16) m.fin = 1; }
      else if (m.k === 'cascara') { if (m.cae) { if (this.cae(m, dt, 0)) m.cae = 0; } toca = !m.cae && Math.abs(m.x - p.x) < 24 && Math.abs(m.y - p.y) < 8; if (m.t > 22) m.fin = 1; if (toca && !this.seguro && p.kO <= 0) { m.fin = 1; this.suena('n-resbala', .8); this.hiere(m.de); } return; }
      else if (m.k === 'rata') { m.x += m.d * (m.carga ? 210 : 150) * dt; if (m.x < -60 || m.x > W + 60) m.fin = 1; const c = !m.carga && this.comida.find(c => c.e === 'ko' && Math.abs(c.x - m.x) < 26 && Math.abs(c.y - m.y) < 30); if (c) { m.carga = c.k; this.comida = this.comida.filter(x => x !== c); } if (toca && !m.carga && p.lleva.length && !this.seguro) { m.carga = p.lleva.pop().k; this.suena('p-trampa', .6, 1.3); this.cartel(m.de, '¡La rata le robó!', MAL, 'rata'); } if (m.t > 3 && !m.subio && !m.carga && this.repisas.length) { m.subio = 1; const r = alAzar(this.repisas); if (r.y < p.y + 130 && p.y > SUELO + 40) { m.y = r.y; m.x = r.x - m.d * r.w * .4; m.fijo = r; } } if (m.fijo && Math.abs(m.x - m.fijo.x) > m.fijo.w / 2) { m.fijo = null; m.vy = 0; m.cae = 1; } if (m.cae && this.cae(m, dt, 0)) m.cae = 0; return; }
      else if (m.k === 'habanero') { if (m.t < .9) return; m.vy -= 900 * dt; m.y += Math.max(-620, m.vy) * dt; let r = null; for (const q of [this.piso, ...this.repisas]) if (m.y <= q.y && m.y > q.y - 30 && Math.abs(m.x - q.x) < q.w / 2) r = q; if (r || toca) { m.fin = 1; const [x, y] = this.en(m.x, m.y + 10); this.s.fx.chispas(x, y, 22, ['#ff5a2d', '#ffb43d', '#fff1a8'], 480 * this.e, 9); this.s.fx.onda(x, y, 90 * this.e, '#ff9d3c'); this.suena('p-revienta', .6, azar(.8, 1), 80); this.s.fx.golpe(5); if (Math.hypot(m.x - p.x, m.y - p.y - 20) < 66) this.hiere(m.de); for (const c of this.comida) if (c.e === 'anda' && Math.hypot(c.x - m.x, c.y - m.y) < 66) this.noquea(c, 1); } return; }
      else { m.d = Math.sign(p.x - m.x) || 1; if (m.salta) { if (this.cae(m, dt, 0)) { m.salta = 0; const [x, y] = this.en(m.x, m.y); this.s.fx.onda(x, y, 130 * this.e); this.s.fx.golpe(9); this.suena('roca', .6); } m.x += m.d * 120 * dt; } else { m.x += m.d * 62 * dt; if ((m.brinco -= dt) <= 0) { m.brinco = 2.6; m.vy = p.y > m.y + 50 ? 780 : 420; m.salta = 1; } } if (m.t > 16) { this.hunde(m); } }
      if (toca && p.kO <= 0) { if (this.seguro) { if (m.k === 'mosca' && this.si('salsa')) this.hunde(m); } else { this.hiere(m.de, m.k === 'rey'); if (m.k === 'mosca') m.fin = 1; } }
    }
    /** Juega solo: junta lo que pide la receta y lo lleva a la olla. */
    guia() {
      const p = this.p, n = p.lleva.length, olla = { x: this.olla.x, y: SUELO, olla: 1 }, cuesta = o => Math.abs(o.x - p.x) + Math.abs(o.y - p.y) * 1.25; let va = null, mejor = 1e9;
      if (n < this.cabe) for (const c of this.comida) { const k = cuesta(c) - (this.receta.some(r => !r.ya && r.k === c.k && !p.lleva.some(l => l.k === r.k)) ? 170 : 0) - (c.e === 'ko' ? 80 : 0) - (this.manda === c ? 50 : 0); if (k < mejor) { mejor = k; va = c; } }
      if (n && (!va || n >= this.cabe || cuesta(olla) - n * 60 < mejor)) va = olla; this.manda = va; if (!va) return [0, false, false];
      const peligro = this.malos.some(m => m.t > 0 && m.k !== 'mosca' && Math.abs(m.y - p.y) < 40 && (m.x - p.x) * p.mira > 0 && Math.abs(m.x - p.x) < (m.k === 'rey' ? 120 : 58)); if (!p.r) { const x = this.meta || va, d = x.x - p.x; return [tope(d / 24, -1, 1), false, false]; }
      const alto = va.y - p.y, d = va.x - p.x; this.meta = null; if (alto > 40) {
        // Sube por la repisa de arriba que quede más a la mano.
        let r = null, k = 1e9; for (const q of this.repisas) if (q.y > p.y + 40 && q.y < p.y + 140) { const x = tope(p.x, q.x - q.w / 2 + 16, q.x + q.w / 2 - 16), c = Math.abs(x - p.x) + Math.abs(tope(va.x, q.x - q.w / 2, q.x + q.w / 2) - va.x) * .7 + Math.abs(x - va.x) * .2; if (c < k) { k = c; r = { x }; } }
        if (r) { this.meta = r; const z = r.x - p.x; return [tope(z / 22, -1, 1), Math.abs(z) < 60, false]; }
      } else if (alto < -40 && p.r.n) return [tope(d / 40, -1, 1) * .5, false, true];
      const cerca = va.e === 'anda' ? 56 : 10, q = Math.abs(d) < cerca ? Math.sign(d) * .05 : tope(d / 26, -1, 1), orilla = p.r.n && (p.x - p.r.x) * Math.sign(d) > p.r.w / 2 - 14 && Math.abs(alto) < 40; return [q, peligro || orilla && Math.abs(d) > 40, false];
    }

    // ---------- Dibujo ----------
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, quieto = this.si('reloj'); this.cubre(g, this.fondo(), v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80, 1); g.fillStyle = 'rgba(16,6,10,.26)'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); this.ambiente(g, v);
      for (const r of this.repisas) { const d = LAMINAS_CHAT.cocina[r.k], alto = (r.w + 14) * d[3] / d[2], [x, y] = this.en(r.x, r.y); g.fillStyle = 'rgba(10,4,8,.28)'; g.beginPath(); g.ellipse(x, y + alto * e * .95, r.w * .46 * e, 7 * e, 0, 0, 7); g.fill(); this.pon(g, r.k, x, y + (alto - 3) * e, alto); }
      this.pintaOlla(g);
      for (const m of this.malos) if (m.k === 'cascara') { const [x, y] = this.en(m.x, m.y); this.pon(g, 'cascara', x, y + 3 * e, 30, { giro: m.cae ? m.t * 7 : 0 }); this.dice(g, L, m.de, x, y - 38 * e, 14, '#ff9d80'); }
      for (const c of this.comida) this.pintaComida(g, L, c, quieto);
      for (const a of this.ayudas) { if (a.t < 0) continue; const [x, y] = this.en(a.x, a.y); if (a.k === 'tortilla') this.pon(g, 'tortilla', x, y, 40, { medio: true, giro: a.t * 9 }); else { this.sombra(g, x, y, 26); this.pon(g, 'gallo', x, y - Math.abs(Math.sin(R * 13)) * 4 * e, 74, { v: a.d < 0, giro: Math.sin(R * 13) * .04, paso: R * 2.1 }); this.dice(g, L, a.de, x, y - 88 * e, 15, BIEN); } }
      this.pintaChuy(g);
      for (const m of this.malos) this.pintaMalo(g, L, m, v);
      for (const o of this.vuelan) if (o.t > 0) { const [x, y] = this.en(o.x, o.y); this.pon(g, o.k, x, y, o.k === 'tacos' ? 44 : 38, { medio: true, giro: o.t * 8 }); this.dice(g, L, o.de, x, y - 34 * e, 15, BIEN); }
      if (this.si('vapor')) { const q = Math.min(1, this.hasta.vapor - R, 1); for (let i = 0; i < 9; i++) { const x = this.X0 + ((i * .31 + R * .035 * (1 + i % 3)) % 1.2 - .1) * this.W * e, y = C.y + (.12 + (i * .23) % .8) * C.h; this.pon(g, 'vapor', x, y, 150 + i % 3 * 50, { medio: true, al: .82 * q, giro: Math.sin(R + i) * .2 }); } }
      this.pintaReceta(g); const d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(20,10,12,.8)'); d.addColorStop(1, 'rgba(20,10,12,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u);
    }
    /** Foquitos, copos o brasas, según la cocina. */
    ambiente(g, v) { const u = this.u, R = this.reloj, c = ['255,214,130', '255,255,255', '255,140,60', '255,170,220', '170,232,255'][this.mundo], s = this.mundo === 1 ? 1 : -1; for (let i = 0; i < 22; i++) { const z = 14 + i % 5 * 9, x = v.x + ((i * 97.3 * u + Math.sin(R * .7 + i) * 22 * u) % v.ancho + v.ancho) % v.ancho, y = v.y + (((i * 61.7 * u + s * R * z * u) % v.alto) + v.alto) % v.alto; g.fillStyle = `rgba(${c},${.18 + .3 * Math.abs(Math.sin(R * 1.6 + i))})`; g.beginPath(); g.arc(x, y, (1.2 + i % 3) * u, 0, 7); g.fill(); } }
    pintaOlla(g) { const e = this.e, R = this.reloj, [x, y] = this.en(this.olla.x, SUELO), h = R - (this.hierve || -9), b = h < .3 ? Math.sin(h / .3 * 3.14) : 0, l = this.si('lumbre'); const r = (l ? 120 : 84) * e, q = g.createRadialGradient(x, y - 26 * e, 4, x, y - 26 * e, r); q.addColorStop(0, `rgba(255,140,40,${.4 + .12 * Math.sin(R * 11)})`); q.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = q; g.fillRect(x - r, y - 26 * e - r, r * 2, r * 2); this.sombra(g, x, y, 56); for (let i = 0; i < 3; i++) { const k = (R * .45 + i / 3) % 1; this.pon(g, 'vapor', x + Math.sin(R + i * 2) * 12 * e, y - (92 + k * 62) * e, 26 + k * 34, { medio: true, al: .42 * Math.sin(k * 3.14), v: i % 2 }); } this.pon(g, 'olla', x, y + 6 * e, 104, { sx: 1 + b * .09, sy: 1 - b * .07 }); if (l) for (const k of [-1, 1]) this.pon(g, 'lumbre', x + k * 50 * e, y + 6 * e, 44 + Math.sin(R * 9 + k) * 5, { v: k < 0 }); }
    pintaComida(g, L, c, quieto) {
      const e = this.e, [x, y] = this.en(c.x, c.y), pide = this.receta.some(r => !r.ya && r.k === c.k);
      if (pide) { g.strokeStyle = 'rgba(255,214,90,.85)'; g.lineWidth = 3 * e; g.beginPath(); g.ellipse(x, y, 25 * e, 8 * e, 0, 0, 7); g.stroke(); } else this.sombra(g, x, y, 20);
      if (c.e === 'ko') { const f = c.t > 7 && Math.sin(c.t * 22) > 0; this.pon(g, c.k + '_ko', x, y + 3 * e, 38, { giro: c.r ? 0 : c.t * 8, al: f ? .55 : 1 }); } else { const s = Math.min(1, c.t * 4), w = quieto ? 0 : Math.sin(c.t * c.v * .24); this.pon(g, c.k, x, y - (c.r && !quieto ? Math.abs(w) * 2 * e : 0), 52, { v: c.d < 0, giro: w * .04, sx: s, sy: s, paso: quieto ? null : c.t * c.v * .038, cuerpo: 1 }); if (quieto) { g.globalAlpha = .55; this.pon(g, 'hielo', x, y + 4 * e, 58); g.globalAlpha = 1; } } this.dice(g, L, c.de, x, y - 62 * e, 14, BIEN);
    }
    pintaChuy(g) {
      const p = this.p, e = this.e, R = this.reloj, [x, y] = this.en(p.x, p.y), corre = Math.abs(p.vx) > 34; let k = 'quieto', giro = 0, sx = 1, sy = 1, v = p.mira < 0, mueve = {}; let suelo = SUELO; for (const r of this.repisas) if (r.y <= p.y + 2 && r.y > suelo && Math.abs(p.x - r.x) < r.w / 2) suelo = r.y; this.sombra(g, x, this.en(0, suelo)[1], 28 * tope(1 - (p.y - suelo) / 260, .4, 1), .34);
      if (this.gana) { k = 'feliz'; sy = 1 + Math.sin(R * 9) * .04; } else if (p.kO > 0) { k = p.r ? 'mareo' : 'hiere'; } else if (this.si('salsa')) { k = 'gira'; v = Math.sin(R * 22) < 0; } else if (p.pega > .12) { k = 'pega'; sx = 1 + (p.pega - .12) * .3; } else if (p.pega > .04) k = 'listo'; else if (!p.r) { if (p.vy > -60) { k = 'salta'; sy = 1.04; } else { k = 'cae'; } } else if (corre) { const z = this.zancada(p.pasos, 'corre1', 'corre2', 'corre3'); k = z.k; mueve = z.o; giro = tope(p.vx / 2600, -.1, .1); } else { sy = 1 + Math.sin(R * 3) * .012; mueve = { paso: R * .48, modo: 'respira' }; }
      const pisa = R - (p.piso || -9); if (p.r && pisa < .1 && k !== 'pega') { sy *= .9; sx *= 1.07; } if (this.si('a_salvo') && p.kO <= 0 && Math.sin(R * 26) > .3) g.globalAlpha = .55; this.yo(g, k, x, y + 2 * e, 90, { v, giro, sx, sy, ...mueve }); g.globalAlpha = 1;
      p.lleva.forEach((c, i) => this.pon(g, c.k + '_ko', x + Math.sin(R * 8 + i) * 2 * e * i - p.mira * 2 * e, y - (92 + i * 19) * e, 27, { v })); if (this.si('tenis') && p.r && corre && Math.random() < .3) this.s.fx.polvo(x, y, 1, '#ffffff');
      if (this.escudo) this.pon(g, 'escudo', x + 34 * e, y - 74 * e, 30, { medio: true, giro: Math.sin(R * 2) * .1 }); if (this.si('hielo')) this.pon(g, 'hielo', x, y + 5 * e, 30, { al: .8 });
    }
    pintaMalo(g, L, m, v) {
      if (m.k === 'cascara' || m.t < 0) return; const e = this.e, R = this.reloj, [x, y] = this.en(m.x, m.y), dio = R - (m.dio || -9) < .12, w = Math.sin(m.t * 12); let alto = 50;
      if (m.k === 'mosca') { alto = 38; this.pon(g, 'mosca', x, y, alto, { medio: true, v: m.d < 0, paso: m.t * 7, modo: 'vuela' }); } else if (m.k === 'rata') { alto = 56; this.sombra(g, x, y, 26); this.pon(g, 'rata', x, y - Math.abs(w) * 2 * e, 56, { v: m.d < 0, giro: w * .03, paso: m.t * 2.2 }); if (m.carga) this.pon(g, m.carga + '_ko', x - m.d * 6 * e, y - 50 * e, 24); } else if (m.k === 'habanero') { if (m.t < .9) { const w2 = 30 * e; g.fillStyle = `rgba(255,90,40,${.14 + .14 * Math.abs(Math.sin(R * 14))})`; g.fillRect(x - w2, this.C.y, w2 * 2, this.H * e); this.pon(g, 'habanero', x, this.C.y + 30 * e, 40, { medio: true }); return; } this.pon(g, 'habanero', x, y, 50, { medio: true, giro: m.t * 5, cuerpo: 1 }); }
      else { alto = 122; this.sombra(g, x, y, 62); if (dio) g.globalAlpha = .6; this.pon(g, 'rey', x, y + 4 * e, 122, { v: m.d < 0, giro: w * .03, sy: m.salta ? 1.06 : 1, paso: m.t * 1.1 }); g.globalAlpha = 1; const a = 64 * e; g.fillStyle = 'rgba(14,7,9,.7)'; g.fillRect(x - a / 2, y - 134 * e, a, 6 * e); g.fillStyle = '#ff6a4d'; g.fillRect(x - a / 2, y - 134 * e, a * m.vida / 12, 6 * e); }
      this.dice(g, L, m.de, x, y - (alto + (m.k === 'mosca' ? -8 : 16)) * e, 15, '#ff9d80');
    }
    /** Lo que pide la receta, en una tablita al pie de la olla. */
    pintaReceta(g) { const u = this.u, [x, y] = this.en(this.olla.x, SUELO), a = 34 * u, w = a * 3 + 20 * u, h = 40 * u, Y = Math.min(y + 9 * this.e, this.C.y + this.C.h - h + 4 * u); g.fillStyle = 'rgba(20,9,10,.78)'; g.strokeStyle = 'rgba(255,197,61,.75)'; g.lineWidth = 2 * u; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, Y, w, h, 12 * u) : g.rect(x - w / 2, Y, w, h); g.fill(); g.stroke(); this.receta.forEach((r, i) => { const X = x + (i - 1) * (a + 2 * u); this.pon(g, r.k, X, Y + h / 2, 32 * u / this.e, { medio: true, al: r.ya ? .4 : 1 }); if (r.ya) { g.strokeStyle = BIEN; g.lineWidth = 4 * u; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X - 9 * u, Y + h / 2); g.lineTo(X - 2 * u, Y + h / 2 + 8 * u); g.lineTo(X + 11 * u, Y + h / 2 - 9 * u); g.stroke(); } }); }
  }
  const O = {
    clave: 'cocina', ref: 'quieto', renglones: true, columnas: ['COCINAR', 'PEDIR MÁS'], unidad: ['taco', 'tacos'], simple: 'mosca', simpleBien: 'tortilla', poco: 5, tituloMio: 'Cocinar o pedir más', premioIcono: 'trofeo', palanca: true,
    mundos: [{ clave: 'taqueria', nombre: 'Taquería de noche', pide: 1 }, { clave: 'hielera', nombre: 'Hielera gigante', pide: 1.5 }, { clave: 'horno', nombre: 'Horno volcán', pide: 2 }, { clave: 'mercado', nombre: 'Mercado de colores', pide: 2.5 }, { clave: 'barco', nombre: 'Cocina del barco', pide: 3 }],
    eventos: EVENTOS, bien: ['tortilla', 'tacos', 'gallo', 'salsa', 'trofeo'], dibujos: { tortilla: 'tortilla', tacos: 'tacos', gallo: 'gallo', salsa: 'salsa', trofeo: 'trofeo', mosca: 'mosca', cascara: 'cascara', rata: 'rata', habanero: 'habanero', rey: 'rey' }, dura: { tenis: 8, aceite: 8, vapor: 10, manos: 15, reloj: 6, hielo: 8, lumbre: 15, reves: 12, gallo: 12, salsa: 10 },
    opciones: [[1, 'Cocinar con Chuy'], [2, 'Pedir más tacos']], si: /^(1|ayuda|ayudo|cocina|cocinar|taco|tacos)$/, no: /^(2|cascara|cáscara|trampa|pide|pedir|mas|más)$/, logro: t => `¡Pedido listo! ${t.nombre}`, dica: 'Cocina solo. Arrastra para llevarlo tú',
    mando: 'Arrastra el dedo como palanca: a los lados camina, hacia arriba salta y hacia abajo se baja de la repisa. Un toque también salta y el cucharón pega solo. En computadora, con las flechas.', ajustes: [['meta', 'Tacos del pedido', n => miles(n)], ['golpes', 'Empieza el pedido otra vez con', n => n ? `${n} ${n === 1 ? 'golpe' : 'golpes'}` : 'ninguno, se levanta y sigue'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['trofeo', 'Cómo se gana', 'Don Chuy termina todos los tacos del pedido. Cada ingrediente que cae en la olla rinde tacos; si está en la receta, rinde el doble.'], ['olla', 'La receta', 'Debajo de la olla salen tres ingredientes. Si los junta todos, gana tacos extra y sale otra receta.'], ['quieto', 'Si lo golpean', v.golpes ? `Suelta lo que carga. Con ${v.golpes} ${v.golpes === 1 ? 'golpe' : 'golpes'} empieza el pedido otra vez.` : 'Suelta lo que carga, se levanta y sigue.'], ['tomate_ko', 'Escribe 1 o 2', 'Con 1 le pasan un ingrediente listo y sus regalos terminan tacos; con 2 le tiran una cáscara y sus regalos piden más tacos.']],
  };
  Juegos.registrar('cocina', {
    titulo: 'Taquería loca', musica: 'cocina', Juego: Cocina, pixeles: 9e5, icono: iconos('cocina'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { tortilla: 'Cocina: tortillas', tacos: 'Cocina: platos de tacos', gallo: 'Cocina: gallo', salsa: 'Cocina: salsa picante', trofeo: 'Cocina: cucharón de oro', mosca: 'Pide más: mosca', cascara: 'Pide más: cáscaras', rata: 'Pide más: rata', habanero: 'Pide más: habaneros', rey: 'Pide más: Rey Tomate' }, dibujos: O.dibujos,
      premios: [['tortilla', 1, 5], ['mosca', 1, 5], ['tacos', 10, 30], ['cascara', 10, 30], ['gallo', 30, 100], ['rata', 30, 100], ['salsa', 100, 300], ['habanero', 100, 300], ['trofeo', 500, 999], ['rey', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'tacos' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Tacos por cocinar', v: 600, min: 20, max: 1000000, unidad: 'tacos' }, { k: 'golpes', nombre: 'Golpes para empezar el pedido otra vez', v: 0, min: 0, max: 100, unidad: 'golpes (0, nunca)' }, { k: 'velocidad', nombre: 'Rapidez de don Chuy', v: 235, min: 120, max: 500, unidad: 'normal: 235' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
