'use strict';
/* Súper brillante: un supermercado en 3D con pasillos. Se trapea el piso en tercera persona; el chat limpia o ensucia. */
(() => {
  const { tope, azar } = Juegos.util, { Base3D, iconos, tabla, alAzar, miles, BIEN, MAL, ORO, CREMA, VICTORIAS } = JuegoChat, color = Mundo3D.color;
  // Todo en metros. El súper mide 26 por 34; el piso sucio se guarda en celdas de 25 centímetros.
  const X = 13, Z = 17, C = .25, NX = X * 2 / C, NZ = Z * 2 / C, GX = X * 2, GZ = Z * 2, DENS = 3, BYTE = DENS * C * C / 255, FIL = 1.9;
  const MUEBLES = []; for (const x of [-7.8, -2.6, 2.6, 7.8]) { MUEBLES.push([x, -3.2, 1.3, 8.4, 'pasillo'], [x, 8.2, 1.3, 7.6, 'pasillo']); } for (const x of [-8, -3.2, 3.2, 8]) MUEBLES.push([x, -12.4, 1.1, 2.6, 'caja']); MUEBLES.push([0, 16.4, 26, 1.2, 'fondo'], [-12.5, 3, 1, 22, 'pared'], [12.5, 3, 1, 22, 'pared'], [-5.2, 2.7, 1.3, 1.3, 'isla'], [5.2, 2.7, 1.3, 1.3, 'isla']);
  const dentro = (x, z, m = 0) => Math.abs(x) > X - m || Math.abs(z) > Z - m || MUEBLES.some(q => Math.abs(x - q[0]) < q[2] / 2 + m && Math.abs(z - q[1]) < q[3] / 2 + m);
  // Cuadros de un metro por donde se puede pasar, y celdas donde cabe mugre.
  const PASA = new Uint8Array(GX * GZ), LIBRE = new Uint8Array(NX * NZ); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) PASA[j * GX + i] = dentro(i + .5 - X, j + .5 - Z, .3) ? 0 : 1; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = (i + .5) * C - X, z = (j + .5) * C - Z; LIBRE[j * NX + i] = PASA[Math.floor(z + Z) * GX + Math.floor(x + X)] && !dentro(x, z, .02) ? 1 : 0; }
  const CAMPO = []; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (PASA[j * GX + i]) CAMPO.push([i + .5 - X, j + .5 - Z]);
  const LODO = ['#7a4a26', '#a06a3a', '#5a3318'], ESPUMA = ['#ffffff', '#c9f6ff', '#9fe8ff'];
  const MUNDOS = [
    { clave: 'mercado', nombre: 'Súper del barrio', pide: 1, niebla: color('#bfe3ee'), contra: color('#8fdcff'), lejos: [30, 62], piso: { loza: color('#f6f1e4'), loza2: color('#dfeaf0'), junta: color('#a9b8c0'), lodo: color('#8a5630'), brillo: 1 }, muro: '#3fa7c9', franja: '#ffd23f', mueble: '#e2453c', tapa: '#fff2d8', caja: '#2f7fc4', pasillo: ['s2', 's1', 's2', 's3'], fondo: ['s3', 's8'], pared: ['s1', 's4'], letras: [['FRUTAS', '#2f9e4f', '#ffffff'], ['LECHE', '#2f7fc4', '#ffffff'], ['PAN', '#c9762b', '#ffffff'], ['OFERTAS', '#e0263c', '#ffe45c'], ['CEREAL', '#7a4bc2', '#ffffff'], ['BEBIDAS', '#1f8a8f', '#ffffff'], ['CAJA 1', '#ffc53d', '#3a1a08'], ['CAJA 2', '#ffc53d', '#3a1a08'], ['SÚPER DEL BARRIO', '#e0263c', '#ffffff']] },
    { clave: 'panaderia', nombre: 'Panadería', pide: 1.5, niebla: color('#f3dcb8'), contra: color('#ffd9a0'), lejos: [30, 62], piso: { loza: color('#fbeed6'), loza2: color('#e8b98a'), junta: color('#b98a5e'), lodo: color('#6b4a2c'), brillo: .9 }, muro: '#d98a4b', franja: '#fff2d8', mueble: '#9a5a2c', tapa: '#f7ddb0', caja: '#b4532f', pasillo: ['s4', 's5', 's6', 's4'], fondo: ['s5', 's3'], pared: ['s4', 's5'], letras: [['PAN DULCE', '#c9762b', '#ffffff'], ['PASTELES', '#e8659a', '#ffffff'], ['DULCES', '#7a4bc2', '#ffffff'], ['OFERTAS', '#e0263c', '#ffe45c'], ['BAGUETTES', '#8a5a2d', '#ffe9c0'], ['LECHE', '#2f7fc4', '#ffffff'], ['CAJA 1', '#ffc53d', '#3a1a08'], ['CAJA 2', '#ffc53d', '#3a1a08'], ['PANADERÍA', '#8a3d1c', '#ffe9c0']] },
    { clave: 'noche', nombre: 'Súper de lujo', pide: 2, niebla: color('#241c3a'), contra: color('#b9a2ff'), lejos: [24, 58], piso: { loza: color('#3a3350'), loza2: color('#262038'), junta: color('#c9a24a'), lodo: color('#7d5230'), brillo: 1.5 }, muro: '#2c2348', franja: '#e8bd55', mueble: '#1c1730', tapa: '#e8bd55', caja: '#4b3a86', pasillo: ['s7', 's9', 's7', 's8'], fondo: ['s8', 's9'], pared: ['s9', 's7'], letras: [['PERFUMES', '#e8bd55', '#241c3a'], ['FLORES', '#c2478f', '#ffffff'], ['BEBIDAS', '#2b6fd6', '#ffffff'], ['OFERTAS', '#e0263c', '#ffe45c'], ['REGALOS', '#e8bd55', '#241c3a'], ['JOYAS', '#6a4bd0', '#ffffff'], ['CAJA 1', '#e8bd55', '#241c3a'], ['CAJA 2', '#e8bd55', '#241c3a'], ['SÚPER DE LUJO', '#14102a', '#e8bd55']] },
    { clave: 'dulceria', nombre: 'Dulcería arcoíris', pide: 2.5, niebla: color('#f9d3e8'), contra: color('#ffc4e6'), lejos: [30, 62], piso: { loza: color('#fff3f8'), loza2: color('#bfeee4'), junta: color('#e3a6c6'), lodo: color('#7d4a34'), brillo: 1.1 }, muro: '#f06aa8', franja: '#ffe14d', mueble: '#8d5bd6', tapa: '#fff3f8', caja: '#22a79a', pasillo: ['s6', 's5', 's6', 's2'], fondo: ['s5', 's6'], pared: ['s6', 's4'], letras: [['DULCES', '#8d5bd6', '#ffffff'], ['PALETAS', '#e0407f', '#ffffff'], ['CHOCOLATE', '#6e3d27', '#ffe9c0'], ['OFERTAS', '#e0263c', '#ffe45c'], ['PASTELES', '#e8659a', '#ffffff'], ['CEREAL', '#22a79a', '#ffffff'], ['CAJA 1', '#ffe14d', '#5a1f4a'], ['CAJA 2', '#ffe14d', '#5a1f4a'], ['DULCERÍA', '#e0407f', '#ffffff']] },
    { clave: 'flores', nombre: 'Mercado de flores', pide: 3, niebla: color('#d5ecc8'), contra: color('#fff0b0'), lejos: [30, 62], piso: { loza: color('#efe3cc'), loza2: color('#cfdcb4'), junta: color('#9aa87c'), lodo: color('#6b4526'), brillo: .9 }, muro: '#3f8f5a', franja: '#ffd9e6', mueble: '#7a5230', tapa: '#e6f2d0', caja: '#c2478f', pasillo: ['s9', 's1', 's9', 's4'], fondo: ['s9', 's1'], pared: ['s9', 's3'], letras: [['ROSAS', '#c2263c', '#ffffff'], ['FRUTAS', '#2f9e4f', '#ffffff'], ['GIRASOL', '#f0a81e', '#3a1a08'], ['OFERTAS', '#e0263c', '#ffe45c'], ['PAN', '#c9762b', '#ffffff'], ['LIRIOS', '#8a55c4', '#ffffff'], ['CAJA 1', '#ffd9e6', '#2c5a38'], ['CAJA 2', '#ffd9e6', '#2c5a38'], ['LAS FLORES', '#2c6b42', '#ffd9e6']] },
  ];
  const EVENTOS = tabla([
    ['jabon', 'jabon', 'Jabón', 'El trapeador limpia casi el doble de ancho durante 12 segundos.', 5, 1], ['huellas', 'huellas', 'Pisadas', 'Alguien cruza con los zapatos llenos de lodo.', 5],
    ['patines', 'patines', 'Patines', 'Limpia mucho más rápido durante 12 segundos.', 10, 1], ['platano', 'platano', 'Cáscaras', 'Cinco cáscaras de plátano durante 12 segundos: si pisa una, resbala.', 10],
    ['cubeta', 'cubeta', 'Cubetazo', 'Agua con jabón que limpia todo a su alrededor.', 20, 1], ['perro', 'perro', 'Perro mojado', 'Entra un perro y se sacude el lodo por todos lados.', 20],
    ['robot', 'robot', 'Robot', 'Un robot limpia a su lado durante 14 segundos.', 30, 1], ['refresco', 'refresco', 'Piso pegajoso', 'Se derrama un refresco: camina a la mitad durante 14 segundos.', 30],
    ['cera', 'cera', 'Cera', 'El lodo nuevo no se pega al piso durante 10 segundos.', 50, 1], ['apagon', 'foco', 'Apagón', 'Se va la luz durante 10 segundos.', 50],
    ['ayudantes', 'ayudantes', 'Amigos', 'Dos ayudantes limpian durante 15 segundos.', 99, 1], ['carritos', 'carrito', 'Carritos locos', 'Carritos con lodo cruzan los pasillos durante 15 segundos.', 99],
    ['maquina', 'aseo', 'Máquina', 'Se sube a la máquina de lavar pisos durante 12 segundos.', 199, 1], ['pasteles', 'pastel', 'Pasteles', 'Le llueven pasteles durante 12 segundos.', 199],
    ['ola', 'ola', 'Ola de espuma', 'Una ola barre todo el piso de una vez.', 299, 1], ['tuberia', 'tubo', 'Tubería rota', 'Una tubería escupe lodo durante 10 segundos.', 299],
    ['trofeo', 'trofeo', 'Trapeador de oro', 'Limpia el triple, nada lo ensucia y lo ayudan tres robots durante 14 segundos.', 500, 1], ['monstruo', 'monstruo', 'Monstruo de lodo', 'Lo persigue 14 segundos ensuciando todo. Si aguanta, el monstruo se rinde.', 500],
  ]);
  const ruido = a => { const x = Math.sin(a * 91.7) * 4375.5; return x - Math.floor(x); };

  class Super extends Base3D {
    constructor(s) { super(s, O, { piso: true }); this.D = new Uint8Array(NX * NZ); this.G = new Float32Array(GX * GZ); this.version = 1; this.empezar(true); }

    // ---------- La mugre ----------
    // Una manchita que ya ni se ve (menos de un cuadrito del piso) no cuenta: si no, la partida se quedaba en cero sin terminar.
    get faltan() { let n = (this.suma || 0) * BYTE; for (const c of this.cola || []) n += c.n; for (const t of this.tiros || []) n += t.n; return this.cola ? n < .2 ? 0 : n : 1; }
    set faltan(n) { }
    /** Ensucia alrededor de un punto con borde irregular. Devuelve lo que no cupo. */
    ensucia(x, z, n) {
      let pide = Math.round(n / BYTE); const r = Math.sqrt(n / DENS / 2.5) + .1, R = r * 1.7, s = azar(0, 99), l = []; for (let j = Math.max(0, Math.floor((z - R + Z) / C)); j <= Math.min(NZ - 1, (z + R + Z) / C); j++) for (let i = Math.max(0, Math.floor((x - R + X) / C)); i <= Math.min(NX - 1, (x + R + X) / C); i++) { const k = j * NX + i; if (!LIBRE[k] || this.D[k] > 250) continue; const a = (i + .5) * C - X - x, b = (j + .5) * C - Z - z, g = Math.atan2(b, a); l.push([Math.hypot(a, b) / (1 + .26 * Math.sin(g * 3 + s) + .16 * Math.sin(g * 5 + s * 2)), k]); }
      l.sort((a, b) => a[0] - b[0]); for (const [d, k] of l) { if (pide <= 0 || d > R) break; const q = Math.min(255 - this.D[k], pide); this.D[k] += q; pide -= q; this.suma += q; this.G[this.cuadro(k)] += q; } this.version++; return Math.max(0, pide * BYTE);
    }
    cuadro(k) { return Math.floor(Math.floor(k / NX) * C) * GX + Math.floor(k % NX * C); }
    /** Limpia un círculo; con `max` se detiene al quitar esa cantidad. */
    limpia(x, z, r, max = 1e9) {
      let q = 0; const M = max / BYTE, r2 = r * r; for (let j = Math.max(0, Math.floor((z - r + Z) / C)); j <= Math.min(NZ - 1, (z + r + Z) / C); j++) for (let i = Math.max(0, Math.floor((x - r + X) / C)); i <= Math.min(NX - 1, (x + r + X) / C); i++) { const k = j * NX + i, d = this.D[k]; if (!d || q >= M) continue; const a = (i + .5) * C - X - x, b = (j + .5) * C - Z - z; if (a * a + b * b > r2) continue; const t = Math.min(d, Math.ceil(M - q)); this.D[k] = d - t; q += t; this.G[this.cuadro(k)] -= t; }
      if (q) { this.suma = Math.max(0, this.suma - q); this.version++; } for (const t of this.basura) if (!t.ya && Math.hypot(t.x - x, t.z - z) < r + .1) { t.ya = .01; } return q * BYTE;
    }
    cambiaMeta(d) { if (d > 0) this.cola.push({ k: 'bola', n: d, de: '' }); else this.seca(-d); }
    /** Un sitio libre; casi siempre donde la cámara lo ve, para que quien dona vea caer lo suyo. */
    lugar(cerca = Math.random() < .7) {
      let m = null, v = 1e9; const p = this.p; for (let i = 0; i < 14; i++) { const q = alAzar(CAMPO), a = q[0] - p.x, b = q[1] - p.z, d = Math.hypot(a, b), al = a * Math.sin(this.yaw) + b * Math.cos(this.yaw), n = (cerca ? Math.abs(d - 5) + (al < 1.5 ? 12 : 0) : Math.random() * 9) + this.G[Math.floor(q[1] + Z) * GX + Math.floor(q[0] + X)] / 4080 * 7; if (n < v) { v = n; m = q; } } return [m[0] + azar(-.4, .4), m[1] + azar(-.4, .4)];
    }

    // ---------- Partida ----------
    prepara(n, g) {
      this.D.fill(0); this.G.fill(0); this.suma = 0; this.cola = []; this.tiros = []; this.gente = []; this.pisa = []; this.basura = []; this.ola = null; this.espera = .6; this.p = { x: 0, z: -9.4, vx: 0, vz: 0, rumbo: 0, paso: 0, v: 0, t: 0 }; this.yaw = this.yaw3 = 0; this.cx = 0; this.cz = -9.4; this.ruta = null;
      if (this.m) { const t = this.tema; this.m.poner(t); this.m.piso = { ...t.piso, lado: [X * 2, Z * 2] }; this.m.letreros(t.letras); this.m.armar(m => this.construye(m, t)); }
      let resto = n; for (let i = 0; i < 110 && resto > .5 && this.suma * BYTE < CAMPO.length * DENS * .66; i++) { const m = Math.min(resto, azar(12, 46)), q = alAzar(CAMPO); resto -= m; resto += this.ensucia(q[0], q[1], m); if (i % 2) this.tirado(q[0] + azar(-.7, .7), q[1] + azar(-.7, .7)); } if (resto > .5) this.cola.push({ k: 'bola', n: resto, de: '' });
    }
    alVolver() { if (this.tema) { this.m.nMugre = 0; this.m.letreros(this.tema.letras); } }
    tirado(x, z) { if (this.basura.length < 46 && !dentro(x, z, .2)) this.basura.push({ x, z, g: azar(0, 6.3), c: alAzar(['#ffcf3f', '#e2453c', '#4db4ff', '#7ac74f', '#fff2d8', '#b36bff']), k: Math.random() < .5 ? 0 : 1, ya: 0 }); }
    lleva() { const n = this.faltan; return [`${miles(Math.ceil(n))} m²`, this.victorias]; }
    /** Estantes, cajas, refrigeradores y letreros: se arma una sola vez por escenario. */
    construye(m, t) {
      const c = k => color(k), blanco = [1, 1, 1], hoja = m.T[m.o.hojas[0]], R = LAMINAS_CHAT.super, uv = k => { const r = R[k]; return [r[0] / 2040, r[1] / 1309, r[2] / 2040, r[3] / 1309]; }, let3 = (i, x, y, z, w, h, d) => { m.cara([[x - w / 2, y, z - d], [x + w / 2, y, z - d], [x - w / 2, y + h, z - d], [x + w / 2, y + h, z - d]], blanco, 1, m.letra(i), 3); if (d) m.cara([[x + w / 2, y, z + d], [x - w / 2, y, z + d], [x + w / 2, y + h, z + d], [x - w / 2, y + h, z + d]], blanco, .95, m.letra(i), 3); };
      const estante = (k, x, y, z, nx, nz, w, h, l) => { const a = -nz * w / 2, b = nx * w / 2; m.cara([[x - a, y, z - b], [x + a, y, z + b], [x - a, y + h, z - b], [x + a, y + h, z + b]], blanco, l, uv(k), 1); };
      // Muros con franja, zócalo y un letrero grande al fondo.
      m.caja(0, 0, Z + .2, X * 2 + .8, 4.6, .4, c(t.muro)); m.caja(0, 3.1, Z - .02, X * 2, .28, .1, c(t.franja)); for (const s of [-1, 1]) { m.caja(s * (X + .2), 0, 0, .4, 3.4, Z * 2, c(t.muro)); m.caja(s * (X - .02), 2.7, 0, .1, .25, Z * 2, c(t.franja)); } let3(8, 0, 3.3, Z - .1, 7.4, 1.15, 0);
      m.caja(0, -.02, -Z - 3, X * 2, .03, 6, c('#8d949c'), { tapa: c('#b9bfc5') });
      let n = 0; for (const [x, z, w, d, k] of MUEBLES) {
        if (k === 'pasillo') {
          m.caja(x, 0, z, w - .16, .16, d, c(t.mueble)); m.caja(x, .16, z, w - .46, FIL - .16, d - .1, c(t.mueble).map(v => v * .55)); m.caja(x, FIL, z, w, .1, d + .1, c(t.mueble), { tapa: c(t.tapa) }); const i = t.pasillo[n % 4], j = t.pasillo[(n + 1) % 4], q = 5, a = d / q; for (let e = 0; e < q; e++) for (const s of [-1, 1]) estante(s < 0 ? i : j, x + s * (w / 2 - .04), .02, z - d / 2 + (e + .5) * a, s, 0, a, FIL, s < 0 ? 1 : .92);
          for (const s of [-1, 1]) estante(s < 0 ? j : i, x, .02, z + s * (d / 2 + .02), 0, s, 1.42, FIL * .8, s < 0 ? 1 : .8); m.caja(x, FIL + .1, z - d / 2 + .3, .08, .28, .08, c('#444a55')); let3(n % 6, x, FIL + .32, z - d / 2 + .3, 1.9, .5, .03); n++;
          // Cajitas y latas encima, para que se vea surtido.
          for (let e = 0; e < 7; e++) { const h = .22 + ruido(n * 9 + e) * .28; m.caja(x + (ruido(e + n * 3) - .5) * .6, FIL + .1, z - d / 2 + .9 + e * (d - 1.4) / 7, .34, h, .3, c(['#ffcf3f', '#4db4ff', '#e2453c', '#7ac74f', '#b36bff'][(e + n) % 5]), { giro: ruido(e * 3 + n) * .6 }); }
        } else if (k === 'caja') { m.caja(x, 0, z, w, .85, d, c(t.caja), { tapa: c('#2b2f38') }); m.caja(x, .85, z + .5, w * .7, .05, d * .5, c('#3b404c')); m.caja(x - .3, .85, z - .75, .5, .42, .4, c('#e9edf2')); m.caja(x - .3, 1.05, z - .98, .4, .26, .06, c('#4fd0ff')); m.caja(x + .45, .85, z - 1.1, .07, 1.3, .07, c('#444a55')); let3(6 + (Math.abs(Math.round(x)) > 5 ? 1 : 0), x + .45, 2.05, z - 1.1, 1.3, .42, .05); }
        else if (k === 'fondo') { m.caja(x, 0, z + .1, w, 2.5, d - .1, c(t.mueble)); for (let e = 0; e < 12; e++) estante(t.fondo[(e >> 1) % 2], -X + (e + .5) * 26 / 12, .05, z - .58, 0, -1, 26 / 12, 2.4, 1.05); }
        else if (k === 'pared') { m.caja(x + Math.sign(x) * .1, 0, z, w - .2, 2, d, c(t.mueble).map(v => v * .7), { tapa: c(t.tapa) }); for (let e = 0; e < 11; e++) estante(t.pared[(e >> 1) % 2], x - Math.sign(x) * .48, .03, z - d / 2 + e * 2 + 1, -Math.sign(x), 0, 2, 2, .96); }
        else { m.tronco(x, 0, .5, z, .72, .68, c(t.mueble), { lados: 10, tapa: c(t.tapa) }); for (let f = 0; f < 3; f++) for (let e = 0; e < 7 - f * 2; e++) { const a = e / (7 - f * 2) * 6.28; m.tronco(x + Math.cos(a) * (.48 - f * .16), .5 + f * .34, .84 + f * .34, z + Math.sin(a) * (.48 - f * .16), .14, .14, c(['#e2453c', '#ffcf3f', '#4db4ff'][f]), { lados: 7, tapa: c('#dfe5ea') }); } }
      }
      // Tapete y puertas de la entrada.
      m.caja(0, 0, -Z + .1, 6, .03, 2, c('#5a2030'), { tapa: c('#a83246') }); for (const s of [-1, 1]) m.caja(s * 3.3, 0, -Z, .4, 3, .4, c(t.franja));
    }

    /** La fachada vista desde adentro: vitrinas, puertas y letrero. Solo con la cámara adentro; desde afuera taparía el juego. */
    fachada(m, t) {
      const c = color, muro = c(t.muro), marco = c(t.franja), z = -Z, noche = t.clave === 'noche', cielo = noche ? c('#3a2f66') : c('#a9e2f7'), calle = noche ? c('#4a4468') : c('#c3cad0'), brillo = noche ? c('#5a4c92') : c('#d3f2fc');
      const hoja = (x0, x1, y0, y1, d, k, l = 1, uv, e = 0) => m.cara([[x1, y0, z + d], [x0, y0, z + d], [x1, y1, z + d], [x0, y1, z + d]], k, l, uv, e);
      const vidrio = (x0, x1, y0, y1) => {
        const w = x1 - x0, h = y1 - y0, k = Math.min(.5, w * .14); hoja(x0 - .12, x1 + .12, y0 - .12, y1 + .12, .06, marco); hoja(x0, x1, y0, y1, .1, cielo); hoja(x0, x1, y0, y0 + h * .3, .12, calle);
        for (const [f, g] of [[.2, k], [.44, k * .45]]) { const a = x0 + w * f; m.cara([[a + g, y0, z + .14], [a, y0, z + .14], [a + g + w * .24, y1, z + .14], [a + w * .24, y1, z + .14]], brillo); }
      };
      hoja(-X, X, 0, 4.6, .02, muro, .95); hoja(-X, X, 0, .4, .05, muro, .7); hoja(-X, X, 4.42, 4.6, .06, marco);
      for (const s of [-1, 1]) for (const x of [5.6, 8.15, 10.7]) vidrio(s * x - 1.1, s * x + 1.1, .75, 2.75);
      for (const x of [-1.55, 1.55]) vidrio(x - 1.4, x + 1.4, .12, 2.75); for (const s of [-1, 1]) m.caja(s * .24, 1.05, z + .2, .07, .8, .08, c('#e9edf2'));
      m.cara([[3.7, 3.15, z + .12], [-3.7, 3.15, z + .12], [3.7, 4.3, z + .12], [-3.7, 4.3, z + .12]], [1, 1, 1], 1, m.letra(8), 3);
    }

    // ---------- El chat ----------
    apoya(b, q) { if (b === 0) { const [x, z] = this.sucio(); this.charcoLimpio(x, z, 1.8); this.nombre(q, x, z, BIEN); this.s.avisa(`${q} ayudó a limpiar`); } else { this.tira(4, q); this.tira(4, ''); this.s.avisa(`${q} tiró más lodo`); } }
    nombre(de, x, z, c = CREMA) { if (de) { this.nombres.push({ de, x, z, c, t: 0 }); if (this.nombres.length > 18) this.nombres.shift(); } }
    premio(k, n, quien) { const u = this.cola[this.cola.length - 1]; if (u && u.k === k && u.de === quien && !u.v) u.n += n; else this.cola.push({ k, n, de: quien, v: 0 }); if (this.cola.length > 60) { const [a, b] = this.cola.splice(1, 2); this.cola.splice(1, 0, { ...b, n: a.n + b.n }); } if (k === 'carrito' && n >= 20) this.carro(quien); if (k === 'monstruo') { const [x, z] = this.lugar(true); this.gente.push({ k: 'escupe', t: 0, dura: 7, x, z, de: quien, malo: 1 }); this.s.fx.golpe(12); } if (k === 'tubo') this.cano(quien, 6); }
    /** Los regalos que ayudan: quitan justo lo que valen, empezando por lo que se ve. */
    quita(k, n, quien, callado) {
      if (!callado) this.suena('n-ola', .7, k === 'olita' ? .9 : 1.25); if (k === 'robot2') this.robot(Math.min(20, 6 + n / 50), quien); if (k === 'estrella') { this.durar('trofeo', 8); this.robot(8, quien); } this.seca(n, quien); this.s.fx.golpe(callado ? 0 : 4);
    }
    seca(n, quien) {
      for (let i = 0; i < 9 && n > .5 && this.suma > 0; i++) { const [x, z] = this.sucio(i), r = tope(Math.sqrt(n / DENS / 2.4), 1.1, 3.6), q = this.limpia(x, z, r, n); n -= q; if (q) { this.gente.push({ k: 'aro', t: -i * .12, dura: .8, x, z, r }); if (!i) this.nombre(quien, x, z, BIEN); } }
      for (const l of [this.cola, this.tiros]) for (const c of l) { const q = Math.min(c.n, Math.max(0, n)); c.n -= q; n -= q; } this.cola = this.cola.filter(c => c.n > .01);
    }
    /** Dónde hay mugre: la más cercana a quien limpia, o la que le sigue. */
    sucio(salta = 0) { const p = this.p, l = []; for (const q of CAMPO) { const n = this.G[Math.floor(q[1] + Z) * GX + Math.floor(q[0] + X)]; if (n > 60) { const a = q[0] - p.x, b = q[1] - p.z, al = a * Math.sin(this.yaw) + b * Math.cos(this.yaw); l.push([Math.hypot(a, b) + (al < 0 ? 6 : 0) - n / 4080 * 2, q]); } } if (!l.length) return [p.x, p.z]; l.sort((a, b) => a[0] - b[0]); return l[Math.min(l.length - 1, salta * 3 + Math.floor(Math.random() * 3))][1]; }
    charcoLimpio(x, z, r) { const q = this.limpia(x, z, r); this.puntos += q; this.gente.push({ k: 'aro', t: 0, dura: .8, x, z, r }); this.chispas(x, .5, z, 18, ESPUMA, 380, 8); this.suena('n-ola', .6, 1.3); }
    tira(n, de, o = {}) { const [x, z] = o.a || this.lugar(), a = azar(0, 6.3), d = o.de || [x + Math.cos(a) * 5, azar(4, 7), z + Math.sin(a) * 5]; this.tiros.push({ x, z, x0: d[0], y0: d[1], z0: d[2], n, de, k: o.k || 'bola', t: -(o.espera || 0), dura: o.dura || azar(.7, .95), alto: o.alto ?? 2.2, r: tope(.4 + Math.sqrt(n) * .07, .4, 1.1), g: azar(-8, 8) }); }

    get protegido() { return this.si('trofeo') || this.si('maquina'); }
    get resbaloso() { return this.si('cera') || this.si('trofeo'); }
    robot(dura, de, k = 'robot') { const [x, z] = this.lugar(true); this.gente.push({ k, t: 0, dura, x, z, de, rumbo: 0, paso: 0 }); }
    carro(de) { const l = alAzar([-10.2, -5.2, 0, 5.2, 10.2].filter(x => Math.abs(x - this.p.x) < 7)), d = Math.random() < .5 ? 1 : -1; this.gente.push({ k: 'carrito', t: 0, dura: 7, x: l + azar(-.6, .6), z: d > 0 ? Math.max(-16, this.p.z - 10) : Math.min(15, this.p.z + 13), d, de, malo: 1, deja: 0 }); }
    cano(de, dura) { this.gente.push({ k: 'tubo', t: 0, dura, x: this.p.x > 0 ? 11.6 : -11.6, z: tope(this.p.z + 4, -8, 13), de, malo: 1, deja: 0 }); this.suena('derrumbe', .5); }
    ev_huellas(de) { const p = this.p, a = this.yaw, s = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 9; i++) { const l = s * (i - 4) * 1.1, f = 3.5 + Math.sin(i) * .5, x = p.x + Math.sin(a) * f + Math.cos(a) * l, z = p.z + Math.cos(a) * f - Math.sin(a) * l; if (!dentro(x, z, .1)) this.tira(2.2, i === 4 ? de : '', { a: [x, z], de: [x, .7, z], alto: .3, dura: .16, espera: i * .16 }); } }
    ev_platano(de) { for (let i = 0; i < 5; i++) { const [x, z] = this.lugar(true); this.pisa.push({ k: 'platano', x, z, t: 0, dura: 12, de: i ? '' : de }); } }
    ev_perro(de) { const [x, z] = this.lugar(true); this.gente.push({ k: 'perro', t: 0, dura: 6, x, z, de, malo: 1, deja: .8 }); this.suena('p-perro', .8); }
    ev_robot(de) { this.robot(14, de); }
    ev_cubeta() { this.charcoLimpio(this.p.x, this.p.z, 3.6); }
    ev_refresco(de) { this.pisa.push({ k: 'refresco', x: this.p.x, z: this.p.z, t: 0, dura: 14, de }); this.suena('n-lodo', .8, .7); }
    ev_apagon() { this.suena('n-rayo', .6, 1.4); }
    ev_ayudantes(de) { this.robot(15, de, 'ayuda'); this.robot(15, '', 'ayuda'); }
    ev_carritos(de) { this.carro(de); }
    ev_pasteles(de) { this.deTorta = de; }
    ev_ola() { this.ola = { z: -Z - 1 }; this.suena('n-ola', 1); }
    ev_tuberia(de) { this.cano(de, 10); }
    ev_trofeo(de) { for (let i = 0; i < 3; i++) this.robot(14, i ? '' : de); this.suena('gong', .6); }
    ev_monstruo(de) { const a = this.yaw, x = tope(this.p.x + Math.sin(a) * 9, -11, 11), z = tope(this.p.z + Math.cos(a) * 9, -15, 15); this.gente.push({ k: 'monstruo', t: 0, dura: 16, x, z, de, malo: 1, deja: 0 }); this.s.fx.golpe(16); this.suena('dragon', .8, .7, 0); }
    termina() { this.gente = []; this.tiros = []; this.pisa = []; this.ola = null; this.basura = []; this.suena('n-brilla', .9); }
    aturde(s) { if (this.si('preso') || this.si('ya_paso') || this.gana) return; this.hasta.preso = this.reloj + s; this.hasta.ya_paso = this.reloj + s + 1.2; this.suena('n-resbala', .8); this.s.fx.golpe(6); }

    // ---------- Lo que pasa ----------
    juega(dt) {
      const p = this.p; if ((this.espera -= dt) <= 0 && this.cola.length && !this.gana) { const c = this.cola[0], mucho = this.faltan > 900; this.espera = mucho ? .1 : azar(.16, .34); if (this.tiros.length < 14 && this.suma * BYTE < CAMPO.length * DENS * .8) { const n = Math.min(c.n, this.v.mancha * (mucho ? 7 : azar(1.4, 3))), s = this.gente.find(a => a.k === (c.k === 'monstruo' ? 'escupe' : c.k === 'tubo' ? 'tubo' : '')); this.tira(n, c.v++ < 3 ? c.de : '', s ? { de: [s.x, 2.2, s.z] } : {}); if ((c.n -= n) < .01) this.cola.shift(); } }
      for (const t of this.tiros) if ((t.t += dt) >= t.dura) { t.fin = 1; this.cae(t); } this.tiros = this.tiros.filter(t => !t.fin); for (const n of this.nombres) n.t += dt; this.nombres = this.nombres.filter(n => n.t < 9);
      this.camina(dt); for (const a of this.gente) { a.t += dt; if (a.t > 0) this.actua(a, dt); } this.gente = this.gente.filter(a => a.t < a.dura); for (const b of this.basura) if (b.ya) b.ya += dt; this.basura = this.basura.filter(b => b.ya < .5);
      for (const q of this.pisa) { q.t += dt; if (q.k === 'platano' && !this.protegido && Math.hypot(q.x - p.x, q.z - p.z) < .62) { q.t = 99; this.aturde(1.2); this.texto(p.x, 2.2, p.z, '¡Resbaló!', MAL, 26); } } this.pisa = this.pisa.filter(q => q.t < q.dura);
      if (this.si('carritos') && (this.otro = (this.otro || 0) - dt) <= 0) { this.otro = 1.9; this.carro(''); } if (this.si('pasteles') && (this.torta = (this.torta || 0) - dt) <= 0) { this.torta = .75; const x = p.x + p.vx * .7 + azar(-1.4, 1.4), z = p.z + p.vz * .7 + azar(-1.4, 1.4); if (!dentro(x, z, .2)) this.tira(4, this.deTorta, { a: [x, z], de: [x, 8, z], alto: 0, dura: 1.05, k: 'pastel' }); this.deTorta = ''; }
      if (this.ola) { this.ola.z += dt * 15; for (let x = -X; x <= X; x += 1.6) { this.puntos += this.limpia(x, this.ola.z, 1.6); } if (Math.random() < dt * 40) this.chispas(azar(-6, 6) + p.x, 1.4, this.ola.z, 5, ESPUMA, 320, 8); if (this.ola.z > Z + 1) this.ola = null; }
    }
    cae(t) {
      if (this.gana) return; this.suena(t.k === 'pastel' ? 'n-cae' : 'n-lodo', .35 + Math.min(.4, t.n * .02), azar(.8, 1.2), 70); this.chispas(t.x, .3, t.z, 8, t.k === 'pastel' ? ['#fff7ea', '#ffb7cf'] : LODO, 260, 8); if (Math.hypot(t.x - this.p.x, t.z - this.p.z) < .85) { if (this.protegido) this.texto(this.p.x, 2.2, this.p.z, '¡Bloqueado!', BIEN, 22); else this.aturde(1); }
      if (this.resbaloso) { this.chispas(t.x, .3, t.z, 8, ESPUMA, 300, 6); return; } const r = this.ensucia(t.x, t.z, t.n); if (r > .05) this.cola.push({ k: 'bola', n: r, de: '' }); this.nombre(t.de, t.x, t.z); if (Math.random() < .5) this.tirado(t.x + azar(-.8, .8), t.z + azar(-.8, .8));
    }
    /** Empuja hacia afuera de muebles y muros. */
    choca(o, r) { o.x = tope(o.x, -X + r, X - r); o.z = tope(o.z, -Z + r, Z - r); for (const q of MUEBLES) { const a = q[2] / 2 + r, b = q[3] / 2 + r, x = o.x - q[0], z = o.z - q[1]; if (Math.abs(x) < a && Math.abs(z) < b) { if (a - Math.abs(x) < b - Math.abs(z)) o.x = q[0] + Math.sign(x || 1) * a; else o.z = q[1] + Math.sign(z || 1) * b; } } }
    /** Camino por los pasillos hasta la mugre más cercana: devuelve el próximo punto. */
    camino(o, evita) {
      const a = tope(Math.floor(o.x + X), 0, GX - 1), b = tope(Math.floor(o.z + Z), 0, GZ - 1), V = this.V || (this.V = new Int16Array(GX * GZ)), cola = [b * GX + a]; V.fill(-1); V[cola[0]] = cola[0]; let m = -1;
      for (let i = 0; i < cola.length && m < 0; i++) { const k = cola[i], x = k % GX, z = Math.floor(k / GX); if (this.G[k] > 90 && !(evita && Math.hypot(x + .5 - X - evita.x, z + .5 - Z - evita.z) < 3)) { m = k; break; } for (const [e, f] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const c = x + e, d = z + f, q = d * GX + c; if (c < 0 || d < 0 || c >= GX || d >= GZ || V[q] >= 0 || !PASA[q]) continue; V[q] = k; cola.push(q); } }
      if (m < 0) return null; const l = [m]; while (V[l[0]] !== l[0]) l.unshift(V[l[0]]); const k = l[Math.min(l.length - 1, l.length > 2 ? 2 : 1)] ?? m; return [k % GX + .5 - X, Math.floor(k / GX) + .5 - Z];
    }
    camina(dt) {
      const p = this.p, preso = this.si('preso'), maq = this.si('maquina'), M = this.mando, V = this.v.velocidad / 150 * 6.2 * (this.si('patines') ? 1.55 : 1) * (maq ? 1.3 : 1) * (this.si('trofeo') ? 1.25 : 1) * (this.si('refresco') ? .5 : 1); let x = 0, z = 0, m = 0;
      if (preso) { p.vx *= Math.exp(-dt * 1.8); p.vz *= Math.exp(-dt * 1.8); } else {
        if (!this.gana) { if (M) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); x = M.x * c - M.y * s; z = -M.x * s - M.y * c; m = M.m; } else if (this.solo) { if (!this.meta || (this.piensa = (this.piensa || 0) - dt) <= 0 || Math.hypot(this.meta[0] - p.x, this.meta[1] - p.z) < .35) { this.piensa = .5; this.meta = this.camino(p); } if (this.meta) { x = this.meta[0] - p.x; z = this.meta[1] - p.z; const d = Math.hypot(x, z) || 1; x /= d; z /= d; m = .86; } } }
        const k = 1 - Math.exp(-dt * (M ? 26 : 12)); p.vx += (x * m * V - p.vx) * k; p.vz += (z * m * V - p.vz) * k;
      }
      p.x += p.vx * dt; p.z += p.vz * dt; this.choca(p, maq ? .6 : .42); p.v = Math.hypot(p.vx, p.vz); p.paso += dt * p.v * 1.9; if (m > .1 && !preso) p.rumbo = this.gira(p.rumbo, Math.atan2(x, z), 1 - Math.exp(-dt * (M ? 20 : 9)));
      // La cámara va detrás y gira con calma hacia donde camina; si camina hacia la cámara, no da vueltas.
      const d = Base3D.vuelta(p.rumbo - this.yaw); if (!this.gana && !preso && p.v > .5) this.yaw += (M ? Math.sin(d) * 1.9 * M.m : d * .95) * dt; this.cx += (p.x - this.cx) * (1 - Math.exp(-dt * 14)); this.cz += (p.z - this.cz) * (1 - Math.exp(-dt * 14)); if (this.gana) this.yaw += dt * .7;
      if (!preso && !this.gana) { const w = this.anchoDe, s = Math.sin(p.rumbo), c = Math.cos(p.rumbo); let q = 0; for (const l of [-1, 0, 1]) q += this.limpia(p.x + s * .85 + c * l * w * .55, p.z + c * .85 - s * l * w * .55, w * .62); q += this.limpia(p.x, p.z, Math.max(.75, w * .8)); if (q) { this.puntos += q; if ((this.friega = (this.friega || 0) - dt) <= 0) { this.friega = .17; this.suena('n-trapo', .28, azar(.9, 1.25), 90); } if (Math.random() < dt * 26) this.chispas(p.x + s, .15, p.z + c, 3, ESPUMA, 190, 6); this.junta = (this.junta || 0) + q; } if (this.junta > 40) { this.texto(p.x, 2.3, p.z, `−${miles(this.junta)} m²`, BIEN, 19); this.junta = 0; this.suena('n-agua', .3, azar(1, 1.3), 400); } }
    }
    get anchoDe() { return this.v.ancho / 24 * .74 * (this.si('jabon') ? 1.7 : 1) * (this.si('maquina') ? 2 : 1) * (this.si('trofeo') ? 2.4 : 1); }
    actua(a, dt) {
      const p = this.p; if (a.k === 'robot' || a.k === 'ayuda') { if ((a.piensa = (a.piensa || 0) - dt) <= 0 || !a.meta || Math.hypot(a.meta[0] - a.x, a.meta[1] - a.z) < .3) { a.piensa = .6; a.meta = this.camino(a, p) || this.camino(a); } if (a.meta) { const x = a.meta[0] - a.x, z = a.meta[1] - a.z, d = Math.hypot(x, z) || 1; a.rumbo = this.gira(a.rumbo, Math.atan2(x, z), 1 - Math.exp(-dt * 8)); a.x += x / d * 5 * dt; a.z += z / d * 5 * dt; a.paso += dt * 9; this.choca(a, .4); } this.puntos += this.limpia(a.x, a.z, .85); }
      else if (a.k === 'carrito') { a.z += a.d * 8.5 * dt; if (dentro(a.x, a.z, .1)) { a.t = 99; return; } if ((a.deja -= dt) <= 0) { a.deja = .22; const r = this.ensucia(a.x, a.z, 3); if (r > .05) this.cola.push({ k: 'bola', n: r, de: '' }); } if (Math.hypot(a.x - p.x, a.z - p.z) < 1 && !this.protegido) this.aturde(1.1); }
      else if (a.k === 'perro') { if (a.t > .8 && a.t < 5 && (a.deja -= dt) <= 0) { a.deja = .45; for (let i = 0; i < 3; i++) { const g = azar(0, 6.3), r = azar(1.2, 3.4), x = a.x + Math.cos(g) * r, z = a.z + Math.sin(g) * r; if (!dentro(x, z, .1)) this.tira(3, '', { a: [x, z], de: [a.x, .9, a.z], alto: 1, dura: .6 }); } } }
      else if (a.k === 'tubo') { if ((a.deja -= dt) <= 0 && this.tiros.length < 20) { a.deja = .24; const g = azar(-1.1, 1.1), r = azar(2, 7), x = a.x - Math.sign(a.x) * Math.cos(g) * r, z = a.z + Math.sin(g) * r; if (!dentro(x, z, .1)) this.tira(4, '', { a: [x, z], de: [a.x, 1.6, a.z], alto: 1.4 }); } }
      else if (a.k === 'monstruo') {
        if (a.t < 14) { const x = p.x - a.x, z = p.z - a.z, d = Math.hypot(x, z) || 1; a.x += x / d * 3.7 * dt; a.z += z / d * 3.7 * dt; this.choca(a, .7); if (d < 1.5 && !this.protegido) this.aturde(1.1); if ((a.deja -= dt) <= 0) { a.deja = .55; const r = this.ensucia(a.x, a.z, 4); if (r > .05) this.cola.push({ k: 'bola', n: r, de: '' }); this.tira(3, '', { de: [a.x, 2.4, a.z] }); } }
        else if (!a.rinde) { a.rinde = 1; this.cartel('', '¡El monstruo se rindió!', BIEN, 'mareado'); this.suena('gong', .6); this.charcoLimpio(a.x, a.z, 4); }
      }
    }

    // ---------- Dibujo ----------
    escena() {
      const m = this.m, p = this.p, R = this.reloj, v = this.s.vista, alto = v.vertical, W = this.anchoDe, dt = tope(R - (this.pinto || 0), 0, .1); this.pinto = R;
      const cerca = this.gana ? 4.2 : alto ? 6 : 5.6, sube = this.gana ? 2.5 : alto ? 5.6 : 4.2, s = Math.sin(this.yaw), c = Math.cos(this.yaw), ojo = [tope(this.cx - s * cerca, -X + .5, X - .5), sube, Math.max(-Z - 5, Math.min(Z - 1, this.cz - c * cerca))], T = [this.cx + s * (this.gana ? 0 : 1.9), .7, this.cz + c * (this.gana ? 0 : 1.9)], a = T[0] - ojo[0], b = T[2] - ojo[2], yaw = Math.atan2(a, b);
      m.mirar(ojo, yaw, Math.atan2(sube - T[1], Math.hypot(a, b)), alto ? 1.06 : .86); m.hueco = [p.x, .9, p.z, 1.5]; m.mugre(this.D, NX, NZ, this.version); if (ojo[2] > -Z + .4) this.fachada(m, this.tema);
      // Quien limpia.
      const P = this.pose, maq = this.si('maquina') && !this.gana, preso = this.si('preso'), q = { paso: p.paso, v: tope(p.v / 5, 0, 1), t: R, ancho: tope(W / .74, .8, 2.6) }; this.anima(P, this.gana ? 'feliz' : preso ? 'resbala' : maq ? 'sentada' : this.si('patines') ? 'patina' : 'limpia', q, dt, preso ? 20 : 15); const oro = this.si('trofeo') ? [.22, .14, .0] : null, gz = tope(Base3D.vuelta(p.rumbo - (this.r0 ?? p.rumbo)) * -1.4, -.22, .22); this.r0 = this.gira(this.r0 ?? p.rumbo, p.rumbo, 1 - Math.exp(-dt * 9));
      this.cuerpo('limpia', P, p.x, maq ? .08 : 0, p.z, this.gana ? this.yaw + Math.PI : p.rumbo, 1.08, { tinte: oro, gz }); if (maq) this.cuerpo('maquina', { disco: [0, R * 9, 0], volante: [0, gz * 3, 0], alto: Math.sin(R * 40) * .008 }, p.x, 0, p.z, p.rumbo, 1.12); m.plano(p.x, .03, p.z, maq ? 2.4 : 1.3, maq ? 2.8 : 1.3, [0, 0, 0], .38, 4, p.rumbo); if (oro) m.luz(p.x, 1, p.z, 1.9, [1, .82, .3], .55); if (this.si('jabon') && !maq) for (let i = 0; i < 5; i++) { const f = (R * .8 + i / 5) % 1; m.luz(p.x + Math.sin(p.rumbo) * .95 + Math.sin(i * 2.4) * W * .7, .1 + f * .7, p.z + Math.cos(p.rumbo) * .95 + Math.cos(i * 2.4) * .3, .1 + f * .1, [.8, 1, 1], .8 * (1 - f)); }
      for (const t of this.gente) if (t.t > 0) this.pintaActor(m, t, R);
      for (const t of this.basura) { const e = t.ya ? t.ya * 2 : 0, y = e ? e * 1.4 : 0, k = 1 - e; if (m.lejosDe(t.x, 0, t.z) > 26) continue; if (t.k) m.caja(t.x, y + .01, t.z, .3 * k, .13 * k, .42 * k, color(t.c), { giro: t.g + e * 5, tapa: color(t.c).map(x => Math.min(1, x * 1.15)) }); else m.tronco(t.x, y + .01, y + .3 * k, t.z, .11 * k, .11 * k, color(t.c), { lados: 7, tapa: [.87, .9, .92], giro: t.g }); }
      for (const t of this.pisa) { const k = Math.min(1, t.t * 5, (t.dura - t.t) * 3); if (t.k === 'refresco') { m.plano(t.x, .035, t.z, 6 * k, 6 * k, [1, .45, .08], .6); this.dibujo3('refresco', t.x + 1, 0, t.z + 1, .8 * k); } else { m.plano(t.x, .03, t.z, .8, .8); this.dibujo3('platano', t.x, .02, t.z, .5 * k); } }
      for (const t of this.tiros) { if (t.t < 0) continue; const f = t.t / t.dura, y = t.y0 * (1 - f) + Math.sin(f * 3.14) * t.alto, x = t.x0 + (t.x - t.x0) * f, z = t.z0 + (t.z - t.z0) * f; m.plano(t.x, .035, t.z, 1.6 * t.r * f + .4, 1.6 * t.r * f + .4, [.1, .04, 0], .2 + .3 * f); this.dibujo3(t.k, x, y + .2, z, t.r * 1.2, { medio: true, giro: t.g * f }); }
      if (this.ola) for (let i = -8; i <= 8; i++) this.dibujo3('ola', i * 1.6, Math.sin(R * 9 + i) * .15 - .1, this.ola.z, 2.9, { v: i % 2 === 0 });
      for (const [x, z] of [[-10.6, -13], [-10.6, -13.7], [-10.6, -14.4]]) { m.plano(x, .03, z, 1.2, .9); this.dibujo3('carrito', x, 0, z, 1.25); } this.dibujo3('letrero', 5.4, 0, -9.6, .95); m.plano(5.4, .03, -9.6, .7, .5);
      // Destellos en lo que ya quedó limpio.
      if (!this.quieta) for (let i = 0; i < 10; i++) { const k = Math.floor(R * .7 + i / 10), q = CAMPO[(i * 137 + k * 91) % CAMPO.length], f = (R * .7 + i / 10) % 1, g = Math.floor(q[1] + Z) * GX + Math.floor(q[0] + X); if (this.G[g] < 200) { const s = Math.sin(f * 3.14); m.luz(q[0], .12, q[1], .22 * s, [1, 1, 1], .9 * s); m.luz(q[0], .12, q[1], .07 * s, [1, 1, 1], 1); } }
    }
    pintaActor(m, a, R) {
      const q = Math.min(1, a.t * 4, (a.dura - a.t) * 3); if (q <= 0) return; if (a.k === 'aro') { const f = a.t / a.dura, r = a.r * (.5 + f * .8); for (let i = 0; i < 12; i++) { const g = i / 12 * 6.28 + a.r; m.luz(a.x + Math.cos(g) * r, .15 + Math.sin(f * 3.14) * .7, a.z + Math.sin(g) * r, .42 * (1 - f) + .08, [.75, .95, 1], .85 * (1 - f)); } m.plano(a.x, .04, a.z, r * 2.2, r * 2.2, [.8, .97, 1], .55 * (1 - f), 5); return; }
      m.plano(a.x, .03, a.z, a.k === 'monstruo' || a.k === 'escupe' ? 3 : 1.4, a.k === 'monstruo' || a.k === 'escupe' ? 2.4 : 1.2);
      if (a.k === 'robot') this.cuerpo('robot', { cepillo: [0, R * 12, 0], alto: 0 }, a.x, .02, a.z, a.rumbo, 1.15 * q); else if (a.k === 'ayuda') { if (!a.pose) a.pose = {}; this.anima(a.pose, 'limpia', { paso: a.paso, v: .8, t: R, ancho: 1 }, .03); this.cuerpo('limpia', a.pose, a.x, 0, a.z, a.rumbo, .9 * q, { tinte: [-.12, .02, .16] }); }
      else if (a.k === 'carrito') this.dibujo3('carrito', a.x, 0, a.z, 1.5, { giro: Math.sin(R * 26) * .04, v: a.d > 0 }); else if (a.k === 'perro') { const s = a.t > .8 && a.t < 5; this.dibujo3('perro', a.x + (s ? Math.sin(R * 46) * .06 : 0), 0, a.z, 1.7 * q, { giro: s ? Math.sin(R * 38) * .07 : 0, sx: s ? 1 + Math.sin(R * 40) * .06 : 1 }); }
      else if (a.k === 'tubo') this.dibujo3('tubo', a.x, .5, a.z, 2.2 * q, { giro: Math.sin(R * 30) * .03, v: a.x > 0 }); else { const r = a.k === 'monstruo' && a.t > 14; this.dibujo3(r ? 'mareado' : 'monstruo', a.x, 0, a.z, (r ? 2.4 : 3.3) * q, { sx: 1 + Math.sin(R * 7) * .05, sy: 1 - Math.sin(R * 7) * .05, giro: r ? 0 : Math.sin(R * 3.5) * .06 }); }
    }
    pintaMundo(g, v, L) {
      const u = this.u, R = this.reloj, p = this.p; for (const n of this.nombres) if (n.t < 8) this.dice3(g, L, n.de, n.x, .5 + Math.min(1, n.t * 2) * .5, n.z, 16, n.c); for (const t of this.tiros) if (t.t > 0 && t.de) { const f = t.t / t.dura; this.dice3(g, L, t.de, t.x0 + (t.x - t.x0) * f, t.y0 * (1 - f) + Math.sin(f * 3.14) * t.alto + .9, t.z0 + (t.z - t.z0) * f, 17); } for (const a of this.gente) if (a.de && a.t > 0) this.dice3(g, L, a.de, a.x, { monstruo: 3.5, escupe: 3.5, tubo: 2.8, perro: 1.9, ayuda: 1.8 }[a.k] || 1.3, a.z, 16, a.malo ? '#ff9d80' : BIEN);
      if (this.si('preso')) { const q = this.en(p.x, 2, p.z); if (q) for (let i = 0; i < 3; i++) { g.fillStyle = ORO; g.beginPath(); g.arc(q[0] + Math.cos(R * 6 + i * 2.1) * 26 * u, q[1] + Math.sin(R * 6 + i * 2.1) * 8 * u, 5 * u, 0, 7); g.fill(); } }
      if (this.si('apagon')) { const k = Math.min(1, (this.hasta.apagon - R) * 2), q = this.en(p.x + Math.sin(p.rumbo) * 1.2, .5, p.z + Math.cos(p.rumbo) * 1.2) || [v.x + v.ancho / 2, v.y + v.alto / 2], r = Math.min(v.ancho, v.alto) * .36, d = g.createRadialGradient(q[0], q[1], r * .3, q[0], q[1], r); d.addColorStop(0, 'rgba(6,3,12,0)'); d.addColorStop(1, `rgba(6,3,12,${.93 * k})`); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); }
      const d = g.createLinearGradient(0, v.y, 0, this.C.y + 20 * u); d.addColorStop(0, 'rgba(20,10,12,.72)'); d.addColorStop(1, 'rgba(20,10,12,0)'); g.fillStyle = d; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, this.C.y - v.y + 60 * u);
    }
  }
  const O = {
    clave: 'super', ref: 'lista', renglones: true, palanca: true, columnas: ['LIMPIAR', 'ENSUCIAR'], rotulo: 'SUCIEDAD RESTANTE', unidad: ['m²', 'm²'], corto: 'm²', simple: 'bola', simpleBien: 'balde', poco: 5, tituloMio: 'Limpiar o ensuciar', premioIcono: 'feliz', mundos: MUNDOS, eventos: EVENTOS,
    bien: ['balde', 'robot2', 'olita', 'estrella'], dibujos: { bola: 'bola', carrito: 'carrito', tubo: 'tubo', monstruo: 'monstruo', balde: 'cubeta', robot2: 'robot', olita: 'ola', estrella: 'trofeo' }, dura: { jabon: 12, patines: 12, refresco: 14, cera: 10, apagon: 10, carritos: 15, maquina: 12, pasteles: 12, trofeo: 14 },
    opciones: [[1, 'Limpiar'], [2, 'Ensuciar']], si: /^(1|ayuda|ayudo|limpia|limpiar)$/, no: /^(2|lodo|ensucia|ensuciar|sucio)$/, logro: t => `¡${t.nombre} brillante!`, dica: 'Limpia sola. Arrastra para llevarla tú',
    mando: 'Apoya el dedo en cualquier parte y muévelo: es una palanca. En computadora, con las flechas.', ajustes: [['meta', 'Cuánta suciedad hay al empezar', n => `${miles(n)} m²`], ['velocidad', 'Qué tan rápido camina', miles], ['victorias', 'Victorias para ser campeón', n => n ? miles(n) : 'sin meta']],
    reglas: () => [['feliz', 'Cómo se gana', 'El número grande es la suciedad que falta. Al llegar a cero el súper queda brillante, suma una victoria y se abre otro.'], ['lodo', 'Si le cae lodo encima', 'Se queda aturdida un momento y el piso se sigue ensuciando.'], ['jabon', 'Escribe 1 o 2', 'Con 1 limpian un pedazo y sus regalos restan suciedad; con 2 tiran lodo con su nombre y sus regalos la suman.']],
  };
  const premios = [['balde', 1, 5], ['bola', 1, 5], ['balde', 10, 50], ['carrito', 10, 50], ['robot2', 30, 150], ['bola', 30, 150], ['olita', 100, 500], ['tubo', 100, 500], ['estrella', 500, 2500], ['monstruo', 500, 2500]].map(([k, monedas, da]) => ({ k, monedas, da, unidad: 'm²' }));
  Juegos.registrar('super', {
    titulo: 'Súper brillante', musica: 'super', Juego: Super, pixeles: 9e5, transparente: true, icono: iconos('super'), pruebas: [['Rosa', 1], ['10 monedas', 10], ['30', 30], ['100', 100], ['500', 500], ['1000', 1000]],
    edicion: { bien: O.bien, formas: { balde: 'Limpia: cubetazo', robot2: 'Limpia: robot', olita: 'Limpia: ola de espuma', estrella: 'Limpia: trapeador de oro', bola: 'Ensucia: bolas de lodo', carrito: 'Ensucia: carrito con lodo', tubo: 'Ensucia: tubería', monstruo: 'Ensucia: monstruo' }, dibujos: O.dibujos, premios, eventos: EVENTOS,
      valores: [{ k: 'meta', nombre: 'Suciedad al empezar', v: 1500, min: 50, max: 1000000, unidad: 'm²' }, { k: 'velocidad', nombre: 'Rapidez al caminar', v: 150, min: 50, max: 500, unidad: 'normal: 150' }, { k: 'ancho', nombre: 'Ancho del trapeador', v: 24, min: 12, max: 90, unidad: 'normal: 24' }, { k: 'mancha', nombre: 'Tamaño de cada charco', v: 6, min: 1, max: 60, unidad: 'normal: 6' }, VICTORIAS, { k: 'solas', nombre: 'Un evento por sorpresa cada', v: 60, min: 0, max: 3600, unidad: 'segundos (0, nunca)' }] },
  });
})();
