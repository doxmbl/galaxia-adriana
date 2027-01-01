'use strict';
/* Portero loco: Memo cuida la portería y los animales patean penales. El dedo lo lleva a donde cae el balón. Cada tiro del chat trae el nombre de quien lo mandó. */
(() => {
  const { tope, azar, rotulo, recorta } = Juegos.util, { Base, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat;
  const EVENTOS = tabla([
    ['perro', 'perro', 'Perro portero', 'Ataja lo que se le vaya a Memo durante 12 segundos.', 5, 1], ['cascara', 'cascara', 'Cáscaras', 'Se resbala durante 8 segundos.', 5],
    ['guante', 'guante', 'Guantes gigantes', 'Alcanza el doble durante 12 segundos.', 10, 1], ['lluvia', 'lluvia', 'Lluvia', 'Camina pesado durante 10 segundos.', 10],
    ['oro', 'balonoro', 'Balones de oro', 'Cuatro tiros que valen triple.', 20, 1], ['sandias', 'sandia', 'Le tiran sandías', 'Cuatro sandías seguidas.', 20],
    ['corazon', 'corazon', 'Escudo', 'Rebota el próximo gol y recupera una vida.', 30, 1], ['bombas', 'bomba', 'Bombas', 'Cuatro que NO debe tocar.', 30],
    ['reloj', 'reloj', 'Cámara lenta', 'Los tiros llegan despacio 8 segundos.', 50, 1], ['fuego', 'balonfuego', 'Balones de fuego', 'Tiros rapidísimos durante 10 segundos.', 50],
    ['barrera', 'barrera', 'Barrera', 'Tapa la mitad de los tiros durante 12 segundos.', 99, 1], ['reves', 'golpe', 'Al revés', 'Izquierda es derecha durante 12 segundos.', 99],
    ['silbato', 'silbato', 'Fuera de juego', 'Anula todos los tiros y los cuenta como atajados.', 199, 1], ['roja', 'roja', 'Tarjeta roja', 'Memo sale de la cancha 5 segundos.', 199],
    ['triple', 'balon', 'Atajadas triples', 'Cada atajada vale triple durante 15 segundos.', 299, 1], ['hielo', 'balonhielo', 'Balones de hielo', 'Seis tiros que lo congelan si los toca con el cuerpo.', 299],
    ['super', 'trofeo', 'Súper portero', 'Ataja todo durante 12 segundos.', 500, 1], ['toro', 'toro_gol', 'Penales del toro', 'El toro patea seis cañonazos.', 500],
  ]);
  /** Lo que se patea: rapidez, tamaño y cuánto vale. `no`: esto no se toca. */
  const TIROS = { balon: [1, 27, 1], balonfuego: [1.55, 36, 2], balonhielo: [1.15, 34, 2], balonoro: [1, 28, 3], sandia: [.95, 34, 2], cocoduro: [1.2, 27, 2], cactus: [.95, 32, 1, 1], bomba: [.9, 34, 1, 1] };
  const EQUIPO = ['conejo', 'burro', 'mono', 'cocodrilo'], ANIMALES = [...EQUIPO, 'toro'], ALTO = 130, donde = LAMINAS_CHAT.portero;
  class Portero extends Base {
    constructor(s) { super(s, O); this.empezar(true); }
    /** La portería va debajo de los regalos y los tiradores abajo, de espaldas. */
    midio(C) { const v = this.s.vista, u = this.u, p = v.vertical; this.e = Math.min(C.h * (p ? .28 : .5) / ALTO, (v.ancho - 24 * u) / 300); this.ancho = tope((v.ancho - (p ? 24 : 190) * u) / this.e, 270, p ? 420 : 470); this.cx = v.x + v.ancho / 2; this.piso = C.y + C.h * .72; this.cerca = C.y + C.h * (p ? .985 : 1.02); if (this.p) this.p.x = tope(this.p.x, -this.ancho / 2, this.ancho / 2); }
    en(x, y) { return [this.cx + x * this.e, this.piso - y * this.e]; }
    prepara(n, g) { this.faltan = n; this.golpes = g ? g.golpes || 0 : 0; this.racha = g ? g.racha || 0 : 0; this.lote = Math.max(1, Math.round(this.base / 280)); this.p = { x: 0, y: 0, vx: 0, t: 0, kO: 0, mira: 1, hace: '', hasta: 0, frio: 0 }; this.pide0 = 0; this.tiran = []; this.vuelan = []; this.cola = []; this.sale = 1.2; this.escudo = 0; this.can = { x: -this.ancho / 2 - 60, d: 1, t: 0 }; this.red = 0; }
    sigue() { this.golpes = 0; super.sigue(); }
    escenario(k) { this.golpes = 0; super.escenario(k); }
    guardaMio() { return { golpes: this.golpes, racha: this.racha }; }
    get corazones() { const n = this.v.golpes; return n ? Math.max(0, n - this.golpes) : null; }
    get veces() { return Math.min(3, 1 + Math.floor(this.racha / 6)); }
    lleva() { return [this.racha > 1 ? `Racha de ${miles(this.racha)}${this.veces > 1 ? `, vale ${this.veces}` : ''}` : 'Ataja los tiros', this.victorias]; }

    // ---------- Los tiros ----------
    /** Entra un animal, se acomoda y patea. `k`: quién; `b`: qué patea. */
    entra(k, b, de = '') { const l = [-.9, .9, 0, -.45, .45].filter(x => !this.tiran.some(t => Math.abs(t.x - x) < .3)); this.tiran.push({ k: k || EQUIPO[Math.floor(Math.random() * EQUIPO.length)], b: b || 'balon', de, x: l.length ? l[Math.floor(Math.random() * Math.min(3, l.length))] : azar(-.9, .9), t: 0, e: 'entra' }); }
    patea(t) {
      const [r, , , no] = TIROS[t.b], fuerte = t.k === 'toro' ? 1.35 : 1, a = this.ancho / 2 - 24, dura = 1.32 / this.v.velocidad * 100 / (r * fuerte * (1 + this.duro * .1 + this.vuelta * .08)); let x = azar(-a, a); if (Math.abs(x - this.p.x) < 40 && Math.random() < .6) x = -x; const y = Math.random() < .45 ? azar(12, 34) : azar(40, ALTO - 26);
      this.vuelan.push({ b: t.b, k: t.k, de: t.de, desde: t, x0: t.x * this.lejos, x, y, t: 0, dura, giro: azar(-9, 9), curva: Math.random() < .3 + this.duro * .1 ? azar(-60, 60) : 0, no, falla: azar(-1, 1) }); this.suena(t.k === 'toro' ? 'golpe1' : 'golpe4', .35, t.k === 'toro' ? .7 : azar(1, 1.3), 60); if (t.k === 'toro') this.s.fx.golpe(7);
    }
    /** Hasta dónde llegan los tiradores a los lados, en la línea de abajo. */
    get lejos() { return Math.min(this.s.vista.ancho / this.e * .5 - 40, this.ancho * .62); }
    /** Dónde va el balón: sale grande de los pies y se achica hasta la portería. */
    donde(b, k = Math.min(1, b.t / b.dura)) { const [X, Y] = this.en(b.x + Math.sin(k * 3.14) * b.curva, b.y), x0 = this.cx + b.x0 * this.e, y0 = this.cerca - 14 * this.e, q = Math.pow(k, .82); return [x0 + (X - x0) * q, y0 + (Y - y0) * q - Math.sin(q * 3.14) * 46 * this.e, 1.75 - q * .9]; }
    /** Con qué postura va por este tiro. */
    lance(b, lejos) { return lejos < 22 ? b.y > 80 ? 'arriba' : b.y < 24 ? 'bajo' : 'abraza' : b.y > 78 ? 'alto' : b.y < 28 ? 'bajo' : 'vuela'; }
    /** Llegó el tiro: si lo toca, ataja. */
    llega(b) {
      const p = this.p, R = this.reloj, lejos = Math.abs(b.x - p.x), puede = p.kO <= 0 && p.frio <= 0 && !this.si('roja'); const d = b.x - p.x, lance = this.lance(b, lejos), yo = puede && lejos < 190 ? this.cuerpo(lance, p.x + d * .55, lance === 'vuela' ? 28 : /arriba|alto/.test(lance) ? 24 : -2, 92 * donde[lance][3] / donde.listo[3], { sube: true, v: !/arriba|abraza/.test(lance) && d < 0, justo: 1 }) : null;
      // Se estira hacia el balón y cuenta si de verdad lo toca con el cuerpo o las manos; con los guantes grandes llega más lejos.
      let toca = puede && (lejos < 20 || !!yo && this.chocan(yo, [b.x, b.y, TIROS[b.b][1] * .4 + (this.si('guante') ? 46 : 0)])); if (this.si('super')) { if (b.no) toca = false; else { toca = true; p.x += (b.x - p.x) * .8; } }
      const [x, y] = this.en(b.x, b.y), e = this.e;
      if (b.no) { if (!toca) { this.cuenta(b, x, y, 'Bien, no la tocó'); return; } if (this.escudo) { this.usa(x, y); return; } p.kO = 1.1; this.racha = 0; this.pose('golpe', 1.1); if (b.b === 'bomba') { this.s.fx.chispas(x, y, 20, ['#ff5a2d', '#ffb43d', '#fff1a8'], 520 * e, 9); this.suena('p-revienta', .8, .8); } else this.suena('n-cae', .7); this.s.fx.golpe(10); this.s.fx.texto(x, y - 40 * e, '¡Eso no se toca!', MAL, 22 * this.u); this.gol(b, true); return; }
      if (toca) { p.mira = Math.sign(d) || p.mira; this.pose(lance, .42); p.salta = { x: p.x + d * .55, t: 0 }; if (b.b === 'balonhielo' && lejos < 24) { p.frio = 1.6; this.suena('n-agua', .5, 1.4); } this.cuenta(b, x, y); return; }
      if (this.si('perro') && Math.random() < .8) { this.can.x = b.x; this.can.muerde = R; this.suena('p-perro', .5, 1.1, 200); this.cuenta(b, x, y, '¡Buen perro!'); return; } if (this.escudo) { this.usa(x, y); this.cuenta(b, x, y, '¡Rebotó!'); return; } this.gol(b);
    }
    usa(x, y) { this.escudo = 0; this.suena('n-poder', .6); this.s.fx.onda(x, y, 120 * this.e, '#7de3ff'); }
    pose(k, t) { this.p.hace = k; this.p.hasta = this.reloj + t; }
    cuenta(b, x, y, dice) {
      this.racha++; const n = Math.min(Math.ceil(this.faltan), this.lote * this.veces * TIROS[b.b][2] * (this.si('triple') ? 3 : 1)); if (!this.gana) { this.faltan -= n; this.puntos += n; } b.fin = 1; this.vuelan.push({ b: b.b, bota: 1, x: b.x, y: b.y, vx: (b.x - this.p.x) * 5 + azar(-90, 90), vy: azar(160, 300), t: 0, dura: 1.1 }); this.s.fx.chispas(x, y, 9, ['#ffffff', '#ffe38f', '#7dff8a'], 330 * this.e, 6); this.suena(this.racha % 6 ? 'golpe5' : 'n-brilla', .35, azar(1, 1.3), 60);
      this.s.fx.texto(x, y - 24 * this.e, dice || (this.racha > 1 && this.racha % 6 === 0 && this.racha < 13 ? `¡Racha! Vale ${this.veces}` : `+${n}`), dice ? BIEN : ORO, (dice ? 19 : 22) * this.u); if (b.de) this.s.avisa(`Memo le atajó a ${b.de}`); if (b.desde) { b.desde.e = 'ay'; b.desde.t = 0; }
    }
    gol(b, solo) {
      b.fin = 1; if (!solo) { this.red = this.reloj; this.redX = b.x; this.redY = b.y; this.vuelan.push({ b: b.b, bota: 1, x: b.x, y: b.y, vx: 0, vy: 0, t: 0, dura: .9, dentro: 1 }); this.pose(Math.random() < .5 ? 'triste' : 'tirado', .7); this.suena('n-cae', .5, .8, 200); const [x, y] = this.en(b.x, b.y); this.s.fx.texto(x, y - 24 * this.e, b.de ? `¡Gol de ${recorta(b.de, 12)}!` : '¡Gol!', MAL, 26 * this.u); this.s.fx.golpe(5); this.racha = 0; if (b.b === 'balonfuego') this.p.kO = .4; } if (b.desde) { b.desde.e = 'gol'; b.desde.t = 0; }
      if (!this.v.golpes || this.gana) return; this.golpes++; if (this.golpes >= this.v.golpes) { this.cartel('', 'Le metieron todos: empieza otra vez', MAL, 'triste'); const n = Math.max(this.faltan, this.base); this.prepara(n, null); this.golpes = 0; this.p.kO = 1.2; this.sale = 2; }
    }

    // ---------- Lo que manda el chat ----------
    apoya(b, q) { if (b === 0) { this.durar('guante', 3); this.s.avisa(`${q} le puso guantes grandes`); } else { this.encola(null, null, q); this.s.avisa(`${q} va a patear`); } }
    encola(k, b, de) { if (this.cola.length < 30) this.cola.push([k, b, de]); }
    quita(k, n, quien, callado) {
      this.faltan = Math.max(0, this.faltan - n); const [x, y] = this.en(this.p.x, 50); if (callado) { this.s.fx.chispas(x, y, 8, ['#7dff8a', '#ffffff'], 300 * this.e, 6); return; } this.s.fx.onda(x, y, 150 * this.e, '#7dff8a'); if (quien) this.nombre = { t: quien, v: 0 }; this.suena('n-poder', .5, 1.1, 100);
      if (k === 'guante') this.durar('guante', 4); else if (k === 'perro') this.durar('perro', 8); else if (k === 'barrera') this.durar('barrera', 9); else if (k === 'silbato') { this.durar('guante', 6); this.ev_silbato(); } else { this.durar('super', 10); this.s.fx.confeti(this.s.vista, 80); this.s.fx.golpe(8); this.suena('gong', .6); }
    }
    /** Estorba: más tiros por atajar, y patea un animal con el nombre de quien lo mandó. */
    premio(k, n, quien, callado) { this.faltan += n; if (callado) { this.encola(null, null, ''); return; } const c = { conejo: 1, burro: 2, mono: 3, cocodrilo: 4, toro: 6 }[k] || 1, b = { burro: 'cocoduro', mono: 'cactus', cocodrilo: 'balonfuego', toro: 'balonfuego' }[k]; for (let i = 0; i < c; i++) this.encola(k, i % 2 === 0 && b || 'balon', quien); }
    ev_perro() { this.suena('p-perro', .7); }
    ev_cascara() { this.suena('n-resbala', .6); }
    ev_lluvia() { this.suena('n-ola', .5, 1.2); }
    ev_oro(de) { for (let i = 0; i < 4; i++) this.encola(null, 'balonoro', de); }
    ev_sandias(de) { for (let i = 0; i < 4; i++) this.encola('mono', 'sandia', de); }
    ev_bombas(de) { for (let i = 0; i < 4; i++) this.encola(null, i % 2 ? 'cactus' : 'bomba', de); }
    ev_corazon() { this.golpes = Math.max(0, this.golpes - 1); this.escudo = 1; }
    ev_silbato() { for (const b of [...this.vuelan]) if (!b.bota && !b.fin) { const [x, y] = this.donde(b); this.cuenta(b, x, y, 'Anulado'); } this.cola = this.cola.slice(0, 2); for (const t of this.tiran) if (t.e !== 'gol') { t.e = 'ay'; t.t = 0; } }
    ev_roja() { this.pose('triste', .6); this.suena('n-cae', .5); }
    ev_hielo(de) { for (let i = 0; i < 6; i++) this.encola(null, 'balonhielo', de); }
    ev_super() { this.s.fx.confeti(this.s.vista, 60); this.suena('gong', .5); }
    ev_toro(de) { for (let i = 0; i < 6; i++) this.encola('toro', 'balonfuego', de); this.suena('n-zombi', .7, .7); this.s.fx.golpe(9); }
    termina() { this.vuelan = this.vuelan.filter(b => b.bota); this.cola = []; for (const t of this.tiran) { t.e = 'ay'; t.t = 0; } this.p.kO = this.p.frio = 0; }

    // ---------- Cada instante ----------
    juega(dt) {
      const p = this.p, R = this.reloj, v = this.s.vista; p.t += dt; p.pasos = (p.pasos || 0) + Math.abs(p.vx) * dt / 120; p.kO = Math.max(0, p.kO - dt); p.frio = Math.max(0, p.frio - dt); if (this.nombre && (this.nombre.v += dt) > 2.4) this.nombre = null;
      // El dedo, en cualquier parte de la pantalla, dice a qué lado de la portería va.
      const a = this.ancho / 2 - 12; let va = null; const f = this.flechas; if (p.kO <= 0 && p.frio <= 0 && !this.gana && !this.si('roja')) { if (f) va = p.x + f.x * 200; else if (this.dedo) va = tope((this.dedo.x - this.cx) / Math.min(v.ancho * .42, this.ancho / 2 * this.e), -1, 1) * a; else if (this.solo) va = this.guia(dt); if (va != null && this.si('reves') && !this.solo) va = f ? p.x - f.x * 200 : -va; }
      const V = this.v.mueve * (this.si('lluvia') ? .55 : 1), q = va == null ? 0 : tope((va - p.x) * 9, -V, V); p.vx += (q - p.vx) * Math.min(1, dt * (this.si('cascara') ? 2.2 : 16)); p.x = tope(p.x + p.vx * dt, -a, a); if (Math.abs(p.vx) > 25) p.mira = Math.sign(p.vx); if (p.salta) { p.salta.t += dt; p.x += (tope(p.salta.x, -a, a) - p.x) * Math.min(1, dt * 14); if (p.salta.t > .18) p.salta = null; }
      const meta = 1 + (this.cola.length > 1) + (this.cola.length > 5) + (this.mundo > 0 || this.vuelta > 0 ? 1 : 0), lento = this.si('reloj') ? .45 : 1; if (!this.gana && (this.sale -= dt * lento) <= 0 && this.tiran.filter(t => t.e === 'entra').length < meta && this.tiran.length < 5) { const c = this.cola.shift(); this.sale = (this.cola.length > 2 ? .42 : .82) * 100 / this.v.velocidad; if (c) this.entra(...c); else { const r = Math.random(); this.entra(null, this.si('fuego') ? 'balonfuego' : r < .06 ? 'bomba' : r < .1 ? 'cactus' : r < .17 ? 'cocoduro' : r < .23 ? 'sandia' : r < .26 ? 'balonoro' : 'balon'); } }
      for (const t of this.tiran) { t.t += dt * (t.e === 'entra' ? lento : 1); if (t.e === 'entra' && t.t > .62) { t.e = 'tira'; t.t = 0; this.patea(t); } else if (/gol|ay/.test(t.e) && t.t > .95) t.fin = 1; else if (t.t > 6) t.fin = 1; } this.tiran = this.tiran.filter(t => !t.fin);
      for (const b of [...this.vuelan]) { if (b.fin) continue; b.t += dt * (b.bota ? 1 : lento); if (b.bota) { if (!b.dentro) b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 900 * dt; if (b.y < 12) { b.y = 12; b.vy = Math.abs(b.vy) * .5; } if (b.t > b.dura) b.fin = 1; continue; } if (this.si('barrera') && !b.barra && b.t / b.dura > .55) { b.barra = 1; if (Math.random() < .5) { const [x, y] = this.donde(b); this.golpeB = R; this.cuenta(b, x, y, '¡La tapó la barrera!'); continue; } } if (b.t >= b.dura) this.llega(b); } this.vuelan = this.vuelan.filter(b => !b.fin);
      const c = this.can; c.t += dt; if (this.si('perro')) { const b = this.vuelan.find(b => !b.bota && !b.no), x = b ? b.x : Math.sin(R * 1.4) * a * .8; c.d = Math.sign(x - c.x) || 1; c.x += tope(x - c.x, -330 * dt, 330 * dt); }
      if (this.gana && Math.random() < dt * 3) this.s.fx.confeti(v, 6);
    }
    /** Juega solo: va por el tiro que llega primero, y a veces calcula mal. */
    guia() { const l = this.vuelan.filter(b => !b.bota && !b.fin && b.t / b.dura > .22).sort((a, b) => (a.dura - a.t) - (b.dura - b.t)), b = l[0]; if (!b) return this.p.x * .5; if (b.no) { const o = l.find(q => !q.no); if (o && Math.abs(o.x - b.x) > 90) return o.x; return b.x > 0 ? b.x - 110 : b.x + 110; } return b.x + (Math.abs(b.falla) > .88 ? Math.sign(b.falla) * 95 : b.falla * 26); }

    // ---------- Dibujo ----------
    pintaMundo(g, v, L) {
      const C = this.C, e = this.e, u = this.u, R = this.reloj, p = this.p, i = this.fondo(), sueloY = this.piso - 14 * e;
      // El horizonte del dibujo está al 45 % de su alto y se pone justo detrás de la portería.
      if (i) { const s = Math.max(v.ancho / i.width, (sueloY - v.y) / (i.height * .56), (v.y + v.alto - sueloY) / (i.height * .44)) * 1.02, w = i.width * s, h = i.height * s; g.drawImage(i, this.cx - w / 2, sueloY - h * .56, w, h); } else { g.fillStyle = '#1c3a22'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
      this.pintaPorteria(g, 0); for (const b of this.vuelan) if (b.dentro) this.pintaBalon(g, L, b); this.pintaPorteria(g, 1);
      if (this.si('perro') || R - (this.can.muerde || -9) < .4) { const [x, y] = this.en(this.can.x, 0); this.sombra(g, x, y, 24); this.pon(g, 'perro', x, y - Math.abs(Math.sin(R * 11)) * 4 * e, 48, { v: this.can.d < 0, paso: R * 2.2 }); }
      // Por dónde va a entrar cada tiro: el aro se cierra cuando llega.
      for (const b of this.vuelan) if (!b.bota) { const [x, y] = this.en(b.x, b.y), k = b.t / b.dura, r = (24 + (1 - k) * 38) * e; g.globalAlpha = tope(k * 4, 0, .95); g.strokeStyle = b.no ? '#ff4d4d' : b.b === 'balonoro' ? ORO : '#ffffff'; g.lineWidth = 3.4 * e; g.setLineDash(b.no ? [7 * e, 6 * e] : []); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.setLineDash([]); if (b.no) { g.lineWidth = 4 * e; g.beginPath(); g.moveTo(x - 10 * e, y - 10 * e); g.lineTo(x + 10 * e, y + 10 * e); g.moveTo(x + 10 * e, y - 10 * e); g.lineTo(x - 10 * e, y + 10 * e); g.stroke(); } g.globalAlpha = 1; }
      this.pintaMemo(g); if (this.si('barrera')) { const y = this.piso + (this.cerca - this.piso) * .34, b = R - (this.golpeB || -9) < .2 ? Math.sin(R * 60) * 3 * e : 0; for (const k of [-1, 1]) { this.sombra(g, this.cx + k * this.ancho * .24 * e, y, 40); this.pon(g, 'barrera', this.cx + k * this.ancho * .24 * e + b, y, 74); } }
      const l = this.vuelan.filter(b => !b.bota); for (const t of this.tiran) this.pintaTirador(g, L, t); for (const b of this.vuelan) if (b.bota && !b.dentro) this.pintaBalon(g, L, b); for (const b of l.sort((a, b) => b.t / b.dura - a.t / a.dura)) this.pintaBalon(g, L, b);
      if (this.si('lluvia')) { g.strokeStyle = 'rgba(190,225,255,.5)'; g.lineWidth = 1.6 * u; g.beginPath(); for (let k = 0; k < 70; k++) { const x = v.x + ((k * 73.7 * u - R * 90 * u) % v.ancho + v.ancho) % v.ancho, y = v.y + (k * 131.3 * u + R * (620 + k % 5 * 60) * u) % v.alto; g.moveTo(x, y); g.lineTo(x - 5 * u, y + 20 * u); } g.stroke(); this.pon(g, 'lluvia', ...this.en(p.x, 168), 58, { medio: true }); }
      if (this.nombre) { const k = this.nombre; g.globalAlpha = tope(Math.min(k.v * 6, (2.4 - k.v) * 2), 0, 1); if (!(this.carteles[0] && this.carteles[0].quien)) rotulo(g, recorta(k.t, 16), ...this.en(p.x, 128), 19 * u, BIEN); g.globalAlpha = 1; }
      const d = g.createLinearGradient(0, v.y, 0, C.y + 20 * u); d.addColorStop(0, 'rgba(10,8,20,.72)'); d.addColorStop(1, 'rgba(10,8,20,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, C.y - v.y + 60 * u);
    }
    /** La portería: primero la red de atrás, luego los postes. La red se hunde donde entra un gol. */
    pintaPorteria(g, delante) {
      const e = this.e, w = this.ancho / 2, h = ALTO, k = tope(1 - (this.reloj - (this.red || -9)) / .6, 0, 1), P = (x, y) => { const d = k ? Math.exp(-((x - this.redX) ** 2 + (y - this.redY) ** 2) / 2600) * k * 16 : 0, a = 1 - .1, X = x * a, Y = y * .9 + 10; return [this.cx + (X + (x - (this.redX || 0)) * d * .012) * e, this.piso - (Y + d) * e]; };
      if (!delante) { g.fillStyle = 'rgba(10,14,26,.28)'; g.beginPath(); g.moveTo(...this.en(-w, h)); g.lineTo(...this.en(w, h)); g.lineTo(...this.en(w, 0)); g.lineTo(...P(w, 0)); g.lineTo(...P(-w, 0)); g.lineTo(...this.en(-w, 0)); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2 * e; g.beginPath(); const n = Math.round(w * 2 / 17); for (let a = 0; a <= n; a++) for (let y = 0; y <= h; y += h / 8) { const [X, Y] = P(-w + a / n * w * 2, y); if (y) g.lineTo(X, Y); else g.moveTo(X, Y); } for (let y = 0; y <= 8; y++) for (let a = 0; a <= n; a++) { const [X, Y] = P(-w + a / n * w * 2, y / 8 * h); if (a) g.lineTo(X, Y); else g.moveTo(X, Y); } for (const s of [-1, 1]) for (let y = 0; y <= 8; y++) { g.moveTo(...this.en(s * w, y / 8 * h)); g.lineTo(...P(s * w, y / 8 * h)); } g.stroke(); return; }
      g.lineCap = g.lineJoin = 'round'; for (const [c, n, m] of [['rgba(20,24,40,.55)', 11, 1.5], ['#e9eef5', 8, 0], ['#ffffff', 3.4, -1.4]]) { g.strokeStyle = c; g.lineWidth = n * e; g.beginPath(); g.moveTo(...this.en(-w + m, 0)); g.lineTo(...this.en(-w + m, h - m)); g.lineTo(...this.en(w + m, h - m)); g.lineTo(...this.en(w + m, 0)); g.stroke(); }
    }
    pintaBalon(g, L, b) {
      const e = this.e, R = this.reloj, t = TIROS[b.b][1]; if (b.bota) { const [x, y] = this.en(b.x, b.y); this.pon(g, b.b, x, y, t * .8, { medio: true, giro: b.t * 9, al: Math.min(1, (b.dura - b.t) * 4) }); return; }
      const [x, y, s] = this.donde(b); for (let k = 1; k < 4; k++) { const q = b.t / b.dura - k * .05; if (q > 0) { const [X, Y, S] = this.donde(b, q); g.globalAlpha = .2 - k * .045; g.fillStyle = b.b === 'balonfuego' ? '#ff8a2d' : b.b === 'balonhielo' ? '#9fe6ff' : '#ffffff'; g.beginPath(); g.arc(X, Y, t * S * .42 * e, 0, 7); g.fill(); g.globalAlpha = 1; } }
      this.pon(g, b.b, x, y, t * s, { medio: true, giro: /fuego|bomba/.test(b.b) ? Math.sin(R * 12) * .2 : b.t * b.giro }); this.dice(g, L, b.de, x, y + (t * s * .5 + 14) * e, 14, '#ffd0a0');
    }
    pintaTirador(g, L, t) {
      const e = this.e, u = this.u, X = this.cx + t.x * this.lejos * e, y = this.cerca, toro = t.k === 'toro', alto = (toro ? 122 : 94) * (this.bajo ? .8 : 1); let k = t.k, dy = 0, al = 1, sy = 1; if (t.e === 'entra') { al = tope(t.t * 6, 0, 1); dy = (1 - tope(t.t * 5, 0, 1)) * 40; sy = 1 - Math.max(0, t.t - .42) * .5; } else if (t.e === 'tira') k += '_tira'; else { k += t.e === 'gol' ? '_gol' : '_ay'; al = tope((.95 - t.t) * 5, 0, 1); if (t.e === 'gol') dy = -Math.abs(Math.sin(t.t * 10)) * 14; }
      g.globalAlpha = al; this.sombra(g, X, y, toro ? 40 : 28, .35); this.pon(g, k, X, y + dy * e, alto, { al, sy, ...(t.e === 'entra' ? { paso: t.t * 2.2, modo: t.t < .44 ? 'anda' : 'respira' } : t.e === 'gol' ? { paso: t.t * 1.8, modo: 'respira' } : {}) }); g.globalAlpha = 1; if (t.b !== 'balon' && t.e === 'entra') this.pon(g, t.b, X + 34 * e, y - 12 * e, TIROS[t.b][1] * 1.1, { medio: true, al }); this.dice(g, L, t.de, X, y - (alto + 14) * e, 15, toro ? '#ff9d80' : '#ffd0a0');
    }
    pintaMemo(g) {
      const p = this.p, e = this.e, R = this.reloj, [x, y] = this.en(p.x, 0); let k = 'listo', giro = 0, sy = 1, dy = 0, v = p.mira < 0, mueve = {}; const hace = p.hasta > R && p.hace;
      if (this.si('roja')) { const X = this.cx + (this.ancho / 2 + 14) * e; this.sombra(g, Math.min(X, this.s.vista.x + this.s.vista.ancho - 34 * e), y, 24); this.yo(g, 'triste', Math.min(X, this.s.vista.x + this.s.vista.ancho - 34 * e), y, 92); this.pon(g, 'roja', x, y - 60 * e, 46, { medio: true, giro: Math.sin(R * 5) * .15 }); return; }
      if (this.gana) { k = 'feliz'; sy = 1 + Math.sin(R * 9) * .04; } else if (p.kO > 0) k = hace === 'golpe' ? 'golpe' : 'tirado'; else if (hace) { k = hace; if (/arriba|alto/.test(k)) dy = -26; else if (k === 'vuela') dy = -30; if (/arriba|abraza|triste/.test(k)) v = false; } else if (Math.abs(p.vx) > 40) { k = 'paso'; mueve = { paso: p.pasos }; dy = -Math.abs(Math.sin(p.pasos * 6.28)) * 3; giro = tope(p.vx / 2600, -.12, .12); } else { sy = 1 + Math.sin(R * 6) * .015; v = false; mueve = { paso: R * .9, modo: 'respira' }; }
      this.sombra(g, x, y + 2 * e, 34 + dy * .3, .36); if (this.si('super')) { const q = g.createRadialGradient(x, y - 45 * e, 4, x, y - 45 * e, 90 * e); q.addColorStop(0, 'rgba(255,214,90,.6)'); q.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = q; g.fillRect(x - 90 * e, y - 135 * e, 180 * e, 180 * e); } if (p.frio > 0) g.filter = 'hue-rotate(150deg) brightness(1.2)'; this.yo(g, k, x, y + (dy + 2) * e, 92, { v, giro, sy, ...mueve }); g.filter = 'none';
      if (this.si('guante') && p.kO <= 0) { const s = Math.sin(R * 7) * 3; for (const d of [-1, 1]) this.pon(g, 'guante', x + d * 54 * e, y + (dy - 52 + s * d) * e, 52, { medio: true, v: d < 0, giro: d * .25 }); } if (this.escudo) this.pon(g, 'escudo', x, y - 46 * e, 128 + Math.sin(R * 4) * 4, { medio: true, al: .5 }); if (this.si('cascara')) for (let i = 0; i < 3; i++) this.pon(g, 'cascara', ...this.en((i - 1) * this.ancho * .3, -6), 20);
    }
  }
  const O = {
    clave: 'portero', ref: 'listo', renglones: true, columnas: ['ATAJAR', 'MÁS TIROS'], unidad: ['atajada', 'atajadas'], simple: 'conejo', simpleBien: 'guante', poco: 5, tituloMio: 'Atajar o patear', premioIcono: 'trofeo',
    mundos: [{ clave: 'barrio', nombre: 'Cancha del barrio', pide: 1 }, { clave: 'estadio', nombre: 'Gran estadio', pide: 1.5 }, { clave: 'playa', nombre: 'Final en la playa', pide: 2 }, { clave: 'nieve', nombre: 'Cancha nevada', pide: 2.5 }, { clave: 'luna', nombre: 'Copa lunar', pide: 3 }],
    eventos: EVENTOS, bien: ['guante', 'perro', 'barrera', 'silbato', 'trofeo'], dibujos: { guante: 'guante', perro: 'perro', barrera: 'barrera', silbato: 'silbato', trofeo: 'trofeo', conejo: 'conejo_gol', burro: 'burro_gol', mono: 'mono_gol', cocodrilo: 'cocodrilo_gol', toro: 'toro_gol' }, dura: { perro: 12, cascara: 8, guante: 12, lluvia: 10, reloj: 8, fuego: 10, barrera: 12, reves: 12, roja: 5, triple: 15, super: 12 },
    opciones: [[1, 'Ayudar a Memo'], [2, 'Patearle']], si: /^(1|ayuda|ayudo|memo|portero|ataja)$/, no: /^(2|gol|patea|pateo|tiro|penal)$/, logro: t => `¡Nadie le gana! ${t.nombre}`, dica: 'Ataja solo. Arrastra para moverlo tú',
    mando: 'Pon el dedo donde va a llegar el balón: el aro que se cierra te lo dice. Lo que trae una X no se toca. En computadora, con las flechas.', ajustes: [['meta', 'Atajadas por lograr', n => miles(n)], ['golpes', 'Empieza el partido otra vez con', n => n ? `${n} ${n === 1 ? 'gol' : 'goles'}` : 'ninguno, siempre sigue'], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: v => [['trofeo', 'Cómo se gana', 'Memo ataja todos los tiros que faltan. Si entra un gol, no se descuenta nada.'], ['balonoro', 'La racha', 'Seis atajadas seguidas y cada una vale el doble; doce, el triple. Un gol la corta. El balón de oro vale tres.'], ['bomba', 'Lo que no se toca', 'Las bombas y los cactus llegan con una X roja: hay que quitarse. Si los toca, queda mareado.'], ['toro_gol', 'Los goles', v.golpes ? `Con ${v.golpes} ${v.golpes === 1 ? 'gol' : 'goles'} empieza el partido otra vez.` : 'Un gol corta la racha, pero el partido sigue.'], ['conejo_gol', 'Escribe 1 o 2', 'Con 1 le ponen guantes grandes y sus regalos atajan; con 2 patean un penal con su nombre y sus regalos mandan más tiros.']],
  };
  Juegos.registrar('portero', {
    titulo: 'Portero loco', musica: 'portero', Juego: Portero, pixeles: 9e5, icono: iconos('portero'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: O.bien, formas: { guante: 'Ataja: guantes grandes', perro: 'Ataja: perro portero', barrera: 'Ataja: barrera', silbato: 'Ataja: fuera de juego', trofeo: 'Ataja: súper portero', conejo: 'Patea: conejo', burro: 'Patea: burro', mono: 'Patea: mono', cocodrilo: 'Patea: cocodrilo', toro: 'Patea: toro' }, dibujos: O.dibujos,
      premios: [['guante', 1, 5], ['conejo', 1, 5], ['perro', 10, 30], ['burro', 10, 30], ['barrera', 30, 100], ['mono', 30, 100], ['silbato', 100, 300], ['cocodrilo', 100, 300], ['trofeo', 500, 999], ['toro', 500, 999]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'atajadas' })), eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Atajadas por lograr', v: 600, min: 20, max: 1000000, unidad: 'atajadas' }, { k: 'golpes', nombre: 'Goles para empezar el partido otra vez', v: 0, min: 0, max: 100, unidad: 'goles (0, nunca)' }, { k: 'velocidad', nombre: 'Rapidez de los tiros', v: 100, min: 40, max: 250, unidad: 'normal: 100' }, { k: 'mueve', nombre: 'Rapidez de Memo', v: 420, min: 150, max: 900, unidad: 'normal: 420' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
