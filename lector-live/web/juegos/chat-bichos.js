'use strict';
/* Noche de bichos: visto desde arriba, Lucía camina por un campo sin fin y los bichos salen por todos lados. Al vencerlos junta gemas, sube de nivel y elige un poder. El chat los espanta o manda más. */
(() => {
  const { tope, azar, rotulo, recorta } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat, TAU = Math.PI * 2;
  const EVENTOS = tabla([
    ['botas', 'botas', 'Botas veloces', 'Corre mucho más durante 8 segundos.', 5, 1], ['miel', 'miel', 'Miel pegajosa', 'Camina lento durante 8 segundos.', 5],
    ['gemas', 'gema', 'Lluvia de gemas', 'Doce gemas para subir de nivel.', 10, 1], ['noche', 'mareo', 'Se apaga la linterna', 'Casi no se ve durante 10 segundos.', 10],
    ['iman', 'iman', 'Imán gigante', 'Atrae todas las gemas que hay regadas.', 20, 1], ['cerco', 'hormiga', 'Cerco de hormigas', 'La rodean 14 hormigas.', 20],
    ['corazon', 'corazon', 'Escudo', 'Aguanta el próximo golpe y recupera una vida.', 30, 1], ['nube', 'mosquito', 'Nube de mosquitos', 'Doce mosquitos muy rápidos.', 30],
    ['hielo', 'hielo', 'Todo congelado', 'Los bichos se congelan 6 segundos.', 50, 1], ['prisa', 'cucaracha', 'Bichos con prisa', 'Corren el doble durante 8 segundos.', 50],
    ['espadas', 'espada', 'Ocho espadas', 'Giran a su lado durante 12 segundos.', 99, 1], ['reves', 'hiere', 'Al revés', 'Izquierda es derecha durante 12 segundos.', 99],
    ['ranas', 'rana', 'Tres ranas', 'Se comen a los bichos durante 12 segundos.', 199, 1], ['colmena', 'colmena', 'Colmena', 'Suelta polillas hasta que la rompa.', 199],
    ['nivel', 'poder', 'Sube de nivel', 'Sube dos niveles de una vez.', 299, 1], ['alacranes', 'escorpion', 'Dos alacranes', 'Dos alacranes gigantes la persiguen.', 299],
    ['bomba', 'bomba', 'Bomba mata bichos', 'Acaba con todo lo que se ve.', 500, 1], ['reina', 'reina', 'Abeja reina', 'Una reina gigante con su enjambre.', 500],
  ]);
  /** hp, rapidez, radio, alto del dibujo, gema que suelta. `onda`: vuela haciendo eses. */
  const BICHOS = { hormiga: [1, 56, 15, 34, 1], cucaracha: [2, 64, 17, 40, 1], mosquito: [1, 86, 14, 44, 1, 1], arana: [4, 50, 20, 48, 2], escarabajo: [9, 34, 23, 56, 3], caracol: [12, 22, 22, 56, 3], polilla: [3, 72, 18, 52, 2, 1], ciempies: [7, 54, 23, 44, 3], escorpion: [60, 46, 46, 122, 12, 0, 1], reina: [80, 52, 44, 126, 14, 1, 1], colmena: [30, 0, 34, 92, 8, 0, 1] };
  const MUNDOS = [['hormiga', 'cucaracha', 'caracol', 'arana'], ['cucaracha', 'mosquito', 'arana', 'escarabajo'], ['polilla', 'ciempies', 'mosquito', 'escarabajo'], ['hormiga', 'cucaracha', 'escarabajo', 'arana'], ['polilla', 'arana', 'mosquito', 'caracol']];
  /** Los poderes que se eligen al subir de nivel. */
  const PODERES = { chispa: ['Chispa', 'Dispara sola'], espada: ['Espadas', 'Giran a su lado'], rayo: ['Rayo', 'Cae del cielo'], bumeran: ['Bumerán', 'Va y regresa'], fuego: ['Bola de fuego', 'Explota'], hielo: ['Hielo', 'Congela cerca'], ajo: ['Ajo', 'Daña cerca'], rana: ['Rana', 'Se los come'], iman: ['Imán', 'Atrae las gemas'], botas: ['Botas', 'Corre más'], escudo: ['Escudo', 'Aguanta un golpe'] }, TOPE = 5;
  class Bichos extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    midio(C) { this.e = Math.sqrt(C.w * C.h / (390 * 560)) * .94; const v = this.s.vista; this.cx = C.x + C.w / 2; this.cy = C.y + C.h * (v.vertical ? .52 : .56); this.mw = v.ancho / 2 / this.e; this.mh = v.alto / 2 / this.e; }
    en(x, y) { return [this.cx + (x - this.cam.x) * this.e, this.cy + (y - this.cam.y) * this.e]; }
    prepara(n, g) {
      this.faltan = n; this.golpes = g ? g.golpes || 0 : 0; this.lote = Math.max(1, Math.round(this.base / 380)); if (g && g.poderes) { this.nivel = g.nivel || 1; this.exp = g.exp || 0; this.poderes = Object.fromEntries(Object.entries(g.poderes).filter(([k, n]) => PODERES[k] && n > 0)); if (!this.poderes.chispa) this.poderes.chispa = 1; } else if (!this.poderes || this.nuevo !== false) { this.nivel = 1; this.exp = 0; this.poderes = { chispa: 1 }; }
      this.nuevo = undefined; this.p = { x: 0, y: 0, vx: 0, vy: 0, mira: 1, t: 0, kO: 0, lanza: 0 }; this.cam = { x: 0, y: 0 }; this.plaga = []; this.balas = []; this.gemas = []; this.luces = []; this.espera = {}; this.escudo = 0; this.cartas = null; this.debe = 0; this.dura0 = 0; this.jefe = 45; this.sale = 0; this.rumbo = { x: 1, y: 0 }; this.ranas = []; if (this.v.nivel) while (this.nivel < this.v.nivel) { this.nivel++; this.toma(alAzar(this.baraja())); }
      for (let i = 0; i < 16; i++) this.brota();
    }
    /** Al pasar de escenario conserva lo que ganó; al empezar de nuevo, no. */
    sigue() { this.golpes = 0; this.nuevo = false; super.sigue(); }
    escenario(k) { this.golpes = 0; this.nuevo = false; super.escenario(k); this.nuevo = undefined; }
    guardaMio() { return { golpes: this.golpes, nivel: this.nivel, exp: Math.round(this.exp), poderes: { ...this.poderes } }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get pide() { return 2 + this.nivel * 4; }
    lleva() { return [`Nivel ${this.nivel}`, this.victorias]; }
    get seguro() { return this.si('a_salvo') || this.gana > 0; }
    tiene(k) { return this.poderes[k] || 0; }

    // ---------- Los bichos ----------
    /** Sale por cualquier lado, justo donde ya no se ve. */
    orilla(mas = 50) { const a = azar(0, TAU), r = Math.hypot(this.mw, this.mh) + mas, x = Math.cos(a) * r, y = Math.sin(a) * r; return [this.p.x + tope(x, -this.mw - mas, this.mw + mas), this.p.y + tope(y, -this.mh - mas, this.mh + mas)]; }
    brota(k = alAzar(MUNDOS[this.mundo].slice(0, 2 + Math.min(2, Math.floor(this.dura0 / 25) + this.vuelta))), o = {}) {
      if (this.plaga.length > 74) return null; const d = BICHOS[k], [x, y] = this.orilla(azar(20, 90)), fuerza = d[6] ? 1 + this.nivel * .22 : 1 + (this.nivel - 1) * .11 + this.duro * .3 + this.vuelta * .6; const b = { k, x, y, hp: d[0] * fuerza, r: d[2], v: d[1] * azar(.88, 1.12), t: azar(0, 9), d: 1, frio: 0, jefe: !!d[6], ...o }; b.todo = b.hp; this.plaga.push(b); return b;
    }
    hiereA(b, n, de, x, y) { if (b.fin) return; b.hp -= n; b.dio = this.reloj; if (x != null && !b.jefe) { const d = Math.hypot(b.x - x, b.y - y) || 1; b.x += (b.x - x) / d * 9; b.y += (b.y - y) / d * 9; } if (b.hp <= 0) this.muere(b, de); }
    muere(b, regalo) {
      b.fin = 1; const [x, y] = this.en(b.x, b.y), e = this.e; this.s.fx.chispas(x, y, b.jefe ? 26 : 5, ['#c8ff6a', '#ffffff', '#ffc53d'], (b.jefe ? 520 : 240) * e, b.jefe ? 10 : 6); this.suena(`golpe${1 + Math.floor(Math.random() * 6)}`, b.jefe ? .7 : .22, b.jefe ? .8 : azar(1.2, 1.6), 70); const g = BICHOS[b.k][4]; if (this.gemas.length < 90) this.gemas.push({ x: b.x, y: b.y, n: g, t: 0 }); else alAzar(this.gemas).n += g;
      if (b.jefe) { this.s.fx.golpe(12); this.s.fx.onda(x, y, 160 * e); if (b.k !== 'colmena') this.cartel('', b.k === 'reina' ? '¡Venció a la reina!' : '¡Venció al alacrán!', BIEN, b.k); }
      if (!regalo && !this.gana) { const n = Math.min(Math.ceil(this.faltan), this.lote * (b.jefe ? 10 : 1)); this.faltan -= n; this.puntos += n; }
    }
    /** Acaba con los que se ven, hasta `n`, empezando por los más cercanos. */
    limpia(n, regalo, lejos = 1e9) { const p = this.p, l = this.plaga.filter(b => !b.fin && Math.abs(b.x - p.x) < this.mw + 40 && Math.abs(b.y - p.y) < this.mh + 40 && Math.hypot(b.x - p.x, b.y - p.y) < lejos).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, n); for (const b of l) if (b.jefe) this.hiereA(b, b.todo * .6, regalo); else this.muere(b, regalo); return l.length; }

    // ---------- Lo que manda el chat ----------
    apoya(b, q) { if (b === 0) { for (let i = 0; i < 3; i++) this.gema(2, 90); this.s.avisa(`${q} le dejó gemas`); } else { const x = this.brota(undefined, { de: q }); if (x) { const a = azar(0, TAU); x.x = this.p.x + Math.cos(a) * 210; x.y = this.p.y + Math.sin(a) * 210; } this.s.avisa(`${q} soltó un bicho`); } }
    gema(n, r) { const a = azar(0, TAU), d = azar(.35, 1) * r; this.gemas.push({ x: this.p.x + Math.cos(a) * d, y: this.p.y + Math.sin(a) * d, n, t: 0, cae: 1 }); }
    quita(k, n, quien, callado) {
      this.faltan = Math.max(0, this.faltan - n); if (callado) { this.gema(1, 80); this.limpia(1, 1); return; } const [x, y] = this.en(this.p.x, this.p.y);
      if (k === 'gema') { for (let i = 0; i < 4; i++) this.gema(2, 110); this.limpia(3, 1); } else if (k === 'rana') { this.durar('ranas', 6); this.limpia(6, 1); } else if (k === 'bomba') { this.limpia(20, 1, 260); this.boom(this.p.x, this.p.y, 230); } else if (k === 'aerosol') { this.limpia(60, 1); this.luces.push({ k: 'nube', x: this.p.x, y: this.p.y, r: 420, t: 0, dura: 1.6 }); this.suena('n-ola', .8, 1.2); } else { this.limpia(80, 1); this.asciende(1); this.s.fx.confeti(this.s.vista, 70); this.s.fx.golpe(8); this.suena('gong', .6); }
      this.s.fx.onda(x, y, 150 * this.e, '#7dff8a'); if (quien) this.nombre = { t: quien, v: 0 };
    }
    /** Estorba: más bichos por vencer, y salen con el nombre de quien los mandó. */
    premio(k, n, quien, callado) { this.faltan += n; if (callado) { this.brota('hormiga'); return; } if (k === 'escorpion' || k === 'reina') { if (this.plaga.filter(b => b.jefe).length < 4) this['ev_' + (k === 'reina' ? 'reina' : 'alacran')](quien); return; } const m = { hormiga: 3, mosquito: 7, arana: 9 }[k] || 3; for (let i = 0; i < m; i++) this.brota(k, i ? {} : { de: quien }); }
    ev_gemas() { for (let i = 0; i < 12; i++) this.gema(2, 170); this.suena('n-brilla', .6); }
    ev_iman() { for (const g of this.gemas) g.va = 1; this.suena('n-brilla', .6, .8); }
    ev_noche() { this.suena('n-lodo', .6, .7); }
    ev_miel() { this.suena('n-lodo', .6); }
    ev_cerco(de) { const r = Math.min(this.mw, this.mh) * .95; for (let i = 0; i < 14; i++) this.brota('hormiga', { x: this.p.x + Math.cos(i / 14 * TAU) * r, y: this.p.y + Math.sin(i / 14 * TAU) * r, de: i ? '' : de, t: 0 }); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = 1; }
    ev_nube(de) { for (let i = 0; i < 12; i++) this.brota('mosquito', { de: i ? '' : de }); this.suena('n-brilla', .3, .5); }
    ev_hielo() { this.suena('n-agua', .7, 1.4); }
    ev_prisa() { this.suena('n-zombi', .5, 1.4); }
    ev_colmena(de) { const a = azar(0, TAU); this.brota('colmena', { x: this.p.x + Math.cos(a) * 190, y: this.p.y + Math.sin(a) * 190, de }); }
    ev_nivel() { this.asciende(2); }
    ev_alacran(de) { this.brota('escorpion', { de }); this.suena('n-zombi', .8, .7); this.s.fx.golpe(9); }
    ev_alacranes(de) { this.ev_alacran(de); this.brota('escorpion'); }
    ev_bomba() { this.limpia(99, 1); this.boom(this.p.x, this.p.y, 420); }
    ev_reina(de) { this.brota('reina', { de }); for (let i = 0; i < 7; i++) this.brota('polilla'); this.suena('n-zombi', .8, 1.1); this.s.fx.golpe(9); }
    boom(x, y, r) { const [X, Y] = this.en(x, y); this.luces.push({ k: 'boom', x, y, r, t: 0, dura: .45 }); this.s.fx.chispas(X, Y, 18, ['#ff5a2d', '#ffb43d', '#fff1a8'], 480 * this.e, 9); if (r > 100) { this.s.fx.golpe(9); this.suena('p-revienta', .7, .7); } }
    hiere(de) {
      const p = this.p; if (this.seguro || p.kO > 0) return; const [x, y] = this.en(p.x, p.y - 30); for (const b of this.plaga) { const d = Math.hypot(b.x - p.x, b.y - p.y) || 1; if (d < 130 && !b.jefe) { b.x += (b.x - p.x) / d * 70; b.y += (b.y - p.y) / d * 70; } }
      if (this.escudo) { this.escudo = 0; this.espera.escudo = 0; this.hasta.a_salvo = this.reloj + 1.6; this.suena('n-poder', .6); this.s.fx.onda(x, y, 110 * this.e, '#7de3ff'); return; }
      if (this.v.golpes) this.golpes++; p.kO = .55; this.hasta.a_salvo = this.reloj + 2.4; this.exp = Math.max(0, this.exp - this.pide * .15); this.suena('n-cae', .7, 1.2); this.s.fx.golpe(11); this.s.fx.chispas(x, y, 14, ['#ff5a4d', '#ffe38f', '#ffffff'], 380 * this.e, 8); if (de) this.s.avisa(`${de} le pegó a Lucía`);
      if (this.v.golpes && this.golpes >= this.v.golpes) { this.cartel('', 'Sin vidas: empieza la noche otra vez', MAL, 'mareo'); const n = Math.max(this.faltan, this.base); this.golpes = 0; this.nuevo = undefined; this.poderes = null; this.prepara(n, null); this.p.kO = 1.6; this.hasta.a_salvo = this.reloj + 4; }
    }
    termina() { for (const b of this.plaga) this.muere(b, 1); for (const g of this.gemas) g.va = 1; this.cartas = null; this.p.kO = 0; }

    // ---------- Subir de nivel ----------
    baraja() { return Object.keys(PODERES).filter(k => this.tiene(k) < TOPE); }
    toma(k) { if (k) this.poderes[k] = this.tiene(k) + 1; }
    asciende(n) { this.nivel += n; this.debe += n; const [x, y] = this.en(this.p.x, this.p.y); this.s.fx.onda(x, y, 170 * this.e, '#ffc53d'); this.s.fx.chispas(x, y - 30 * this.e, 20, ['#ffc53d', '#fff1a8', '#7dff8a'], 460 * this.e, 8); this.suena('voz-nivel', .8, 1, 2500); this.suena('n-poder', .6, 1.1, 200); this.brillo = this.reloj; }
    reparte() { const l = this.baraja().sort(() => Math.random() - .5).slice(0, 3); this.debe--; if (!l.length) { this.limpia(99); this.boom(this.p.x, this.p.y, 380); return; } this.cartas = { l, t: 0 }; }
    /** Dónde va cada carta: abajo, donde llega el pulgar y no se tapa a Lucía. */
    get naipes() { const v = this.s.vista, C = this.C, u = this.u, n = this.cartas ? this.cartas.l.length : 0, w = Math.min(116 * u, (v.ancho - 32 * u) / 3), h = (this.bajo ? 86 : 122) * u, y = C.y + C.h - h - (this.bajo ? 30 : 44) * u; return Array.from({ length: n }, (_, i) => ({ x: v.x + v.ancho / 2 + (i - (n - 1) / 2) * (w + 7 * u) - w / 2, y, w, h })); }
    elige(i) { const k = this.cartas && this.cartas.l[i]; if (!k) return; this.toma(k); const c = this.naipes[i]; this.s.fx.chispas(c.x + c.w / 2, c.y + c.h / 2, 16, ['#ffc53d', '#ffffff'], 380 * this.u, 7); this.cartas = null; this.suena('n-brilla', .6); this.cartel('', `${PODERES[k][0]}, nivel ${this.poderes[k]}`, BIEN, k); }
    toque(q) { const i = this.naipes.findIndex(c => q.x > c.x && q.x < c.x + c.w && q.y > c.y && q.y < c.y + c.h); if (i >= 0) this.elige(i); }

    // ---------- Cada instante ----------
    juega(dt) {
      const p = this.p, R = this.reloj, V = this.v; if (!this.cartas && this.debe > 0 && !this.gana) this.reparte();
      // Con las cartas en la mesa todo va en cámara lenta. Si nadie elige, se elige sola.
      if (this.cartas) { this.cartas.t += dt; if (this.cartas.t > (this.solo ? 1.5 : V.elegir)) this.elige(Math.floor(Math.random() * this.cartas.l.length)); else dt *= .12; }
      this.dura0 += dt; p.t += dt; p.pasos = (p.pasos || 0) + Math.hypot(p.vx, p.vy) * dt / 84; p.kO = Math.max(0, p.kO - dt); p.lanza = Math.max(0, p.lanza - dt); if (this.nombre && (this.nombre.v += dt) > 2.4) this.nombre = null;
      let x = 0, y = 0; if (p.kO <= 0 && !this.gana) { const m = this.mando; if (m) { x = m.x * m.m; y = m.y * m.m; if (this.si('reves')) { x = -x; y = -y; } } else if (this.solo) [x, y] = this.guia(dt); }
      const v = V.velocidad * (1 + this.tiene('botas') * .11) * (this.si('botas') ? 1.6 : 1) * (this.si('miel') ? .45 : 1); p.vx += (x * v - p.vx) * Math.min(1, dt * 12); p.vy += (y * v - p.vy) * Math.min(1, dt * 12); p.x += p.vx * dt; p.y += p.vy * dt; if (Math.abs(x) > .12) p.mira = Math.sign(x); if (x || y) this.rumbo = { x, y };
      this.cam.x += (p.x - this.cam.x) * Math.min(1, dt * 8); this.cam.y += (p.y - 26 - this.cam.y) * Math.min(1, dt * 8);
      if (!this.gana) { this.pelea(dt); const meta = Math.min(20 + this.dura0 / 4 + this.nivel * 1.6, V.bichos); if ((this.sale -= dt) <= 0) { this.sale = .22; for (let i = 0; i < 2 && this.plaga.length < meta; i++) this.brota(); } if ((this.jefe -= dt) <= 0) { this.jefe = 60; this.ev_alacran(''); } }
      this.camina(dt); this.vuelan(dt); this.recoge(dt); for (const l of this.luces) l.t += dt; this.luces = this.luces.filter(l => l.t < l.dura);
    }
    /** El cuerpo del bicho tal como se ve: los que vuelan van más arriba que su sombra. */
    bulto(b) { const B = BICHOS[b.k]; return this.cuerpo(b.k, b.x, b.y + (B[5] ? -12 : 5), B[3], { v: b.d < 0 }); }
    camina(dt) {
      const p = this.p, R = this.reloj, quieto = this.si('hielo'), prisa = this.si('prisa') ? 2 : 1, l = this.plaga, W = this.mw + 170, H = this.mh + 170;
      for (const b of l) {
        b.t += dt; b.frio = Math.max(0, b.frio - dt); const X = p.x - b.x, Y = p.y - b.y, d = Math.hypot(X, Y) || 1; if (Math.abs(X) > 6) b.d = Math.sign(X); if (quieto) continue;
        if (b.k === 'colmena') { if ((b.saca = (b.saca || 1) - dt) <= 0) { b.saca = 1.1; const q = this.brota('polilla'); if (q) { q.x = b.x; q.y = b.y; } } } else { const v = b.v * prisa * (b.frio > 0 ? .3 : 1) * (this.gana ? 0 : 1), o = BICHOS[b.k][5] ? Math.sin(b.t * 4) * .8 : 0; b.x += (X / d - Y / d * o) * v * dt; b.y += (Y / d + X / d * o) * v * dt; }
        // El que se quedó muy atrás vuelve a salir por otro lado.
        if (!b.jefe && (Math.abs(X) > W || Math.abs(Y) > H)) [b.x, b.y] = this.orilla(30); if (!this.gana && p.kO <= 0 && Math.abs(Y) < (b.jefe ? 46 : 30) && Math.abs(X) < b.r + 60 && this.chocan(this.cuerpoYo(p.x, p.y + 6, 74), this.bulto(b))) this.hiere(b.de);
      }
      // No se amontonan: cada uno empuja a su vecino.
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], x = b.x - a.x, y = b.y - a.y, m = (a.r + b.r) * .82; if (Math.abs(x) > m || Math.abs(y) > m) continue; const d = Math.hypot(x, y) || 1; if (d < m) { const f = (m - d) / d * .5 * Math.min(1, dt * 9); if (!a.jefe) { a.x -= x * f; a.y -= y * f; } if (!b.jefe) { b.x += x * f; b.y += y * f; } } }
      this.plaga = l.filter(b => !b.fin);
    }
    cerca(x, y, lejos = 330, no) { let r = null, n = lejos; for (const b of this.plaga) { if (b.fin || no && no.includes(b)) continue; const d = Math.hypot(b.x - x, b.y - y) - b.r; if (d < n) { n = d; r = b; } } return r; }
    /** ¿Ya toca este poder? */
    toca(k, cada, dt) { if ((this.espera[k] = (this.espera[k] ?? cada * .4) - dt) > 0) return false; this.espera[k] = cada; return true; }
    pelea(dt) {
      const p = this.p, R = this.reloj; if (p.kO > .3) return; let n = this.tiene('chispa');
      if (this.toca('chispa', .6 - n * .06, dt)) { const ya = []; for (let i = 0; i < 1 + Math.floor(n / 2); i++) { const b = this.cerca(p.x, p.y, 320, ya); if (!b) break; ya.push(b); const d = Math.hypot(b.x - p.x, b.y - p.y) || 1; this.balas.push({ k: 'chispa', x: p.x, y: p.y - 14, vx: (b.x - p.x) / d * 430, vy: (b.y - p.y) / d * 430, t: 0, n: 1 + n * .7, r: 14, pasa: n > 3 ? 2 : 1, ya: [] }); p.lanza = .2; if (Math.abs(b.x - p.x) > 8 && Math.abs(p.vx) < 30) p.mira = Math.sign(b.x - p.x); } if (ya.length) this.suena('laser', .12, 1.7, 160); }
      n = this.si('espadas') ? Math.max(5, this.tiene('espada')) : this.tiene('espada'); this.hojas2 = n ? this.si('espadas') ? 8 : 1 + n : 0; if (n) { const r = this.radioE = 66 + n * 5; for (let i = 0; i < this.hojas2; i++) { const a = R * 3.3 + i / this.hojas2 * TAU, x = p.x + Math.cos(a) * r, y = p.y - 12 + Math.sin(a) * r * .9; for (const b of this.plaga) if (!b.fin && R - (b.corte || -9) > .34 && Math.hypot(b.x - x, b.y - y) < b.r + 48 && this.chocan([x, y, 16], this.bulto(b))) { b.corte = R; this.hiereA(b, 1.2 + n * .7, 0, p.x, p.y); } } }
      n = this.tiene('rayo'); if (n && this.toca('rayo', 2.7 - n * .25, dt)) { const l = this.plaga.filter(b => !b.fin && Math.abs(b.x - p.x) < this.mw && Math.abs(b.y - p.y) < this.mh * .8); for (let i = 0; i < n && l.length; i++) { const b = l.splice(Math.floor(Math.random() * l.length), 1)[0]; this.luces.push({ k: 'rayo', x: b.x, y: b.y, t: 0, dura: .32, s: azar(0, 9) }); this.hiereA(b, 5 + n * 2); } this.suena('n-rayo', .3, azar(1.1, 1.3), 300); }
      n = this.tiene('bumeran'); if (n && this.toca('bumeran', 2.3 - n * .2, dt)) for (let i = 0; i < (n > 2 ? 2 : 1); i++) { const b = this.cerca(p.x, p.y, 360), a = (b ? Math.atan2(b.y - p.y, b.x - p.x) : azar(0, TAU)) + i * Math.PI; this.balas.push({ k: 'bumeran', x: p.x, y: p.y - 14, a, t: 0, n: 2 + n, r: 24, ya: [] }); this.suena('aire2', .25, 1.2, 200); }
      n = this.tiene('fuego'); if (n && this.toca('fuego', 2.6 - n * .22, dt)) { const b = this.cerca(p.x, p.y, 340); if (b) { const d = Math.hypot(b.x - p.x, b.y - p.y) || 1; this.balas.push({ k: 'fuego', x: p.x, y: p.y - 14, vx: (b.x - p.x) / d * 300, vy: (b.y - p.y) / d * 300, t: 0, n: 3 + n * 1.6, r: 18, pasa: 1, explota: 58 + n * 10, ya: [] }); p.lanza = .2; } }
      n = this.tiene('hielo'); if (n && this.toca('hielo', 5 - n * .5, dt)) { const r = 120 + n * 18; this.luces.push({ k: 'frio', x: p.x, y: p.y, r, t: 0, dura: .55 }); for (const b of this.plaga) if (Math.hypot(b.x - p.x, b.y - p.y) < r) { b.frio = 2 + n * .4; this.hiereA(b, n); } this.suena('n-agua', .25, 1.5, 300); }
      n = this.tiene('ajo'); this.radioA = n ? 62 + n * 9 : 0; if (n && this.toca('ajo', .42, dt)) for (const b of this.plaga) if (Math.hypot(b.x - p.x, b.y - p.y) < this.radioA + b.r) this.hiereA(b, .5 + n * .35, 0, p.x, p.y);
      n = this.tiene('escudo'); if (n && !this.escudo && this.toca('escudo', 17 - n * 2, dt)) this.escudo = 1;
      const m = this.tiene('rana'), cuantas = this.si('ranas') ? 3 : m ? m > 2 ? 2 : 1 : 0; while (this.ranas.length < cuantas) this.ranas.push({ x: p.x, y: p.y, t: azar(0, 1), c: 0, d: 1 }); this.ranas.length = Math.min(this.ranas.length, cuantas);
      this.ranas.forEach((r, i) => { r.t += dt; const a = R * .5 + i * 2.1, X = p.x + Math.cos(a) * 58, Y = p.y + 14 + Math.sin(a) * 40; r.x += (X - r.x) * Math.min(1, dt * 4); r.y += (Y - r.y) * Math.min(1, dt * 4); if (r.come && (r.come.t += dt) > .24) r.come = null; if ((r.c -= dt) <= 0) { const b = this.cerca(r.x, r.y, 165); if (b) { r.c = Math.max(.3, .95 - m * .12); r.d = Math.sign(b.x - r.x) || 1; r.come = { x: b.x, y: b.y, t: 0 }; this.hiereA(b, 4 + m * 2); } else r.c = .2; } });
    }
    vuelan(dt) {
      const p = this.p; for (const b of this.balas) {
        b.t += dt; if (b.k === 'bumeran') { const k = b.t / 1.15, r = Math.sin(Math.min(1, k) * Math.PI) * 230; b.x = p.x + Math.cos(b.a + k * .7) * r; b.y = p.y - 14 + Math.sin(b.a + k * .7) * r; if (k >= 1) b.fin = 1; if (k > .5 && !b.vuelve) { b.vuelve = 1; b.ya = []; } } else { b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > 1.1) b.fin = 1; }
        if (!b.fin) for (const q of this.plaga) if (!q.fin && !b.ya.includes(q) && Math.hypot(q.x - b.x, q.y - 8 - b.y) < q.r + b.r + 36 && this.chocan([b.x, b.y, b.r * .85], this.bulto(q))) { b.ya.push(q); if (b.explota) { this.boom(q.x, q.y, b.explota); this.suena('p-revienta', .25, 1.2, 200); for (const z of this.plaga) if (Math.hypot(z.x - q.x, z.y - q.y) < b.explota + z.r) this.hiereA(z, b.n, 0, q.x, q.y); b.fin = 1; break; } this.hiereA(q, b.n, 0, b.x - (b.vx || 0) * .03, b.y - (b.vy || 0) * .03); if (b.pasa && b.ya.length >= b.pasa) { b.fin = 1; break; } }
      } this.balas = this.balas.filter(b => !b.fin); this.plaga = this.plaga.filter(b => !b.fin);
    }
    recoge(dt) { const p = this.p, r = 80 + this.tiene('iman') * 42; for (const g of this.gemas) { g.t += dt; const X = p.x - g.x, Y = p.y - 10 - g.y, d = Math.hypot(X, Y) || 1; if (g.t > 1 && d < 360) { g.x += X / d * 46 * dt; g.y += Y / d * 46 * dt; } if (g.va || d < r) { g.va = 1; const v = 260 + g.t * 90; g.x += X / d * Math.min(d, v * dt); g.y += Y / d * Math.min(d, v * dt); } if (d < 22) { g.fin = 1; this.suena('e-moneda', .16, azar(1.3, 1.7), 70); if (!this.gana) { this.exp += g.n; while (this.exp >= this.pide) { this.exp -= this.pide; this.asciende(1); } } } } this.gemas = this.gemas.filter(g => !g.fin); }
    /** Juega sola: prueba doce rumbos y toma el que la aleja de los bichos y la acerca a las gemas. */
    guia(dt) {
      if ((this.piensa = (this.piensa || 0) - dt) > 0) return [this.va.x, this.va.y]; this.piensa = .1; const p = this.p, cerca = this.plaga.filter(b => Math.abs(b.x - p.x) < 240 && Math.abs(b.y - p.y) < 240); let g = null, n = 420; for (const q of this.gemas) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (!q.va && d < n) { n = d; g = q; } }
      let mejor = -1e9, va = { x: 0, y: 0 }; for (let i = 0; i < 13; i++) { const a = i / 12 * TAU, x = i < 12 ? Math.cos(a) : 0, y = i < 12 ? Math.sin(a) : 0, X = p.x + x * 62, Y = p.y + y * 62; let s = i < 12 ? (x * this.rumbo.x + y * this.rumbo.y) * 5 : -4; for (const b of cerca) { const d = Math.max(1, Math.hypot(b.x - X, b.y - Y) - b.r), q = Math.max(0, 104 - d); s -= q * q / 330 * (b.jefe ? 2.4 : 1); } if (g) s -= Math.hypot(g.x - X, g.y - Y) * .3; if (s > mejor) { mejor = s; va = { x, y }; } } this.va = va; return [va.x, va.y];
    }

    // ---------- Dibujo ----------
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, i = this.fondo(), quieto = this.si('hielo');
      if (i) { const w = 660 * e, h = w * i.height / i.width, x0 = this.cx - this.cam.x * e, y0 = this.cy - this.cam.y * e, a = Math.floor((v.x - 40 - x0) / w), b = Math.floor((v.y - 40 - y0) / h); for (let y = b; y0 + y * h < v.y + v.alto + 40; y++) for (let x = a; x0 + x * w < v.x + v.ancho + 40; x++) g.drawImage(i, x0 + x * w, y0 + y * h, w + 1, h + 1); } else { g.fillStyle = '#12262b'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
      const [px, py] = this.en(p.x, p.y), halo = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 2, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }; halo(px, py - 20 * e, 190 * e, '255,214,120', this.si('noche') ? .16 : .3);
      if (this.radioA) { const r = this.radioA * e * (1 + Math.sin(R * 6) * .03); g.fillStyle = 'rgba(170,255,120,.13)'; g.strokeStyle = 'rgba(190,255,140,.5)'; g.lineWidth = 2.5 * e; g.beginPath(); g.ellipse(px, py, r, r * .92, 0, 0, 7); g.fill(); g.stroke(); }
      for (const l of this.luces) { const [x, y] = this.en(l.x, l.y), k = l.t / l.dura; if (l.k === 'frio') { g.strokeStyle = `rgba(150,230,255,${1 - k})`; g.fillStyle = `rgba(150,230,255,${.22 * (1 - k)})`; g.lineWidth = 7 * e * (1 - k) + 1; g.beginPath(); g.arc(x, y, l.r * e * Math.min(1, k * 1.8), 0, 7); g.fill(); g.stroke(); } else if (l.k === 'boom') halo(x, y, l.r * e * (.5 + k * .6), '255,150,50', .85 * (1 - k)); else if (l.k === 'nube') for (let i = 0; i < 12; i++) { const a = i * 2.4, r = l.r * k * (.3 + (i % 4) * .22); halo(x + Math.cos(a) * r * e, y + Math.sin(a) * r * e, 120 * e, '190,255,170', .5 * (1 - k)); } }
      for (const q of this.gemas) { const [x, y] = this.en(q.x, q.y); if (x < v.x - 20 || x > v.x + v.ancho + 20 || y < v.y - 20 || y > v.y + v.alto + 20) continue; this.pon(g, q.n > 2 ? 'gemaz' : 'gema', x, y + Math.sin(R * 4 + q.x) * 2.5 * e, q.n > 2 ? 27 : 21, { medio: true, sy: Math.min(1, q.t * 5 + .1) }); }
      // De arriba hacia abajo: el de más abajo queda delante.
      const l = [...this.plaga, ...this.ranas.map(r => ({ rana: r, y: r.y })), { yo: 1, y: p.y }].sort((a, b) => a.y - b.y); for (const b of l) if (b.yo) this.pintaLucia(g, px, py); else if (b.rana) this.pintaRana(g, b.rana); else this.pintaBicho(g, L, b, v, quieto);
      if (this.hojas2) for (let i = 0; i < this.hojas2; i++) { const a = R * 3.3 + i / this.hojas2 * TAU, x = px + Math.cos(a) * this.radioE * e, y = py - 12 * e + Math.sin(a) * this.radioE * .9 * e; halo(x, y, 24 * e, '190,225,255', .4); this.pon(g, 'espada', x, y, 44, { medio: true, giro: a + Math.PI / 2 + .5 }); }
      for (const b of this.balas) { const [x, y] = this.en(b.x, b.y); if (b.k === 'chispa') this.pon(g, 'chispa', x, y, 25, { medio: true, giro: Math.atan2(b.vy, b.vx) }); else if (b.k === 'fuego') { halo(x, y, 34 * e, '255,140,40', .5); this.pon(g, 'fuego', x, y, 38, { medio: true, giro: Math.atan2(b.vy, b.vx) + 2.36 }); } else this.pon(g, 'bumeran', x, y, 36, { medio: true, giro: b.t * 16 }); }
      this.oscuro(g, v, px, py); for (const q of this.luces) if (q.k === 'rayo') this.pintaRayo(g, q);
      if (this.nombre) { const k = this.nombre; g.globalAlpha = tope(Math.min(k.v * 6, (2.4 - k.v) * 2), 0, 1); if (!(this.carteles[0] && this.carteles[0].quien)) rotulo(g, recorta(k.t, 16), px, py - 104 * e, 19 * u, BIEN); g.globalAlpha = 1; }
      this.pintaPoderes(g, v); if (this.cartas) this.pintaCartas(g, v); const d = g.createLinearGradient(0, v.y, 0, C.y + 10 * u); d.addColorStop(0, 'rgba(10,8,20,.8)'); d.addColorStop(1, 'rgba(10,8,20,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 50 * u);
    }
    /** La luz de la linterna: alrededor de Lucía se ve bien y lejos se oscurece. */
    oscuro(g, v, x, y) { const noche = this.si('noche'), r = noche ? 175 * this.e : Math.max(v.ancho, v.alto) * .62, a = noche ? .93 : [.62, .6, .5, .5, .46][this.mundo], q = g.createRadialGradient(x, y - 20 * this.e, r * (noche ? .35 : .3), x, y - 20 * this.e, r); q.addColorStop(0, 'rgba(6,8,24,0)'); q.addColorStop(1, `rgba(6,8,24,${a})`); g.fillStyle = q; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
    pintaBicho(g, L, b, v, quieto) {
      const e = this.e, R = this.reloj, [x, y] = this.en(b.x, b.y), alto = BICHOS[b.k][3]; if (x < v.x - 90 * e || x > v.x + v.ancho + 90 * e || y < v.y - 60 * e || y > v.y + v.alto + 120 * e) return; const vuela = BICHOS[b.k][5], paso = quieto ? 0 : Math.sin(b.t * (6 + b.v * .13)), anda = this.vivo(b.k), dos = !anda && b.k !== 'colmena' && paso > 0 ? b.k + '2' : b.k, frio = quieto || b.frio > 0; this.sombra(g, x, y + 2 * e, b.r * 1.05, .36);
      if (R - (b.dio || -9) < .09) g.filter = 'brightness(2.2)'; this.pon(g, dos, x, y + (vuela ? -12 + paso * 4 : 5) * e, alto, { v: b.d < 0, giro: paso * (anda ? .03 : .07), sy: 1 + paso * (anda ? .015 : .04), paso: !anda || quieto ? null : b.t * (1 + b.v * .02) * (vuela ? 3 : 1), modo: vuela ? 'vuela' : b.k === 'ciempies' || b.k === 'caracol' ? 'nada' : 'anda', cuerpo: 1 }); g.filter = 'none'; if (frio) this.pon(g, 'hielo', x, y - alto * .35 * e, Math.min(40, alto * .6), { medio: true, al: .75 });
      if (b.jefe) { const a = 62 * e, Y = y - (alto + 10) * e; g.fillStyle = 'rgba(14,7,9,.75)'; g.fillRect(x - a / 2, Y, a, 6 * e); g.fillStyle = '#ff6a4d'; g.fillRect(x - a / 2, Y, a * tope(b.hp / b.todo, 0, 1), 6 * e); } this.dice(g, L, b.de, x, y - (alto + (b.jefe ? 24 : 12)) * e, 15, '#ff9d80');
    }
    pintaRana(g, r) { const e = this.e, [x, y] = this.en(r.x, r.y), salta = Math.abs(Math.sin(r.t * 6)) * 7; this.sombra(g, x, y, 17); if (r.come) { const [X, Y] = this.en(r.come.x, r.come.y), k = Math.sin(r.come.t / .24 * 3.14); g.strokeStyle = '#ff6f9c'; g.lineWidth = 6 * e; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + r.d * 14 * e, y - 24 * e); g.lineTo(x + (X - x) * k, y - 24 * e + (Y - 10 * e - y + 24 * e) * k); g.stroke(); } this.pon(g, 'rana', x, y - salta * e, 40, { v: r.d < 0, paso: r.t * 1.9 }); }
    pintaLucia(g, x, y) {
      const p = this.p, e = this.e, R = this.reloj, corre = Math.hypot(p.vx, p.vy), poder = R - (this.brillo || -9) < .7; this.sombra(g, x, y + 2 * e, 21, .42); let k = 'quieta', giro = 0, sy = 1, mueve = {};
      if (this.gana) { k = 'feliz'; sy = 1 + Math.sin(R * 9) * .04; } else if (p.kO > .6) k = 'mareo'; else if (p.kO > 0) k = 'hiere'; else if (poder) k = 'poder'; else if (this.si('botas') && corre > 40) { k = 'corre'; giro = Math.sin(p.t * 20) * .05; } else if (corre > 24) { const z = this.zancada(p.pasos, 'anda1', 'anda2', 'anda3'); k = z.k; mueve = z.o; giro = Math.sin(p.pasos * 12.57) * .03; } else if (p.lanza > 0) k = 'lanza'; else { sy = 1 + Math.sin(R * 3) * .012; mueve = { paso: R * .48, modo: 'respira' }; }
      if (this.si('a_salvo') && p.kO <= 0 && Math.sin(R * 26) > .3) g.globalAlpha = .5; this.yo(g, k, x, y + 6 * e, 74, { v: p.mira < 0, giro, sy, ...mueve }); g.globalAlpha = 1; if (this.escudo) this.pon(g, 'escudo', x, y - 30 * e, 98 + Math.sin(R * 4) * 3, { medio: true, al: .5 }); if (this.si('miel')) this.pon(g, 'miel', x + 28 * e, y + 8 * e, 26);
    }
    pintaRayo(g, l) { const [x, y] = this.en(l.x, l.y), v = this.s.vista, k = 1 - l.t / l.dura, e = this.e; g.globalAlpha = k; g.lineCap = g.lineJoin = 'round'; for (const [c, w] of [['rgba(255,226,90,.55)', 16], ['#ffffff', 5]]) { g.strokeStyle = c; g.lineWidth = w * e; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(x + (i % 8 ? Math.sin(i * 7.7 + l.s + Math.floor(this.reloj * 26)) * 20 * e : 0), v.y - 20 + (y - v.y + 20) * i / 8); g.stroke(); } g.globalAlpha = 1; }
    /** Abajo: cuánto falta para el otro nivel y los poderes que ya tiene. */
    pintaPoderes(g, v) {
      const u = this.u, C = this.C, l = Object.keys(this.poderes), t = (this.bajo ? 20 : 24) * u, w = Math.min(230 * u, v.ancho * .56), x = v.x + v.ancho / 2, y = C.y + C.h - 4 * u, h = 7 * u, caja = (X, Y, W, H, r) => { g.beginPath(); g.roundRect ? g.roundRect(X, Y, W, H, r) : g.rect(X, Y, W, H); g.fill(); }; g.fillStyle = 'rgba(10,6,16,.7)'; caja(x - w / 2 - 2 * u, y - h - 2 * u, w + 4 * u, h + 4 * u, 6 * u); g.fillStyle = '#6dff8c'; caja(x - w / 2, y - h, Math.max(h, w * tope(this.exp / this.pide, 0, 1)), h, 4 * u);
      if (this.cartas) return; const a = t + 6 * u, Y = y - h - 8 * u - t / 2, X = x - (l.length - 1) * a / 2; l.forEach((k, i) => { g.fillStyle = 'rgba(10,6,16,.62)'; caja(X + i * a - t / 2 - 2 * u, Y - t / 2 - 2 * u, t + 4 * u, t + 4 * u, 6 * u); this.icono(g, k, X + i * a, Y, t * .86); rotulo(g, String(this.poderes[k]), X + i * a + t * .42, Y + t * .34, 11 * u, ORO); });
    }
    icono(g, k, x, y, t) { const d = LAMINAS_CHAT.bichos[k]; this.pon(g, k, x, y, t * Math.min(1, d[3] / d[2]) / this.e, { medio: true }); }
    pintaCartas(g, v) {
      const u = this.u, c = this.cartas, l = this.naipes, bajo = this.bajo, entra = tope(c.t * 5, 0, 1); g.globalAlpha = entra; rotulo(g, '¡Nivel nuevo! Elige un poder', v.x + v.ancho / 2, l[0].y - 16 * u, (bajo ? 15 : 18) * u, ORO);
      l.forEach((q, i) => { const k = c.l[i], [nombre, hace] = PODERES[k], n = this.tiene(k), y = q.y + (1 - entra) * 30 * u, x = q.x + q.w / 2, cabe = (t, m) => Math.min(m, (q.w - 12 * u) / (t.length * .5)); g.fillStyle = n ? 'rgba(18,40,66,.95)' : 'rgba(52,30,74,.95)'; g.strokeStyle = n ? '#5fc6ff' : ORO; g.lineWidth = 2.5 * u; g.beginPath(); g.roundRect ? g.roundRect(q.x, y, q.w, q.h, 14 * u) : g.rect(q.x, y, q.w, q.h); g.fill(); g.stroke(); this.icono(g, k, x, y + (bajo ? 24 : 34) * u, (bajo ? 34 : 48) * u); rotulo(g, nombre, x, y + (bajo ? 49 : 72) * u, cabe(nombre, 16 * u), CREMA); g.font = `700 ${cabe(hace, 12 * u)}px Nunito, sans-serif`; g.fillStyle = '#e6dcef'; g.textAlign = 'center'; g.fillText(hace, x, y + (bajo ? 63 : 90) * u); rotulo(g, n ? `Nivel ${n + 1}` : 'Nuevo', x, y + (bajo ? 77 : 108) * u, 12 * u, n ? '#8fd8ff' : ORO); });
      const s = this.solo ? 1.5 : this.v.elegir, w = 120 * u, x = v.x + v.ancho / 2; g.fillStyle = 'rgba(10,6,16,.7)'; g.fillRect(x - w / 2, l[0].y + l[0].h + 6 * u, w, 4 * u); g.fillStyle = ORO; g.fillRect(x - w / 2, l[0].y + l[0].h + 6 * u, w * tope(1 - c.t / s, 0, 1), 4 * u); g.globalAlpha = 1;
    }
  }
  const O = {
    clave: 'bichos', ref: 'quieta', renglones: true, columnas: ['ESPANTAR', 'MÁS BICHOS'], unidad: ['bicho', 'bichos'], simple: 'hormiga', simpleBien: 'gema', poco: 5, tituloMio: 'Espantar o mandar bichos', premioIcono: 'trofeo', palanca: true,
    mundos: [{ clave: 'jardin', nombre: 'Jardín de noche', pide: 1 }, { clave: 'plaza', nombre: 'Plaza abandonada', pide: 1.5 }, { clave: 'panal', nombre: 'Panal gigante', pide: 2 }, { clave: 'desierto', nombre: 'Desierto de cactus', pide: 2.5 }, { clave: 'nieve', nombre: 'Bosque nevado', pide: 3 }],
    eventos: EVENTOS, bien: ['gema', 'rana', 'bomba', 'aerosol', 'cofre'], dibujos: { gema: 'gema', rana: 'rana', bomba: 'bomba', aerosol: 'aerosol', cofre: 'cofre', hormiga: 'hormiga', mosquito: 'mosquito', arana: 'arana', escorpion: 'escorpion', reina: 'reina' }, dura: { botas: 8, miel: 8, noche: 10, hielo: 6, prisa: 8, espadas: 12, reves: 12, ranas: 12 },
    opciones: [[1, 'Ayudar a Lucía'], [2, 'Soltar bichos']], si: /^(1|ayuda|ayudo|lucia|lucía|espanta)$/, no: /^(2|bicho|bichos|trampa|ataca)$/, logro: t => `¡Sobrevivió! ${t.nombre}`, dica: 'Juega sola. Arrastra para llevarla tú',
    mando: 'Arrastra el dedo como palanca para caminar; los poderes atacan solos. Al subir de nivel toca la carta que quieras. En computadora, con las flechas.', ajustes: [['meta', 'Bichos por vencer', n => miles(n)], ['golpes', 'Empieza la noche otra vez con', n => n ? `${n} ${n === 1 ? 'golpe' : 'golpes'}` : 'ninguno, se levanta y sigue'], ['elegir', 'Tiempo para elegir poder', n => `${n} segundos`], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['trofeo', 'Cómo se gana', 'Lucía vence a todos los bichos de la noche. Los poderes atacan solos; ella solo camina.'], ['gemaz', 'Subir de nivel', `Cada bicho deja una gema. Al llenar la barra verde salen tres cartas y se elige un poder; si nadie toca, a los ${v.elegir} segundos se elige sola. Cada poder llega a nivel ${TOPE}.`], ['quieta', 'Si la tocan', v.golpes ? `Pierde un poco de la barra verde. Con ${v.golpes} ${v.golpes === 1 ? 'golpe' : 'golpes'} empieza la noche otra vez, sin poderes.` : 'Pierde un poco de la barra verde, se levanta y sigue.'], ['cucaracha', 'Escribe 1 o 2', 'Con 1 le dejan gemas y sus regalos espantan bichos; con 2 le sueltan un bicho y sus regalos mandan más.']],
  };
  Juegos.registrar('bichos', {
    titulo: 'Noche de bichos', musica: 'bichos', Juego: Bichos, pixeles: 9e5, icono: iconos('bichos'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { gema: 'Espanta: gemas', rana: 'Espanta: ranas', bomba: 'Espanta: bomba', aerosol: 'Espanta: aerosol', cofre: 'Espanta: cofre y nivel', hormiga: 'Manda: hormigas', mosquito: 'Manda: mosquitos', arana: 'Manda: arañas', escorpion: 'Manda: alacrán gigante', reina: 'Manda: abeja reina' }, dibujos: O.dibujos,
      premios: [['gema', 1, 5], ['hormiga', 1, 5], ['rana', 10, 30], ['mosquito', 10, 30], ['bomba', 30, 100], ['arana', 30, 100], ['aerosol', 100, 300], ['escorpion', 100, 300], ['cofre', 500, 999], ['reina', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'bichos' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Bichos por vencer', v: 600, min: 20, max: 1000000, unidad: 'bichos' }, { k: 'golpes', nombre: 'Golpes para empezar la noche otra vez', v: 0, min: 0, max: 100, unidad: 'golpes (0, nunca)' }, { k: 'elegir', nombre: 'Tiempo para elegir poder', v: 6, min: 2, max: 30, unidad: 'segundos' }, { k: 'nivel', nombre: 'Nivel con el que empieza', v: 1, min: 1, max: 40, unidad: 'nivel' }, { k: 'velocidad', nombre: 'Rapidez de Lucía', v: 132, min: 80, max: 300, unidad: 'normal: 132' }, { k: 'bichos', nombre: 'Bichos a la vez, como mucho', v: 46, min: 10, max: 70, unidad: 'normal: 46' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
