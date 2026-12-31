'use strict';
/* El pollo: campo abierto lleno de huevos. Quien transmite lo lleva con el dedo; el chat regala huevos, ayuda o pone trampas. */
(() => {
  const { imagen, mezcla, tope, azar, corta, recorta, rotulo, opcion, poner, nodo, boton, llano, calma, Letreros } = Juegos.util;
  const { Mundo, TODO, RADIO, alturaDe } = MundoPollo;
  const MUNDOS = [
    { clave: 'valle', nombre: 'Valle dorado', niebla: [.90, .74, .50], senda: [.80, .64, .40], matas: ['m0', 'f0'], chispa: ['#fff3b0', 18, 16], pide: 1 },
    { clave: 'volcan', nombre: 'Volcán del dragón', niebla: [.52, .20, .10], senda: [.38, .26, .22], matas: ['m1'], chispa: ['#ff9a3c', 40, 90], pide: 1.5 },
    { clave: 'nieve', nombre: 'Aldea nevada', niebla: [.42, .44, .74], senda: [.62, .66, .84], matas: ['m2'], chispa: ['#ffffff', 60, -70], pide: 2 },
    { clave: 'bosque', nombre: 'Bosque encantado', niebla: [.10, .22, .34], senda: [.42, .46, .40], matas: ['m3', 'f3'], chispa: ['#8dffe0', 34, 22], pide: 3 },
  ];
  // La casa y tres graneros: en cualquiera quedan a salvo los huevos.
  const CASA = { x: 0, z: -46, r: 4.6, e: 5.2, cerca: 8 }, PUESTOS = [CASA, ...[[74, 26], [-70, 38], [56, -66]].map(([x, z]) => ({ x, z, r: 3, e: 3.3, cerca: 6.5 }))], G = 16, N = 1500;
  // Huevos: normal, dorado, cristal, dragón, podrido y bomba. Los de premio mandan al recogerlos esta cantidad del campo directo a casa.
  const EXTRA = [0, 10, 25, 50, 0, 0], COLOR = ['#fff7ea', '#ffc53d', '#8ff0ff', '#ff6a3d', '#a8d84a', '#ff5a4d'];
  const LIBRE = 0, VUELA = 1, SUELO = 2, ENTRA = 3;
  const PATAS = { e: ['e1', 'e2', 'e3', 'e2'], l: ['l1', 'l2', 'l3', 'l2'], me: ['me1', 'me2'], ml: ['ml1', 'ml2'], pe: ['pe1', 'pe2'], pl: ['pl1', 'pl2'] };
  /** En cuántas piezas se reparten: pocos huevos salen sueltos; muchos, en nidos que dicen cuántos traen. */
  const piezasDe = n => n <= 60 ? n : Math.min(220, 60 + Math.round((n - 60) / 20)), NIDO = 12;
  const alAzar = l => l[Math.floor(Math.random() * l.length)], miles = n => Math.round(n).toLocaleString('es'), giroA = (de, a) => { let d = (a - de) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; };
  /** Azar que se repite: cada mundo tiene siempre sus árboles en el mismo sitio. */
  const sembrado = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

  const VERDE = 'linear-gradient(#8dea6a, #2f9e3f)';
  const BIEN = ['cartera', 'cesta', 'remolino', 'dorado', 'cuida'], DIBUJO = { cartera: 'gallina', cesta: 'mandado', remolino: 'viento', dorado: 'h1', cuida: 'amigo', cuerpo: 'pone', fuente: 'nido', avion: 'avion', portal: 'portal' }, R0 = g => Math.abs(g.reloj - (g.podioDe || 0));
  const EVENTOS = [
    // En cada precio hay las mismas ayudas que estorbos.
    ['maiz', 'maiz', 'Maíz', 'Recupera todas sus plumas y junta desde más lejos durante 7 segundos.', 5, 1], ['brisa', 'brisa', 'Brisa', 'Corre más rápido durante 7 segundos y el lodo no lo frena.', 5, 1],
    ['mareo', 'dmareo', 'Mareo', 'El pollo camina al revés 7 segundos.', 5], ['lodo', 'lodo', 'Lodo', 'El pollo va lento.', 5],
    ['trampas', 'trampa', 'Trampas', 'Lo atrapan un momento y suelta huevos.', 10], ['iman', 'iman', 'Radar e imán', 'Los huevos vienen solos durante 12 segundos.', 10, 1],
    ['topo', 'topo', 'Topos', 'Cambian los huevos de sitio.', 20], ['escudo', 'escudo', 'Escudo', 'Nada lo toca durante 15 segundos.', 20, 1],
    ['perros', 'd1', 'Perros', 'Muerden: suelta huevos y pierde plumas.', 30], ['noche', 'radar', 'Noche', 'Solo se ve cerca del pollo durante 14 segundos.', 30], ['gallinas', 'gallina', 'Gallinas', 'Tres gallinas recogen huevos con él durante 20 segundos.', 30, 1], ['espanta', 'espanta', 'Espantajo', 'Corre a perros, zorros y topos, y nadie lo toca durante 8 segundos.', 30, 1],
    ['zorro', 'zorro', 'Zorro ladrón', 'Roba de la canasta. Si lo alcanzas, lo recuperas.', 50], ['alas', 'vuela', 'Alas', 'Vuela por encima de todo durante 12 segundos.', 50, 1],
    ['explosion', 'h5', 'Explosión', 'Riega los huevos por todas partes.', 99], ['camion', 'camion', 'Camión', 'Pasa tirando 150 huevos más.', 99], ['avestruz', 'avestruz', 'Avestruz', 'Corre rapidísimo durante 12 segundos.', 99, 1], ['mandado', 'mandado', 'Gallina cartera', 'Se lleva a casa toda la canasta y 150 huevos del campo.', 99, 1],
    ['halcon', 'halcon', 'Halcón', 'Cae donde está la sombra.', 199], ['canon', 'canon', 'Cañón', 'Dispara huevos podridos.', 199], ['gigante', 'gana', 'Pollo gigante', 'Crece y aplasta a sus enemigos durante 12 segundos.', 199, 1], ['viento', 'viento', 'Remolino', 'Le trae volando los huevos de medio campo durante 12 segundos.', 199, 1],
    ['bombas', 'h5', 'Lluvia de bombas', 'Caen nueve bombas a su alrededor.', 299], ['dorada', 'h1', 'Lluvia dorada', 'Caen 30 huevos dorados. Cada uno manda 10 huevos del campo directo a casa.', 299, 1], ['jefe', 'gallo', 'Gallo jefe', 'Si te embiste te elimina. Si aguantas, te deja gigante y con imán.', 500], ['amigo', 'amigo', 'Gallo dorado', 'Lo cuida 22 segundos: gigante, con imán, y corre a todos, hasta al gallo jefe.', 500, 1],
  ].map(([k, icono, nombre, hace, monedas, ayuda]) => ({ k, icono, nombre, hace, monedas, ayuda: !!ayuda }));

  class Pollo {
    constructor(s) {
      this.s = s; this.reloj = 0; this.px = 1; this.palanca = { x: 0, y: 0 }; this.teclas = {}; this.carteles = []; this.siguio = new Set();
      this.lienzo = nodo('canvas'); this.lienzo.setAttribute('aria-hidden', 'true'); s.sitio.insertBefore(this.lienzo, s.lienzo); this.m = Mundo.nuevo(this.lienzo, s.ruta);
      this.X = new Float32Array(N); this.Y = new Float32Array(N); this.Z = new Float32Array(N); this.VX = new Float32Array(N); this.VY = new Float32Array(N); this.VZ = new Float32Array(N); this.E = new Uint8Array(N); this.T = new Uint8Array(N); this.V = new Int32Array(N); this.A = new Float32Array(N);
      const b = this.barra = nodo('div', 'barra pollo'); b.quien = nodo('div', 'barra-quien'); b.vida = nodo('div', 'barra-vida'); b.lleno = nodo('i'); b.num = nodo('b'); b.vida.append(b.lleno, b.num); b.datos = nodo('div', 'barra-datos'); b.append(b.quien, b.vida, b.datos); s.arriba.append(b);
      b.classList.add('grande'); this.lados = new Juegos.Lados(s, 'pollo', ['JUNTAR', 'PONER']);
      this.mandos(); this.empezar(true);
    }
    get v() { return Juegos.edicion('pollo').v; }
    /** Lo que da cada regalo y los eventos encendidos. En rojo, lo que va contra el pollo. */
    pistas() { const e = Juegos.edicion('pollo'); return e.eventos.filter(x => x.si && x.monedas).sort((a, b) => a.monedas - b.monedas).map(x => [x.icono, x.monedas, x.nombre, !x.ayuda]); }
    get opciones() { return [[1, 'Ayuda al pollo'], [2, 'Ponle trampas']]; }
    get filas() { return 2; }
    /** El radar va a la izquierda: acostado, lo de abajo le deja sitio. */
    get reserva() { return 122; }
    alGuiar() { this.lados.pintar(); this.alMapa = this.s.abajo.offsetHeight + 16; }
    get titulos() { return { heroes: 'Casa de los héroes' }; }

    // ---------- Mandos ----------
    mandos() {
      // El ojo deja la cámara lejos y mirando al cielo, para quien quiera ver siempre lo que hay arriba.
      this.mira2 = opcion('pollo-arriba', false); const ojo = boton('', 'juego-boton', () => { this.mira2 = !this.mira2; poner('pollo-arriba', this.mira2); ve(); }), ve = () => { ojo.setAttribute('aria-pressed', this.mira2); ojo.setAttribute('aria-label', this.mira2 ? 'Vista normal' : 'Mirar arriba'); ojo.title = ojo.getAttribute('aria-label'); }; ve();
      ojo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15s3.4-5 9-5 9 5 9 5-3.4 5-9 5-9-5-9-5z"/><path d="M12 13.4v3.2M8.5 5.5 12 2.5l3.5 3"/></svg>'; this.s.sitio.querySelector('.juego-mandos').append(ojo);
      const l = this.s.lienzo; l.style.touchAction = 'none'; let dedo = null;
      l.addEventListener('pointerdown', e => { if (dedo != null) return; dedo = e.pointerId; this.toque = { x: e.offsetX, y: e.offsetY, a: e.offsetX, b: e.offsetY }; try { l.setPointerCapture(dedo); } catch { /* ya se soltó */ } });
      l.addEventListener('pointermove', e => { if (e.pointerId !== dedo) return; const t = this.toque, R = 58; t.a = e.offsetX; t.b = e.offsetY; let x = t.a - t.x, y = t.b - t.y; const d = Math.hypot(x, y); if (d > R) { t.x += x * (1 - R / d); t.y += y * (1 - R / d); x *= R / d; y *= R / d; } this.palanca = d < 7 ? { x: 0, y: 0 } : { x: x / R, y: -y / R }; });
      const suelta = e => { if (e.pointerId !== dedo) return; dedo = null; this.toque = null; this.palanca = { x: 0, y: 0 }; }; l.addEventListener('pointerup', suelta); l.addEventListener('pointercancel', suelta);
      const K = { ArrowUp: 'y1', KeyW: 'y1', ArrowDown: 'y0', KeyS: 'y0', ArrowRight: 'x1', KeyD: 'x1', ArrowLeft: 'x0', KeyA: 'x0' };
      this.alTeclear = e => { const k = K[e.code]; if (!k || !this.s.hoja.hidden || /INPUT/.test(e.target.tagName)) return; if (e.type === 'keydown') e.preventDefault(); this.teclas[k] = e.type === 'keydown'; };
      addEventListener('keydown', this.alTeclear); addEventListener('keyup', this.alTeclear);
    }
    cerrar() { removeEventListener('keydown', this.alTeclear); removeEventListener('keyup', this.alTeclear); this.guardar(); this.lados.cerrar(); if (this.m) this.m.cerrar(); }
    medir() { const l = this.s.lienzo, d = Math.min(1, Math.sqrt(6.2e5 / (l.width * l.height))); this.lienzo.width = Math.round(l.width * d); this.lienzo.height = Math.round(l.height * d); this.px = 1 / this.s.vista.css; this.ancho = l.clientWidth || 1; this.largo = l.clientHeight || 1; }

    // ---------- Partida ----------
    empezar(retoma) {
      const g = retoma && opcion('pollo-partida', null), sirve = g && Date.now() - g.cuando < 6 * 36e5;
      this.vuelta = sirve ? g.vuelta : 0; this.canasta = sirve ? g.canasta : 0; this.guardados = sirve ? g.guardados : 0; this.total = sirve ? g.total : 0; this.plumas = 100;
      this.p = { x: 0, z: 14, y: 0, r: 0, v: 0, paso: 0 }; this.yaw = 0; this.hasta = {}; this.bichos = []; this.chorros = []; this.humo = []; this.salto = 0; this.golpes = 0; this.sorpresa = this.v.solas; this.E.fill(LIBRE); this.gana = 0; this.velo = 1;
      this.ponerMundo(sirve ? g.mundo : 0); this.sembrar(sirve && g.campo + g.canasta ? g.campo : this.base);
    }
    reiniciar() { poner('pollo-partida', null); this.siguio.clear(); for (const q of this.s.clasificacion.gente.values()) { q.toques = 0; q.bando = null; } this.empezar(false); }
    guardar() { poner('pollo-partida', { cuando: Date.now(), mundo: this.mundo, vuelta: this.vuelta, canasta: this.canasta, guardados: this.guardados, total: this.total, campo: this.enCampo() }); }
    ponerMundo(i) {
      this.mundo = i; const t = this.tema = MUNDOS[i], r = sembrado(77 + i * 991); this.quieto = []; this.matas = []; this.troncos = PUESTOS.map(q => ({ x: q.x, z: q.z, r: q.r }));
      const cerca = (x, z) => PUESTOS.some(q => Math.hypot(x - q.x, z - q.z) < 13) || Math.hypot(x, z - 14) < 7 || MundoPollo.caminoDe(x, z) > 0;
      const mete = (k, x, z, e, c) => { this.quieto.push({ k, x, z, y: alturaDe(x, z) - .12, e, v: r() < .5 }); if (c) this.troncos.push({ x, z, r: c }); };
      for (let k = 0; k < 170; k++) { const a = k / 170 * 6.283 + r() * .05, d = RADIO + 3 + r() * 15; mete(r() < .8 ? 'a' + i : 'r' + i, Math.sin(a) * d, Math.cos(a) * d, 2.6 + r() * 2); }
      for (let k = 0; k < 105; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 102, x = Math.sin(a) * d, z = Math.cos(a) * d; if (cerca(x, z)) continue; const roca = r() < .4; mete((roca ? 'r' : 'a') + i, x, z, roca ? 1.1 + r() * .7 : 2.2 + r() * 1.3, roca ? 1.2 : .7); }
      for (let k = 0; k < 2100; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 112, x = Math.sin(a) * d, z = Math.cos(a) * d; if (MundoPollo.caminoDe(x, z) > .2) continue; this.matas.push({ k: alAzar(t.matas), x, z, y: alturaDe(x, z) - .05, e: .5 + r() * .6, v: r() < .5, f: r() * 6 }); }
      if (this.m) this.m.poner(t);
    }
    /** Con cuántos huevos abre cada mundo. */
    get base() { return Math.round(this.v.meta * this.tema.pide * (1 + this.vuelta)); }
    /** Lo que falta son los huevos que existen: cada uno que lanza el chat lo sube, y solo baja al dejarlos en casa. */
    get faltan() { return this.enCampo() + this.canasta; }
    enCampo() { let n = 0; for (let i = 0; i < N; i++) if (this.E[i]) n += this.V[i]; for (const c of this.chorros) n += c.n - c.dado; for (const b of this.bichos) n += (b.lleva || 0) + (b.k === 'avion' ? (b.cajas || 0) * (4 - (b.sueltas || 0)) : 0); return n; }
    /** El mundo se abre con huevos repartidos en montones, y alguno que engaña. */
    sembrar(n) {
      const piezas = Math.min(n, 420); let dado = 0;
      for (let k = 0; k < piezas;) { const a = Math.random() * 6.283, d = 7 + Math.random() * 84, m = Math.min(piezas - k, 3 + Math.floor(Math.random() * 7)); for (let j = 0; j < m; j++, k++) { const v = Math.round((k + 1) * n / piezas) - dado; dado += v; this.huevo(Math.sin(a) * d + azar(-5, 5), azar(4, 12), Math.cos(a) * d + azar(-5, 5), 0, 0, 0, v); } }
      for (let k = 0; k < 10; k++) { const a = Math.random() * 6.283, d = azar(12, 90); this.huevo(Math.sin(a) * d, 6, Math.cos(a) * d, 0, 0, 0, 0, k % 2 ? 4 : 5); }
    }

    /** Un efecto parado en el campo: polvo, estallido, garra… `sube` lo levanta, `crece` lo agranda mientras se va. */
    pum(k, x, y, z, e = 2, dura = .5, o = {}) { if (this.humo.length < 60) this.humo.push({ k, x, y, z, e, dura, t: 0, sube: 0, crece: .5, giro: 0, v: false, ...o }); }
    /** El estallido completo: destello, bola de fuego, cáscaras y humo. */
    estalla(x, z, e) { const y = alturaDe(x, z) + e * .8; this.pum('x', x, y, z, e, 1.15, { sube: 1.1 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; this.pum('polvo', x + Math.sin(a) * e * .8, y - e * .4, z + Math.cos(a) * e * .8, e * .45, .8, { vx: Math.sin(a) * 5, vz: Math.cos(a) * 5 }); } }

    // ---------- Huevos ----------
    /** Pone un huevo en el aire. Si ya no caben más dibujos, su valor se suma a otro: la cuenta nunca se pierde. */
    huevo(x, y, z, vx, vy, vz, valor, tipo = -1) {
      const lleno = (this.s.nitidez || 2) < 1 ? 800 : N; let i = -1; for (let k = 0; k < lleno; k++) { this.libre = ((this.libre || 0) + 1) % lleno; if (this.E[this.libre] === LIBRE) { i = this.libre; break; } }
      if (i < 0) { if (!valor) return; for (let k = 0; k < 400; k++) { const j = Math.floor(Math.random() * lleno); if (this.E[j] !== ENTRA && this.T[j] < 4) { this.V[j] += valor; return; } } this.canasta += valor; return; }
      if (tipo < 0) { const r = Math.random(); tipo = r < .0012 ? 3 : r < .005 ? 2 : r < .017 ? 1 : 0; }
      this.X[i] = x; this.Y[i] = y; this.Z[i] = z; this.VX[i] = vx; this.VY[i] = vy; this.VZ[i] = vz; this.T[i] = tipo; this.V[i] = valor; this.E[i] = VUELA; this.A[i] = 0;
    }
    /** Pasa huevos del campo directo a casa. Devuelve cuántos. */
    aSalva(n) { let q = n; for (let i = 0; i < N && q; i++) if (this.E[i] === SUELO && this.T[i] < 4) { const c = Math.min(q, this.V[i]); q -= c; if (!(this.V[i] -= c)) this.E[i] = LIBRE; } this.guardados += n - q; return n - q; }
    /** Muchos huevos poco a poco. `de(k, total)` dice de dónde sale cada uno y con qué fuerza. */
    chorro(n, dura, de, piezas, tipo = -1) { if (n < 1) return; n = Math.round(n); this.chorros.push({ n, dado: 0, piezas: Math.min(n, piezas || piezasDe(n)), hechas: 0, v: 0, dura, de, tipo }); }
    /** Los riega alrededor de un punto, como cuando algo te golpea. */
    riega(x, z, n, fuerza = 7) { this.chorro(n, .12, () => { const a = Math.random() * 6.283, f = azar(.45, 1) * fuerza; return [x, alturaDe(x, z) + 1.4, z, Math.sin(a) * f, azar(5, 9), Math.cos(a) * f]; }, Math.min(50, piezasDe(n))); }
    frente(d, lado = 0) { const x = this.p.x + Math.sin(this.yaw) * d + Math.cos(this.yaw) * lado, z = this.p.z - Math.cos(this.yaw) * d + Math.sin(this.yaw) * lado, r = Math.hypot(x, z), t = RADIO - 6; return r > t ? [x * t / r, z * t / r] : [x, z]; }

    // ---------- El chat ----------
    evento(e, q) {
      if (e.tipo === 'regalo') { const p = this.tocado = Juegos.regaloDe('pollo', e.monedas, Juegos.ladoDe(this, q, e.monedas)); q.lado = BIEN.includes(p.k) ? 0 : 1; this.premio(p.k, Math.max(1, Math.round(p.da * e.monedas / p.monedas)), q.nombre); return; }
      if (e.tipo === 'comentario') {
        const t = llano(e.texto), b = /^(1|ayuda|ayudo)$/.test(t) ? 0 : /^(2|trampa|trampas)$/.test(t) ? 1 : -1; if (b < 0) return;
        q.bando = b; if (this.reloj < (q.descansa || 0) || this.reloj < (this.descansan || 0)) return; q.descansa = this.reloj + 45; this.descansan = this.reloj + 1.5;
        if (b === 0) { this.plumas = Math.min(100, this.plumas + 15); this.hasta.iman = Math.max(this.hasta.iman || 0, this.reloj + 3); this.s.avisa(`${q.nombre} ayuda: imán y plumas`); } else { const [x, z] = this.frente(azar(8, 16), azar(-6, 6)); this.bichos.push({ k: 'trampa', x, z, t: 0, dura: 35, de: q.nombre, d: 'lazo' }); this.s.avisa(`${q.nombre} puso una trampa`); }
      } else if (e.tipo === 'likes') { q.toques = (q.toques || 0) + e.cantidad; q.sueltos = (q.sueltos || 0) + e.cantidad; const n = Math.floor(q.sueltos / 50); q.sueltos %= 50; if (n) this.premio(Juegos.ladoDe(this, q) ? 'cartera' : 'cuerpo', Math.min(300, n * 3), q.nombre, true); }
      else if (e.tipo === 'seguidor' || e.tipo === 'compartido' && !this.siguio.has(q.id)) { if (e.tipo === 'compartido') this.siguio.add(q.id); this.premio(Juegos.ladoDe(this, q) ? 'cartera' : 'cuerpo', 3, q.nombre, true); }
    }
    sirve(x, q) { const b = q.lado ?? q.bando; return b == null || (b === 0) === !!x.ayuda; }
    get tituloMio() { return 'Poner o quitar huevos'; }
    premioMio(p) { this.premio(p.k, p.da, ''); }
    /** Los regalos que ayudan llevan huevos a casa: primero los que tiene más cerca, luego los de la canasta y los que venían en camino. */
    aCasa(k, n, quien, callado) {
      const p = this.p, S = this.s.sonido, antes = n, l = []; if (!callado) this.cartel(quien ? recorta(quien, 16) : '', `\u2212${miles(n)} ${n === 1 ? 'huevo' : 'huevos'}`, '#7dff8a', DIBUJO[k]); this.sube(); if (this.gana) return;
      for (let i = 0; i < N; i++) if (this.E[i] && this.E[i] !== ENTRA && this.T[i] < 4 && this.V[i]) l.push([(this.X[i] - p.x) ** 2 + (this.Z[i] - p.z) ** 2, i]); l.sort((a, b) => a[0] - b[0]);
      l.forEach(([, i], j) => { if (n <= 0) return; const q = Math.min(n, this.V[i]); n -= q; this.V[i] -= q; if (j < 26 && (callado ? j < 3 : j % 2 === 0)) this.pum('brillo', this.X[i], this.Y[i] + .6, this.Z[i], 1.5, .7, { sube: 5 }); if (!this.V[i]) this.E[i] = LIBRE; });
      const q = Math.min(n, this.canasta); this.canasta -= q; n -= q; for (const c of this.chorros) { const r = Math.min(n, c.n - c.dado); c.n -= r; n -= r; } this.guardados += antes - n; S.suena('p-guarda', callado ? .4 : .9, 1.2, 160); if (callado) return;
      const [x, z] = this.frente(3, 2); this.bichos.push({ k: 'mandado', x, z, t: 0, dura: 4, de: quien, f: 0 }); if (k === 'remolino') this.bichos.push({ k: 'viento', x: p.x, z: p.z, t: 0, dura: 3 }); if (k === 'dorado' || k === 'cuida') { this.pum('brillo', p.x, p.y + 2, p.z, 2.4, .8, { crece: .8 }); this.s.fx.confeti(this.s.vista, 50); S.suena('p-gallo', .8, 1.2); }
    }
    /** Cómo llegan los huevos: del cuerpo, en fuente, en avión o por un portal. */
    premio(k, n, quien, callado) {
      if (BIEN.includes(k)) { this.aCasa(k, n, quien, callado); return; }
      const p = this.p, S = this.s.sonido; if (!callado) this.cartel(quien ? recorta(quien, 16) : '', `+${miles(n)} ${n === 1 ? 'huevo' : 'huevos'} por juntar`, '#ffc53d', DIBUJO[k]); this.sube();
      if (k === 'cuerpo') { this.hasta.pone = this.reloj + .7; S.suena('p-cacareo', .8, azar(.95, 1.15), 120); this.chorro(n, Math.min(2.5, .15 + n * .05), () => { const a = Math.random() * 6.283, f = azar(3, 6.5); return [p.x, p.y + 1.1, p.z, Math.sin(a) * f, azar(6, 9), Math.cos(a) * f]; }); }
      else if (k === 'fuente') { const [x, z] = this.frente(8, azar(-3, 3)); this.bichos.push({ k: 'nido', x, z, t: 0, dura: 3.4, de: quien }); S.suena('p-cacareo', .9, .85); this.chorro(n, 2.6, () => { const a = Math.random() * 6.283, f = azar(2, 9); return [x, alturaDe(x, z) + 1.4, z, Math.sin(a) * f, azar(9, 14), Math.cos(a) * f]; }); }
      else if (k === 'avion') {
        const [x, z] = this.frente(13), d = Math.random() < .5 ? 1 : -1, a = { k: 'avion', x, z, cx: x, cz: z, dx: Math.cos(this.yaw) * d, dz: Math.sin(this.yaw) * d, t: 0, dura: 6, de: quien, y: 0 }; this.bichos.push(a); S.suena('p-avion', 1); const cajas = n >= 40 ? Math.floor(n * .1) : 0;
        this.chorro(n - cajas * 4, 3.6, () => [a.x + azar(-1, 1), a.y - .6, a.z + azar(-1, 1), a.dx * 5 + azar(-7, 7), azar(-2, 2), a.dz * 5 + azar(-7, 7)]); this.chorros[this.chorros.length - 1].v = -1; a.cajas = cajas;
      } else {
        const ya = this.bichos.find(b => b.k === 'portal' && b.dura - b.t > 2); let a = ya;
        if (!a) { const [x, z] = this.frente(19); a = { k: 'portal', x, z, t: 0, dura: 0, de: quien, y: alturaDe(x, z) + 7 }; this.bichos.push(a); S.suena('p-portal', 1); this.s.fx.golpe(18); this.pum('brillo', a.x, a.y, a.z, 6, 1.1, { crece: .8 }); }
        const dura = tope(n / 900, 3, 9); a.de = quien; a.dura = Math.max(a.dura, a.t + dura + 1.6);
        this.chorro(n, dura, () => { const dx = p.x - a.x, dz = p.z - a.z, l = Math.hypot(dx, dz) || 1, f = azar(2, 21), w = azar(-15, 15); return [a.x + azar(-2.5, 2.5), a.y + azar(-2.5, 2.5), a.z, dx / l * f - dz / l * w, azar(-1, 6), dz / l * f + dx / l * w]; }); this.chorros[this.chorros.length - 1].v = -.8;
      }
    }
    lanzar(k, q) {
      const de = q ? q.nombre : '', p = this.p, S = this.s.sonido, B = this.bichos, dice = (t, c = '#ff8a6a') => this.cartel(de ? recorta(de, 16) : '', t, c, (EVENTOS.find(e => e.k === k) || {}).icono), dura = (h, n) => { this.hasta[h] = Math.max(this.hasta[h] || 0, this.reloj) + n; }, BUENO = '#7dff8a';
      if (k === 'perros') { dice('¡Suelta los perros!'); S.suena('p-perro', 1); for (let i = 0; i < 3; i++) { const [x, z] = this.frente([9, -14, 12][i], [-15, 0, 15][i]); B.push({ k: 'perro', x, z, t: 0, dura: 14, de: i === 1 ? de : '', f: i * .4, r: 0 }); } }
      else if (k === 'zorro') { dice('¡Viene el zorro ladrón!'); const [x, z] = this.frente(-20, azar(-8, 8)); B.push({ k: 'zorro', x, z, t: 0, dura: 24, de, lleva: 0, f: 0, r: 0 }); }
      else if (k === 'halcon') { dice('¡Cuidado con la sombra!'); S.suena('p-halcon', .9); B.push({ k: 'halcon', x: p.x, z: p.z, t: 0, dura: 4.4, de }); }
      else if (k === 'topo') { dice('Los topos cambian los huevos de sitio'); for (let i = 0; i < 3; i++) { const [x, z] = this.frente(azar(5, 17), (i - 1) * 9 + azar(-2, 2)); B.push({ k: 'topo', x, z, t: -i * .4, dura: 8, de: i === 1 ? de : '', saca: 1.4 }); } }
      else if (k === 'lodo') { dice('¡Lodo! El pollo va lento'); S.suena('p-trampa', .8, .8); for (let i = 0; i < 6; i++) { const [x, z] = this.frente(4 + i * 4, azar(-7, 7)); B.push({ k: 'lodo', x, z, t: -i * .1, dura: 28, de: i === 1 ? de : '' }); } }
      else if (k === 'trampas') { dice('Campo con trampas'); S.suena('p-trampa', .9); for (let i = 0; i < 6; i++) { const [x, z] = this.frente(6 + i * 3.5, azar(-9, 9)); B.push({ k: 'trampa', x, z, t: 0, dura: 40, de, d: i % 2 ? 'trampa' : 'lazo' }); } }
      else if (k === 'explosion') { dice('¡Explosión de huevos!'); const [x, z] = this.frente(7); B.push({ k: 'bomba', x, z, t: 0, dura: 1.3, de }); }
      else if (k === 'iman') { dice('Radar e imán: todo viene al pollo', '#7dff8a'); this.hasta.iman = Math.max(this.hasta.iman || 0, this.reloj) + 12; S.suena('p-guarda', .8, 1.2); }
      else if (k === 'avestruz') { dice('¡A correr en avestruz!', '#7dff8a'); this.hasta.avestruz = Math.max(this.hasta.avestruz || 0, this.reloj) + 12; S.suena('p-cacareo', 1, .6); }
      else if (k === 'jefe') { const ya = B.find(b => b.k === 'jefe'); S.suena('p-gallo', 1); this.s.fx.golpe(14); if (ya) { ya.dura += 10; dice('El gallo jefe se enfurece'); return; } dice('¡El gallo jefe! Esquívalo'); const [x, z] = this.frente(24); B.push({ k: 'jefe', x, z, t: 0, dura: 22, de, f: 0, r: 0, fase: 'camina', ft: 2.4 }); }
      else if (k === 'mareo') { dice('¡Mareado! Todo va al revés'); dura('mareo', 7); S.suena('p-cacareo', .9, .7); }
      else if (k === 'noche') { dice('Cayó la noche'); dura('noche', 14); S.suena('p-halcon', .6, .7); }
      else if (k === 'canon') { dice('¡Cañón de huevos podridos!'); const [x, z] = this.frente(20, azar(-6, 6)); B.push({ k: 'canon', x, z, t: 0, dura: 13, de, tira: 1.2 }); S.suena('p-trampa', .8, .7); }
      else if (k === 'bombas') { dice('¡Lluvia de bombas!'); for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, d = i ? azar(3, 15) : 0; B.push({ k: 'bomba', x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, t: -i * .55, dura: 1.5, de: i ? '' : de, r: 6 }); } }
      else if (k === 'escudo') { dice('Escudo: nada lo toca', BUENO); dura('escudo', 15); S.suena('p-guarda', .8, 1.3); }
      else if (k === 'gallinas') { dice('Tres gallinas vienen a ayudar', BUENO); S.suena('p-cacareo', .9, 1.2); for (let i = 0; i < 3; i++) { const [x, z] = this.frente(5, (i - 1) * 5); B.push({ k: 'ayuda', x, z, t: 0, dura: 20, de: i === 1 ? de : '', f: i, junta: 0 }); } }
      else if (k === 'alas') { dice('¡A volar!', BUENO); dura('alas', 12); S.suena('p-cacareo', 1, 1.4); }
      else if (k === 'gigante') { dice('¡Pollo gigante! Aplasta a todos', BUENO); dura('gigante', 12); S.suena('p-gallo', .9, .8); this.s.fx.golpe(12); }
      else if (k === 'dorada') { dice('Lluvia dorada: cada uno salva 10', BUENO); S.suena('p-guarda', 1, .9); this.chorro(30, 4, () => { const [x, z] = this.frente(azar(2, 20), azar(-11, 11)); return [x, alturaDe(x, z) + 14, z, 0, 0, 0]; }, 30, 1); }
      else if (k === 'maiz') { dice('Maíz: plumas nuevas', BUENO); this.plumas = 100; dura('maiz', 7); this.pum('brillo', p.x, p.y + 1.5, p.z, 2.2, .8); S.suena('p-guarda', .7, 1.4); }
      else if (k === 'brisa') { dice('La brisa lo empuja', BUENO); dura('brisa', 7); S.suena('aire1', .7, 1.2); }
      else if (k === 'espanta') { dice('El espantajo los corre a todos', BUENO); this.corre(['perro', 'zorro', 'topo', 'halcon']); this.hasta.libre = Math.max(this.hasta.libre || 0, this.reloj + 8); const [x, z] = this.frente(8, 5); B.push({ k: 'espanta', x, z, t: 0, dura: 8, de }); this.pum('polvo', x, alturaDe(x, z) + 1, z, 2.4, .6); S.suena('p-guarda', .8, .8); }
      else if (k === 'mandado') { const n = this.canasta + this.aSalva(150); this.guardados += this.canasta; this.canasta = 0; dice(n ? `Llevó ${miles(n)} a casa` : 'La gallina cartera no halló huevos', BUENO); const [x, z] = this.frente(3, 2); B.push({ k: 'mandado', x, z, t: 0, dura: 5, de, f: 0 }); S.suena('p-guarda', 1); S.suena('p-cacareo', .7, 1.3); }
      else if (k === 'viento') { dice('¡Remolino! Le trae los huevos', BUENO); dura('viento', 12); S.suena('aire1', .9, .6); const ya = B.find(b => b.k === 'viento'); if (ya) ya.dura += 12; else B.push({ k: 'viento', x: p.x, z: p.z, t: 0, dura: 12, de }); }
      else if (k === 'amigo') { dice('¡El gallo dorado lo cuida!', BUENO); this.corre(['perro', 'zorro', 'topo', 'halcon', 'jefe', 'canon']); for (const h of ['gigante', 'iman']) dura(h, 22); const ya = B.find(b => b.k === 'amigo'); if (ya) ya.dura += 22; else { const [x, z] = this.frente(4, 4); B.push({ k: 'amigo', x, z, t: 0, dura: 22, de, f: 0 }); } S.suena('p-gallo', 1, 1.2); this.s.fx.golpe(12); }
      else if (k === 'camion') { dice('El camión viene perdiendo huevos', BUENO); S.suena('p-avion', .6, .7); const [x, z] = this.frente(12), d = Math.random() < .5 ? 1 : -1, a = { k: 'camion', x, z, cx: x, cz: z, dx: Math.cos(this.yaw) * d, dz: Math.sin(this.yaw) * d, t: 0, dura: 6, de }; B.push(a); this.chorro(150, 3.6, () => [a.x, alturaDe(a.x, a.z) + 2.6, a.z, azar(-4, 4), azar(3, 7), azar(-4, 4)]); this.chorros[this.chorros.length - 1].v = -1; }
    }
    /** Los que estorban salen corriendo. Lo que robaron cae al suelo: la cuenta no cambia. */
    corre(cuales) { for (const b of this.bichos) if (cuales.includes(b.k) && !b.vencido) { if (b.lleva) this.riega(b.x, b.z, b.lleva, 9); b.lleva = 0; b.dado = b.dio = true; b.t = b.dura; if (b.t > 0) this.pum('polvo', b.x, alturaDe(b.x, b.z) + 1, b.z, 2, .6); } const quedan = this.bichos.filter(b => !cuales.includes(b.k) || b.vencido); this.bichos.splice(0, this.bichos.length, ...quedan); }
    cartel(quien, t, c, i) { const u = this.carteles[this.carteles.length - 1]; if (u && u.quien === quien && u.t === t && u.v < 1) return; this.carteles.push({ quien, t, c, i, v: 0 }); if (this.carteles.length > 4) this.carteles.splice(1, 1); }

    // ---------- Lo que pasa ----------
    paso(dt) {
      this.reloj += dt; const R = this.reloj, p = this.p, S = this.s.sonido, si = k => R < (this.hasta[k] || 0);
      if (this.m && !this.m.listo && !this.s.quieto) { this.velo = 1; if (R > 12) this.sinArte = true; if (!this.sinArte) return; }
      this.velo = Math.max(0, this.velo - dt * 1.2);
      if (this.carteles[0] && (this.carteles[0].v += dt) > (this.carteles.length > 1 ? 1.4 : 2.8)) this.carteles.shift();
      this.mover(dt, si); this.volar(dt, si); this.vivir(dt, si);
      for (const h of this.humo) { h.t += dt; h.y += h.sube * dt; h.x += (h.vx || 0) * dt; h.z += (h.vz || 0) * dt; } this.humo = this.humo.filter(h => h.t < h.dura);
      for (const c of this.chorros) { c.v += dt; if (c.v < 0) continue; const hasta = Math.min(c.piezas, Math.ceil(c.piezas * c.v / c.dura)); for (; c.hechas < hasta; c.hechas++) { const v = Math.round((c.hechas + 1) * c.n / c.piezas) - c.dado; c.dado += v; this.huevo(...c.de(), v, c.tipo); } }
      this.chorros = this.chorros.filter(c => c.hechas < c.piezas);
      if (this.v.solas && !this.gana && (this.sorpresa -= dt) <= 0) { this.sorpresa = this.v.solas; const l = Juegos.edicion('pollo').eventos.filter(e => e.si && e.k !== 'camion'); if (l.length && !this.bichos.some(b => b.k === 'jefe')) this.lanzar(alAzar(l).k, null); }
      this.campo = this.enCampo();
      // Cuántos montones quedan y dónde está el más cercano: con pocos, una flecha lleva hasta él.
      if ((this.cuenta = (this.cuenta || 0) - dt) <= 0) { this.cuenta = .5; let n = 0, m = 1e9; this.cercano = null; for (let i = 0; i < N; i++) if (this.E[i] === SUELO && this.T[i] < 4) { n++; const d = (this.X[i] - this.p.x) ** 2 + (this.Z[i] - this.p.z) ** 2; if (d < m) { m = d; this.cercano = [this.X[i], this.Z[i]]; } } this.quedan = n; }
      if ((this.mira = (this.mira || 0) - dt) <= 0) { this.mira = 4; this.guardar(); }
      // Meta del mundo.
      if (!this.gana && !this.campo && !this.canasta) { this.gana = 7; this.bichos = this.bichos.filter(b => !['perro', 'zorro', 'jefe', 'halcon'].includes(b.k)); this.cartel('', `¡${this.tema.nombre} completado!`, '#ffc53d'); this.s.fx.confeti(this.s.vista, 140); S.suena('p-guarda', 1); S.suena('gong', .8); }
      if (this.gana > 4.4 && this.gana - dt <= 4.4 && opcion('pollo-heroes', true)) this.verHeroes(4.2);
      if (this.gana > 0 && (this.gana -= dt) <= 0) { this.gana = 0; const campo = this.enCampo(); this.total += this.guardados; this.guardados = this.canasta = 0; if (this.mundo === MUNDOS.length - 1) this.vuelta++; this.viajar((this.mundo + 1) % MUNDOS.length, campo); }
      this.velo = Math.max(this.velo, tope(1 - this.gana * 1.6, 0, 1) * (this.gana > 0 ? 1 : 0)); this.pintarBarra();
    }
    viajar(i, campo) { this.E.fill(LIBRE); this.chorros = []; this.bichos = []; this.humo = []; this.ponerMundo(i); this.p.x = 0; this.p.z = 14; this.yaw = this.p.r = 0; this.plumas = 100; this.velo = 1; this.sembrar(campo + this.base); this.cartel('', `Se abrió: ${this.tema.nombre}`, '#ffc53d'); }
    mover(dt, si) {
      const p = this.p, k = this.teclas; let x = this.palanca.x + (k.x1 ? 1 : 0) - (k.x0 ? 1 : 0), y = this.palanca.y + (k.y1 ? 1 : 0) - (k.y0 ? 1 : 0), rumbo = null; const m = Math.min(1, Math.hypot(x, y)); if (si('mareo')) { x = -x; y = -y; }
      if (m > .1) { rumbo = this.yaw + Math.atan2(x, y); this.yaw += (y < -.35 ? Math.sign(x || 1) * 2.7 : x * 1.9) * dt * m; }
      else if (opcion('pollo-solo', false) && !this.gana) { rumbo = this.solo(dt); if (rumbo != null) this.yaw += tope(giroA(this.yaw, rumbo), -1, 1) * 1.9 * dt; }
      const caido = si('caido'), preso = si('preso'), lodo = this.bichos.some(b => b.k === 'lodo' && b.t > 0 && Math.hypot(b.x - p.x, b.z - p.z) < 2.7) && !si('avestruz') && !si('brisa') && !si('alas') && !si('gigante'); this.lento = lodo;
      const tope_ = rumbo == null || caido || preso || this.gana ? 0 : this.v.velocidad * (m > .1 ? .35 + m * .65 : .9) * (si('avestruz') ? 1.75 : si('alas') ? 1.45 : si('brisa') ? 1.3 : 1) * (lodo ? .42 : 1); p.v += (tope_ - p.v) * Math.min(1, dt * 24);
      if (rumbo != null && !caido) p.r += giroA(p.r, rumbo) * Math.min(1, dt * 26);
      p.x += Math.sin(p.r) * p.v * dt; p.z -= Math.cos(p.r) * p.v * dt; p.paso += p.v * dt * 1.15; if (p.v > 6 && !(this.alto > .4) && (this.pisa = (this.pisa || 0) - dt) <= 0) { this.pisa = si('avestruz') ? .1 : .19; this.pum('polvo', p.x - Math.sin(p.r) * .7, alturaDe(p.x, p.z) + .3, p.z + Math.cos(p.r) * .7, .42 * (this.talla || 1), .45, { sube: .9 }); }
      if (!si('alas')) for (const t of this.troncos) { const a = p.x - t.x, b = p.z - t.z, d = Math.hypot(a, b), r = t.r + .5; if (d < r && d > .01) { p.x = t.x + a / d * r; p.z = t.z + b / d * r; } }
      const d = Math.hypot(p.x, p.z); if (d > RADIO - 2) { p.x *= (RADIO - 2) / d; p.z *= (RADIO - 2) / d; }
      if (si('salta')) this.salto = Math.sin((this.hasta.salta - this.reloj) / .5 * 3.1416) * 1.4; else this.salto = 0;
      p.y = alturaDe(p.x, p.z); this.alto = mezcla(this.alto || 0, si('alas') ? 2.2 : 0, Math.min(1, dt * 5)); this.talla = mezcla(this.talla || 1, si('gigante') ? 2.5 : 1, Math.min(1, dt * 6));
      if (caido && this.hasta.caido - this.reloj < .1) { this.hasta.caido = 0; p.x = 0; p.z = CASA.z + 11; p.r = this.yaw = 3.1416; this.plumas = 60; this.hasta.libre = this.reloj + 4; this.velo = 1; }
      // En casa o en un granero lo que llevas queda a salvo.
      if (!caido && this.canasta && !this.gana && PUESTOS.some(q => Math.hypot(p.x - q.x, p.z - q.z) < q.cerca)) { const n = this.canasta; this.guardados += n; this.canasta = 0; this.s.sonido.suena('p-guarda', 1, 1, 900); if (n >= 10) this.cartel('', `${miles(n)} a salvo`, '#7dff8a'); this.plumas = Math.min(100, this.plumas + 25); this.pum('brillo', p.x, alturaDe(p.x, p.z) + 1.5, p.z, 2, .8); if (n >= 10) this.brinca(); }
    }
    /** La casa o el granero que queda más cerca. */
    puesto() { const p = this.p, d = q => Math.hypot(q.x - p.x, q.z - p.z); return PUESTOS.reduce((a, b) => d(b) < d(a) ? b : a); }
    brinca() { this.hasta.salta = this.reloj + .5; }
    /** Sin nadie al mando va a donde hay más huevos, y a casa cuando lleva muchos. */
    solo(dt) {
      const p = this.p; if (this.canasta && (this.canasta >= 250 || !this.campo)) { const q = this.puesto(); return Math.atan2(q.x - p.x, p.z - q.z - q.r); }
      if (!(this.busca > 0) || !this.ira) { this.busca = .5; let mejor = 0; this.ira = this.quedan < 40 ? this.cercano : null; if (!this.ira) for (let k = 0; k < 260; k++) { const i = Math.floor(Math.random() * N); if (this.E[i] !== SUELO || this.T[i] > 3) continue; const d = Math.hypot(this.X[i] - p.x, this.Z[i] - p.z), v = Math.min(12, this.V[i]) / (4 + d) * (Math.abs(giroA(p.r, Math.atan2(this.X[i] - p.x, p.z - this.Z[i]))) < 1.2 ? 1.6 : 1); if (v > mejor) { mejor = v; this.ira = [this.X[i], this.Z[i]]; } } }
      this.busca -= dt; return this.ira ? Math.atan2(this.ira[0] - p.x, p.z - this.ira[1]) : null;
    }
    volar(dt, si) {
      const { X, Y, Z, VX, VY, VZ, E, T, V, A, p } = this, caido = si('caido'), viento = si('viento'), iman = si('iman') || viento, alcance = viento ? 24 : iman ? 11 : si('maiz') ? 4.4 : si('gigante') ? 4.6 : si('alas') ? 3.4 : si('avestruz') ? 2.6 : this.quedan < 12 ? 4 : 1.9; let cogio = 0, oro = 0;
      for (let i = 0; i < N; i++) {
        const e = E[i]; if (!e) continue; A[i] += dt;
        if (e === VUELA) {
          VY[i] -= G * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt; const r = Math.hypot(X[i], Z[i]); if (r > RADIO - 3) { const f = (RADIO - 3) / r; X[i] *= f; Z[i] *= f; }
          const h = alturaDe(X[i], Z[i]); if (Y[i] <= h && VY[i] < 0) { Y[i] = h; if (VY[i] < -5) { VY[i] *= -.32; VX[i] *= .5; VZ[i] *= .5; } else { E[i] = SUELO; if (T[i] === 5) A[i] = 0; for (const q of PUESTOS) { const a = X[i] - q.x, b = Z[i] - q.z, l = Math.hypot(a, b) || 1; if (l < q.r + 1) { X[i] = q.x + a / l * (q.r + 1.4); Z[i] = q.z + b / l * (q.r + 1.4); Y[i] = alturaDe(X[i], Z[i]); } } } }
        } else if (e === SUELO) {
          if (caido || this.gana) continue; const a = p.x - X[i], b = p.z - Z[i], d = a * a + b * b; if (d > alcance * alcance || T[i] > 3 && (d > 1.7 || si('escudo') || si('alas')) || A[i] < .5) continue;
          if (iman && d > 6) { const l = Math.sqrt(d), f = Math.min(l, (viento ? 34 : 22) * dt); X[i] += a / l * f; Z[i] += b / l * f; Y[i] = alturaDe(X[i], Z[i]) + .4; continue; }
          E[i] = ENTRA; A[i] = 0;
        } else {
          const k = Math.min(1, A[i] / .16); X[i] += (p.x - X[i]) * k * .6; Z[i] += (p.z - Z[i]) * k * .6; Y[i] += (p.y + 1.2 - Y[i]) * k * .7; if (k < 1) continue; E[i] = LIBRE;
          if (T[i] === 4) { const n = Math.min(this.canasta, 10); this.canasta -= n; this.dice(`-${n || 10}`, COLOR[4]); this.s.sonido.suena('p-trampa', .6, 1.3); continue; }
          if (T[i] === 5) { this.explota(p.x, p.z, 7); this.golpea(.2, 10, 15, '', '¡Era una bomba!'); continue; }
          this.canasta += V[i]; cogio += V[i]; if (T[i] > oro) oro = T[i];
        }
      }
      if (cogio) { this.plumas = Math.min(100, this.plumas + cogio * .4); this.racha = this.reloj - (this.cogia || -9) < .8 ? Math.min(14, (this.racha || 0) + 1) : 0; this.cogia = this.reloj; this.s.sonido.suena('p-huevo', .5, .9 + this.racha * .05, 50); this.junta = (this.junta || 0) + cogio; if (oro) { const n = this.aSalva(EXTRA[oro]); if (n) this.dice(`¡${n} a casa!`, COLOR[oro], 34); this.s.sonido.suena('p-guarda', .7, 1.4); const v = this.en(p.x, p.y + 1.4, p.z); if (v) this.s.fx.chispas(v[0], v[1], 26, [COLOR[oro], '#fff'], 420, 7); } }
      if (this.junta && (this.reloj - (this.dicho || 0) > .45)) { this.dicho = this.reloj; this.dice(`+${corta(this.junta)}`, '#fff', 22); this.junta = 0; }
    }
    dice(t, c, tam = 28) { const v = this.en(this.p.x, this.p.y + 2.6, this.p.z); if (v) this.s.fx.texto(v[0] + azar(-30, 30) * this.px, v[1], t, c, tam * this.px, .9); }
    /** Todos los huevos cercanos salen volando a otra parte. */
    explota(x, z, r) { const S = this.s; S.sonido.suena('p-revienta', 1); S.fx.golpe(16); this.estalla(x, z, r > 10 ? 3.4 : 1.9); const v = this.en(x, alturaDe(x, z) + 1, z); if (v) { S.fx.chispas(v[0], v[1], 60, ['#fff7ea', '#ffc53d', '#ff7a2a'], 700, 9); S.fx.polvo(v[0], v[1], 14); S.fx.onda(v[0], v[1], 300 * this.px, '#ffe9b8'); } for (let i = 0; i < N; i++) if (this.E[i] === SUELO) { const a = this.X[i] - x, b = this.Z[i] - z, d = Math.hypot(a, b); if (d > r) continue; const f = azar(8, 19) / (d || 1); this.VX[i] = a * f + azar(-3, 3); this.VZ[i] = b * f + azar(-3, 3); this.VY[i] = azar(8, 14); this.E[i] = VUELA; } }
    /** Algo le dio al pollo: suelta parte de la canasta y pierde plumas. */
    golpea(parte, minimo, plumas, de, t) {
      const R = this.reloj, p = this.p; if (R < (this.hasta.libre || 0) || this.aSalvo()) return false; const n = Math.min(this.canasta, Math.max(minimo, Math.round(this.canasta * parte))); this.canasta -= n; this.riega(p.x, p.z, n, 7 + Math.min(5, n / 50)); this.plumas -= plumas; this.hasta.libre = R + 1.3; this.hasta.golpe = R + .6; this.brinca(); this.s.sonido.suena('p-cacareo', 1, 1.35); this.s.fx.golpe(10); this.pum('plumas', p.x, p.y + 1.5, p.z, 1.7, .75, { sube: 1.6, crece: .9 }); this.pum('choque', p.x, p.y + 1.3, p.z, 1.3, .28);
      const v = this.en(p.x, p.y + 1.3, p.z); if (v) this.s.fx.chispas(v[0], v[1], 24, ['#ffd23d', '#ff5a3d', '#fff7ea'], 460, 9); if (n) this.dice(`-${corta(n)}`, '#ff5a4d', 32); if (t) this.cartel(de ? recorta(de, 16) : '', t, '#ff8a6a');
      if (this.plumas <= 0) this.elimina(de); return true;
    }
    aSalvo() { return this.gana || !this.s.hoja.hidden || ['escudo', 'alas', 'gigante'].some(k => this.reloj < (this.hasta[k] || 0)); }
    elimina(de) { const p = this.p; if (this.aSalvo()) return; this.golpes++; this.riega(p.x, p.z, this.canasta, 11); this.canasta = 0; this.plumas = 5; this.pum('choque', p.x, p.y + 1.4, p.z, 2.6, .4); this.pum('plumas', p.x, p.y + 1.6, p.z, 2.8, 1.1, { sube: 1.5, crece: 1.1 }); this.hasta.caido = this.reloj + 3; this.hasta.libre = this.reloj + 7; this.s.sonido.suena('ko', .7); this.s.fx.golpe(22); this.cartel(de ? recorta(de, 16) : '', de ? 'eliminó al pollo' : '¡Eliminaron al pollo!', '#ff5a4d'); }
    vivir(dt, si) {
      const p = this.p, R = this.reloj, vel = this.v.velocidad, S = this.s.sonido, caido = si('caido');
      const va = (b, x, z, v) => { const a = x - b.x, c = z - b.z, d = Math.hypot(a, c) || 1; b.vx = a / d; b.vz = c / d; b.x += b.vx * v * dt; b.z += b.vz * v * dt; b.f += v * dt; return d; }, lejos = b => Math.hypot(b.x - p.x, b.z - p.z);
      for (const b of this.bichos) {
        b.t += dt; if (b.t < 0) continue;
        if ((b.k === 'jefe' && b.fase !== 'avisa' && !b.vencido || b.k === 'camion' || (b.k === 'perro' || b.k === 'zorro') && !b.come && !b.sienta && !b.cae) && (b.pisa = (b.pisa || 0) - dt) <= 0) { const g = b.k === 'jefe' ? b.fase === 'carga' ? 1.3 : .8 : b.k === 'camion' ? 1.1 : .42; b.pisa = b.fase === 'carga' ? .06 : .2; this.pum('polvo', b.x - (b.vx || b.dx || 0) * g, alturaDe(b.x, b.z) + g * .6, b.z - (b.vz || b.dz || 0) * g, g, .5, { sube: 1 }); }
        if (b.cae) continue;
        if (si('gigante') && (b.k === 'perro' || b.k === 'zorro' || b.k === 'topo' || b.k === 'canon') && !b.come && lejos(b) < 3.4) { b.t = b.dura; this.riega(b.x, b.z, b.lleva || 0, 6); b.lleva = 0; this.dice('¡Aplastado!', '#7dff8a'); this.pum('choque', b.x, alturaDe(b.x, b.z) + 1, b.z, 1.9, .35); this.pum('polvo', b.x, alturaDe(b.x, b.z) + .6, b.z, 1.8, .6); this.s.fx.golpe(8); S.suena('p-revienta', .6, 1.2); continue; }
        if (b.k === 'perro') {
          if (b.come > 0) { b.come -= dt; if (b.come <= 0) b.t = b.dura; continue; } if (caido) { b.sienta = true; continue; } b.sienta = false;
          const d = va(b, p.x, p.z, vel * (.86 + .06 * Math.sin(b.f * .3 + b.x))); for (const o of this.bichos) if (o !== b && o.k === 'perro' && !o.come) { const x = b.x - o.x, z = b.z - o.z, l = Math.hypot(x, z); if (l < 1.9 && l > .01) { b.x += x / l * dt * 5; b.z += z / l * dt * 5; } }
          if (d < 1.5 && this.golpea(.15, 5, 24, b.de)) { b.come = 2.4; S.suena('p-perro', .9, 1.1, 300); this.pum('garra', p.x, p.y + 1.3, p.z, 1.5, .35, { v: b.vx * this.m?.cam.R?.[0] < 0 }); }
        } else if (b.k === 'zorro') {
          if (!b.huye) { if (va(b, p.x, p.z, vel * 1.12) < 1.6 && !caido && !this.aSalvo()) { const n = Math.min(this.canasta, Math.max(12, Math.round(this.canasta * .2))); this.canasta -= n; b.lleva = n; b.huye = true; this.pum('garra', p.x, p.y + 1.2, p.z, 1.4, .35); b.dura = b.t + 11; S.suena('p-cacareo', 1, 1.3); this.cartel(recorta(b.de, 16), n ? `El zorro robó ${miles(n)}: ¡alcánzalo!` : 'El zorro no halló nada', '#ff8a6a'); } }
          else { const a = Math.atan2(b.x - p.x, b.z - p.z) + Math.sin(R * 1.3) * .7, x = b.x + Math.sin(a) * 9, z = b.z + Math.cos(a) * 9, r = Math.hypot(x, z), l = RADIO - 5; va(b, r > l ? x * l / r - z * .4 : x, r > l ? z * l / r + x * .4 : z, vel * .84); if (b.t > b.dura - 10 && lejos(b) < 2 && !caido) { const n = b.lleva; b.lleva = 0; this.canasta += n; b.cae = true; b.dura = b.t + 1.8; this.pum('choque', b.x, alturaDe(b.x, b.z) + 1.2, b.z, 1.8, .35); this.cartel('', n ? `¡Atrapaste al zorro! Recuperas ${miles(n)}` : '¡Atrapaste al zorro!', '#7dff8a'); S.suena('p-guarda', 1); } }
          if (b.t >= b.dura && b.lleva) { this.riega(b.x, b.z, b.lleva, 9); b.lleva = 0; }
        } else if (b.k === 'halcon') { if (b.t < 2.6) { b.x += (p.x - b.x) * Math.min(1, dt * 2.6); b.z += (p.z - b.z) * Math.min(1, dt * 2.6); } else if (b.t > 3.1 && !b.dio) { b.dio = true; S.suena('p-halcon', 1, 1.1); this.s.fx.golpe(9); this.pum('tierra', b.x, alturaDe(b.x, b.z) + 1.1, b.z, 1.9, .5); this.pum('polvo', b.x, alturaDe(b.x, b.z) + .7, b.z, 2, .7); if (lejos(b) < 2.3) this.golpea(.18, 8, 20, b.de, '¡Te cayó el halcón!'); } }
        else if (b.k === 'topo') {
          if (!b.salio) { b.salio = true; this.pum('tierra', b.x, alturaDe(b.x, b.z) + 1, b.z, 1.6, .55); }
          if (lejos(b) < 1.8 && b.t > .4 && b.t < b.dura - 1.5) { b.t = b.dura - 1.4; b.dado = true; this.pum('choque', b.x, alturaDe(b.x, b.z) + 1.5, b.z, 1.4, .35); this.plumas = Math.min(100, this.plumas + 15); this.dice('¡Fuera topo!', '#7dff8a'); }
          if (!b.dado && b.t > b.saca && b.t < b.dura - 1) { b.saca += 1.6; b.tira = R; this.pum('tierra', b.x, alturaDe(b.x, b.z) + 1.4, b.z, 1.4, .5); let n = 0; for (let i = 0; i < N && n < 45; i++) if (this.E[i] === SUELO && Math.hypot(this.X[i] - b.x, this.Z[i] - b.z) < 8) { const a = Math.random() * 6.283, d = azar(14, 48); this.VX[i] = (Math.sin(a) * d - this.X[i]) / 1.5; this.VZ[i] = (Math.cos(a) * d - this.Z[i]) / 1.5; this.VY[i] = 12; this.E[i] = VUELA; n++; } if (n) S.suena('p-huevo', .7, .6); }
        } else if (b.k === 'trampa') { if (b.t > .6 && lejos(b) < 1.4 && !si('avestruz') && this.golpea(.1, 4, 8, b.de, b.de ? 'te atrapó' : 'Caíste en una trampa')) { this.hasta.preso = R + 1.7; S.suena('p-trampa', 1); b.t = b.dura; this.pum('tierra', b.x, alturaDe(b.x, b.z) + .8, b.z, 1.2, .45); } }
        else if (b.k === 'bomba') { if (b.t >= b.dura && !b.dio) { b.dio = true; this.explota(b.x, b.z, b.r || 24); if (lejos(b) < (b.r ? 3.4 : 9)) this.golpea(.15, 5, 10, b.de); } }
        else if (b.k === 'canon') { if (b.t > b.tira && b.t < b.dura - 1) { b.tira += 1.7; b.ruge = R; S.suena('p-revienta', .7, .7); { const c = this.m && this.m.cam.R || [1, 0, 0], v = (p.x - b.x) * c[0] + (p.z - b.z) * c[2] < 0, l = v ? -1 : 1; this.pum('fuego', b.x + c[0] * 1.9 * l, alturaDe(b.x, b.z) + 2.9, b.z + c[2] * 1.9 * l, 1.5, .4, { v, giro: .5 * l }); this.pum('polvo', b.x, alturaDe(b.x, b.z) + .6, b.z, 1.4, .6); } this.bichos.push({ k: 'bala', x: p.x + Math.sin(p.r) * p.v * .6, z: p.z - Math.cos(p.r) * p.v * .6, ax: b.x, az: b.z, t: 0, dura: 1.15, de: b.de }); } }
        else if (b.k === 'bala') { if (b.t >= b.dura && !b.dio) { b.dio = true; const v = this.en(b.x, alturaDe(b.x, b.z) + .5, b.z); if (v) this.s.fx.chispas(v[0], v[1], 18, ['#a13dff', '#d9a0ff'], 420, 8); this.pum('moco', b.x, alturaDe(b.x, b.z) + .9, b.z, 1.7, .7, { crece: .25 }); this.pum('choque', b.x, alturaDe(b.x, b.z) + .8, b.z, 1.2, .22); S.suena('p-huevo', .8, .5); if (lejos(b) < 2.4) this.golpea(.1, 5, 10, b.de, '¡Huevazo podrido!'); } }
        else if (b.k === 'camion') { const k = b.t / b.dura; b.x = b.cx + b.dx * (k - .5) * 56; b.z = b.cz + b.dz * (k - .5) * 56; }
        else if (b.k === 'ayuda') {
          if ((b.piensa = (b.piensa || 0) - dt) <= 0) { b.piensa = .6; let mejor = 900; b.ira = null; for (let i = Math.floor(Math.random() * 3); i < N; i += 3) if (this.E[i] === SUELO && this.T[i] < 4) { const d = (this.X[i] - b.x) ** 2 + (this.Z[i] - b.z) ** 2; if (d < mejor) { mejor = d; b.ira = [this.X[i], this.Z[i]]; } } }
          const [x, z] = b.ira || [p.x, p.z]; if (va(b, x, z, vel * .95) < 1.3 && b.ira) { b.piensa = Math.min(b.piensa, .12); let n = 0; for (let i = 0; i < N; i++) if (this.E[i] === SUELO && n < 6 && this.T[i] < 4 && (this.X[i] - b.x) ** 2 + (this.Z[i] - b.z) ** 2 < 4) { const c = Math.min(6 - n, this.V[i]); n += c; if (!(this.V[i] -= c)) this.E[i] = LIBRE; } if (n) { b.piensa = .3; this.guardados += n; this.junta = (this.junta || 0) + n; S.suena('p-huevo', .4, 1.3, 60); } }
        }
        else if (b.k === 'viento') { const [x, z] = this.frente(7 + Math.cos(R * 2.4) * 2, Math.sin(R * 1.2) * 5); b.x = x; b.z = z; }
        else if (b.k === 'mandado') { const q = this.puesto(); va(b, q.x, q.z, vel * 1.5); }
        else if (b.k === 'amigo') { const x = p.x + Math.sin(this.yaw + 1.1) * 3.6, z = p.z - Math.cos(this.yaw + 1.1) * 3.6, d = Math.hypot(x - b.x, z - b.z); if (d > .4) va(b, x, z, Math.min(vel * 1.6, d * 4)); }
        else if (b.k === 'avion') { const k = b.t / b.dura; b.x = b.cx + b.dx * (k - .5) * 54; b.z = b.cz + b.dz * (k - .5) * 54; b.y = alturaDe(p.x, p.z) + (this.s.vista.vertical ? 6.2 : 4.8) + Math.sin(b.t * 2) * .3; b.sueltas = b.sueltas || 0; if (b.cajas && b.sueltas < 4 && k > .3 + b.sueltas * .12) { b.sueltas++; this.bichos.push({ k: 'caja', x: b.x, z: b.z, y: b.y - 1.5, t: 0, dura: 20, lleva: b.cajas, de: '' }); } }
        else if (b.k === 'caja') { b.y -= dt * 3.4; b.x += Math.sin(b.t * 2 + b.z) * dt; if (b.y < alturaDe(b.x, b.z) + .2) { this.riega(b.x, b.z, b.lleva, 6); b.lleva = 0; b.t = b.dura; S.suena('p-revienta', .5, 1.3); } }
        else if (b.k === 'jefe') {
          if (b.vencido) continue;
          b.ft -= dt; if (b.fase === 'camina') { if (!caido) va(b, p.x, p.z, vel * .66); if (b.ft <= 0) { b.fase = 'avisa'; b.ft = .95; this.pum('polvo', b.x, alturaDe(b.x, b.z) + .8, b.z, 1.6, .7); S.suena('p-gallo', .8, 1.15); } }
          else if (b.fase === 'avisa') { const a = p.x - b.x, c = p.z - b.z, d = Math.hypot(a, c) || 1; if (b.ft > .35) { b.dx = a / d; b.dz = c / d; b.vx = b.dx; b.vz = b.dz; } if (b.ft <= 0) { b.fase = 'carga'; b.ft = 1.15; } }
          else { b.x += b.dx * vel * 2 * dt; b.z += b.dz * vel * 2 * dt; b.f += vel * 3 * dt; if (b.ft <= 0) { b.fase = 'camina'; b.ft = azar(1.8, 3); this.pum('tierra', b.x, alturaDe(b.x, b.z) + 1.2, b.z, 2, .5); } }
          const r = Math.hypot(b.x, b.z), l = RADIO - 3; if (r > l) { b.x *= l / r; b.z *= l / r; }
          if (lejos(b) < 2.3 && !caido && R > (this.hasta.libre || 0)) { b.pica = R; if (b.fase === 'carga') this.elimina(b.de); else this.golpea(.2, 15, 34, b.de, '¡Picotazo del jefe!'); }
          if (b.t >= b.dura) { b.vencido = true; b.dura = b.t + 2.6; this.pum('choque', b.x, alturaDe(b.x, b.z) + 2, b.z, 3, .4); this.pum('plumas', b.x, alturaDe(b.x, b.z) + 2.4, b.z, 3, 1.1, { sube: 1.6 }); this.cartel('', '¡Venciste al jefe! Gigante y con imán', '#7dff8a'); for (const h of ['gigante', 'iman']) this.hasta[h] = Math.max(this.hasta[h] || 0, R) + 9; S.suena('derrumbe', .7); this.s.fx.golpe(16); }
        }
      }
      this.bichos = this.bichos.filter(b => b.t < b.dura);
    }

    // ---------- Dibujo ----------
    /** De un punto del campo a las medidas de la pantalla. */
    en(x, y, z) { if (!this.m || !this.m.cam.F) return null; const r = this.m.ver(x, y, z), v = this.s.vista; return r && [v.x + r[0] * v.ancho, v.y + r[1] * v.alto, r[2]]; }
    camaraYa() {
      const p = this.p, v = this.s.vista, si = k => this.reloj < (this.hasta[k] || 0), // Si algo pasa por encima, la cámara se aleja y levanta la vista: el pollo y lo que le cae caben juntos.
        arriba = this.bichos.some(b => b.t > 0 && (b.k === 'avion' || b.k === 'portal' || b.k === 'halcon' || b.k === 'caja' || b.k === 'bomba') && Math.hypot(b.x - p.x, b.z - p.z) < 42), alza = this.alza = mezcla(this.alza || 0, arriba ? 1 : this.mira2 ? .9 : 0, 1 - Math.exp(-tope(this.reloj - (this.antes || 0), 0, .1) * 2.6)),
        lejos = (v.vertical ? 8.8 : 7.8) + (si('avestruz') ? 2 : 0) + alza * 5.2, alto = (v.vertical ? 5.1 : 3.9) + (si('avestruz') ? .8 : 0) + alza * 1.6, t = this.s.fx.sacudida * .012, quieta = calma.matches ? 0 : t, dt = tope(this.reloj - (this.antes || 0), 0, .1), c = this.talla || 1; this.antes = this.reloj;
      this.cy = mezcla(this.cy == null ? p.y : this.cy, p.y + (this.alto || 0) * .7, 1 - Math.exp(-dt * 7)); const e = 1 + (c - 1) * .42, x = p.x - Math.sin(this.yaw) * lejos * e, z = p.z + Math.cos(this.yaw) * lejos * e, y = Math.max(this.cy + alto * e, alturaDe(x, z) + 1.6);
      this.m.mirar([x + azar(-quieta, quieta), y + azar(-quieta, quieta), z], this.yaw, v.vertical ? .26 - alza * .15 : .21 - alza * .17, v.vertical ? 1.24 : .95);
    }
    /** Hacia dónde mira un bicho visto desde la cámara: de espalda, de frente o de lado. */
    cara(b) { const F = this.m.cam.F, R = this.m.cam.R, f = b.vx * F[0] + b.vz * F[2], r = b.vx * R[0] + b.vz * R[2]; return { lado: Math.abs(r) > .5, v: r < 0, espalda: f > 0 }; }
    pintarMundo() {
      const m = this.m, p = this.p, R = this.reloj, si = k => R < (this.hasta[k] || 0), y = alturaDe, som = (x, z, w, a = .36, h) => { m.plano(null, x, z, w, w * .7, 0, 0, 0, a, h); if (w > 1.4 && Math.abs(x - m.cam.ojo[0]) + Math.abs(z - m.cam.ojo[2]) < 60) m.plano(null, x + w * .42, z + w * .3, w * 1.5, w * .8, 0, 0, 0, a * .55, h); }; this.camaraYa();
      const cx = m.cam.ojo[0], cz = m.cam.ojo[2], bx = m.cam.F[0], bz = m.cam.F[2];
      for (const q of this.quieto) { const d = (q.x - cx) * bx + (q.z - cz) * bz; if (d < -2 || d > 98) continue; m.pon('m', q.k, q.x, q.y, q.z, q.e, q.v, 0, tope((d - 2.5) / 6, .12, 1)); if (Math.abs(q.x - cx) + Math.abs(q.z - cz) < 50) som(q.x, q.z, q.e * 1.6, .3); }
      for (const q of this.matas) { const a = q.x - cx, b = q.z - cz, d = a * a + b * b; if (d > 1150 || d < 9 || a * bx + b * bz < 0) continue; m.pon('m', q.k, q.x, q.y, q.z, q.e, q.v, Math.sin(R * 1.7 + q.f) * .07, Math.min(1, (1150 - d) / 450)); }
      for (const q of PUESTOS) { m.pon('m', 'casa' + this.mundo, q.x, y(q.x, q.z) - .3, q.z, q.e); som(q.x, q.z, q.e * 2.3, .4); m.plano(null, q.x, q.z, q.cerca * 2.1, q.cerca * 2.1, 1, .78, .24, .16 + .06 * Math.sin(R * 3)); }
      // Huevos.
      const { X, Y, Z, E, T, V, A } = this;
      for (let i = 0; i < N; i++) { const e = E[i]; if (!e) continue; const a = X[i] - cx, b = Z[i] - cz, d = a * bx + b * bz; if (d < 3.2 || d > 80) continue; const t = T[i], w = V[i], nido = !t && w >= NIDO, s = nido ? .5 + Math.min(.3, w / 300) : (t ? .66 : .5) * (w > 1 && t < 4 ? 1.3 : 1); if (d < 24) som(X[i], Z[i], s * 1.25, e === SUELO ? .4 : .2); m.pon('p', nido ? 'nido' : 'h' + t, X[i], Y[i] + (t && t < 4 && e === SUELO ? .12 + Math.sin(R * 3 + i) * .1 : e === VUELA ? s * .95 : -.05), Z[i], s, false, e === VUELA ? nido ? Math.sin(A[i] * 5 + i) * .4 : A[i] * 6 + i : 0, Math.min(1, (d - 3.2) / 2.5), 1, 1, 1, 1, e === VUELA); }
      for (const b of this.bichos) this.pintarBicho(b, m, som, R);
      // El pollo.
      const caido = si('caido'), rel = giroA(this.yaw, p.r), lado = Math.abs(rel) > .62 && p.v > .5, monta = si('avestruz') && !caido, et = this.plumas > 62 ? '' : this.plumas > 30 ? 'm' : 'p', anda = p.v > .8, l = PATAS[et + (lado || monta ? 'l' : 'e')];
      let k = anda ? l[Math.floor(p.paso) % l.length] : l[1], v = (lado || monta) && rel < 0, giro = 0, est = anda ? 1 + Math.sin(p.paso * 3.14) * .035 : 1 + Math.sin(R * 3) * .02, h = this.salto + (anda ? Math.abs(Math.sin(p.paso * 1.57)) * .14 : 0);
      if (this.gana || si('salta') && !et) { k = 'gana'; if (this.gana) h = Math.abs(Math.sin(R * 6)) * .8; } if (si('golpe') && !et) k = 'golpe'; else if (si('pone') && !anda && !et) k = 'pone';
      if (caido) { giro = Math.min(1.45, (this.hasta.caido - 3 + 3 - R > 0 ? (3 - (this.hasta.caido - R)) * 6 : 0)); if (!et) k = 'golpe'; } else if (!lado && !monta) giro = tope(-rel, -.5, .5) * .25;
      const T_ = this.talla || 1, vuela = (this.alto || 0) > .3 && !caido; if (vuela && !monta) { k = 'vuela'; h = this.alto + Math.sin(R * 9) * .14; est = 1 + Math.sin(R * 18) * .07; v = false; giro = tope(-rel, -.5, .5) * .4; }
      if (si('escudo')) m.plano(null, p.x, p.z, 5 * T_, 5 * T_, 1, .8, .2, .34 + .12 * Math.sin(R * 6));
      if (monta) { const f = lado ? rel < 0 : Math.sin(R) < -2; m.pon('b', anda ? 'av' + (1 + Math.floor(p.paso * .55) % 2) : 'av2', p.x, p.y + Math.abs(Math.sin(p.paso * 1.2)) * .25, p.z, 1.45, f, Math.sin(p.paso * 1.2) * .05); m.pon('p', k, p.x - m.cam.F[0] * .05, p.y + 1.45 + Math.abs(Math.sin(p.paso * 1.2)) * .3, p.z - m.cam.F[2] * .05, .8, f); som(p.x, p.z, 3, .4); }
      else { const libre = R < (this.hasta.libre || 0) && !caido && Math.sin(R * 26) > 0; m.pon('p', k, p.x, p.y + h - (this.lento ? .25 : .03), p.z, 1.02 * T_, v, giro, libre ? .55 : 1, est); som(p.x, p.z, Math.max(1, 1.9 - h * .3) * T_, .42); }
      if (si('escudo') && !caido) { const a = R * 3; m.pon('p', 'escudo', p.x + Math.cos(a) * 1.7 * T_, p.y + 1 + (vuela ? this.alto : 0), p.z + Math.sin(a) * 1.7 * T_, .62, false, 0, .95); }
      if (si('iman')) m.plano(null, p.x, p.z, 22, 22, .35, 1, .55, .1 + .06 * Math.sin(R * 8));
      for (const h of this.humo) {
        // Pegado a la cámara taparía la pantalla: ahí se desvanece.
        const cerca = tope(((h.x - cx) * bx + (h.z - cz) * bz - 3.5) / 4, 0, 1); if (!cerca) continue;
        const q = h.t / h.dura; if (h.k !== 'x') { m.pon('b', h.k, h.x, h.y, h.z, h.e * .92 * (h.k === 'fuego' || h.k === 'garra' ? .8 + .3 * Math.min(1, q * 5) : 1 - h.crece * .6 + h.crece * Math.sqrt(q)), h.v, h.giro, cerca * Math.min(1, (1 - q) * 2.2), 1, 1, 1, 1, true); continue; }
        const f = q < .1 ? 0 : q < .34 ? 1 : q < .66 ? 2 : 3, a = [0, .1, .34, .66, 1], l = (q - a[f]) / (a[f + 1] - a[f]); m.pon('b', 'x' + (f + 1), h.x, h.y, h.z, h.e * [1.3 + l, 1.2 + l * .7, 1.9 + l * .35, 2.1 + l * .5][f] * .8, false, 0, cerca * (f === 3 ? .9 * (1 - l) : 1), 1, 1, 1, 1, true);
      }
      m.dibujar();
    }
    pintarBicho(b, m, som, R) {
      if (b.t < 0) return; const y = alturaDe(b.x, b.z), nace = Math.min(1, b.t * 3), va = Math.min(1, (b.dura - b.t) * 2.5), al = Math.min(nace, va);
      if (b.k === 'perro') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }), n = Math.floor(b.f * .9), k = b.come > 0 ? 'dplumas' : b.sienta ? 'dduerme' : c.lado ? ['d1', 'd2', 'd3'][n % 3] : c.espalda ? ['de1', 'de2'][n % 2] : ['df1', 'df2', 'df3'][n % 3]; m.pon('p', k, b.x, y + (b.come > 0 || b.sienta ? 0 : Math.abs(Math.sin(b.f * 1.4)) * .3), b.z, .95, c.lado && c.v, 0, al); som(b.x, b.z, 1.9); }
      else if (b.k === 'zorro') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }); const salta = !b.huye && Math.hypot(b.x - this.p.x, b.z - this.p.z) < 4.5, n = Math.floor(b.f * .45) % 2; if (b.cae) m.pon('b', 'z3', b.x, y - .05, b.z, 1.15, c.v, Math.sin(R * 9) * .04, va); else m.pon(salta || n ? 'b' : 'p', salta ? 'z2' : n ? 'z1' : 'zorro', b.x, y + (salta ? .5 : Math.abs(Math.sin(b.f * 1.41)) * .4), b.z, 1.15, c.v, Math.sin(b.f * 1.41) * .07, al, 1 + Math.sin(b.f * 2.8) * .04); som(b.x, b.z, 2); }
      else if (b.k === 'halcon') { const cae = tope((b.t - 2.6) / .5, 0, 1), sube = Math.max(0, b.t - 3.1), h = cae < 1 ? mezcla((this.s.vista.vertical ? 8.2 : 6) + Math.sin(R * 3) * .6, .2, cae * cae) : .6 + sube * 12; som(b.x, b.z, 2.2 + cae * 2.2, .62); m.plano(null, b.x, b.z, 4.6, 4.6, .8, .1, .1, .16 + .12 * Math.sin(R * 14)); const k = cae > 0 && cae < 1 ? 'k2' : cae === 1 && sube < .35 ? 'k3' : Math.sin(R * 11) > 0 ? 'k1' : 'k3'; m.pon('b', k, b.x + (cae < 1 ? Math.cos(R * 2.6) * 2.5 * (1 - cae) : sube * 6), y + h, b.z, 1.6, cae < 1 && Math.sin(R * 2.6) > 0, cae > 0 ? 0 : Math.sin(R * 5) * .1, nace, k === 'k2' ? 1.18 : 1 + Math.sin(R * 11) * .05); }
      else if (b.k === 'topo') { const s = Math.min(1, b.t * 3, (b.dura - b.t) * 3); const tira = R - (b.tira || -9) < .55; m.pon(b.dado || tira ? 'b' : 'p', b.dado ? 't2' : tira ? 't1' : 'topo', b.x, y - .1, b.z, 1.05, false, Math.sin(R * 14) * .03, 1, Math.max(.05, s) * (tira ? 1 + .12 * Math.sin((R - b.tira) * 5.7) : 1)); som(b.x, b.z, 2.4 * s, .3); }
      else if (b.k === 'lodo') m.plano('lodo', b.x, b.z, 5.6 * Math.min(1, b.t * 2.5), 5.2 * Math.min(1, b.t * 2.5), 1, 1, 1, va);
      else if (b.k === 'trampa') { m.pon('p', b.d, b.x, y - .1, b.z, .85 * nace, false, 0, va); som(b.x, b.z, 1.8, .3); }
      else if (b.k === 'bomba') { const s = 1 + Math.sin(b.t * b.t * 26) * .13; m.pon('p', 'h5', b.x, y + Math.max(0, 1.2 - b.t * 2) * 8, b.z, (b.r ? 1.1 : 1.6) * s); som(b.x, b.z, 2.6, .5); m.pon('b', 'x1', b.x + .35, y + Math.max(0, 1.2 - b.t * 2) * 8 + (b.r ? 2.2 : 3.2) * s, b.z, .5 + .25 * Math.sin(R * 40), false, R * 9, 1, 1, 1, 1, 1, true); m.plano(null, b.x, b.z, b.r ? 7 : 18, b.r ? 7 : 18, 1, .2, .1, .1 + .1 * Math.sin(R * 20)); }
      else if (b.k === 'canon') { const g = Math.max(0, 1 - (R - (b.ruge || -9)) * 4), v = (p => p.x * m.cam.R[0] + p.z * m.cam.R[2] < 0)({ x: this.p.x - b.x, z: this.p.z - b.z }); m.pon('p', 'canon', b.x, y - .1, b.z, 1.5 * al * (1 + g * .12), v, g * .12 * (v ? 1 : -1)); som(b.x, b.z, 3.4); }
      else if (b.k === 'bala') { const k = b.t / b.dura, x = mezcla(b.ax, b.x, k), z = mezcla(b.az, b.z, k); m.plano(null, b.x, b.z, 5, 5, .7, .2, 1, .25 + .25 * k); for (let j = 1; j < 5; j++) { const q = Math.max(0, k - j * .035), X = mezcla(b.ax, b.x, q), Z = mezcla(b.az, b.z, q); m.pon('b', 'x4', X, alturaDe(X, Z) + 1.5 + Math.sin(q * 3.14) * 7, Z, .55 - j * .07, false, j, .55 - j * .1, 1, 1, 1, 1, true); } m.pon('p', 'h4', x, alturaDe(x, z) + 1.5 + Math.sin(k * 3.14) * 7, z, .95, false, R * 9, 1, 1, 1, 1, 1, true); }
      else if (b.k === 'camion') { const v = b.dx * m.cam.R[0] + b.dz * m.cam.R[2] < 0; m.pon('p', 'camion', b.x, y + Math.abs(Math.sin(R * 11)) * .1, b.z, 2.7, v, Math.sin(R * 9) * .02, al); som(b.x, b.z, 7, .4); }
      else if (b.k === 'espanta') { const s = Math.min(1, b.t * 4); m.pon('p', 'espanta', b.x, y, b.z, 3 * s, false, Math.sin(R * 5) * .07, al); som(b.x, b.z, 1.8); }
      else if (b.k === 'mandado') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }); m.pon('p', 'mandado', b.x, y + Math.abs(Math.sin(b.f * 1.57)) * .5, b.z, 1.9, c.v, Math.sin(b.f * 1.57) * .1, al); som(b.x, b.z, 1.8); }
      else if (b.k === 'viento') { m.pon('p', 'viento', b.x, y, b.z, 4.6 + Math.sin(R * 7) * .25, Math.sin(R * 11) > 0, Math.sin(R * 6) * .1, al * .85); som(b.x, b.z, 2.2); }
      else if (b.k === 'amigo') { m.pon('p', 'amigo', b.x, y + Math.abs(Math.sin(b.f * 1.2)) * .35, b.z, 3.5 * Math.min(1, b.t * 3), (b.vx || 0) < 0, Math.sin(b.f * 1.2) * .06, al); som(b.x, b.z, 2.4); }
      else if (b.k === 'ayuda') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }); m.pon('b', 'ga' + (1 + Math.floor(b.f * .5) % 2), b.x, y + Math.abs(Math.sin(b.f * 1.57)) * .4, b.z, .95, c.v, Math.sin(b.f * 1.57) * .08, al); som(b.x, b.z, 1.5); }
      else if (b.k === 'nido') { m.pon('p', 'nido', b.x, y - .1, b.z, 1.3 * al, false, Math.sin(R * 22) * .03, 1, 1 + Math.sin(R * 18) * .05); som(b.x, b.z, 3); }
      else if (b.k === 'avion') { const v = b.dx * m.cam.R[0] + b.dz * m.cam.R[2] < 0; m.pon('p', 'avion', b.x, b.y, b.z, 2.8, v, Math.sin(R * 3) * .04 * (v ? -1 : 1)); som(b.x, b.z, 7, .2); }
      else if (b.k === 'caja') { m.pon('p', 'caja', b.x, b.y, b.z, 1.4, false, Math.sin(R * 2.4 + b.z) * .12); som(b.x, b.z, 1.8, .3); }
      else if (b.k === 'portal') { const s = Math.min(1, b.t * 1.4) * va; m.plano(null, b.x, b.z, 16 * s, 16 * s, 1, .35, .7, .3); m.pon('p', 'portal', b.x, b.y, b.z, 4.6 * s, false, R * .5, 1, 1, 1, 1, 1, true); }
      else if (b.k === 'jefe') { const c = this.cara({ vx: b.vx || 0, vz: b.vz || 1 }), avisa = b.fase === 'avisa'; som(b.x, b.z, 4.2, .5); if (avisa) { for (let k = 1; k < 9; k++) m.plano(null, b.x + b.dx * k * 2.6, b.z + b.dz * k * 2.6, 3.2, 3.2, 1, .1, .05, .35 + .25 * Math.sin(R * 22)); } const r = avisa && Math.sin(R * 22) > 0 ? .55 : 1; const carga = b.fase === 'carga', pica = R - (b.pica || -9) < .45 && !carga, l = c.v ? -1 : 1, k = b.vencido ? 'g6' : pica ? 'g5' : carga ? 'g4' : avisa ? 'g3' : Math.floor(b.f * .32) % 2 ? 'g1' : 'g2', quieto = b.vencido || avisa || pica; m.pon('b', k, b.x + (avisa ? Math.sin(R * 60) * .06 : 0), y - .05 + (quieto ? 0 : Math.abs(Math.sin(b.f * 1)) * (carga ? .25 : .5)), b.z, 2.3 * (avisa ? 1.06 : 1), c.v, quieto ? 0 : Math.sin(b.f * 1) * .06 * l, b.vencido ? va : al, avisa ? 1 + Math.sin(R * 20) * .04 : 1, 1, r, r); if (carga) for (let j = 1; j < 4; j++) m.pon('b', 'g4', b.x - b.dx * j * 1.5, y, b.z - b.dz * j * 1.5, 2.3, c.v, 0, .28 - j * .07, 1, 1, .4, .3); }
    }
    pinta(g) {
      const v = this.s.vista, u = this.px, R = this.reloj, t = this.tema;
      if (!this.m) { g.fillStyle = '#1c0f12'; g.fillRect(v.x, v.y, v.ancho, v.alto); rotulo(g, 'No se pudo dibujar el campo', v.x + v.ancho / 2, v.y + v.alto / 2, 20 * u); rotulo(g, Mundo.falla || 'Sin 3D en este visor', v.x + v.ancho / 2, v.y + v.alto / 2 + 26 * u, 11 * u); return; }
      if (!this.m.listo) { g.fillStyle = '#1c0f12'; g.fillRect(v.x, v.y, v.ancho, v.alto); rotulo(g, 'Preparando el campo…', v.x + v.ancho / 2, v.y + v.alto / 2, 24 * u, '#ffc53d'); return; }
      this.pintarMundo();
      // Polen, brasas, nieve o luciérnagas.
      const [c, n, sube] = t.chispa; g.fillStyle = c; for (let i = 0; i < n; i++) { const y = ((i * 173.3 - R * sube * (1 + i % 3 * .4)) % v.alto + v.alto) % v.alto, x = ((i * 251.7 + Math.sin(R * .8 + i) * 50 - this.yaw * 420) % v.ancho + v.ancho) % v.ancho; g.globalAlpha = .3 + .4 * Math.abs(Math.sin(R * 2 + i)); g.beginPath(); g.arc(v.x + x, v.y + y, (1 + i % 3 * .7) * u, 0, 7); g.fill(); } g.globalAlpha = 1;
      this.flecha(g, u); this.nombres(g, u);
    }
    /** Hacia dónde queda la casa cuando ya llevas huevos. */
    flecha(g, u) {
      const p = this.p, casa = this.canasta && (this.canasta >= 200 || !this.campo), q_ = this.cercano, H = casa ? this.puesto() : this.quedan <= 15 && q_ ? { x: q_[0], z: q_[1] } : null; if (!H || this.gana) return; const d = Math.hypot(H.x - p.x, H.z - p.z); if (d < (casa ? 14 : 5)) return; const a = (H.x - p.x) / d, b = (H.z - p.z) / d, q = this.en(p.x + a * 5, p.y + .3, p.z + b * 5), o = this.en(p.x + a * 4, p.y + .3, p.z + b * 4); if (!q || !o) return;
      const r = Math.atan2(q[1] - o[1], q[0] - o[0]), s = 11 * u; g.save(); g.translate(q[0], q[1]); g.rotate(r); g.beginPath(); g.moveTo(s * 1.5, 0); g.lineTo(-s, -s); g.lineTo(-s * .4, 0); g.lineTo(-s, s); g.closePath(); g.lineWidth = 4 * u; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,6,8,.85)'; g.stroke(); g.fillStyle = casa ? '#ffc53d' : '#fff7ea'; g.fill(); g.restore();
    }
    nombres(g, u) {
      const L = new Letreros(), p = this.p, y = alturaDe, dice = (x, h, z, t, tam, c) => { const q = this.en(x, h, z); if (!q || q[2] > 48) return; const e = tope(16 / q[2], .55, 1.15) * tam * u; if (L.cabe(q[0], q[1], t.length * e * .56, e * 1.2)) rotulo(g, t, q[0], q[1], e, c); };
      const q = this.en(p.x, p.y + (this.reloj < (this.hasta.avestruz || 0) ? 4.6 : 2.55 * (this.talla || 1) + (this.alto || 0)), p.z); if (q && this.canasta && !this.gana) { L.cabe(q[0], q[1], 120 * u, 30 * u); 
        // La canasta no tiene tope: cuanto más lleva, más grande y más rojo el número, porque más bota si lo golpean.
        const n = this.canasta; rotulo(g, corta(n), q[0], q[1], (24 + Math.min(12, n / 80)) * u, n >= 1000 ? '#ff7a5a' : n >= 300 ? '#ffc53d' : '#fff7ea'); }
      const ALTO = { perro: 2.2, zorro: 2.5, halcon: 3, topo: 2, lodo: .8, trampa: 1.7, bomba: 4, canon: 4, bala: -9, camion: 5.2, ayuda: 2.3, espanta: 3.4, mandado: 2.6, viento: 5, amigo: 4, nido: 3, avion: 0, portal: 0, jefe: 5.4 };
      for (const b of this.bichos) { if (!b.de || b.t < 0) continue; const alto = b.k === 'avion' ? b.y - .7 : b.k === 'portal' ? b.y - 5.4 : y(b.x, b.z) + ALTO[b.k]; dice(b.x, alto, b.z, recorta(b.de, 14), b.k === 'portal' || b.k === 'avion' || b.k === 'jefe' || b.k === 'camion' ? 26 : 17, b.k === 'camion' || /^(ayuda|espanta|mandado|viento|amigo)$/.test(b.k) || b.k === 'nido' || b.k === 'portal' || b.k === 'avion' ? '#ffc53d' : '#ff9d80'); }
      // Cuántos trae cada nido, en los que están cerca.
      let van = 0; for (let i = 0; i < N && van < 14; i++) if (this.E[i] === SUELO && this.T[i] < 1 && this.V[i] >= NIDO && Math.abs(this.X[i] - p.x) + Math.abs(this.Z[i] - p.z) < 15) { van++; dice(this.X[i], p.y + 1.5, this.Z[i], corta(this.V[i]), 16, '#fff7ea'); }
      // Los héroes esperan fuera de su casa.
      if (Math.hypot(p.x - CASA.x, p.z - CASA.z) < 34) (this.podio && R0(this) < 1 ? this.podio : (this.podioDe = this.reloj, this.podio = this.heroes())).forEach((h, i) => { if (!h) return; const x = CASA.x + [-8.2, -11.4, -14.4, 8.2, 11.4][i], z = CASA.z + 3, c = this.en(x, y(x, z) + 2.4, z); if (c) this.retrato(g, h.q, c[0], c[1], tope(15 / c[2], .4, 1.4) * 24 * u, i < 3 ? '#ffc53d' : '#ff8ad0', h.t); });
    }
    retrato(g, q, x, y, r, c, t) {
      const f = q.foto && imagen(q.foto); g.beginPath(); g.arc(x, y, r * 1.14, 0, 7); g.fillStyle = c; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#2a1216'; g.fill();
      if (f && f.lista) { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(f, x - r, y - r, r * 2, r * 2); g.restore(); } else rotulo(g, [...q.nombre][0].toUpperCase(), x, y, r * 1.1, c);
      if (r > 11 * this.px) { rotulo(g, recorta(q.nombre, 10), x, y + r * 1.75, r * .62, '#fff7ea'); rotulo(g, t, x, y + r * 2.5, r * .5, c); }
    }
    encima(g) {
      const v = this.s.vista, u = this.px, k = this.carteles[0], R = this.reloj; if (!this.m || !this.m.listo) return;
      const noche = tope((this.hasta.noche || 0) - R, 0, 1) * .93; if (noche > 0) { const q = this.en(this.p.x, this.p.y + 1, this.p.z) || [v.x + v.ancho / 2, v.y + v.alto * .6], l = g.createRadialGradient(q[0], q[1], 60 * u, q[0], q[1], 210 * u); l.addColorStop(0, 'rgba(6,8,26,0)'); l.addColorStop(1, `rgba(6,8,26,${noche})`); g.fillStyle = l; g.fillRect(v.x - 9, v.y - 9, v.ancho + 18, v.alto + 18); }
      const van = [['mareo', 'Al revés', '#ff8a6a'], ['escudo', 'Escudo', '#7dff8a'], ['alas', 'Volando', '#7dff8a'], ['gigante', 'Gigante', '#7dff8a'], ['iman', 'Imán', '#7dff8a'], ['avestruz', 'Avestruz', '#7dff8a'], ['noche', 'Noche', '#ff8a6a'], ['maiz', 'Maíz', '#7dff8a'], ['brisa', 'Brisa', '#7dff8a'], ['viento', 'Remolino', '#7dff8a']].filter(x => R < (this.hasta[x[0]] || 0)); van.forEach(([k, t, c], i) => rotulo(g, `${t} ${Math.ceil(this.hasta[k] - R)}`, v.x + v.ancho - (this.largo < 500 ? 134 : 62) * u, v.y + ((this.largo < 500 ? 100 : 424) + i * 24) * u, 17 * u, c));
      if (this.reloj < (this.hasta.preso || 0)) rotulo(g, '¡Atrapado!', v.x + v.ancho / 2, v.y + v.alto * .7, 26 * u, '#ff8a6a');
      const U = this.largo < 500 ? u * .72 : u; const D = k && k.i && MundoPollo.LAMINAS.p[k.i]; if (D && MundoPollo.gente && MundoPollo.gente.complete) { const y = v.y + v.alto * (v.vertical ? .27 : .34) - (k.quien ? 56 : 24) * U, e = Math.min(74 / D[3], 96 / D[2]) * U * (.6 + .4 * Math.min(1, k.v * 6)); g.globalAlpha = tope(Math.min((2.8 - k.v) * 3, k.v * 8), 0, 1); g.drawImage(MundoPollo.gente, D[0], D[1], D[2], D[3], v.x + v.ancho / 2 - D[2] * e / 2, y - D[3] * e, D[2] * e, D[3] * e); g.globalAlpha = 1; }
      if (k) { const y = v.y + v.alto * (v.vertical ? .27 : .34), e = Math.min(1, k.v * 6), s = (.6 + .4 * e) * U, cabe = (t, m) => Math.min(m, (v.ancho / U - (v.vertical ? 172 : 200)) / (t.length * .52)); g.globalAlpha = Math.min(1, (2.8 - k.v) * 3, k.v * 8); if (k.quien) rotulo(g, k.quien, v.x + v.ancho / 2, y - 34 * U, cabe(k.quien, 34) * s, '#fff7ea'); rotulo(g, k.t, v.x + v.ancho / 2, y, cabe(k.t, 28) * s, k.c); g.globalAlpha = 1; }
      this.avisos(g, v, u); this.mapa(g, v, u, R);
      if (this.toque) { const w = this.ancho, t = this.toque, X = a => v.x + a / w * v.ancho, Y = b => v.y + b / this.largo * v.alto; g.globalAlpha = .4; g.fillStyle = '#0e0709'; g.beginPath(); g.arc(X(t.x), Y(t.y), 58 * u, 0, 7); g.fill(); g.lineWidth = 3 * u; g.strokeStyle = '#ffc53d'; g.stroke(); g.globalAlpha = .85; g.fillStyle = '#ffc53d'; g.beginPath(); g.arc(X(t.x) + this.palanca.x * 58 * u, Y(t.y) - this.palanca.y * 58 * u, 22 * u, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (this.velo > .01) { g.globalAlpha = this.velo; g.fillStyle = '#0e0709'; g.fillRect(v.x - 9, v.y - 9, v.ancho + 18, v.alto + 18); g.globalAlpha = 1; }
    }
    /** Lo que viene y no se ve: una medalla en el borde de la pantalla dice qué es y por dónde. */
    avisos(g, v, u) {
      const p = this.p, i = MundoPollo.gente, CARA = { perro: 'df1', zorro: 'zorro', jefe: 'gallo', canon: 'canon', halcon: 'halcon', avion: 'avion', portal: 'portal', camion: 'camion' }; if (!i || !i.complete || this.gana) return;
      const l = []; for (const b of this.bichos) { const k = CARA[b.k]; if (!k || b.t < 0 || b.cae || b.vencido || b.sienta || b.come > 0) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d > 60) continue; const y = b.y || alturaDe(b.x, b.z) + (b.k === 'halcon' && b.t < 2.6 ? 6 : 1.5), q = this.m.ver(b.x, y, b.z); if (q && q[0] > .03 && q[0] < .97 && q[1] > .02 && q[1] < 1) continue; l.push({ b, k, d, q }); }
      l.sort((a, b) => a.d - b.d); const van = { i: 0, d: 0, a: 0 };
      for (const { b, k, q } of l.slice(0, 4)) {
        const rel = giroA(this.yaw, Math.atan2(b.x - p.x, p.z - b.z)), alto = q && q[1] <= .02 && q[0] > 0 && q[0] < 1, lado = alto ? 'a' : rel < 0 ? 'i' : 'd', r = 19 * u, n = van[lado]++;
        const x = alto ? v.x + tope(q[0], .2, .75) * v.ancho + n * r * 2.4 : lado === 'i' ? v.x + r + (this.largo < 500 ? 82 : 9) * u : v.x + v.ancho - r - (this.largo < 500 ? 82 : 9) * u, y = alto ? v.y + r + (this.largo < 500 ? 78 : 108) * u : v.y + v.alto * (this.largo < 500 ? Math.abs(rel) > 2 ? .6 : .46 : Math.abs(rel) > 2 ? .64 : .54) + n * r * 2.5, a = alto ? -1.571 : lado === 'i' ? 3.1416 : 0, malo = !['avion', 'portal', 'camion'].includes(b.k), c = malo ? '#ff5a4d' : '#ffc53d', o = MundoPollo.LAMINAS.p[k], e = Math.min(r * 1.5 / o[2], r * 1.5 / o[3]), late = 1 + (malo ? .08 * Math.sin(this.reloj * 12) : 0);
        g.save(); g.translate(x, y); g.scale(late, late); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = 'rgba(14,7,9,.82)'; g.fill(); g.lineWidth = 2.5 * u; g.strokeStyle = c; g.stroke(); g.drawImage(i, o[0], o[1], o[2], o[3], -o[2] * e / 2, -o[3] * e / 2, o[2] * e, o[3] * e); g.rotate(a); g.beginPath(); g.moveTo(r + 8 * u, 0); g.lineTo(r + 1 * u, -6 * u); g.lineTo(r + 1 * u, 6 * u); g.closePath(); g.fillStyle = c; g.fill(); g.restore();
      }
    }
    /** El radar: el mapa del mundo, los huevos y quien te persigue. Con el evento del radar se ve grande. */
    mapa(g, v, u, R) {
      const gr = R < (this.hasta.iman || 0), r = Math.min(gr ? 66 : 46, this.largo * .145) * u, x = v.x + (v.vertical ? 14 : 84) * u + r, y = v.y + v.alto - (v.vertical ? this.alMapa || 64 : 60) * u - r, i = imagen(`${this.s.ruta}arte/pollo-${this.tema.clave}.webp`), a = (X, Z) => [x + X / RADIO * r * .94, y + Z / RADIO * r * .94];
      if (!this.puntos || R - this.puntos.cuando > .35 || R < this.puntos.cuando) { const c = this.puntos || nodo('canvas'); c.width = c.height = 128; c.cuando = R; const q = c.getContext('2d'); for (let k = 0; k < N; k++) if (this.E[k] === SUELO && (this.T[k] < 4 || gr)) { q.fillStyle = COLOR[this.T[k]]; const s = this.T[k] ? 5 : 2.4; q.fillRect(64 + this.X[k] / RADIO * 60 - s / 2, 64 + this.Z[k] / RADIO * 60 - s / 2, s, s); } this.puntos = c; }
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#0e0709'; g.fill(); g.save(); g.clip(); if (i.lista) { g.globalAlpha = .8; g.drawImage(i, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; } g.drawImage(this.puntos, x - r, y - r, r * 2, r * 2); g.restore(); g.lineWidth = 3 * u; g.strokeStyle = gr ? '#7dff8a' : '#ffc53d'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
      for (const q of PUESTOS) { const [X, Y] = a(q.x, q.z); g.fillStyle = '#2a1216'; g.fillRect(X - 5 * u, Y - 5 * u, 10 * u, 10 * u); g.fillStyle = '#7dff8a'; g.fillRect(X - 3.4 * u, Y - 3.4 * u, 6.8 * u, 6.8 * u); }
      for (const b of this.bichos) if (['perro', 'zorro', 'jefe', 'canon'].includes(b.k)) { const [X, Y] = a(b.x, b.z); g.fillStyle = '#ff3d3d'; g.beginPath(); g.arc(X, Y, 3.4 * u, 0, 7); g.fill(); }
      const [X, Y] = a(this.p.x, this.p.z); g.translate(X, Y); g.rotate(this.p.r); g.beginPath(); g.moveTo(0, -8 * u); g.lineTo(5.5 * u, 6 * u); g.lineTo(-5.5 * u, 6 * u); g.closePath(); g.lineWidth = 2.5 * u; g.strokeStyle = '#2a1216'; g.stroke(); g.fillStyle = '#ffe14a'; g.fill(); g.restore();
    }
    pintarBarra() {
      const b = this.barra, f = this.gana ? 0 : (this.campo || 0) + this.canasta, t = `${this.mundo}|${f}|${this.canasta}|${this.guardados}|${this.campo}`; if (t === this.barraYa) return; this.barraYa = t;
      // La barra es lo que falta: con lo que trae el mundo va por la mitad, sube con cada regalo y se vacía al juntar.
      b.quien.textContent = f ? `Te faltan ${miles(f)} huevos` : '¡Los juntaste todos!'; b.lleno.style.background = VERDE; b.lleno.style.transform = `scaleX(${this.guardados / Math.max(1, this.guardados + f)})`; b.num.textContent = `A salvo ${miles(this.guardados)} de ${miles(this.guardados + f)}`; b.datos.textContent = `En el campo ${corta(this.campo || 0)} · Canasta ${corta(this.canasta)}`;
    }
    /** La barra da un salto cuando el chat manda más huevos. */
    sube() {
      const b = this.barra; if (this.reloj - (this.subio || -9) < .5 || !b.animate || calma.matches) return; this.subio = this.reloj;
      b.vida.animate([{ transform: 'scale(1)', filter: 'brightness(1.9)' }, { transform: 'scale(1.06, 1.35)', offset: .3 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 450, easing: 'ease-out' });
    }

    // ---------- Casa de los héroes ----------
    /** Tres que más donaron y dos que más tocaron la pantalla, sin repetir persona. */
    heroes() { const d = this.s.clasificacion.personas(3), t = [...this.s.clasificacion.gente.values()].filter(q => q.toques > 0 && !d.includes(q)).sort((a, b) => b.toques - a.toques).slice(0, 2), o = [null, null, null, null, null]; d.forEach((q, i) => { o[i] = { q, t: `${corta(q.monedas)} ${q.monedas === 1 ? 'moneda' : 'monedas'}` }; }); t.forEach((q, i) => { o[3 + i] = { q, t: `${corta(q.toques)} toques` }; }); return o; }
    /** Foto o inicial de alguien. */
    fotoDe(q) { const m = nodo('span', 'heroe-foto'); if (q?.foto) m.style.backgroundImage = `url("${q.foto.replace(/["\\\n]/g, '')}")`; else if (q) m.textContent = [...q.nombre][0].toUpperCase(); return m; }
    /** El podio: quien más donó en el centro, y a los lados el segundo y el tercer puesto. La lámina se recorta para que en un teléfono se vea grande. */
    sala() {
      const c = nodo('div', 'heroes'), h = this.heroes(); c.style.backgroundImage = `url("${this.s.ruta}arte/pollo-heroes.webp")`;
      [[50, 29.7, 20.4], [14.3, 31.7, 17.9], [85.7, 31.7, 17.9]].forEach(([x, y, w], k) => {
        const e = h[k], m = this.fotoDe(e?.q), n = nodo('div', 'heroe-placa' + (e ? '' : ' libre')); m.style.left = x + '%'; m.style.top = y + '%'; m.style.width = w + '%'; if (!e) { m.classList.add('libre'); m.textContent = k + 1; }
        n.style.left = [50, 17, 83][k] + '%'; n.append(nodo('b', '', e ? e.q.nombre : ['Primero', 'Segundo', 'Tercero'][k]), nodo('span', '', e ? e.t : 'libre')); c.append(m, n);
      });
      return c;
    }
    pagina_heroes(c) {
      const l = nodo('div', 'heroes-lista'), todos = this.s.clasificacion.personas(8), h = this.heroes(), caja = nodo('div', 'heroes-casa');
      const fila = (n, q, t) => { const f = nodo('div', 'puesto heroe-fila'); f.append(nodo('span', 'numero', n), this.fotoDe(q), nodo('span', 'quien', q.nombre), nodo('b', '', t)); return f; };
      if (!h.some(Boolean)) l.append(nodo('h3', '', 'El podio espera a tu gente'), nodo('p', 'nota', 'Con el primer regalo aparece aquí su nombre y su foto, y también en el campo, fuera de la casa.'), nodo('p', 'nota', 'Quien no pueda donar también entra: tocar la pantalla del live cuenta para «Más toques».'));
      else {
        if (todos.length > 3) l.append(nodo('h3', '', 'Siguen de cerca'), ...todos.slice(3).map((q, i) => fila(i + 4, q, `${corta(q.monedas)} ${q.monedas === 1 ? 'moneda' : 'monedas'}`)));
        l.append(nodo('h3', '', 'Más toques')); const t = h.slice(3).filter(Boolean); l.append(...(t.length ? t.map((e, i) => fila(i + 1, e.q, e.t)) : [nodo('p', 'nota', 'Todavía nadie. Se entra tocando la pantalla del live.')]));
      }
      caja.append(this.sala(), l); c.append(caja);
    }
    verHeroes(seg) { if (!this.heroes().some(Boolean)) return; if (this.salon) this.salon.remove(); const s = this.salon = nodo('div', 'heroes-pasa'); const t = nodo('h2', '', 'Héroes del live'), x = boton('×', 'hoja-paso', () => s.remove()); x.setAttribute('aria-label', 'Cerrar héroes'); t.append(x); s.append(t, this.sala()); this.s.sitio.insertBefore(s, this.s.hoja); setTimeout(() => s.remove(), seg * 1000); }

    // ---------- Menú ----------
    ajustes(c) {
      const b = boton('', 'hoja-inter', () => { poner('pollo-solo', !opcion('pollo-solo', false)); pinta(); }), pinta = () => { const s = opcion('pollo-solo', false); b.textContent = `Que corra solo si no lo toco: ${s ? 'sí' : 'no'}`; b.setAttribute('aria-pressed', s); }; pinta();
      const h = boton('', 'hoja-inter', () => { poner('pollo-heroes', !opcion('pollo-heroes', true)); veH(); }), veH = () => { const s = opcion('pollo-heroes', true); h.textContent = `Anunciar héroes al terminar un mundo: ${s ? 'sí' : 'no'}`; h.setAttribute('aria-pressed', s); }; veH();
      c.append(boton('Casa de los héroes', 'hoja-fino', () => this.s.menu(true, 'heroes')), h, b, nodo('p', 'nota', 'Arrastra el dedo por cualquier parte para llevar al pollo. Pasa por la casa o por un granero (cuadros verdes del mapa) para poner a salvo los huevos.'));
    }
    escenarios() { return MUNDOS.map((m, i) => ({ clave: 'pollo-' + m.clave, nombre: m.nombre, puesto: i === this.mundo })); }
    escenario(k) { const i = MUNDOS.findIndex(m => 'pollo-' + m.clave === k); if (i < 0 || i === this.mundo) return; this.gana = 0; this.guardados = this.canasta = 0; this.viajar(i, 0); }
    reglas() {
      const e = Juegos.edicion('pollo'), mon = n => n === 1 ? '1 moneda, una rosa' : `${miles(n)} monedas`;
      return [...e.porValor.map(p => ({ icono: DIBUJO[p.k], que: mon(p.monedas), hace: BIEN.includes(p.k) ? `${p.nombre}: lleva ${miles(p.da)} huevos a casa. Si dona más, lleva más.` : `${p.nombre}: ${miles(p.da)} huevos más por juntar. Si dona más, salen más.` })), ...e.eventos.filter(x => x.si && x.monedas).map(x => ({ icono: x.icono, que: `${x.nombre}, desde ${mon(x.monedas).replace(', una rosa', '')}`, hace: x.hace })),
        { icono: 'caja', que: 'Cómo se gana', hace: `Junta todos los huevos y déjalos en la casa o en un granero. La canasta no tiene límite, pero cuantos más lleves, más botas si te golpean, y si te eliminan los botas todos. Cada huevo que manda el chat sube la barra.` }, { icono: 'escudo', que: 'Escribe 1 o 2', hace: 'Los huevos siempre se suman a lo que falta. Con 1 tus regalos además lo ayudan; con 2 le mandan trampas y enemigos con tu nombre.' }, { icono: 'h1', que: 'Huevos especiales', hace: 'El dorado manda 10 huevos del campo directo a casa; el de cristal, 25; el de dragón, 50. El verde te quita 10 y la bomba los riega.' }, { icono: 'nido', que: 'Nidos', hace: 'Juntan muchos huevos. El número dice cuántos traen.' }, { icono: 'l2', que: 'Seguir, compartir o 50 toques', hace: '3 huevos. Seguir cuenta una sola vez por persona.' }];
    }
  }
  /** Un recorte de la lámina para la lista de reglas. */
  Pollo.icono = (ruta, k, alto = 56) => { const p = MundoPollo.LAMINAS.p[k], e = Math.min(alto * 1.25 / p[2], alto / p[3]), c = nodo('canvas', 'icono'), d = 2, i = MundoPollo.gente || (MundoPollo.gente = Juegos.util.insiste(new Image(), `${ruta}arte/pollo-gente.webp`)), pinta = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(i, p[0], p[1], p[2], p[3], 0, 0, c.width, c.height); }; c.width = p[2] * e * d; c.height = p[3] * e * d; c.style.width = p[2] * e + 'px'; c.style.height = p[3] * e + 'px'; c.setAttribute('aria-hidden', 'true'); if (i.complete && i.naturalWidth) pinta(); else i.addEventListener('load', pinta); return c; };

  Juegos.registrar('pollo', {
    titulo: 'El pollo', musica: 'pollo', Juego: Pollo, pixeles: 9e5, transparente: true, icono: Pollo.icono,
    pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: {
      bien: BIEN, formas: { cartera: 'Junta: gallina', cesta: 'Junta: gallina cartera', remolino: 'Junta: remolino', dorado: 'Junta: huevo dorado', cuida: 'Junta: gallo dorado', cuerpo: 'Más: salen del pollo', fuente: 'Más: fuente', avion: 'Más: avión', portal: 'Más: portal' }, dibujos: DIBUJO,
      premios: [['cartera', 1, 3], ['cuerpo', 1, 3], ['cesta', 10, 60], ['fuente', 10, 60], ['remolino', 30, 200], ['fuente', 30, 200], ['dorado', 100, 700], ['avion', 100, 700], ['cuida', 500, 3800], ['portal', 500, 3800]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'huevos' })),
      eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Huevos al empezar', v: 1000, min: 20, max: 1000000, unidad: 'huevos' }, { k: 'velocidad', nombre: 'Velocidad del pollo', v: 13, min: 4, max: 24, unidad: 'normal: 13' }, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }],
    },
  });
})();
