'use strict';
/* Gato saltarín: visto de lado, brinca de tabla en tabla hasta arriba. El chat lo lanza hacia arriba o lo tira hacia abajo. */
(() => {
  const { tope, azar, rotulo, recorta } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat, suave = x => { x = tope(x, 0, 1); return x * x * (3 - 2 * x); };
  // Todo mide en puntos del juego, con la altura hacia arriba. 60 puntos son un metro.
  const METRO = 60, G = 1550, SALTO = 830, SUELOS = [['t1', 't2', 't3'], ['t4', 't5', 't6'], ['t7', 't8', 't9'], ['t5', 't3', 't1'], ['t9', 't3', 't8']], NOCHE = [2, 4];
  const EVENTOS = tabla([
    ['resorte', 'resorte', 'Resortes', 'Salta mucho más alto durante 8 segundos.', 5, 1], ['hielo', 'hielo', 'Hielo', 'Todo resbala durante 8 segundos.', 5],
    ['nubes', 'nubes', 'Escalera de nubes', 'Ocho nubes seguidas, fáciles de subir.', 10, 1], ['grieta', 'piedra', 'Tablas rotas', 'Las próximas ocho tablas se rompen al pisarlas.', 10],
    ['globo', 'rojo', 'Globo', 'Flota hacia arriba durante 5 segundos.', 20, 1], ['cocos', 'coco', 'Lluvia de cocos', 'Caen ocho cocos.', 20],
    ['corazon', 'corazon', 'Escudo', 'Aguanta el próximo golpe y recupera una vida.', 30, 1], ['cuervos', 'cuervo', 'Cuervos', 'Seis cuervos cruzan para tumbarlo.', 30],
    ['burbuja', 'burbu', 'Burbuja', 'Nada lo golpea durante 10 segundos.', 50, 1], ['viento', 'viento', 'Viento', 'Lo empuja a un lado y a otro durante 10 segundos.', 50],
    ['red', 'red', 'Red de seguridad', 'Si cae, la red lo devuelve, durante 15 segundos.', 99, 1], ['reves', 'espiral', 'Al revés', 'Izquierda es derecha durante 15 segundos.', 99],
    ['alas', 'alitas', 'Alas', 'Vuela hacia arriba durante 10 segundos.', 199, 1], ['abejas', 'abejas', 'Abejas', 'Un enjambre lo persigue durante 10 segundos.', 199],
    ['cohete', 'nave', 'Cohete', 'Sube a toda velocidad durante 5 segundos.', 299, 1], ['rayos', 'rayo', 'Tormenta', 'Caen siete rayos. Primero avisan dónde.', 299],
    ['lechuza', 'lechuza', 'Lechuza guardiana', 'Lo cuida 14 segundos: nada lo toca y si cae lo recoge.', 500, 1], ['perro', 'perro', 'Perro gigante', 'Lo persigue desde abajo durante 14 segundos. Si lo alcanza, lo baja diez metros.', 500],
  ]);
  class Brincos extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    /** Parado, el campo deja libres las columnas de regalos. */
    zona(C, u) { super.zona(C, u); if (this.s.vista.vertical) { C.x += 12 * u; C.w -= 24 * u; } }
    /** El campo mide lo mismo en cualquier pantalla: acostado se ve más ancho y parado, más alto. */
    midio(C) { const v = this.s.vista, w = Math.min(C.w, C.h * 1.7); this.e = Math.sqrt(w * (C.h + 60 * this.u) / (390 * 640)); this.W = w / this.e; this.H = C.h / this.e; this.X0 = C.x + (C.w - w) / 2; this.arriba = (C.y - v.y) / this.e; if (this.p) this.p.x = tope(this.p.x, 0, this.W); if (this.tablas) for (const t of this.tablas) t.x = tope(t.x, t.w / 2, this.W - t.w / 2); }
    prepara(n, g) {
      this.faltan = n; this.subidos = g ? g.subidos || 0 : 0; this.golpes = g ? g.golpes || 0 : 0; this.cola = []; this.viaje = null; this.escudo = 0; this.arranca();
    }
    arranca() { this.p = { x: this.W / 2, y: 60, vx: 0, vy: SALTO, mira: 1, t: 0 }; this.cam = 0; this.tope = 60; this.tablas = []; this.cosas = []; this.pescados = []; this.sigueY = 40; this.pon1(this.W / 2, 40, { w: 150 }); this.rompe = 0; this.nombres = []; this.kO = 0; this.vuelve = 0; this.caeY = -999; this.armar(); }
    get total() { return this.subidos + this.faltan; }
    /** Lo que ya regalaron cuenta aunque se cierre a mitad del vuelo. */
    guardaMio() { const V = this.viaje, m = this.total, n = tope((V ? V.s0 + V.n : this.subidos) + this.cola.reduce((a, c) => a + c.n, 0), 0, m); return { subidos: n, faltan: Math.ceil(m - n), golpes: this.golpes }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get avance() { return this.total ? tope(this.subidos / this.total, 0, 1) : 0; }
    lleva() { return [`${miles(this.subidos)} / ${miles(this.total)}`, this.victorias]; }
    get seguro() { return this.viaje || this.si('a_salvo') || this.si('burbuja') || this.si('lechuza') || this.si('cohete') || this.si('alas') || this.gana > 0; }
    get vuela() { return this.si('cohete') || this.si('alas') || this.si('globo'); }
    pon1(x, y, o = {}) { const w = o.w || this.v.tabla * azar(.85, 1.15); const t = { x: tope(x, w / 2, this.W - w / 2), y, w, k: o.k || alAzar(SUELOS[this.mundo]), vx: 0, t: 0, ...o }; t.w = w; this.tablas.push(t); return t; }
    /** Arma el camino hacia arriba. Siempre hay una tabla al alcance de la anterior. */
    armar() {
      const hasta = this.cam + this.H * 1.7; let n = 0;
      while (this.sigueY < hasta && n++ < 40) {
        const duro = tope(this.subidos / 1000, 0, 1), salto = azar(74, 104 + duro * 34); this.sigueY += salto; const u = this.tablas[this.tablas.length - 1], x = tope((u ? u.x : this.W / 2) + azar(-1, 1) * Math.min(210, this.W * .42), 40, this.W - 40), r = Math.random(), t = this.pon1(x, this.sigueY);
        if (this.rompe > 0) { this.rompe--; t.k = 'rota'; t.fragil = 1; } else if (r < .07) { t.k = 'cojin'; t.brinca = 1; } else if (r < .13 + duro * .1) { t.k = 'rota'; t.fragil = 1; this.pon1(x + (x > this.W / 2 ? -1 : 1) * Math.min(130, this.W * .4), this.sigueY + 20); } else if (r < .3 + duro * .12) t.vx = alAzar([-1, 1]) * azar(34, 70);
        if (this.nombres.length && !t.fragil) { const q = this.nombres.shift(); t.de = q; t.k = this.mundo === 1 ? 't4' : t.k; t.oro = 1; t.w *= 1.15; }
        if (Math.random() < .3) this.pescados.push({ x: t.x, y: t.y + 62, t: 0 }); if (this.W > 560 && Math.random() < .6) this.pon1(x > this.W / 2 ? azar(50, this.W * .45) : azar(this.W * .55, this.W - 50), this.sigueY + azar(-20, 30));
      }
    }
    apoya(b, q) { const p = this.p; if (b === 0) { this.pon1(p.x, p.y + azar(60, 150), { k: 'cojin', brinca: 1, de: q }); this.s.avisa(`${q} le puso un cojín para saltar`); } else { this.coco(q, p.x); this.s.avisa(`${q} tiró un coco`); } }
    premio(k, n, quien, callado) { this.mandaA(k, -n, quien, callado); }
    quita(k, n, quien, callado) { if (quien && !callado) { for (let i = 0; i < (n > 50 ? 3 : 1); i++) if (this.nombres.length < 24) this.nombres.push(quien); this.bautiza(); } this.mandaA(k, n, quien, callado); }
    /** Cada regalo es un viaje: sube o baja esos metros. Los chicos se juntan. */
    mandaA(k, n, quien, callado) { n = Math.round(n); const u = this.cola[this.cola.length - 1]; if (u && (callado || this.cola.length > 5) && Math.sign(u.n) === Math.sign(n)) u.n += n; else this.cola.push({ k, n, de: quien }); if (!callado) this.suena(n > 0 ? 'n-poder' : 'n-cae', .6, n > 0 ? 1.2 : .8); }
    parte(c) {
      const n = tope(c.n, -this.subidos, this.faltan), baja = c.n < 0; if (!n && !baja) return;
      this.viaje = { k: c.k, de: c.de, n, pide: Math.abs(c.n), baja, s0: this.subidos, t: 0, dura: 1.25 + .42 * Math.log(1 + Math.abs(n)) }; this.kO = 0; this.p.vx = 0; this.hondo = Math.min(...this.tablas.map(t => t.y), this.cam); this.suena(baja ? 'p-halcon' : 'laser', .6, baja ? .7 : .8); if (Math.abs(n) > 200) this.s.fx.golpe(8);
      const [x, y] = this.en(this.p.x, this.p.y); this.s.fx.onda(x, y, 100 * this.e, baja ? '#ff8a6a' : '#7dff8a');
    }
    /** Sube disparado o cae dando vueltas; la cámara va con él y las tablas pasan de largo. */
    viaja(dt) {
      const p = this.p, V = this.viaje, R = this.reloj, W = this.W; V.t += dt * (this.cola.length > 1 ? 1.7 : 1); const q = tope(V.t / V.dura, 0, 1), fuerza = Math.min(1, q / .14, (1 - q) / .12 + .12), m = this.total; this.subidos = V.s0 + V.n * suave(q); this.faltan = m - this.subidos;
      p.t += dt; p.vy = (V.baja ? -1250 : 1250) * fuerza; p.y += p.vy * dt; p.x += (W / 2 + Math.sin(R * 2.2) * W * .2 - p.x) * Math.min(1, dt * 3); for (const t of this.tablas) t.t += dt;
      this.cam += (p.y - this.H * (V.baja ? .52 : .4) - this.cam) * Math.min(1, dt * 9); this.tope = p.y; this.atorado = 0; const [x, y] = this.en(p.x, p.y + 40); if (Math.random() < dt * 40) this.s.fx.chispas(x, y + (V.baja ? -40 : 46) * this.e, 1, V.baja ? ['#ff8a6a', '#ffd0c0', '#ffffff'] : ['#fff1a8', '#7dff8a', '#ffc53d'], 200 * this.e, 8);
      if (V.baja) { while (this.hondo > this.cam - 90) { this.hondo -= azar(82, 106); const u = this.tablas[0], w = this.v.tabla * azar(.85, 1.15); this.tablas.unshift({ x: tope((u ? u.x : W / 2) + azar(-1, 1) * Math.min(180, W * .4), w / 2, W - w / 2), y: this.hondo, w, k: alAzar(SUELOS[this.mundo]), vx: 0, t: 0 }); } this.tablas = this.tablas.filter(t => t.y < this.cam + this.H * 1.7); this.pescados = this.pescados.filter(c => c.y < this.cam + this.H * 1.7); this.sigueY = this.tablas[this.tablas.length - 1].y; }
      else { this.armar(); this.tablas = this.tablas.filter(t => t.y > this.cam - 90); } if (this.si('perro')) this.perroY = this.cam - 60;
      if (q >= 1) { this.viaje = null; p.vy = V.baja ? -200 : SALTO * .6; this.kO = 0; this.hasta.a_salvo = Math.max(this.hasta.a_salvo || 0, R + 1.2); const w = 150, y = p.y - (V.baja ? 70 : 40); this.tablas = this.tablas.filter(t => Math.abs(t.y - y) > 26); this.tablas.push({ x: tope(p.x, w / 2, W - w / 2), y, w, k: 't3', vx: 0, t: 0, de: V.de || '', oro: V.de ? 1 : 0, visto: 1 }); this.tablas.sort((a, b) => a.y - b.y); this.sigueY = this.tablas[this.tablas.length - 1].y; this.guardar(); }
    }
    /** Las tablas que ya se ven venir también reciben nombre, para que quien dona lo vea enseguida. */
    bautiza() { for (const t of this.tablas) if (this.nombres.length && !t.de && !t.fragil && t.y > this.cam + this.H * .55) { t.de = this.nombres.shift(); t.oro = 1; } }
    coco(de, x = azar(20, this.W - 20), t = 0) { this.cosas.push({ k: 'coco', x, y: this.cam + this.H + 60, vy: 0, t: -t, de, r: 24, giro: azar(-6, 6) }); }
    ev_nubes() { const p = this.p; for (let i = 0; i < 8; i++) this.pon1(p.x + Math.sin(i * .9) * 60, p.y + 90 + i * 84, { k: 't3', w: 110 }); }
    ev_grieta() { this.rompe += 3; let n = 5; for (const t of [...this.tablas].sort((a, b) => a.y - b.y)) if (n && t.y > this.p.y + 60 && !t.de && !t.fragil && !t.brinca) { t.k = 'rota'; t.fragil = 1; t.vx = 0; n--; } this.suena('roca', .7); }
    ev_cocos(de) { for (let i = 0; i < 8; i++) this.coco(i % 4 ? '' : de, i % 2 ? undefined : this.p.x + azar(-60, 60), i * .5); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = 1; }
    ev_cuervos(de) { for (let i = 0; i < 6; i++) { const d = i % 2 ? 1 : -1; this.cosas.push({ k: 'cuervo', x: d > 0 ? -60 : this.W + 60, d, fila: azar(.35, .85), y: 0, t: -i * .75, de: i % 3 ? '' : de, r: 28 }); } }
    ev_viento() { this.suena('n-ola', .7, .6); }
    ev_abejas(de) { this.cosas = this.cosas.filter(c => c.k !== 'abejas'); this.cosas.push({ k: 'abejas', x: Math.random() < .5 ? -40 : this.W + 40, y: this.cam + this.H * .8, t: 0, de, r: 30 }); }
    ev_rayos(de) { for (let i = 0; i < 7; i++) this.cosas.push({ k: 'rayo', x: i % 2 ? azar(30, this.W - 30) : null, y: 0, t: -i * .95, de: i % 3 ? '' : de, r: 40 }); }
    ev_cohete() { this.suena('laser', .8, .6); this.kO = 0; }
    ev_alas() { this.kO = 0; }
    ev_globo() { this.kO = 0; }
    ev_lechuza() { this.golpes = 0; this.hasta.perro = this.hasta.reves = 0; this.cosas = this.cosas.filter(c => c.k === 'coco' && c.t < -9); this.suena('gong', .6); }
    ev_perro() { this.suena('p-perro', 1, .7, 0); this.s.fx.golpe(14); this.perroY = this.cam - 40; }
    hiere(de) {
      if (this.seguro || this.kO > 0) return; if (this.escudo) { this.escudo = 0; this.hasta.a_salvo = this.reloj + 1.5; this.suena('n-poder', .6); return; } if (this.v.golpes) this.golpes++; this.kO = .7; this.hasta.a_salvo = this.reloj + 2.6; this.p.vy = -160; this.suena('n-cae', .8); this.s.fx.golpe(12); const [x, y] = this.en(this.p.x, this.p.y + 40); this.s.fx.chispas(x, y, 16, ['#ff5a4d', '#ffe38f', '#ffffff'], 420 * this.e, 8); if (de) this.s.avisa(`${de} le pegó al gato`); this.revisa();
    }
    revisa() { if (this.v.golpes && this.golpes >= this.v.golpes) { this.golpes = 0; this.cola = [{ k: 'cae', n: -Math.max(1, Math.round(this.subidos)), de: '' }]; this.cartel('', 'Sin vidas: otra vez desde abajo', MAL, 'cabeza'); } }
    termina() { this.cosas = []; this.cola = []; this.viaje = null; this.kO = 0; this.hasta.a_salvo = this.reloj + 9; }
    sigue() { this.subidos = 0; this.golpes = 0; super.sigue(); }
    escenario(k) { this.subidos = 0; this.golpes = 0; super.escenario(k); }
    /** Del campo a la pantalla. */
    en(x, y) { return [this.X0 + x * this.e, this.C.y + (this.H - (y - this.cam)) * this.e]; }
    juega(dt) {
      const p = this.p, R = this.reloj, W = this.W; this.kO = Math.max(0, this.kO - dt); if (!this.viaje && this.cola.length && !this.gana && !this.vuela) this.parte(this.cola.shift()); if (this.viaje) { this.viaja(dt); this.peces(); return; }
      // Hacia dónde quiere ir.
      const f = this.flechas, hielo = this.si('hielo'), V = this.v.velocidad; let q = 0; if (this.kO <= 0 && !this.gana) { if (f) q = f.x; else if (this.dedo) q = tope(((this.dedo.x - this.X0) / this.e - p.x) / 40, -1, 1); if ((f || this.dedo) && this.si('reves')) q = -q; if (!f && !this.dedo && this.solo) q = this.guia(); }
      p.vx += (q * V - p.vx) * Math.min(1, dt * (hielo ? 1.6 : 11)); if (this.si('viento')) p.x += Math.sin(R * 1.5) * 95 * dt; p.x += p.vx * dt; if (p.x < -14) p.x = W + 14; if (p.x > W + 14) p.x = -14; if (Math.abs(p.vx) > 30) p.mira = Math.sign(p.vx); p.t += dt;
      const antes = p.y, vuela = this.vuela && !this.gana && this.kO <= 0; if (vuela) { const v = this.si('cohete') ? 1250 : this.si('alas') ? 520 : 390; p.vy += (v - p.vy) * Math.min(1, dt * 5); } else p.vy -= G * dt; p.y += p.vy * dt;
      for (const t of this.tablas) { t.t += dt; if (t.vx) { t.x += t.vx * dt; if (t.x < t.w / 2 && t.vx < 0 || t.x > W - t.w / 2 && t.vx > 0) t.vx = -t.vx; } if (t.cae) { t.cae += dt; t.y -= t.cae * 620 * dt; } }
      // Al bajar pisa la tabla que tiene debajo y vuelve a saltar.
      if (p.vy <= 0 && !vuela && this.kO <= 0) for (const t of this.tablas) if (!t.cae && antes >= t.y - 2 && p.y <= t.y && Math.abs(p.x - t.x) < t.w / 2 + 12) { this.brincaDe(t); break; }
      if (!this.gana) { const sube = Math.max(0, p.y - this.tope); if (sube) { this.tope = p.y; this.atorado = 0; const m = Math.min(sube / METRO, this.faltan); this.faltan -= m; this.subidos += m; } }
      // Si se rompió el camino y no avanza, le sale una nube para seguir.
      if ((this.atorado = (this.atorado || 0) + dt) > 5 && this.pisada && !this.gana) { this.atorado = 2; this.pon1(p.x + azar(-50, 50), this.pisada.y + 110, { k: 't3', w: 120 }); }
      this.cam += Math.max(0, p.y - this.H * .5 - this.cam) * Math.min(1, dt * 9); if (this.si('perro')) { this.perroY = Math.max(this.perroY || 0, this.cam - 60) + (62 + Math.sin(R * 2) * 30) * dt; if (p.y < this.perroY + 90 && !this.seguro) { this.perroY -= 130; this.cartel('', '¡El perro lo alcanzó!', MAL, 'perro'); this.suena('p-perro', .9, .8); this.cola.unshift({ k: 'perro', n: -Math.min(10, Math.ceil(this.subidos)) || -1, de: '' }); } }
      if (p.y < this.cam - 70) this.cayo(); this.armar(); this.tablas = this.tablas.filter(t => t.y > this.cam - 90 && !(t.cae > 1.2)); this.peces(dt);
      for (const c of this.cosas) this.vive(c, dt); this.cosas = this.cosas.filter(c => !c.fin);
    }
    peces(dt = .016) {
      const p = this.p, yo = this.cuerpoYo(p.x, p.y, 82, { sube: true, justo: 1.1 }); if (this.pescados.length > 120) this.pescados.splice(0, 40);
      for (const c of this.pescados) { c.t += dt; if (Math.abs(c.x - p.x) < 80 && Math.abs(c.y - p.y - 34) < 90 && this.chocan(yo, this.cuerpo('pez', c.x, c.y, 30, { medio: true, sube: true, justo: 1.3 })) || this.si('lechuza') && Math.hypot(c.x - p.x, c.y - p.y) < 150) { c.ya = 1; this.puntos++; this.suena('e-moneda', .3, azar(.95, 1.15), 70); const [x, y] = this.en(c.x, c.y); this.s.fx.chispas(x, y, 5, ['#ffc53d', '#ffffff'], 220 * this.e, 5); } } this.pescados = this.pescados.filter(c => !c.ya && c.y > this.cam - 50);
    }
    brincaDe(t) {
      const p = this.p, alto = this.si('resorte') || t.brinca; p.y = t.y; p.vy = SALTO * (alto ? 1.42 : 1); p.piso = this.reloj; this.pisada = t; t.hunde = this.reloj; this.suena('n-salto', alto ? .75 : .35, alto ? .75 : azar(.95, 1.1), 60); const [x, y] = this.en(p.x, t.y); if (alto) this.s.fx.onda(x, y, 70 * this.e); if (!NOCHE.includes(this.mundo)) this.s.fx.polvo(x, y, 4, '#ffffff'); if (t.fragil) { t.cae = .01; this.suena('p-trampa', .6); }
      if (t.de && !t.visto) { t.visto = 1; this.s.fx.texto(x, y - 90 * this.e, `¡${Juegos.util.recorta(t.de, 14)}!`, ORO, 24 * this.u); this.suena('n-miau', .35, azar(1, 1.2), 1500); }
    }
    /** Se cayó: la red o la lechuza lo devuelven; si no, pierde una vida y sale otra vez sobre una nube. */
    cayo() {
      const p = this.p; if (this.si('red') || this.si('lechuza') || this.gana) { p.y = this.cam - 50; p.vy = SALTO * 1.7; this.suena('n-salto', .9, .6); const [x, y] = this.en(p.x, this.cam); this.s.fx.onda(x, y, 110 * this.e, '#7dff8a'); return; }
      if (this.v.golpes && !this.escudo) this.golpes++; this.escudo = 0; this.suena('n-cae', .9); this.s.fx.golpe(8); this.revisa(); const y = this.cam + this.H * .22; p.x = this.W / 2; p.y = y; p.vx = 0; p.vy = SALTO * .9; this.kO = 0; this.hasta.a_salvo = this.reloj + 3; this.pon1(p.x, y - 20, { k: 't3', w: 150 }); this.pon1(p.x, y + 90, { k: 't3', w: 120 });
    }
    /** Juega solo: busca la tabla más alta que alcanza y se aparta de lo que viene. */
    guia() {
      const p = this.p, W = this.W, techo = p.y + (p.vy > 0 ? p.vy * p.vy / (2 * G) : 0), t0 = Math.max(0, p.vy / G); let mejor = null, v = -1e9;
      if (this.vuela) { const c = this.pescados.find(c => c.y > p.y + 40); return c ? tope((c.x - p.x) / 60, -1, 1) : 0; }
      for (const t of this.tablas) { if (t.cae || t.y > techo - 6) continue; const cae = t0 + Math.sqrt(2 * Math.max(0, techo - t.y) / G), x = t.x + t.vx * cae, d = Math.max(0, Math.abs(x - p.x) - t.w * .3), sirve = d < this.v.velocidad * .82 * cae, n = t.y - (sirve ? 0 : 900 + d) - (t.fragil ? 70 : 0) + (t.brinca ? 60 : 0) - (this.rayoEn(t.x) ? 200 : 0) - (this.pisada === t ? 30 : 0); if (n > v) { v = n; mejor = x; } }
      if (mejor == null) return tope((W / 2 - p.x) / 60, -1, 1); let q = tope((mejor - p.x) / 26, -1, 1); for (const c of this.cosas) if (c.t > 0 && c.k !== 'rayo' && Math.abs(c.x - p.x) < 60 && c.y > p.y - 10 && c.y < p.y + 170 && Math.random() < .8) q = tope(q + (p.x >= c.x ? .7 : -.7), -1, 1); return q;
    }
    rayoEn(x) { return this.cosas.some(c => c.k === 'rayo' && c.t > 0 && Math.abs(c.x - x) < 60); }
    vive(c, dt) {
      c.t += dt; if (c.t < 0) return; const p = this.p, R = this.reloj;
      if (c.k === 'coco') { if (!c.ya) { c.ya = 1; c.y = this.cam + this.H + 40; } c.vy -= 620 * dt; c.y += Math.max(-560, c.vy) * dt; if (c.y < this.cam - 60) c.fin = 1; }
      else if (c.k === 'cuervo') { if (!c.ya) { c.ya = 1; c.y = this.cam + this.H * c.fila; this.suena('p-halcon', .5); } c.x += c.d * 235 * dt; c.y += (Math.sin(c.t * 5) * 90 + Math.max(0, p.vy) * .35) * dt; if (c.x < -80 || c.x > this.W + 80) c.fin = 1; }
      else if (c.k === 'abejas') { const d = Math.hypot(p.x - c.x, p.y + 40 - c.y) || 1, v = 175; c.x += (p.x - c.x) / d * v * dt + Math.sin(R * 7) * 70 * dt; c.y += (p.y + 40 - c.y) / d * v * dt + Math.max(0, this.cam + 60 - c.y); if (c.t > 10) c.fin = 1; }
      else if (c.k === 'rayo') { if (c.x == null) c.x = p.x; if (c.t > 1.1 && !c.ya) { c.ya = 1; this.suena('n-rayo', .8, azar(.9, 1.1)); this.s.fx.golpe(9); if (this.cuerpoYo(p.x, p.y, 82, { sube: true }).some((x, i, l) => i % 3 === 0 && Math.abs(x - c.x) < l[i + 2] + 22)) this.hiere(c.de); } if (c.t > 1.5) c.fin = 1; return; }
      const suyo = c.k === 'abejas' ? [c.x, c.y, 27] : this.cuerpo(c.k, c.x, c.y, c.k === 'coco' ? 48 : 66, { medio: true, sube: true, v: c.d > 0, giro: c.k === 'coco' ? c.t * c.giro : 0 });
      if (Math.abs(c.x - p.x) < 120 && this.chocan(this.cuerpoYo(p.x, p.y, 82, { sube: true }), suyo)) { if (this.seguro) { if (c.k !== 'abejas') { c.fin = 1; const [x, y] = this.en(c.x, c.y); this.s.fx.chispas(x, y, 10, ['#ffffff', '#9fe8ff'], 340 * this.e, 7); } } else { this.hiere(c.de); if (c.k !== 'abejas') c.fin = 1; } }
    }
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, i = this.fondo(), V = this.viaje, baja = 1 - Math.min(1, this.subidos / Math.max(200, this.total)); this.cubre(g, i, v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80, .15 + .8 * baja);
      // Nubes o estrellas que pasan: se nota que sube.
      for (let k = 0; k < 9; k++) { const z = .25 + (k % 3) * .18, alto = v.alto + 200 * u, y = v.y - 100 * u + (((k * 211 * u + this.cam * e * z) % alto) + alto) % alto, x = v.x + ((k * 167.3 * u + R * (6 + k) * u) % (v.ancho + 160 * u)) - 80 * u; if (NOCHE.includes(this.mundo)) { g.fillStyle = `rgba(255,255,255,${.3 + .5 * Math.abs(Math.sin(R * 2 + k))})`; g.beginPath(); g.arc(x, y, (1.5 + z * 3) * u, 0, 7); g.fill(); } else this.pon(g, this.mundo ? 't5' : 't3', x, y, 26 + z * 40, { al: .28 + z * .5, medio: true }); }
      if (this.X0 > C.x + 4) { for (const l of [0, 1]) { const x = l ? this.X0 + this.W * e : this.X0, d = g.createLinearGradient(x, 0, x + (l ? 1 : -1) * 90 * u, 0); d.addColorStop(0, 'rgba(20,8,12,0)'); d.addColorStop(1, 'rgba(20,8,12,.42)'); g.fillStyle = d; g.fillRect(l ? x : v.x - 40, v.y - 40, l ? v.x + v.ancho + 40 - x : x - v.x + 40, v.alto + 80); } }
      const hielo = this.si('hielo'); for (const t of this.tablas) { const [x, y] = this.en(t.x, t.y); if (y < v.y - 60 * u || y > v.y + v.alto + 60 * u) continue; const d = LAMINAS_CHAT.gato[hielo && !t.fragil && !t.brinca ? 'helada' : t.k], h = R - (t.hunde || -9), b = h < .28 ? Math.sin(h / .28 * 3.14) * 9 * e : 0, alto = t.w * 1.06 * d[3] / d[2]; if (t.oro) { const r = t.w * .75 * e, q = g.createRadialGradient(x, y + b, 4, x, y + b, r); q.addColorStop(0, 'rgba(255,205,80,.7)'); q.addColorStop(1, 'rgba(255,205,80,0)'); g.fillStyle = q; g.fillRect(x - r, y + b - r, r * 2, r * 2); } this.pon(g, hielo && !t.fragil && !t.brinca ? 'helada' : t.k, x, y + b + alto * .78 * e, alto, { giro: t.cae ? t.cae * 1.2 : 0, al: t.cae ? 1 - t.cae : 1 }); }
      for (const c of this.pescados) { const [x, y] = this.en(c.x, c.y); if (y > v.y && y < v.y + v.alto) this.pon(g, 'pez', x, y + Math.sin(R * 4 + c.y) * 4 * e, 30, { medio: true, giro: Math.sin(R * 3 + c.x) * .16 }); }
      if (this.si('red')) { const [x, y] = this.en(this.W / 2, this.cam + 20); for (let k = 0; k < Math.ceil(this.W / 200); k++) this.pon(g, 'red', this.X0 + (k + .5) * this.W * e / Math.ceil(this.W / 200), y + 26 * e, this.W / Math.ceil(this.W / 200) * .5, { al: Math.min(1, this.hasta.red - R) }); }
      for (const c of this.cosas) if (c.k === 'rayo' && c.t > 0) this.pintaRayo(g, c, v); if (V) this.rayas(g, v); this.pintaGato(g);
      for (const c of this.cosas) { if (c.t < 0 || c.k === 'rayo') continue; const [x, y] = this.en(c.x, c.y); if (c.k === 'coco') this.pon(g, 'coco', x, y, 48, { medio: true, giro: c.t * c.giro, cuerpo: 1 }); else if (c.k === 'cuervo') this.pon(g, 'cuervo', x, y, 66, { medio: true, v: c.d > 0, sy: 1 + Math.sin(c.t * 16) * .05, paso: c.t * 2.6, modo: 'vuela' }); else for (let k = 0; k < 3; k++) this.pon(g, 'abejas', x + Math.cos(R * 5 + k * 2.1) * 26 * e, y + Math.sin(R * 6 + k * 2.1) * 20 * e, 50, { medio: true, v: p.x > c.x, giro: Math.sin(R * 24 + k) * .06, paso: R * 7 + k * .3, modo: 'vuela' }); this.dice(g, L, c.de, x, y - 46 * e, 14, '#ff9d80'); }
      if (this.si('perro')) { const [x, y] = this.en(tope(p.x, 90, this.W - 90), this.perroY + 60); this.pon(g, 'perro', x, Math.min(y, v.y + v.alto - 20 * u) + 150 * e, 210, { giro: Math.sin(R * 6) * .04, paso: R * 2 }); }
      const K = this.carteles[0], ya = new Set([K && K.quien, V && V.de]); // cada nombre, una sola vez
      if (V && V.pide) { const [x, y0] = this.en(p.x, p.y), y = v.vertical ? K ? y0 + 120 * e : Math.max(C.y + 70 * u, y0 - 150 * e) : tope(y0 - 50 * e, C.y + 40 * u, C.y + C.h - 60 * u), c = V.baja ? '#ff9d80' : BIEN; const X = v.vertical ? x : x - 135 * e; rotulo(g, `${V.baja ? '\u2212' : '+'}${miles(V.pide)}`, X, y, 40 * u, c); if (V.de && !(K && K.quien === V.de)) rotulo(g, recorta(V.de, 14), X, y + 32 * u, 22 * u, CREMA); }
      for (const t of this.tablas) if (t.de && !ya.has(t.de)) { const [x, y] = this.en(t.x, t.y); if (y > C.y - 10 * u && y < C.y + C.h) { ya.add(t.de); this.dice(g, L, t.de, x, y + 13 * e, 15); } }
      const d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(20,10,12,.8)'); d.addColorStop(1, 'rgba(20,10,12,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u);
    }
    /** Rayas de velocidad: hacia abajo cuando sube y hacia arriba cuando cae. */
    rayas(g, v) {
      const u = this.u, q = this.viaje.baja ? -1 : 1, H = v.alto + 200 * u; g.lineCap = 'round'; for (let i = 0; i < 18; i++) { const z = (60 + i % 4 * 26) * u, y = v.y - 100 * u + ((((i * 173 * u + q * this.reloj * (900 + i % 5 * 160) * u) % H) + H) % H), x = v.x + v.ancho * ((i * .381 + .03) % 1); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = (2 + i % 3) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + z); g.stroke(); }
    }
    pintaRayo(g, c, v) {
      const [x] = this.en(c.x, 0), w = 46 * this.e, R = this.reloj; if (c.t < 1.1) { g.fillStyle = `rgba(255,220,70,${.12 + .14 * Math.abs(Math.sin(R * 16))})`; g.fillRect(x - w, v.y, w * 2, v.alto); this.pon(g, 'rayo', x, this.C.y + 46 * this.e, 74, { medio: true }); return; }
      const q = 1 - (c.t - 1.1) / .4; g.globalAlpha = q; g.lineCap = g.lineJoin = 'round'; for (const [c1, a] of [['rgba(255,226,90,.6)', 30], ['#ffffff', 11]]) { g.strokeStyle = c1; g.lineWidth = a * this.e; g.beginPath(); for (let i = 0; i <= 9; i++) g.lineTo(x + (i % 9 ? Math.sin(i * 7.7 + c.x + Math.floor(R * 24)) * 26 * this.e : 0), v.y + v.alto * i / 9); g.stroke(); } g.globalAlpha = 1;
    }
    pintaGato(g) {
      const p = this.p, e = this.e, R = this.reloj, [x, y] = this.en(p.x, p.y), piso = R - (p.piso || -9); let k, giro = 0, sx = 1, sy = 1, v = p.mira < 0, mueve = {}; const V = this.viaje; if (V && !this.gana) { this.pintaViaje(g, V, x, y); return; }
      if (this.gana) { this.yo(g, 'corona', x, y, 92); return; } if (this.kO > 0) { k = 'cabeza'; giro = R * 9; } else if (this.si('cohete')) { k = 'cohete'; v = false; giro = -.72 + Math.sin(R * 30) * .03; } else if (this.si('alas')) { k = 'alas'; giro = -.35 * p.mira; mueve = { paso: R * 2.5, modo: 'vuela' }; } else if (this.si('globo')) { k = 'globo'; giro = Math.sin(R * 3) * .12; v = false; } else if (this.si('burbuja')) { k = 'burbuja'; v = false; giro = Math.sin(R * 2) * .1; }
      else if (piso < .09) { k = 'listo'; sy = .8; sx = 1.15; } else if (p.vy > 240) { k = 'sube'; sy = 1.08; sx = .95; giro = tope(p.vx / 1100, -.3, .3); } else if (p.vy > -260) { k = 'cima'; giro = tope(p.vx / 900, -.3, .3); mueve = { paso: R * 1.3, modo: 'respira' }; } else { k = 'cae'; giro = tope(p.vx / 1100, -.25, .25); mueve = { paso: R * 2.4, modo: 'respira' }; }
      if (this.si('a_salvo') && this.kO <= 0 && Math.sin(R * 26) > .3) g.globalAlpha = .55; if (k === 'cohete') for (let i = 0; i < 3; i++) this.s.fx.p.length < 300 && this.s.fx.chispas(x, y + 14 * e, 1, ['#ffb43d', '#ff5a2d', '#fff1a8'], 260 * e, 8);
      this.yo(g, k, x, y - (k === 'burbuja' ? -14 * e : 0), 82, { v, giro, sx, sy, ...mueve }); g.globalAlpha = 1;
      if (this.escudo) { g.strokeStyle = 'rgba(125,227,255,.85)'; g.lineWidth = 3 * e; g.beginPath(); g.arc(x, y - 40 * e, 52 * e, 0, 7); g.stroke(); } if (this.si('lechuza')) { const a = R * 1.7; this.pon(g, 'lechuza', x + Math.cos(a) * 74 * e, y - (80 + Math.sin(a * 2) * 14) * e, 72, { medio: true, paso: R * 2.1, modo: 'vuela' }); } if (this.si('resorte')) this.pon(g, 'resorte', x, y + 14 * e, 30, { sy: .7 + Math.abs(tope(p.vy / 900, -1, 1)) * .5 });
    }
    /** Subiendo va en lo que le regalaron; cayendo da vueltas con lo que le tiraron. */
    pintaViaje(g, V, x, y) {
      const e = this.e, R = this.reloj, brillo = (c, n) => { const r = n * e, q = g.createRadialGradient(x, y - 40 * e, 4, x, y - 40 * e, r); q.addColorStop(0, c + ',.75)'); q.addColorStop(1, c + ',0)'); g.fillStyle = q; g.fillRect(x - r, y - 40 * e - r, r * 2, r * 2); };
      if (V.baja) { const a = R * 7; brillo('rgba(255,110,80', 100); this.yo(g, Math.floor(R * 5) % 2 ? 'cae' : 'cabeza', x, y, 96, { giro: a }); const d = this.o.dibujos[V.k]; if (d) this.pon(g, d, x + Math.cos(a) * 66 * e, y - 40 * e + Math.sin(a) * 66 * e, V.k === 'perro' ? 74 : 50, { medio: true, giro: a }); return; }
      brillo(V.k === 'corona' ? 'rgba(255,205,80' : 'rgba(150,255,170', V.k === 'corona' ? 150 : 105); const w = Math.sin(R * 16);
      if (V.k === 'nave') this.yo(g, 'cohete', x, y, 96, { giro: -.72 + Math.sin(R * 30) * .03 }); else if (V.k === 'globo') this.yo(g, 'globo', x, y, 96, { giro: Math.sin(R * 3) * .12 }); else if (V.k === 'pez' || V.k === 'corona') { this.yo(g, 'alas', x, y, 96, { giro: -.3, sy: 1 + w * .09 }); if (V.k === 'corona') this.pon(g, 'corona', x, y - 96 * e, 40, { medio: true, giro: w * .06 }); }
      else { this.pon(g, 'resorte', x, y + 34 * e, 46, { sy: 1 + w * .25 }); this.yo(g, 'sube', x, y, 96, { sy: 1.08 + w * .03, sx: .96 }); }
    }
  }
  const O = {
    clave: 'brincos', fondos: 'gato', ref: 'sienta', renglones: true, sube: true, columnas: ['SUBIR', 'BAJAR'], rotulo: 'METROS QUE SUBIÓ', unidad: ['metro', 'metros'], simple: 'coco', simpleBien: 'tabla', poco: 5, tituloMio: 'Subirlo o bajarlo', premioIcono: 'corona',
    mundos: [{ clave: 'cielo', nombre: 'Cielo de la mañana', pide: 1 }, { clave: 'ocaso', nombre: 'Islas del atardecer', pide: 1.5 }, { clave: 'luna', nombre: 'La luna', pide: 2 }, { clave: 'dulce', nombre: 'Mundo de dulce', pide: 2.5 }, { clave: 'aurora', nombre: 'Cielo de la aurora', pide: 3 }],
    eventos: EVENTOS, bien: ['tabla', 'pez', 'globo', 'nave', 'corona'], dibujos: { tabla: 'resorte', pez: 'pez', globo: 'rojo', nave: 'nave', corona: 'corona', coco: 'coco', cuervo: 'cuervo', viento: 'viento', rayo: 'rayo', perro: 'perro' }, dura: { resorte: 8, hielo: 8, globo: 5, burbuja: 10, viento: 10, red: 15, reves: 15, alas: 10, abejas: 10, cohete: 5, lechuza: 14, perro: 14 },
    opciones: [[1, 'Subir al gato'], [2, 'Bajar al gato']], si: /^(1|ayuda|ayudo|salta|sube|subir)$/, no: /^(2|coco|cocos|trampa|baja|bajar)$/, logro: t => `¡Conquistó: ${t.nombre}!`, dica: 'Salta solo. Arrastra para llevarlo tú',
    mando: 'El gato salta solo: tú lo llevas a los lados con el dedo. En computadora, con las flechas.', ajustes: [['meta', 'Cuánto hay que subir', n => `${miles(n)} metros`], ['golpes', 'Vuelve hasta abajo con', n => n ? `${n} ${n === 1 ? 'caída o golpe' : 'caídas o golpes'}` : 'ninguna, sale en una nube y sigue'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['corona', 'Cómo se gana', 'Llega a la meta de metros. Los regalos de subir lo lanzan hacia arriba; los de bajar lo tumban esos mismos metros.'], ['sienta', 'Si se cae', v.golpes ? `Sale en una nube y sigue. Con ${v.golpes} ${v.golpes === 1 ? 'caída o golpe' : 'caídas o golpes'} empieza desde abajo.` : 'Sale en una nube y sigue. Nunca empieza desde abajo.'], ['cojin', 'Escribe 1 o 2', 'Con 1 le ponen un cojín para saltar más alto y sus regalos lo suben; con 2 le tiran un coco y sus regalos lo bajan.']],
  };
  Juegos.registrar('brincos', {
    titulo: 'Gato saltarín', musica: 'gato', Juego: Brincos, pixeles: 9e5, icono: iconos('brincos'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, sube: true, formas: { tabla: 'Sube: resorte', pez: 'Sube: alas de pez', globo: 'Sube: globo', nave: 'Sube: cohete', corona: 'Sube: corona', coco: 'Baja: coco', cuervo: 'Baja: cuervo', viento: 'Baja: viento', rayo: 'Baja: rayo', perro: 'Baja: perro gigante' }, dibujos: O.dibujos,
      premios: [['tabla', 1, 5], ['coco', 1, 5], ['pez', 10, 30], ['cuervo', 10, 30], ['globo', 30, 100], ['viento', 30, 100], ['nave', 100, 300], ['rayo', 100, 300], ['corona', 500, 999], ['perro', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'metros' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Metros por subir', v: 1000, min: 20, max: 1000000, unidad: 'metros' }, { k: 'golpes', nombre: 'Caídas o golpes para volver hasta abajo', v: 0, min: 0, max: 100, unidad: 'veces (0, nunca)' }, { k: 'velocidad', nombre: 'Rapidez hacia los lados', v: 340, min: 150, max: 700, unidad: 'normal: 340' }, { k: 'tabla', nombre: 'Ancho de las tablas', v: 96, min: 50, max: 180, unidad: 'normal: 96' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
