'use strict';
/* El 3D de Súper brillante y Sube, gato: cajas, islas, dibujos parados, piso que se ensucia, cielo y personajes con esqueleto. WebGL directo, sin librerías. */
const Mundo3D = (() => {
  const F = 10, MAXV = 42000, MAXD = 420;
  const VS = `attribute vec3 p; attribute vec2 tx; attribute vec4 c; attribute float s; uniform mat4 m; varying vec2 u; varying vec4 col; varying float k; varying float w; void main() { gl_Position = m * vec4(p, 1.); u = tx; col = c; k = s; w = gl_Position.w; }`;
  // k: 0, color liso; 1 y 2, láminas; 3, letreros; 4, sombra redonda; 5, luz redonda. `hueco` abre una ventana en lo que tapa al personaje.
  const FS = `precision highp float; uniform sampler2D t1, t2, t3; uniform vec3 niebla; uniform vec2 lejos; uniform vec4 hueco; uniform float corta; varying vec2 u; varying vec4 col; varying float k; varying float w;
    void main() { if (hueco.z > 0. && w < hueco.w) { float d = length(gl_FragCoord.xy - hueco.xy) / hueco.z; if (d < 1. && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) + .35 > d * d * 1.4) discard; }
      vec4 q = vec4(1.); if (k > 3.5) { float d = length(u * 2. - 1.), a = 1. - smoothstep(k > 4.5 ? 0. : .35, 1., d); q = vec4(a); } else if (k > 2.5) q = texture2D(t3, u); else if (k > 1.5) q = texture2D(t2, u); else if (k > .5) q = texture2D(t1, u);
      if (q.a * col.a <= corta) discard; q = vec4(q.rgb * col.rgb, q.a) * col.a; q.rgb = mix(q.rgb, niebla * q.a, k > 3.5 ? 0. : smoothstep(lejos.x, lejos.y, w)); gl_FragColor = q; }`;
  const VS_PISO = `attribute vec3 p; attribute vec2 tx; attribute vec4 c; attribute float s; uniform mat4 m; varying vec3 P; varying float w; void main() { P = p; gl_Position = m * vec4(p, 1.); w = gl_Position.w + (tx.x + c.x + s) * 0.; }`;
  // Losetas pulidas que reflejan las lámparas; encima, charcos de borde irregular que salen de la rejilla de mugre.
  const FS_PISO = `precision highp float; uniform sampler2D t; uniform vec3 ojo, loza, loza2, junta, lodo, niebla; uniform vec2 lejos, lado; uniform float tiempo, brillo; varying vec3 P; varying float w;
    float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main() { vec2 q = P.xz * .8 + 80., c = floor(q), f = fract(q); vec3 v = normalize(ojo - P); float g = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), z = .012 + w * .0012; vec3 k = mix(loza, loza2, mod(c.x + c.y, 2.)) * (.96 + .07 * h(c)); k = mix(mix(junta, k, .4), k, smoothstep(z * .4, z * 1.6, g));
      float a = n(P.xz * 1.7 + 40.), b = n(P.xz * 5.3 + 90.), d = texture2D(t, P.xz / lado + .5).r, e = d + (a - .5) * .55 + (b - .5) * .22, s = d > .015 ? smoothstep(.40, .47, e) : 0.; vec2 on = vec2(a - .5, b - .5) * s * .22;
      vec2 r = P.xz - (v.xz + on) / max(v.y, .12) * 6.; float lx = abs(fract(r.x / 5.2) - .5) * 5.2, lz = abs(fract(r.y / 4.4) - .5) * 4.4, luz = (1. - smoothstep(.25, .62, lx)) * (1. - smoothstep(1.2, 1.75, lz)), fr = .16 + .8 * pow(1. - v.y, 2.);
      k += vec3(1., .97, .9) * luz * fr * brillo; k += .05 * fr;
      vec3 m = lodo * (.62 + .75 * n(P.xz * 3.1)) * (.86 + .3 * b); m = mix(m * .5, m, smoothstep(.44, .62, e)); m += vec3(.95, .85, .7) * luz * fr * .42 + smoothstep(.78, .95, n(P.xz * 9. + 7.)) * .05; k = mix(k * (1. - .3 * smoothstep(.26, .41, e) * step(.015, d)), m, s);
      gl_FragColor = vec4(mix(k, niebla, smoothstep(lejos.x, lejos.y, w)), 1.); }`;
  const VS_CIELO = `attribute vec3 p; varying vec2 k; void main() { k = p.xy; gl_Position = vec4(p.xy, .9999, 1.); }`;
  const FS_CIELO = `precision highp float; uniform sampler2D t; uniform vec3 frente, der, arr; uniform vec2 f; uniform float baja; varying vec2 k; void main() { vec3 r = normalize(frente + der * k.x * f.x + arr * k.y * f.y); float a = atan(r.x, r.z) / 3.14159; gl_FragColor = vec4(texture2D(t, vec2(abs(fract(a * 1. + .5) * 2. - 1.), clamp(.56 - r.y * .62 + baja, .004, .996))).rgb, 1.); }`;
  const LUZ = (() => { const v = [-.45, .78, -.42], m = Math.hypot(...v); return v.map(x => x / m); })(), claro = (x, y, z) => { const d = x * LUZ[0] + y * LUZ[1] + z * LUZ[2]; return .66 + .4 * Math.max(0, d) + .08 * Math.max(0, -d); };
  const pot = n => { let p = 1; while (p < n) p *= 2; return Math.min(2048, p); };

  class Mundo {
    static nuevo(lienzo, ruta, o) { try { const m = new Mundo(lienzo, ruta, o); return m.g ? m : null; } catch (e) { Mundo.falla = String(e.message || e).slice(0, 90); return null; } }
    /** o: { hojas: [lámina 1, lámina 2] } con el nombre del archivo y sus medidas. */
    constructor(lienzo, ruta, o) {
      this.lienzo = lienzo; this.ruta = ruta; this.o = o; const c = { alpha: false, antialias: true, depth: true, powerPreference: 'high-performance' }; this.g = lienzo.getContext('webgl', c) || lienzo.getContext('webgl') || lienzo.getContext('experimental-webgl'); if (!this.g) return;
      this.vivo = new Float32Array(MAXV * F); this.nv = 0; this.tiras = new Float32Array(MAXD * 4 * F); this.sale = new Float32Array(MAXD * 6 * F); this.info = new Float32Array(MAXD); this.nd = 0; this.cuerpos = []; this.fijas = []; this.capas = {};
      lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdido = true; }); lienzo.addEventListener('webglcontextrestored', () => { this.perdido = false; this.preparar(); if (this.alVolver) this.alVolver(); }); this.preparar();
    }
    programa(v, f, puntas = ['p', 'tx', 'c', 's']) {
      const g = this.g, p = g.createProgram(); for (const [t, c] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const s = g.createShader(t); g.shaderSource(s, c); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
      puntas.forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p)); const u = {}; return { p, u: n => n in u ? u[n] : (u[n] = g.getUniformLocation(p, n)) };
    }
    preparar() {
      const g = this.g; this.T = {}; this.P = this.programa(VS, FS); this.K = new HuesosEscape.Cuerpos(g, (v, f, p) => this.programa(v, f, p)); if (this.o.piso) this.Q = this.programa(VS_PISO, FS_PISO); if (this.o.cielo) this.C = this.programa(VS_CIELO, FS_CIELO);
      this.bVivo = g.createBuffer(); this.bFijo = g.createBuffer(); this.bTiras = g.createBuffer(); this.bPiso = g.createBuffer(); this.bCielo = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.bCielo); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), g.STATIC_DRAW); g.disable(g.CULL_FACE); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      this.nada = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.nada); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); this.o.hojas.forEach(h => this.baja(h, true)); this.nMugre = 0; if (this.fijas.length) this.fija(this.fijas);
    }
    sube(t, i, mapas) { const g = this.g; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i); for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mapas ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (mapas) g.generateMipmap(g.TEXTURE_2D); t.lista = true; }
    /** Baja un dibujo. Con `mapas` lo ajusta a una medida que el teléfono sabe achicar sin que tiemble. */
    baja(n, mapas) { if (this.T[n]) return this.T[n]; const g = this.g, t = this.T[n] = g.createTexture(), i = Juegos.util.imagen(`${this.ruta}arte/${n}.webp`), va = () => { if (this.perdido || g.isContextLost() || this.T[n] !== t) return; let q = i; if (mapas) { q = document.createElement('canvas'); q.width = pot(i.naturalWidth); q.height = pot(i.naturalHeight / 1.4); q.getContext('2d').drawImage(i, 0, 0, q.width, q.height); } t.w = i.naturalWidth; t.h = i.naturalHeight; this.sube(t, q, mapas); }; if (i.complete && i.naturalWidth) va(); else i.addEventListener('load', va, { once: true }); return t; }
    /** Letreros: cada texto queda en su renglón de una lámina que se dibuja aquí mismo. */
    letreros(l) { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; l.forEach(([t, fondo, letra], i) => { const x = i % 2 * 256, y = (i >> 1) * 64; g.fillStyle = fondo; g.fillRect(x, y, 256, 64); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, 256, 28); g.fillStyle = letra; let e = 46; do g.font = `${e}px Lilita, sans-serif`; while (g.measureText(t).width > 236 && (e -= 2) > 12); g.fillText(t, x + 128, y + 35); }); const t = this.T.letras = this.T.letras || this.g.createTexture(); this.sube(t, c, true); }
    letra(i) { return [i % 2 * .5 + .004, (i >> 1) * .125 + .004, .492, .117]; }
    get listo() { return this.o.hojas.every(n => this.T[n].lista) && (!this.cielo || this.T[this.cielo].lista); }
    poner(tema) { const g = this.g; this.tema = tema; if (tema.cielo && tema.cielo !== this.cielo) { if (this.cielo && this.T[this.cielo]) { g.deleteTexture(this.T[this.cielo]); delete this.T[this.cielo]; } this.cielo = tema.cielo; this.baja(tema.cielo); } }

    // ---------- Formas: van a la lista fija (se arma una vez) o a la viva (cada cuadro) ----------
    punta(D, o, x, y, z, u, v, c, l, a, k) { D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = u; D[o + 4] = v; D[o + 5] = c[0] * l; D[o + 6] = c[1] * l; D[o + 7] = c[2] * l; D[o + 8] = a; D[o + 9] = k; }
    /** Una cara de cuatro esquinas: abajo izquierda, abajo derecha, arriba izquierda, arriba derecha. */
    cara(e, c, l = 1, uv, k = 0) {
      const D = this.arma || this.vivo; if (!this.arma && this.nv + 6 > MAXV) return; const [u, v, w, h] = uv || [0, 0, 0, 0], U = [u, u + w, u, u + w], V = [v + h, v + h, v, v]; for (const i of [0, 1, 2, 2, 1, 3]) { const o = this.arma ? this.arma.length : this.nv++ * F; this.punta(D, o, e[i][0], e[i][1], e[i][2], U[i], V[i], c, l, 1, k); }
    }
    /** Caja apoyada en `y`. `tapa` cambia el color de arriba; `giro` la gira. */
    caja(x, y, z, w, h, d, c, o = {}) {
      const { giro = 0, tapa = c, techo = 1.08 } = o, C = Math.cos(giro), S = Math.sin(giro), q = (a, b, e) => [x + (a * C + e * S) * .5, y + b, z + (-a * S + e * C) * .5], N = (a, e) => claro(a * C + e * S, 0, -a * S + e * C);
      this.cara([q(-w, 0, -d), q(w, 0, -d), q(-w, h, -d), q(w, h, -d)], c, N(0, -1)); this.cara([q(w, 0, d), q(-w, 0, d), q(w, h, d), q(-w, h, d)], c, N(0, 1)); this.cara([q(-w, 0, d), q(-w, 0, -d), q(-w, h, d), q(-w, h, -d)], c, N(-1, 0)); this.cara([q(w, 0, -d), q(w, 0, d), q(w, h, -d), q(w, h, d)], c, N(1, 0)); this.cara([q(-w, h, -d), q(w, h, -d), q(-w, h, d), q(w, h, d)], tapa, techo);
      if (o.base) this.cara([q(-w, 0, -d), q(w, 0, -d), q(-w, 0, d), q(w, 0, d)], c, .5);
    }
    /** Un tronco de varios lados: islas, piedras, troncos y botones. `r0` abajo, `r1` arriba. */
    tronco(x, y0, y1, z, r0, r1, c, o = {}) {
      const { lados = 8, giro = 0, tapa = c, sx = 1, sz = 1, techo = 1.08, sin } = o; let ax, az; for (let i = 0; i <= lados; i++) { const a = giro + i / lados * 6.28318, X = Math.cos(a), Z = Math.sin(a); if (i) { const m = a - Math.PI / lados; this.cara([[x + ax * r0 * sx, y0, z + az * r0 * sz], [x + X * r0 * sx, y0, z + Z * r0 * sz], [x + ax * r1 * sx, y1, z + az * r1 * sz], [x + X * r1 * sx, y1, z + Z * r1 * sz]], c, claro(Math.cos(m), (r0 - r1) / Math.max(.2, y1 - y0) * .5, Math.sin(m))); if (!sin) this.cara([[x, y1, z], [x, y1, z], [x + ax * r1 * sx, y1, z + az * r1 * sz], [x + X * r1 * sx, y1, z + Z * r1 * sz]], tapa, techo); } ax = X; az = Z; }
    }
    fija(l) { this.fijas = l; const g = this.g; g.bindBuffer(g.ARRAY_BUFFER, this.bFijo); g.bufferData(g.ARRAY_BUFFER, new Float32Array(l), g.STATIC_DRAW); this.nf = l.length / F; }
    /** Arma lo que no se mueve. */
    armar(f) { this.arma = []; f(this); const l = this.arma; this.arma = null; this.fija(l); }

    // ---------- Cámara ----------
    mirar(ojo, yaw, pitch, fov) {
      const a = this.lienzo.width / this.lienzo.height, f = Math.tan(fov / 2), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), n = .25, l = 320, A = (l + n) / (l - n), B = -2 * l * n / (l - n), W = [sy * cp, -sp, cy * cp], R = [cy, 0, -sy], U = [sy * sp, cp, cy * sp], d = V => -(V[0] * ojo[0] + V[1] * ojo[1] + V[2] * ojo[2]), x = 1 / (f * a), y = 1 / f;
      this.cam = { x: ojo[0], y: ojo[1], z: ojo[2], ojo, W, R, U, f: [f * a, f], yaw, pitch, curva: [0, 0], niebla: [1e5, 2e5] }; this.m = new Float32Array([R[0] * x, U[0] * y, W[0] * A, W[0], R[1] * x, U[1] * y, W[1] * A, W[1], R[2] * x, U[2] * y, W[2] * A, W[2], d(R) * x, d(U) * y, d(W) * A + B, d(W)]); this.nv = this.nd = 0; this.cuerpos = []; this.hueco = null;
    }
    /** De un punto del mundo a la pantalla: 0..1 en cada lado, y a qué distancia está. Nulo si queda detrás. */
    ver(x, y, z) { const { ojo, W, R, U, f } = this.cam, a = x - ojo[0], b = y - ojo[1], c = z - ojo[2], d = a * W[0] + b * W[1] + c * W[2]; if (d < .4) return null; return [.5 + (a * R[0] + c * R[2]) / d / f[0] / 2, .5 - (a * U[0] + b * U[1] + c * U[2]) / d / f[1] / 2, d]; }
    lejosDe(x, y, z) { const { ojo, W } = this.cam; return (x - ojo[0]) * W[0] + (y - ojo[1]) * W[1] + (z - ojo[2]) * W[2]; }
    /** Un dibujo parado que mira a la cámara, de `alto` metros. `h`, qué lámina; `k`, [x, y, ancho, alto]. */
    pon(h, k, x, y, z, alto, o = {}) {
      const t = this.T[this.o.hojas[h]], d = this.lejosDe(x, y, z); if (!t.w || this.nd >= MAXD || d < .7 || d > 110) return; const { v, giro = 0, al = 1, sx = 1, sy = 1, medio, c = [1, 1, 1], capa = 0 } = o, { R, U } = this.cam, w = alto * k[2] / k[3] * sx, H = alto * sy, C = Math.cos(giro), S = Math.sin(giro), V = medio ? U : [U[0] * .35, 1, U[2] * .35], e = this.nd * 4 * F; let u0 = k[0] / t.w, u1 = (k[0] + k[2]) / t.w; if (v) [u0, u1] = [u1, u0]; const v0 = k[1] / t.h, v1 = (k[1] + k[3]) / t.h, b = medio ? -H / 2 : 0;
      [[-w / 2, b, u0, v1], [w / 2, b, u1, v1], [-w / 2, b + H, u0, v0], [w / 2, b + H, u1, v0]].forEach(([a, q, u, s], i) => { const X = a * C - q * S, Y = a * S + q * C; this.punta(this.tiras, e + i * F, x + R[0] * X + V[0] * Y, y + V[1] * Y, z + R[2] * X + V[2] * Y, u, s, c, 1, al, h + 1); }); this.info[this.nd++] = d - capa;
    }
    /** Algo acostado: sombra (k 4), luz (k 5) o un dibujo de una lámina. */
    plano(x, y, z, w, d, c = [0, 0, 0], al = .35, k = 4, giro = 0, dibujo) {
      const D = this.lejosDe(x, y, z); if (this.nd >= MAXD || D < -2 || D > 110) return; const e = this.nd * 4 * F, C = Math.cos(giro), S = Math.sin(giro), t = dibujo && this.T[this.o.hojas[k - 1]], u = dibujo ? [dibujo[0] / t.w, dibujo[1] / t.h, dibujo[2] / t.w, dibujo[3] / t.h] : [0, 0, 1, 1]; if (dibujo && !t.w) return;
      [[-1, -1, 0, 1], [1, -1, 1, 1], [-1, 1, 0, 0], [1, 1, 1, 0]].forEach(([a, b, p, q], i) => { const X = a * w / 2, Z = b * d / 2; this.punta(this.tiras, e + i * F, x + X * C + Z * S, y, z - X * S + Z * C, u[0] + u[2] * p, u[1] + u[3] * q, c, 1, al, k); }); this.info[this.nd++] = D + 1;
    }
    /** Una luz o un aro de cara a la cámara. */
    luz(x, y, z, r, c, al = .6) { const d = this.lejosDe(x, y, z); if (this.nd >= MAXD || d < .7) return; const { R, U } = this.cam, e = this.nd * 4 * F; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => this.punta(this.tiras, e + i * F, x + (R[0] * a + U[0] * b) * r, y + U[1] * b * r, z + (R[2] * a + U[2] * b) * r, (a + 1) / 2, (b + 1) / 2, c, 1, al, 5)); this.info[this.nd++] = d; }
    /** La rejilla de mugre: `D`, un byte por celda. Solo se manda si cambió. */
    mugre(D, nx, nz, version) { if (version === this.nMugre) return; this.nMugre = version; const g = this.g, t = this.T.mugre || (this.T.mugre = g.createTexture()); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, nx, nz, 0, g.LUMINANCE, g.UNSIGNED_BYTE, D); for (const [a, b] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_MIN_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, a, b); }

    lote(b, d, n) { const g = this.g; g.bindBuffer(g.ARRAY_BUFFER, b); if (d) g.bufferData(g.ARRAY_BUFFER, d.subarray(0, n * F), g.DYNAMIC_DRAW); [[3, 0], [2, 12], [4, 20], [1, 36]].forEach(([k, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, F * 4, o); }); g.drawArrays(g.TRIANGLES, 0, n); }
    dibujar() {
      const g = this.g, c = this.cam, t = this.tema, T = this.T; if (this.perdido || !t || !c) return; const W = this.lienzo.width, H = this.lienzo.height, lejos = t.lejos || [40, 90]; g.viewport(0, 0, W, H); g.clearColor(...t.niebla, 1); g.depthMask(true); g.disable(g.BLEND); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); const ata = (i, x) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, x && x.lista !== undefined ? x : x && x === T.mugre ? x : this.nada); };
      if (this.C && this.cielo && T[this.cielo].lista) { const P = this.C; g.disable(g.DEPTH_TEST); g.useProgram(P.p); ata(0, T[this.cielo]); g.uniform1i(P.u('t'), 0); g.uniform3fv(P.u('frente'), c.W); g.uniform3fv(P.u('der'), c.R); g.uniform3fv(P.u('arr'), c.U); g.uniform2fv(P.u('f'), c.f); g.uniform1f(P.u('baja'), this.baja_ || 0); g.bindBuffer(g.ARRAY_BUFFER, this.bCielo); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); for (const i of [1, 2, 3]) g.disableVertexAttribArray(i); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
      const P = this.P, usa = (corta, hueco) => { g.useProgram(P.p); [1, 2].forEach(i => { ata(i - 1, T[this.o.hojas[i - 1]]); g.uniform1i(P.u('t' + i), i - 1); }); ata(2, T.letras); g.uniform1i(P.u('t3'), 2); g.uniformMatrix4fv(P.u('m'), false, this.m); g.uniform3fv(P.u('niebla'), t.niebla); g.uniform2fv(P.u('lejos'), lejos); g.uniform1f(P.u('corta'), corta); g.uniform4fv(P.u('hueco'), hueco || [0, 0, 0, 0]); };
      this.K.dibujar(this.cuerpos, this.m, c, t, LUZ); g.disable(g.CULL_FACE);
      const h = this.hueco && this.ver(...this.hueco); usa(.4, h ? [h[0] * W, (1 - h[1]) * H, (this.hueco[3] || 1.7) / h[2] / c.f[1] * H / 2, h[2] - .7] : null); if (this.nf) this.lote(this.bFijo, null, this.nf); g.uniform4fv(P.u('hueco'), [0, 0, 0, 0]); if (this.nv) this.lote(this.bVivo, this.vivo, this.nv);
      if (this.Q && this.piso) { const Q = this.Q, p = this.piso, [a, b] = p.lado, q = this.cuadro || (this.cuadro = new Float32Array(6 * F)); [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].forEach(([x, z], i) => { q[i * F] = x * a / 2; q[i * F + 2] = z * b / 2; }); g.useProgram(Q.p); ata(0, T.mugre); g.uniform1i(Q.u('t'), 0); g.uniformMatrix4fv(Q.u('m'), false, this.m); for (const k of ['loza', 'loza2', 'junta', 'lodo']) g.uniform3fv(Q.u(k), p[k]); g.uniform3fv(Q.u('ojo'), c.ojo); g.uniform3fv(Q.u('niebla'), t.niebla); g.uniform2fv(Q.u('lejos'), lejos); g.uniform2fv(Q.u('lado'), p.lado); g.uniform1f(Q.u('brillo'), p.brillo ?? 1); this.lote(this.bPiso, q, 6); }
      const n = this.nd; if (!n) return; const I = this.info, O = this.sale, D = this.tiras, orden = Array.from({ length: n }, (_, i) => i).sort((a, b) => I[b] - I[a]); let j = 0; for (const i of orden) for (const k of [0, 1, 2, 2, 1, 3]) { const a = (i * 4 + k) * F; for (let e = 0; e < F; e++) O[j++] = D[a + e]; }
      usa(.004); g.enable(g.BLEND); g.depthMask(false); this.lote(this.bTiras, O, n * 6); g.disable(g.BLEND); g.depthMask(true);
    }
    cerrar() { const x = this.g && this.g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  }
  const color = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  return { Mundo, color };
})();

