'use strict';
/* Sube, gato: carrera en 3D por islas que suben alrededor de un árbol gigante. El chat lo sube o lo baja. Si se cae, vuelve a la isla más cercana. */
(() => {
  const { tope, azar, rotulo } = Juegos.util, { Base3D, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat, color = Mundo3D.color, vuelta = Base3D.vuelta, suave = x => { x = tope(x, 0, 1); return x * x * (3 - 2 * x); };
  // Metros y segundos. Cada isla es un piso; dan una vuelta completa cada 31.
  const G = 23, PASO = .2, SUBE = .95, LEJOS = 26, AFUERA = 9;
  const ruido = (i, n = 0) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
  const EVENTOS = tabla([
    ['resorte', 'resorte', 'Resortes', 'Salta de dos en dos durante 8 segundos.', 5, 1], ['hielo', 'hielo', 'Hielo', 'Todo resbala durante 8 segundos.', 5],
    ['nubes', 'nubes', 'Islas anchas', 'Las próximas ocho islas son el doble de grandes.', 10, 1], ['grieta', 'piedra', 'Islas rotas', 'Las próximas ocho islas se caen al pisarlas.', 10],
    ['globo', 'rojo', 'Globo', 'Flota hacia arriba durante 5 segundos.', 20, 1], ['cocos', 'coco', 'Lluvia de cocos', 'Caen ocho cocos.', 20],
    ['corazon', 'corazon', 'Escudo', 'Aguanta el próximo golpe y recupera una vida.', 30, 1], ['cuervos', 'cuervo', 'Cuervos', 'Seis cuervos cruzan para tumbarlo.', 30],
    ['burbuja', 'burbu', 'Burbuja', 'Nada lo golpea durante 10 segundos.', 50, 1], ['viento', 'viento', 'Viento', 'Lo empuja a un lado y a otro durante 10 segundos.', 50],
    ['red', 'red', 'Red de seguridad', 'Si cae, rebota y sigue subiendo, durante 15 segundos.', 99, 1], ['reves', 'espiral', 'Al revés', 'Los mandos quedan al revés durante 15 segundos.', 99],
    ['alas', 'alitas', 'Alas', 'Vuela hacia arriba durante 10 segundos.', 199, 1], ['abejas', 'abejas', 'Abejas', 'Un enjambre lo persigue durante 10 segundos.', 199],
    ['cohete', 'nave', 'Cohete', 'Sube a toda velocidad durante 5 segundos.', 299, 1], ['rayos', 'rayo', 'Tormenta', 'Caen siete rayos. Primero avisan dónde.', 299],
    ['lechuza', 'lechuza', 'Lechuza guardiana', 'Lo cuida 14 segundos: nada lo toca y si cae lo recoge.', 500, 1], ['perro', 'perro', 'Perro gigante', 'Lo persigue 14 segundos. Si lo alcanza, lo baja diez pisos.', 500],
  ]);
  const MUNDOS = [
    { clave: 'cielo', nombre: 'Cielo de la mañana', pide: 1, cielo: 'gato-cielo', niebla: color('#cfeaf7'), contra: color('#ffe9a8'), lejos: [34, 84], pasto: ['#7fd14b', '#6cc23f', '#98dd57'], borde: '#4f9a34', roca: ['#9a6a45', '#7c5236'], tronco: ['#8a5a38', '#74492c'], copa: ['#5db544', '#79cc52', '#4a9d3c'], flor: ['#ffffff', '#ffd23f', '#ff7eb0'] },
    { clave: 'ocaso', nombre: 'Islas del atardecer', pide: 1.5, cielo: 'gato-ocaso', niebla: color('#f2b48c'), contra: color('#ffcf8a'), lejos: [32, 80], pasto: ['#ffb04a', '#f59a3a', '#ffc766'], borde: '#c9652e', roca: ['#8a4f6b', '#6b3a58'], tronco: ['#7a4562', '#633650'], copa: ['#e8593f', '#f27f45', '#cf3f55'], flor: ['#fff1c4', '#ff6f7d', '#ffe14d'] },
    { clave: 'luna', nombre: 'La luna', pide: 2, cielo: 'gato-luna', niebla: color('#2a2752'), contra: color('#b9b0ff'), lejos: [30, 78], pasto: ['#c9c6e6', '#b3afd8', '#dcdaf2'], borde: '#8a86ba', roca: ['#6c6799', '#524d80'], tronco: ['#5a5490', '#4a4479'], copa: ['#7de3ff', '#b69bff', '#ff9be6'], flor: ['#7de3ff', '#ffe98a', '#ff9be6'] },
    { clave: 'dulce', nombre: 'Mundo de dulce', pide: 2.5, cielo: 'gato-dulce', niebla: color('#fbd3e6'), contra: color('#fff0c2'), lejos: [34, 84], pasto: ['#ff9ec9', '#f986b8', '#ffb7d8'], borde: '#d9538f', roca: ['#8a5236', '#6e3d27'], tronco: ['#c98a5a', '#b37446'], copa: ['#8fe3d0', '#ffd1e6', '#c9a5ff'], flor: ['#ffffff', '#ffe14d', '#7de3ff'] },
    { clave: 'aurora', nombre: 'Cielo de la aurora', pide: 3, cielo: 'gato-aurora', niebla: color('#1d3f5c'), contra: color('#a9ffe0'), lejos: [30, 80], pasto: ['#d9f2f5', '#c0e4ec', '#eefbfc'], borde: '#6fb7c9', roca: ['#56779a', '#3f5c7e'], tronco: ['#4a5f82', '#3b4d6e'], copa: ['#2fb59a', '#47d1a8', '#3a8fc2'], flor: ['#7dffcf', '#ffe98a', '#c9a5ff'] },
  ];
  // Cómo es cada isla según su número: siempre la misma, así se puede bajar y volver a subir.
  const TIPO = i => { if (i < 3) return ''; if (i % 25 === 0) return 'ancha'; const r = ruido(i, 1); if (r < .09) return 'brinca'; if (r < .19 && ruido(i - 1, 1) >= .19) return 'fragil'; return r < .38 ? 'mueve' : ''; };

  class Gato extends Base3D {
    constructor(s) { super(s, O, { cielo: true }); this.empezar(true); }
    prepara(n, g) {
      const i = g ? Math.max(0, Math.floor(g.subidos || 0)) : 0; this.total = i + Math.max(1, Math.round(n)); this.golpes = g ? g.golpes || 0 : 0; this.piso0 = Math.floor(i / 2000) * 2000; this.cambia = new Map(); this.rotas = new Map(); this.nombre = new Map(); this.visto = new Set(); this.cola = []; this.viaje = null; this.cosas = []; this.escudo = 0; this.kO = 0; this.fuera = 0;
      const q = this.isla(i); this.p = { x: q.x, y: q.y, z: q.z, vx: 0, vy: 0, vz: 0, i, suelo: true, rumbo: this.rumboDe(i), paso: 0, v: 0, doble: false }; this.f = i; this.yaw = this.p.rumbo; this.cy = q.y; this.cx = q.x; this.cz = q.z; if (this.m) { this.m.poner(this.tema); this.m.armar(() => { }); }
    }
    guardaMio() { return { subidos: this.p ? tope((this.viaje ? this.viaje.a : this.p.i) + this.cola.reduce((a, c) => a + c.n, 0), 0, this.total) : 0, golpes: this.golpes }; }
    get faltan() { return this.p ? this.total - this.p.i : 1; }
    set faltan(n) { }
    cambiaMeta(d) { this.total = Math.max(this.p.i + 1, this.total + Math.round(d)); }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get avance() { return this.p ? this.p.i / this.total : 0; }
    lleva() { return [`${miles(this.p.i)} / ${miles(this.total)}`, this.victorias]; }

    // ---------- El camino ----------
    /** Dónde queda la isla `i`, sin moverse. */
    lugar(i) { const a = i * PASO, r = LEJOS + 3.2 * Math.sin(i * .37) + 1.3 * Math.sin(i * 1.13); return [Math.sin(a) * r, (i - this.piso0) * SUBE + .3 * Math.sin(i * 1.7), Math.cos(a) * r]; }
    tipo(i) { return this.cambia.get(i) || TIPO(i); }
    isla(i, t = this.reloj) {
      const [x, y, z] = this.lugar(i), k = this.tipo(i), o = { x, y, z, k, r: (k === 'ancha' || i === 0 || i >= this.total ? 2.6 : k === 'brinca' ? 1.35 : 1.6 * (.92 + ruido(i, 3) * .2)) * this.v.tabla / 96 }; if (k === 'mueve') { const a = i * PASO, d = Math.sin(t * 1.25 + i * 1.9) * 1.5; o.x += Math.sin(a) * d; o.z += Math.cos(a) * d; }
      const c = this.rotas.get(i); if (c) { const e = this.reloj - c; if (e > .85) { o.no = e < 3.4; o.y -= Math.min(30, (e - .85) ** 2 * 14); if (e > 3.4) { this.rotas.delete(i); return this.isla(i, t); } } else o.x += Math.sin(this.reloj * 60) * .05; } return o;
    }
    /** Un punto del camino entre dos islas, para cuando vuela o rueda. */
    camino(k) { const i = Math.floor(k), f = k - i, a = this.lugar(i), b = this.lugar(i + 1); return a.map((q, n) => q + (b[n] - q) * f); }
    rumboDe(k) { const a = this.camino(k), b = this.camino(k + 2); return Math.atan2(b[0] - a[0], b[2] - a[2]); }

    // ---------- El chat ----------
    apoya(b, q) { const i = Math.min(this.total - 1, this.p.i + 2); if (b === 0) { this.cambia.set(i, 'brinca'); this.nombre.set(i, q); this.s.avisa(`${q} le puso un trampolín`); } else { this.coco(q, 0); this.s.avisa(`${q} tiró un coco`); } }
    bautiza(q, cuantas) { if (!q) return; let i = this.p.i + 1; for (let n = 0; n < cuantas && i < this.p.i + 60; i++) if (!this.nombre.has(i) && i < this.total) { this.nombre.set(i, q); n++; } }
    premio(k, n, quien, callado) { this.mandaA(k, -n, quien, callado); }
    quita(k, n, quien, callado) { this.mandaA(k, n, quien, callado); }
    mandaA(k, n, quien, callado) {
      n = Math.round(n); const u = this.cola[this.cola.length - 1]; if (u && (callado || this.cola.length > 5) && Math.sign(u.n) === Math.sign(n)) u.n += n; else this.cola.push({ k, n, de: quien }); if (!callado) this.suena(n > 0 ? 'n-poder' : 'n-cae', .6, n > 0 ? 1.2 : .8);
    }
    /** Empieza a subir o a bajar lo que dice un regalo. */
    parte(c) {
      const p = this.p, i = p.i; let a = i + c.n; if (a < 0) { this.total -= a; a = 0; } if (a > this.total) a = this.total; this.vuelo(c.k, a, c.de, c.n < 0); if (c.n < 0) { this.s.fx.golpe(10); this.chispas(p.x, p.y + .8, p.z, 14, ['#ff5a4d', '#ffe38f', '#ffffff'], 380, 8); this.suena(c.n < -200 ? 'derrumbe' : 'n-cae', .7); } else this.suena(c.n > 200 ? 'laser' : 'n-salto', .7, c.n > 200 ? .6 : .7); this.suena('n-miau', .5, c.n > 0 ? 1.2 : .85, 600);
      this.nombre.set(a, c.de || this.nombre.get(a)); if (c.n < 0) this.bautiza(c.de, 2);
    }
    /** Un viaje por fuera de las islas, para que se vea entero: sale, sube o cae dando la vuelta al árbol y entra en la isla `a`. */
    vuelo(k, a, de = '', baja = false, dura = 0) {
      const p = this.p, n = Math.abs(a - p.i), v = 6.2832, g = n * PASO, gira = (g > v ? g % v + (n > 150 ? v : 0) : g) * (baja ? -1 : 1); this.f = p.i;
      this.viaje = { k, a, de, baja, n, t: 0, dura: dura || 1.15 + .55 * Math.log(1 + n), f0: p.i, x0: p.x, y0: p.y, z0: p.z, ang: p.i * PASO, gira }; p.suelo = false;
    }
    coco(de, t = 0) { this.cosas.push({ k: 'coco', t: -t, de }); }
    ev_nubes() { for (let i = 1; i < 9; i++) this.cambia.set(this.p.i + i, 'ancha'); }
    ev_grieta() { for (let i = 1; i < 9; i++) this.cambia.set(this.p.i + i, 'fragil'); this.suena('roca', .7); }
    ev_cocos(de) { for (let i = 0; i < 8; i++) this.coco(i % 4 ? '' : de, i * .6); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = Math.min(5, this.escudo + 1); }
    ev_cuervos(de) { for (let i = 0; i < 6; i++) this.cosas.push({ k: 'cuervo', d: i % 2 ? 1 : -1, t: -i * .9, de: i % 3 ? '' : de }); }
    ev_viento() { this.suena('n-ola', .7, .6); }
    ev_abejas(de) { this.cosas = this.cosas.filter(c => c.k !== 'abejas'); const [x, y, z] = this.camino(this.p.i + 6); this.cosas.push({ k: 'abejas', x, y: y + 4, z, t: 0, de }); }
    ev_rayos(de) { for (let i = 0; i < 7; i++) this.cosas.push({ k: 'rayo', t: -i * 1.1, de: i % 3 ? '' : de }); }
    ev_cohete() { this.suena('laser', .8, .6); this.kO = 0; }
    ev_alas() { this.kO = 0; }
    ev_globo() { this.kO = 0; }
    ev_lechuza() { this.golpes = 0; this.hasta.perro = this.hasta.reves = 0; this.cosas = []; this.suena('gong', .6); }
    ev_perro() { this.suena('p-perro', 1, .7, 0); this.s.fx.golpe(14); this.perroK = this.p.i - 6; }

    get vuela() { return this.si('cohete') || this.si('alas') || this.si('globo'); }
    get seguro() { return this.si('a_salvo') || this.si('burbuja') || this.si('lechuza') || this.vuela || this.viaje || this.gana > 0; }
    hiere(de, dx = 0, dz = 0) {
      if (this.seguro || this.kO > 0) return; const p = this.p; this.suena('n-cae', .8); this.s.fx.golpe(9); this.chispas(p.x, p.y + .7, p.z, 16, ['#ff5a4d', '#ffe38f', '#ffffff'], 420, 8); this.hasta.a_salvo = this.reloj + 1.6; if (this.escudo > 0) { this.escudo--; this.texto(p.x, p.y + 1.8, p.z, '¡Escudo!', BIEN, 24); return; }
      this.kO = .8; p.suelo = false; p.vy = 7; p.vx = dx * 5; p.vz = dz * 5; this.destino = null; if (de) this.s.avisa(`${de} le pegó al gato`);
    }
    /** Se cayó: vuelve a la última isla que pisó. Solo empieza de abajo si el ajuste lo pide. */
    cayo() {
      const p = this.p; if (this.si('red') || this.si('lechuza')) { this.suena('n-salto', .9, .6); this.chispas(p.x, p.y, p.z, 16, ['#7dff8a', '#ffffff'], 420, 8); this.vuelo('red', Math.min(this.total, p.i + 1), '', false, 1.1); p.vy = 0; return; }
      if (this.v.golpes) { this.golpes++; if (this.golpes >= this.v.golpes) { this.golpes = 0; this.cartel('', 'Sin vidas: otra vez desde abajo', MAL, 'cabeza'); this.cola = []; this.vuelo('cae', 0, '', true); return; } }
      this.rotas.delete(p.i); const q = this.isla(p.i); Object.assign(p, { x: q.x, y: q.y + 5, z: q.z, vx: 0, vy: 0, vz: 0, suelo: false, doble: false }); this.kO = 0; this.destino = null; this.hasta.a_salvo = this.reloj + 1.8; this.suena('n-miau', .5, .8, 300); this.vuelveEn = this.reloj;
    }
    termina() { this.cosas = []; this.cola = []; this.viaje = null; this.kO = 0; }

    // ---------- Lo que pasa ----------
    toque() { if (this.gana || this.viaje || this.kO > 0) return; const p = this.p; if (p.suelo) this.salta(p.rumbo, 1); else if (!p.doble) { p.doble = true; p.vy = 9; this.suena('n-salto', .5, 1.35); this.chispas(p.x, p.y, p.z, 8, ['#ffffff', '#bfeaff'], 220, 6); } }
    juega(dt) {
      const p = this.p; if (Math.abs(p.i - this.piso0) > 3000) { const n = Math.floor(p.i / 2000) * 2000, d = (n - this.piso0) * SUBE; this.piso0 = n; p.y -= d; this.cy -= d; if (this.viaje) this.viaje.y0 -= d; for (const c of this.cosas) if (c.y != null) c.y -= d; }
      this.kO = Math.max(0, this.kO - dt); if (!this.viaje && this.cola.length && !this.gana && !this.vuela) this.parte(this.cola.shift());
      const antes = p.i; if (this.viaje || this.vuela && !this.gana) this.viaja(dt); else if (this.volaba) this.baja_(p.i); else { this.fuera = 0; this.corre(dt); } if (p.i !== antes) for (const M of [this.nombre, this.cambia]) for (const k of M.keys()) if (k < p.i - 40) M.delete(k);
      if (this.si('perro') && !this.gana) { this.perroK = Math.max(this.perroK ?? p.i - 6, p.i - 9) + dt * 1.35; if (this.perroK >= p.i - .4 && !this.viaje) { if (this.seguro) this.perroK -= 4; else { this.perroK -= 14; this.cartel('', '¡El perro lo alcanzó!', MAL, 'perro'); this.suena('p-perro', .9, .8); this.parte({ k: 'perro', n: -Math.min(10, p.i), de: '' }); } } }
      for (const c of this.cosas) this.vive(c, dt); this.cosas = this.cosas.filter(c => !c.fin); this.mira(dt);
    }
    viaja(dt) {
      const p = this.p, V = this.viaje; if (V) this.volaba = false; else { if (!this.volaba) this.f = p.i; this.volaba = true; }
      p.vx = p.vz = p.vy = 0; p.suelo = false; p.v = 5;
      if (V) {
        V.t += dt * (this.cola.length > 1 ? 1.7 : 1); const q = tope(V.t / V.dura, 0, 1), s = suave(q), sale = suave(q / .2), entra = suave((q - .8) / .2), an = V.ang + V.gira * s, r = LEJOS + AFUERA; this.f = V.f0 + (V.a - V.f0) * s; const O = [Math.sin(an) * r, (this.f - this.piso0) * SUBE + 1.4, Math.cos(an) * r], A = this.isla(V.a), P0 = [V.x0, V.y0 + Math.sin(sale * 3.14) * (V.baja ? 1.6 : .4), V.z0], F = [A.x, A.y + .25, A.z];
        [p.x, p.y, p.z] = O.map((x, n) => { const m = P0[n] + (x - P0[n]) * sale; return m + (F[n] - m) * entra; }); p.i = Math.round(this.f); this.fuera = sale * (1 - entra); if (q > .3) this.yaw = this.rumboDe(V.a); p.rumbo = entra > .3 ? this.rumboDe(V.a) : an + (V.baja ? -1.57 : 1.57); if (Math.random() < dt * 40) this.chispas(p.x, p.y + .4, p.z, 1, V.baja ? ['#ff8a6a', '#ffd0c0', '#ffffff'] : ['#fff1a8', '#7dff8a', '#ffc53d'], 160, 7);
        if (q >= 1) { p.i = V.a; this.baja_(V.a); this.viaje = null; this.fuera = 0; } return;
      }
      const vel = this.si('cohete') ? 7 : this.si('alas') ? 3.2 : 2.2; this.f = Math.min(this.total, this.f + vel * dt); this.fuera += (1 - this.fuera) * (1 - Math.exp(-dt * 3)); const q = this.camino(this.f), k = 1 - Math.exp(-dt * 13), R = 1 + AFUERA / LEJOS * this.fuera; p.x += (q[0] * R - p.x) * k; p.z += (q[2] * R - p.z) * k; p.y += (q[1] + 1.6 + Math.sin(this.reloj * 5) * .15 - p.y) * k; p.i = Math.round(this.f); p.rumbo = this.gira(p.rumbo, this.rumboDe(this.f), k); for (const j of [p.i, p.i + 1]) this.come(j); if (Math.random() < dt * 24) this.chispas(p.x, p.y, p.z, 1, ['#fff1a8', '#ffffff', '#ffc53d'], 160, 6);
      if (this.total - this.f < .02) { p.i = this.total; this.baja_(p.i); }
    }
    /** Termina de volar encima de una isla. */
    baja_(i) { this.rotas.delete(i); const q = this.isla(i), p = this.p; p.i = i; if (!this.viaje && this.fuera > .2) { const n = i; this.vuelo('posa', n, '', false, .55); this.viaje.t = .11; this.viaje.x0 = p.x; this.viaje.z0 = p.z; return; } p.x = q.x; p.z = q.z; p.y = Math.max(p.y, q.y + .2); p.vy = 0; this.destino = null; this.volaba = false; this.hasta.a_salvo = this.reloj + 1; }
    salta(rumbo, m) {
      // Busca la isla que queda hacia donde va y calcula el salto justo.
      const p = this.p, lejos = this.si('resorte') ? 2 : 1, cojin = this.tipo(p.i) === 'brinca', V = this.v.velocidad / 340 * 7; let j = null, v = -1e9; for (let i = p.i - 2; i <= p.i + 4; i++) { if (i < 0 || i === p.i || i > this.total) continue; const q = this.isla(i), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), c = (dx * Math.sin(rumbo) + dz * Math.cos(rumbo)) / d; if (c < .5 || q.no || d > (cojin ? 19 : lejos > 1 ? 13 : 8.6)) continue; const n = c * 6 - Math.abs(i - p.i - (cojin ? 3 : lejos)) * 1.2; if (n > v) { v = n; j = i; } }
      p.suelo = false; p.doble = false; p.sale = this.reloj; this.destino = j; const alto = cojin || lejos > 1; this.suena('n-salto', alto ? .7 : .35, alto ? .75 : azar(.95, 1.12), 60); if (alto) this.chispas(p.x, p.y, p.z, 10, ['#ffffff', '#ffd23f'], 300, 7);
      if (j == null) { p.vy = 8.4; return; } const q = this.isla(j), d = Math.hypot(q.x - p.x, q.z - p.z), dy = q.y - p.y, T = tope(d / (V * (alto ? 1.5 : 1.05)), .56, 1.25); p.vy = tope(dy / T + G * T / 2, 6.5, 19); const k = this.manual ? this.v.iman / 100 : 1; p.vx += ((q.x - p.x) / T - p.vx) * k; p.vz += ((q.z - p.z) / T - p.vz) * k;
    }
    corre(dt) {
      const p = this.p, R = this.reloj, q = this.isla(p.i), M = this.gana ? null : this.mando, V = this.v.velocidad / 340 * 7; let x = 0, z = 0, m = 0; this.manual = !!M || !this.solo;
      if (this.kO <= 0 && !this.gana) {
        if (M) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), r = this.si('reves') ? -1 : 1; x = (M.x * c - M.y * s) * r; z = (-M.x * s - M.y * c) * r; m = M.m; }
        else if (this.solo) { const j = Math.min(this.total, p.i + 1), n = this.isla(j), dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz) || 1; if (j > p.i) { x = dx / d; z = dz / d; m = this.si('reves') ? .55 : 1; } }
      }
      if (this.si('viento')) { const a = p.i * PASO, w = Math.sin(R * 1.6) * (p.suelo ? .9 : 5) * dt; p.vx += Math.sin(a) * w * 3; p.vz += Math.cos(a) * w * 3; }
      if (p.suelo) {
        const k = 1 - Math.exp(-dt * (this.si('hielo') ? 2.2 : 24)); p.vx += (x * m * V - p.vx) * k; p.vz += (z * m * V - p.vz) * k; if (this.antes && this.antes.i === p.i) { p.x += q.x - this.antes.x; p.z += q.z - this.antes.z; }
        p.x += p.vx * dt; p.z += p.vz * dt; p.y = q.y; p.vy = 0; const a = p.x - q.x, b = p.z - q.z, d = Math.hypot(a, b); if (this.tipo(p.i) === 'fragil' && !this.rotas.has(p.i)) { this.rotas.set(p.i, R); this.suena('p-trampa', .5); } if (this.gana && d > .3) { p.x -= a * dt * 3; p.z -= b * dt * 3; }
        if (q.no) p.suelo = false; else if (m > .3 && d > q.r - .22 && a * x + b * z > 0) this.salta(Math.atan2(x, z), m); else if (d > q.r + .2) { p.suelo = false; this.destino = null; } this.antes = { i: p.i, x: q.x, z: q.z };
      } else {
        // En el aire: responde al mando y el imán lo ayuda a caer en la isla.
        const t = this.destino != null && this.isla(this.destino), y0 = p.y; if (m && this.manual) { const k = 1 - Math.exp(-dt * 5); p.vx += (x * m * V - p.vx) * k * (t ? .5 : 1); p.vz += (z * m * V - p.vz) * k * (t ? .5 : 1); }
        if (t && !t.no && this.kO <= 0) { const s = p.vy * p.vy + 2 * G * (p.y - t.y); if (s > 0) { const T = Math.max(.08, (p.vy + Math.sqrt(s)) / G), e = this.tipo(this.destino) === 'mueve' ? this.isla(this.destino, R + T) : t, nx = (e.x - p.x) / T, nz = (e.z - p.z) / T, ayuda = !this.manual ? 1 : !m || x * nx + z * nz > 0 ? this.v.iman / 100 : 0, k = (1 - Math.exp(-dt * 9)) * ayuda; if (Math.hypot(nx, nz) < V * 3.4) { p.vx += (nx - p.vx) * k; p.vz += (nz - p.vz) * k; } } }
        p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.vy <= 0) for (let i = Math.max(0, p.i - 4); i <= Math.min(this.total, p.i + 5); i++) { const s = this.isla(i); if (!s.no && y0 >= s.y - .12 && p.y <= s.y && Math.hypot(p.x - s.x, p.z - s.z) < s.r + .3) { this.pisa(i, s); break; } }
        if (!p.suelo && p.y < this.lugar(p.i)[1] - 6.5) this.cayo();
      }
      p.v = Math.hypot(p.vx, p.vz); p.paso += dt * p.v * 1.75; const mira = this.kO > 0 ? p.rumbo + dt * 14 : m > .1 ? Math.atan2(x, z) : p.v > 1.5 && !p.suelo ? Math.atan2(p.vx, p.vz) : p.rumbo; p.rumbo = this.gira(p.rumbo, mira, 1 - Math.exp(-dt * 18));
    }
    pisa(i, s) {
      const p = this.p; p.i = i; p.suelo = true; p.y = s.y; p.vy = 0; p.piso = this.reloj; p.doble = false; this.destino = null; this.antes = null; this.chispas(s.x, s.y + .1, s.z, 4, ['#ffffff', '#efe4c8'], 150, 6); this.come(i); const q = this.nombre.get(i); if (q && !this.visto.has(i)) { this.visto.add(i); this.texto(s.x, s.y + 2.2, s.z, `¡${Juegos.util.recorta(q, 14)}!`, ORO, 24); this.suena('n-miau', .35, azar(1, 1.2), 1500); } if (this.tipo(i) === 'brinca' && !this.gana) { p.vx *= .2; p.vz *= .2; if (!this.manual || this.mando) this.salta(this.rumboDe(i), 1); }
    }
    pez(i) { return i > 0 && ruido(i, 7) < .3; }
    come(i) { if (!this.pez(i) || (this.comio || (this.comio = new Set())).has(i)) return; this.comio.add(i); if (this.comio.size > 400) this.comio.clear(); this.puntos++; this.suena('e-moneda', .3, azar(.95, 1.15), 70); const q = this.isla(i); this.chispas(q.x, q.y + 1, q.z, 6, ['#ffc53d', '#ffffff'], 220, 5); }
    vive(c, dt) {
      c.t += dt; if (c.t < 0) return; const p = this.p, R = this.reloj, toca = r => Math.hypot(c.x - p.x, c.y - p.y - .6, c.z - p.z) < r, pega = () => { const a = p.x - c.x, b = p.z - c.z, d = Math.hypot(a, b) || 1; if (this.seguro) { this.chispas(c.x, c.y, c.z, 10, ['#ffffff', '#9fe8ff'], 340, 7); return; } this.hiere(c.de, a / d, b / d); };
      if (c.k === 'coco') { if (c.x == null) { const q = this.isla(Math.min(this.total, p.i + (Math.random() < .5 ? 1 : 0))); c.x = q.x + azar(-1, 1); c.z = q.z + azar(-1, 1); c.piso = q.y; c.y = q.y + 13; } c.y -= dt * (5 + c.t * 9); if (toca(1.05)) { pega(); c.fin = 1; } if (c.y < c.piso - 14) c.fin = 1; }
      else if (c.k === 'cuervo') { const a = p.i * PASO; if (c.x == null) { c.x = p.x + Math.sin(a) * 13 * c.d; c.z = p.z + Math.cos(a) * 13 * c.d; c.y = p.y + 1.6; const q = this.camino(p.i + 1); c.vx = (q[0] - c.x) / 1.35; c.vz = (q[2] - c.z) / 1.35; this.suena('p-halcon', .5); } c.x += c.vx * dt; c.z += c.vz * dt; c.y += (p.y + .9 - c.y) * dt * 1.6; if (toca(1)) { pega(); c.fin = 1; } if (c.t > 3) c.fin = 1; }
      else if (c.k === 'abejas') { const a = p.x - c.x, b = p.y + .8 - c.y, d = p.z - c.z, n = Math.hypot(a, b, d) || 1, v = 5.4 * dt; c.x += a / n * v; c.y += b / n * v + Math.sin(R * 7) * dt; c.z += d / n * v; if (n > 22) { const q = this.camino(p.i + 5); [c.x, c.y, c.z] = [q[0], q[1] + 4, q[2]]; } if (n < 1.1) { pega(); const q = this.camino(p.i + 5); [c.x, c.y, c.z] = [q[0], q[1] + 4, q[2]]; } if (c.t > 10) c.fin = 1; }
      else if (c.k === 'rayo') { if (c.i == null) c.i = Math.min(this.total, p.i + 1); const q = this.isla(c.i); c.x = q.x; c.y = q.y; c.z = q.z; if (c.t > 1.1 && !c.ya) { c.ya = 1; this.suena('n-rayo', .8, azar(.9, 1.1)); this.s.fx.golpe(9); if (Math.hypot(p.x - c.x, p.z - c.z) < 1.9 && Math.abs(p.y - c.y) < 3) pega(); } if (c.t > 1.5) c.fin = 1; }
    }
    /** La cámara va detrás y mira hacia lo que sigue del camino. */
    mira(dt) {
      const p = this.p, k = this.viaje || this.volaba ? this.f : p.i + (p.suelo ? 0 : .4), piso = this.lugar(p.i)[1]; this.yaw = this.gana ? this.yaw + dt * .8 : this.gira(this.yaw, this.rumboDe(k), 1 - Math.exp(-dt * 3.2)); const q = 1 - Math.exp(-dt * 12), y = p.suelo || this.viaje || this.volaba ? p.y : tope(p.y, piso - 2, piso + 30); this.cx += (p.x - this.cx) * q; this.cz += (p.z - this.cz) * q; this.cy += (y - this.cy) * (1 - Math.exp(-dt * (p.suelo ? 6 : 4.5)));
    }

    // ---------- Dibujo ----------
    escena() {
      const m = this.m, p = this.p, R = this.reloj, v = this.s.vista, alto = v.vertical, t = this.tema, dt = tope(R - (this.pinto || 0), 0, .1); this.pinto = R; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), D = this.gana ? 5.4 : alto ? 8.6 : 7.6, H = this.gana ? 2.6 : alto ? 5.6 : 4.3, ojo = [this.cx - s * D, this.cy + H, this.cz - c * D], al = this.gana ? 0 : 3.4, T = [this.cx + s * al, this.cy + (alto ? .7 : 1.1), this.cz + c * al], w = suave(this.fuera), an = Math.atan2(p.x, p.z) + (this.viaje && this.viaje.baja ? -.3 : .3), dv = alto ? 11 : 9, F = [p.x + Math.sin(an) * dv, p.y + (this.viaje && this.viaje.baja ? 3.4 : -.6), p.z + Math.cos(an) * dv], M = [p.x, p.y + .5, p.z]; for (let n = 0; n < 3; n++) { ojo[n] += (F[n] - ojo[n]) * w; T[n] += (M[n] - T[n]) * w; } this.lejosGato = w > .3 ? Math.hypot(ojo[0] - p.x, ojo[1] - p.y, ojo[2] - p.z) : 0; const a = T[0] - ojo[0], b = T[2] - ojo[2]; m.mirar(ojo, Math.atan2(a, b), Math.atan2(ojo[1] - T[1], Math.hypot(a, b)), alto ? 1.1 : .9); m.baja_ = -.1 * tope(this.avance || 0, 0, 1);
      this.pintaArbol(m, t); const i0 = Math.max(0, p.i - (w > .1 ? 24 : 9)), i1 = Math.min(this.total, p.i + 38); for (let i = i0; i <= i1; i++) this.pintaIsla(m, t, i, R); this.pintaNubes(m, t, R);
      // El gato.
      const P = this.pose, V = this.viaje, e = { paso: p.paso, v: tope(p.v / 6, 0, 1), t: R, vy: p.vy }, vuela = this.vuela && !this.gana, k = this.gana ? 'gatoFeliz' : this.kO > 0 || V && V.baja ? 'gatoGira' : V || vuela ? 'gatoVuela' : p.suelo ? 'gato' : 'gatoSalta'; this.anima(P, k, e, dt, p.suelo ? 18 : 14); const rueda = this.kO > 0 ? R * 11 : V && V.baja ? R * 5.5 : 0, tinte = this.si('lechuza') ? [.2, .14, 0] : this.si('hielo') ? [-.05, .03, .1] : null;
      if (!(this.si('a_salvo') && !V && !vuela && Math.sin(R * 30) > .5)) this.cuerpo('gato', P, p.x, p.y + (rueda ? .3 : 0), p.z, this.gana ? this.yaw + Math.PI : p.rumbo, 1.25 * (1 + .45 * w), { gx: rueda ? -rueda : 0, tinte });
      const q = this.isla(p.i); if (!q.no && Math.hypot(p.x - q.x, p.z - q.z) < q.r + .4 && p.y >= q.y - .1) { const z = tope(1.5 - (p.y - q.y) * .12, .6, 1.5); m.plano(p.x, q.y + .04, p.z, z, z, [0, 0, 0], .4); } if (this.destino != null) { const q = this.isla(this.destino); m.plano(q.x, q.y + .05, q.z, 1.5, 1.5, [1, .85, .3], .45, 5); }
      if (this.si('burbuja') || this.escudo > 0 || this.si('lechuza')) m.luz(p.x, p.y + .75, p.z, 1.9, this.si('lechuza') ? [1, .85, .35] : [.5, .85, 1], .5); if (this.si('lechuza')) { const a = R * 2; this.dibujo3('lechuza', p.x + Math.cos(a) * 1.7, p.y + 2 + Math.sin(a * 2) * .3, p.z + Math.sin(a) * 1.7, 1.2, { medio: true, sy: 1 + Math.sin(R * 13) * .1 }); }
      if (this.si('globo') || V && V.k === 'globo') { this.dibujo3('rojo', p.x, p.y + 1.35, p.z, 2, { giro: Math.sin(R * 3) * .12 }); } if (this.si('alas') || V && (V.k === 'pez' || V.k === 'corona')) for (const l of [-1, 1]) this.dibujo3('alitas', p.x + Math.cos(p.rumbo) * l * .1, p.y + 1.1, p.z - Math.sin(p.rumbo) * l * .1, 1.5, { medio: true, sy: 1 + Math.sin(R * 18) * .3 }); if (this.si('cohete') || V && V.k === 'nave') { this.dibujo3('nave', p.x, p.y - .7, p.z, 2.1, { capa: -.4 }); for (let i = 0; i < 4; i++) m.luz(p.x + Math.sin(R * 40 + i) * .15, p.y - .8 - i * .35, p.z, .55 - i * .09, i % 2 ? [1, .5, .15] : [1, .85, .35], .8); } if (V && V.k === 'corona') m.luz(p.x, p.y + .8, p.z, 2.4, [1, .8, .25], .5);
      for (const c of this.cosas) { if (c.t < 0 || c.x == null) continue; if (c.k === 'coco') { m.plano(c.x, c.piso + .05, c.z, 1.6, 1.6, [.6, .05, 0], .5); this.dibujo3('coco', c.x, c.y, c.z, .95, { medio: true, giro: c.t * 6 }); } else if (c.k === 'cuervo') this.dibujo3('cuervo', c.x, c.y, c.z, 1.5, { medio: true, v: c.d < 0, sy: 1 + Math.sin(c.t * 16) * .2 }); else if (c.k === 'abejas') for (let k = 0; k < 3; k++) this.dibujo3('abejas', c.x + Math.cos(R * 5 + k * 2.1) * .5, c.y + Math.sin(R * 6 + k * 2.1) * .4, c.z + Math.sin(R * 5 + k * 2.1) * .5, .95, { medio: true }); else if (c.t < 1.1) { m.plano(c.x, c.y + .06, c.z, 4, 4, [1, .85, .2], .35 + .3 * Math.abs(Math.sin(R * 16)), 5); this.dibujo3('rayo', c.x, c.y + 3, c.z, 1.6, { medio: true }); } else for (let k = 0; k < 9; k++) m.luz(c.x + Math.sin(k * 7.7 + Math.floor(R * 24)) * .4, c.y + k * 1.2, c.z, .9, k % 2 ? [1, .9, .4] : [1, 1, 1], .9); }
      if (this.si('perro')) { const q = this.camino(Math.max(0, this.perroK)); this.dibujo3('perro', q[0], q[1] + Math.abs(Math.sin(R * 8)) * .7, q[2], 4.4, { giro: Math.sin(R * 8) * .06 }); } if (this.si('red')) for (let i = -1; i < 3; i++) { const q = this.camino(Math.max(0, p.i + i)); this.dibujo3('red', q[0], q[1] - 3.6, q[2], 2.4, { al: .85 }); }
    }
    pintaIsla(m, t, i, R) {
      const q = this.isla(i), lejos = m.lejosDe(q.x, q.y, q.z); if (q.no || lejos < (this.lejosGato ? this.lejosGato - 1.5 : -3) || lejos > 82) return; const cerca = lejos < 24, n = cerca ? 10 : 7, h = R - (this.p.i === i && this.p.piso || -9), b = h < .3 ? Math.sin(h / .3 * 3.14) * -.16 : 0, y = q.y + b, r = q.r, C = this.col || (this.col = {}), c = k => C[k] || (C[k] = color(k)), g = ruido(i, 5) * 6.28, helado = this.si('hielo'), de = this.nombre.get(i), k = q.k, o = { lados: n, giro: g };
      if (i >= this.total) { m.tronco(q.x, y - .5, y, q.z, r, r, c('#e8a81f'), { ...o, tapa: c('#ffd84d') }); m.tronco(q.x, y - 2.4, y - .5, q.z, r * .3, r * .95, c(t.roca[0]), { ...o, sin: true }); if (!this.gana) this.dibujo3('corona', q.x, y + .1, q.z, 2.3); for (let e = 0; e < 5; e++) m.luz(q.x, y + e * 3, q.z, 2.2, [1, .85, .3], .25); return; }
      if (k === 'brinca') { m.tronco(q.x, y - .75, y - .14, q.z, r * .3, r * .45, c('#fbeed2'), { ...o, sin: true }); m.tronco(q.x, y - .3, y - .12, q.z, r * .9, r, c('#c4202f'), o); m.tronco(q.x, y - .12, y, q.z, r, r * .6, c('#ea3a44'), { ...o, tapa: c('#ff5d5d') }); if (cerca) for (let e = 0; e < 5; e++) { const a = g + e * 1.257; m.tronco(q.x + Math.cos(a) * r * .72, y - .1, y - .01, q.z + Math.sin(a) * r * .72, .17, .14, c('#ffffff'), { lados: 6 }); } }
      else if (k === 'mueve') { m.caja(q.x, y - .28, q.z, r * 1.8, .28, r * 1.8, c('#2f7fc4'), { giro: i * PASO, tapa: c(de ? '#ffd84d' : '#6fb8f2'), base: true }); m.tronco(q.x, y - 1, y - .28, q.z, .1, r * .7, c('#1f5a94'), { lados: 6, sin: true }); if (cerca) for (const s of [-1, 1]) m.luz(q.x + Math.sin(i * PASO) * s * r, y - .3, q.z + Math.cos(i * PASO) * s * r, .3, [.5, .9, 1], .8); }
      else if (k === 'fragil') { for (let e = 0; e < 3; e++) { const a = g + e * 2.09; m.tronco(q.x + Math.cos(a) * r * .42, y - .3, y, q.z + Math.sin(a) * r * .42, r * .42, r * .56, c('#b98a56'), { lados: 6, giro: a, tapa: c(e % 2 ? '#e5bd84' : '#d8ab6c') }); } m.tronco(q.x, y - .34, y - .04, q.z, r * .4, r * .5, c('#6d4a28'), { lados: 5 }); }
      else {
        const pasto = de ? '#ffd23f' : helado ? '#d8f4ff' : t.pasto[i % 3]; m.tronco(q.x, y - .3, y, q.z, r * 1.04, r, c(de ? '#d99a12' : helado ? '#9fd8f2' : t.borde), { ...o, tapa: c(pasto) }); m.tronco(q.x, y - 1.1, y - .3, q.z, r * .62, r * .96, c(t.roca[0]), { ...o, sin: true }); m.tronco(q.x, y - 2.1 - ruido(i, 6), y - 1.1, q.z, .06, r * .62, c(t.roca[1]), { ...o, sin: true });
        if (cerca) { for (let e = 0; e < 3; e++) { const a = g + e * 2.3 + 1, d = r * .78, f = c(t.flor[(i + e) % 3]); m.tronco(q.x + Math.cos(a) * d, y, y + .2, q.z + Math.sin(a) * d, .03, .03, c(t.borde), { lados: 4, sin: true }); m.tronco(q.x + Math.cos(a) * d, y + .18, y + .27, q.z + Math.sin(a) * d, .1, .07, f, { lados: 6 }); } if (ruido(i, 8) < .45) { const a = g + 2.2, d = r * .72, X = q.x + Math.cos(a) * d, Z = q.z + Math.sin(a) * d, z = .32 + ruido(i, 9) * .18; m.tronco(X, y, y + z, Z, z, z * 1.1, c(t.copa[i % 3]), { lados: 7, sin: true }); m.tronco(X, y + z, y + z * 1.7, Z, z * 1.1, z * .4, c(t.copa[(i + 1) % 3]), { lados: 7 }); } }
        if (k === 'ancha' && i) { const a = i * PASO, X = q.x + Math.sin(a) * r * .8, Z = q.z + Math.cos(a) * r * .8; m.tronco(X, y, y + 2.5, Z, .06, .05, c('#fff2d8'), { lados: 6 }); const w = Math.sin(R * 4 + i) * .12, u = Math.cos(a), v = -Math.sin(a); m.cara([[X, y + 1.6, Z], [X + u * 1.1, y + 1.7 + w, Z + v * 1.1], [X, y + 2.45, Z], [X + u * 1.1, y + 2.35 + w, Z + v * 1.1]], c('#e0263c'), 1); }
      }
      if (this.pez(i) && !(this.comio && this.comio.has(i)) && lejos < 34 && i > this.p.i) this.dibujo3('pez', q.x, y + 1 + Math.sin(R * 3 + i) * .12, q.z, .75, { medio: true, giro: Math.sin(R * 3 + i) * .16 }); if (de && lejos < 30) m.plano(q.x, y + .05, q.z, r * 2.6, r * 2.6, [1, .85, .3], .35, 5);
    }
    /** El árbol gigante del centro: se ve de lado mientras se sube. */
    pintaArbol(m, t) {
      const C = this.col2 || (this.col2 = {}), c = k => C[k] || (C[k] = color(k)), y0 = Math.floor((this.cy - 26) / 7); for (let b = y0; b < y0 + 11; b++) { const y = b * 7, n = b + Math.round(this.piso0 * SUBE / 7), w = 4.4 + ruido(n) * .7, w2 = 4.4 + ruido(n + 1) * .7; m.tronco(0, y, y + 7, 0, w, w2, c(t.tronco[((n % 2) + 2) % 2]), { lados: 9, giro: .3, sin: true }); for (let e = 0; e < 3; e++) { const a = ruido(n, e + 2) * 6.28, d = 5.4 + ruido(n, e + 5) * 1.6, Y = y + ruido(n, e + 8) * 6, r = 2 + ruido(n, e + 11) * 1.3, X = Math.cos(a) * d, Z = Math.sin(a) * d; m.tronco(X, Y - r * .5, Y, Z, r * .5, r, c(t.copa[(((n + e) % 3) + 3) % 3]), { lados: 8, sin: true }); m.tronco(X, Y, Y + r * .7, Z, r, r * .35, c(t.copa[(((n + e + 1) % 3) + 3) % 3]), { lados: 8 }); } }
    }
    pintaNubes(m, t, R) { const luna = this.mundo === 2 || this.mundo === 4; for (let k = 0; k < (luna ? 34 : 16); k++) { const a = k * 2.399 + R * .006, d = 34 + ruido(k, 1) * 26, H = 64, y = this.cy - 30 + (((ruido(k, 2) * H * 3 - this.cy) % H) + H) % H, x = Math.sin(a) * d, z = Math.cos(a) * d; if (luna) m.luz(x, y, z, .16 + ruido(k, 3) * .25, [1, .97, .8], .5 + .5 * Math.sin(R * 2 + k)); else this.dibujo3(this.mundo ? 't5' : 't3', x, y, z, 2.4 + ruido(k, 3) * 2.4, { medio: true, al: .75 }); } }
    pintaMundo(g, v, L) {
      const u = this.u, p = this.p, V = this.viaje, K = this.carteles[0], ya = new Set([K && K.quien, V && V.de]); // Cada nombre, una sola vez.
      for (const [i, de] of this.nombre) if (de && !ya.has(de) && i <= p.i + 14 && i > p.i - 2) { ya.add(de); const q = this.isla(i); if (!q.no) this.dice3(g, L, de, q.x, q.y + .2, q.z, 17, CREMA); } for (const c of this.cosas) if (c.de && c.t > 0 && c.x != null) this.dice3(g, L, c.de, c.x, c.y + 1.1, c.z, 15, '#ff9d80'); if (V && V.n && this.fuera > .15) {
        // Rayas de velocidad: hacia abajo cuando sube y hacia arriba cuando cae.
        g.lineCap = 'round'; const q = V.baja ? -1 : 1, H = v.alto + 200 * u; for (let i = 0; i < 16; i++) { const z = 60 + i % 4 * 26, y = v.y - 100 * u + ((((i * 173 * u + q * this.reloj * (900 + i % 5 * 160) * u) % H) + H) % H), x = v.x + v.ancho * ((i * .381 + .03) % 1); g.strokeStyle = `rgba(255,255,255,${.42 * this.fuera})`; g.lineWidth = (2 + i % 3) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + z * u); g.stroke(); }
        const e = this.en(p.x, p.y + 2.5, p.z), y = this.bajo ? this.C.y + this.C.h * .5 : K ? this.C.y + this.C.h * .74 : Math.max(this.C.y + 64 * u, e ? e[1] : 0), x = (e ? e[0] : v.x + v.ancho / 2) - (this.bajo ? (K ? 205 : 150) * u : 0), c = V.baja ? '#ff9d80' : BIEN; rotulo(g, `${V.baja ? '-' : '+'}${miles(V.n)}`, x, y - 26 * u, 38 * u, c); if (V.de && !(K && K.quien === V.de)) rotulo(g, Juegos.util.recorta(V.de, 14), x, y + 6 * u, 21 * u, CREMA);
      }
      for (let i = Math.ceil(Math.max(1, p.i) / 25) * 25; i < Math.min(this.total, p.i + 30); i += 25) { const q = this.isla(i), a = i * PASO, e = this.en(q.x + Math.sin(a) * q.r * .8, q.y + 2.9, q.z + Math.cos(a) * q.r * .8); if (e && e[3] < 34) rotulo(g, miles(i), e[0], e[1], 19 * u * tope(e[2] / 46, .7, 1.3), CREMA); }
      if (this.si('viento')) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2.5 * u; g.lineCap = 'round'; const d = Math.sign(Math.sin(this.reloj * 1.6)) || 1; for (let i = 0; i < 12; i++) { const y = this.C.y + this.C.h * ((i * .137 + .05) % 1), x = v.x + (((i * 97 + this.reloj * 420 * d) % (v.ancho / u + 160)) + v.ancho / u + 160) % (v.ancho / u + 160) * u - 80 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (50 + i % 4 * 18) * u, y); g.stroke(); } }
      const d = g.createLinearGradient(0, v.y, 0, this.C.y + 20 * u); d.addColorStop(0, 'rgba(20,10,12,.6)'); d.addColorStop(1, 'rgba(20,10,12,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, this.C.y - v.y + 60 * u);
    }
  }
  const O = {
    clave: 'gato', ref: 'sienta', renglones: true, palanca: true, sube: true, columnas: ['SUBIR', 'BAJAR'], rotulo: 'PISOS QUE SUBIÓ', unidad: ['piso', 'pisos'], simple: 'coco', simpleBien: 'tabla', poco: 5, tituloMio: 'Subirlo o bajarlo', premioIcono: 'corona', mundos: MUNDOS, eventos: EVENTOS,
    bien: ['tabla', 'pez', 'globo', 'nave', 'corona'], dibujos: { tabla: 'resorte', pez: 'pez', globo: 'rojo', nave: 'nave', corona: 'corona', coco: 'coco', cuervo: 'cuervo', viento: 'viento', rayo: 'rayo', perro: 'perro' }, dura: { resorte: 8, hielo: 8, globo: 5, burbuja: 10, viento: 10, red: 15, reves: 15, alas: 10, abejas: 10, cohete: 5, lechuza: 14, perro: 14 },
    opciones: [[1, 'Subir al gato'], [2, 'Bajar al gato']], si: /^(1|ayuda|ayudo|salta|sube|subir)$/, no: /^(2|coco|cocos|trampa|baja|bajar)$/, logro: t => `¡Conquistó: ${t.nombre}!`, dica: 'Sube solo. Arrastra para llevarlo tú',
    mando: 'Apoya el dedo y muévelo: es una palanca. Salta solo al llegar al borde; un toque corto también salta y otro en el aire da doble salto. En computadora, con las flechas.', ajustes: [['meta', 'Cuántos pisos hay que subir', n => `${miles(n)} pisos`], ['golpes', 'Vuelve hasta abajo con', n => n ? `${n} ${n === 1 ? 'caída' : 'caídas'}` : 'ninguna, sigue en la isla más cercana'], ['iman', 'Ayuda para caer en las islas', n => `${n} de 100`], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['corona', 'Cómo se gana', 'Llega al último piso. Los regalos de subir lo hacen volar; los de bajar lo tumban esos mismos pisos.'], ['sienta', 'Si se cae', v.golpes ? `Vuelve a la isla más cercana. Con ${v.golpes} ${v.golpes === 1 ? 'caída' : 'caídas'} empieza desde abajo.` : 'Vuelve a la isla más cercana que pisó y sigue. Nunca empieza desde abajo.'], ['resorte', 'Escribe 1 o 2', 'Con 1 le ponen un trampolín y sus regalos lo suben; con 2 le tiran un coco y sus regalos lo bajan.']],
  };
  Juegos.registrar('gato', {
    titulo: 'Sube, gato', musica: 'gato', Juego: Gato, pixeles: 9e5, transparente: true, icono: iconos('gato'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, sube: true, formas: { tabla: 'Sube: resorte', pez: 'Sube: alas de pez', globo: 'Sube: globo', nave: 'Sube: cohete', corona: 'Sube: corona', coco: 'Baja: coco', cuervo: 'Baja: cuervo', viento: 'Baja: viento', rayo: 'Baja: rayo', perro: 'Baja: perro gigante' }, dibujos: O.dibujos,
      premios: [['tabla', 1, 5], ['coco', 1, 5], ['pez', 10, 30], ['cuervo', 10, 30], ['globo', 30, 100], ['viento', 30, 100], ['nave', 100, 300], ['rayo', 100, 300], ['corona', 500, 999], ['perro', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'pisos' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Pisos por subir', v: 1000, min: 20, max: 1000000, unidad: 'pisos' }, { k: 'golpes', nombre: 'Caídas para volver hasta abajo', v: 0, min: 0, max: 100, unidad: 'veces (0, nunca)' }, { k: 'velocidad', nombre: 'Rapidez del gato', v: 340, min: 150, max: 700, unidad: 'normal: 340' }, { k: 'tabla', nombre: 'Ancho de las islas', v: 96, min: 50, max: 180, unidad: 'normal: 96' }, { k: 'iman', nombre: 'Ayuda para caer en las islas', v: 60, min: 0, max: 100, unidad: 'de 0 a 100' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
