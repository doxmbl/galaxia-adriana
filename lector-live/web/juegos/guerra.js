'use strict';
/* Guerra: la Luz contra la Sombra. Cada regalo manda tropas con el nombre de quien lo dio; gana quien tumbe el castillo rival. */
(() => {
  const { imagen, mezcla, tope, azar, corta, recorta, rotulo, bandera, opcion, poner, nodo, boton, llano, Letreros } = Juegos.util;
  const TROPAS = [
    { clave: 'soldado', nombre: 'Soldado', desde: 1, vida: 20, dano: 2, cada: .7, llega: 62, vel: 85, alto: 128 },
    { clave: 'arquero', nombre: 'Arquero', desde: 10, vida: 60, dano: 9, cada: 1.1, llega: 300, vel: 72, alto: 138, tiro: 'flecha' },
    { clave: 'jinete', nombre: 'Caballero', desde: 30, vida: 200, dano: 22, cada: .9, llega: 105, vel: 165, alto: 190 },
    { clave: 'catapulta', nombre: 'Catapulta', desde: 100, vida: 320, dano: 95, cada: 2.4, llega: 430, vel: 46, alto: 185, tiro: 'roca', area: 130 },
    { clave: 'gigante', nombre: 'Gigante', desde: 500, vida: 2200, dano: 190, cada: 1.4, llega: 135, vel: 52, alto: 300, area: 120 },
    { clave: 'dragon', nombre: 'Dragón', desde: 1000, vida: 4200, dano: 330, cada: 1.5, llega: 300, vel: 95, alto: 270, area: 170, tiro: 'fuego', vuela: 210 },
  ];
  const BANDOS = [{ clave: 'oro', nombre: 'Luz', color: '#ffc53d', voz: 'luz' }, { clave: 'sombra', nombre: 'Sombra', color: '#ff5a5f', voz: 'sombra' }];
  const MAXIMO = 22;

  class Guerra {
    constructor(s) {
      this.s = s; this.ganadas = [0, 0]; this.reloj = 0;
      for (const b of BANDOS) for (const t of TROPAS) imagen(`${s.ruta}arte/${b.clave}-${t.clave}.webp`);
      for (const b of BANDOS) for (const r of ['', '-roto']) imagen(`${s.ruta}arte/castillo-${b.clave}${r}.webp`);
      this.barras = BANDOS.map((x, i) => { const b = nodo('div', 'barra ' + (i ? 'der' : 'izq')); b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.num = nodo('b'); b.vida.append(b.lleno, b.num); b.datos = nodo('div', 'barra-datos'); b.append(b.quien, b.vida, b.datos); return b; });
      this.medio = nodo('div', 'barra-medio', '0–0'); s.arriba.append(this.barras[0], this.medio, this.barras[1]);
      this.pie = nodo('p', 'juego-pie', 'Escribe LUZ o SOMBRA para elegir bando y regala para mandar tropas'); s.abajo.append(this.pie);
      this.reiniciar();
    }
    get resistencia() { return opcion('castillo', 1500); }
    ajustes(c) {
      const f = nodo('div', 'hoja-fila');
      const pinta = () => f.replaceChildren(...[['Corta', 500], ['Normal', 1500], ['Larga', 5000], ['Épica', 20000]].map(([t, n]) => { const b = boton(t, 'hoja-inter', () => { poner('castillo', n); this.reiniciar(); pinta(); }); b.setAttribute('aria-pressed', n === this.resistencia); return b; }));
      pinta(); const d = nodo('div', 'hoja-prueba'); d.append(nodo('p', '', 'Cuánto aguantan los castillos. Al cambiarlo empieza otra batalla:'), f); c.append(d);
    }
    reglas() {
      return [{ dibujo: 'castillo-oro', que: 'Escribe LUZ o SOMBRA', hace: 'Eliges bando hasta que acabe la batalla. Si no escribes, entras al que tenga menos gente.' },
        ...TROPAS.map(t => ({ dibujo: 'oro-' + t.clave, que: t.desde === 1 ? '1 moneda, una rosa' : `${t.desde} monedas`, hace: `${t.nombre}: ${t.vida} de vida y ${t.dano} de daño.` })),
        { dibujo: 'sombra-soldado', que: 'Seguir o 50 toques', hace: 'Un soldado gratis.' }];
    }
    reiniciar() { this.tropas = []; this.tiros = []; this.castillos = [0, 1].map(() => ({ vida: this.resistencia, tiembla: 0, cae: 0 })); this.fin = 0; this.cola = [[], []]; this.aportes = [0, 0]; this.avisado = [false, false]; for (const g of this.s.clasificacion.gente.values()) { g.bando = null; g.eligio = false; } this.arranca = 1.2; }
    medir() {
      const v = this.s.vista; this.escala = v.vertical ? .54 : 1; this.castilloAlto = v.vertical ? 270 : 430;
      const w = this.castilloAlto * 1.05; this.puertas = [v.x + w * (v.vertical ? .3 : .55), v.x + v.ancho - w * (v.vertical ? .3 : .55)]; this.centros = [v.x + w * (v.vertical ? .1 : .4), v.x + v.ancho - w * (v.vertical ? .1 : .4)];
    }
    bandoDe(q) {
      if (q.bando == null) { const n = [0, 0]; for (const g of this.s.clasificacion.gente.values()) if (g.bando != null) n[g.bando]++; q.bando = n[0] === n[1] ? (this.aportes[0] <= this.aportes[1] ? 0 : 1) : n[0] < n[1] ? 0 : 1; }
      return q.bando;
    }
    evento(e, q) {
      if (e.tipo === 'comentario') {
        const t = llano(e.texto), b = /^(luz|oro|dorado|1)$/.test(t) ? 0 : /^(sombra|oscuridad|rojo|2)$/.test(t) ? 1 : -1;
        if (b >= 0 && !q.eligio) { q.bando = b; q.eligio = true; this.pie.textContent = `${q.nombre} pelea por la ${BANDOS[b].nombre}`; }
        return;
      }
      let monedas = 0, cantidad = 1;
      if (e.tipo === 'regalo') { monedas = e.monedas; cantidad = e.cantidad; }
      else if (e.tipo === 'seguidor') monedas = 1;
      else if (e.tipo === 'likes') { q.taps = (q.taps || 0) + e.cantidad; cantidad = monedas = Math.floor(q.taps / 50); q.taps %= 50; }
      if (!monedas) return;
      const b = this.bandoDe(q), uno = monedas / cantidad, i = TROPAS.findLastIndex ? TROPAS.findLastIndex(t => uno >= t.desde) : TROPAS.length - 1 - [...TROPAS].reverse().findIndex(t => uno >= t.desde);
      const t = TROPAS[Math.max(0, i)]; this.aportes[b] += monedas;
      // Lo que sobra entre un escalón y otro se vuelve tropa más fuerte.
      const fuerza = Math.max(1, uno / t.desde), salen = Math.min(cantidad, 12);
      for (let k = 0; k < salen; k++) this.cola[b].push({ t, q, fuerza: fuerza * cantidad / salen });
      this.pie.textContent = `${bandera(q.pais)} ${q.nombre} manda ${cantidad > 1 ? cantidad + ' × ' : ''}${t.nombre.toLowerCase()} por la ${BANDOS[b].nombre}`.trim();
      if (t.clave === 'dragon') { this.s.sonido.suena('dragon', 1); this.s.sonido.voz('despierta', true); this.s.fx.golpe(16); this.cartel = { t: `¡Dragón de ${recorta(q.nombre, 12)}!`, v: 0 }; }
      else if (t.clave === 'gigante') { this.s.sonido.suena('cuerno', .8); this.s.sonido.voz('gigante', true); this.cartel = { t: `¡Gigante de ${recorta(q.nombre, 12)}!`, v: 0 }; }
      else if (salen >= 5 || t.desde >= 100) this.s.sonido.voz('refuerzos');
    }
    sale(b, d) {
      const mias = this.tropas.filter(x => x.b === b);
      // Con el campo lleno, el refuerzo se une a una tropa igual en vez de amontonarse.
      if (mias.length >= MAXIMO) { const u = mias.filter(x => x.t === d.t).sort((a, c) => a.fuerza - c.fuerza)[0]; if (!u) return false; u.fuerza += d.fuerza; u.vida += d.t.vida * d.fuerza; u.tope += d.t.vida * d.fuerza; u.q = d.q; return true; }
      const vida = d.t.vida * d.fuerza; this.tropas.push({ b, t: d.t, q: d.q, fuerza: d.fuerza, vida, tope: vida, x: this.puertas[b], z: Math.random(), enfria: azar(0, .4), fase: Math.random() * 6, golpe: 0, brillo: 0 });
      return true;
    }
    paso(dt) {
      this.reloj += dt; if (this.cartel && (this.cartel.v += dt) > 1.7) this.cartel = null;
      if (this.arranca > 0 && (this.arranca -= dt) <= 0) { this.s.sonido.suena('cuerno', .8); this.s.sonido.voz('guerra', true); this.cartel = { t: '¡Comienza la guerra!', v: 0 }; }
      if (this.fin > 0) { this.fin -= dt; for (const c of this.castillos) if (c.vida <= 0) c.cae = Math.min(1, c.cae + dt * .7); if (this.fin <= 0) this.reiniciar(); }
      for (const b of [0, 1]) { this.salida = this.salida || [0, 0]; this.salida[b] -= dt; if (this.cola[b].length && this.salida[b] <= 0 && !this.fin) { const d = this.cola[b][0]; if (this.sale(b, d)) this.cola[b].shift(); this.salida[b] = this.cola[b].length > 12 ? .08 : .22; } }
      const E = this.escala;
      for (const u of this.tropas) {
        const d = u.b ? -1 : 1; u.enfria -= dt; u.golpe -= dt; u.brillo -= dt;
        if (this.fin) { u.x += d * u.t.vel * E * dt * (u.b === this.gano ? .6 : -1.4); continue; }
        let rival = null, cerca = 1e9;
        for (const o of this.tropas) if (o.b !== u.b && o.vida > 0) { const k = (o.x - u.x) * d; if (k > -40 && k < cerca) { cerca = k; rival = o; } }
        const muro = (this.puertas[1 - u.b] - u.x) * d, alcance = u.t.llega * E;
        const blanco = cerca < alcance ? rival : muro < alcance ? 'muro' : null;
        if (blanco) { if (u.enfria <= 0) { u.enfria = u.t.cada * azar(.9, 1.15); u.golpe = .28; this.pega(u, blanco); } }
        else {
          // No se atraviesan: cada quien guarda su sitio en la fila.
          const delante = this.tropas.some(o => o !== u && o.b === u.b && !o.t.vuela === !u.t.vuela && Math.abs(o.z - u.z) < .3 && (o.x - u.x) * d > 0 && (o.x - u.x) * d < 34 * E);
          if (!delante) { u.x += d * u.t.vel * E * dt; u.fase += dt * u.t.vel * .11; }
        }
      }
      for (const p of this.tiros) { p.v += dt / p.dura; if (p.v >= 1) this.da(p.u, p.a, p.x1, p.y1); }
      this.tiros = this.tiros.filter(p => p.v < 1);
      for (const u of this.tropas) if (u.vida <= 0) { this.s.fx.chispas(u.x, this.yDe(u) - u.t.alto * E * .4, 14, [BANDOS[u.b].color, '#fff'], 380, 7); this.s.fx.polvo(u.x, this.yDe(u), 5); if (u.t.desde >= 500) { this.s.fx.golpe(18); this.s.sonido.suena('roca', .9); } }
      const w = this.s.vista; this.tropas = this.tropas.filter(u => u.vida > 0 && u.x > w.x - 400 && u.x < w.x + w.ancho + 400);
      for (const c of this.castillos) c.tiembla = Math.max(0, c.tiembla - dt);
      this.pintarBarras();
    }
    yDe(u) { return 735 + (u.z - .5) * 54 - (u.t.vuela || 0) * this.escala * (.9 + Math.sin(this.reloj * 2.2 + u.fase) * .08); }
    pega(u, blanco) {
      const d = u.b ? -1 : 1, E = this.escala, y0 = this.yDe(u) - u.t.alto * E * .55, muro = blanco === 'muro', x1 = muro ? this.puertas[1 - u.b] + d * 30 : blanco.x, y1 = muro ? 640 : this.yDe(blanco) - blanco.t.alto * E * .4;
      if (u.t.tiro) { this.tiros.push({ u, a: blanco, tipo: u.t.tiro, x0: u.x + d * u.t.alto * E * .4, y0, x1, y1, v: 0, dura: u.t.tiro === 'roca' ? .85 : .4 }); this.s.sonido.uno('aire', 3, .3); if (u.t.tiro === 'fuego') this.s.sonido.suena('dragon', .35, 1.3, 2500); }
      else { this.da(u, blanco, x1, y1); this.s.sonido.suena(u.t.desde >= 500 ? 'roca' : 'acero', .28, azar(.85, 1.25), 90); }
    }
    da(u, blanco, x, y) {
      const n = u.t.dano * u.fuerza, col = u.t.tiro === 'fuego' ? ['#ff5a1a', '#ffc53d', '#fff'] : ['#fff', BANDOS[u.b].color];
      if (blanco === 'muro') {
        const c = this.castillos[1 - u.b]; if (c.vida <= 0) return;
        c.vida -= n; c.tiembla = .3; this.s.fx.chispas(x, y, n > 60 ? 30 : 8, [...col, '#8a7d70'], 420); if (n > 60) { this.s.fx.golpe(8); this.s.sonido.suena('roca', .6, 1, 200); }
        this.s.fx.texto(x, y - 60, '−' + corta(n), '#fff', n > 60 ? 52 : 34, .9);
        if (c.vida < this.resistencia * .25 && !this.avisado[1 - u.b]) { this.avisado[1 - u.b] = true; this.s.sonido.voz('cae', true); this.cartel = { t: `¡Cae el castillo de la ${BANDOS[1 - u.b].nombre}!`, v: 0 }; }
        if (c.vida <= 0) this.ganar(u.b);
        return;
      }
      const heridos = u.t.area ? this.tropas.filter(o => o.b !== u.b && Math.abs(o.x - x) < u.t.area * this.escala) : [blanco];
      for (const o of heridos) if (o.vida > 0) { o.vida -= n; o.brillo = .08; }
      this.s.fx.chispas(x, y, u.t.area ? 32 : 6, col, u.t.area ? 600 : 300, u.t.area ? 10 : 6); if (u.t.area) this.s.fx.golpe(6);
    }
    ganar(b) {
      this.castillos[1 - b].vida = 0; this.gano = b; this.fin = 8; this.ganadas[b]++; this.cola = [[], []]; this.tiros = [];
      const x = this.centros[1 - b]; for (let i = 0; i < 6; i++) setTimeout(() => { if (!this.s.cerrada) { this.s.fx.chispas(x + azar(-150, 150) * this.escala, azar(400, 680), 60, ['#ff5a1a', '#ffc53d', '#fff', '#5a4a44'], 800, 12); this.s.fx.golpe(18); } }, i * 260);
      this.s.sonido.suena('derrumbe', 1); this.s.sonido.voz(BANDOS[b].voz, true);
      const mejor = this.s.clasificacion.personas().find(g => g.bando === b);
      this.cartel = { t: `¡Gana la ${BANDOS[b].nombre}!`, v: -2.4 }; this.pie.textContent = mejor ? `Quien más ayudó a la ${BANDOS[b].nombre}: ${mejor.nombre}, con ${corta(mejor.monedas)} monedas` : `Gana la ${BANDOS[b].nombre}`;
    }
    pintarBarras() {
      this.barras.forEach((b, i) => {
        const c = this.castillos[i], n = this.tropas.filter(u => u.b === i).length + this.cola[i].length, t = [BANDOS[i].nombre, corta(Math.max(0, c.vida)), `${n} ${n === 1 ? 'tropa' : 'tropas'} · ${corta(this.aportes[i])} monedas`];
        b.lleno.style.transform = `scaleX(${tope(c.vida / this.resistencia, 0, 1)})`;
        if (b.antes !== t.join()) { b.antes = t.join(); b.quien.textContent = t[0]; b.num.textContent = t[1]; b.datos.textContent = t[2]; }
      });
      const m = this.ganadas.join('–'); if (this.medio.textContent !== m) this.medio.textContent = m;
    }
    pinta(g) {
      const v = this.s.vista, f = imagen(this.s.ruta + 'arte/guerra.webp'), E = this.escala;
      g.fillStyle = '#0e0709'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80);
      // En vertical se junta el cielo dorado con el rojo: si no, solo se vería el centro.
      if (f.lista) { if (v.vertical) g.drawImage(f, v.x - 20, 0, v.ancho + 40, 1080); else g.drawImage(f, 0, 0, 1920, 1080); }
      for (const b of [0, 1]) {
        const c = this.castillos[b], roto = c.vida < this.resistencia * .5, i = imagen(`${this.s.ruta}arte/castillo-${BANDOS[b].clave}${roto ? '-roto' : ''}.webp`); if (!i.lista) continue;
        const h = this.castilloAlto * (roto ? .905 : 1), w = h * i.width / i.height, x = this.centros[b] + (c.tiembla > 0 ? Math.sin(this.reloj * 90) * 5 : 0);
        g.save(); g.beginPath(); g.rect(v.x - 200, 0, v.ancho + 400, 722); g.clip(); g.globalAlpha = 1 - c.cae * .4; g.drawImage(i, x - w / 2, 720 - h + c.cae * h * .72, w, h); g.restore();
        if (roto && Math.random() < .25) this.s.fx.polvo(x + azar(-w * .3, w * .3), 720 - h * .6, 1, '#3a3030');
      }
      for (const u of [...this.tropas].sort((a, b) => a.z - b.z)) this.pintaTropa(g, u, E);
      const l = new Letreros();
      for (const u of [...this.tropas].sort((a, b) => b.t.desde * b.fuerza - a.t.desde * a.fuerza)) this.pintaNombre(g, u, E, l);
      for (const p of this.tiros) this.pintaTiro(g, p, E);
      if (this.cartel) { const c = this.cartel, k = Math.max(0, c.v) / 1.7; { g.globalAlpha = k > .8 ? (1 - k) * 5 : 1; rotulo(g, c.t, 960, v.y + v.alto * .32, Math.min(v.vertical ? 90 : 130, v.ancho * .92 / (c.t.length * .5)), '#ffc53d'); g.globalAlpha = 1; } }
    }
    pintaTropa(g, u, E) {
      const i = imagen(`${this.s.ruta}arte/${BANDOS[u.b].clave}-${u.t.clave}.webp`), d = u.b ? -1 : 1, y = this.yDe(u); if (!i.lista) return;
      const crece = Math.min(1.25, 1 + Math.log10(u.fuerza) * .18), h = u.t.alto * E * crece, w = h * i.width / i.height, pasea = Math.sin(u.fase), atk = u.golpe > 0 ? Math.sin(u.golpe / .28 * Math.PI) : 0;
      const suelo = 735 + (u.z - .5) * 54; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(u.x, suelo, w * .36, w * .06, 0, 0, 7); g.fill();
      g.save(); g.translate(u.x + d * atk * 16 * E, y - Math.abs(pasea) * (u.t.vuela ? 0 : 5) * E); g.scale(d, 1); g.rotate((u.t.vuela ? 0 : pasea * .035) + atk * (u.t.clave === 'catapulta' ? -.1 : .16));
      if (u.t.vuela) g.scale(1, 1 + Math.sin(this.reloj * 9 + u.fase) * .05);
      g.drawImage(i, -w / 2, -h, w, h); if (u.brillo > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .7; g.drawImage(i, -w / 2, -h, w, h); } g.restore(); u.h = h; u.w = w;
    }
    pintaNombre(g, u, E, letreros) {
      if (!u.h) return;
      const y = this.yDe(u), w = u.w, h = u.h, an = Math.max(44, w * .6), yb = y - h - 12; g.fillStyle = 'rgba(14,7,9,.8)'; g.fillRect(u.x - an / 2 - 2, yb - 2, an + 4, 9); g.fillStyle = BANDOS[u.b].color; g.fillRect(u.x - an / 2, yb, an * tope(u.vida / u.tope, 0, 1), 5);
      const t = `${bandera(u.q.pais)} ${recorta(u.q.nombre, 9)}${u.fuerza >= 2 ? ' ×' + corta(u.fuerza) : ''}`.trim(), tam = u.t.desde >= 500 ? 28 : 21; if (letreros.cabe(u.x, yb - 16, t.length * tam * .5, tam * 1.05)) rotulo(g, t, u.x, yb - 16, tam, '#fff7ea', 'Nunito');
    }
    pintaTiro(g, p, E) {
      const x = mezcla(p.x0, p.x1, p.v), arco = p.tipo === 'roca' ? 260 * E : p.tipo === 'flecha' ? 46 * E : 0, y = mezcla(p.y0, p.y1, p.v) - Math.sin(p.v * Math.PI) * arco;
      if (p.tipo === 'flecha') { g.strokeStyle = BANDOS[p.u.b].color; g.lineWidth = 4 * E + 1; const a = Math.atan2(p.y1 - p.y0 - Math.cos(p.v * Math.PI) * arco * 3, p.x1 - p.x0); g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a) * 34 * E, y - Math.sin(a) * 34 * E); g.stroke(); }
      else if (p.tipo === 'roca') { g.fillStyle = p.u.b ? '#3a1216' : '#8d8478'; g.strokeStyle = BANDOS[p.u.b].color; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 17 * E + 4, 0, 7); g.fill(); g.stroke(); }
      else { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 6; k++) { const q = Math.max(0, p.v - k * .07); g.globalAlpha = .6 - k * .08; g.fillStyle = k < 2 ? '#fff1b0' : p.u.b ? '#ff2a3a' : '#ff8a1a'; g.beginPath(); g.arc(mezcla(p.x0, p.x1, q), mezcla(p.y0, p.y1, q), (12 + k * 5) * E + 5, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
  }
  Juegos.registrar('guerra', { titulo: 'Guerra', musica: 'guerra', Juego: Guerra, pruebas: [['Soldado', 1], ['Arquero', 10], ['Caballero', 30], ['Catapulta', 100], ['Gigante', 500], ['Dragón', 1000]] });
})();
