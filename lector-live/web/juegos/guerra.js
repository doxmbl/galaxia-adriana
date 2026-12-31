'use strict';
/* Guerra: la Luz contra la Sombra. Cada regalo manda tropas con el nombre de quien lo dio; gana quien tumbe el castillo rival. */
(() => {
  const { aves, dibujo, imagen, mezcla, tope, azar, corta, recorta, rotulo, bandera, opcion, poner, nodo, boton, llano, Letreros } = Juegos.util;
  const TROPAS = [
    { clave: 'soldado', nombre: 'Soldado', desde: 1, vida: 20, dano: 5, muro: 2.6, cada: .92, llega: 92, vel: 85, alto: 128, golpe: [.2, .07, .24], embiste: 30 },
    { clave: 'arquero', nombre: 'Arquero', desde: 10, vida: 60, dano: 14, muro: 9, cada: 1.1, llega: 300, vel: 72, alto: 134, tiro: 'flecha' },
    { clave: 'jinete', nombre: 'Caballero', desde: 30, vida: 200, dano: 46, muro: 27, cada: 1.15, llega: 122, vel: 165, alto: 190, golpe: [.3, .09, .28], embiste: 62 },
    { clave: 'catapulta', nombre: 'Catapulta', desde: 100, vida: 320, dano: 95, cada: 2.4, llega: 430, vel: 46, alto: 185, tiro: 'roca', area: 130 },
    { clave: 'gigante', nombre: 'Gigante', desde: 500, vida: 2200, dano: 190, cada: 1.5, llega: 160, vel: 52, alto: 300, area: 120, golpe: [.42, .09, .4], embiste: 34 },
    { clave: 'dragon', nombre: 'Dragón', desde: 1000, vida: 4200, dano: 330, cada: 1.5, llega: 300, vel: 95, alto: 270, area: 170, tiro: 'fuego', vuela: 210 },
  ];
  // Lo que cuesta cada tropa lo decide quien transmite; `rango` es su tamaño, que no cambia.
  for (const t of TROPAS) { const d = t.desde; t.rango = d; Object.defineProperty(t, 'desde', { get: () => { const l = Juegos.lista.guerra ? Juegos.edicion('guerra').premios : []; const p = l.find(p => p.k === t.clave); return p ? p.monedas : d; } }); }
  const mon = n => n === 1 ? '1 moneda, una rosa' : `${n} monedas`;
  const BANDOS = [{ clave: 'oro', nombre: 'Luz', color: '#ffc53d', voz: 'luz' }, { clave: 'sombra', nombre: 'Sombra', color: '#ff5a5f', voz: 'sombra' }];
  const MAXIMO = 22;
  /** Cada tira tiene seis poses: tres pasos, prepara, pega y cae. Medidas de preparar-poses.py: ancho, alto, dónde pisa (x, y) y alto del cuerpo. */
  const POSES = {
    'oro-soldado': [307, 214, 140, 213, 200],
    'sombra-soldado': [302, 213, 115, 211, 200],
    'oro-arquero': [257, 238, 126, 236, 210],
    'sombra-arquero': [253, 241, 136, 240, 210],
    'oro-jinete': [365, 342, 176, 341, 260],
    'sombra-jinete': [460, 392, 207, 390, 260],
    'oro-catapulta': [320, 321, 160, 320, 240],
    'sombra-catapulta': [319, 311, 160, 310, 240],
    'oro-gigante': [490, 387, 271, 385, 380],
    'sombra-gigante': [497, 409, 285, 408, 380],
    'oro-dragon': [341, 368, 177, 332, 330],
    'sombra-dragon': [341, 368, 177, 332, 330],
  };
  /** Cuánto se adelanta (-1 a 1) y se inclina quien pega: coge impulso atrás, embiste de golpe y vuelve. */
  const embestida = (v, [sube, baja, vuelve]) => v < sube ? -(1 - (1 - v / sube) ** 2) * .5 : v < sube + baja ? mezcla(-.5, 1, (v - sube) / baja) : Math.max(0, 1 - (v - sube - baja) / vuelve) ** 1.5;
  const PASOS = [0, 1, 2, 1], PARADO = 1, PREPARA = 3, PEGA = 4, CAE = 5;
  /** Dónde están las ruedas en el dibujo de la catapulta: x, y, radio. */
  const RUEDAS = { oro: [[54, 273, 41], [204, 273, 41]], sombra: [[54, 260, 41], [204, 260, 41]] };
  /** Lo que lanza cada castillo y lo que cae del cielo con la furia. */
  /** Una brasa de orillas suaves, dibujada una sola vez por color. */
  const BRASAS = new Map(), brasa = c => { let l = BRASAS.get(c); if (!l) { l = document.createElement('canvas'); l.width = l.height = 64; const q = l.getContext('2d'), d = q.createRadialGradient(32, 32, 2, 32, 32, 32); d.addColorStop(0, '#fff'); d.addColorStop(.28, c); d.addColorStop(1, c + '00'); q.fillStyle = d; q.fillRect(0, 0, 64, 64); BRASAS.set(c, l); } return l; };
  const TORRE = { clave: 'torre', dano: 3, tiro: 'flecha', alto: 0 }, METEORO = { clave: 'meteoro', dano: 60, tiro: 'fuego', area: 130, alto: 0 }, FURIA = 300;

  class Guerra {
    constructor(s) {
      this.s = s; this.ganadas = [0, 0]; this.reloj = 0;
      this.preparar = BANDOS.flatMap(b => TROPAS.map(t => `${s.ruta}arte/poses-${b.clave}-${t.clave}.webp`)); this.preparar.forEach(imagen);
      for (const b of BANDOS) for (const r of ['', '-roto']) imagen(`${s.ruta}arte/castillo-${b.clave}${r}.webp`);
      this.barras = BANDOS.map((x, i) => { const b = nodo('div', 'barra ' + (i ? 'der' : 'izq')); b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.num = nodo('b'); b.vida.append(b.lleno, b.num); b.datos = nodo('div', 'barra-datos'); b.append(b.quien, b.vida, b.datos); return b; });
      this.medio = nodo('div', 'barra-medio', '0–0'); s.arriba.append(this.barras[0], this.medio, this.barras[1]);
      this.bandos = nodo('div', 'bandos'); s.abajo.prepend(this.bandos); s.lema('Escribe tu número y regala. Bajo cada tropa están sus monedas');
      this.reiniciar();
    }
    /** Las tropas ya salen en cada bando; por turnos van los eventos. */
    pistas() { return Juegos.edicion('guerra').eventos.filter(x => x.si && x.monedas).sort((a, b) => a.monedas - b.monedas).map(x => [x.icono, x.monedas, x.nombre]); }
    /** Siempre a la vista: qué escribir para cada lado y qué manda cada regalo. */
    explicar() {
      const t = TROPAS.map(t => t.desde).join(); if (t === this.explicado) return; this.explicado = t;
      this.bandos.replaceChildren(...BANDOS.map((b, i) => { const d = nodo('div', 'bando ' + b.clave), c = nodo('div', 'bando-tropas'); const h = nodo('b'); h.append(nodo('em', '', i + 1), `Escribe ${i + 1}: ${b.nombre}`); d.append(h, c); for (const t of TROPAS) { const f = nodo('span'), m = nodo('img'); Juegos.util.insiste(m, `${this.s.ruta}arte/${b.clave}-${t.clave}.webp`); m.alt = t.nombre; f.append(m, nodo('i', '', corta(t.desde))); c.append(f); } return d; }));
    }
    get resistencia() { return opcion('castillo', 1500); }
    ajustes(c) {
      const f = nodo('div', 'hoja-fila');
      const pinta = () => f.replaceChildren(...[['Corta', 500], ['Normal', 1500], ['Larga', 5000], ['Épica', 20000]].map(([t, n]) => { const b = boton(t, 'hoja-inter', () => { poner('castillo', n); this.reiniciar(); pinta(); }); b.setAttribute('aria-pressed', n === this.resistencia); return b; }));
      pinta(); const d = nodo('div', 'hoja-prueba'); d.append(nodo('p', '', 'Cuánto aguantan los castillos. Al cambiarlo empieza otra batalla:'), f); c.append(d);
    }
    reglas() {
      return [{ dibujo: 'castillo-oro', que: 'Escribe 1 o 2', hace: '1 es la Luz y 2 es la Sombra; también vale escribir el nombre. Eliges bando hasta que acabe la batalla. Si no escribes, entras al que tenga menos gente.' },
        ...TROPAS.map(t => ({ dibujo: 'oro-' + t.clave, que: mon(t.desde), hace: `${t.nombre}: ${t.vida} de vida y ${t.dano} de daño.` })),
        ...Juegos.edicion('guerra').eventos.filter(x => x.si && x.monedas).map(x => ({ icono: x.icono, que: `${x.nombre}, desde ${x.monedas} monedas`, hace: x.hace })), { dibujo: 'sombra-dragon', que: `Cada ${FURIA} monedas del bando`, hace: 'Lluvia de fuego sobre el rival.' }, { dibujo: 'sombra-soldado', que: 'Seguir o 50 toques', hace: 'Un soldado gratis.' }];
    }
    reiniciar() { this.efecto = { doble: [0, 0], escudo: [0, 0], hielo: [0, 0], robo: [0, 0] }; this.perdidas = [[], []]; this.explicar(); this.tropas = []; this.tiros = []; this.muertos = []; this.clavadas = []; this.tajos = []; this.choques = []; this.furia = [0, 0]; this.lluvia = []; this.torre = [0, .8]; this.guardias = 2; this.castillos = [0, 1].map(() => ({ vida: this.resistencia, tiembla: 0, cae: 0 })); this.fin = 0; this.cola = [[], []]; this.aportes = [0, 0]; this.avisado = [false, false]; for (const g of this.s.clasificacion.gente.values()) { g.bando = null; g.eligio = false; } this.arranca = 1.2; }
    medir() {
      const v = this.s.vista; this.escala = v.vertical ? .54 : 1; this.hondo = v.vertical && v.alto * v.css > 560 ? 100 : 54; this.castilloAlto = v.vertical ? 270 : 430;
      const w = this.castilloAlto * 1.05; this.puertas = [v.x + w * (v.vertical ? .3 : .55), v.x + v.ancho - w * (v.vertical ? .3 : .55)]; this.centros = [v.x + w * (v.vertical ? .1 : .4), v.x + v.ancho - w * (v.vertical ? .1 : .4)];
    }
    bandoDe(q) {
      if (q.bando == null) { const n = [0, 0]; for (const g of this.s.clasificacion.gente.values()) if (g.bando != null) n[g.bando]++; q.bando = n[0] === n[1] ? (this.aportes[0] <= this.aportes[1] ? 0 : 1) : n[0] < n[1] ? 0 : 1; }
      return q.bando;
    }
    evento(e, q) {
      if (e.tipo === 'comentario') {
        const t = llano(e.texto), b = /^(luz|oro|dorado|1)$/.test(t) ? 0 : /^(sombra|oscuridad|rojo|2)$/.test(t) ? 1 : -1;
        if (b >= 0 && !q.eligio) { q.bando = b; q.eligio = true; this.s.avisa(`${q.nombre} pelea por la ${BANDOS[b].nombre}`); }
        return;
      }
      let monedas = 0, cantidad = 1;
      if (e.tipo === 'regalo') { monedas = e.monedas; cantidad = e.cantidad; }
      else if (e.tipo === 'seguidor') monedas = 1;
      else if (e.tipo === 'likes') { q.taps = (q.taps || 0) + e.cantidad; cantidad = monedas = Math.floor(q.taps / 50); q.taps %= 50; }
      if (!monedas) return;
      const b = this.bandoDe(q), uno = monedas / cantidad, t = TROPAS.filter(t => uno >= t.desde).sort((a, b) => b.rango - a.rango)[0] || TROPAS[0]; this.aportes[b] += monedas;
      if (!this.fin && (this.furia[b] += monedas) >= FURIA) {
        const n = Math.min(3, Math.floor(this.furia[b] / FURIA)); this.furia[b] %= FURIA;
        for (let k = 0; k < n * 9; k++) this.lluvia.push({ b, falta: .6 + k * .17 });
        this.cartel = { t: `¡Lluvia de fuego de la ${BANDOS[b].nombre}!`, v: 0 }; this.s.sonido.suena('dragon', .7, .8);
      }
      // Lo que sobra entre un escalón y otro se vuelve tropa más fuerte.
      const fuerza = Math.max(1, uno / t.desde), salen = Math.min(cantidad, 12);
      for (let k = 0; k < salen; k++) this.cola[b].push({ t, q, fuerza: fuerza * cantidad / salen });
      this.s.avisa(`${bandera(q.pais)} ${q.nombre} manda ${cantidad > 1 ? cantidad + ' × ' : ''}${t.nombre.toLowerCase()} por la ${BANDOS[b].nombre}`.trim());
      if (t.clave === 'dragon') { this.s.sonido.suena('dragon', 1); this.s.sonido.voz('despierta', true); this.s.fx.golpe(16); this.cartel = { t: `¡Dragón de ${recorta(q.nombre, 12)}!`, v: 0 }; }
      else if (t.clave === 'gigante') { this.s.sonido.suena('cuerno', .8); this.s.sonido.voz('gigante', true); this.cartel = { t: `¡Gigante de ${recorta(q.nombre, 12)}!`, v: 0 }; }
      else if (salen >= 5 || t.rango >= 100) this.s.sonido.voz('refuerzos');
    }
    // ---------- Eventos ----------
    lanzar(k, q) {
      const b = q ? this.bandoDe(q) : this.castillos[0].vida <= this.castillos[1].vida ? 0 : 1, o = 1 - b, S = this.s.sonido, fx = this.s.fx, N = BANDOS[b].nombre, quien = q || { nombre: '', pais: null }, R = this.reloj, E = this.efecto; if (this.fin) return;
      const dice = t => { this.cartel = { t, v: 0 }; this.s.avisa(`${q ? q.nombre + ': ' : ''}${t.replace(/[¡!]/g, '')}`); }, mias = this.tropas.filter(u => u.b === b), suyas = this.tropas.filter(u => u.b === o);
      if (k === 'lluvia') { dice(`¡Lluvia de monedas de la ${N}!`); fx.confeti(this.s.vista, 90, ['#ffc53d', '#ffe38f', '#d98a12']); for (let i = 0; i < 6; i++) this.cola[b].push({ t: TROPAS[0], q: quien, fuerza: 1 }); }
      else if (k === 'doble') { dice(`¡Doble daño de la ${N}!`); E.doble[b] = R + 12; S.suena('gong', .8, 1.2); }
      else if (k === 'escudo') { dice(`¡Escudo de la ${N}!`); E.escudo[b] = R + 10; S.suena('acero', .8, .8); }
      else if (k === 'curacion') { dice(`¡Curación de la ${N}!`); for (const u of mias) u.vida = u.tope; const c = this.castillos[b]; c.vida = Math.min(this.resistencia, c.vida + this.resistencia * .1); fx.chispas(this.centros[b], 520, 60, ['#7dff8a', '#fff'], 600, 9); S.suena('poder', .9, 1.4); }
      else if (k === 'congelar') { dice(`¡La ${N} congela a la ${BANDOS[o].nombre}!`); E.hielo[o] = R + 5; S.suena('acero', .8, 1.7); }
      else if (k === 'terremoto') { dice('¡Terremoto!'); fx.golpe(26); S.suena('derrumbe', .8); for (const u of suyas) { u.vida -= u.tope * .25; if (!u.t.vuela && u.yy === 0) { u.vy = -azar(320, 520); u.volado = u.t.rango < 100; } } this.da({ b, t: TORRE, fuerza: this.resistencia * .04 / TORRE.dano }, 'muro', this.puertas[o], 640); }
      else if (k === 'meteoritos') { dice(`¡Meteoritos de la ${N}!`); for (let i = 0; i < 14; i++) this.lluvia.push({ b, falta: .4 + i * .16 }); S.suena('dragon', .7, .8); }
      else if (k === 'jefe') { dice(`¡Jefe gigante de la ${N}!`); this.cola[b].unshift({ t: TROPAS[4], q: q || { nombre: 'Jefe', pais: null }, fuerza: 2 }); S.suena('cuerno', .9); S.voz('gigante', true); }
      else if (k === 'robo') { dice(`¡La ${N} roba vida!`); E.robo[b] = R + 12; S.suena('poder', .8, .7); }
      else if (k === 'revancha') { const v = this.perdidas[b].splice(-6); if (!v.length) { dice(`La ${N} no tiene caídos`); return; } dice(`¡Revancha de la ${N}!`); for (const u of v) this.cola[b].push({ t: u.t, q: u.q, fuerza: u.fuerza }); S.suena('cuerno', .8, 1.2); }
    }
    sale(b, d) {
      const mias = this.tropas.filter(x => x.b === b && !x.guardia);
      // Con el campo lleno, el refuerzo se une a una tropa igual en vez de amontonarse.
      if (mias.length >= MAXIMO) { const u = mias.filter(x => x.t === d.t).sort((a, c) => a.fuerza - c.fuerza)[0]; if (!u) return false; u.fuerza += d.fuerza; u.vida += d.t.vida * d.fuerza; u.tope += d.t.vida * d.fuerza; u.q = d.q; return true; }
      // Salen repartidos en tres filas: así siempre hay varios duelos y no uno solo con los demás mirando.
      this.filas = this.filas || [0, 0]; const z = [.12, .88, .5][this.filas[b]++ % 3] + azar(-.03, .03), vida = d.vida || d.t.vida * d.fuerza; this.tropas.push({ guardia: d.guardia, yy: 0, vy: 0, b, t: d.t, q: d.q, fuerza: d.fuerza, vida, tope: vida, x: this.puertas[b], z, enfria: azar(0, .4), fase: Math.random() * 6, golpe: 0, brillo: 0, kx: 0, duele: 0, tumba: 0, arde: 0 });
      return true;
    }
    paso(dt) {
      this.reloj += dt; if (this.preparar.length && dibujo(this.preparar[0])) this.preparar.shift(); if (this.cartel && (this.cartel.v += dt) > 1.7) this.cartel = null;
      if (this.arranca > 0 && (this.arranca -= dt) <= 0) { this.s.sonido.suena('cuerno', .8); this.s.sonido.voz('guerra', true); this.cartel = { t: '¡Comienza la guerra!', v: 0 }; }
      if (this.fin > 0) { this.fin -= dt; for (const c of this.castillos) if (c.vida <= 0) c.cae = Math.min(1, c.cae + dt * .7); if (this.fin <= 0) this.reiniciar(); }
      for (const b of [0, 1]) { this.salida = this.salida || [0, 0]; this.salida[b] -= dt; if (this.cola[b].length && this.salida[b] <= 0 && !this.fin) { const d = this.cola[b][0]; if (this.sale(b, d)) this.cola[b].shift(); this.salida[b] = this.cola[b].length > 12 ? .08 : .22; } }
      const E = this.escala; if ((this.cadaTanto = (this.cadaTanto || 0) - dt) <= 0) { this.cadaTanto = 1; this.explicar(); }
      this.vivir(dt, E);
      for (const u of this.tropas) {
        if (this.reloj < this.efecto.hielo[u.b] && !this.fin) { u.anda = u.pelea = false; if (u.yy < 0 || u.vy < 0) { u.vy += 1500 * dt; u.yy = Math.min(0, u.yy + u.vy * dt); if (u.yy === 0) u.vy = 0; } continue; }
        if (u.para > 0) { u.para -= dt; continue; }
        const d = u.b ? -1 : 1; u.duele -= dt; if (u.kx) { u.x += u.kx * dt; u.kx *= Math.exp(-dt * (u.yy < 0 ? 2 : 9)); if (Math.abs(u.kx) < 4) u.kx = 0; }
        if (u.arde > 0 && (u.arde -= dt) && Math.random() < dt * 22) this.s.fx.chispas(u.x + azar(-24, 24) * E, this.yDe(u) - u.t.alto * E * azar(.2, .8), 1, ['#ff8a1a', '#ffc53d'], 90, 9);
        u.enfria -= dt; u.golpe -= dt; u.brillo -= dt; u.anda = u.pelea = false;
        if (u.yy < 0 || u.vy < 0) { u.vy += 1500 * dt; u.yy = Math.min(0, u.yy + u.vy * dt); if (!u.volado) u.x -= d * 90 * E * dt; if (u.yy === 0) { u.vy = 0; if (u.volado && !this.fin) { u.tumba = .42; u.kx *= .3; } u.volado = false; this.s.fx.polvo(u.x, this.yDe(u), 5); } else if (!this.fin) continue; }
        if (u.tumba > 0 && !this.fin) { u.tumba -= dt; u.ata = null; continue; }
        if (this.fin) {
          u.ata = null; // Quien gana salta de alegría; quien pierde sale corriendo.
          if (u.b !== this.gano) { u.x -= d * u.t.vel * E * dt * 1.8; u.fase += dt * u.t.vel * .2; u.anda = u.huye = true; }
          else if (u.yy === 0 && Math.random() < dt * 3 && u.t.clave !== 'catapulta') u.vy = -azar(300, 460);
          continue;
        }
        if (u.ata) {
          const a = u.ata, [sube, baja, vuelve] = u.t.golpe, antes = a.v; a.v += dt; u.pelea = true;
          if (antes < sube && a.v >= sube) this.tajo(u, E);
          if (!a.dio && a.v >= sube + baja) { a.dio = true; this.choca(u, a.a, E); }
          if (a.v >= sube + baja + vuelve) u.ata = null;
          continue;
        }
        let rival = null, cerca = 1e9, mejor = 1e9;
        for (const o of this.tropas) if (o.b !== u.b && o.vida > 0) {
          // Se mide hasta el cuerpo, no hasta el centro: nadie se mete dentro de un gigante o un caballo.
          const k = (o.x - u.x) * d - Math.max(0, o.t.alto - 128) * .45 * E; if (k <= -160 * E) continue; cerca = Math.min(cerca, k);
          // De los que alcanza, va a por el de su fila: así cada uno tiene su duelo y no todos al mismo.
          const m = Math.max(k, u.t.llega * E * .6) + Math.abs(o.z - u.z) * 90 * E + (o.tumba > 0 ? 60 * E : 0); if (m < mejor && (k < u.t.llega * E || cerca >= u.t.llega * E)) { mejor = m; rival = o; }
        }
        const muro = u.guardia ? 1e9 : (this.puertas[1 - u.b] - u.x) * d, alcance = u.t.llega * E;
        const blanco = cerca < alcance ? rival : muro < alcance ? 'muro' : null;
        if (blanco) { u.pelea = true; if (u.enfria <= 0) { u.enfria = u.t.cada * azar(.9, 1.15); if (u.t.golpe) u.ata = { v: 0, a: blanco, dio: false }; else { u.golpe = .3; this.pega(u, blanco); } } }
        else if (u.guardia && (960 - u.x) * d < 60 * E) { u.pelea = Math.sin(this.reloj * 2 + u.fase) > .3; }
        else {
          // No se atraviesan: cada quien guarda su sitio en la fila, y los grandes ocupan más. A un gigante no lo frenan los pequeños de su bando.
          const delante = this.tropas.some(o => o !== u && o.b === u.b && !o.t.vuela === !u.t.vuela && !(u.t.rango >= 500 && o.t.rango < 100) && Math.abs(o.z - u.z) < (u.t.alto + o.t.alto) * .0013 && (o.x - u.x) * d > 0 && (o.x - u.x) * d < (u.t.alto + o.t.alto) * .16 * E);
          if (!delante) { u.x += d * u.t.vel * E * dt; u.fase += dt * u.t.vel * .11; u.anda = true; if (u.t.vel > 150 && Math.random() < dt * 9) this.s.fx.polvo(u.x - d * 40 * E, this.pisa(u), 1); }
        }
      }
      for (const p of this.tiros) { p.v += dt / p.dura; if (p.v >= 1) { this.da(p.u, p.a, p.x1, p.y1); if (p.tipo === 'flecha' && this.clavadas.length < 40) this.clavadas.push({ x: p.x1 + azar(-26, 26) * E, y: 735 + azar(-24, 24), a: (p.x1 < p.x0 ? Math.PI : 0) + (p.x1 < p.x0 ? -1 : 1) * azar(.7, 1.2), b: p.u.b, v: 0 }); } }
      this.tiros = this.tiros.filter(p => p.v < 1);
      for (const u of this.tropas) if (u.vida <= 0) { if (!u.guardia) { this.perdidas[u.b].push({ t: u.t, q: u.q, fuerza: u.fuerza }); if (this.perdidas[u.b].length > 12) this.perdidas[u.b].shift(); } this.muertos.push(Object.assign(u, { v: 0, vy: u.t.vuela ? 0 : u.t.clave === 'catapulta' || u.t.clave === 'gigante' ? -60 : -azar(300, 480), cayo: false, gira: u.fuerte && u.t.rango < 30 ? azar(7, 11) : 0, lanza: u.t.rango < 100 ? azar(120, 210) + (u.fuerte ? 160 : 0) : 70 })); this.s.fx.chispas(u.x, this.yDe(u) - u.t.alto * E * .4, 14, [BANDOS[u.b].color, '#fff'], 380, 7); this.s.fx.polvo(u.x, this.yDe(u), 5); if (u.t.rango >= 500) { this.s.fx.golpe(18); this.s.sonido.suena('roca', .9); } }
      const w = this.s.vista; this.tropas = this.tropas.filter(u => u.vida > 0 && u.x > w.x - 400 && u.x < w.x + w.ancho + 400);
      for (const c of this.castillos) c.tiembla = Math.max(0, c.tiembla - dt);
      this.pintarBarras();
    }
    /** Lo que pasa aunque nadie done: escaramuzas, arqueros en las torres, fuego del cielo y los que caen. */
    vivir(dt, E) {
      for (const c of this.tajos) c.v += dt; this.tajos = this.tajos.filter(c => c.v < .24); for (const c of this.choques) c.v += dt; this.choques = this.choques.filter(c => c.v < .2);
      for (const c of this.clavadas) c.v += dt; this.clavadas = this.clavadas.filter(c => c.v < 4);
      for (const u of this.muertos) {
        u.v += dt; u.x -= (u.b ? -1 : 1) * (u.cayo ? 0 : u.lanza || 80) * E * dt; u.vy += (u.t.vuela ? 700 : 1500) * dt; u.yy += u.vy * dt;
        const suelo = u.t.vuela ? u.t.vuela * E * .9 : 0;
        if (u.yy >= suelo) { u.yy = suelo; u.vy = 0; if (!u.cayo) { u.cayo = true; const g = u.t.rango >= 500; this.s.fx.polvo(u.x, this.pisa(u), g ? 14 : 4); if (g) { this.s.fx.onda(u.x, 735, 260 * E); this.s.fx.golpe(12); this.s.sonido.suena('roca', .7, .8); } } }
      }
      this.muertos = this.muertos.filter(u => u.v < 1.7).slice(-24);
      if (this.fin || this.arranca > 0) return;
      // Sin tropas de nadie, dos patrullas se tantean en el centro. No tocan los castillos.
      if (!this.cola[0].length && !this.cola[1].length && !this.tropas.some(u => !u.guardia) && (this.guardias -= dt) <= 0) {
        this.guardias = azar(3.5, 6);
        for (const b of [0, 1]) if (this.tropas.filter(u => u.b === b).length < 3) this.sale(b, { t: TROPAS[Math.random() < .25 ? 1 : 0], q: { nombre: '', pais: null }, fuerza: .4, vida: 9, guardia: true });
      }
      for (const b of [0, 1]) if ((this.torre[b] -= dt) <= 0) {
        const d = b ? -1 : 1, a = this.tropas.filter(u => u.b !== b && u.vida > 0 && !u.guardia && Math.abs(u.x - this.puertas[b]) < 560 * E).sort((x, y) => (x.x - y.x) * d)[0]; this.torre[b] = a ? azar(1, 1.7) : .4;
        if (a) { this.tiros.push({ u: { b, t: TORRE, fuerza: 1 }, a, tipo: 'flecha', x0: this.centros[b] + d * 40 * E, y0: 720 - this.castilloAlto * .62, x1: a.x, y1: this.yDe(a) - a.t.alto * E * .4, v: 0, dura: .5 }); this.s.sonido.uno('aire', 3, .16); }
      }
      for (const l of this.lluvia) if ((l.falta -= dt) <= 0) {
        const r = this.tropas.filter(u => u.b !== l.b && u.vida > 0), a = r[Math.floor(Math.random() * r.length)], d = l.b ? -1 : 1, x1 = a ? a.x + azar(-50, 50) * E : this.puertas[1 - l.b] + azar(-60, 60) * E;
        this.tiros.push({ u: { b: l.b, t: a ? METEORO : { ...METEORO, dano: 12 }, fuerza: 1 }, a: a || 'muro', tipo: 'meteoro', x0: x1 - d * 420 * E, y0: this.s.vista.y - 120, x1, y1: a ? 720 : 640, v: 0, dura: .62 });
      }
      this.lluvia = this.lluvia.filter(l => l.falta > 0);
    }
    /** Dónde pisa: en vertical hay más suelo y las filas se abren. */
    pisa(u) { return 708 + u.z * this.hondo; }
    yDe(u) { return this.pisa(u) + (u.yy || 0) - (u.t.vuela || 0) * this.escala * (.9 + Math.sin(this.reloj * 2.2 + u.fase) * .08); }
    /** La estela del arma, desde arriba hasta delante. */
    tajo(u, E) { if (this.tajos.length < 30) this.tajos.push({ u, v: 0, r: u.t.alto * E * (u.t.clave === 'soldado' ? .78 : u.t.clave === 'jinete' ? .8 : .62) * azar(.92, 1.08), recto: u.t.clave === 'jinete' }); this.s.sonido.uno('aire', 3, u.t.rango >= 500 ? .5 : .2); }
    /** El arma llega: aquí, y no antes, entra el dolor. */
    choca(u, blanco, E) {
      const d = u.b ? -1 : 1, muro = blanco === 'muro', a = u.t.rango >= 500;
      if (!muro && (blanco.vida <= 0 || Math.abs(blanco.x - u.x) > (u.t.llega + 90 + blanco.t.alto * .5) * E)) return;
      const x = muro ? this.puertas[1 - u.b] + d * 20 : mezcla(u.x, blanco.x, .72), y = muro ? this.yDe(u) - u.t.alto * E * .5 : this.yDe(blanco) - Math.min(blanco.t.alto * .5, u.t.alto * .8) * E;
      this.da(u, blanco, x, y); u.para = a ? .09 : .045; if (a) { this.s.fx.polvo(u.x + d * u.t.alto * .4 * E, 735, 12); this.s.fx.golpe(9); }
    }
    /** El destello del choque y su ruido, con medida para que muchas peleas a la vez no saturen. */
    chispazo(x, y, r, c, fuerte) {
      if (this.choques.length < 24) this.choques.push({ x, y, r, c, v: 0, a: azar(0, 1.5) });
      if (this.reloj - (this.oido || 0) < (fuerte ? .05 : .11)) return; this.oido = this.reloj; this.s.sonido.uno('golpe', 6, fuerte ? .8 : .42); this.s.sonido.suena('acero', fuerte ? .42 : .26, azar(.85, 1.3), 90);
    }
    pega(u, blanco) {
      const d = u.b ? -1 : 1, E = this.escala, y0 = this.yDe(u) - u.t.alto * E * .55, muro = blanco === 'muro', x1 = muro ? this.puertas[1 - u.b] + d * 30 : blanco.x, y1 = muro ? 640 : this.yDe(blanco) - blanco.t.alto * E * .4;
      if (u.t.tiro) { this.tiros.push({ u, a: blanco, tipo: u.t.tiro, x0: u.x + d * u.t.alto * E * .4, y0, x1, y1, v: 0, dura: u.t.tiro === 'roca' ? .85 : .4 }); this.s.sonido.uno('aire', 3, .3); if (u.t.tiro === 'fuego') this.s.sonido.suena('dragon', .35, 1.3, 2500); }
    }
    da(u, blanco, x, y) {
      const F = this.efecto, R = this.reloj, n = (blanco === 'muro' && u.t.muro || u.t.dano) * u.fuerza * (R < F.doble[u.b] ? 2 : 1) * (R < F.escudo[1 - u.b] ? .25 : 1);
      if (R < F.robo[u.b]) { const c = this.castillos[u.b]; if (c.vida > 0) c.vida = Math.min(this.resistencia, c.vida + n * .2); }
      const col = u.t.tiro === 'fuego' ? ['#ff5a1a', '#ffc53d', '#fff'] : ['#fff', BANDOS[u.b].color];
      if (blanco === 'muro') {
        const c = this.castillos[1 - u.b]; if (c.vida <= 0) return;
        c.vida -= n; c.tiembla = .3; this.s.fx.chispas(x, y, n > 60 ? 30 : 10, [...col, '#8a7d70'], 420); this.chispazo(x, y, (n > 60 ? 90 : 46) * this.escala, col[1], n > 60); this.s.fx.polvo(x, y + 20, 2, '#8a7d70'); if (n > 60) { this.s.fx.golpe(8); this.s.sonido.suena('roca', .6, 1, 200); }
        this.s.fx.texto(x, y - 60, '−' + corta(n), '#fff', n > 60 ? 52 : 34, .9);
        if (c.vida < this.resistencia * .25 && !this.avisado[1 - u.b]) { this.avisado[1 - u.b] = true; this.s.sonido.voz('cae', true); this.cartel = { t: `¡Cae el castillo de la ${BANDOS[1 - u.b].nombre}!`, v: 0 }; }
        if (c.vida <= 0) this.ganar(u.b);
        return;
      }
      const heridos = u.t.area ? this.tropas.filter(o => o.b !== u.b && Math.abs(o.x - x) < u.t.area * this.escala) : [blanco];
      const E = this.escala, d = u.b ? -1 : 1, mano = !!u.t.golpe, chico = o => o.t.rango < 100 && !o.t.vuela, poca = this.tropas.length < 14;
      for (const o of heridos) if (o.vida > 0) {
        // Un golpe de cada seis es fuerte y manda al suelo; con el escudo por delante, el soldado a veces lo para.
        const fuerte = u.t.area ? chico(o) : mano && Math.random() < (u.t.clave === 'jinete' && o.t.rango < 30 ? .6 : .17), tapa = !fuerte && mano && o.t.clave === 'soldado' && !o.ata && Math.random() < .2, m = n * (u.t.area ? 1 : fuerte ? 1.8 : tapa ? .25 : 1);
        o.vida -= m; o.fuerte = fuerte; o.brillo = tapa ? 0 : .1; o.duele = tapa ? .1 : .26; if (mano && !u.t.area) o.para = fuerte ? .07 : .04; if (u.t.tiro === 'fuego') o.arde = 1.2;
        const pesa = o.t.rango >= 500 ? .12 : o.t.rango >= 100 ? .3 : 1; o.kx = d * (fuerte ? 300 : tapa ? 90 : mano ? 170 : 80) * pesa * E;
        if (fuerte && chico(o) && o.yy === 0) { o.vy = -azar(300, 470); o.volado = true; o.ata = null; }
        const xo = u.t.area ? o.x : x, yo = u.t.area ? this.yDe(o) - o.t.alto * E * .5 : y; this.chispazo(xo, yo, (fuerte ? 66 : tapa ? 32 : 42) * E * (o.t.rango >= 100 ? 1.3 : 1), tapa ? '#9fe8ff' : BANDOS[u.b].color, fuerte);
        if (tapa) { if (poca) this.s.fx.texto(o.x, this.yDe(o) - o.t.alto * E - 40, 'Bloqueó', '#9fe8ff', 30, .7); } else if (!o.guardia && (fuerte || poca || m >= 40) && (!u.t.area || o === heridos[0])) this.s.fx.texto(o.x, this.yDe(o) - o.t.alto * E - 40, '−' + corta(Math.max(1, Math.round(m))), fuerte ? '#ffc53d' : '#ff8a7a', fuerte ? 42 : 32, .8);
        if (fuerte && !u.t.area) this.s.fx.golpe(3);
      }
      this.s.fx.chispas(x, y, u.t.area ? 32 : 10, u.t.area ? col : ['#fff', '#ffd98a', col[1]], u.t.area ? 600 : 420, u.t.area ? 10 : 6); if (u.t.area) { this.s.fx.golpe(6); this.s.fx.onda(x, 735, u.t.area * 1.5 * this.escala, col[0]); if (u.t === METEORO) this.s.sonido.suena('roca', .4, 1.2, 120); }
    }
    ganar(b) {
      this.castillos[1 - b].vida = 0; this.gano = b; this.fin = 8; this.ganadas[b]++; this.cola = [[], []]; this.tiros = []; this.lluvia = []; for (const k of [0, 900, 1900, 3200]) setTimeout(() => { if (!this.s.cerrada && this.fin) this.s.fx.confeti(this.s.vista, 80, [BANDOS[b].color, '#fff7ea', '#ffe9b8']); }, k);
      const x = this.centros[1 - b]; for (let i = 0; i < 6; i++) setTimeout(() => { if (!this.s.cerrada) { this.s.fx.chispas(x + azar(-150, 150) * this.escala, azar(400, 680), 60, ['#ff5a1a', '#ffc53d', '#fff', '#5a4a44'], 800, 12); this.s.fx.golpe(18); } }, i * 260);
      this.s.sonido.suena('derrumbe', 1); this.s.sonido.voz(BANDOS[b].voz, true);
      const mejor = this.s.clasificacion.personas().find(g => g.bando === b);
      this.cartel = { t: `¡Gana la ${BANDOS[b].nombre}!`, v: -2.4 }; this.s.avisa(mejor ? `Quien más ayudó a la ${BANDOS[b].nombre}: ${mejor.nombre}, con ${corta(mejor.monedas)} monedas` : `Gana la ${BANDOS[b].nombre}`, 7);
    }
    pintarBarras() {
      this.barras.forEach((b, i) => {
        const c = this.castillos[i], n = this.tropas.filter(u => u.b === i && !u.guardia).length + this.cola[i].length, t = [BANDOS[i].nombre, corta(Math.max(0, c.vida)), `${n} ${n === 1 ? 'tropa' : 'tropas'}`, corta(this.aportes[i])];
        b.lleno.style.transform = `scaleX(${tope(c.vida / this.resistencia, 0, 1)})`;
        if (b.antes !== t.join()) { b.antes = t.join(); b.quien.textContent = t[0]; b.num.textContent = t[1]; const m = nodo('span', 'moneda', t[3]); m.setAttribute('aria-label', `${t[3]} monedas`); b.datos.replaceChildren(t[2], m); }
      });
      const m = this.ganadas.join('–'); if (this.medio.textContent !== m) this.medio.textContent = m;
    }
    pinta(g) {
      const v = this.s.vista, f = imagen(this.s.ruta + 'arte/guerra.webp'), E = this.escala;
      g.fillStyle = '#0e0709'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80);
      // En vertical se junta el cielo dorado con el rojo: si no, solo se vería el centro.
      if (f.lista) { if (v.vertical) g.drawImage(f, v.x - 20, 0, v.ancho + 40, 1080); else g.drawImage(f, 0, 0, 1920, 1080); }
      else { const l = g.createLinearGradient(v.x, 0, v.x + v.ancho, 0); l.addColorStop(0, '#c98a3c'); l.addColorStop(1, '#4a1016'); g.fillStyle = l; g.fillRect(v.x - 20, v.y - 20, v.ancho + 40, v.alto + 40); } // mientras llega el paisaje
      this.cielo(g, v);
      for (const b of [0, 1]) {
        const c = this.castillos[b], roto = c.vida < this.resistencia * .5, i = imagen(`${this.s.ruta}arte/castillo-${BANDOS[b].clave}${roto ? '-roto' : ''}.webp`); if (!i.lista) continue;
        const h = this.castilloAlto * (roto ? .905 : 1), w = h * i.width / i.height, x = this.centros[b] + (c.tiembla > 0 ? Math.sin(this.reloj * 90) * 5 : 0);
        g.save(); g.beginPath(); g.rect(v.x - 200, 0, v.ancho + 400, 722); g.clip(); g.globalAlpha = 1 - c.cae * .4; g.drawImage(i, x - w / 2, 720 - h + c.cae * h * .72, w, h); g.restore();
        if (roto && Math.random() < .25) this.s.fx.polvo(x + azar(-w * .3, w * .3), 720 - h * .6, 1, '#3a3030');
      }
      for (const b of [0, 1]) if (this.reloj < this.efecto.escudo[b]) { g.globalAlpha = .28 + .1 * Math.sin(this.reloj * 9); g.fillStyle = BANDOS[b].color; g.beginPath(); g.ellipse(this.centros[b], 720, this.castilloAlto * .72, this.castilloAlto * 1.02, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1; }
      for (const c of this.clavadas) { g.globalAlpha = Math.min(1, 4 - c.v); g.strokeStyle = BANDOS[c.b].color; g.lineWidth = 4 * E + 1; const l = 30 * E; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x - Math.cos(c.a) * l, c.y - Math.abs(Math.sin(c.a)) * l); g.stroke(); } g.globalAlpha = 1;
      for (const u of this.muertos) { g.globalAlpha = tope((1.7 - u.v) * 2, 0, 1); this.pintaTropa(g, u, E, true); } g.globalAlpha = 1;
      for (const u of [...this.tropas].sort((a, b) => a.z - b.z)) this.pintaTropa(g, u, E);
      const l = new Letreros();
      for (const u of [...this.tropas].sort((a, b) => b.t.rango * b.fuerza - a.t.rango * a.fuerza)) this.pintaNombre(g, u, E, l);
      for (const p of this.tiros) this.pintaTiro(g, p, E);
      this.pintaGolpes(g, E);
      if (this.cartel) { const c = this.cartel, k = Math.max(0, c.v) / 1.7; { g.globalAlpha = k > .8 ? (1 - k) * 5 : 1; rotulo(g, c.t, 960, v.y + v.alto * .32, Math.min(v.vertical ? 90 : 130, v.ancho * .92 / (c.t.length * .5)), '#ffc53d'); g.globalAlpha = 1; } }
    }
    /** Las estelas de las armas y el destello donde chocan. */
    pintaGolpes(g, E) {
      g.globalCompositeOperation = 'lighter';
      for (const c of this.tajos) {
        const u = c.u, d = u.b ? -1 : 1, k = Math.min(1, c.v / .08), sale = tope((c.v - .06) / .18, 0, 1), x = u.x + d * (u.dx || 0), y = this.yDe(u) - u.t.alto * E * .46; g.globalAlpha = (1 - sale) * .85;
        if (c.recto) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + d * c.r * (.2 + .9 * k), y); g.lineTo(x - d * c.r * .5, y - 9 * E); g.lineTo(x - d * c.r * .5, y + 9 * E); g.fill(); continue; }
        // Media luna: ancha en la punta y fina en la cola.
        const a1 = mezcla(-2.1, .25, k), a0 = Math.max(-2.1, a1 - 1.35 * (1 - sale)); if (a1 - a0 < .02) continue; g.save(); g.translate(x, y); g.scale(d, 1);
        for (const [gr, col] of [[.22, BANDOS[u.b].color], [.09, '#fff']]) { g.fillStyle = col; g.beginPath(); g.arc(0, 0, c.r, a0, a1); for (let i = 0; i <= 8; i++) { const a = mezcla(a1, a0, i / 8), r = c.r * (1 - gr * (1 - i / 8)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
        g.restore();
      }
      for (const c of this.choques) {
        const k = c.v / .2, r = c.r * (.5 + .7 * Math.min(1, k * 3)); g.globalAlpha = 1 - k * k;
        for (const [q, col] of [[1, c.c], [.6, '#fff']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 12; i++) { const a = c.a + i * Math.PI / 6, R = r * q * (i % 2 ? .3 : i % 4 ? .7 : 1); g.lineTo(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R); } g.fill(); }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    /** Nubes que pasan, brasas y pájaros. */
    cielo(g, v) {
      const t = this.reloj; aves(g, t, v, v.y + v.alto * .2, 'rgba(20,8,10,.75)');
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 30; i++) { const y = 760 - (i * 173.3 + t * (40 + i % 4 * 22)) % 640, x = v.x + (i * 251.7 + Math.sin(t * .8 + i) * 60 + v.ancho * 2) % v.ancho; g.globalAlpha = .2 + .5 * Math.abs(Math.sin(t * 2 + i)); g.fillStyle = x < 960 ? '#ffc53d' : '#ff5a3a'; g.beginPath(); g.arc(x, y, 1.8 + i % 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    /** Qué pose toca ahora mismo. */
    poseDe(u) {
      if (u.tumba > 0 || u.volado && u.yy < 0) return CAE;
      if (u.ata) return u.ata.v < u.t.golpe[0] ? PREPARA : u.ata.v < u.t.golpe[0] + u.t.golpe[1] + u.t.golpe[2] * .7 ? PEGA : PARADO;
      if (u.golpe > 0) return PEGA;
      if (this.fin && u.b === this.gano && !u.t.vuela) return u.t.clave === 'catapulta' ? PARADO : u.yy < 0 ? PREPARA : PARADO;
      if (u.pelea && u.t.tiro && u.enfria < (u.t.vuela ? .34 : .75)) return PREPARA;
      if (u.t.vuela) return PASOS[Math.floor(this.reloj * 7 + u.fase) % 4];
      return u.anda ? PASOS[Math.floor(u.fase / 1.57) % 4] : PARADO;
    }
    pintaTropa(g, u, E, cae) {
      const n = BANDOS[u.b].clave + '-' + u.t.clave, i = dibujo(`${this.s.ruta}arte/poses-${n}.webp`), d = (u.b ? -1 : 1) * (u.huye ? -1 : 1), y = this.yDe(u); if (!i) return;
      const [cw, ch, ax, ay, cuerpo] = POSES[n], crece = Math.min(1.25, 1 + Math.log10(Math.max(1, u.fuerza)) * .18), h = u.t.alto * E * crece, e = h / cuerpo, k = cae ? CAE : this.poseDe(u);
      const atk = u.golpe > 0 ? Math.sin(tope(u.golpe / .3, 0, 1) * Math.PI) : 0, suelo = this.pisa(u), late = Math.sin(this.reloj * 5 + u.fase), rueda = u.t.clave === 'catapulta';
      if (!cae || u.cayo) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(u.x, suelo, h * .42, h * .07, 0, 0, 7); g.fill(); }
      const va = u.ata && !cae ? embestida(u.ata.v, u.t.golpe) : 0, dolor = !cae && u.duele > 0 ? Math.sin(tope(u.duele / .26, 0, 1) * Math.PI * .5) : 0; u.dx = va * (u.t.embiste || 0) * E;
      g.save(); g.translate(u.x + d * (u.dx - atk * 7 * E), y - (u.anda && !u.t.vuela && k === PARADO ? 6 * E : 0)); g.scale(d, 1);
      if (cae && u.gira && !u.cayo) { g.translate(0, -h * .4); g.rotate(-u.v * u.gira); g.translate(0, h * .4); }
      else if (!cae && k === CAE) g.rotate(u.tumba > 0 ? -.5 : -.3);
      else if (va || dolor) { g.rotate(va * .16 - dolor * .3); if (va > .5) g.scale(1.07, .96); }
      else if (cae) g.rotate(u.t.vuela ? Math.min(.5, u.v) : rueda || u.t.clave === 'jinete' ? 0 : -Math.min(u.cayo ? .55 : .4, u.v * 1.4));
      else if (u.anda && rueda) g.rotate(Math.sin(u.fase * 3) * .015);
      else if (!u.anda && !atk && !u.t.vuela) g.scale(1 - late * .012, 1 + late * .018);
      const pone = () => g.drawImage(i, k * cw, 0, cw, ch, -ax * e, -ay * e, cw * e, ch * e); pone();
      if (rueda && !cae && u.anda) for (const [rx, ry, r] of RUEDAS[BANDOS[u.b].clave]) { g.save(); g.translate((rx - ax) * e, (ry - ay) * e); g.beginPath(); g.arc(0, 0, r * e, 0, 7); g.clip(); g.rotate(u.fase * .9); g.drawImage(i, k * cw + rx - r, ry - r, r * 2, r * 2, -r * e, -r * e, r * 2 * e, r * 2 * e); g.restore(); }
      if (u.brillo > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .7; pone(); }
      g.restore(); u.h = h; u.w = h * .95;
    }
    pintaNombre(g, u, E, letreros) {
      if (!u.h || u.guardia) return;
      const V = this.s.vista, y = this.yDe(u), w = u.w, h = u.h, an = Math.max(44, w * .6), yb = Math.max(y - h - 12, V.y + (V.vertical ? 170 : 200)); /* nunca debajo de la barra de arriba */ g.fillStyle = 'rgba(14,7,9,.8)'; g.fillRect(u.x - an / 2 - 2, yb - 2, an + 4, 9); g.fillStyle = BANDOS[u.b].color; g.fillRect(u.x - an / 2, yb, an * tope(u.vida / u.tope, 0, 1), 5);
      const t = `${bandera(u.q.pais)} ${recorta(u.q.nombre, 9)}${u.fuerza >= 2 ? ' ×' + corta(u.fuerza) : ''}`.trim(), tam = u.t.rango >= 500 ? 28 : 21, m = t.length * tam * .27 + 8, x = tope(u.x, V.x + m, V.x + V.ancho - m); if (letreros.cabe(x, yb - 16, m * 2, tam * 1.05)) rotulo(g, t, x, yb - 16, tam, '#fff7ea', 'Nunito');
    }
    pintaTiro(g, p, E) {
      if (p.tipo === 'meteoro') {
        g.globalCompositeOperation = 'lighter';
        for (let k = 7; k >= 0; k--) { const q = Math.max(0, p.v - k * .035); g.globalAlpha = .75 - k * .085; const r = ((34 - k * 3) * E + 5) * 1.9; g.drawImage(brasa(k < 2 ? '#ffd98a' : p.u.b ? '#ff2a3a' : '#ff8a1a'), mezcla(p.x0, p.x1, q) - r, mezcla(p.y0, p.y1, q) - r, r * 2, r * 2); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; return;
      }
      const x = mezcla(p.x0, p.x1, p.v), arco = p.tipo === 'roca' ? 260 * E : p.tipo === 'flecha' ? 46 * E : 0, y = mezcla(p.y0, p.y1, p.v) - Math.sin(p.v * Math.PI) * arco;
      if (p.tipo === 'flecha') { g.strokeStyle = BANDOS[p.u.b].color; g.lineWidth = 4 * E + 1; const a = Math.atan2(p.y1 - p.y0 - Math.cos(p.v * Math.PI) * arco * 3, p.x1 - p.x0); g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a) * 34 * E, y - Math.sin(a) * 34 * E); g.stroke(); }
      else if (p.tipo === 'roca') { g.fillStyle = p.u.b ? '#3a1216' : '#8d8478'; g.strokeStyle = BANDOS[p.u.b].color; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 17 * E + 4, 0, 7); g.fill(); g.stroke(); }
      else { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 6; k++) { const q = Math.max(0, p.v - k * .07); g.globalAlpha = .6 - k * .08; const r = ((12 + k * 5) * E + 5) * 1.8; g.drawImage(brasa(k < 2 ? '#ffd98a' : p.u.b ? '#ff2a3a' : '#ff7a1a'), mezcla(p.x0, p.x1, q) - r, mezcla(p.y0, p.y1, q) - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
  }
  Juegos.registrar('guerra', { titulo: 'Guerra', musica: 'guerra', Juego: Guerra, icono: Juegos.util.icono, pruebas: [['Soldado', 1], ['Arquero', 10], ['Caballero', 30], ['Catapulta', 100], ['Gigante', 500], ['Dragón', 1000]], edicion: {
    premios: TROPAS.map(t => ({ k: t.clave, nombre: t.nombre, monedas: t.rango, icono: 'oro-' + t.clave })),
    eventos: [
      { k: 'lluvia', nombre: 'Lluvia de monedas', hace: 'Seis soldados gratis para su bando.', monedas: 20 }, { k: 'escudo', nombre: 'Escudo para todos', hace: 'Su bando casi no recibe daño 10 segundos.', monedas: 50 }, { k: 'curacion', nombre: 'Curación', hace: 'Cura a sus tropas y repara el castillo.', monedas: 60 },
      { k: 'doble', nombre: 'Doble daño', hace: 'Su bando pega el doble 12 segundos.', monedas: 99 }, { k: 'congelar', nombre: 'Congelar', hace: 'El rival no se mueve 5 segundos.', monedas: 150 }, { k: 'terremoto', nombre: 'Terremoto', hace: 'Golpea a todas las tropas rivales y su castillo.', monedas: 199 },
      { k: 'meteoritos', nombre: 'Meteoritos', hace: 'Catorce bolas de fuego sobre el rival.', monedas: 250 }, { k: 'robo', nombre: 'Robo de vida', hace: 'Lo que su bando pega repara su castillo, 12 segundos.', monedas: 299 }, { k: 'revancha', nombre: 'Revancha', hace: 'Vuelven sus últimas seis tropas caídas.', monedas: 400 }, { k: 'jefe', nombre: 'Jefe gigante', hace: 'Un gigante el doble de fuerte.', monedas: 0 }].map(e => ({ ...e, icono: 'ev-' + e.k })),
  } });
})();