/** Lo que comparten los juegos de chat en 3D: el lienzo, la cámara que sigue, los dibujos y los nombres. */
JuegoChat.Base3D = (() => {
  const { tope, rotulo, nodo, calma } = Juegos.util, { Base, recorte, archivo, ORO } = JuegoChat, H = HuesosEscape;
  const vuelta = a => { while (a > Math.PI) a -= 6.28318; while (a < -Math.PI) a += 6.28318; return a; };
  class Base3D extends Base {
    /** o3: lo que pide el mundo { piso, cielo }. */
    constructor(s, o, o3) {
      super(s, o); this.lienzo3 = nodo('canvas'); this.lienzo3.setAttribute('aria-hidden', 'true'); s.sitio.insertBefore(this.lienzo3, s.lienzo); const hojas = [], c = o.clave; for (const k of Object.keys(LAMINAS_CHAT[c]).slice(0, 1)) hojas.push(archivo(c)); if (c === 'super') hojas.push(archivo('manchas')); while (hojas.length < 2) hojas.push(hojas[0]);
      this.m = Mundo3D.Mundo.nuevo(this.lienzo3, s.ruta, { hojas, ...o3 }); this.pose = {}; this.rec = {}; this.nombres = []; if (this.m) this.m.alVolver = () => this.alVolver && this.alVolver(); this.midio();
    }
    cerrar() { super.cerrar(); if (this.m) this.m.cerrar(); this.lienzo3.remove(); }
    midio() { const l = this.s.lienzo; if (!this.lienzo3 || !l.width) return; const d = Math.min(1, Math.sqrt(7.6e5 / (l.width * l.height))); this.lienzo3.width = Math.round(l.width * d); this.lienzo3.height = Math.round(l.height * d); }
    hojas() { return [!this.m || this.m.listo]; }
    /** Del mundo a la pantalla: [x, y, tamaño de un metro], o nulo si queda detrás. */
    en(x, y, z) { const q = this.m && this.m.cam && this.m.ver(x, y, z), v = this.s.vista; return q && [v.x + q[0] * v.ancho, v.y + q[1] * v.alto, v.alto / 2 / this.m.cam.f[1] / q[2], q[2]]; }
    chispas(x, y, z, n, c, fuerza = 260, tam = 7) { const p = this.en(x, y, z); if (p && p[3] < 40) this.s.fx.chispas(p[0], p[1], n, c, fuerza * tope(p[2] / 60, .4, 1.6) * this.u, tam * this.u); }
    texto(x, y, z, t, c, tam = 24) { const p = this.en(x, y, z); if (!p) return; const v = this.s.vista, m = Math.min(v.ancho / 2, t.length * tam * .28 * this.u + 84 * this.u); this.s.fx.texto(tope(p[0], v.x + m, v.x + v.ancho - m), p[1], t, c, tam * this.u); }
    dibujo3(k, x, y, z, alto, o) { const r = this.rec[k] || (this.rec[k] = recorte(this.o.clave, k)); this.m.pon(r[0], r[1], x, y, z, alto, o); }
    /** Pone un cuerpo con esqueleto. `pose` pasa de una postura a otra sin brincos. */
    cuerpo(k, pose, x, y, z, giro, escala = 1, o = {}) { this.m.cuerpos.push({ k, pose, x, y: y + (pose.alto || 0) * escala, z, giros: [o.gx || 0, giro, o.gz || 0], escala, tinte: o.tinte }); }
    anima(p, nombre, R, dt, k = 14) { return H.sigue(p, H.POSES_CHAT[nombre](R), 1 - Math.exp(-dt * k)); }
    /** Lleva un ángulo hacia otro por el lado corto. */
    gira(a, b, k) { return a + vuelta(b - a) * k; }
    /** Nombre pegado a algo del mundo. */
    dice3(g, L, t, x, y, z, tam = 15, c = ORO) { const p = t && this.en(x, y, z); if (p && p[3] < 34) this.dice(g, L, t, p[0], p[1], tam * tope(p[2] / 46, .8, 1.35), c); }
    pinta(g) { if (this.listo && this.m) { this.escena(); this.m.dibujar(); } super.pinta(g); if (!this.m && this.listo) { const v = this.s.vista; g.fillStyle = '#1c0f12'; g.fillRect(v.x - 40, v.y - 40, v.ancho + 80, v.alto + 80); rotulo(g, 'Este equipo no puede mostrar el 3D', v.x + v.ancho / 2, v.y + v.alto / 2, 18 * this.u, ORO); } }
    get quieta() { return calma.matches; }
  }
  Base3D.vuelta = vuelta; return Base3D;
})();
