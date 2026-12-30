'use strict';
/* Escape del dragón: un corredor huye por tres carriles. El chat alarga la calle, ayuda o pone estorbos. */
(() => {
  const { tope, azar, corta, recorta, rotulo, opcion, poner, nodo, boton, llano, calma, Letreros } = Juegos.util;
  const { Pista, LAMINAS, CARRIL, LEJOS } = PistaEscape;
  const MUNDOS = [
    { clave: 'ciudad', nombre: 'Ciudad de noche', cielo: 'escape-cielo-ciudad', niebla: [.36, .09, .24], calle: '#38304a', acera: '#574a64', raya: 'rgba(255,214,120,.8)', orilla: '#ff4d7a', techo: [.42, .09, .13], contra: [1, .35, .55], fuera: [.17, .10, .2], centro: .52, ancho: .3, chispa: ['#ffc56b', 16, 14], pide: 1 },
    { clave: 'selva', nombre: 'Templo de la selva', cielo: 'pollo-cielo-bosque', niebla: [.08, .24, .30], calle: '#6d7568', acera: '#38543a', raya: 'rgba(110,255,226,.55)', orilla: '#2fd6bd', losas: 1, techo: [.3, .33, .29], contra: [.35, 1, .85], fuera: [.1, .24, .15], centro: .5, ancho: .16, chispa: ['#8dffe0', 30, 20], pide: 1.5 },
    { clave: 'volcan', nombre: 'Forja del volcán', cielo: 'pollo-cielo-volcan', niebla: [.44, .15, .08], calle: '#3a3236', acera: '#2a2226', raya: 'rgba(255,190,90,.6)', orilla: '#ff7a1e', grietas: '#ff8a2a', losas: 1, techo: [.2, .16, .16], contra: [1, .5, .15], fuera: [.2, .09, .07], centro: .5, ancho: .16, chispa: ['#ff9a3c', 38, 90], pide: 2 },
    { clave: 'nieve', nombre: 'Aldea nevada', cielo: 'pollo-cielo-nieve', niebla: [.45, .46, .74], calle: '#8e93bd', acera: '#d3d8f4', raya: 'rgba(255,255,255,.85)', orilla: '#ffffff', losas: 1, techo: [.82, .86, 1], contra: [.75, .85, 1], fuera: [.74, .78, .95], centro: .5, ancho: .16, chispa: ['#ffffff', 60, -70], pide: 3 },
  ];
  const AYUDAN = ['tenis', 'patin', 'turbina', 'vuelo', 'guardian'], DIBUJO = { tenis: 'zapatos', patin: 'patineta', turbina: 'cohete', vuelo: 'alas', guardian: 'amigo', suma: 'moneda', bolsa: 'bolsa', dragon: 'df1', portal: 'portal' };
  const EVENTOS = [
    // En cada precio hay una ayuda y un estorbo, y si los dos duran, duran lo mismo.
    ['iman', 'iman', 'Imán', 'Las monedas vienen solas durante 12 segundos.', 5, 1], ['barreras', 'conos', 'Barreras', 'Cinco filas seguidas: unas se saltan y otras se pasan por abajo.', 5],
    ['zapatos', 'zapatos', 'Supersalto', 'Salta el doble durante 15 segundos, hasta por encima de los vagones.', 10, 1], ['aceite', 'aceite', 'Aceite', 'Resbala y cambia de carril sin querer.', 10],
    ['patineta', 'patineta', 'Patineta voladora', 'Va más rápido durante 20 segundos y aguanta un golpe.', 20, 1], ['huecos', 'hueco', 'Huecos', 'La calle se rompe: hay que saltar.', 20],
    ['corazon', 'corazon', 'Corazón', 'Le devuelve un corazón. Si los tiene todos, lleva uno de más.', 30, 1], ['autos', 'vagon', 'Vagones en contra', 'Cinco vagones vienen de frente.', 30],
    ['escudo', 'escudo', 'Escudo', 'Nada lo detiene durante 10 segundos.', 50, 1], ['niebla', 'niebla', 'Niebla', 'Casi no se ve lo que viene durante 10 segundos.', 50],
    ['doble', 'estrella', 'Monedas dobles', 'Cada moneda vale dos durante 10 segundos.', 99, 1], ['reves', 'espiral', 'Al revés', 'Izquierda es derecha durante 10 segundos.', 99],
    ['alas', 'alas', 'Alas', 'Vuela por encima de todo durante 10 segundos.', 199, 1], ['fuego', 'bola', 'Fuego del dragón', 'Quema el carril del corredor una y otra vez durante 10 segundos.', 199],
    ['turbo', 'cohete', 'Turbo', 'Corre al triple durante 5 segundos y nada lo para.', 299, 1], ['meteoros', 'meteoro', 'Meteoritos', 'Caen nueve en la calle y se quedan estorbando.', 299],
    ['amigo', 'amigo', 'Dragoncito dorado', 'Lo cuida 14 segundos: nada lo toca, las monedas vienen solas y recupera todos los corazones.', 500, 1], ['persecucion', 'df2', 'Dragón furioso', 'El dragón se le pega 14 segundos y le quema la calle. Si aguanta, gana 100 monedas.', 500],
  ].map(([k, icono, nombre, hace, monedas, ayuda]) => ({ k, icono, nombre, hace, monedas, ayuda: !!ayuda }));
  const DURA = { iman: 12, zapatos: 15, escudo: 10, patineta: 20, doble: 10, alas: 10, turbo: 5, niebla: 10, reves: 10, amigo: 14 }, REGALA = ['iman', 'zapatos', 'escudo', 'patineta', 'doble', 'turbo'], BIEN = '#7dff8a', MAL = '#ff8a6a', VUELO = 4.3;
  const alAzar = l => l[Math.floor(Math.random() * l.length)], miles = n => Math.round(n).toLocaleString('es'), xDe = l => l * CARRIL, mezclaDe = (a, b, t) => a + (b - a) * t, km = n => `${(n / 1000).toLocaleString('es', { maximumFractionDigits: n < 1e4 ? 2 : 1 })}\u00a0km`, metros = n => n >= 1000 ? km(n) : `${miles(n)} ${Math.round(n) === 1 ? 'metro' : 'metros'}`;
  /** Un número fijo para cada tramo: la misma casa siempre está en el mismo sitio. */
  const fijo = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

  class Escape {
    constructor(s) {
      this.s = s; this.reloj = 0; this.px = 1; this.carteles = []; this.siguio = new Set(); this.toco = -99;
      this.lienzo = nodo('canvas'); this.lienzo.setAttribute('aria-hidden', 'true'); s.sitio.insertBefore(this.lienzo, s.lienzo); this.m = Pista.nuevo(this.lienzo, s.ruta);
      const b = this.barra = nodo('div', 'barra pollo'); b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.num = nodo('b'); b.vida.append(b.lleno, b.num); b.datos = nodo('div', 'barra-datos'); b.golpes = nodo('span', 'corazones'); b.golpes.setAttribute('role', 'img'); b.monedas = nodo('span'); b.datos.append(b.golpes, b.monedas); b.append(b.quien, b.vida, b.datos); s.arriba.append(b); b.classList.add('grande'); this.lados = new Juegos.Lados(s, 'escape', ['ACERCAR', 'ALEJAR']);
      this.mandos(); this.empezar(true);
    }
    get v() { return Juegos.edicion('escape').v; }
    pistas() { const e = Juegos.edicion('escape'); return e.eventos.filter(x => x.si && x.monedas).sort((a, b) => a.monedas - b.monedas).map(x => [x.icono, x.monedas, x.nombre, !x.ayuda]); }
    alGuiar() { this.lados.pintar(); }
    get opciones() { return [[1, 'Ayuda al corredor'], [2, 'Ponle estorbos']]; }
    get filas() { return 2; }
    get titulos() { return {}; }
    si(k) { return this.reloj < (this.hasta[k] || 0); }

    // ---------- Mandos ----------
    mandos() {
      const l = this.s.lienzo; l.style.touchAction = 'none'; let dedo = null, x = 0, y = 0, hizo = false;
      l.addEventListener('pointerdown', e => { if (dedo != null) return; dedo = e.pointerId; x = e.clientX; y = e.clientY; hizo = false; try { l.setPointerCapture(dedo); } catch { /* ya se soltó */ } });
      // Un solo deslizamiento largo puede encadenar movimientos sin levantar el dedo.
      l.addEventListener('pointermove', e => { if (e.pointerId !== dedo) return; const a = e.clientX - x, b = e.clientY - y, m = hizo ? 40 : 14; if (Math.max(Math.abs(a), Math.abs(b)) < m) return; hizo = true; x = e.clientX; y = e.clientY; this.manda(Math.abs(a) > Math.abs(b) ? a > 0 ? 'der' : 'izq' : b < 0 ? 'salta' : 'agacha'); });
      const suelta = e => { if (e.pointerId !== dedo) return; dedo = null; if (!hizo && e.type === 'pointerup') this.manda('salta'); }; l.addEventListener('pointerup', suelta); l.addEventListener('pointercancel', suelta);
      const K = { ArrowUp: 'salta', KeyW: 'salta', Space: 'salta', ArrowDown: 'agacha', KeyS: 'agacha', ArrowRight: 'der', KeyD: 'der', ArrowLeft: 'izq', KeyA: 'izq' };
      this.alTeclear = e => { const k = K[e.code]; if (!k || !this.s.hoja.hidden || /INPUT|BUTTON|SELECT/.test(e.target.tagName)) return; e.preventDefault(); if (!e.repeat) this.manda(k); }; addEventListener('keydown', this.alTeclear);
    }
    /** Lo que pide quien juega. Al tocar, deja de correr solo por un rato. */
    manda(k) { this.toco = this.reloj; if (this.si('reves')) k = k === 'der' ? 'izq' : k === 'izq' ? 'der' : k; this.hace(k); }
    hace(k) {
      const p = this.p, S = this.s.sonido; if (this.gana || this.si('preso')) return;
      if (k === 'der' || k === 'izq') { const n = tope(p.l + (k === 'der' ? 1 : -1), -1, 1); if (n !== p.l) { p.antes = p.l; p.l = n; S.suena('aire1', .35, 1.2, 60); } }
      else if (this.si('alas')) return;
      else if (k === 'salta') { if (p.y <= p.piso + .05 || this.reloj - (p.toca || -9) < .09) { const s = this.si('zapatos'); p.vy = s ? 14.2 : 9.4; p.y += .06; p.bajo = 0; p.toca = -9; S.suena('aire2', .45, s ? .8 : 1.15, 60); } else p.pide = this.reloj; }
      else { p.bajo = this.reloj + .8; if (p.y > p.piso + .1) p.vy = -17; S.suena('aire3', .4, 1.1, 60); }
    }
    cerrar() { removeEventListener('keydown', this.alTeclear); this.guardar(); this.lados.cerrar(); if (this.m) this.m.cerrar(); }
    medir() { const l = this.s.lienzo, d = Math.min(1, Math.sqrt(6.8e5 / (l.width * l.height))); this.lienzo.width = Math.round(l.width * d); this.lienzo.height = Math.round(l.height * d); this.px = 1 / this.s.vista.css; this.largo = l.clientHeight || 1; }

    // ---------- Partida ----------
    empezar(retoma) {
      const g = retoma && opcion('escape-partida', null), sirve = g && Date.now() - g.cuando < 6 * 36e5;
      this.vuelta = sirve ? g.vuelta : 0; this.monedas = sirve ? g.monedas : 0; this.salvo = sirve ? g.salvo : 0; this.corridos = sirve ? g.corridos : 0; this.golpes = sirve ? g.golpes || 0 : 0; this.vuelve = 0; this.metaDe = sirve ? g.meta || this.v.meta : this.v.meta; this.hasta = {}; this.dist = 0; this.peligro = 0; this.racha = 0; this.vel = 0; this.gana = 0; this.sorpresa = this.v.solas; this.humo = []; this.caen = [];
      this.p = { l: 0, antes: 0, x: 0, y: 0, vy: 0, piso: 0, bajo: 0, paso: 0 }; this.ponerMundo(sirve ? g.mundo : 0); this.faltan = sirve ? g.faltan : this.base;
    }
    reiniciar() { poner('escape-partida', null); this.siguio.clear(); for (const q of this.s.clasificacion.gente.values()) { q.toques = 0; q.bando = null; } this.empezar(false); }
    guardar() { poner('escape-partida', { cuando: Date.now(), mundo: this.mundo, vuelta: this.vuelta, monedas: this.monedas, salvo: this.salvo, corridos: this.corridos, faltan: this.faltan, golpes: this.golpes, meta: this.metaDe }); }
    get base() { return Math.round(this.v.meta * this.tema.pide * (1 + this.vuelta)); }
    /** Los corazones que quedan, o null si se juega sin límite de golpes. */
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    /** Si cambian los kilómetros a media carrera, se alarga o se acorta lo que falta sin perder lo que sumó el chat. */
    ajustaMeta() { const d = (this.v.meta - this.metaDe) * this.tema.pide * (1 + this.vuelta); this.metaDe = this.v.meta; this.faltan = Math.max(1, Math.round(this.faltan + d)); }
    /** Se acabaron los corazones: otra vez al principio de esta calle. Lo corrido vuelve a faltar; lo que sumó el chat sigue ahí. */
    regresa() { this.vuelve = 0; this.golpes = 0; this.faltan += this.corridos; this.corridos = 0; this.cosas = []; this.fuego = this.trae = null; this.sigue = this.dist + 34; this.velo = 1; this.peligro = 0; this.racha = 0; for (const k of ['persecucion', 'brasas', 'reves', 'niebla']) this.hasta[k] = 0; this.persigue = false; this.hasta.a_salvo = this.reloj + 3; this.cartel('', 'De vuelta al inicio', '#ffc53d', 'c1'); this.guardar(); }
    /** Cambia lo que se ve. Los metros que faltan son de la partida, no del lugar. */
    ponerMundo(i) { this.mundo = i; this.tema = MUNDOS[i]; this.cosas = []; this.fuego = this.trae = null; this.sigue = this.dist + 34; this.velo = 1; if (this.m) this.m.poner(this.tema); }

    // ---------- Lo que hay en la calle ----------
    pone(k, l, d, o = {}) { const c = { k, l, d, largo: 0, y: 0, t: 0, ...o }; this.cosas.push(c); return c; }
    limpia(a, b = 1e12) { this.cosas = this.cosas.filter(c => c.d + c.largo < a || c.d > b || c.k === 'portal' || c.k === 'ayuda' && c.de); }
    fila(l, d, n = 6, alto = 0) { for (let i = 0; i < n; i++) { const q = n > 1 ? i / (n - 1) : .5; this.pone('moneda', l, d + i * 1.9, { y: alto * 4 * q * (1 - q) }); } }
    /** Arma la calle por filas. Siempre queda por lo menos un carril por donde pasar. */
    armar() {
      const hasta = this.dist + 118; let n = 0;
      while (this.sigue < hasta && n++ < 14) {
        const d = this.sigue, r = Math.random(), libre = Math.floor(Math.random() * 3) - 1, otros = [-1, 0, 1].filter(l => l !== libre), duro = tope(this.racha / 90, 0, 1); let ocupa = 0;
        if (r < .34) { for (const l of [-1, 0, 1]) if (l !== libre || Math.random() < .35) this.pone(Math.random() < .55 ? 'baja' : 'alta', l, d); this.fila(libre, d - 4.7, 6, this.cosas.some(c => c.d === d && c.l === libre && c.k === 'baja') ? 1.5 : 0); }
        else if (r < .74) { const l = Math.random() < .4 + duro * .35 ? otros : [alAzar(otros)]; for (const x of l) { const u = 1 + Math.floor(Math.random() * 2); this.pone('vagon', x, d + azar(0, 2), { largo: 6.4 * u }); ocupa = Math.max(ocupa, 6.4 * u); } if (Math.random() < .35) this.pone(Math.random() < .5 ? 'baja' : 'alta', libre, d + ocupa * .5); else this.fila(libre, d - 1, 7); }
        else if (r < .87) { for (const l of otros) this.pone('hueco', l, d, { largo: 2.6 }); if (Math.random() < .5) this.fila(libre, d - 4, 6); else { this.pone('hueco', libre, d, { largo: 2.6 }); this.fila(libre, d - 3.4, 6, 1.5); } }
        else { this.fila(-1, d, 4); this.fila(1, d, 4); if (Math.random() < .35) this.pone('ayuda', 0, d + 3, { que: alAzar(REGALA), y: .9 }); else this.fila(0, d, 5); }
        this.sigue = d + ocupa + this.ritmoFila * azar(.95, 1.25);
      }
    }
    /** Cuánta calle hace falta entre fila y fila para alcanzar a moverse. */
    get ritmoFila() { return Math.max(13, this.v.velocidad * (1.35 - tope(this.racha / 150, 0, .3)) * (1 + tope(this.racha / 200, 0, .35))); }

    // ---------- El chat ----------
    evento(e, q) {
      if (e.tipo === 'regalo') { const p = this.tocado = Juegos.regaloDe('escape', e.monedas, Juegos.ladoDe(this, q, e.monedas)); q.lado = AYUDAN.includes(p.k) ? 0 : 1; this.premio(p.k, Math.max(1, Math.round(p.da * e.monedas / p.monedas)), q.nombre); return; }
      if (e.tipo === 'comentario') {
        const t = llano(e.texto), b = /^(1|ayuda|ayudo)$/.test(t) ? 0 : /^(2|trampa|trampas|estorbo|estorbos)$/.test(t) ? 1 : -1; if (b < 0) return;
        q.bando = b; if (this.reloj < (q.descansa || 0) || this.reloj < (this.descansan || 0)) return; q.descansa = this.reloj + 45; this.descansan = this.reloj + 1.5; const d = this.dist + this.vel * 1.9 + 14;
        if (b === 0) { const l = this.despejado(d); this.pone('ayuda', l, d, { que: alAzar(REGALA), y: .9, de: q.nombre }); this.s.avisa(`${q.nombre} dejó una ayuda en la calle`); }
        else { const l = this.p.l; this.limpia(d - 4, d + 4); this.pone(alAzar(['baja', 'alta', 'hueco', 'aceite']), l, d, { de: q.nombre }); this.s.avisa(`${q.nombre} puso un estorbo`); }
      } else if (e.tipo === 'likes') { q.toques = (q.toques || 0) + e.cantidad; q.sueltos = (q.sueltos || 0) + e.cantidad; const n = Math.floor(q.sueltos / 50); q.sueltos %= 50; if (n) this.premio(Juegos.ladoDe(this, q) ? 'tenis' : 'suma', Math.min(1000, n * 10), q.nombre, true); }
      else if (e.tipo === 'seguidor' || e.tipo === 'compartido' && !this.siguio.has(q.id)) { if (e.tipo === 'compartido') this.siguio.add(q.id); this.premio(Juegos.ladoDe(this, q) ? 'tenis' : 'suma', 10, q.nombre, true); }
    }
    despejado(d) { const l = [0, -1, 1].filter(l => !this.cosas.some(c => c.l === l && c.k !== 'moneda' && c.d < d + 3 && c.d + c.largo > d - 3)); return l.length ? alAzar(l) : 0; }
    sirve(x, q) { const b = q.lado ?? q.bando; return b == null || (b === 0) === !!x.ayuda; }
    get tituloMio() { return 'Acercar o alejar la salida'; }
    premioMio(p) { this.premio(p.k, p.da, ''); }
    /** Los regalos que ayudan acercan la salida: el corredor pega un acelerón y esos metros ya cuentan como corridos. */
    acerca(k, n, quien, callado) {
      if (!callado) this.cartel(quien ? recorta(quien, 16) : '', `\u2212${metros(n)} para escapar`, BIEN, DIBUJO[k]); this.sube(); if (this.gana || this.vuelve) return; const c = Math.min(n, this.faltan); this.faltan -= c; this.corridos += c;
      this.s.sonido.suena(callado ? 'p-guarda' : 'aire1', callado ? .25 : .8, 1.4, 160); if (callado) return; this.hasta.impulso = this.reloj + tope(.5 + Math.sqrt(n) / 45, .5, 2); const q = this.en(this.p.x, this.p.y + 1, .5); if (q) this.s.fx.chispas(q[0], q[1], 22, ['#7dff8a', '#ffffff', '#8ff0ff'], 560 * this.px, 9 * this.px); if (n >= 1000) this.s.fx.golpe(8);
    }
    /** Los otros alargan la calle. La forma cambia lo que se ve y las monedas que deja. */
    premio(k, n, quien, callado) {
      if (AYUDAN.includes(k)) { this.acerca(k, n, quien, callado); return; }
      const S = this.s.sonido, d = this.dist + this.vel * 1.4 + 12; this.faltan += n; if (this.gana) this.gana = Math.min(this.gana, .5);
      if (!callado) this.cartel(quien ? recorta(quien, 16) : '', `+${metros(n)} para escapar`, '#ffc53d', DIBUJO[k]); this.sube(); if (k === 'suma') { S.suena('p-guarda', callado ? .25 : .6, 1.3, 160); return; }
      if (k === 'bolsa') { S.suena('p-guarda', .8); const m = Math.round(tope(n / 8, 6, 40)), l = this.despejado(d + 6); this.limpia(d, d + m * .7); for (let i = 0; i < m; i++) this.pone('moneda', m > 14 ? i % 3 - 1 : l, d + Math.floor(m > 14 ? i / 3 : i) * 1.9, {}); }
      else if (k === 'dragon') { S.suena('dragon', .8, 1.1, 900); if (this.trae) { this.trae.dura = Math.min(14, this.trae.dura + 3); this.trae.de = quien; } else this.trae = { t: 0, dura: 6, de: quien, x: 0, suelta: 0 }; }
      else if (!this.cosas.some(c => c.k === 'portal')) { S.suena('p-portal', 1); this.limpia(d - 4, d + 26); this.sigue = Math.max(this.sigue, d + 26); this.pone('portal', 0, d + 10, { de: quien }); this.s.fx.golpe(14); }
    }
    lanzar(k, q) {
      const de = q ? q.nombre : '', S = this.s.sonido, x = EVENTOS.find(e => e.k === k), v = Math.max(this.vel, this.v.velocidad * .8), d = this.dist + v * 1.7 + 8, dice = (t, c = MAL) => this.cartel(de ? recorta(de, 16) : '', t, c, x && x.icono), pasa = v * 1.15;
      if (REGALA.includes(k) || /^(alas|corazon|amigo)$/.test(k)) { this.activa(k, de); return; }
      if (k === 'barreras') { dice('¡Lluvia de barreras!'); S.suena('cuerno', .7); this.limpia(d - 3, d + pasa * 5); for (let i = 0; i < 5; i++) { const t = alAzar(['baja', 'alta']); for (const l of [-1, 0, 1]) this.pone(Math.random() < .75 ? t : t === 'baja' ? 'alta' : 'baja', l, d + i * pasa, { de: l === 0 && i < 2 ? de : '' }); } this.sigue = Math.max(this.sigue, d + pasa * 5.4); }
      else if (k === 'aceite') { dice('¡Aceite! Va a resbalar'); S.suena('p-trampa', .7, .8); this.limpia(d - 2, d + pasa * 3); for (let i = 0; i < 7; i++) this.pone('aceite', i ? Math.floor(Math.random() * 3) - 1 : this.p.l, d + i * pasa * .45, { de: i ? '' : de }); }
      else if (k === 'huecos') { dice('¡La calle se rompe!'); S.suena('derrumbe', .8); this.s.fx.golpe(10); this.limpia(d - 3, d + pasa * 4); for (let i = 0; i < 4; i++) for (const l of [-1, 0, 1]) if (i % 2 || l !== i - 1) this.pone('hueco', l, d + i * pasa, { largo: 2.6, de: l === 0 && !i ? de : '' }); this.sigue = Math.max(this.sigue, d + pasa * 4.4); }
      else if (k === 'autos') { dice('¡Vienen de frente!'); S.suena('cuerno', .9, 1.2); this.limpia(this.dist + 16); for (let i = 0; i < 5; i++) this.pone('vagon', i % 2 ? alAzar([-1, 0, 1]) : this.p.l, this.dist + 62 + i * (v + 10) * .95, { largo: 6.4, v: -10, de: i ? '' : de }); this.sigue = this.dist + 62 + 5 * v; }
      else if (k === 'niebla') { dice('¡Niebla! Casi no se ve'); S.suena('aire1', .8, .6); this.durar('niebla'); }
      else if (k === 'reves') { dice('¡Todo al revés!'); S.suena('p-portal', .6, .7); this.durar('reves'); }
      else if (k === 'fuego') { dice('¡Fuego! Cambia de carril'); this.hasta.brasas = Math.max(this.hasta.brasas || 0, this.reloj) + 10; this.ataca = 4.2; this.quema(de); }
      else if (k === 'meteoros') { dice('¡Lluvia de meteoritos!'); this.limpia(d - 2, d + pasa * 5); for (let i = 0; i < 9; i++) this.pone('meteoro', i % 2 ? Math.floor(Math.random() * 3) - 1 : this.p.l, d + i * pasa * .55, { cae: 1 + i * .28, de: i ? '' : de }); this.sigue = Math.max(this.sigue, d + pasa * 5.2); }
      else if (k === 'persecucion') { dice('¡El dragón se enfureció! Aguanta'); S.suena('dragon', 1, .85, 0); this.s.fx.golpe(18); this.hasta.persecucion = Math.max(this.hasta.persecucion || 0, this.reloj) + 14; this.peligro = Math.max(this.peligro, .62); this.ataca = 2.5; }
    }
    durar(k) { this.hasta[k] = Math.max(this.hasta[k] || 0, this.reloj) + DURA[k]; }
    activa(k, de) { const T = { iman: 'Imán: las monedas vienen solas', zapatos: '¡Supersalto!', escudo: 'Escudo: nada lo detiene', patineta: '¡Patineta voladora!', doble: 'Monedas dobles', alas: '¡A volar!', turbo: '¡Turbo!', corazon: this.golpes > 0 ? 'Recupera un corazón' : 'Un corazón de más', amigo: '¡El dragoncito lo cuida!' }; this.cartel(de ? recorta(de, 16) : '', T[k], BIEN, EVENTOS.find(e => e.k === k).icono); if (k === 'corazon') { this.golpes = Math.max(-2, this.golpes - 1); this.peligro = 0; } else this.durar(k); if (k === 'amigo') { this.golpes = Math.min(0, this.golpes); this.peligro = 0; this.hasta.persecucion = this.hasta.brasas = 0; this.persigue = false; for (const x of ['escudo', 'iman']) this.hasta[x] = Math.max(this.hasta[x] || 0, this.reloj + DURA.amigo); } this.s.sonido.suena('poder', .8, { iman: 1.2, zapatos: 1.35, turbo: .8 }[k] || 1); if (k === 'turbo') this.s.fx.golpe(10); }
    /** El dragón se adelanta, marca el carril y lo quema. */
    quema(de) { const S = this.s.sonido; S.suena('dragon', .9, 1, 900); if (this.fuego) return; this.fuego = { l: this.p.l, t: 0, de }; }
    cartel(quien, t, c, i) { const u = this.carteles[this.carteles.length - 1]; if (u && u.quien === quien && u.t === t && u.v < 1) return; this.carteles.push({ quien, t, c, i, v: 0 }); if (this.carteles.length > 4) this.carteles.splice(1, 1); }

    // ---------- Lo que pasa ----------
    paso(dt) {
      this.reloj += dt; const R = this.reloj, S = this.s.sonido;
      if (this.m && !this.m.listo && !this.s.quieto) { this.velo = 1; if (R > 12) this.sinArte = true; if (!this.sinArte) return; }
      this.velo = Math.max(0, this.velo - dt * 1.4); if (this.carteles[0] && (this.carteles[0].v += dt) > (this.carteles.length > 1 ? 1.4 : 2.8)) this.carteles.shift();
      if (this.v.meta !== this.metaDe && this.s.hoja.hidden && !this.gana) this.ajustaMeta(); if (this.vuelve > 0 && (this.vuelve -= dt) <= 0) this.regresa();
      const V = this.v.velocidad, preso = this.si('preso'), turbo = this.si('turbo'), quiere = this.gana ? V * .4 : preso ? V * .15 : this.si('tropieza') ? V * .5 : V * (1 + tope(this.racha / 160, 0, .4)) * (this.si('persecucion') ? 1.15 : 1) * (this.si('patineta') ? 1.25 : 1) * (turbo ? 3 : this.si('impulso') ? 1.6 : 1);
      this.vel += (quiere - this.vel) * Math.min(1, dt * (quiere < this.vel ? 7 : 2.6)); const antes = this.dist, va = this.vel * dt; this.dist += va; this.racha += dt;
      if (!this.gana && !this.vuelve) { const c = Math.min(va, this.faltan); this.faltan -= c; this.corridos += c; this.armar(); }
      if (this.solo && !this.gana && !preso) this.guia(dt); this.mover(dt); this.cruzar(antes, dt); this.dragon(dt, turbo);
      for (const h of this.humo) { h.t += dt; h.y += h.sube * dt; } this.humo = this.humo.filter(h => h.t < h.dura); for (const c of this.caen) { c.t += dt; c.vy -= 20 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += (c.vz - this.vel) * dt; if (c.y < .3 && c.vy < 0) c.vy *= -.5; } this.caen = this.caen.filter(c => c.t < 1.5 && c.z > -6);
      if (this.v.solas && !this.gana && (this.sorpresa -= dt) <= 0) { this.sorpresa = this.v.solas; const l = Juegos.edicion('escape').eventos.filter(e => e.si); if (l.length) this.lanzar(alAzar(l).k, null); }
      if ((this.apunta = (this.apunta || 0) - dt) <= 0) { this.apunta = 4; this.guardar(); }
      if (this.persigue && !this.si('persecucion')) { this.persigue = false; if (!this.gana) { this.suma(100); this.cartel('', '¡Aguantó la persecución! +100', BIEN, 'bolsa'); S.suena('gong', .7); this.peligro = Math.min(this.peligro, .3); } } else if (this.si('persecucion')) this.persigue = true;
      if (!this.gana && this.faltan <= 0) { this.gana = 6; this.faltan = 0; this.cosas = []; this.fuego = this.trae = null; this.persigue = false; this.hasta = {}; this.peligro = 0; this.salvo += this.monedas; this.monedas = 0; if (this.salvo > opcion('escape-record', 0)) poner('escape-record', this.salvo); this.cartel('', `¡Escapó de ${this.tema.nombre}!`, '#ffc53d', 'gana'); this.s.fx.confeti(this.s.vista, 140); S.suena('p-guarda', 1); S.suena('gong', .8); }
      if (this.gana > 0 && (this.gana -= dt) <= 0) { this.gana = 0; const mas = this.faltan; this.corridos = 0; this.golpes = Math.min(0, this.golpes); this.metaDe = this.v.meta; if (this.mundo === MUNDOS.length - 1) this.vuelta++; this.ponerMundo((this.mundo + 1) % MUNDOS.length); this.faltan = mas + this.base; this.cartel('', `Se abrió: ${this.tema.nombre}`, '#ffc53d'); }
      if (this.gana > 0) this.velo = Math.max(this.velo, tope(1 - this.gana * 1.8, 0, 1)); this.pintarBarra();
    }
    get solo() { return opcion('escape-solo', true) && this.reloj - this.toco > 7; }
    suma(n) { this.monedas += n * (this.si('doble') ? 2 : 1); }
    mover(dt) {
      const p = this.p, R = this.reloj, X = xDe(p.l), f = X - p.x; p.x += tope(f, -26 * dt, 26 * dt); p.lado = Math.abs(f) > .35 ? Math.sign(f) : 0; p.paso += dt * tope(this.vel * .62, 4, 15);
      // El piso es la calle o el techo del vagón que tiene debajo.
      let piso = 0; if (p.y > 1.9) for (const c of this.cosas) if (c.k === 'vagon' && !c.roto && Math.abs(xDe(c.l) - p.x) < 1.35 && c.d - .5 < this.dist && c.d + c.largo + .4 > this.dist) piso = this.techo; p.piso = piso;
      if (this.si('alas')) { p.y += (VUELO + Math.sin(R * 3) * .2 - p.y) * Math.min(1, dt * 4); p.vy = 0; return; }
      if (p.y > piso || p.vy > 0) { p.vy -= 26 * dt; p.y += p.vy * dt; if (p.y <= piso) { p.y = piso; p.vy = 0; p.toca = R; if (R - (p.pide || -9) < .16) { p.pide = 0; this.hace('salta'); } } } else { p.y = piso; p.toca = R; }
    }
    get techo() { return this.alTecho || 2.35; }
    cruzar(antes, dt) {
      const p = this.p, R = this.reloj, D = this.dist, iman = this.si('iman'), fuerte = this.si('turbo') || this.si('escudo'), S = this.s.sonido;
      for (const c of this.cosas) {
        c.t += dt; if (c.roto) continue; if (c.v) c.d += c.v * dt; if (c.k === 'meteoro' && c.t >= c.cae && !c.dio) { c.dio = true; if (c.d - D < 60) { S.suena('roca', .6, azar(.8, 1.1), 90); this.s.fx.golpe(5); this.pum('bola', xDe(c.l), 1, c.d - D, 2.6, .5); } }
        const z = c.d - D, dx = Math.abs((c.x ?? xDe(c.l)) - p.x);
        if (c.k === 'moneda' || c.k === 'ayuda') {
          if (iman && c.k === 'moneda' && z < 15 && z > -1) { c.x = c.x ?? xDe(c.l); const q = Math.min(1, dt * 9); c.x += (p.x - c.x) * q; c.y += (p.y + .5 - c.y) * q; c.d -= Math.min(z, dt * 16); }
          if (c.d - .7 > D || c.d + .7 < antes || dx > 1.25 || Math.abs(c.y + .5 - p.y - (R < p.bajo ? .4 : .8)) > (c.k === 'ayuda' ? 2.4 : 1.35)) continue; c.fin = true;
          if (c.k === 'ayuda') this.activa(c.que, c.de); else { this.suma(1); S.suena('e-moneda', .4, 1 + (this.tono = ((this.tono || 0) + 1) % 8) * .05, 50); const q = this.en(p.x, p.y + 1, .3); if (q) this.s.fx.chispas(q[0], q[1], 3, ['#ffe38f', '#ffc53d'], 200 * this.px, 5 * this.px); } continue;
        }
        if (c.d - .45 > D || c.d + c.largo + .35 < antes) continue;
        if (c.k === 'portal') { if (c.usado) continue; c.usado = true; this.cruza = true; continue; }
        if (dx > (c.k === 'vagon' ? 1.35 : 1.15) || c.k === 'meteoro' && !c.dio) continue;
        if (c.k === 'aceite') { if (p.y > .3 || c.usado || fuerte) continue; c.usado = true; this.hasta.resbala = R + .7; S.suena('p-trampa', .7, 1.2); p.antes = p.l; p.l = p.l ? 0 : alAzar([-1, 1]); continue; }
        const libra = c.k === 'baja' ? p.y > .75 : c.k === 'alta' ? R < p.bajo && p.y < .6 || p.y > 2.6 : c.k === 'hueco' ? p.y > .12 || c.d + .5 > D || c.d + c.largo - .5 < antes : c.k === 'meteoro' ? p.y > .95 : p.y > this.techo - .45; if (libra) continue;
        this.choca(c, dx);
      }
      this.cosas = this.cosas.filter(c => !c.fin && c.d + c.largo > D - 9 && !(c.roto && c.t - c.roto > .8)); if (this.cruza) { this.cruza = false; let i = this.mundo; while (i === this.mundo) i = Math.floor(Math.random() * MUNDOS.length); this.ponerMundo(i); S.suena('p-portal', .8, 1.3); this.cartel('', `Cayó en: ${this.tema.nombre}`, '#8ff0ff', 'portal'); }
    }
    choca(c, dx) {
      const p = this.p, R = this.reloj, S = this.s.sonido, q = this.en(p.x, p.y + 1, .5), z = c.d - this.dist, rompe = () => { if (c.k !== 'hueco') { c.roto = c.t; for (let i = 0; i < 3; i++) this.pum('niebla', xDe(c.l) + azar(-.8, .8), azar(.4, 1.6), Math.max(.6, z), 1.8, .6, .8); } if (q) this.s.fx.chispas(q[0], q[1], 16, ['#ffc53d', '#ff8a4d', '#fff7ea'], 520 * this.px, 9 * this.px); };
      if (this.si('turbo') || this.si('escudo')) { if (c.k !== 'hueco') { rompe(); S.suena('golpe2', .6); this.s.fx.golpe(5); } return; } if (R < (this.hasta.a_salvo || 0)) { if (c.k !== 'hueco' && c.k !== 'vagon') return; if (c.k === 'vagon') rompe(); return; }
      if (this.si('patineta')) { this.hasta.patineta = 0; this.hasta.a_salvo = R + 1.4; rompe(); if (c.k === 'hueco') { p.vy = 9; p.y = .1; } this.cartel('', 'La patineta aguantó el golpe', '#ffc53d', 'patineta'); S.suena('p-revienta', .8); return; }
      // De lado contra un vagón rebota a su carril; de frente se lo lleva por delante.
      if (c.k === 'vagon' && dx > .5 && z < -1 && p.antes !== p.l) p.l = p.antes; else rompe(); if (c.k === 'hueco') { p.vy = 8.5; p.y = .1; }
      this.racha *= .4; this.hasta.tropieza = R + .75; this.hasta.a_salvo = R + 1.5; this.s.fx.golpe(14); S.suena('e-choque', .9); this.peligro += this.si('persecucion') ? .9 : .5; 
      const quedan = this.v.golpes ? this.v.golpes - ++this.golpes : null; this.sacude = R; if (quedan == null ? this.peligro >= 1 : quedan <= 0) { this.atrapa(quedan != null); return; }
      if (quedan != null) { this.peligro = Math.min(.95, this.peligro); this.cartel('', quedan === 1 ? '¡Golpe! Le queda 1 corazón' : `¡Golpe! Le quedan ${quedan} corazones`, MAL, 'corazon'); } S.suena('dragon', .5, 1.25, 900);
    }
    /** El dragón lo alcanza: bota parte de sus monedas. Si fue por quedarse sin corazones, lo devuelve al inicio; si no, se suelta corriendo. */
    atrapa(alInicio) {
      const p = this.p, n = Math.ceil(this.monedas * azar(.25, .4)); this.monedas -= n; this.peligro = .3; this.hasta.preso = this.reloj + 1.3; this.hasta.a_salvo = this.reloj + 3; this.hasta.persecucion = 0; this.persigue = false; this.racha = 0; if (alInicio) this.vuelve = 1.5; this.cartel('', n ? `¡Lo atrapó! Botó ${miles(n)} ${n === 1 ? 'moneda' : 'monedas'}` : '¡Lo atrapó el dragón!', '#ff5a4d', 'df2'); this.s.sonido.suena('dragon', 1, .9, 0); this.s.fx.golpe(24);
      for (let i = 0; i < Math.min(26, n); i++) this.caen.push({ x: p.x, y: 1.2, z: 0, vx: azar(-5, 5), vy: azar(5, 10), vz: azar(2, 9), t: azar(-.2, 0) });
    }
    dragon(dt, turbo) {
      const p = this.p, S = this.s.sonido, D = this.dist; this.peligro = Math.max(this.si('persecucion') ? .62 : 0, this.peligro - dt * (turbo ? .3 : .036)); this.cerca = (this.cerca || 0) + ((this.si('preso') ? 1.3 : this.peligro) - (this.cerca || 0)) * Math.min(1, dt * 3);
      if ((this.si('persecucion') || this.si('brasas')) && (this.ataca -= dt) <= 0) { this.ataca = 4.4; this.quema(''); }
      const f = this.fuego; if (f) { const a = f.t; f.t += dt; if (a < 1.5 && f.t >= 1.5) { S.suena('p-revienta', .8, .7); this.s.fx.golpe(8); } if (f.t > 1.5 && f.t < 3 && Math.abs(xDe(f.l) - p.x) < 1.1 && p.y < 2.6) this.choca({ k: 'hueco', d: D, l: f.l, largo: 0, t: 0 }, 0); if (f.t > 3.8) this.fuego = null; }
      const t = this.trae; if (t) { t.t += dt; t.x = Math.sin(t.t * 1.7) * 2.6; if (t.t > .8 && t.t < t.dura - .6 && (t.suelta -= dt) <= 0) { t.suelta = .13; this.pone('moneda', Math.round(t.x / CARRIL), D + 24, { alto: 4.4 }); } if (t.t > t.dura) this.trae = null; }
    }
    /** Cuando nadie lo toca, el corredor mira lo que viene y se defiende solo. */
    guia(dt) {
      const p = this.p, D = this.dist, v = Math.max(8, this.vel), ve = v * 1.5 + 5, cuesta = [0, 0, 0], tapa = [false, false, false], alas = this.si('alas'), fuerte = this.si('turbo') || this.si('escudo'); if (alas && !this.trae) return;
      for (const c of this.cosas) { if (c.roto) continue; const z = c.d - D - (c.v ? 0 : 0), t = c.v ? z * v / (v - c.v) : z, i = c.l + 1, fin = z + c.largo; if (fin < -.8 || t > ve) continue; const cerca = 1 + (ve - Math.max(0, t)) / ve;
        if (c.k === 'moneda') cuesta[i] -= .22; else if (c.k === 'ayuda') cuesta[i] -= 3; else if (fuerte) continue; else if (c.k === 'vagon') { cuesta[i] += 12 * cerca; if (z < 1.4 && fin > -1) tapa[i] = true; } else if (c.k === 'aceite') cuesta[i] += 2; else if (c.k === 'meteoro') cuesta[i] += 4 * cerca; else if (c.k !== 'portal') cuesta[i] += 1.2; }
      if (this.fuego && this.fuego.t < 3) cuesta[this.fuego.l + 1] += 40;
      const yo = p.l + 1; if ((this.piensa = (this.piensa || 0) - dt) <= 0) { this.piensa = .13; let m = yo; for (const i of [0, 1, 2]) if (cuesta[i] + Math.abs(i - yo) * .5 < cuesta[m] + Math.abs(m - yo) * .5 && !(Math.abs(i - yo) === 2 && tapa[1])) m = i; const n = yo + Math.sign(m - yo); if (n !== yo && !tapa[n]) this.hace(n > yo ? 'der' : 'izq'); }
      if (fuerte || alas) return; for (const c of this.cosas) { if (c.roto || c.l !== p.l) continue; const z = c.d - D; if (z < -.2 || z > v * .3) continue; if (c.k === 'alta') { if (this.reloj > p.bajo - .1 && z < v * .22) this.hace('agacha'); } else if (/baja|hueco|meteoro/.test(c.k) && p.y <= p.piso + .05 && z < v * .22 && z > .3) this.hace('salta'); }
    }

    // ---------- Dibujo ----------
    pum(k, x, y, z, e = 2, dura = .5, sube = 0) { if (this.humo.length < 40) this.humo.push({ k, x, y, d: this.dist + z, e, dura, sube, t: 0 }); }
    en(x, y, z) { if (!this.m || !this.m.cam) return null; const q = this.m.ver(x, y, z), v = this.s.vista; return q && [v.x + q[0] * v.ancho, v.y + q[1] * v.alto, q[2]]; }
    pintarMundo() {
      const m = this.m, p = this.p, R = this.reloj, D = this.dist, t = this.tema, alto = this.s.vista.vertical, niebla = tope(Math.min((this.hasta.niebla || 0) - R, 1), 0, 1), veloz = tope((this.vel - this.v.velocidad * 1.3) / 20, 0, 1), sube = Math.max(0, p.y - 1.2) * (alto ? .55 : .95), c = this.cam = this.cam || { x: 0, y: 0 }; c.x += (p.x * (alto ? .82 : .6) - c.x) * .16; c.y += (sube - c.y) * .1;
      m.mirar({ fov: (alto ? 1.24 : .98) + veloz * .16, pitch: alto ? .20 : .36, x: c.x, y: (alto ? 4.5 : 4.9) + c.y, z: alto ? -7.2 : -6.6, curva: [Math.sin(D * .0042) * .0021, .0012], niebla: [34 - niebla * 28, 112 - niebla * 82], tapa: niebla * .85 });
      // Calle, orillas y casas.
      for (let z = -10; z < LEJOS;) { const n = z < 50 ? 4 : 8, b = z + n, a = (D + z) / 14, f = Math.floor(a), F = t.fuera; m.cara('suelo', [-7, 0, z, 7, 0, z, -7, 0, b, 7, 0, b], [0, f - a - n / 14, 1, n / 14]); m.liso([-70, -.06, z, -7, -.06, z, -70, -.06, b, -7, -.06, b], ...F); m.liso([7, -.06, z, 70, -.06, z, 7, -.06, b, 70, -.06, b], ...F); z = b; }
      const L = 8.6; for (let k = Math.floor((D - 14) / L); k < (D + LEJOS) / L; k++) for (const l of [-1, 1]) {
        const h = fijo(k, l), z = k * L - D, X = l * (7.4 + fijo(k, l + 5) * .8); if (h > .8) { m.pon('m', 'deco2', X + l * 2.2, 0, z + 4, 6.4 + h, { v: l > 0 }); continue; } const n = h < .4 ? 'casa1' : 'casa2', q = m.L[n], w = L - .5, y = w * q[3] / q[2] * (.8 + fijo(k, l + 9) * .3), u = m.uv(n), a = z + .25, b = a + w, s = l > 0 ? [X, 0, b, X, 0, a, X, y, b, X, y, a] : [X, 0, a, X, 0, b, X, y, a, X, y, b]; m.cara('mundo', s, u, .95); m.cara('mundo', l > 0 ? [X, 0, a, X + 6, 0, a, X, y, a, X + 6, y, a] : [X - 6, 0, a, X, 0, a, X - 6, y, a, X, y, a], u, .55);
      }
      for (let k = Math.floor((D - 10) / 15); k < (D + LEJOS) / 15; k++) for (const l of [-1, 1]) m.pon('m', 'deco1', l * 5.7, 0, k * 15 + (l > 0 ? 7 : 0) - D, 4.7, { v: l > 0 });
      const sombra = (x, z, w, al = .42, h = w * .6) => m.plano(null, x, z, w, h, { al }), brillo = (x, z, w, r, g, b, al) => m.plano(null, x, z, w, w * .8, { r, g, b, al, luz: 1 });
      for (const o of this.cosas) this.pintarCosa(o, m, R, D, sombra, brillo);
      for (const h of this.humo) { const q = h.t / h.dura; m.pon('g', h.k, h.x, h.y, h.d - D, h.e * (.6 + q * .7), { medio: true, al: (1 - q) * .8, capa: .3 }); }
      for (const o of this.caen) if (o.t > 0) m.pon('g', 'moneda', o.x, o.y, o.z, .6, { medio: true, ancho: Math.cos(R * 14 + o.vx), al: Math.min(1, (1.5 - o.t) * 3) });
      const f = this.fuego; if (f) this.pintarFuego(f, m, R);
      const e = this.trae; if (e) { const q = Math.min(1, e.t, (e.dura - e.t) * 1.2); const alto = this.s.vista.vertical; this.bicho(e.x, (alto ? 5.6 : 4.2) + (1 - q) * 10, 25, alto ? 1.9 : 1.4, { boca: .25, agarra: .8 }, [0, Math.PI - Math.cos(e.t * 1.7) * .35, Math.cos(e.t * 1.7) * .22]); sombra(e.x, 25, 7, .3); }
      this.pintarCorredor(m, p, R, sombra, brillo); m.dibujar();
    }
    pintarCosa(o, m, R, D, sombra, brillo) {
      const z = o.d - D, X = o.x ?? xDe(o.l); if (z > LEJOS || z + o.largo < -7) return; const g = LAMINAS.g, r = o.roto ? o.t - o.roto : 0, al = r ? Math.max(0, 1 - r * 1.6) : 1;
      if (o.k === 'moneda') { const cae = o.alto ? o.alto * Math.max(0, 1 - o.t * 1.6) : 0, a = Math.cos(R * 4.5 + o.d * .35); m.pon('g', 'moneda', X, o.y + .85 + cae, z, .85, { medio: true, ancho: Math.max(.16, Math.abs(a)), r: a < 0 ? .82 : 1 }); if (z < 45) sombra(X, z, .8, .3); }
      else if (o.k === 'ayuda') { const y = o.y + .35 + Math.sin(R * 3.4) * .16; brillo(X, z, 3, .5, 1, .6, .55); m.pon('g', EVENTOS.find(e => e.k === o.que).icono, X, y + .3, z, 1.45, { medio: true, giro: Math.sin(R * 2.2) * .14 }); }
      else if (o.k === 'baja' || o.k === 'alta') { const q = m.L[o.k], w = o.k === 'baja' ? 2.25 : 2.4, h = Math.min(o.k === 'baja' ? 1.2 : 3, w * q[3] / q[2]); if (!r) sombra(X, z, 2.6, .5, 1.2); m.pon('m', o.k, X, r * 5 - r * r * 6, z + r * 14, h, { giro: r * 5 * (o.l || 1), al }); }
      else if (o.k === 'hueco') { m.plano('hueco', X, z + 1.3, 2.9, 4, { r: 1, g: 1, b: 1, al: 1, y: .04 }); }
      else if (o.k === 'aceite') m.plano('aceite', X, z, 2.7, 3, { r: 1, g: 1, b: 1, al: o.usado ? .5 : 1, y: .04 });
      else if (o.k === 'meteoro') { const q = Math.min(1, o.t / o.cae); if (q < 1) { m.plano(null, X, z, 2.6, 2.6, { r: 1, g: .15, b: .05, al: .3 + .3 * Math.sin(R * 18) }); m.pon('g', 'meteoro', X + (1 - q) * 9, .9 + (1 - q) * 26, z + (1 - q) * 8, 2.3, { medio: true, capa: .2 }); } else { brillo(X, z, 3, 1, .4, .1, .6); m.pon('g', 'meteoro', X, .75 + r * 4, z + r * 12, 1.75, { medio: true, al, giro: r * 6 }); } }
      else if (o.k === 'portal') { const s = Math.min(1, o.t * 1.6); brillo(0, z, 12, .3, .8, 1, .7); m.pon('g', 'portal', 0, 3.1, z, 7.4 * s, { medio: true, giro: R * .6 }); }
      else if (o.k === 'vagon') {
        const a = m.L.frente, w = 2.16, h = Math.min(2.75, w * a[3] / a[2]), x0 = X - w / 2, x1 = X + w / 2, y = -r * 5 + (o.v ? Math.abs(Math.sin(R * 13)) * .05 : 0), T = h * .84, c = this.tema.techo, F = m.uv('frente'), S = m.uv('lado'), z1 = z + o.largo; this.alTecho = T; if (!r) m.plano(null, X, z + o.largo / 2, 3.1, o.largo + 1.4, { al: .55 });
        m.cara('mundo', [x0, y, z, x1, y, z, x0, y + h, z, x1, y + h, z], F); m.liso([x0 + .1, y + .35, z + .06, x1 - .1, y + .35, z + .06, x0 + .1, y + T, z + .06, x1 - .1, y + T, z + .06], c[0] * .35, c[1] * .35, c[2] * .35);
        for (let k = z; k < z1 - .1; k += 3.2) { const e = k + 3.2; if (e < -7) continue; m.cara('mundo', [x0, y, e, x0, y, k, x0, y + h, e, x0, y + h, k], S, .82); m.cara('mundo', [x1, y, k, x1, y, e, x1, y + h, k, x1, y + h, e], S, .82); m.liso([x0 + .04, y + T, k, x1 - .04, y + T, k, x0 + .04, y + T, e, x1 - .04, y + T, e], ...c); m.liso([x0 + .3, y + T + .03, k + .25, x1 - .3, y + T + .03, k + .25, x0 + .3, y + T + .03, e - .25, x1 - .3, y + T + .03, e - .25], c[0] * 1.35, c[1] * 1.35, c[2] * 1.35); }
        if (o.v && !r) for (let k = 1; k < 5; k++) m.plano(null, X, z - k * 2.2, 2, 2.2, { r: 1, g: .15, b: .1, al: (.3 - k * .05) * (1 + Math.sin(R * 16)), luz: .5 });
      }
    }
    pintarFuego(f, m, R) {
      const X = xDe(f.l), avisa = f.t < 1.5, fin = f.t > 3; if (!fin) for (let z = 0; z < 60; z += 4) m.plano(null, X, z + 2, 2.3, 4.2, { r: 1, g: avisa ? .12 : .4, b: .04, al: avisa ? .3 + .3 * Math.sin(R * 22) : .75, lleno: true, luz: avisa ? 0 : .6 });
      const q = tope(f.t * 1.4, 0, 1) * tope((3.8 - f.t) * 1.6, 0, 1), Z = 23, boca = avisa ? tope((f.t - .6) * 2, 0, .7) : fin ? 0 : 1; const alto = this.s.vista.vertical, Y = alto ? 5.2 : 3.7; this.bicho(X, Y + (1 - q) * 11, Z, alto ? 2.1 : 1.5, { boca, baja: boca * .9 }, [.12, Math.PI, 0]);
      if (!avisa && !fin) { const a = tope((f.t - 1.5) * 5, 0, 1); for (let i = 0; i < 5; i++) { const k = i / 5; if (k < a * 1.4) m.pon('g', 'bola', X, Y + .4 - k * (Y - .6), Z - 3.6 - k * 2.4, 1.2 + k * 1.5, { medio: true, giro: 2.2 + Math.sin(R * 19 + i) * .3, luz: .4 }); } for (let i = 0; i < 14; i++) { const z = Z - 6 - i * 1.7; if (z < Z - a * 30) break; m.pon('g', 'bola', X + Math.sin(R * 17 + i * 2) * .3, .85, z, 2.1 + Math.sin(R * 23 + i) * .35, { medio: true, giro: .8 + Math.sin(R * 13 + i * 3) * .5, al: .92, luz: .35 }); } }
    }
    /** El dragón entero, con sus huesos, en cualquier sitio y mirando a donde toque. */
    bicho(x, y, z, escala, o, giros) { const pose = HuesosEscape.vuela(this.reloj, o); this.m.cuerpos.push({ k: 'dragon', x, y: y + pose.alto * escala, z, escala, giros, pose }); }
    /** Qué postura toca ahora. El cuerpo llega a ella poco a poco, por eso no hay saltos. */
    get postura() { const p = this.p, R = this.reloj; return this.gana && this.gana < 5.6 ? 'gana' : this.si('preso') ? 'preso' : this.si('tropieza') || this.si('resbala') ? 'tropieza' : this.si('alas') ? 'vuela' : R < p.bajo && p.y < p.piso + .5 ? 'agacha' : p.y > p.piso + .12 && !this.si('patineta') ? p.vy > -2 ? 'salta' : 'cae' : this.si('patineta') ? 'tabla' : 'corre'; }
    pintarCorredor(m, p, R, sombra, brillo) {
      const H = HuesosEscape, k = this.postura, dt = tope(R - (this.poseDe || R), 0, .1), preso = k === 'preso', gana = k === 'gana', q = H.POSES[k]({ t: R, paso: p.paso, vy: p.vy }); this.poseDe = R; this.pose = this.pose ? H.acerca(this.pose, q, 1 - Math.exp(-dt * (k === 'corre' ? 26 : 15))) : H.acerca({}, q, 1); const va = 1 - Math.exp(-dt * 11);
      // Se inclina hacia donde va y da la vuelta para celebrar.
      this.ladea = (this.ladea || 0) + (-p.lado * .3 - (this.ladea || 0)) * va; this.gira = (this.gira || 0) + ((gana ? Math.PI : p.lado * .5) - (this.gira || 0)) * va; const c = this.cerca || 0, alza = this.alza = (this.alza || 0) + ((preso ? 1.5 : 0) - (this.alza || 0)) * va, salvo = this.si('a_salvo') && !preso && Math.sin(R * 30) > .1 ? [.45, .4, .35] : this.si('turbo') ? [.35, .14, 0] : null;
      sombra(p.x, .05, 1.5 * Math.max(.5, 1 - p.y * .12), .55 - Math.min(.3, p.y * .06)); if (p.piso > 1) m.plano(null, p.x, .1, 1.4, .9, { al: .45, y: p.piso + .05 });
      m.cuerpos.push({ k: 'corredor', x: p.x, y: p.y + (this.pose.alto || 0) + alza, z: 0, escala: 1.02, giros: [0, this.gira, this.ladea], pose: this.pose, tinte: salvo * .35 });
      if (this.si('turbo')) { for (let i = 0; i < 4; i++) m.pon('g', 'bola', p.x + Math.sin(R * 31 + i) * .1, p.y + .42, -.3 - i * .4, .95 - i * .16, { medio: true, giro: -.75 + Math.sin(R * 40 + i) * .3, al: .8 - i * .17, luz: .5 }); }
      if (k === 'tabla') brillo(p.x, .1, 2.6, .3, .7, 1, .7); if (this.si('zapatos') && p.y < .3) brillo(p.x, .05, 1.7, 1, .8, .3, .6);
      if (this.si('amigo')) { const x = p.x * .5 + Math.sin(R * 1.6) * 1.7, y = p.y + 2.5 + Math.sin(R * 3.1) * .25; brillo(x, .1, 2.2, 1, .75, .2, .5); m.pon('g', 'amigo', x, y, .3, 1.35 + Math.abs(Math.sin(R * 9)) * .1, { medio: true, giro: Math.cos(R * 1.6) * -.2, v: Math.cos(R * 1.6) < 0, capa: 1 }); }
      if (this.si('escudo')) m.pon('g', 'escudo', p.x, p.y + 1, 0, 2.9 + Math.sin(R * 6) * .12, { medio: true, al: .3, luz: .7, capa: 1 });
      if (this.si('iman')) m.pon('g', 'iman', p.x + 1.05, p.y + 1.7 + Math.sin(R * 5) * .1, 0, .8, { medio: true, giro: Math.sin(R * 7) * .2, capa: 1 });
      // El dragón que lo persigue: asoma cuando hay peligro y baja a agarrarlo si lo alcanza.
      if (c > .04) { const a = tope(c * 1.35, 0, 1), e = 1 - this.alza / 1.5, x = p.x * .8 + Math.sin(R * 1.3) * .9 * e; this.bicho(mezclaDe(p.x, x, e), mezclaDe(p.y + 3.75, (this.s.vista.vertical ? 9.4 : 8.1) - a * (this.s.vista.vertical ? 4.4 : 4.3) + p.y * .4, e), -.9 + e * (this.s.vista.vertical ? -.6 : 2.4), .92, { boca: preso ? .8 : c > .45 ? .35 + .3 * Math.sin(R * 5) : 0, baja: a * .9, agarra: 1 - e }, [.1, Math.sin(R * 1.3) * -.12 * e, Math.cos(R * 1.3) * -.12 * e]); sombra(p.x, -.4, 4.4 * a, .42 * a); }
    }
    pinta(g) {
      const v = this.s.vista, u = this.px, R = this.reloj, t = this.tema, fondo = (m, c, e) => { g.fillStyle = '#1c0f12'; g.fillRect(v.x, v.y, v.ancho, v.alto); rotulo(g, m, v.x + v.ancho / 2, v.y + v.alto / 2, e * u, c); };
      if (!this.m) { fondo('No se pudo dibujar la calle', '#fff7ea', 20); rotulo(g, Pista.falla || 'Sin 3D en este visor', v.x + v.ancho / 2, v.y + v.alto / 2 + 26 * u, 11 * u, '#d9c2b0'); return; } if (!this.m.listo) { fondo('Preparando la calle…', '#ffc53d', 24); return; }
      this.pintarMundo();
      const [c, n, sube] = t.chispa; g.fillStyle = c; for (let i = 0; i < n; i++) { const y = ((i * 173.3 - R * sube * (1 + i % 3 * .4)) % v.alto + v.alto) % v.alto, x = ((i * 251.7 + Math.sin(R * .8 + i) * 50) % v.ancho + v.ancho) % v.ancho; g.globalAlpha = .3 + .4 * Math.abs(Math.sin(R * 2 + i)); g.beginPath(); g.arc(v.x + x, v.y + y, (1 + i % 3 * .7) * u, 0, 7); g.fill(); } g.globalAlpha = 1;
      // Rayas de velocidad.
      const f = tope((this.vel - this.v.velocidad * 1.55) / 14, 0, 1); if (f > .02 && !calma.matches) { const X = v.x + v.ancho / 2, Y = v.y + v.alto * .36, r = Math.hypot(v.ancho, v.alto) * .6; g.strokeStyle = '#fff7ea'; g.lineWidth = 2 * u; g.globalAlpha = f * .4; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 2.399 + Math.floor(R * 22) * .7, k = .55 + ((i * 37 + Math.floor(R * 22) * 13) % 30) / 100; g.moveTo(X + Math.cos(a) * r * k, Y + Math.sin(a) * r * k); g.lineTo(X + Math.cos(a) * r * (k + .3), Y + Math.sin(a) * r * (k + .3)); } g.stroke(); g.globalAlpha = 1; }
      const L = new Letreros(), dice = (x, y, z, txt, tam, col) => { const q = this.en(x, y, z); if (!q || q[2] > 62 || z < -1) return; const e = tope(16 / q[2], .55, 1.15) * tam * u; if (L.cabe(q[0], q[1], txt.length * e * .56, e * 1.2)) rotulo(g, txt, q[0], q[1], e, col); };
      for (const o of this.cosas) if (o.de && !o.roto) dice(o.k === 'portal' ? 0 : xDe(o.l), { alta: 3.2, vagon: 3.1, portal: 7.2, ayuda: 2.5, meteoro: 2.4, baja: 1.6 }[o.k] || .9, o.d - this.dist, recorta(o.de, 14), o.k === 'portal' ? 27 : 18, o.k === 'ayuda' || o.k === 'portal' ? '#ffc53d' : '#ff9d80');
      if (this.trae && this.trae.de) dice(this.trae.x, v.vertical ? 3.1 : 2.2, 25, recorta(this.trae.de, 14), 30, '#ffc53d'); if (this.fuego && this.fuego.de) dice(xDe(this.fuego.l), v.vertical ? 10 : 1.8, 23, recorta(this.fuego.de, 14), 30, '#ff9d80');
    }
    encima(g) {
      const v = this.s.vista, u = this.px, k = this.carteles[0], R = this.reloj, i = PistaEscape.gente; if (!this.m || !this.m.listo) return; const bajo = this.largo < 500;
      const pone = (n, x, y, w, h) => { const d = LAMINAS.g[n]; if (!i || !i.complete || !i.naturalWidth) return; const e = Math.min(w / d[2], h / d[3]); g.drawImage(i, d[0], d[1], d[2], d[3], x - d[2] * e / 2, y - d[3] * e / 2, d[2] * e, d[3] * e); };
      const van = [['amigo', 'Dragoncito', BIEN], ['reves', 'Al revés', MAL], ['niebla', 'Niebla', MAL], ['persecucion', 'Aguanta', MAL], ['brasas', 'Fuego', MAL], ['turbo', 'Turbo', BIEN], ['escudo', 'Escudo', BIEN], ['alas', 'Volando', BIEN], ['patineta', 'Patineta', BIEN], ['zapatos', 'Supersalto', BIEN], ['iman', 'Imán', BIEN], ['doble', 'Dobles', BIEN]].filter(x => this.si(x[0]) && !(this.si('amigo') && /escudo|iman/.test(x[0]) && this.hasta[x[0]] <= this.hasta.amigo)); van.slice(0, 5).forEach(([a, t, c], n) => rotulo(g, `${t} ${Math.ceil(this.hasta[a] - R)}`, v.x + v.ancho - (bajo ? 90 : 12) * u, v.y + ((bajo ? 100 : 424) + n * 23) * u, 16 * u, c, 'Lilita', 'right'));
      // Qué tan cerca está el dragón: sube por la raya hasta el corredor.
      if (!this.gana) { const x = v.x + (bajo ? 104 : 27) * u, a = v.y + v.alto * (bajo ? .42 : .53), b = v.y + v.alto * (bajo ? .68 : .69), c = tope(this.cerca || 0, 0, 1), y = b + (a + 26 * u - b) * c, w = 5 * u; g.fillStyle = 'rgba(14,7,9,.72)'; g.beginPath(); g.roundRect(x - 19 * u, a - 21 * u, 38 * u, b - a + 42 * u, 19 * u); g.fill(); g.fillStyle = 'rgba(255,247,234,.25)'; g.fillRect(x - w / 2, a, w, b - a); g.fillStyle = c > .45 ? '#ff5a4d' : '#ffc53d'; g.fillRect(x - w / 2, y, w, b - y); pone('c1', x, a, 30 * u, 32 * u); const l = 1 + (c > .45 && !calma.matches ? Math.sin(R * 14) * .1 : 0); pone('df1', x, y, 40 * u * l, 38 * u * l); }
      if (!k && this.solo && !this.gana && Math.floor(R / 6) % 2 === 0) rotulo(g, 'Corre solo. Desliza para llevarlo tú', v.x + v.ancho / 2, v.y + v.alto * (bajo ? .23 : .785), Math.min(17 * u, (v.ancho - 60 * u) / 18), '#fff7ea');
      if (k) {
        const U = bajo ? u * .72 : u, y = v.y + v.alto * (v.vertical ? .27 : .36), e = Math.min(1, k.v * 6), s = (.6 + .4 * e) * U, cabe = (t, m) => Math.min(m, (v.ancho / U - (v.vertical ? 172 : 200)) / (t.length * .52)); g.globalAlpha = tope(Math.min((2.8 - k.v) * 3, k.v * 8), 0, 1); // Parada va arriba de las letras; acostada no hay alto, así que va a su izquierda.
        if (k.i && bajo) pone(k.i, v.x + v.ancho / 2 - (Math.max((k.quien || '').length * cabe(k.quien || ' ', 34), k.t.length * cabe(k.t, 28)) * .26 + 44) * U, y - (k.quien ? 16 : 0) * U, 76 * s, 60 * s); else if (k.i) pone(k.i, v.x + v.ancho / 2, y - (k.quien ? 86 : 58) * U, 92 * s, 58 * s);
        if (k.quien) rotulo(g, k.quien, v.x + v.ancho / 2, y - 34 * U, cabe(k.quien, 34) * s, '#fff7ea'); rotulo(g, k.t, v.x + v.ancho / 2, y, cabe(k.t, 28) * s, k.c); g.globalAlpha = 1;
      }
      const p = this.si('persecucion') ? .3 + .12 * Math.sin(R * 8) : tope((this.cerca - .45) * .7, 0, .35); if (p > .01) { const l = g.createRadialGradient(v.x + v.ancho / 2, v.y + v.alto / 2, Math.min(v.ancho, v.alto) * .4, v.x + v.ancho / 2, v.y + v.alto / 2, Math.hypot(v.ancho, v.alto) * .55); l.addColorStop(0, 'rgba(224,36,40,0)'); l.addColorStop(1, `rgba(224,36,40,${p})`); g.fillStyle = l; g.fillRect(v.x - 9, v.y - 9, v.ancho + 18, v.alto + 18); }
      if (this.velo > .01) { g.globalAlpha = this.velo; g.fillStyle = '#0e0709'; g.fillRect(v.x - 9, v.y - 9, v.ancho + 18, v.alto + 18); g.globalAlpha = 1; }
    }
    pintarBarra() {
      const b = this.barra, f = Math.ceil(this.faltan), t = `${this.mundo}|${f}|${this.monedas}|${this.salvo}|${this.corazones}|${this.v.golpes}`; if (t === this.barraYa) return; this.barraYa = t;
      b.quien.textContent = f ? `Faltan ${metros(f)} para escapar` : '¡Escapó!'; const k = f / (f + this.base); b.lleno.style.transform = `scaleX(${k})`; b.lleno.style.background = k > .75 ? 'linear-gradient(#ff8a4d, #e0263c)' : ''; const T = this.corridos + f; b.num.textContent = T >= 1000 ? `Corrió ${km(Math.floor(this.corridos)).replace('\u00a0km', '')} de ${km(T)}` : `Corrió ${miles(this.corridos)} de ${miles(T)}`; b.monedas.textContent = `Monedas ${corta(this.monedas)} · A salvo ${corta(this.salvo)}`;
      const h = this.corazones, m = this.v.golpes, g = b.golpes; g.hidden = h == null; if (h == null) return; const n = Math.max(m, h), junto = n > 5; g.setAttribute('aria-label', `Le quedan ${h} de ${m} corazones`); g.replaceChildren(...Array.from({ length: junto ? 1 : n }, (_, i) => nodo('i', i < h || junto ? '' : 'ido'))); if (junto) g.append(String(h));
      if (this.antesH > h && g.animate && !calma.matches) g.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.7)', offset: .25 }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' }); this.antesH = h;
    }
    sube() { const b = this.barra; if (this.reloj - (this.subio || -9) < .5 || !b.animate || calma.matches) return; this.subio = this.reloj; b.vida.animate([{ transform: 'scale(1)', filter: 'brightness(1.9)' }, { transform: 'scale(1.06, 1.35)', offset: .3 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 450, easing: 'ease-out' }); }

    // ---------- Menú ----------
    ajustes(c) {
      const b = boton('', 'hoja-inter', () => { poner('escape-solo', !opcion('escape-solo', true)); pinta(); }), pinta = () => { const s = opcion('escape-solo', true); b.textContent = `Que se defienda solo si no lo toco: ${s ? 'sí' : 'no'}`; b.setAttribute('aria-pressed', s); }; pinta();
      // Lo que más se cambia, a la mano: cuánto hay que correr y con cuántos golpes vuelve al inicio.
      const pon = (texto, titulo, k, min, max, por, dice) => { const x = boton('', 'hoja-inter', () => this.s.teclado(titulo, this.v[k] / por, min, max, n => { Juegos.editar('escape', 'v', k, 0, n * por); ve(); })), ve = () => { x.textContent = `${texto}: ${dice(this.v[k])}`; cuanto.textContent = `Cada mundo pide un poco más: ${MUNDOS.map(m => `${m.nombre} ${metros(this.v.meta * m.pide * (1 + this.vuelta))}`).join(', ')}.`; }; return [x, ve]; }, cuanto = nodo('p', 'nota');
      const [largo, veA] = pon('Cuánto hay que correr', 'Kilómetros por correr', 'meta', 1, 1000, 1000, metros), [golpes, veB] = pon('Vuelve al inicio con', 'Golpes para volver al inicio (0, nunca)', 'golpes', 0, 20, 1, n => n ? `${n} ${n === 1 ? 'golpe' : 'golpes'}` : 'ninguno, sin límite'); veA(); veB();
      c.append(largo, cuanto, golpes, b, nodo('p', 'nota', `Desliza a los lados para cambiar de carril, hacia arriba para saltar y hacia abajo para agacharte. En computadora, con las flechas. Récord de monedas a salvo: ${miles(opcion('escape-record', 0))}.`));
    }
    escenarios() { return MUNDOS.map((m, i) => ({ clave: 'escape-' + m.clave, nombre: m.nombre, puesto: i === this.mundo })); }
    escenario(k) { const i = MUNDOS.findIndex(m => 'escape-' + m.clave === k); if (i < 0 || i === this.mundo) return; this.gana = 0; this.corridos = 0; this.golpes = 0; this.vuelve = 0; this.metaDe = this.v.meta; this.ponerMundo(i); this.faltan = this.base; }
    reglas() {
      const e = Juegos.edicion('escape'), mon = n => n === 1 ? '1 moneda, una rosa' : `${miles(n)} monedas`;
      return [...e.porValor.map(p => ({ icono: DIBUJO[p.k], que: mon(p.monedas), hace: AYUDAN.includes(p.k) ? `${p.nombre}: faltan ${metros(p.da)} menos. Si dona más, baja más.` : `${p.nombre}: ${metros(p.da)} más para escapar. Si dona más, suma más.` })), ...e.eventos.filter(x => x.si && x.monedas).map(x => ({ icono: x.icono, que: `${x.nombre}, desde ${mon(x.monedas).replace(', una rosa', '')}`, hace: x.hace })),
        { icono: 'gana', que: 'Cómo se gana', hace: 'La barra es la calle que falta. Cada regalo la alarga y solo baja corriendo. Al llegar a cero escapa, guarda sus monedas y se abre otro mundo.' }, { icono: 'df2', que: 'El dragón', hace: 'Cada choque lo acerca. Si lo alcanza, el corredor bota parte de las monedas que lleva; las que están a salvo no se pierden.' }, ...(this.v.golpes ? [{ icono: 'corazon', que: `Con ${this.v.golpes} ${this.v.golpes === 1 ? 'golpe' : 'golpes'} vuelve al inicio`, hace: 'Cada choque le quita un corazón. Sin corazones, empieza otra vez la calle. Los metros que puso el chat no se borran.' }] : []), { icono: 'iman', que: 'Escribe 1 o 2', hace: 'Con 1 le dejan una ayuda en la calle y sus regalos lo ayudan; con 2 le ponen estorbos con su nombre.' }, { icono: 'moneda', que: 'Seguir, compartir o 50 toques', hace: '10 metros. Seguir cuenta una sola vez por persona.' }];
    }
  }
  /** Un recorte de la lámina para las listas y las pistas. */
  Escape.icono = (ruta, k, alto = 56) => { const p = LAMINAS.g[k], e = Math.min(alto * 1.25 / p[2], alto / p[3]), c = nodo('canvas', 'icono'), i = PistaEscape.gente || (PistaEscape.gente = Object.assign(new Image(), { src: `${ruta}arte/escape-gente.webp` })), pinta = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(i, p[0], p[1], p[2], p[3], 0, 0, c.width, c.height); }; c.width = p[2] * e * 2; c.height = p[3] * e * 2; c.style.width = p[2] * e + 'px'; c.style.height = p[3] * e + 'px'; c.setAttribute('aria-hidden', 'true'); if (i.complete && i.naturalWidth) pinta(); else i.addEventListener('load', pinta); return c; };

  const u = 'metros';
  Juegos.registrar('escape', {
    titulo: 'Escape del dragón', musica: 'escape', Juego: Escape, pixeles: 9e5, transparente: true, icono: Escape.icono,
    pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: AYUDAN, formas: { tenis: 'Acerca: tenis veloces', patin: 'Acerca: patineta', turbina: 'Acerca: turbo', vuelo: 'Acerca: alas', guardian: 'Acerca: dragoncito', suma: 'Aleja: solo metros', bolsa: 'Aleja: metros y monedas', dragon: 'Aleja: el dragón trae monedas', portal: 'Aleja: portal a otro mundo' }, dibujos: DIBUJO,
      premios: [['tenis', 1, 10], ['suma', 1, 10], ['patin', 10, 100], ['bolsa', 10, 100], ['turbina', 30, 300], ['bolsa', 30, 300], ['vuelo', 100, 1000], ['dragon', 100, 1000], ['guardian', 500, 5000], ['portal', 500, 5000]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: u })),
      eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Kilómetros por correr', v: 1000, min: 50, max: 1000000, por: 1000, unidad: 'km' }, { k: 'golpes', nombre: 'Golpes para volver al inicio', v: 3, min: 0, max: 20, unidad: 'golpes (0, nunca)' }, { k: 'velocidad', nombre: 'Velocidad del corredor', v: 14, min: 8, max: 26, unidad: 'normal: 14' }, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
