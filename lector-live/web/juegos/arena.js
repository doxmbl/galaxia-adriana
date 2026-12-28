'use strict';
/* Arena: cada donación crea un muñeco con su nombre. Dos pelean arriba y los demás miran sentados hasta que uno cae. */
(() => {
  const { imagen, mezcla, tope, azar, corta, recorta, rotulo, colorDe, bandera, opcion, poner, nodo, boton } = Juegos.util;

  /** pie: dónde se pisa; borde: dónde se sientan. En partes del alto del dibujo. */
  const ESCENARIOS = [
    { clave: 'coliseo', nombre: 'Coliseo del karma', pie: .685, borde: .708 },
    { clave: 'azotea', nombre: 'Azotea', pie: .668, borde: .692 },
    { clave: 'barco', nombre: 'Barco pirata', pie: .705, borde: .746 },
    { clave: 'volcan', nombre: 'Volcán', pie: .712, borde: .73 },
    { clave: 'selva', nombre: 'Selva', pie: .675, borde: .697 },
  ];
  const ARMAS = [
    { clave: 'bate', nombre: 'Bate', dano: 3, desde: 30, largo: .52, agarre: .12 },
    { clave: 'katana', nombre: 'Katana', dano: 5, desde: 100, largo: .68, agarre: .13 },
    { clave: 'martillo', nombre: 'Martillo', dano: 7, desde: 200, largo: .6, agarre: .18 },
    { clave: 'tridente', nombre: 'Tridente', dano: 9, desde: 300, largo: .95, agarre: .36 },
    { clave: 'hacha', nombre: 'Hacha', dano: 12, desde: 500, largo: .66, agarre: .2 },
    { clave: 'laser', nombre: 'Láser', dano: 15, desde: 700, largo: .4, agarre: .2, lejos: true },
    { clave: 'espada', nombre: 'Espada del dragón', dano: 20, desde: 1000, largo: .82, agarre: .1, fuego: true },
  ];
  const VIDA = 20;
  /** Lo que da un regalo según lo que vale cada uno. */
  function premio(monedas, cantidad) {
    const uno = Math.max(1, monedas / cantidad), arma = [...ARMAS].reverse().find(a => uno >= a.desde) || null;
    const vida = uno < 5 ? VIDA : uno < 10 ? 30 : uno < 30 ? 50 : 60 + Math.round(uno * .6);
    return { vida: Math.min(6000, vida * cantidad), dano: uno >= 5 && uno < 30 ? Math.min(10, cantidad) : 0, escudo: uno >= 10 && uno < 30 ? 40 * Math.min(10, cantidad) : 0, arma };
  }

  // ---------- El muñeco ----------
  // Ángulos: 0 cuelga hacia abajo, 90 apunta al frente, 180 hacia arriba. Orden: torso, cabeza, brazo delantero (2), trasero (2), pierna delantera (2), trasera (2), arma, sube.
  const P = {
    guardia: [8, 0, 42, 135, 22, 118, 28, -4, -20, -38, 150, 0],
    respira: [11, 2, 38, 138, 18, 122, 31, -8, -22, -42, 146, -.012],
    prepara: [-6, -4, -30, 95, 40, 125, 24, -6, -26, -34, 215, 0],
    directo: [20, 4, 88, 91, 5, 110, 40, 4, -34, -40, 88, 0],
    gancho: [-4, -12, 135, 172, -10, 60, 26, 6, -16, -30, 160, .05],
    bajo: [34, 8, 20, 70, 30, 110, 52, -30, -18, -66, 60, -.05],
    patadaAntes: [-6, 0, 30, 120, -20, 60, 60, -30, -10, -20, 140, 0],
    patada: [-24, 6, 20, 80, -45, 10, 94, 92, -12, -10, 120, .02],
    arribaAntes: [-16, -8, 165, 200, 150, 190, 26, -10, -24, -34, 235, .04],
    abajo: [36, 6, 62, 60, 50, 60, 48, 8, -30, -44, 48, 0],
    apunta: [2, 0, 86, 90, 60, 88, 26, 0, -22, -30, 90, 0],
    retroceso: [-8, -6, 100, 104, 74, 98, 30, 2, -26, -34, 106, 0],
    dolor: [-26, -24, 60, 20, -40, -10, 12, -14, -30, -20, 60, 0],
    esquiva: [-30, 6, 50, 150, 10, 120, 34, -2, -30, -44, 170, -.02],
    cae: [-70, -30, 120, 150, -100, -60, 60, 30, 20, -10, 40, 0],
    suelo: [-88, -4, -140, -120, -60, -80, 84, 78, 96, 88, -90, 0],
    gana: [0, -8, 168, 184, -168, -184, 14, 2, -14, -4, 180, 0],
    ganaB: [4, 6, 150, 200, -150, -200, 30, -20, -8, -10, 200, .07],
    salto: [6, 0, 150, 170, -120, -150, 60, -40, -20, -80, 160, 0],
    correA: [16, 0, 40, 120, -30, 40, 44, 10, -34, -64, 140, 0],
    correB: [16, 0, -10, 90, 30, 100, -20, -60, 40, 4, 140, .02],
  };
  const pose = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const suave = t => t * t * (3 - 2 * t);

  class Luchador {
    constructor(q) { this.q = q; this.color = colorDe(q.id); this.vida = 0; this.tope = 0; this.dano = 1; this.escudo = 0; this.arma = null; this.racha = 0; this.x = 960; this.y = 0; this.mira = 1; this.pose = P.guardia.slice(); this.estado = 'fila'; this.t = Math.random() * 9; this.giro = 0; this.destello = 0; this.globo = null; this.sentado = -1; }
    get nombre() { return this.q.nombre; }
    pon(estado, dura = 0) { this.estado = estado; this.t = 0; this.dura = dura; }
  }

  function muneco(g, l, x, y, alto, o = {}) {
    const p = l.pose, m = l.mira, r = Math.PI / 180;
    const L = { muslo: .23, pierna: .235, torso: .29, brazo: .155, ante: .165, cabeza: .098 };
    const ve = (o0, a, n) => [o0[0] + Math.sin(a * r) * n * alto * m, o0[1] + Math.cos(a * r) * n * alto];
    // La cadera baja lo justo para que el pie más bajo toque el suelo.
    let cad = [0, 0];
    const pies = [[p[6], p[7]], [p[8], p[9]]].map(([a, b]) => { const k = ve(cad, a, L.muslo * (o.corto || 1)); return [k, ve(k, b, L.pierna)]; });
    const baja = o.sentado ? 0 : Math.max(pies[0][1][1], pies[1][1][1], alto * .02);
    g.save(); g.translate(x, y - (o.sentado ? 0 : p[11] * alto));
    if (l.giro) { g.translate(0, -alto * .45); g.rotate(l.giro * m); g.translate(0, alto * .45); }
    g.translate(0, -baja);
    const pecho = ve(cad, 180 - p[0], L.torso), cuello = ve(pecho, 180 - p[0] - p[1], .03), cab = ve(cuello, 180 - p[0] - p[1], L.cabeza);
    const brazo = (a, b) => { const c = ve(pecho, a, L.brazo); return [c, ve(c, b, L.ante)]; };
    const del = brazo(p[2], p[3]), tras = brazo(p[4], p[5]);
    const grosor = alto * .058, linea = l.destello > 0 ? '#fff' : '#17090c', borde = l.destello > 0 ? '#fff' : l.color;
    g.lineCap = g.lineJoin = 'round';
    const trazo = lineas => { for (const [w, c] of [[grosor + alto * .03, borde], [grosor, linea]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (const n of lineas) { g.moveTo(...n[0]); for (const q of n.slice(1)) g.lineTo(...q); } g.stroke(); } };
    if (!o.simple) { g.shadowColor = l.color; g.shadowBlur = alto * .06; }
    const arma = delante => {
      if (!l.arma || o.simple) return;
      const i = imagen(o.ruta + 'arte/' + l.arma.clave + '.webp'); if (!i.lista) return;
      const a = p[10] * r, w = l.arma.largo * alto, h = w * i.height / i.width;
      g.save(); g.shadowBlur = 0; g.translate(...del[1]); g.rotate(Math.atan2(Math.cos(a), Math.sin(a) * m)); if (m < 0) g.scale(1, -1);
      if (l.arma.fuego) { g.shadowColor = '#ff7a1a'; g.shadowBlur = alto * .12; }
      g.drawImage(i, -l.arma.agarre * w, -h * (l.arma.lejos ? .62 : .5), w, h); g.restore();
    };
    trazo([[pecho, ...tras]]);
    trazo([[cad, pies[1][0], pies[1][1], [pies[1][1][0] + m * alto * .045, pies[1][1][1]]], [cad, pies[0][0], pies[0][1], [pies[0][1][0] + m * alto * .045, pies[0][1][1]]], [cad, pecho, cuello]]);
    arma();
    trazo([[pecho, ...del]]);
    g.shadowBlur = 0;
    // Cabeza: su foto, o una cara con su inicial.
    const R = L.cabeza * alto, f = l.q.foto && imagen(l.q.foto);
    g.beginPath(); g.arc(cab[0], cab[1], R + alto * .014, 0, 7); g.fillStyle = borde; g.fill();
    g.beginPath(); g.arc(cab[0], cab[1], R, 0, 7); g.fillStyle = linea; g.fill();
    if (f && f.lista) { g.save(); g.clip(); g.drawImage(f, cab[0] - R, cab[1] - R, R * 2, R * 2); g.restore(); }
    else {
      const gris = l.estado === 'cae' || l.estado === 'muerto';
      g.strokeStyle = g.fillStyle = l.destello > 0 ? '#17090c' : l.color; g.lineWidth = alto * .012;
      for (const s of [.05, .6]) { const ex = cab[0] + m * R * s, ey = cab[1] - R * .12; g.beginPath(); if (gris) { g.moveTo(ex - R * .14, ey - R * .14); g.lineTo(ex + R * .14, ey + R * .14); g.moveTo(ex + R * .14, ey - R * .14); g.lineTo(ex - R * .14, ey + R * .14); g.stroke(); } else { g.ellipse(ex, ey, R * .13, R * .24, 0, 0, 7); g.fill(); } }
      if (l.estado !== 'fila') { g.beginPath(); g.moveTo(cab[0] - m * R * .1, cab[1] - R * .62); g.lineTo(cab[0] + m * R * .28, cab[1] - R * .42); g.lineTo(cab[0] + m * R * .8, cab[1] - R * .58); g.stroke(); }
      g.beginPath(); if (l.estado === 'gana' || l.estado === 'fila') g.arc(cab[0] + m * R * .32, cab[1] + R * .32, R * .3, 0, Math.PI); else { g.moveTo(cab[0] + m * R * .08, cab[1] + R * .5); g.lineTo(cab[0] + m * R * .58, cab[1] + R * .46); } g.stroke();
    }
    if (l.racha >= 3 && !o.simple) { g.font = `${alto * .16}px sans-serif`; g.textAlign = 'center'; g.fillText('👑', cab[0], cab[1] - R * 1.55); }
    g.restore();
    return { mano: [x + del[1][0], y - baja + del[1][1] - p[11] * alto] };
  }

  // ---------- La partida ----------
  class Arena {
    constructor(s) {
      this.s = s; this.fila = []; this.duelo = [null, null]; this.caidos = []; this.disparos = []; this.pausa = 0; this.reloj = 0;
      const quiere = opcion('escenario', 'coliseo');
      this.azar = quiere === 'azar'; this.fondo = ESCENARIOS.find(e => e.clave === quiere) || ESCENARIOS[Math.floor(Math.random() * ESCENARIOS.length)];
      for (const a of ARMAS) imagen(s.ruta + 'arte/' + a.clave + '.webp');
      this.barras = [0, 1].map(i => {
        const b = nodo('div', 'barra ' + (i ? 'der' : 'izq'));
        b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.tarde = nodo('i', 'tarde'); b.num = nodo('b'); b.vida.append(b.tarde, b.lleno, b.num); b.datos = nodo('div', 'barra-datos');
        b.append(b.quien, b.vida, b.datos); return b;
      });
      this.medio = nodo('div', 'barra-medio', 'VS'); s.arriba.append(this.barras[0], this.medio, this.barras[1]);
      this.pie = nodo('p', 'juego-pie'); s.abajo.append(this.pie); this.rotular();
    }
    medir() { const v = this.s.vista; this.alto = v.vertical ? 270 : 330; this.banca = Math.min(this.fondo.borde * 1080 + (v.vertical ? 138 : 120), v.y + v.alto - (v.vertical ? 190 : 175)); this.letra = Math.max(20, 11.5 / v.css); }
    get suelo() { return this.fondo.pie * 1080; }
    escenarios() { return [...ESCENARIOS.map(e => ({ ...e, puesto: !this.azar && e === this.fondo })), { clave: 'azar', nombre: 'Al azar: cambia con cada caída', puesto: this.azar }]; }
    escenario(c) { poner('escenario', c); this.azar = c === 'azar'; const e = ESCENARIOS.find(x => x.clave === c); if (e) this.fondo = e; this.medir(); }
    reglas() {
      return [{ dibujo: 'pocion', que: '1 moneda, una rosa', hace: `Entra tu muñeco con ${VIDA} de vida y 1 de daño. Otra rosa suma ${VIDA} de vida.` }, { dibujo: 'pocion', que: '5 monedas', hace: '30 de vida y 1 más de daño.' }, { dibujo: 'escudo', que: '10 monedas', hace: '50 de vida, 1 más de daño y un escudo.' },
        ...ARMAS.map(a => ({ dibujo: a.clave, que: `${a.desde} monedas`, hace: `${a.nombre}: ${a.dano} de daño por golpe y ${60 + Math.round(a.desde * .6)} de vida.` })), { dibujo: 'pocion', que: 'Seguir', hace: 'También entras con una vida gratis.' }, { dibujo: 'pocion', que: '50 toques a la pantalla', hace: '5 de vida si tu muñeco sigue en juego.' }];
    }
    reiniciar() { this.fila = []; this.duelo = [null, null]; this.caidos = []; this.disparos = []; this.pausa = 0; this.rotular(); }
    todos() { return [...this.duelo.filter(Boolean), ...this.fila]; }

    evento(e, q) {
      let l = this.todos().find(x => x.q.id === q.id);
      if (e.tipo === 'comentario' && l) l.globo = { t: recorta(e.texto, 28), v: 3.5 };
      if (e.tipo === 'likes' && l) { l.taps = (l.taps || 0) + e.cantidad; const v = Math.floor(l.taps / 50) * 5; l.taps %= 50; if (v) this.curar(l, Math.min(v, 100)); }
      if (e.tipo !== 'regalo' && e.tipo !== 'seguidor') return;
      const p = e.tipo === 'regalo' ? premio(e.monedas, e.cantidad) : premio(1, 1), nuevo = !l;
      if (nuevo) { if (this.fila.length > 300) return; l = new Luchador(q); this.fila.push(l); this.acomodar(0); l.recien = .6; }
      l.dano = Math.min(99, l.dano + p.dano); l.escudo = Math.min(2000, l.escudo + p.escudo);
      this.curar(l, p.vida, nuevo);
      if (p.arma) {
        if (!l.arma || p.arma.dano > l.arma.dano) { l.arma = p.arma; this.s.sonido.voz('arma', p.arma.desde >= 500); } else l.dano = Math.min(99, l.dano + 1);
        this.s.sonido.suena(p.arma.fuego ? 'dragon' : 'poder', .8); this.s.fx.chispas(l.x, this.cabezaY(l), 60, ['#ffc53d', '#fff', l.color], 700, 9); this.s.fx.golpe(8);
        this.s.fx.texto(l.x, this.cabezaY(l) - 60, p.arma.nombre, '#ffc53d', 62, 1.8);
      } else if (!nuevo) this.s.sonido.suena('poder', .4, 1.2, 300);
      this.rotular();
    }
    cabezaY(l) { return l.estado === 'fila' ? this.banca - 90 : this.suelo - this.alto; }
    curar(l, v, callado) { l.vida += v; l.tope = Math.max(l.tope, l.vida); if (!callado) { this.s.fx.texto(l.x, this.cabezaY(l) - 20, '+' + corta(v), '#7dff8a', 44, 1.2); if (v >= 60 && l.estado !== 'fila') this.s.sonido.voz('vida'); } }

    /** El primero de la fila salta de la grada al escenario. */
    subir(i) {
      const l = this.fila.shift(); if (!l) return;
      this.duelo[i] = l; l.mira = i ? -1 : 1; l.desdeX = l.sentado >= 0 ? l.x : 960 + (i ? 1 : -1) * this.s.vista.ancho * .55; l.desdeY = l.sentado >= 0 ? this.banca - this.suelo : 0; l.sentado = -1; l.enfria = .5; l.pon('sube', .75);
      this.s.sonido.uno('aire', 3, .8);
      if (this.duelo[1 - i]) this.s.sonido.voz('retador');
      this.rotular();
    }
    lejos() { return Math.min(this.s.vista.ancho * .27, 330); }
    paso(dt) {
      this.reloj += dt; if (this.cartel && (this.cartel.v += dt) > 1.5) this.cartel = null;
      this.acomodar(dt);
      const [a, b] = this.duelo;
      for (let i = 0; i < 2; i++) if (!this.duelo[i] && this.fila.length && !(this.pausa > 0)) { this.subir(i); break; }
      if (this.pausa > 0) this.pausa -= dt;
      const listos = a && b && a.estado !== 'sube' && b.estado !== 'sube' && a.vida > 0 && b.vida > 0;
      if (listos && !this.empezado) { this.empezado = true; this.espera = .9; this.s.sonido.suena('gong', .7); this.s.sonido.voz('pelea', true); this.grande('¡Pelea!'); }
      if (!a || !b) this.empezado = false;
      if (this.espera > 0) this.espera -= dt;
      for (let i = 0; i < 2; i++) if (this.duelo[i]) this.mover(this.duelo[i], this.duelo[1 - i], i, dt, listos && !(this.espera > 0));
      for (const c of this.caidos) { c.t += dt; c.destello -= dt; this.animar(c, dt); }
      this.caidos = this.caidos.filter(c => c.t < 3);
      for (const d of this.disparos) { d.x += d.v * dt; if ((d.x - d.a.x) * Math.sign(d.v) > 0) { d.x = 1e6 * Math.sign(d.v); this.impacto(d.de, d.a, d.falla, false); } }
      this.disparos = this.disparos.filter(d => Math.abs(d.x) < 1e5);
      if (a && b && a.estado !== 'sube' && b.estado !== 'sube') { const falta = this.alto * .42 - Math.abs(a.x - b.x); if (falta > 0) { const s = a.x <= b.x ? -1 : 1; a.x += s * falta / 2; b.x -= s * falta / 2; } }
      this.pintarBarras(dt);
    }
    /** Los que esperan se reparten sentados en el borde, a los lados de la pelea y debajo. */
    acomodar(dt) {
      const v = this.s.vista, hueco = this.hueco = Math.max(v.vertical ? 84 : 96, this.letra * 4.5), caben = Math.max(3, Math.floor((v.ancho - 40) / hueco)); this.caben = caben;
      const medio = (Math.min(caben, this.fila.length) - 1) / 2;
      this.fila.forEach((l, i) => {
        const x = 960 + (i - medio) * hueco, era = l.sentado; l.sentado = i < caben ? i : -1;
        l.x = era < 0 ? x : mezcla(l.x, x, Math.min(1, dt * 7)); l.t += dt; if (l.recien > 0) l.recien -= dt; if (l.globo && (l.globo.v -= dt) < 0) l.globo = null;
        const ola = Math.sin(l.t * 5 + i), anima = this.fiesta > 0 || (l.t % 7) < 1.6;
        l.mira = l.x < 960 ? 1 : -1;
        l.pose = anima ? [ola * 5, 0, 150 + ola * 22, 176, -150 - ola * 22, -176, 26, -6 + ola * 10, -26, 6 - ola * 10, 180, 0] : [2 + ola * 1.5, ola * 4, 24, 12, -24, -12, 28, 4 + ola * 5, -28, -4 + ola * 5, 0, 0];
      });
      if (this.fiesta > 0) this.fiesta -= dt;
    }
    mover(l, otro, i, dt, pelea) {
      l.t += dt; l.destello -= dt; if (l.globo && (l.globo.v -= dt) < 0) l.globo = null;
      const lado = i ? 1 : -1, prisa = 1 + Math.min(.9, this.fila.length * .06);
      if (l.estado === 'sube') {
        const k = Math.min(1, l.t / l.dura); l.x = mezcla(l.desdeX, 960 + lado * this.lejos(), suave(k)); l.y = l.desdeY * (1 - k) - Math.sin(k * Math.PI) * 330; l.giro = l.desdeY ? k * Math.PI * 2 : 0;
        if (k >= 1) { l.y = l.giro = 0; l.pon('quieto'); this.s.fx.polvo(l.x, this.suelo); this.s.fx.golpe(3); }
      } else if (l.estado === 'quieto') {
        l.enfria -= dt * prisa;
        if (otro && otro.vida > 0) l.mira = otro.x > l.x ? 1 : -1;
        const alcance = l.arma && l.arma.lejos ? 9e3 : this.alto * (l.arma ? .54 + l.arma.largo * .42 : .6), d = otro ? Math.abs(otro.x - l.x) : 0;
        if (pelea && l.enfria <= 0) {
          if (d > alcance) { l.x += l.mira * 330 * prisa * dt; l.corre = .1; } else this.atacar(l, otro, prisa);
        } else if (pelea && d < alcance * .8) l.x -= l.mira * 90 * dt;
        else if (!otro) l.x = mezcla(l.x, 960 + lado * this.lejos() * .5, Math.min(1, dt * 2));
        const orilla = Math.min(this.s.vista.ancho / 2 - 60, 620); l.x = tope(l.x, 960 - orilla, 960 + orilla);
        l.corre = (l.corre || 0) - dt;
      } else if (l.estado === 'ataca') {
        const g = l.golpes[l.n], paso = l.t / g.dura;
        if (!g.dado && paso > g.cuando) { g.dado = true; this.suelta(l, otro, g); }
        if (paso >= 1) { l.t = 0; l.n++; if (l.n >= l.golpes.length || !otro || otro.vida <= 0) { l.pon('quieto'); l.enfria = azar(.35, .95); } }
        else if (g.avanza && paso < g.cuando) l.x += l.mira * g.avanza * dt;
      } else if (l.estado === 'dolor' || l.estado === 'esquiva') {
        l.x -= l.mira * l.empuje * dt; l.empuje *= Math.exp(-dt * 8);
        if (l.t > l.dura) { l.pon('quieto'); l.enfria = Math.max(l.enfria, .12); }
      } else if (l.estado === 'gana' && l.t > l.dura) { l.pon('quieto'); l.enfria = .6; }
      this.animar(l, dt);
    }
    animar(l, dt) {
      let q, k = 14;
      if (l.estado === 'sube') q = P.salto;
      else if (l.estado === 'ataca') { const g = l.golpes[l.n], t = l.t / g.dura; q = t < g.cuando * .75 ? g.antes : t < g.cuando + .3 ? g.pega : P.guardia; k = 34; }
      else if (l.estado === 'dolor') { q = P.dolor; k = 30; } else if (l.estado === 'esquiva') { q = P.esquiva; k = 28; }
      else if (l.estado === 'gana') q = Math.floor(l.t * 4) % 2 ? P.gana : P.ganaB;
      else if (l.estado === 'cae') { l.vy += 2300 * dt; l.y = Math.min(0, l.y + l.vy * dt); if (l.y === 0 && l.vy > 0) { if (l.vy > 200) { this.s.fx.polvo(l.x, this.suelo, 10); this.s.fx.golpe(8); this.s.sonido.suena('roca', .5, 1.4); } l.vy *= -.28; l.vx *= .4; if (Math.abs(l.vy) < 90) l.vy = 0; } l.x += l.vx * dt; q = l.y < 0 ? P.cae : P.suelo; k = 12; }
      else if (l.corre > 0) q = Math.sin(l.t * 17) > 0 ? P.correA : P.correB;
      else q = pose(P.guardia, l.arma && l.arma.lejos ? P.apunta : P.respira, .5 + Math.sin(l.t * 6) * .5);
      l.pose = pose(l.pose, q, 1 - Math.exp(-dt * k));
    }
    atacar(l, otro, prisa) {
      const combo = Math.random() < .17, n = combo ? 3 + Math.floor(Math.random() * 3) : 1, a = l.arma;
      const puno = () => { const r = Math.random(); return r < .4 ? { antes: P.prepara, pega: P.directo } : r < .6 ? { antes: P.bajo, pega: P.gancho } : r < .8 ? { antes: P.patadaAntes, pega: P.patada } : { antes: P.arribaAntes, pega: P.abajo }; };
      const tajo = () => Math.random() < .6 ? { antes: P.arribaAntes, pega: P.abajo } : { antes: P.prepara, pega: P.directo };
      l.golpes = Array.from({ length: n }, (_, i) => ({ ...(a && a.lejos ? { antes: P.apunta, pega: P.retroceso } : a ? tajo() : puno()), dura: (combo ? .27 : .46) / Math.min(1.5, prisa), cuando: .42, avanza: a && a.lejos ? 0 : 230, falla: !combo && Math.random() < .22, combo: combo ? i + 1 : 0, ultimo: combo && i === n - 1 }));
      l.n = 0; l.pon('ataca');
    }
    suelta(l, otro, g) {
      if (!otro || otro.vida <= 0) return;
      if (l.arma && l.arma.lejos) { const m = l.mira; this.disparos.push({ x: l.x + m * this.alto * .45, y: this.suelo - this.alto * .56, v: m * 2100, de: l, a: otro, falla: g.falla }); this.s.sonido.suena('laser', .5, azar(.9, 1.15)); this.combinar(l, g); return; }
      this.s.sonido.uno('aire', 3, .45);
      this.impacto(l, otro, g.falla, true); this.combinar(l, g);
    }
    combinar(l, g) {
      if (g.combo < 2) return;
      if (g.ultimo) { this.grande(g.combo > 3 ? `¡Combo de ${g.combo}!` : '¡Combo!'); this.s.sonido.voz(g.combo > 3 ? 'combazo' : 'combo'); }
    }
    impacto(l, otro, falla, cerca) {
      if (otro.vida <= 0) return;
      const x = otro.x - l.mira * 18, y = this.suelo - this.alto * azar(.5, .82);
      if (falla) { if (otro.estado !== 'ataca') { otro.pon('esquiva', .32); otro.empuje = 420; } this.s.fx.texto(x, y - 215, 'Falló', '#e9d9c6', 44, .9); if (Math.random() < .35) this.s.sonido.voz('fallo'); return; }
      const critico = Math.random() < .1, d = Math.max(1, Math.round((l.dano + (l.arma ? l.arma.dano - 1 : 0)) * (critico ? 2 : 1)));
      const tapa = Math.min(otro.escudo, d); otro.escudo -= tapa; otro.vida -= d - tapa; otro.destello = .07;
      const c = tapa ? ['#ffe08a', '#fff'] : l.arma && l.arma.fuego ? ['#ff5a1a', '#ffc53d', '#fff'] : ['#ff4a3d', '#ffc53d', '#fff'];
      this.s.fx.chispas(x, y, critico ? 34 : 16, c, critico ? 760 : 460); this.s.fx.golpe(critico ? 12 : 4 + Math.min(8, d * .5));
      this.s.fx.texto(x, y - 220, (tapa && !(d - tapa) ? 'Escudo ' : '−') + d, critico ? '#ffc53d' : tapa ? '#ffe08a' : '#ff8a7a', critico ? 74 : 50, .95);
      if (tapa || (l.arma && !l.arma.lejos)) this.s.sonido.suena('acero', .4, azar(.9, 1.2)); this.s.sonido.uno('golpe', 6, critico ? 1 : .75);
      if (otro.vida <= 0) return this.caer(l, otro);
      if (otro.estado !== 'ataca' || critico) { otro.pon('dolor', .24); otro.empuje = critico ? 700 : 330; }
    }
    caer(l, otro) {
      const i = this.duelo.indexOf(otro); if (i < 0) return;
      otro.vida = 0; otro.pon('cae'); otro.vx = l.mira * azar(320, 520); otro.vy = -azar(620, 860); otro.y = -1; otro.giro = 0;
      this.duelo[i] = null; this.caidos.push(otro); this.pausa = 1.9; this.fiesta = 2.4; this.empezado = false;
      l.racha++; l.pon('gana', 1.7); this.curar(l, 10);
      this.s.sonido.suena('ko', .8); this.s.sonido.voz('nocaut', true); this.s.fx.golpe(20); this.s.fx.chispas(otro.x, this.suelo - this.alto * .6, 70, ['#ff4a3d', '#ffc53d', '#fff', otro.color], 900, 10);
      this.grande('¡Nocaut!');
      if (l.racha >= 3) setTimeout(() => { if (!this.s.cerrada && l.vida > 0) { this.s.sonido.voz('imparable', true); this.grande(`${recorta(l.nombre, 14)} lleva ${l.racha} seguidas`); } }, 1500);
      if (this.azar) setTimeout(() => { if (!this.s.cerrada) this.fondo = ESCENARIOS[(ESCENARIOS.indexOf(this.fondo) + 1 + Math.floor(Math.random() * (ESCENARIOS.length - 1))) % ESCENARIOS.length]; }, 1700);
      this.rotular();
    }
    grande(t) { this.cartel = { t, v: 0 }; }
    rotular() {
      const n = this.fila.length, vivos = this.duelo.filter(Boolean).length;
      this.pie.textContent = vivos + n === 0 ? 'Regala una rosa y tu muñeco sube a pelear' : vivos + n === 1 ? 'Falta un rival: regala una rosa para retarlo' : n > (this.caben || 5) ? `${n} esperan en la grada, ${n - this.caben} fuera de la vista` : n ? `${n === 1 ? 'Uno espera' : n + ' esperan'} en la grada. Regala una rosa para entrar` : 'Regala una rosa para entrar a la fila';
    }
    pintarBarras(dt) {
      this.duelo.forEach((l, i) => {
        const b = this.barras[i]; b.classList.toggle('vacia', !l);
        const p = l ? tope(l.vida / l.tope, 0, 1) : 0; b.p = l && b.de === l ? mezcla(b.p, p, Math.min(1, dt * 3)) : p; b.de = l;
        b.lleno.style.transform = `scaleX(${p})`; b.tarde.style.transform = `scaleX(${Math.max(p, b.p)})`;
        const texto = l ? [`${bandera(l.q.pais)} ${recorta(l.nombre, 16)}`.trim(), String(Math.ceil(l.vida)), `Daño ${l.dano + (l.arma ? l.arma.dano - 1 : 0)}${l.escudo ? ` · Escudo ${l.escudo}` : ''}${l.racha ? ` · ${l.racha} ${l.racha > 1 ? 'victorias' : 'victoria'}` : ''}`] : ['Falta alguien', '', 'Regala una rosa'];
        if (b.antes !== texto.join('|')) { b.antes = texto.join('|'); b.quien.textContent = texto[0]; b.num.textContent = texto[1]; b.datos.textContent = texto[2]; if (l) b.style.setProperty('--suyo', l.color); }
      });
    }

    pinta(g) {
      const v = this.s.vista, f = imagen(`${this.s.ruta}arte/${this.fondo.clave}.webp`);
      g.fillStyle = '#0e0709'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80);
      if (f.lista) g.drawImage(f, 0, 0, 1920, 1080);
      this.ambiente(g, v);
      const S = this.suelo, A = this.alto, B = this.banca;
      const sombra = (x, y, w) => { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x, y, w, w * .16, 0, 0, 7); g.fill(); };
      const ops = { ruta: this.s.ruta };
      for (const c of this.caidos) { g.globalAlpha = tope(3 - c.t, 0, 1); if (c.y === 0) sombra(c.x, S + 4, A * .4); muneco(g, c, c.x, S + c.y - (c.y === 0 ? A * .04 : 0), A, ops); g.globalAlpha = 1; }
      for (const l of this.duelo) if (l) { sombra(l.x, S + 4, A * .24 * (1 - Math.min(.6, -Math.min(0, l.y) / 600))); }
      // Al pegarse, cada nombre se hace a un lado.
      const [da, db] = this.duelo, junto = da && db ? Math.max(0, 200 - Math.abs(da.x - db.x)) / 2 : 0, aparte = l => junto && junto * (l === da ? Math.sign(da.x - db.x || -1) : Math.sign(db.x - da.x || 1));
      for (const l of this.duelo) if (l) {
        muneco(g, l, l.x, S + l.y, A, ops);
        if (l.escudo > 0) { g.strokeStyle = 'rgba(255,216,120,.55)'; g.lineWidth = 5; g.beginPath(); g.ellipse(l.x, S - A * .5 + l.y, A * .38, A * .56, 0, 0, 7); g.stroke(); }
        rotulo(g, `${bandera(l.q.pais)} ${recorta(l.nombre, 12)}`.trim(), l.x + aparte(l), S + l.y - A * 1.13 - (l.racha >= 3 ? A * .12 : 0), Math.max(v.vertical ? 27 : 31, 13 / v.css), l.color);
      }
      for (const d of this.disparos) { const m = Math.sign(d.v); g.globalCompositeOperation = 'lighter'; for (const [w, c] of [[26, 'rgba(255,110,20,.45)'], [11, '#ffd9a0']]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(d.x - m * 90, d.y); g.lineTo(d.x, d.y); g.stroke(); } g.globalCompositeOperation = 'source-over'; }
      // La grada: sentados en el borde, con su nombre debajo.
      const lado = v.vertical ? 122 : 134;
      if (this.fila.length) {
        const w = Math.min(v.ancho + 40, Math.min(this.caben, this.fila.length) * this.hueco + 70), x = 960 - w / 2, m = g.createLinearGradient(0, B, 0, B + 26);
        m.addColorStop(0, '#8a5a2a'); m.addColorStop(.16, '#3a2020'); m.addColorStop(1, '#160a0c'); g.fillStyle = m; g.beginPath(); g.roundRect(x, B - 2, w, 24, 6); g.fill();
        g.fillStyle = 'rgba(255,197,61,.75)'; g.fillRect(x + 5, B - 2, w - 10, 2.5);
      }
      for (const l of this.fila) if (l.sentado >= 0) {
        const salta = l.recien > 0 ? -Math.sin(l.recien / .6 * Math.PI) * 60 : 0;
        muneco(g, l, l.x, B - 5 + salta, lado, { sentado: true, corto: .45, simple: true });
        rotulo(g, recorta(l.nombre, 8), l.x, B + (v.vertical ? 74 : 62), this.letra, l.color, 'Nunito');
        if (l.arma) { const i = imagen(this.s.ruta + 'arte/' + l.arma.clave + '.webp'); if (i.lista) g.drawImage(i, l.x - 26, B + 26, 52, 52 * i.height / i.width); }
      }
      for (const l of [...this.fila.filter(x => x.sentado >= 0), ...this.duelo.filter(Boolean)]) if (l.globo) this.pintaGlobo(g, l, l.sentado >= 0 ? B - lado * .74 : S + l.y - A * 1.27);
      if (this.cartel) {
        const c = this.cartel, k = c.v / 1.5; { g.globalAlpha = k > .75 ? (1 - k) * 4 : 1; const caben = v.ancho * .92, tam = Math.min(v.vertical ? 104 : 116, caben / (c.t.length * .5)); rotulo(g, c.t, 960, v.y + v.alto * (v.vertical ? .33 : .245), tam * (k < .1 ? 1.8 - k * 8 : 1), '#ffc53d'); g.globalAlpha = 1; }
      }
    }
    pintaGlobo(g, l, y) {
      const v = this.s.vista; g.font = '24px Nunito, sans-serif'; const w = Math.min(g.measureText(l.globo.t).width + 28, 330), x = tope(l.x - w / 2, v.x + 8, v.x + v.ancho - w - 8);
      g.globalAlpha = Math.min(1, l.globo.v * 3); g.fillStyle = '#fff7ea'; g.beginPath(); g.roundRect(x, y - 44, w, 38, 14); g.fill(); g.beginPath(); g.moveTo(l.x - 9, y - 8); g.lineTo(l.x + 9, y - 8); g.lineTo(l.x, y + 6); g.fill();
      g.fillStyle = '#2a1216'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(l.globo.t, x + 14, y - 24, w - 28); g.globalAlpha = 1;
    }
    /** Lluvia en la azotea, brasas en el volcán, polen en la selva: cada escenario respira. */
    ambiente(g, v) {
      const t = this.reloj, c = this.fondo.clave;
      if (c === 'azotea') { g.strokeStyle = 'rgba(170,215,255,.22)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 70; i++) { const x = v.x + (i * 137.5 + t * 90) % v.ancho, y = v.y + (i * 211 + t * 1500) % (this.suelo - v.y); g.moveTo(x, y); g.lineTo(x - 5, y + 34); } g.stroke(); return; }
      const [col, n, sube] = { coliseo: ['#ffb84d', 26, 60], barco: ['#ffb070', 18, 40], volcan: ['#ffd23d', 44, 130], selva: ['#fff6b0', 26, 22] }[c];
      g.fillStyle = col; g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const y = v.y + v.alto - ((i * 173.3 + t * sube * (1 + i % 3 * .4)) % v.alto), x = v.x + (i * 251.7 + Math.sin(t * .8 + i) * 50 + v.ancho) % v.ancho; g.globalAlpha = .25 + .45 * Math.abs(Math.sin(t * 2 + i)); g.beginPath(); g.arc(x, y, 1.6 + i % 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  Juegos.registrar('arena', { titulo: 'Arena', musica: 'pelea', Juego: Arena, pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['700', 700], ['1000', 1000]], premio });
})();
