'use strict';
/* La pista de Escape del dragón: calle que se curva hacia el horizonte, casas, vagones y personajes. WebGL directo, sin librerías. */
const PistaEscape = (() => {
  /** Dónde está cada dibujo en su lámina: x, y, ancho, alto y centro del cuerpo. Lo escribe la lámina al armarse. */
  const LAMINAS = {"g":{"corazon":[4,648,99,112,0.5],"amigo":[111,648,210,150,0.5],"gana":[4,4,131,214,0.505],"c1":[143,4,127,193,0.5],"portal":[278,4,195,193,0.5],"df1":[481,4,186,176,0.499],"aceite":[675,4,190,167,0.483],"niebla":[4,226,213,164,0.502],"hueco":[225,226,200,155,0.493],"meteoro":[433,226,133,145,0.479],"df2":[574,226,224,142,0.498],"vagon":[806,226,132,136,0.503],"espiral":[4,398,124,121,0.502],"reloj":[136,398,80,120,0.491],"cohete":[224,398,116,118,0.529],"bola":[348,398,124,118,0.445],"moneda":[480,398,114,117,0.495],"zapatos":[602,398,132,117,0.46],"bolsa":[742,398,124,116,0.478],"estrella":[874,398,121,115,0.492],"iman":[4,527,133,114,0.485],"escudo":[145,527,110,112,0.498],"conos":[263,527,122,112,0.501],"alas":[393,527,146,107,0.5],"patineta":[547,527,130,90,0.463]},"ciudad":{"casa2":[4,4,218,406,0.501],"deco2":[230,4,217,403,0.468],"deco1":[455,4,184,388,0.502],"casa1":[647,4,211,380,0.499],"alta":[4,418,242,247,0.502],"frente":[254,418,220,227,0.503],"lado":[482,418,251,211,0.493],"baja":[741,418,239,125,0.496]},"selva":{"deco2":[4,4,243,353,0.51],"casa2":[255,4,240,352,0.503],"casa1":[503,4,224,351,0.499],"deco1":[735,4,239,348,0.493],"alta":[4,365,241,291,0.488],"frente":[253,365,229,275,0.497],"lado":[490,365,244,228,0.496],"baja":[742,365,247,138,0.491]},"volcan":{"deco1":[4,4,131,377,0.5],"casa1":[143,4,244,352,0.494],"deco2":[395,4,259,339,0.436],"casa2":[662,4,247,330,0.499],"frente":[4,389,213,295,0.499],"alta":[225,389,248,285,0.495],"lado":[481,389,257,259,0.504],"baja":[746,389,255,136,0.502]},"nieve":{"deco2":[4,4,169,348,0.484],"casa1":[181,4,241,340,0.496],"deco1":[430,4,197,331,0.504],"casa2":[635,4,250,324,0.508],"alta":[4,360,234,287,0.499],"frente":[246,360,208,251,0.496],"lado":[462,360,273,189,0.495],"baja":[743,360,252,118,0.505]}};
  const CARRIL = 2.4, LEJOS = 128, LUZ = [-.48, .76, -.44], F = 10, MAXD = 700;
  // Ninguna punta (attribute) puede llamarse como un uniforme: el visor de Android lo rechaza y no sale nada.
  const VS = `attribute vec3 p; attribute vec2 tx; attribute vec4 c; attribute float s; uniform mat4 m; uniform vec2 curva; varying vec2 u; varying vec4 col; varying float z; varying float luz;
    void main() { float d = max(p.z, 0.); gl_Position = m * vec4(p.x + curva.x * d * d, p.y - curva.y * d * d, p.z, 1.); u = tx; col = c; z = p.z; luz = s; }`;
  const FS = `precision highp float; uniform sampler2D t; uniform vec3 niebla; uniform vec2 lejos; uniform float corta; varying vec2 u; varying vec4 col; varying float z; varying float luz;
    void main() { vec4 c = texture2D(t, u); if (c.a < corta) discard; if (corta > .1) c = vec4(c.rgb / c.a, 1.); float f = smoothstep(lejos.x, lejos.y, z); vec3 r = mix(c.rgb * col.rgb, niebla * c.a * (1. - luz), f); gl_FragColor = vec4(r, c.a * (1. - luz)) * col.a; }`;
  const VS_CIELO = `attribute vec3 p; varying vec2 k; void main() { k = p.xy; gl_Position = vec4(p.xy, 0., 1.); }`;
  const FS_CIELO = `precision highp float; uniform sampler2D t; uniform vec2 f; uniform vec3 g; uniform vec3 niebla; uniform float tapa; varying vec2 k;
    void main() { float y = atan(k.y * f.y) - g.x, x = atan(k.x * f.x); vec3 c = texture2D(t, vec2(g.y + x * g.z, clamp(.8 - (y + .13) / 1.02, .004, .97))).rgb; gl_FragColor = vec4(mix(c, niebla, max(tapa, smoothstep(.02, -.17, y) * .75)), 1.); }`;

  /** El piso de cada mundo se dibuja aquí mismo: nítido y sin gastar descarga. Abarca 14 metros de lado y se repite. */
  function piso(tema) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), M = 512 / 14, X = x => 256 + x * M; let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.fillStyle = tema.acera; g.fillRect(0, 0, 512, 512); g.fillStyle = tema.calle; g.fillRect(X(-3.75), 0, 7.5 * M, 512);
    if (tema.losas) { for (let y = 0; y < 8; y++) for (let k = -3; k < 3; k++) { const v = r() * .08 - .035; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v * 2})`; g.fillRect(X(k * 1.25) + 1.5, y * 64 + 1.5, 1.25 * M - 3, 61); } }
    for (let k = 0; k < 2600; k++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; const q = 1 + r() * 3; g.fillRect(r() * 512, r() * 512, q, q); }
    for (let y = 0; y < 8; y++) for (const l of [-1, 1]) for (let k = 0; k < 3; k++) { g.fillStyle = (y + k) % 2 ? 'rgba(255,255,255,.03)' : `rgba(0,0,0,${tema.losas ? .05 : .1})`; g.fillRect(l < 0 ? k * 1.05 * M : 512 - (k + 1) * 1.05 * M, y * 64, 1.05 * M - 2, 62); }
    if (tema.grietas) { g.lineCap = 'round'; for (let k = 0; k < 13; k++) { let x = X(-3.4 + r() * 6.8), y = r() * 460; for (const [w, o] of [[7, .2], [2.4, .95]]) { g.strokeStyle = tema.grietas; g.globalAlpha = o; g.lineWidth = w; g.beginPath(); let a = x, b = y, q = s; g.moveTo(a, b); for (let j = 0; j < 4; j++) { a += r() * 34 - 17; b += r() * 17; g.lineTo(a, b); } g.stroke(); if (w > 5) s = q; } } g.globalAlpha = 1; }
    // Raya entre carriles y orillas con luz.
    g.fillStyle = tema.raya; for (const x of [-1.2, 1.2]) for (let y = 0; y < 4; y++) g.fillRect(X(x) - 3, y * 128 + 14, 6, 74);
    for (const x of [-3.75, 3.75]) { const l = g.createLinearGradient(X(x) - 20, 0, X(x) + 20, 0); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(.5, tema.orilla); l.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = .55; g.fillStyle = l; g.fillRect(X(x) - 20, 0, 40, 512); g.globalAlpha = 1; g.fillStyle = tema.orilla; g.fillRect(X(x) - 3.5, 0, 7, 512); }
    return c;
  }
  /** Un disco suave: sombras, brillos y, en su centro, color liso. */
  function disco() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), l = g.createRadialGradient(32, 32, 9, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.35, 'rgba(255,255,255,.72)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); return c; }

  class Pista {
    /** Devuelve null si este navegador no puede con WebGL. */
    static nuevo(lienzo, ruta) { try { const m = new Pista(lienzo, ruta); return m.g ? m : null; } catch (e) { Pista.falla = String(e.message || e).slice(0, 90); return null; } }
    constructor(lienzo, ruta) {
      this.lienzo = lienzo; this.ruta = ruta; const o = { alpha: false, antialias: true, depth: true, powerPreference: 'high-performance' };
      this.g = lienzo.getContext('webgl', o) || lienzo.getContext('webgl') || lienzo.getContext('experimental-webgl'); if (!this.g) return;
      this.firme = { suelo: this.monton(3200), liso: this.monton(3200), mundo: this.monton(5200) }; this.tiras = new Float32Array(MAXD * 4 * F); this.info = []; this.nd = 0; this.sale = new Float32Array(MAXD * 6 * F);
      lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdido = true; });
      lienzo.addEventListener('webglcontextrestored', () => { this.perdido = false; this.preparar(); if (this.tema) this.poner(this.tema); });
      this.preparar();
    }
    monton(n) { return { d: new Float32Array(n * F), n: 0, max: n }; }
    programa(v, f, puntas = ['p', 'tx', 'c', 's']) {
      const g = this.g, p = g.createProgram(); for (const [t, c] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const s = g.createShader(t); g.shaderSource(s, c); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
      puntas.forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p));
      const u = {}; return { p, u: n => n in u ? u[n] : (u[n] = g.getUniformLocation(p, n)) };
    }
    preparar() {
      const g = this.g; this.T = {}; this.P = this.programa(VS, FS); this.C = this.programa(VS_CIELO, FS_CIELO); this.K = new HuesosEscape.Cuerpos(g, (v, f, p) => this.programa(v, f, p)); this.b = g.createBuffer(); this.bCielo = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.bCielo); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), g.STATIC_DRAW);
      g.disable(g.CULL_FACE); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.sube(this.T.liso = g.createTexture(), disco(), false); this.baja('escape-gente');
    }
    sube(t, i, repite) {
      const g = this.g; g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, repite || g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, repite || g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.generateMipmap(g.TEXTURE_2D);
      const x = repite && g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); t.lista = true;
    }
    baja(n, repite) {
      if (this.T[n]) return; const g = this.g, t = this.T[n] = g.createTexture(), i = new Image(); if (n === 'escape-gente') PistaEscape.gente = i;
      i.onload = () => { if (!this.perdido && !g.isContextLost() && this.T[n] === t) this.sube(t, i, repite); }; Juegos.util.insiste(i, `${this.ruta}arte/${n}.webp`);
    }
    /** Cambia de mundo: solo queda en memoria lo que se ve. */
    poner(tema) {
      const g = this.g; for (const n of Object.keys(this.T)) if (n !== 'liso' && n !== 'escape-gente') { g.deleteTexture(this.T[n]); delete this.T[n]; }
      this.tema = tema; this.L = LAMINAS[tema.clave]; this.lam = `escape-${tema.clave}-lamina`; this.baja(this.lam); this.baja(tema.cielo, g.MIRRORED_REPEAT); this.sube(this.T.suelo = g.createTexture(), piso(tema), g.REPEAT);
    }
    get listo() { return !!this.tema && ['escape-gente', this.lam, this.tema.cielo].every(n => this.T[n] && this.T[n].lista); }
    mirar(o) {
      const a = this.lienzo.width / this.lienzo.height, f = Math.tan(o.fov / 2), s = Math.sin(o.pitch), c = Math.cos(o.pitch), n = .3, l = 260, A = (l + n) / (l - n), B = -2 * l * n / (l - n); this.cam = { ...o, a, f, s, c };
      const W = [0, -s, c], w = -(W[1] * o.y + W[2] * o.z), U = [0, c, s], h = -(U[1] * o.y + U[2] * o.z);
      this.m = new Float32Array([1 / (f * a), 0, 0, 0, 0, U[1] / f, A * W[1], W[1], 0, U[2] / f, A * W[2], W[2], -o.x / (f * a), h / f, A * w + B, w]); for (const k in this.firme) this.firme[k].n = 0; this.nd = 0; this.cuerpos = [];
    }
    /** De un punto de la pista a la pantalla: 0..1 en cada lado, y a qué distancia está. Nulo si queda detrás. */
    ver(x, y, z) { const { f, a, s, c, curva } = this.cam, d = Math.max(z, 0) ** 2, X = x + curva[0] * d - this.cam.x, Y = y - curva[1] * d - this.cam.y, Z = z - this.cam.z, w = -s * Y + c * Z; if (w < .5) return null; return [.5 + X / w / f / a / 2, .5 - (c * Y + s * Z) / w / f / 2, w]; }
    punta(D, o, x, y, z, u, v, r, g, b, a, l) { D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = u; D[o + 4] = v; D[o + 5] = r; D[o + 6] = g; D[o + 7] = b; D[o + 8] = a; D[o + 9] = l; }
    /** Una cara firme: cuatro esquinas (abajo izquierda, abajo derecha, arriba izquierda, arriba derecha) y su trozo de lámina. */
    cara(m, e, uv, r = 1, g = r, b = r) {
      const q = this.firme[m]; if (q.n + 6 > q.max) return; const [u, v, w, h] = uv, p = [[u, v + h], [u + w, v + h], [u, v], [u + w, v]];
      for (const i of [0, 1, 2, 2, 1, 3]) this.punta(q.d, q.n++ * F, e[i * 3], e[i * 3 + 1], e[i * 3 + 2], p[i][0], p[i][1], r, g, b, 1, 0);
    }
    uv(k) { const p = this.L[k]; return [p[0] / 1024, p[1] / 1024, p[2] / 1024, p[3] / 1024]; }
    liso(e, r, g, b) { this.cara('liso', e, [.5, .5, 0, 0], r, g, b); }
    /** Un dibujo parado que mira a la cámara. `l` es la lámina: g (gente) o m (mundo). */
    pon(l, k, x, y, z, alto, o = {}) {
      if (this.nd >= MAXD || z < this.cam.z + .6 || z > LEJOS) return; const p = l === 'g' ? LAMINAS.g[k] : this.L[k], { v, giro = 0, al = 1, ancho = 1, medio, r = 1, g = 1, b = 1, luz = 0, capa = 0 } = o, W = 1024, w = alto * p[2] / p[3] * ancho, cx = v ? 1 - p[4] : p[4], X = -w * (medio ? .5 : cx), Y = medio ? -alto / 2 : 0, C = Math.cos(giro), S = Math.sin(giro), D = this.tiras; let u0 = p[0] / W, u1 = (p[0] + p[2]) / W; if (v) [u0, u1] = [u1, u0];
      const v0 = p[1] / 1024, v1 = (p[1] + p[3]) / 1024, e = this.nd * 4 * F, q = (i, a, c, u, t) => this.punta(D, e + i * F, x + a * C - c * S, y + a * S + c * C, z, u, t, r, g, b, al, luz); q(0, X, Y, u0, v1); q(1, X + w, Y, u1, v1); q(2, X, Y + alto, u0, v0); q(3, X + w, Y + alto, u1, v0); this.info[this.nd++] = { z: z - capa, t: l === 'g' ? 'escape-gente' : this.lam };
    }
    /** Algo pegado al piso: sombra, mancha o franja de aviso. Con `k` usa un dibujo de la gente. */
    plano(k, x, z, w, h, o = {}) {
      if (this.nd >= MAXD || z + h / 2 < this.cam.z + .6 || z > LEJOS) return; const { r = 0, g = 0, b = 0, al = .4, luz = 0, y = .03, lleno } = o, p = k && LAMINAS.g[k], D = this.tiras, e = this.nd * 4 * F, u = p ? p.slice(0, 4).map(x => x / 1024) : lleno ? [.5, 0, 0, 1] : [0, 0, 1, 1], q = (i, a, c, s, t) => this.punta(D, e + i * F, x + a * w / 2, y, z + c * h / 2, s, t, r, g, b, al, luz);
      q(0, -1, -1, u[0], u[1] + u[3]); q(1, 1, -1, u[0] + u[2], u[1] + u[3]); q(2, -1, 1, u[0], u[1]); q(3, 1, 1, u[0] + u[2], u[1]); this.info[this.nd++] = { z: z + h / 2 + .6, t: k ? 'escape-gente' : 'liso' };
    }
    lote(d, n) { const g = this.g; g.bindBuffer(g.ARRAY_BUFFER, this.b); g.bufferData(g.ARRAY_BUFFER, d.subarray(0, n * F), g.DYNAMIC_DRAW); [[3, 0], [2, 12], [4, 20], [1, 36]].forEach(([k, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, F * 4, o); }); }
    dibujar() {
      const g = this.g, T = this.T, c = this.cam, t = this.tema; if (this.perdido || !t) return; g.viewport(0, 0, this.lienzo.width, this.lienzo.height); g.clearColor(...t.niebla, 1); g.depthMask(true); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.activeTexture(g.TEXTURE0); const ata = x => { g.bindTexture(g.TEXTURE_2D, x); };
      if (T[t.cielo] && T[t.cielo].lista) { const P = this.C; g.disable(g.DEPTH_TEST); g.useProgram(P.p); ata(T[t.cielo]); g.uniform1i(P.u('t'), 0); g.uniform2f(P.u('f'), c.f * c.a, c.f); g.uniform3f(P.u('g'), c.pitch, t.centro + c.x * .004, t.ancho); g.uniform3fv(P.u('niebla'), t.niebla); g.uniform1f(P.u('tapa'), c.tapa || 0); g.bindBuffer(g.ARRAY_BUFFER, this.bCielo); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); for (const i of [1, 2, 3]) g.disableVertexAttribArray(i); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      if (!this.listo) return; const P = this.P; g.useProgram(P.p); g.uniform1i(P.u('t'), 0); g.uniformMatrix4fv(P.u('m'), false, this.m); g.uniform2fv(P.u('curva'), c.curva); g.uniform3fv(P.u('niebla'), t.niebla); g.uniform2fv(P.u('lejos'), c.niebla); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
      for (const [k, x, corta] of [['mundo', T[this.lam], .5], ['suelo', T.suelo, 0], ['liso', T.liso, 0]]) { const q = this.firme[k]; if (!q.n) continue; g.uniform1f(P.u('corta'), corta); ata(x); this.lote(q.d, q.n); g.drawArrays(g.TRIANGLES, 0, q.n); }
      this.K.dibujar(this.cuerpos, this.m, c, t, LUZ);
      // Lo suave va de lejos a cerca, y lo que comparte lámina sale de una vez.
      const n = this.nd; if (!n) return; g.useProgram(P.p); const orden = Array.from({ length: n }, (_, i) => i).sort((a, b) => this.info[b].z - this.info[a].z), O = this.sale, D = this.tiras; let j = 0; for (const i of orden) for (const k of [0, 1, 2, 2, 1, 3]) { const a = (i * 4 + k) * F; for (let e = 0; e < F; e++) O[j++] = D[a + e]; }
      g.enable(g.BLEND); g.depthMask(false); g.uniform1f(P.u('corta'), .01); this.lote(O, n * 6); for (let a = 0; a < n;) { const x = this.info[orden[a]].t; let b = a + 1; while (b < n && this.info[orden[b]].t === x) b++; ata(T[x]); g.drawArrays(g.TRIANGLES, a * 6, (b - a) * 6); a = b; } g.disable(g.BLEND); g.depthMask(true);
    }
    cerrar() { const x = this.g && this.g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  }
  return { Pista, LAMINAS, CARRIL, LEJOS };
})();
