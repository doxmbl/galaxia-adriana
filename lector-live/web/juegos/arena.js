'use strict';
/* Arena: cada donación crea un muñeco con su nombre. Dos pelean arriba y los demás miran sentados hasta que uno cae. */
(() => {
  const { aves, imagen, mezcla, tope, azar, corta, recorta, rotulo, colorDe, bandera, opcion, poner, nodo, boton } = Juegos.util;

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
  // Lo que cuesta cada arma lo decide quien transmite; `rango` es su tamaño, que no cambia.
  for (const a of ARMAS) { const d = a.desde; a.rango = d; Object.defineProperty(a, 'desde', { get: () => { const l = Juegos.lista.arena ? Juegos.edicion('arena').premios : []; const p = l.find(p => p.k === a.clave); return p ? p.monedas : d; } }); }
  const VIDA = 20, POCION = 8, SUBITA = 60;
  /** Lo que da un regalo según lo que vale cada uno. */
  function premio(monedas, cantidad) {
    const uno = Math.max(1, monedas / cantidad), arma = ARMAS.filter(a => uno >= a.desde).sort((a, b) => b.rango - a.rango)[0] || null;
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
    bloqueo: [-8, 8, 120, 172, 100, 164, 30, 0, -24, -36, 172, 0],
    voladoraAntes: [10, 0, 40, 130, -30, 60, 70, -50, -10, -80, 150, 0],
    voladora: [-40, 22, 30, 110, -70, -30, 84, 86, 34, -74, 150, 0],
    barrida: [34, -10, 60, 95, -50, -20, 97, 95, 14, -118, 60, 0],
    bola: [62, 34, 70, -10, 60, -20, 112, -16, 104, -26, 60, .1],
    aterriza: [30, -20, 30, 6, -70, -120, 78, -6, 12, -92, 60, 0],
    levanta: [52, 6, 40, 16, 20, 8, 74, -24, 10, -88, 60, 0],
    flexArriba: [50, -20, 4, 4, 0, 0, -76, -76, -79, -79, 90, 0],
    flexAbajo: [74, -30, -78, 58, -80, 56, -84, -84, -87, -87, 90, 0],
    biceps: [0, -6, 96, 186, -96, -186, 18, 4, -18, -4, 190, 0],
    bicepsB: [6, 4, 84, 160, -84, -160, 22, -6, -14, -8, 165, 0],
    dab: [10, 26, 118, 118, -112, -112, 22, -4, -20, -8, 118, 0],
    dabB: [-10, -14, -112, -112, 118, 118, 20, 4, -22, -4, -112, 0],
    flossA: [9, 0, 44, 40, 30, 28, 6, -4, -24, -8, 60, 0],
    flossB: [-9, 0, -44, -40, -30, -28, 24, 8, -6, 4, -30, 0],
    discoA: [6, -8, 158, 166, -36, 60, 26, -8, -14, -4, 166, .02],
    discoB: [-4, 8, 24, -30, -50, 40, 12, 4, -26, -14, -10, 0],
    llamaA: [6, -4, 78, 92, -30, 60, 26, -4, -20, -34, 120, 0],
    llamaB: [2, -8, 78, 168, -30, 60, 26, -4, -20, -34, 190, 0],
    jadeaA: [40, 12, 20, 6, 10, -2, 22, -12, -14, -30, 20, 0],
    jadeaB: [46, 18, 24, 2, 14, -6, 25, -16, -16, -34, 14, 0],
    patasA: [0, -4, 150, 176, -150, -176, 14, 2, -14, -2, 180, 0],
  };
  const pose = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const suave = t => t * t * (3 - 2 * t);
  /** Bailes y rutinas: poses entre las que va y viene, y a qué velocidad. */
  const RUTINAS = {
    brinca: [P.gana, P.ganaB, 9], disco: [P.discoA, P.discoB, 7], floss: [P.flossA, P.flossB, 13], dab: [P.dab, P.dabB, 4.5], biceps: [P.biceps, P.bicepsB, 6], giros: [P.patasA, P.gana, 5],
    flexiones: [P.flexArriba, P.flexAbajo, 5.5], sombra: [P.guardia, P.directo, 9], sombra2: [P.bajo, P.gancho, 8], patadas: [P.patadaAntes, P.patada, 7], llama: [P.llamaA, P.llamaB, 11], aterriza: [P.aterriza, P.aterriza, 1],
  };
  const BAILES = ['brinca', 'disco', 'floss', 'dab', 'biceps', 'giros'], SOLO = ['sombra', 'sombra2', 'patadas', 'flexiones', 'flexiones', 'biceps', 'floss', 'disco', 'giros'];
  const alAzar = l => l[Math.floor(Math.random() * l.length)];
  /** Lo que hace cada quien mientras espera sentado: recibe la onda, su reloj y si hay pelea. */
  const GRADA = {
    quieto: o => [2 + o * 1.5, o * 4, 24, 12, -24, -12, 28, 4 + o * 5, -28, -4 + o * 5, 0, 0],
    saluda: o => [o * 5, -4, 150 + o * 22, 176, -24, -12, 26, -6 + o * 8, -26, 6 - o * 8, 180, 0],
    anima: o => [o * 5, 0, 150 + o * 22, 176, -150 - o * 22, -176, 26, -6 + o * 10, -26, 6 - o * 10, 180, 0],
    palmas: (o, t) => { const a = Math.abs(Math.sin(t * 9)) * 34; return [4, a * .2, 62 + a, 118, 62 - a, 118, 28, 4, -28, -4, 0, 0]; },
    baila: (o, t) => [Math.sin(t * 6) * 17, -Math.sin(t * 6) * 14, 90 + o * 40, 170, -90 + o * 40, -170, 28 + o * 8, 4 + o * 16, -28 + o * 8, -4 + o * 16, 0, 0],
    senala: o => [14, -4, 92 + o * 6, 90, -24, -12, 30, 6, -28, -4, 0, 0],
    patalea: (o, t) => [-8, 2, -30, -14, -40, -20, 40 + Math.sin(t * 8) * 26, 14 + Math.sin(t * 8) * 34, 40 - Math.sin(t * 8) * 26, 14 - Math.sin(t * 8) * 34, 0, 0],
    duerme: (o, t) => [16 + Math.sin(t * 1.6) * 4, 26 + Math.sin(t * 1.6) * 5, 12, 20, -4, 14, 28, 2, -26, -2, 0, 0],
  };

  class Luchador {
    constructor(q) { this.q = q; this.color = colorDe(q.id); this.vida = 0; this.tope = 0; this.dano = 1; this.escudo = 0; this.arma = null; this.racha = 0; this.x = 960; this.y = 0; this.mira = 1; this.pose = P.guardia.slice(); this.estado = 'fila'; this.t = Math.random() * 9; this.giro = 0; this.destello = 0; this.globo = null; this.sentado = -1; }
    get nombre() { return this.q.nombre; }
    pon(estado, dura = 0) { this.estado = estado; this.t = 0; this.dura = dura; this.giro = this.vuelta = 0; }
  }

  function muneco(g, l, x, y, alto, o = {}) {
    // La vuelta gira al muñeco sobre sí mismo, como un trompo.
    const p = l.pose, m = l.mira * (l.vuelta ? Math.cos(l.vuelta) : 1), r = Math.PI / 180;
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
    if (!o.simple && !(l.estado === 'cae' && l.y === 0)) {
      const t = o.t || 0, viento = tope((l.x - (l.xa === undefined ? l.x : l.xa)) * m * .02, -.2, 1);
      if (l.racha >= 2) {
        // Capa de campeón, desde dos victorias.
        const n = 5, orilla = []; for (let k = 0; k <= n; k++) { const f = k / n; orilla.push([pecho[0] - m * alto * (.03 + f * (.13 + viento * .22) + Math.sin(t * 7 - f * 4) * .022 * f), pecho[1] + alto * f * (.44 - Math.max(0, viento) * .24)]); }
        g.beginPath(); g.moveTo(pecho[0] + m * alto * .03, pecho[1] - alto * .01); for (const q of orilla) g.lineTo(...q); g.lineTo(cad[0] + m * alto * .02, cad[1] + alto * .1); g.closePath();
        g.fillStyle = l.color; g.globalAlpha *= .85; g.fill(); g.globalAlpha /= .85; g.lineWidth = alto * .012; g.strokeStyle = l.racha >= 5 ? '#ffc53d' : 'rgba(0,0,0,.45)'; g.stroke();
      }
      for (const s of [0, 1]) { g.beginPath(); g.moveTo(cab[0] - m * L.cabeza * alto * .8, cab[1] - L.cabeza * alto * .3); for (let k = 1; k <= 5; k++) g.lineTo(cab[0] - m * alto * (.08 + k * (.03 + viento * .02)), cab[1] - alto * (.03 - k * (.018 + s * .012) * (1 - viento)) + Math.sin(t * 9 - k + s * 2) * alto * .004 * k); g.lineWidth = alto * .02; g.strokeStyle = s ? '#fff7ea' : l.color; g.stroke(); }
    }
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
    if (!o.simple) { g.save(); g.beginPath(); g.arc(cab[0], cab[1], R, 0, 7); g.clip(); g.fillStyle = l.color; g.fillRect(cab[0] - R, cab[1] - R * .82, R * 2, R * .3); g.restore(); }
    if (l.racha >= 3 && !o.simple) { g.font = `${alto * .16}px sans-serif`; g.textAlign = 'center'; g.fillText('👑', cab[0], cab[1] - R * 1.55); }
    g.restore();
    if (o.simple) return null;
    const aqui = q => [x + q[0], y - baja + q[1] - p[11] * alto], a = p[10] * r, n = l.arma ? l.arma.largo * alto * (1 - l.arma.agarre) : 0;
    return { mano: aqui(del[1]), pie: aqui(pies[0][1]), punta: aqui([del[1][0] + Math.sin(a) * n * m, del[1][1] + Math.cos(a) * n]) };
  }

  // ---------- La partida ----------
  class Arena {
    constructor(s) {
      this.s = s; this.fila = []; this.duelo = [null, null]; this.caidos = []; this.disparos = []; this.pausa = 0; this.reloj = 0; this.vacio();
      const quiere = opcion('escenario', 'coliseo');
      this.azar = quiere === 'azar'; this.fondo = ESCENARIOS.find(e => e.clave === quiere) || ESCENARIOS[Math.floor(Math.random() * ESCENARIOS.length)];
      for (const a of ARMAS) imagen(s.ruta + 'arte/' + a.clave + '.webp');
      this.barras = [0, 1].map(i => {
        const b = nodo('div', 'barra ' + (i ? 'der' : 'izq'));
        b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.tarde = nodo('i', 'tarde'); b.num = nodo('b'); b.vida.append(b.tarde, b.lleno, b.num); b.datos = nodo('div', 'barra-datos');
        b.append(b.quien, b.vida, b.datos); return b;
      });
      this.medio = nodo('div', 'barra-medio', 'VS'); s.arriba.append(this.barras[0], this.medio, this.barras[1]);
      this.rotular();
    }
    /** Lo que da cada cantidad de monedas, para que el chat lo sepa sin abrir el menú. */
    pistas() {
      return [['pocion', 1, `${VIDA} de vida`], ['pocion', 5, '+1 de daño'], ['escudo', 10, 'Escudo y daño'], ...ARMAS.map(a => [a.clave, a.desde, a.nombre]), ...Juegos.edicion('arena').eventos.filter(x => x.si && x.monedas).map(x => [x.icono, x.monedas, x.nombre])].sort((a, b) => a[1] - b[1]);
    }
    medir() { const v = this.s.vista; this.alto = v.vertical ? 270 : 330; this.banca = Math.min(this.fondo.borde * 1080 + (v.vertical ? 138 : 120), v.y + v.alto - (this.s.abajo.offsetHeight + 42) / v.css); this.letra = Math.max(20, 11.5 / v.css); }
    get suelo() { return this.fondo.pie * 1080; }
    escenarios() { return [...ESCENARIOS.map(e => ({ ...e, puesto: !this.azar && e === this.fondo })), { clave: 'azar', nombre: 'Al azar: cambia con cada caída', puesto: this.azar }]; }
    escenario(c) { poner('escenario', c); this.azar = c === 'azar'; const e = ESCENARIOS.find(x => x.clave === c); if (e) this.fondo = e; this.medir(); }
    reglas() {
      return [{ dibujo: 'pocion', que: '1 moneda, una rosa', hace: `Entra tu muñeco con ${VIDA} de vida y 1 de daño. Otra rosa suma ${VIDA} de vida.` }, { dibujo: 'pocion', que: '5 monedas', hace: '30 de vida y 1 más de daño.' }, { dibujo: 'escudo', que: '10 monedas', hace: '50 de vida, 1 más de daño y un escudo.' },
        ...ARMAS.map(a => ({ dibujo: a.clave, que: `${a.desde} monedas`, hace: `${a.nombre}: ${a.dano} de daño por golpe y ${60 + Math.round(a.desde * .6)} de vida.` })), ...Juegos.edicion('arena').eventos.filter(x => x.si && x.monedas).map(x => ({ icono: x.icono, que: `${x.nombre}, desde ${x.monedas} monedas`, hace: x.hace })), { dibujo: 'pocion', que: 'Poción del cielo', hace: `Cae en plena pelea. Quien la agarra recupera ${POCION} de vida.` }, { dibujo: 'katana', que: 'Muerte súbita', hace: 'Si una pelea pasa de un minuto, los golpes hacen el triple.' }, { dibujo: 'pocion', que: 'Seguir', hace: 'También entras con una vida gratis.' }, { dibujo: 'pocion', que: '50 toques a la pantalla', hace: '5 de vida si tu muñeco sigue en juego.' }];
    }
    // ---------- Eventos ----------
    lanzar(k, q) {
      const S = this.s.sonido, fx = this.s.fx, D = this.duelo.filter(l => l && l.vida > 0), mio = q && this.todos().find(l => l.q.id === q.id), R = this.reloj, sube = (l, t, c) => fx.texto(l.x, this.cabezaY(l) - 30, t, c, 46, 1.4);
      const E = this.efecto = this.efecto || {}, dice = t => this.grande(q ? `${t} (${recorta(q.nombre, 10)})` : t);
      const dano = (l, n) => { const tapa = Math.min(l.escudo, n); l.escudo -= tapa; l.vida -= n - tapa; l.destello = .1; sube(l, '−' + corta(n), '#ff8a7a'); if (l.vida <= 0) { const o = this.duelo.find(x => x && x !== l); if (o && o.estado !== 'sube') this.caer(o, l); else l.vida = 1; } };
      if (k === 'lluvia') { dice('¡Lluvia de monedas!'); fx.confeti(this.s.vista, 110, ['#ffc53d', '#ffe38f', '#d98a12']); for (const l of this.todos()) this.curar(l, 10, l.estado === 'fila'); S.suena('poder', .8, 1.3); }
      else if (k === 'doble') { dice('¡Doble daño!'); E.doble = R + 15; S.suena('gong', .8, 1.2); for (const l of D) fx.chispas(l.x, this.suelo - this.alto * .5, 40, ['#ff4a3d', '#ffc53d'], 600, 9); }
      else if (k === 'escudo') { dice('¡Escudo para todos!'); for (const l of this.todos()) { l.escudo = Math.min(2000, l.escudo + 40); if (l.estado !== 'fila') sube(l, '+40 escudo', '#ffe08a'); } S.suena('acero', .8, .8); }
      else if (k === 'curacion') { dice('¡Curación!'); for (const l of D) this.curar(l, Math.max(20, l.tope - l.vida)); S.suena('poder', .9, 1.4); }
      else if (k === 'congelar') { const l = D.filter(l => l !== mio)[Math.floor(Math.random() * D.filter(l => l !== mio).length)]; if (!l) return; dice('¡Congelado!'); l.hielo = 4; S.suena('acero', .8, 1.7); fx.chispas(l.x, this.suelo - this.alto * .5, 50, ['#9fe8ff', '#fff'], 500, 9); }
      else if (k === 'terremoto') { dice('¡Terremoto!'); fx.golpe(26); this.susto = 2; S.suena('derrumbe', .9); for (const l of D) if (l.estado !== 'sube') { dano(l, Math.max(3, Math.round(l.tope * .08))); if (l.vida > 0 && !(l.hielo > 0)) { l.pon('vuela'); l.y = Math.min(l.y, -1); l.vy = -azar(600, 820); l.vx = 0; } fx.onda(l.x, this.suelo, 320); } }
      else if (k === 'meteoritos') { dice('¡Meteoritos!'); this.meteoros = this.meteoros || []; for (let i = 0; i < 7; i++) this.meteoros.push({ falta: .3 + i * .35, v: 0, x: 960 + azar(-1, 1) * this.lejos() * 1.3 }); S.suena('dragon', .7, .8); }
      else if (k === 'jefe') { if (this.todos().some(l => l.q.id === 'jefe')) { const l = this.todos().find(l => l.q.id === 'jefe'); this.curar(l, 200); dice('El Gigante se enfurece'); return; } dice('¡Llega el Gigante!'); const l = new Luchador({ id: 'jefe', nombre: 'El Gigante', foto: null, pais: null }); l.color = '#ff4a3d'; l.talla = 1.35; l.dano = 4; l.arma = ARMAS[2]; this.fila.unshift(l); this.curar(l, 400, true); this.acomodar(0); S.voz('gigante', true); S.suena('cuerno', .9); }
      else if (k === 'robo') { dice('¡Robo de vida!'); E.robo = R + 15; S.suena('poder', .8, .7); }
      else if (k === 'revancha') { const u = (this.ultimos || []).pop(); if (!u || this.todos().some(l => l.q.id === u.q.id)) { dice('Aún no hay a quién revivir'); return; } dice(`¡Revancha de ${recorta(u.nombre, 12)}!`); const l = new Luchador(u.q); l.dano = u.dano; l.arma = u.arma; this.fila.unshift(l); this.curar(l, Math.max(20, Math.round(u.tope * .5)), true); this.acomodar(0); S.voz('retador', true); }
      this.rotular();
    }
    /** Piedras de fuego que caen sobre el escenario. */
    caen(dt) {
      if (!this.meteoros || !this.meteoros.length) return; for (const m of this.meteoros) { if ((m.falta -= dt) > 0) continue; m.v += dt / .55; if (m.v < 1 || m.dio) continue; m.dio = true; this.s.fx.onda(m.x, this.suelo, 240, '#ff8a3d'); this.s.fx.chispas(m.x, this.suelo - 20, 34, ['#ff5a1a', '#ffc53d', '#fff'], 700, 10); this.s.fx.golpe(9); this.s.sonido.suena('roca', .6, 1.1, 80);
        for (const l of this.duelo) if (l && l.vida > 0 && l.estado !== 'sube' && Math.abs(l.x - m.x) < 120) { const n = Math.max(3, Math.round(l.tope * .07)); l.vida = Math.max(1, l.vida - n); l.destello = .1; this.s.fx.texto(l.x, this.suelo - this.alto, '−' + corta(n), '#ff8a7a', 48, .9); } }
      this.meteoros = this.meteoros.filter(m => !m.dio);
    }
    pintaMeteoros(g) { for (const m of this.meteoros || []) { if (m.falta > 0) continue; const y0 = this.s.vista.y - 80; g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 7; k++) { const q = Math.max(0, m.v - k * .06); g.globalAlpha = .7 - k * .09; g.fillStyle = k < 2 ? '#fff1b0' : '#ff7a1a'; g.beginPath(); g.arc(mezcla(m.x - 260, m.x, q), mezcla(y0, this.suelo, q), 30 - k * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } }
    reiniciar() { this.efecto = {}; this.meteoros = []; this.ultimos = []; this.fila = []; this.duelo = [null, null]; this.caidos = []; this.disparos = []; this.pausa = 0; this.vacio(); this.rotular(); }
    vacio() { this.almas = []; this.rosas = []; this.corazones = []; this.caja = null; this.sorpresa = azar(9, 15); this.pelea = 0; this.lento = 0; this.ritmo = 1; this.ola = -1; this.camara = { x: 960, y: 540, z: 1 }; }
    todos() { return [...this.duelo.filter(Boolean), ...this.fila]; }

    evento(e, q) {
      let l = this.todos().find(x => x.q.id === q.id);
      if (e.tipo === 'comentario' && l) l.globo = { t: recorta(e.texto, 28), v: 3.5 };
      if (e.tipo === 'likes') for (let k = Math.min(5, Math.ceil(e.cantidad / 4)); k-- && this.corazones.length < 36;) this.corazones.push({ x: (l ? l.x : 960 + azar(-.45, .45) * this.s.vista.ancho) + azar(-90, 90), y: azar(-70, 20) + (l && l.estado !== 'fila' ? this.suelo - this.alto * .6 : this.banca - 60), v: 0, r: azar(11, 21), f: azar(0, 6), c: l ? l.color : '#ff4a6a' });
      if (e.tipo === 'likes' && l) { l.taps = (l.taps || 0) + e.cantidad; const v = Math.floor(l.taps / 50) * 5; l.taps %= 50; if (v) this.curar(l, Math.min(v, 100)); }
      if (e.tipo !== 'regalo' && e.tipo !== 'seguidor') return;
      const p = e.tipo === 'regalo' ? premio(e.monedas, e.cantidad) : premio(1, 1), nuevo = !l;
      if (nuevo) { if (this.fila.length > 300) return; l = new Luchador(q); this.fila.push(l); this.acomodar(0); l.recien = .6; }
      l.dano = Math.min(99, l.dano + p.dano); l.escudo = Math.min(2000, l.escudo + p.escudo);
      this.curar(l, p.vida, nuevo);
      if (p.arma) {
        if (!l.arma || p.arma.dano > l.arma.dano) { l.arma = p.arma; this.s.sonido.voz('arma', p.arma.rango >= 500); } else l.dano = Math.min(99, l.dano + 1);
        this.s.sonido.suena(p.arma.fuego ? 'dragon' : 'poder', .8); this.s.fx.chispas(l.x, this.cabezaY(l), 60, ['#ffc53d', '#fff', l.color], 700, 9); this.s.fx.golpe(8);
        // Si llegan varias a la vez, cada nombre sale en su renglón.
        this.renglon = this.reloj - (this.armaEn || -9) < 1.6 ? (this.renglon + 1) % 4 : 0; this.armaEn = this.reloj;
        this.s.fx.texto(l.x, this.cabezaY(l) - 130 - this.renglon * 60, p.arma.nombre, '#ffc53d', this.s.vista.vertical ? 46 : 56, 1.6);
      } else if (!nuevo) this.s.sonido.suena('poder', .4, 1.2, 300);
      this.rotular();
    }
    cabezaY(l) { return l.estado === 'fila' ? this.banca - 90 : this.suelo - this.alto; }
    curar(l, v, callado) { l.vida += v; l.tope = Math.max(l.tope, l.vida); if (!callado) { this.s.fx.texto(l.x, this.cabezaY(l) - 20, '+' + corta(v), '#7dff8a', 44, 1.2); if (v >= 60 && l.estado !== 'fila') this.s.sonido.voz('vida'); } }

    /** El primero de la fila salta de la grada al escenario. */
    subir(i) {
      const l = this.fila.shift(); if (!l) return;
      const sentado = l.sentado >= 0, lado = i ? 1 : -1; l.rebote = 0;
      this.duelo[i] = l; l.mira = i ? -1 : 1; l.desdeX = l.sentado >= 0 ? l.x : 960 + (i ? 1 : -1) * this.s.vista.ancho * .55; l.desdeY = l.sentado >= 0 ? this.banca - this.suelo : 0; l.sentado = -1; l.enfria = .5;
      // Cada quien entra a su manera; con arma grande, siempre bajo un rayo.
      l.entra = l.arma && l.arma.rango >= 500 ? 'rayo' : alAzar(sentado ? ['salto', 'trompo', 'rayo', 'rueda'] : ['corre', 'rueda', 'rayo', 'salto']);
      if (l.entra === 'rayo') { l.desdeX = 960 + lado * this.lejos(); l.desdeY = this.s.vista.y - this.suelo - 60; } l.pon('sube', { rayo: .5, corre: .9, rueda: .85 }[l.entra] || .75);
      this.s.sonido.uno('aire', 3, .8);
      if (this.duelo[1 - i]) this.s.sonido.voz('retador');
      this.rotular();
    }
    /** Desde dónde pega cada quien para que la punta llegue al rival sin atravesarlo. */
    medida(l) { return this.alto * (!l.arma ? .52 : l.arma.lejos ? .9 : .3 + l.arma.largo * (1 - l.arma.agarre)); }
    /** Cada quien pelea de su lado: nunca se encaja con el otro ni lo cruza. */
    separar(a, b, dt) {
      const falta = this.alto * .5 - (b.x - a.x); if (falta <= 0) return;
      const va = Math.min(falta, 900 * dt), x = a.x, y = b.x; a.x -= va / 2; b.x += va / 2; this.dentro(a); this.dentro(b);
      // Contra el borde, lo que uno no puede ceder lo cede el otro.
      const resta = va - (x - a.x) - (b.x - y); if (resta > 0) { a.x -= resta; b.x += resta; this.dentro(a); this.dentro(b); }
    }
    lejos() { return Math.min(this.s.vista.ancho * .27, 330); }
    paso(dt) {
      this.efectos(dt); this.caen(dt);
      this.reloj += dt; if (this.cartel && (this.cartel.v += dt) > 1.5) this.cartel = null;
      this.acomodar(dt);
      const [a, b] = this.duelo;
      for (let i = 0; i < 2; i++) if (!this.duelo[i] && this.fila.length && !(this.pausa > 0)) { this.subir(i); break; }
      if (this.pausa > 0) this.pausa -= dt;
      const listos = a && b && a.estado !== 'sube' && b.estado !== 'sube' && a.vida > 0 && b.vida > 0;
      if (listos && !this.empezado) { this.empezado = true; this.espera = .9; this.s.sonido.suena('gong', .7); this.s.sonido.voz('pelea', true); this.grande('¡Pelea!'); }
      if (!a || !b) this.empezado = false;
      if (this.espera > 0) this.espera -= dt;
      for (let i = 0; i < 2; i++) if (this.duelo[i] && this.duelo[i].hielo > 0) { const l = this.duelo[i]; l.hielo -= dt; l.t += 0; if (l.y < 0) l.y = Math.min(0, l.y + 1500 * dt); } else if (this.duelo[i]) this.mover(this.duelo[i], this.duelo[1 - i], i, dt, listos && !(this.espera > 0));
      for (const c of this.caidos) { c.t += dt; c.destello -= dt; this.animar(c, dt); if (!c.alma && c.t > .95) { c.alma = true; this.almas.push({ x: c.x, y: this.suelo - 50, v: 0, c: c.color }); } }
      if (listos && !(this.espera > 0)) {
        this.pelea += dt;
        if (this.pelea > SUBITA && !this.subita) { this.subita = true; this.grande('¡Muerte súbita!'); this.s.sonido.suena('gong', .8, .7); this.s.fx.golpe(14); }
        if (!this.caja && (this.sorpresa -= dt) <= 0) { this.sorpresa = azar(12, 20); this.caja = { x: 960 + azar(-.5, .5) * this.lejos() * 1.6, y: this.s.vista.y - 60, v: 0 }; }
      } else if (!a || !b) { this.pelea = 0; this.subita = false; }
      this.caidos = this.caidos.filter(c => c.t < 3);
      for (const d of this.disparos) { d.x += d.v * dt; if ((d.x - d.a.x) * Math.sign(d.v) > 0) { d.x = 1e6 * Math.sign(d.v); this.impacto(d.de, d.a, d.falla, false); } }
      this.disparos = this.disparos.filter(d => Math.abs(d.x) < 1e5);
      if (a && b && a.estado !== 'sube' && b.estado !== 'sube') this.separar(a, b, dt);
      this.pintarBarras(dt);
    }
    /** Los que esperan se reparten sentados en el borde, a los lados de la pelea y debajo. */
    acomodar(dt) {
      const v = this.s.vista, hueco = this.hueco = Math.max(v.vertical ? 84 : 96, this.letra * 4.5), caben = Math.max(3, Math.floor((v.ancho - 40) / hueco)); this.caben = caben;
      const medio = (Math.min(caben, this.fila.length) - 1) / 2;
      this.fila.forEach((l, i) => {
        const x = 960 + (i - medio) * hueco, era = l.sentado; l.sentado = i < caben ? i : -1;
        l.x = era < 0 ? x : mezcla(l.x, x, Math.min(1, dt * 7)); l.t += dt; if (l.recien > 0) l.recien -= dt; if (l.globo && (l.globo.v -= dt) < 0) l.globo = null;
        l.mira = l.x < 960 ? 1 : -1;
        // Nadie se queda quieto: cada quien cambia de gesto cuando le toca, y la ola pasa de uno en uno.
        if ((l.modoDura = (l.modoDura || 0) - dt) <= 0) { l.modo = this.empezado ? alAzar(['quieto', 'anima', 'palmas', 'senala', 'baila', 'patalea', 'saluda']) : alAzar(['quieto', 'duerme', 'patalea', 'baila', 'saluda', 'palmas']); l.modoDura = azar(1.8, 4.5); }
        const onda = Math.sin(l.t * 5 + i), turno = this.ola >= 0 ? tope((this.ola - i * .13) / .5, 0, 1) : 0, salta = Math.sin(turno * Math.PI);
        const modo = salta > 0 || this.susto > 0 ? 'anima' : this.fiesta > 0 ? (i % 3 ? 'palmas' : 'anima') : l.modo;
        l.rebote = -salta * 46 - (this.fiesta > 0 ? Math.abs(Math.sin(l.t * 8 + i * 1.7)) * 20 : modo === 'baila' ? Math.abs(Math.sin(l.t * 6)) * 7 : 0);
        l.duerme = modo === 'duerme'; l.pose = pose(l.pose, GRADA[modo](onda, l.t, i), dt ? 1 - Math.exp(-dt * 13) : 1);
      });
      if (this.fiesta > 0) this.fiesta -= dt; if (this.susto > 0) this.susto -= dt;
      if (this.ola >= 0 && (this.ola += dt) > this.fila.length * .13 + .6) this.ola = -1;
      if (this.ola < 0 && this.fila.length > 3 && Math.random() < dt * .09) this.ola = 0;
    }
    mover(l, otro, i, dt, pelea) {
      l.t += dt; l.destello -= dt; if (l.globo && (l.globo.v -= dt) < 0) l.globo = null;
      if (l.estado !== 'sube' && l.estado !== 'vuela' && l.estado !== 'ataca' && l.y < 0) l.y = Math.min(0, l.y + 1500 * dt);
      const lado = i ? 1 : -1, prisa = 1 + Math.min(.9, this.fila.length * .06);
      if (l.estado === 'sube') {
        const k = Math.min(1, l.t / l.dura), e = l.entra, cae = e === 'rayo'; l.x = mezcla(l.desdeX, 960 + lado * this.lejos(), suave(k)); l.mira = l.x < 960 ? 1 : -1;
        l.y = cae ? l.desdeY * (1 - k * k) : l.desdeY * (1 - k) - Math.sin(k * Math.PI) * (e === 'corre' ? 0 : e === 'rueda' ? (l.desdeY ? 190 : 0) : 330);
        l.giro = e === 'salto' && l.desdeY ? k * Math.PI * 2 : e === 'rueda' ? k * Math.PI * 6 : 0; l.vuelta = e === 'trompo' || cae ? k * Math.PI * 6 : 0;
        if ((e === 'corre' || e === 'rueda') && l.y > -8 && Math.random() < dt * 24) this.s.fx.polvo(l.x, this.suelo, 1);
        if (k >= 1) {
          l.y = 0; l.pon('luce', cae ? .55 : e === 'corre' ? .1 : .3); l.rutina = 'aterriza'; this.s.fx.polvo(l.x, this.suelo, cae ? 16 : 8); this.s.fx.golpe(cae ? 13 : 3);
          if (cae) { l.rayo = .4; this.s.fx.onda(l.x, this.suelo, 300, l.color); this.s.fx.chispas(l.x, this.suelo - 20, 40, ['#fff', '#ffe9b8', l.color], 760, 8); this.s.sonido.suena('roca', .6, 1.1); }
        }
      } else if (l.estado === 'luce') {
        if (l.rutina === 'giros') l.vuelta = l.t * 9;
        if (l.rutina === 'flexiones') { const n = Math.floor(l.t * 5.5 / 6.283); if (n !== l.cuenta) { l.cuenta = n; if (n > 0) this.s.fx.texto(l.x, this.suelo - this.alto * .62, String(n), l.color, 46, .7); } }
        // Con rival delante se acaban los bailes.
        if (l.t > l.dura || (otro && otro.vida > 0 && l.t > .9 && l.rutina !== 'aterriza')) { l.pon('quieto'); l.enfria = otro ? .15 : azar(.3, .9); }
      } else if (l.estado === 'vuela') {
        l.vy += 2300 * dt; l.y += l.vy * dt; l.x += l.vx * dt; l.giro -= dt * 7;
        if (l.y >= 0) { l.y = 0; l.pon('levanta', .5); this.s.fx.polvo(l.x, this.suelo, 9); this.s.fx.golpe(6); this.s.sonido.suena('roca', .35, 1.5); }
        this.dentro(l);
      } else if (l.estado === 'levanta' || l.estado === 'bloquea') {
        if (l.t > l.dura) { l.pon('quieto'); l.enfria = Math.max(l.enfria, .1); }
      } else if (l.estado === 'voltea') {
        const k = l.t / l.dura; l.y = -Math.sin(Math.min(1, k) * Math.PI) * 170; l.giro = -k * Math.PI * 2; l.x -= l.mira * 430 * dt; this.dentro(l);
        if (k >= 1) { l.y = 0; l.pon('quieto'); this.s.fx.polvo(l.x, this.suelo, 5); }
      } else if (l.estado === 'quieto') {
        l.enfria -= dt * prisa;
        if (otro && otro.vida > 0) l.mira = i ? -1 : 1;
        const justo = this.medida(l), alcance = l.arma && l.arma.lejos ? 9e3 : justo + this.alto * .16, d = otro ? Math.abs(otro.x - l.x) : 0, llega = otro && otro.estado === 'sube';
        // La poción es de quien la tenga a mano: nadie cruza al rival por ella.
        const c = this.caja && this.caja.abajo && Math.abs(this.caja.x - l.x) < 460 && (!otro || (otro.x - this.caja.x) * -lado > this.alto * .5) ? this.caja : null;
        const casa = 960 + lado * this.lejos() * (llega ? .9 : .5);
        if (!otro && l.enfria <= 0) { l.pon('luce', azar(2.6, 4.6)); l.rutina = alAzar(SOLO.filter(r => r !== l.antes)); l.antes = l.rutina; l.cuenta = 0; }
        else if (pelea && c) { l.mira = c.x > l.x ? 1 : -1; l.x += l.mira * 380 * dt; l.corre = .1; if (Math.abs(c.x - l.x) < 34) { this.caja = null; this.curar(l, POCION); this.s.sonido.suena('poder', .6, 1.3); this.s.fx.chispas(l.x, this.suelo - this.alto * .5, 34, ['#7dff8a', '#fff'], 480, 8); } }
        else if (pelea && l.enfria <= 0) {
          if (d > alcance) { l.x += l.mira * 330 * prisa * dt; l.corre = .1; }
          // Por turnos: si el otro ya está pegando, se espera a que termine.
          else if (otro.estado === 'ataca' && !(l.arma && l.arma.lejos)) l.enfria = .08; else this.atacar(l, otro, prisa);
        } else if (pelea && d < (otro.estado === 'ataca' ? this.alto * .6 : Math.max(justo, this.alto * .8))) l.x -= l.mira * (l.retira > 0 ? 340 : 130) * dt;
        else if ((!otro || llega) && Math.abs(casa - l.x) > 6) {
          // Vuelve a su lado y le deja sitio a quien entra.
          const va = Math.sign(casa - l.x); if (Math.abs(casa - l.x) > 60) { l.mira = va; l.corre = .1; } l.x += va * Math.min(Math.abs(casa - l.x), (llega ? 520 : 260) * dt);
        }
        l.retira = (l.retira || 0) - dt;
        this.dentro(l);
        l.corre = (l.corre || 0) - dt;
      } else if (l.estado === 'ataca') {
        const g = l.golpes[l.n], paso = l.t / g.dura;
        if (!g.dado && paso > g.cuando) { g.dado = true; this.suelta(l, otro, g); }
        if (paso >= 1) { l.t = 0; l.n++; if (l.n >= l.golpes.length || !otro || otro.vida <= 0) { l.y = 0; l.pon('quieto'); l.retira = .3; l.enfria = azar(.35, .95); if (otro && otro.vida > 0 && Math.random() < .1) { l.pon('luce', .85); l.rutina = Math.random() < .6 ? 'llama' : 'biceps'; } } }
        else {
        if (g.vuelta) l.vuelta = Math.min(1, paso / g.cuando) * Math.PI * 2;
        if (g.salta) l.y = -Math.sin(Math.min(1, paso * 1.15) * Math.PI) * g.salta;
        // Al preparar busca la distancia de su arma, hacia delante o hacia atrás; con el golpe ya dado no empuja.
        if (g.avanza && paso < g.cuando && otro) l.x += l.mira * tope(Math.abs(otro.x - l.x) - this.medida(l), -420 * dt, g.avanza * dt);
        }
      } else if (l.estado === 'dolor' || l.estado === 'esquiva') {
        l.x -= l.mira * l.empuje * dt; l.empuje *= Math.exp(-dt * 8);
        if (l.t > l.dura) { l.pon('quieto'); l.enfria = Math.max(l.enfria, .12); }
      } else if (l.estado === 'gana') {
        // Celebra al lado del caído, no encima.
        const c = this.caidos[this.caidos.length - 1]; if (c && Math.abs(c.x - l.x) < this.alto * .75) l.x += (c.x > l.x ? -1 : 1) * 240 * dt;
        if (l.t > l.dura) { l.pon('quieto'); l.enfria = .6; }
      }
      if (l.estado !== 'sube') this.dentro(l);
      this.animar(l, dt);
    }
    dentro(l) { const o = Math.min(this.s.vista.ancho / 2 - 85, 620); l.x = tope(l.x, 960 - o, 960 + o); }
    /** Cámara, cámara lenta, almas, rosas, corazones y la poción que cae. */
    efectos(dt) {
      const real = dt / this.ritmo, c = this.camara, A = this.alto; this.lento -= real; this.ritmo = this.lento > 0 ? .28 : 1;
      const [a, b] = this.duelo, foco = this.lento > 0 && this.golpeado ? [mezcla(960, this.golpeado.x, .8), this.suelo + this.golpeado.y * .6 - A * .5, 1.32] : this.racha > 0 && a && b ? [(a.x + b.x) / 2, this.suelo - A * .5, this.s.vista.vertical ? 1.05 : 1.13] : [960, this.suelo - A * .5, 1];
      this.racha = Math.max(0, (this.racha || 0) - real); const k = 1 - Math.exp(-real * (foco[2] > 1.2 ? 9 : 3.5)); c.x = mezcla(c.x, foco[0], k); c.y = mezcla(c.y, foco[1], k); c.z = mezcla(c.z, foco[2], k);
      for (const x of this.almas) { x.v += dt; x.y -= 135 * dt; } this.almas = this.almas.filter(x => x.v < 2.6);
      for (const x of this.rosas) x.v += dt; this.rosas = this.rosas.filter(x => x.v < 4.5);
      for (const x of this.corazones) { x.v += dt; x.y -= 170 * dt; } this.corazones = this.corazones.filter(x => x.v < 2.2);
      const p = this.caja; if (p) { p.v += dt; if (!p.abajo) { p.y += 250 * dt; p.x += Math.sin(p.v * 3) * 40 * dt; if (p.y >= this.suelo) { p.y = this.suelo; p.abajo = true; p.v = 0; this.s.fx.polvo(p.x, p.y, 6); } } else if (p.v > 7) this.caja = null; }
    }
    animar(l, dt) {
      let q, k = 14; if (l.rayo > 0) l.rayo -= dt;
      // Contra el borde de la pantalla se rebota: nadie cae donde no se ve.
      if (l.estado === 'vuela' || l.estado === 'cae') { const o = Math.min(this.s.vista.ancho / 2 - (this.s.vista.vertical ? 95 : 130), 640); if ((l.x - 960) * Math.sign(l.vx) > o) { l.x = 960 + o * Math.sign(l.vx); l.vx *= l.estado === 'vuela' ? 0 : -.25; } }
      l.xa = l.xa === undefined ? l.x : mezcla(l.xa, l.x, 1 - Math.exp(-dt * 7));
      const vaiven = (r, t) => pose(r[0], r[1], .5 - Math.cos(t * r[2]) * .5);
      if (l.estado === 'sube') { q = l.entra === 'corre' ? pose(P.correA, P.correB, .5 + Math.sin(l.t * 21) * .5) : l.entra === 'rueda' ? P.bola : l.entra === 'rayo' && l.t > l.dura * .6 ? P.aterriza : P.salto; k = 24; }
      else if (l.estado === 'luce') { q = vaiven(RUTINAS[l.rutina], l.t); k = 22; }
      else if (l.estado === 'vuela') { q = P.cae; k = 18; } else if (l.estado === 'levanta') { q = l.t < .2 ? P.suelo : P.levanta; k = 20; }
      else if (l.estado === 'bloquea') { q = P.bloqueo; k = 34; } else if (l.estado === 'voltea') { q = P.bola; k = 22; }
      else if (l.estado === 'ataca') { const g = l.golpes[l.n], t = l.t / g.dura; q = t < g.cuando * .75 ? g.antes : t < g.cuando + .3 ? g.pega : P.guardia; k = 34; }
      else if (l.estado === 'dolor') { q = P.dolor; k = 30; } else if (l.estado === 'esquiva') { q = P.esquiva; k = 28; }
      else if (l.estado === 'gana') { q = vaiven(RUTINAS[l.baile], l.t); k = 20; if (l.baile === 'giros') l.vuelta = l.t * 9; }
      else if (l.estado === 'cae') { l.vy += 2300 * dt; l.y = Math.min(0, l.y + l.vy * dt); if (l.y === 0 && l.vy > 0) { if (l.vy > 200) { this.s.fx.polvo(l.x, this.suelo, 10); this.s.fx.golpe(8); this.s.sonido.suena('roca', .5, 1.4); } l.vy *= -.28; l.vx *= .4; l.giro = 0; l.voltea = 0; if (Math.abs(l.vy) < 90) l.vy = 0; } l.x += l.vx * dt; if (l.y < 0) l.giro -= dt * (l.voltea || 0); q = l.y < 0 ? P.cae : P.suelo; k = 12; }
      else if (l.corre > 0) { q = pose(P.correA, P.correB, .5 + Math.sin(l.t * 19) * .5); k = 26; }
      else if (l.vida < l.tope * .25 && l.enfria > .2) q = pose(P.jadeaA, P.jadeaB, .5 + Math.sin(l.t * 9) * .5);
      else { q = pose(P.guardia, l.arma && l.arma.lejos ? P.apunta : P.respira, .5 + Math.sin(l.t * 6) * .5); q[11] += Math.abs(Math.sin(l.t * 6)) * .022; }
      l.pose = pose(l.pose, q, 1 - Math.exp(-dt * k));
    }
    atacar(l, otro, prisa) {
      const combo = Math.random() < .17, n = combo ? 3 + Math.floor(Math.random() * 3) : 1, a = l.arma;
      const puno = () => { return alAzar([{ antes: P.prepara, pega: P.directo }, { antes: P.prepara, pega: P.directo }, { antes: P.bajo, pega: P.gancho, alza: .4 }, { antes: P.patadaAntes, pega: P.patada }, { antes: P.arribaAntes, pega: P.abajo }, { antes: P.patadaAntes, pega: P.patada, vuelta: true, lenta: 1.25 }, { antes: P.voladoraAntes, pega: P.voladora, salta: 150, avanza: 520, lenta: 1.35, alza: .3 }, { antes: P.bajo, pega: P.barrida, alza: .7, poco: true }]); };
      const tajo = () => alAzar([{ antes: P.arribaAntes, pega: P.abajo }, { antes: P.arribaAntes, pega: P.abajo }, { antes: P.prepara, pega: P.directo }, { antes: P.prepara, pega: P.directo, vuelta: true, lenta: 1.25 }, { antes: P.arribaAntes, pega: P.abajo, salta: 190, avanza: 400, lenta: 1.4, alza: .35, onda: true }]);
      l.golpes = Array.from({ length: n }, (_, i) => { const m = a && a.lejos ? { antes: P.apunta, pega: P.retroceso } : a ? tajo() : puno(); if (combo) m.salta = 0; return { avanza: a && a.lejos ? 0 : 230, ...m, dura: (combo ? .27 : .46 * (m.lenta || 1)) / Math.min(1.5, prisa), cuando: .42, falla: !combo && Math.random() < .22, combo: combo ? i + 1 : 0, ultimo: combo && i === n - 1 }; });
      if (combo && n > 3) this.racha = 1.3;
      l.n = 0; l.pon('ataca');
    }
    suelta(l, otro, g) {
      if (!otro || otro.vida <= 0) return;
      if (l.arma && l.arma.lejos) { const m = l.mira; this.disparos.push({ x: l.x + m * this.alto * .45, y: this.suelo - this.alto * .56, v: m * 2100, de: l, a: otro, falla: g.falla }); this.s.sonido.suena('laser', .5, azar(.9, 1.15)); this.combinar(l, g); return; }
      this.s.sonido.uno('aire', 3, .45);
      if (g.onda) { this.s.fx.onda(l.x + l.mira * this.alto * .5, this.suelo, 230, '#ffc53d'); this.s.fx.golpe(7); }
      this.impacto(l, otro, g.falla, true, g); this.combinar(l, g);
    }
    combinar(l, g) {
      if (g.combo < 2) return;
      if (g.ultimo) { this.grande(g.combo > 3 ? `¡Combo de ${g.combo}!` : '¡Combo!'); this.s.sonido.voz(g.combo > 3 ? 'combazo' : 'combo'); }
    }
    impacto(l, otro, falla, cerca, g = {}) {
      if (otro.vida <= 0) return;
      const x = otro.x - l.mira * 18, y = this.suelo + Math.max(-150, otro.y) - this.alto * azar(.5, .82), libre = !['ataca', 'vuela', 'levanta'].includes(otro.estado);
      if (falla) { const r = libre ? Math.random() : 1, tapa = r < .4; if (tapa) { otro.pon('bloquea', .36); this.s.fx.chispas(x, y, 12, ['#fff', '#9fe8ff'], 380); this.s.sonido.suena('acero', .22, 1.5); } else if (r < .65) otro.pon('voltea', .52); else if (r < 1) { otro.pon('esquiva', .32); otro.empuje = 420; } this.s.fx.texto(x, y - 215, tapa ? 'Bloqueó' : 'Falló', '#e9d9c6', 44, .9); if (Math.random() < .35) this.s.sonido.voz('fallo'); return; }
      const critico = Math.random() < .1, d = Math.max(1, Math.round((l.dano + (l.arma ? l.arma.dano - 1 : 0)) * (critico ? 2 : 1) * (this.subita ? 3 : 1) * (this.reloj < (this.efecto?.doble || 0) ? 2 : 1)));
      if (this.reloj < (this.efecto?.robo || 0) && l.vida > 0) this.curar(l, Math.ceil(d * .5));
      const tapa = Math.min(otro.escudo, d); otro.escudo -= tapa; otro.vida -= d - tapa; otro.destello = .07;
      const c = tapa ? ['#ffe08a', '#fff'] : l.arma && l.arma.fuego ? ['#ff5a1a', '#ffc53d', '#fff'] : ['#ff4a3d', '#ffc53d', '#fff'];
      this.s.fx.chispas(x, y, critico ? 34 : 16, c, critico ? 760 : 460); this.s.fx.golpe(critico ? 12 : 4 + Math.min(8, d * .5));
      this.s.fx.texto(x, y - 220, (tapa && !(d - tapa) ? 'Escudo ' : '−') + d, critico ? '#ffc53d' : tapa ? '#ffe08a' : '#ff8a7a', critico ? 74 : 50, .95);
      if (tapa || (l.arma && !l.arma.lejos)) this.s.sonido.suena('acero', .4, azar(.9, 1.2)); this.s.sonido.uno('golpe', 6, critico ? 1 : .75);
      if (otro.vida <= 0) return this.caer(l, otro);
      if (otro.estado === 'vuela') { otro.vy = -430; return; }
      if (libre && (g.ultimo || Math.random() < (g.alza || 0))) { otro.pon('vuela'); otro.y = Math.min(otro.y, -1); otro.vy = g.poco ? -430 : -azar(700, 880); otro.vx = l.mira * (g.poco ? 60 : azar(200, 330)); this.susto = .7; return; }
      if (otro.estado === 'levanta') return;
      if (otro.estado !== 'ataca' || critico) { otro.pon('dolor', .24); otro.empuje = critico ? 700 : 330; }
    }
    caer(l, otro) {
      const i = this.duelo.indexOf(otro); if (i < 0) return;
      otro.vida = 0; otro.pon('cae'); otro.vx = l.mira * azar(320, 520); otro.vy = -azar(620, 860); otro.y = Math.min(otro.y, -1); otro.voltea = Math.random() < .6 ? 9 : 0; this.golpeado = otro; this.lento = .75; this.ola = 0; this.caja = null;
      this.duelo[i] = null; this.caidos.push(otro); this.pausa = 1.9; this.fiesta = 2.4; this.empezado = false;
      if (otro.q.id !== 'jefe') (this.ultimos = this.ultimos || []).push(otro); if (this.ultimos && this.ultimos.length > 5) this.ultimos.shift();
      l.racha++; l.pon('gana', 1.9); l.baile = alAzar(BAILES.filter(x => x !== l.antes)); l.antes = l.baile;
      for (const f of this.fila) if (f.sentado >= 0 && Math.random() < .7) for (let k = 0; k < 2; k++) this.rosas.push({ x0: f.x, y0: this.banca - 90, x1: l.x + azar(-150, 150), y1: this.suelo + azar(-4, 14), v: -azar(.2, 1.1), dura: azar(.7, 1), a: azar(-2, 2) }); this.curar(l, 10);
      this.s.sonido.suena('ko', .8); this.s.sonido.voz('nocaut', true); this.s.fx.golpe(20); this.s.fx.chispas(otro.x, this.suelo - this.alto * .6, 70, ['#ff4a3d', '#ffc53d', '#fff', otro.color], 900, 10);
      this.grande('¡Nocaut!'); if (l.racha >= 3) this.s.fx.confeti(this.s.vista, 70);
      if (l.racha >= 3) setTimeout(() => { if (!this.s.cerrada && l.vida > 0) { this.s.sonido.voz('imparable', true); this.grande(`${recorta(l.nombre, 14)} lleva ${l.racha} seguidas`); } }, 1500);
      if (this.azar) setTimeout(() => { if (!this.s.cerrada) this.fondo = ESCENARIOS[(ESCENARIOS.indexOf(this.fondo) + 1 + Math.floor(Math.random() * (ESCENARIOS.length - 1))) % ESCENARIOS.length]; }, 1700);
      this.rotular();
    }
    grande(t) { this.cartel = { t, v: 0 }; }
    rotular() {
      const n = this.fila.length, vivos = this.duelo.filter(Boolean).length;
      this.s.lema(vivos + n === 0 ? 'Regala una rosa y tu muñeco sube a pelear' : vivos + n === 1 ? 'Falta un rival: regala una rosa para retarlo' : n > (this.caben || 5) ? `${n} esperan en la grada, ${n - this.caben} fuera de la vista` : n ? `${n === 1 ? 'Uno espera' : n + ' esperan'} en la grada. Regala una rosa para entrar` : 'Regala una rosa para entrar a la fila');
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
      const ops = { ruta: this.s.ruta, t: this.reloj };
      this.pintaMeteoros(g);
      for (const r of this.rosas) this.pintaRosa(g, r);
      if (this.caja) this.pintaCaja(g, this.caja);
      for (const c of this.caidos) { g.globalAlpha = tope(3 - c.t, 0, 1); if (c.y === 0) sombra(c.x, S + 4, A * .4); muneco(g, c, c.x, S + c.y - (c.y === 0 ? A * .04 : 0), A, ops); g.globalAlpha = 1; }
      for (const l of this.duelo) if (l) { sombra(l.x, S + 4, A * .24 * (1 - Math.min(.6, -Math.min(0, l.y) / 600))); }
      // Al pegarse, cada nombre se hace a un lado.
      const [da, db] = this.duelo, junto = da && db ? Math.max(0, 200 - Math.abs(da.x - db.x)) / 2 : 0, aparte = l => junto && junto * (l === da ? Math.sign(da.x - db.x || -1) : Math.sign(db.x - da.x || 1));
      for (const l of this.duelo) if (l) {
        this.pintaEstela(g, l);
        if (l.hielo > 0) { g.fillStyle = 'rgba(150,225,255,.45)'; g.strokeStyle = '#e6fbff'; g.lineWidth = 5; g.beginPath(); g.roundRect(l.x - A * .32, S + l.y - A * 1.12, A * .64, A * 1.14, 18); g.fill(); g.stroke(); }
        const m = muneco(g, l, l.x, S + l.y, A * (l.talla || 1), ops), e = l.estela = l.estela || [];
        if (l.estado === 'ataca' && !(l.arma && l.arma.lejos) && l.t / l.golpes[l.n].dura > .22) e.push(l.arma ? [m.mano, m.punta] : l.golpes[l.n].pega[6] > 80 ? [null, m.pie] : [null, m.mano]); else e.shift(); if (e.length > 8) e.shift();
        if (l.rayo > 0) this.pintaRayo(g, l);
        if (l.estado === 'quieto' && l.vida < l.tope * .25) { g.fillStyle = '#9fe8ff'; for (let k = 0; k < 3; k++) { const f = (this.reloj * 1.3 + k / 3) % 1; g.globalAlpha = 1 - f; g.beginPath(); g.arc(l.x - l.mira * A * (.12 + f * .16) + k * 8, S - A * (.95 + Math.sin(f * 3) * .08), 5, 0, 7); g.fill(); } g.globalAlpha = 1; }
        if (l.escudo > 0) { g.strokeStyle = 'rgba(255,216,120,.55)'; g.lineWidth = 5; g.beginPath(); g.ellipse(l.x, S - A * .5 + l.y, A * .38, A * .56, 0, 0, 7); g.stroke(); }
        const quien = `${bandera(l.q.pais)} ${recorta(l.nombre, 12)}`.trim(), tam = Math.max(v.vertical ? 27 : 31, 13 / v.css), orilla = quien.length * tam * .28 + 8; rotulo(g, quien, tope(l.x + aparte(l), v.x + orilla, v.x + v.ancho - orilla), S + l.y - A * 1.13 - (l.racha >= 3 ? A * .12 : 0), tam, l.color);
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
        const salta = (l.rebote || 0) + (l.recien > 0 ? -Math.sin(l.recien / .6 * Math.PI) * 60 : 0);
        if (l.duerme) { g.fillStyle = '#fff7ea'; g.textAlign = 'center'; for (let k = 0; k < 3; k++) { const f = (this.reloj * .5 + k / 3) % 1; g.globalAlpha = Math.sin(f * Math.PI); g.font = `${16 + f * 18}px Bowlby One, sans-serif`; g.fillText('z', l.x + l.mira * 20 + f * 26, B - lado * .66 - f * 60); } g.globalAlpha = 1; }
        muneco(g, l, l.x, B - 5 + salta, lado, { sentado: true, corto: .45, simple: true });
        rotulo(g, recorta(l.nombre, 8), l.x, B + (v.vertical ? 74 : 62), this.letra, l.color, 'Nunito');
        if (l.arma) { const i = imagen(this.s.ruta + 'arte/' + l.arma.clave + '.webp'); if (i.lista) g.drawImage(i, l.x - 26, B + 26, 52, 52 * i.height / i.width); }
      }
      for (const l of [...this.fila.filter(x => x.sentado >= 0), ...this.duelo.filter(Boolean)]) if (l.globo) this.pintaGlobo(g, l, l.sentado >= 0 ? B - lado * .74 : S + l.y - A * 1.27);
      for (const x of this.almas) this.pintaAlma(g, x);
      for (const x of this.corazones) { const r = x.r * Math.min(1, x.v * 5); g.globalAlpha = tope((2.2 - x.v) * 1.4, 0, 1); g.fillStyle = x.c; g.save(); g.translate(x.x + Math.sin(x.v * 3 + x.f) * 26, x.y); g.beginPath(); g.moveTo(0, r); g.bezierCurveTo(-r * 1.7, -r * .2, -r * .7, -r * 1.3, 0, -r * .4); g.bezierCurveTo(r * .7, -r * 1.3, r * 1.7, -r * .2, 0, r); g.fill(); g.restore(); } g.globalAlpha = 1;
    }
    /** Lo que no se mueve con la cámara. */
    encima(g) {
      const v = this.s.vista;
      if (this.subita) { const a = .16 + Math.sin(this.reloj * 5) * .08, d = g.createRadialGradient(960, v.y + v.alto / 2, Math.min(v.ancho, v.alto) * .3, 960, v.y + v.alto / 2, Math.max(v.ancho, v.alto) * .62); d.addColorStop(0, 'rgba(224,20,30,0)'); d.addColorStop(1, `rgba(224,20,30,${a * 2.4})`); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
      if (this.cartel) {
        const c = this.cartel, k = c.v / 1.5; { g.globalAlpha = k > .75 ? (1 - k) * 4 : 1; const caben = v.ancho * .92, tam = Math.min(v.vertical ? 104 : 116, caben / (c.t.length * .5)); rotulo(g, c.t, 960, v.y + v.alto * (v.vertical ? .25 : .245), tam * Math.min(k < .1 ? 1.8 - k * 8 : 1, Math.max(1, caben / (c.t.length * .5) / tam)), '#ffc53d'); g.globalAlpha = 1; }
      }
    }
    /** El rastro del arma, del puño o del pie. */
    pintaEstela(g, l) {
      const e = l.estela; if (!e || e.length < 2) return;
      g.globalCompositeOperation = 'lighter'; g.fillStyle = g.strokeStyle = l.arma && l.arma.fuego ? '#ff7a1a' : l.arma ? '#fff1c8' : l.color; g.lineCap = 'round';
      for (let k = 1; k < e.length; k++) {
        const [m0, p0] = e[k - 1], [m1, p1] = e[k]; g.globalAlpha = k / e.length * .42;
        if (m0 && m1) { const q = (m, p) => [mezcla(m[0], p[0], .35), mezcla(m[1], p[1], .35)]; g.beginPath(); g.moveTo(...q(m0, p0)); g.lineTo(...p0); g.lineTo(...p1); g.lineTo(...q(m1, p1)); g.fill(); }
        else { g.lineWidth = this.alto * .09 * k / e.length; g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke(); }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    pintaRayo(g, l) {
      const y0 = this.s.vista.y - 40, y1 = this.suelo, n = 9; g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, l.rayo * 4); g.lineJoin = 'round';
      const p = Array.from({ length: n + 1 }, (_, k) => [l.x + (k === n ? 0 : azar(-46, 46)), mezcla(y0, y1, k / n)]);
      for (const [w, c] of [[30, l.color], [9, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach((q, k) => k ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    /** El alma del que pierde se va volando. */
    pintaAlma(g, a) {
      const r = 34, x = a.x + Math.sin(a.v * 3) * 28, ala = Math.sin(a.v * 13) * .5; g.save(); g.translate(x, a.y); g.globalAlpha = tope(Math.min(a.v * 3, (2.6 - a.v) * 1.5), 0, .9);
      g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(r * .8, 0); g.rotate(-.5 + ala); g.beginPath(); g.ellipse(r * .7, 0, r * .8, r * .32, 0, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = '#f6f0ff'; g.strokeStyle = a.c; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.lineTo(r, r * 1.1); for (let k = 0; k < 4; k++) g.quadraticCurveTo(r - r * .5 * (k + .5), r * (k % 2 ? 1.5 : .8), r - r * .5 * (k + 1), r * 1.1); g.closePath(); g.stroke(); g.fill();
      g.fillStyle = '#2a1216'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * .36, -r * .1, 4, 7, 0, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, r * .32, 6, 8, 0, 0, 7); g.fill();
      g.strokeStyle = '#ffc53d'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, -r * 1.4, r * .62, r * .18, 0, 0, 7); g.stroke(); g.restore();
    }
    pintaRosa(g, r) {
      if (r.v < 0) return; const k = Math.min(1, r.v / r.dura); g.save(); g.globalAlpha = Math.min(1, (4.5 - r.v) * 2); g.translate(mezcla(r.x0, r.x1, k), mezcla(r.y0, r.y1, k) - Math.sin(k * Math.PI) * 260); g.rotate(k < 1 ? k * 9 : 1.35 + r.a * .1);
      g.strokeStyle = '#2f8a3f'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 34); g.moveTo(0, 18); g.lineTo(9, 11); g.stroke(); g.fillStyle = '#e0243f'; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.strokeStyle = '#8f0f22'; g.lineWidth = 3; g.beginPath(); g.arc(1, 0, 5, 0, 4.4); g.stroke(); g.restore();
    }
    pintaCaja(g, c) {
      const i = imagen(this.s.ruta + 'arte/pocion.webp'), y = c.y - 34 - (c.abajo ? Math.abs(Math.sin(c.v * 4)) * 16 : 0); if (c.abajo && c.v > 5 && Math.sin(c.v * 22) > 0) return;
      const l = g.createRadialGradient(c.x, y, 4, c.x, y, 90); l.addColorStop(0, 'rgba(125,255,138,.5)'); l.addColorStop(1, 'rgba(125,255,138,0)'); g.fillStyle = l; g.fillRect(c.x - 90, y - 90, 180, 180);
      if (!c.abajo) { g.save(); g.translate(c.x, y); g.rotate(Math.sin(c.v * 3) * .16); g.strokeStyle = '#fff7ea'; g.lineWidth = 2.5; g.beginPath(); for (const s of [-56, -20, 20, 56]) { g.moveTo(0, -26); g.lineTo(s, -104); } g.stroke(); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#fff7ea' : '#e0243f'; g.beginPath(); g.moveTo(0, -104); g.arc(0, -104, 60, Math.PI * (1 + k / 4), Math.PI * (1 + (k + 1) / 4)); g.fill(); } g.restore(); }
      if (i.lista) g.drawImage(i, c.x - 34, y - 34, 68, 68 * i.height / i.width);
    }
    pintaGlobo(g, l, y) {
      const v = this.s.vista; g.font = '24px Nunito, sans-serif'; const w = Math.min(g.measureText(l.globo.t).width + 28, 330), x = tope(l.x - w / 2, v.x + 8, v.x + v.ancho - w - 8);
      g.globalAlpha = Math.min(1, l.globo.v * 3); g.fillStyle = '#fff7ea'; g.beginPath(); g.roundRect(x, y - 44, w, 38, 14); g.fill(); g.beginPath(); g.moveTo(l.x - 9, y - 8); g.lineTo(l.x + 9, y - 8); g.lineTo(l.x, y + 6); g.fill();
      g.fillStyle = '#2a1216'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(l.globo.t, x + 14, y - 24, w - 28); g.globalAlpha = 1;
    }
    /** Lluvia en la azotea, brasas en el volcán, polen en la selva: cada escenario respira. */
    ambiente(g, v) {
      const t = this.reloj, c = this.fondo.clave; if (c !== 'volcan') aves(g, t, v, v.y + v.alto * (v.vertical ? .2 : .16), c === 'azotea' ? 'rgba(190,220,255,.5)' : 'rgba(20,8,10,.7)', 4);
      if (c === 'azotea') { g.strokeStyle = 'rgba(170,215,255,.22)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 70; i++) { const x = v.x + (i * 137.5 + t * 90) % v.ancho, y = v.y + (i * 211 + t * 1500) % (this.suelo - v.y); g.moveTo(x, y); g.lineTo(x - 5, y + 34); } g.stroke(); return; }
      const [col, n, sube] = { coliseo: ['#ffb84d', 26, 60], barco: ['#ffb070', 18, 40], volcan: ['#ffd23d', 44, 130], selva: ['#fff6b0', 26, 22] }[c];
      g.fillStyle = col; g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const y = v.y + v.alto - ((i * 173.3 + t * sube * (1 + i % 3 * .4)) % v.alto), x = v.x + (i * 251.7 + Math.sin(t * .8 + i) * 50 + v.ancho) % v.ancho; g.globalAlpha = .25 + .45 * Math.abs(Math.sin(t * 2 + i)); g.beginPath(); g.arc(x, y, 1.6 + i % 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  Juegos.registrar('arena', { titulo: 'Arena', musica: 'pelea', Juego: Arena, icono: Juegos.util.icono, pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['700', 700], ['1000', 1000]], repite: 'Que done otra vez la misma persona', premio, edicion: {
    premios: ARMAS.map(a => ({ k: a.clave, nombre: a.nombre, monedas: a.rango, icono: a.clave })),
    eventos: [
      { k: 'lluvia', nombre: 'Lluvia de monedas', hace: '10 de vida para todos.', monedas: 20 }, { k: 'escudo', nombre: 'Escudo para todos', hace: '40 de escudo a cada quien.', monedas: 50 }, { k: 'curacion', nombre: 'Curación', hace: 'Los dos que pelean recuperan su vida.', monedas: 60 },
      { k: 'doble', nombre: 'Doble daño', hace: 'Los golpes valen el doble 15 segundos.', monedas: 99 }, { k: 'congelar', nombre: 'Congelar', hace: 'Un rival no se mueve 4 segundos.', monedas: 150 }, { k: 'terremoto', nombre: 'Terremoto', hace: 'Lanza por el aire a los dos.', monedas: 199 },
      { k: 'meteoritos', nombre: 'Meteoritos', hace: 'Caen siete piedras de fuego.', monedas: 250 }, { k: 'robo', nombre: 'Robo de vida', hace: 'Cada golpe cura a quien lo da, 15 segundos.', monedas: 299 }, { k: 'revancha', nombre: 'Revancha', hace: 'Vuelve el último que cayó.', monedas: 400 }, { k: 'jefe', nombre: 'El Gigante', hace: 'Entra a pelear con 400 de vida.', monedas: 0 }].map(e => ({ ...e, icono: 'ev-' + e.k })),
  } });
})();
