'use strict';
/* El mundo del pollo: terreno con lomas, cielo y miles de dibujos que siempre miran a la cámara. WebGL directo, sin librerías. */
const MundoPollo = (() => {
  /** Dónde está cada dibujo en su lámina: x, y, ancho, alto, centro del cuerpo y alto que ocupa (0 a 1). Lo escribe la lámina al armarse. */
  const LAMINAS = {"p":{"maiz":[4,1876,148,160,0.5,0.96],"brisa":[160,1876,144,150,0.5,0.96],"espanta":[312,1876,141,164,0.5,0.96],"mandado":[461,1876,130,160,0.5,0.96],"viento":[599,1876,125,164,0.5,0.96],"amigo":[732,1876,133,166,0.5,0.96],"gallo":[3,3,336,367,0.519,1.111],"avestruz":[345,3,298,340,0.504,1.031],"caja":[649,3,244,329,0.504,0.998],"gallina":[899,3,277,320,0.489,0.971],"portal":[1182,3,299,309,0.499,0.938],"zorro":[1487,3,286,306,0.554,0.928],"e1":[1779,3,231,300,0.522,0.908],"e4":[3,376,245,299,0.505,0.906],"me1":[254,376,249,298,0.518,0.93],"halcon":[509,376,325,298,0.502,0.902],"me2":[840,376,229,292,0.495,0.914],"pe1":[1075,376,219,291,0.5,0.91],"ml1":[1300,376,257,291,0.541,0.939],"pe2":[1563,376,190,289,0.45,0.902],"l1":[1759,376,270,289,0.557,0.904],"gana":[3,681,242,289,0.501,0.902],"l3":[251,681,258,288,0.564,0.9],"pl1":[515,681,238,288,0.56,0.93],"e2":[759,681,211,286,0.507,0.865],"e3":[976,681,211,285,0.521,0.863],"ml2":[1193,681,256,279,0.543,0.9],"pl2":[1455,681,241,272,0.557,0.879],"canon":[1702,681,335,272,0.547,0.824],"l2":[3,976,265,269,0.56,0.84],"golpe":[274,976,314,261,0.539,0.814],"avion":[594,976,347,258,0.49,0.781],"topo":[947,976,310,253,0.526,0.766],"nido":[1263,976,301,249,0.501,0.756],"vuela":[1570,976,354,238,0.52,0.723],"recoge":[3,1251,277,237,0.563,0.74],"camion":[286,1251,324,227,0.45,0.688],"radar":[616,1251,150,225,0.521,0.977],"pone":[772,1251,293,220,0.522,0.666],"dmareo":[1071,1251,185,214,0.484,0.857],"df1":[1262,1251,167,212,0.484,0.883],"dplumas":[1435,1251,202,210,0.507,0.84],"iman":[1643,1251,203,208,0.525,0.904],"df2":[1852,1251,151,207,0.463,0.861],"escudo":[3,1494,195,205,0.502,0.893],"de1":[204,1494,144,201,0.48,0.836],"df3":[354,1494,173,195,0.504,0.814],"d3":[533,1494,227,183,0.493,0.73],"lazo":[766,1494,217,182,0.488,0.791],"d1":[989,1494,246,176,0.511,0.703],"d2":[1241,1494,211,176,0.492,0.703],"h5":[1458,1494,143,174,0.437,1.021],"trampa":[1607,1494,200,172,0.496,0.75],"de2":[1813,1494,120,171,0.482,0.713],"h4":[3,1705,130,162,0.511,0.951],"h3":[139,1705,116,147,0.495,0.867],"h2":[261,1705,110,139,0.498,0.82],"h0":[377,1705,110,137,0.499,0.805],"h1":[493,1705,109,137,0.498,0.809],"lodo":[608,1705,219,137,0.517,0.598],"dduerme":[833,1705,229,123,0.477,0.49]},"m":{"casa3":[3,3,456,439,0.501,0.934],"casa1":[465,3,464,419,0.499,0.891],"casa2":[935,3,455,416,0.506,0.885],"casa0":[1396,3,445,408,0.506,0.869],"a2":[3,448,238,299,0.49,0.997],"a1":[247,448,247,294,0.504,0.981],"a0":[500,448,263,289,0.499,0.963],"r3":[769,448,221,276,0.527,0.919],"r1":[996,448,248,275,0.504,0.916],"a3":[1250,448,262,271,0.499,0.903],"r2":[1518,448,266,270,0.485,0.9],"r0":[3,753,269,251,0.491,0.838],"m0":[278,753,134,125,0.5,0.5],"f0":[418,753,145,125,0.5,0.5],"m1":[569,753,139,125,0.5,0.5],"m2":[714,753,132,125,0.5,0.5],"m3":[852,753,149,125,0.5,0.5],"f3":[1007,753,143,125,0.5,0.5]},"b":{"g1":[4,4,306,270,0.509,1.234],"g2":[318,4,272,267,0.498,1.224],"k2":[598,4,102,267,0.497,0.99],"g3":[708,4,295,266,0.483,1.22],"g5":[1011,4,293,263,0.483,1.202],"av2":[1312,4,235,260,0.492,1.09],"k3":[1555,4,333,256,0.498,0.95],"t1":[4,282,277,248,0.539,0.855],"k1":[289,282,266,247,0.466,0.916],"z1":[563,282,256,228,0.558,0.93],"t2":[827,282,273,227,0.521,0.783],"g6":[1108,282,294,226,0.48,1.033],"z3":[1410,282,263,219,0.496,0.895],"g4":[1681,282,322,210,0.494,0.963],"av1":[4,538,339,204,0.483,0.855],"ga2":[351,538,241,203,0.523,0.877],"ga1":[600,538,232,189,0.512,0.82],"z2":[840,538,296,187,0.502,0.763],"x3":[1144,538,209,150,0.499,1.0],"x4":[1361,538,157,145,0.496,1.0],"x2":[1526,538,170,143,0.494,1.0],"choque":[1704,538,182,140,0.504,1.0],"moco":[4,750,171,140,0.493,1.0],"plumas":[183,750,171,139,0.498,1.0],"brillo":[362,750,150,139,0.505,1.0],"tierra":[520,750,179,131,0.494,1.0],"fuego":[707,750,148,125,0,1.0],"garra":[863,750,134,124,0.466,1.0],"x1":[1005,750,111,104,0.484,1.0],"polvo":[1124,750,166,104,0.486,1.0]}};
  /** Destellos y humo: no llevan luz ni sombra propias. */
  const LUCES = new Set(['x1', 'x2', 'x3', 'x4', 'polvo', 'tierra', 'garra', 'choque', 'plumas', 'moco', 'fuego', 'brillo']);
  const TODO = 2.2, RADIO = 110, ORILLA = 180, PASO = 3, LADO = ORILLA * 2 / PASO, N = 2600, PLANOS = 500;

  const alturaDe = (x, z) => { const r = Math.hypot(x, z) - RADIO; return 1.1 * Math.sin(x * .068 + 1) * Math.cos(z * .061) + .5 * Math.sin(x * .13 + z * .11) + (r > 0 ? Math.min(9, r * r * .022) : 0); };
  /** Un camino que sale de la casa y cruza el campo, y otro que une los graneros. */
  const caminoDe = (x, z) => Math.max(z > -44 && z < RADIO ? 1 - Math.abs(x - Math.sin(z * .07) * 9 * Math.min(1, (z + 42) * .03)) / 3.4 : 0, Math.abs(x) < 78 ? 1 - Math.abs(z - 30 - Math.sin(x * .05) * 9) / 3.4 : 0, 0);

  const VS_SUELO = `attribute vec3 p; attribute vec3 n; uniform mat4 m; uniform vec3 ojo; varying vec2 u; varying float l; varying float c; varying float d;
    void main() { gl_Position = m * vec4(p, 1.); u = p.xz; l = .74 + .42 * max(0., dot(normalize(vec3(n.x, 1., n.y)), normalize(vec3(-.55, .62, -.5)))); c = n.z; d = distance(p, ojo); }`;
  const FS_SUELO = `precision highp float; uniform sampler2D t; uniform vec3 niebla; uniform vec3 senda; varying vec2 u; varying float l; varying float c; varying float d;
    void main() { vec3 a = texture2D(t, u * .115).rgb, b = texture2D(t, vec2(u.y * .6 - u.x * .8, u.x * .6 + u.y * .8) * .029).rgb; vec3 k = mix(a, b, .45); float g = dot(a, vec3(.33));
      k = mix(k, senda * (.75 + g * .5), smoothstep(.32, .62, c + (g - .45) * .5) * .8); k *= l * mix(.86, 1.12, b.g); gl_FragColor = vec4(mix(k, niebla, smoothstep(38., 112., d)), 1.); }`;
  const VS_DIBUJO = `attribute vec2 q; attribute vec4 a; attribute vec4 b; attribute vec4 c; attribute vec4 e; uniform mat4 m; uniform vec3 der; uniform vec3 arr; uniform vec3 ojo; uniform float llano; varying vec2 u; varying vec4 col; varying vec2 k; varying float s; varying vec4 borde; varying float bruma; varying float lado;
    void main() { vec2 r = llano > .5 ? (q - .5) * b.xy : vec2((q.x - b.z) * b.x, (q.y - b.w) * b.y); float C = cos(a.w), S = sin(a.w); r = vec2(r.x * C - r.y * S, r.x * S + r.y * C); vec3 p = a.xyz + der * r.x + arr * r.y; if (llano > .5) p.y += r.x * b.z - r.y * b.w; gl_Position = m * vec4(p, 1.);
      u = vec2(c.x + q.x * c.z, c.y + (1. - q.y) * c.w); col = e; k = q * 2. - 1.; s = c.z == 0. ? 1. : 0.; gl_Position.z -= .0004 * gl_Position.w; vec3 h = p - ojo; float L = length(h); if (s < .5 && L > 38.) col.a *= 1. - smoothstep(66., 100., L); bruma = llano > .5 ? 0. : smoothstep(16., 90., L) * .6; lado = b.x < 0. ? -1. : 1.; borde = vec4(c.xy + .001, c.xy + c.zw - .001); }`;
  const FS_DIBUJO = `precision highp float; uniform sampler2D t; uniform sampler2D t2; uniform sampler2D t3; uniform vec3 niebla; varying vec2 u; varying vec4 col; varying vec2 k; varying float s; varying vec4 borde; varying float bruma; varying float lado;
    // Cuánto dibujo hay un poco más allá: donde se acaba hacia el sol brilla el canto, y donde se acaba al otro lado cae la sombra. Eso le da bulto.
    float hay(vec2 d) { vec2 q = clamp(u + d, borde.xy, borde.zw); return u.x > 3.5 ? texture2D(t3, vec2(q.x - 4., q.y), 2.).a : texture2D(t, q, 2.).a; }
    void main() { if (s > .5) { float d = dot(k, k); float f = 1. - smoothstep(.1, 1., d); gl_FragColor = vec4(col.rgb, 1.) * col.a * f; return; } vec4 c = u.x > 5.5 ? texture2D(t3, vec2(u.x - 6., u.y)) : u.x > 3.5 ? texture2D(t3, vec2(u.x - 4., u.y)) : u.x > 1.5 ? texture2D(t2, vec2(u.x - 2., u.y)) : texture2D(t, u); if (c.a < .02) discard;
      if (u.x < 1.5 || u.x > 3.5 && u.x < 5.5) { float sol = c.a * (1. - hay(vec2(-.0075 * lado, -.0085))), som = c.a * (1. - hay(vec2(.009 * lado, .010))); c.rgb = c.rgb * (1. - som * .42) + vec3(1., .88, .6) * sol * .34 * c.a; }
      if (u.x < 5.5) c.rgb *= mix(.80, 1.06, smoothstep(-1., .3, k.y)); c.rgb = mix(c.rgb, niebla * c.a, bruma); gl_FragColor = vec4(c.rgb * col.rgb, c.a) * col.a; }`;
  const VS_CIELO = `attribute vec2 q; varying vec2 k; void main() { k = q * 2. - 1.; gl_Position = vec4(k, .9999, 1.); }`;
  const FS_CIELO = `precision highp float; uniform sampler2D t; uniform vec3 frente; uniform vec3 der; uniform vec3 arr; uniform vec2 f; varying vec2 k;
    void main() { vec3 r = normalize(frente + der * k.x * f.x + arr * k.y * f.y); float v = .8 - asin(r.y) / 1.02; gl_FragColor = vec4(texture2D(t, vec2(abs(atan(r.x, -r.z)) / 3.14159, clamp(v, .004, .97))).rgb, 1.); }`;

  class Mundo {
    /** Devuelve null si este navegador no puede con WebGL. */
    static nuevo(lienzo, ruta) { try { const m = new Mundo(lienzo, ruta); return m.g ? m : null; } catch (e) { Mundo.falla = String(e.message || e).slice(0, 90); return null; } }
    constructor(lienzo, ruta) {
      this.lienzo = lienzo; this.ruta = ruta; const o = { alpha: false, antialias: false, depth: true, powerPreference: 'high-performance' };
      this.g = lienzo.getContext('webgl', o) || lienzo.getContext('webgl') || lienzo.getContext('experimental-webgl'); if (!this.g) return;
      if (!(this.inst = this.g.getExtension('ANGLE_instanced_arrays'))) { this.g = null; return; }
      this.datos = new Float32Array(N * 16); this.planos = new Float32Array(PLANOS * 16); this.orden = new Uint16Array(N); this.siguiente = new Int32Array(N); this.cajon = new Int32Array(1024); this.salida = new Float32Array(N * 16);
      this.cam = { ojo: [0, 5, 10], yaw: 0, pitch: .3, fov: 1 };
      lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdido = true; });
      lienzo.addEventListener('webglcontextrestored', () => { this.perdido = false; this.preparar(); if (this.tema) this.poner(this.tema); });
      this.preparar();
    }
    programa(v, f) {
      const g = this.g, p = g.createProgram(); for (const [t, c] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const s = g.createShader(t); g.shaderSource(s, c); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
      g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p));
      const u = {}; return { p, u: n => n in u ? u[n] : (u[n] = g.getUniformLocation(p, n)), a: n => 'a_' + n in u ? u['a_' + n] : (u['a_' + n] = g.getAttribLocation(p, n)) };
    }
    preparar() {
      const g = this.g; this.texturas = {}; this.pSuelo = this.programa(VS_SUELO, FS_SUELO); this.pDibujo = this.programa(VS_DIBUJO, FS_DIBUJO); this.pCielo = this.programa(VS_CIELO, FS_CIELO);
      const v = [], n = LADO + 1, i = [];
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = -ORILLA + b * PASO, z = -ORILLA + a * PASO; v.push(x, alturaDe(x, z), z, alturaDe(x - 1, z) - alturaDe(x + 1, z), alturaDe(x, z - 1) - alturaDe(x, z + 1), caminoDe(x, z)); }
      for (let a = 0; a < LADO; a++) for (let b = 0; b < LADO; b++) { const k = a * n + b; i.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
      const mete = (tipo, d) => { const b = g.createBuffer(); g.bindBuffer(tipo, b); g.bufferData(tipo, d, g.STATIC_DRAW); return b; };
      this.bSuelo = mete(g.ARRAY_BUFFER, new Float32Array(v)); this.iSuelo = mete(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(i)); this.cuantos = i.length; this.bCuadro = mete(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); this.bDatos = g.createBuffer();
      g.disable(g.CULL_FACE); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      this.lamina('p', 'pollo-gente'); this.lamina('m', 'pollo-campo'); this.lamina('b', 'pollo-malos');
    }
    textura(nombre, repite, mapas) {
      if (this.texturas[nombre]) return this.texturas[nombre];
      const g = this.g, t = g.createTexture(); t.lista = false; this.texturas[nombre] = t; const i = new Image(); if (nombre === 'pollo-gente') MundoPollo.gente = i;
      i.onload = () => { if (this.perdido || g.isContextLost()) return; g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i); const r = repite ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, r); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, r); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mapas ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (mapas) { g.generateMipmap(g.TEXTURE_2D); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x && repite) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); } t.lista = true; };
      Juegos.util.insiste(i, `${this.ruta}arte/${nombre}.webp`); return t;
    }
    lamina(k, n) { this.textura(n, false, true); }
    /** Cambia de mundo: solo queda en memoria el cielo que se ve. */
    poner(tema) { const g = this.g; for (const n of Object.keys(this.texturas)) if (/cielo|suelo/.test(n) && !n.endsWith('-' + tema.clave)) { g.deleteTexture(this.texturas[n]); delete this.texturas[n]; } this.tema = tema; this.textura('pollo-cielo-' + tema.clave, false, false); this.textura('pollo-suelo-' + tema.clave, true, true); }
    get listo() { return this.tema && ['pollo-gente', 'pollo-campo', 'pollo-malos', 'pollo-cielo-' + this.tema.clave, 'pollo-suelo-' + this.tema.clave].every(n => this.texturas[n] && this.texturas[n].lista); }
    mirar(ojo, yaw, pitch, fov) {
      const w = this.lienzo.width, h = this.lienzo.height, a = w / h, f = Math.tan(fov / 2), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const F = [sy * cp, -sp, -cy * cp], R = [cy, 0, sy], U = [sy * sp, cp, -cy * sp], n = .3, l = 260, A = (l + n) / (n - l), B = 2 * l * n / (n - l), d = V => -(V[0] * ojo[0] + V[1] * ojo[1] + V[2] * ojo[2]);
      const x = 1 / (f * a), y = 1 / f; this.cam = { ojo, yaw, pitch, F, R, U, f: [f * a, f] };
      this.m = new Float32Array([R[0] * x, U[0] * y, -F[0] * A, F[0], R[1] * x, U[1] * y, -F[1] * A, F[1], R[2] * x, U[2] * y, -F[2] * A, F[2], d(R) * x, d(U) * y, -d(F) * A + B, d(F)]);
      this.n = this.np = 0;
    }
    /** De un punto del mundo a la pantalla: 0..1 en cada lado, y a qué distancia está. Nulo si queda detrás. */
    ver(x, y, z) { const { ojo, F, R, U, f } = this.cam, a = x - ojo[0], b = y - ojo[1], c = z - ojo[2], d = a * F[0] + b * F[1] + c * F[2]; if (d < .5) return null; return [.5 + (a * R[0] + b * R[1] + c * R[2]) / d / f[0] / 2, .5 - (a * U[0] + b * U[1] + c * U[2]) / d / f[1] / 2, d]; }
    /** Un dibujo parado en (x, y, z), del tamaño `t`; `v` lo voltea, `giro` lo gira y `al` lo vuelve transparente. */
    pon(l, k, x, y, z, t = 1, v = false, giro = 0, al = 1, est = 1, r = 1, gg = 1, b = 1, medio = false) {
      if (this.n >= N) return; const { ojo, F, R, f } = this.cam, a = x - ojo[0], c = z - ojo[2], d = a * F[0] + (y - ojo[1]) * F[1] + c * F[2]; if (d < .8 || d > 98 || Math.abs(a * R[0] + c * R[2]) > d * f[0] + 7) return;
      const p = LAMINAS[l][k], h = p[5] * TODO * t, w = h * p[2] / p[3], i = this.n++, D = this.datos, L = l === 'p' ? 2048 : 2048, A = l === 'p' ? 2048 : 1024; let o = i * 16;
      // La lámina se distingue por el signo del ancho en la textura: 0..1 es la gente, 2..3 es el campo.
      const s = l === 'p' ? 0 : l === 'm' ? 2 : LUCES.has(k) ? 6 : 4; D[o++] = x; D[o++] = y; D[o++] = z; D[o++] = giro; D[o++] = v ? -w / Math.sqrt(est) : w / Math.sqrt(est); D[o++] = h * est; D[o++] = p[4]; D[o++] = medio ? .5 : 0; D[o++] = s + p[0] / L; D[o++] = p[1] / A; D[o++] = p[2] / L; D[o++] = p[3] / A; D[o++] = r; D[o++] = gg; D[o++] = b; D[o] = al;
      this.siguiente[i] = Math.max(0, Math.min(1023, d * 10 | 0));
    }
    /** Algo pegado al suelo: una sombra (sin dibujo) o un charco. */
    plano(k, x, z, w, h, r = 0, gg = 0, b = 0, al = .35, y = alturaDe(x, z)) {
      if (this.np >= PLANOS) return; const { ojo, F } = this.cam; if ((x - ojo[0]) * F[0] + (z - ojo[2]) * F[2] < -4) return; const D = this.planos, p = k && LAMINAS.p[k]; let o = this.np++ * 16;
      D[o++] = x; D[o++] = y + .06; D[o++] = z; D[o++] = 0; D[o++] = w; D[o++] = h; D[o++] = (alturaDe(x + .8, z) - alturaDe(x - .8, z)) / 1.6; D[o++] = (alturaDe(x, z + .8) - alturaDe(x, z - .8)) / 1.6; if (p) { D[o++] = p[0] / 2048; D[o++] = p[1] / 2048; D[o++] = p[2] / 2048; D[o++] = p[3] / 2048; } else { D[o++] = 0; D[o++] = 0; D[o++] = 0; D[o++] = 0; } D[o++] = r; D[o++] = gg; D[o++] = b; D[o] = al;
    }
    lote(datos, n, P) {
      const g = this.g; if (!n) return; g.bindBuffer(g.ARRAY_BUFFER, this.bDatos); g.bufferData(g.ARRAY_BUFFER, datos.subarray(0, n * 16), g.DYNAMIC_DRAW);
      ['a', 'b', 'c', 'e'].forEach((k, i) => { const a = P.a(k); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 4, g.FLOAT, false, 64, i * 16); this.inst.vertexAttribDivisorANGLE(a, 1); });
      this.inst.drawArraysInstancedANGLE(g.TRIANGLE_STRIP, 0, 4, n);
      ['a', 'b', 'c', 'e'].forEach(k => { const a = P.a(k); this.inst.vertexAttribDivisorANGLE(a, 0); g.disableVertexAttribArray(a); });
    }
    dibujar() {
      const g = this.g, T = this.texturas, c = this.cam, t = this.tema; if (this.perdido || !t) return; g.viewport(0, 0, this.lienzo.width, this.lienzo.height); g.clearColor(...t.niebla, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      const usa = (P, tex) => { g.useProgram(P.p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(P.u('t'), 0); };
      const cuadro = P => { const q = P.a('q'); g.bindBuffer(g.ARRAY_BUFFER, this.bCuadro); g.enableVertexAttribArray(q); g.vertexAttribPointer(q, 2, g.FLOAT, false, 0, 0); return q; };
      const cielo = T['pollo-cielo-' + t.clave], suelo = T['pollo-suelo-' + t.clave];
      const pintaCielo = () => { const P = this.pCielo; g.depthMask(false); usa(P, cielo); g.uniform3fv(P.u('frente'), c.F); g.uniform3fv(P.u('der'), c.R); g.uniform3fv(P.u('arr'), c.U); g.uniform2fv(P.u('f'), c.f); const q = cuadro(P); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disableVertexAttribArray(q); };
      g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true);
      if (suelo.lista) { const P = this.pSuelo, p = P.a('p'), n = P.a('n'); usa(P, suelo); g.uniformMatrix4fv(P.u('m'), false, this.m); g.uniform3fv(P.u('ojo'), c.ojo); g.uniform3fv(P.u('niebla'), t.niebla); g.uniform3fv(P.u('senda'), t.senda); g.bindBuffer(g.ARRAY_BUFFER, this.bSuelo); g.enableVertexAttribArray(p); g.vertexAttribPointer(p, 3, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(n); g.vertexAttribPointer(n, 3, g.FLOAT, false, 24, 12); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.iSuelo); g.drawElements(g.TRIANGLES, this.cuantos, g.UNSIGNED_SHORT, 0); g.disableVertexAttribArray(p); g.disableVertexAttribArray(n); }
      // El cielo va después del suelo: así solo se pinta lo que se ve.
      if (cielo.lista) pintaCielo();
      if (!T['pollo-gente'].lista || !T['pollo-campo'].lista || !T['pollo-malos'].lista) return;
      const P = this.pDibujo; g.enable(g.BLEND); g.depthMask(false); usa(P, T['pollo-gente']); g.uniform1i(P.u('t2'), 1); g.uniform1i(P.u('t3'), 2); g.uniform3fv(P.u('niebla'), t.niebla); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, T['pollo-malos']); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, T['pollo-campo']); g.uniformMatrix4fv(P.u('m'), false, this.m); g.uniform3fv(P.u('ojo'), c.ojo); const q = cuadro(P);
      g.uniform3f(P.u('der'), 1, 0, 0); g.uniform3f(P.u('arr'), 0, 0, -1); g.uniform1f(P.u('llano'), 1); this.lote(this.planos, this.np, P);
      // Se ordena por distancia con cajones: lo lejano primero.
      const C = this.cajon, D = this.datos, O = this.salida, sig = this.orden; C.fill(-1); for (let i = 0; i < this.n; i++) { const k = this.siguiente[i]; sig[i] = C[k] < 0 ? 65535 : C[k]; C[k] = i; } let j = 0; for (let k = 1023; k >= 0; k--) for (let i = C[k]; i >= 0 && i !== 65535; i = sig[i]) { const a = i * 16; for (let e = 0; e < 16; e++) O[j++] = D[a + e]; }
      g.uniform3fv(P.u('der'), c.R); g.uniform3f(P.u('arr'), 0, 1, 0); g.uniform1f(P.u('llano'), 0); this.lote(O, this.n, P); g.disableVertexAttribArray(q); g.disable(g.BLEND); g.depthMask(true);
    }
    cerrar() { const x = this.g && this.g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  }
  return { Mundo, LAMINAS, TODO, RADIO, alturaDe, caminoDe };
})();
