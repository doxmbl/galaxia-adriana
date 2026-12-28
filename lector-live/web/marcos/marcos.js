/* Marcos animados del live: el mismo motor en la app de Android y en la web. Las imágenes son fijas y se mueven aquí. */
// Teléfonos con un navegador interno viejo.
if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function (...h) { this.textContent = ''; this.append(...h); };
const Marcos = (() => {
  const ESTILOS = {
    rey: { nombre: 'Rey maldito', c: '#ff2b36', m: '#7d0815', o: '#5c0610', k: '#ff8d8d', polvo: 'ascua', fuerza: 1.15, sube: 1 },
    vacio: { nombre: 'Vacío azul', c: '#4c8dff', m: '#2440b8', o: '#17206e', k: '#a4c8ff', polvo: 'estrella', fuerza: .8, sube: .2 },
    guerrero: { nombre: 'Guerrero dorado', c: '#ffbf2e', m: '#c25e00', o: '#6b3a00', k: '#ffd97a', polvo: 'rayo', fuerza: .75, sube: 1.4 },
    ninja: { nombre: 'Ninja del viento', c: '#ff7a1f', m: '#b33a00', o: '#642100', k: '#ffb98a', polvo: 'hoja', fuerza: .9, sube: .3 },
    cubos: { nombre: 'Mundo de cubos', c: '#2fe08a', m: '#0a7a4a', o: '#05472c', k: '#8df5c0', polvo: 'cubo', fuerza: .45, sube: .4 },
  };
  const DATOS = { regalo: 'Último regalo', donador: 'Mejor donador', seguidor: 'Último seguidor', comentario: 'Último comentario' };
  // Forma de los recuadros según el estilo; u es el grosor de una esquina.
  const FORMAS = {
    rey: (w, h, u) => `M0 ${2 * u} L${1.6 * u} 0 L${w * .22} ${u * .5} L${w * .25} ${-u * .7} L${w * .29} ${u * .5} L${w * .74} 0 L${w * .77} ${u * .9} L${w - 1.6 * u} ${u * .3} L${w} ${1.6 * u} L${w - u * .6} ${h * .6} L${w} ${h - u} L${w * .8} ${h - u * .3} L${w * .765} ${h + u * .8} L${w * .73} ${h - u * .3} L${w * .3} ${h} L${w * .26} ${h - u} L${1.5 * u} ${h - u * .2} L${u * .4} ${h - 2 * u} Z`,
    vacio: (w, h) => `M${h * .3} 0 H${w - h * .3} L${w} ${h / 2} L${w - h * .3} ${h} H${h * .3} L0 ${h / 2} Z`,
    guerrero: (w, h, u) => `M${h * .3} 0 H${w} L${w - h * .14} ${h * .42} H${w - h * .02} L${w - h * .28} ${h} H0 L${h * .14} ${h * .58} H${h * .02} Z`,
    ninja: (w, h, u) => `M${u} ${u * .6} Q${w * .3} ${-u * .4} ${w * .55} ${u * .3} T${w - u} 0 Q${w + u * .7} ${h * .3} ${w - u * .2} ${h * .55} T${w - u} ${h} Q${w * .7} ${h - u * .7} ${w * .45} ${h} T${u} ${h - u * .5} Q${-u * .7} ${h * .7} ${u * .2} ${h * .45} T${u} ${u * .6} Z`,
    cubos: (w, h, u) => `M${u} 0 H${w - u} V${u} H${w} V${h - u} H${w - u} V${h} H${u} V${h - u} H0 V${u} H${u} Z`,
  };
  const ICONOS = {
    regalo: 'M2 8h9V4.6C9.6 2 5 1.600 5 4.500 5 6.500 7 7 9 7H2zM13 8h9V7h-7c2 0 4-.5 4-2.500C19 1.600 14.400 2 13 4.600zM2 9.500h9V13H3v9h8v-9h2v9h8v-9h-8V9.500h9V7.500H2z', donador: 'M2 6l5 4.500L12 3l5 7.500L22 6l-2 12H4zM4 19.500h16V22H4z',
    seguidor: 'M12 21C5 16 2 12.500 2 8.500 2 5.400 4.400 3 7.300 3c1.900 0 3.700 1 4.700 2.600C13 4 14.800 3 16.700 3 19.600 3 22 5.400 22 8.500c0 4-3 7.500-10 12.500z', comentario: 'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 5v-5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    // Dibujos genéricos por red, no los logotipos.
    TikTok: 'M10 2h4c.3 3 2.300 5 5 5.200v4c-1.900 0-3.600-.6-5-1.600V16a6 6 0 1 1-6-6v4a2 2 0 1 0 2 2z', Instagram: 'M8 5l1.500-2.500h5L16 5h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm4 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 2.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
    Kick: 'M4 2h6v6h2V6h2V4h2V2h5v6h-2v2h-2v4h2v2h2v6h-5v-2h-2v-2h-2v-2h-2v6H4z', YouTube: 'M5 2l16 10L5 22z', Facebook: 'M9 22v-9H6V9h3V7c0-3.500 2-5 5-5h3v4h-2c-1.300 0-2 .4-2 1.700V9h4l-.7 4H13v9z',
    Discord: 'M7 6h10a5 5 0 0 1 5 5l.5 6c0 3-3 3.500-4.500 1.500L16.500 16h-9L6 18.500C4.500 20.500 1.500 20 1.500 17L2 11a5 5 0 0 1 5-5zm0 3v1.500H5.500V12H7v1.500h1.500V12H10v-1.500H8.500V9zm9.500 1a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z', WhatsApp: 'M6 2l4 5-2 2.500c1.300 3 3.500 5.200 6.500 6.500L17 14l5 4-2 4C10 22 2 14 2 4z', Twitch: 'M4 2h17v12l-5 5h-4l-4 3v-3H3V6zm6 4v6h2V6zm5 0v6h2V6z',
  };
  const NS = 'http://www.w3.org/2000/svg';
  const dibujo = (clave, clase) => { const v = document.createElementNS(NS, 'svg'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('aria-hidden', 'true'); if (clase) v.setAttribute('class', clase); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICONOS[clave] || ICONOS.comentario); p.setAttribute('fill-rule', 'evenodd'); v.append(p); return v; };
  const caja = d => { const v = document.createElementNS(NS, 'svg'); v.setAttribute('class', 'caja'); v.setAttribute('aria-hidden', 'true'); for (const c of ['f', 'b', 'l']) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); p.setAttribute('pathLength', '100'); v.append(p); } d.prepend(v); };
  const base = document.currentScript ? new URL('.', document.currentScript.src).href : '';
  const V = 'attribute vec2 p; varying vec2 q; void main() { q = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  // Lo que brilla con color (fuego, energía) ondula y late; el resto apenas respira.
  const F = `precision highp float; varying vec2 q; uniform sampler2D foto; uniform vec4 corte; uniform float t, fuerza, sube, golpe, rayo; uniform vec3 tinte;
    float h(vec2 a) { return fract(sin(dot(a, vec2(41.3, 289.1))) * 43758.5453); }
    float n(vec2 a) { vec2 i = floor(a), f = fract(a); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float viva(vec3 c) { float a = max(c.r, max(c.g, c.b)), b = min(c.r, min(c.g, c.b)); return smoothstep(.18, .62, a - b) * smoothstep(.25, .75, a); }
    void main() {
      vec2 u = corte.xy + q * corte.zw;
      u = (u - .5) / (1.025 + .012 * sin(t * .9) + golpe * .03) + .5;
      u += vec2(sin(t * .55 + u.y * 3.), cos(t * .43 + u.x * 2.)) * .0035;
      float cerca = 0.;
      for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; cerca += viva(texture2D(foto, u + vec2(cos(a), sin(a)) * .018).rgb); }
      cerca = clamp(cerca / 4., 0., 1.);
      vec2 r = vec2(n(u * vec2(11., 8.) + vec2(0., t * 1.7 * sube)) + .5 * n(u * 23. + vec2(3., t * 2.9 * sube)), n(u * vec2(9., 7.) + vec2(7., t * 1.9 * sube + 4.))) - vec2(.75, .5);
      vec2 w = u + r * vec2(.020, .026) * cerca * fuerza * (1. + golpe * 1.6);
      vec3 c = texture2D(foto, clamp(w, .001, .999)).rgb;
      float v = viva(c), late = .5 + .5 * sin(t * 2.1 + n(u * 5. + t * .6) * 6.3);
      c += c * v * (.10 + .45 * late * fuerza + golpe * .9 + rayo * 1.3);
      float haz = q.x + q.y * .35 - fract(t * .11) * 2.2 + .4;
      c += tinte * exp(-haz * haz * 60.) * .16 + tinte * cerca * (golpe * .25 + rayo * .15);
      gl_FragColor = vec4(c, 1.);
    }`;

  function pintor(lienzo, hayImagen) {
    const gl = lienzo.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    let en = {}, cual = null, imagen = null;
    function montar() {
      const p = gl.createProgram();
      for (const [k, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const a = gl.createShader(k); gl.shaderSource(a, s); gl.compileShader(a); if (!gl.getShaderParameter(a, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(a)); gl.attachShader(p, a); }
      gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(gl.getAttribLocation(p, 'p')); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
      en = {}; for (const k of ['corte', 't', 'fuerza', 'sube', 'golpe', 'rayo', 'tinte']) en[k] = gl.getUniformLocation(p, k);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      if (imagen) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imagen);
    }
    montar();
    lienzo.addEventListener('webglcontextlost', e => e.preventDefault());
    lienzo.addEventListener('webglcontextrestored', montar);
    return {
      poner(url) {
        if (url === cual) return; cual = url;
        const i = new Image(); if (/^https?:/.test(url)) i.crossOrigin = 'anonymous';
        i.onload = () => { if (url !== cual) return; imagen = i; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); hayImagen(); };
        i.src = url;
      },
      dibujar(t, e, golpe, rayo, tinte, derecha) {
        if (!imagen) return;
        const a = lienzo.width / lienzo.height, b = imagen.width / imagen.height;
        // Cubre todo sin deformar; en la de abajo se conserva el lado del personaje.
        const w = a < b ? a / b : 1, h = a < b ? 1 : b / a;
        gl.viewport(0, 0, lienzo.width, lienzo.height);
        gl.uniform4f(en.corte, (1 - w) * (derecha ? 1 : .5), (1 - h) * (derecha ? .12 : .6), w, h);
        gl.uniform1f(en.t, t); gl.uniform1f(en.fuerza, e.fuerza); gl.uniform1f(en.sube, e.sube); gl.uniform1f(en.golpe, golpe); gl.uniform1f(en.rayo, rayo); gl.uniform3fv(en.tinte, tinte);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  const azar = (a, b) => a + Math.random() * (b - a);
  function motas(ctx, estilo) {
    const l = [];
    const nacer = (w, h, suelta) => {
      const s = w / 400;
      const v = { x: azar(0, w), y: azar(0, h), r: azar(1.2, 3.4) * s, g: azar(0, 6.3), vg: azar(-2, 2), f: azar(0, 6.3), vida: azar(2.5, 6), e: 0, cerca: Math.random() < .14 };
      if (estilo.polvo === 'ascua') Object.assign(v, { y: suelta ? azar(0, h) : h + 5, vx: azar(-8, 14) * s, vy: azar(-60, -22) * s });
      else if (estilo.polvo === 'estrella') Object.assign(v, { vx: azar(-5, 5) * s, vy: azar(-5, 5) * s, r: v.r * .9 });
      else if (estilo.polvo === 'rayo') Object.assign(v, { y: suelta ? azar(0, h) : h + 5, vx: azar(-6, 6) * s, vy: azar(-130, -45) * s });
      else if (estilo.polvo === 'hoja') Object.assign(v, { x: suelta ? azar(0, w) : -12 * s, y: azar(-.2 * h, h * .9), vx: azar(28, 80) * s, vy: azar(6, 24) * s, r: azar(3, 7) * s, vida: 14 });
      else Object.assign(v, { y: suelta ? azar(0, h) : h + 8, vx: azar(-5, 5) * s, vy: azar(-26, -9) * s, r: azar(1.8, 5) * s, vida: 9 });
      if (v.cerca) v.r *= 2;
      return v;
    };
    let rayos = [], estallidos = [];
    // Punto de luz con borde suave, dibujado una vez.
    const brillo = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = brillo.getContext('2d'), luz = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    luz.addColorStop(0, '#fff6dc'); luz.addColorStop(.16, '#fff0c0'); luz.addColorStop(.3, estilo.c + 'b0'); luz.addColorStop(1, estilo.c + '00'); x.fillStyle = luz; x.fillRect(0, 0, 64, 64);
    return {
      /** Lluvia de chispas desde un punto, cuando llega un regalo. */
      estallar(x, y, w) { for (let i = 0; i < 46; i++) { const a = azar(0, 6.3), k = azar(60, 330) * w / 400; estallidos.push({ x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k * .7, r: azar(3, 9) * w / 400, e: 0, vida: azar(.5, 1.2) }); } estallidos = estallidos.slice(-140); },
      mover(dt, w, h, golpe, chispazo) {
        ctx.clearRect(0, 0, w, h);
        const meta = estilo.polvo === 'hoja' ? 16 : estilo.polvo === 'cubo' ? 24 : 40;
        while (l.length < meta) l.push(nacer(w, h, l.length < meta - 1 && !l.lleno));
        l.lleno = true;
        ctx.fillStyle = ctx.strokeStyle = estilo.c;
        for (let i = 0; i < l.length; i++) {
          const v = l[i], prisa = 1 + golpe * 2.5;
          v.e += dt; v.g += v.vg * dt; v.x += (v.vx + Math.sin(v.e * 2 + v.f) * 9 * w / 400) * dt * prisa; v.y += v.vy * dt * prisa;
          if (v.e > v.vida || v.y < -20 || v.y > h + 30 || v.x > w + 30) { l[i] = nacer(w, h, false); if (estilo.polvo === 'estrella') l[i].e = 0; continue; }
          const a = Math.min(1, v.e * 2, (v.vida - v.e) * 1.5) * (v.cerca ? .55 : 1);
          ctx.save(); ctx.translate(v.x, v.y); ctx.globalAlpha = a;
          if (estilo.polvo === 'ascua' || estilo.polvo === 'rayo') {
            ctx.globalCompositeOperation = 'lighter';
            const larga = estilo.polvo === 'rayo', ancho = v.r * (larga ? 2.2 : 5), largo = v.r * (larga ? 16 : 6.5);
            if (larga) ctx.rotate(-v.vx / 160);
            ctx.globalAlpha = a * (.75 + .25 * Math.sin(v.e * 9 + v.f)); ctx.drawImage(brillo, -ancho, -largo, ancho * 2, largo * 2);
          } else if (estilo.polvo === 'estrella') {
            const k = v.r * (1.3 + Math.sin(v.e * 4 + v.f)); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#dbe8ff';
            ctx.beginPath(); for (let j = 0; j < 8; j++) { const q = j * Math.PI / 4, m = j % 2 ? k * .35 : k * 2.4; ctx.lineTo(Math.cos(q) * m, Math.sin(q) * m); } ctx.fill();
          } else if (estilo.polvo === 'hoja') {
            ctx.rotate(v.g); ctx.scale(1, .35 + .65 * Math.abs(Math.cos(v.e * 2 + v.f))); ctx.fillStyle = i % 3 ? '#ff6a1c' : '#ffb03a';
            ctx.beginPath(); for (let j = 0; j < 10; j++) { const q = j * Math.PI / 5 - 1.57, m = j % 2 ? v.r * .45 : v.r * 1.4; ctx.lineTo(Math.cos(q) * m, Math.sin(q) * m); } ctx.fill();
          } else {
            const r = v.r, y = r * .5; ctx.rotate(Math.sin(v.g) * .3);
            for (const [color, p] of [['#a9ffd6', [0, -r, r, -y, 0, 0, -r, -y]], ['#2fe08a', [-r, -y, 0, 0, 0, r, -r, y]], ['#0f8f58', [r, -y, 0, 0, 0, r, r, y]]]) { ctx.fillStyle = color; ctx.beginPath(); for (let j = 0; j < 8; j += 2) ctx.lineTo(p[j], p[j + 1]); ctx.fill(); }
          }
          ctx.restore();
          ctx.fillStyle = estilo.c;
        }
        // Relámpagos: solo el guerrero, y cualquiera cuando llega un regalo.
        if (chispazo) for (let k = 0; k < 2; k++) { let x = azar(.05, .95) * w, y = 0; const p = [x, y]; while (y < h) { x += azar(-22, 22) * w / 400; y += azar(10, 26) * w / 400; p.push(x, y); } rayos.push({ p, e: 0 }); }
        rayos = rayos.filter(r => (r.e += dt) < .28);
        ctx.globalCompositeOperation = 'lighter';
        estallidos = estallidos.filter(q => (q.e += dt) < q.vida);
        for (const q of estallidos) { q.vx *= 1 - 2 * dt; q.vy = q.vy * (1 - 2 * dt) + 260 * w / 400 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const r = q.r * (1.6 - q.e / q.vida); ctx.globalAlpha = 1 - q.e / q.vida; ctx.drawImage(brillo, q.x - r, q.y - r, r * 2, r * 2); }
        for (const r of rayos) for (const [g, color, a] of [[7, estilo.c, .35], [2, '#fff', .95]]) { ctx.globalAlpha = a * (1 - r.e / .28); ctx.strokeStyle = color; ctx.lineWidth = g * w / 400; ctx.lineJoin = 'round'; ctx.beginPath(); for (let j = 0; j < r.p.length; j += 2) ctx.lineTo(r.p[j], r.p[j + 1]); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      },
    };
  }

  const el = (t, c, d) => { const e = document.createElement(t); if (c) e.className = c; d?.append(e); return e; };
  const tiras = []; let calidad = 1;
  let opciones = { estilo: 'rey', titulo: '', redes: [], datos: ['regalo', 'donador', 'seguidor'], imagenes: [null, null], movimiento: true };
  const ultimos = {};

  /** Franja de arriba (datos y título) o de abajo (personaje y redes). */
  class Tira {
    constructor(sitio, arriba) {
      this.arriba = arriba; this.sitio = sitio; sitio.classList.add('mc', arriba ? 'arriba' : 'abajo');
      this.fondo = el('canvas', '', sitio); this.polvo = el('canvas', '', sitio); this.capa = el('div', 'capa', sitio); el('div', 'filo', sitio);
      this.golpe = 0; this.rayo = 0; this.proximo = 3; this.nuevo = false;
      this.pintor = pintor(this.fondo, () => { this.nuevo = true; });
      this.medidas = new ResizeObserver(() => this.medir()); this.medidas.observe(sitio);
      this.medir(); tiras.push(this); this.poner();
    }
    medir() {
      const w = this.sitio.clientWidth, h = this.sitio.clientHeight; if (!w || !h) return;
      this.lado = h > w * 1.1; this.sitio.classList.toggle('lado', this.lado); // de lado, cada franja es una columna
      this.sitio.style.setProperty('--cw', this.capa.clientWidth / 100 + 'px'); this.sitio.style.setProperty('--ch', h / 100 + 'px');
      // Un tope de puntos, no de nitidez: acostado hay más superficie y el juego de debajo necesita el teléfono.
      if (opciones.pc && this.arriba) this.sitio.style.setProperty('--techo', this.sitio.parentNode.clientHeight * .14 + 'px'); // ahí TikTok pone sus botones
      const tope = (this.lado ? 240e3 : 340e3) * calidad;
      for (const [c, parte] of [[this.fondo, 1], [this.polvo, .6]]) { const k = Math.min(devicePixelRatio || 1, 800 / w, Math.sqrt(tope * parte / (w * h))); c.width = Math.round(w * k); c.height = Math.round(h * k); }
      this.nuevo = true; this.encajar();
    }
    /** Traza los recuadros a la medida real y encoge el nombre hasta que quepa. */
    encajar() {
      if (!this.estilo) return;
      const forma = FORMAS[this.sitio.dataset.e];
      for (const v of this.capa.querySelectorAll('.caja')) { const w = v.parentNode.offsetWidth, h = v.parentNode.offsetHeight; if (w) for (const p of v.children) p.setAttribute('d', forma(w, h, h * .13)); }
      const t = this.capa.querySelector('.titulo'); if (!t) return;
      t.style.fontSize = ''; const cabe = this.capa.clientWidth * .9, mide = t.offsetWidth;
      if (mide > cabe) t.style.fontSize = parseFloat(getComputedStyle(t).fontSize) * cabe / mide + 'px';
    }
    titular(s, gracias) { const t = this.capa.querySelector('.titulo'); if (!t) return; t.dataset.t = s; t.firstChild.textContent = s; t.classList.remove('gracias'); if (gracias) { void t.offsetWidth; t.classList.add('gracias'); } this.encajar(); }
    poner() {
      const o = opciones, e = ESTILOS[o.estilo] || ESTILOS.rey;
      if (o.techo != null) this.sitio.style.setProperty('--techo', o.techo + 'px');
      this.sitio.classList.toggle('pc', !!o.pc); this.sitio.dataset.e = o.estilo in ESTILOS ? o.estilo : 'rey'; this.sitio.classList.toggle('quieto', !o.movimiento || this.dormida());
      this.sitio.style.setProperty('--l', `"m-${this.sitio.dataset.e}"`);
      for (const k of ['c', 'm', 'o', 'k']) this.sitio.style.setProperty('--' + k, e[k]);
      if (this.estilo !== e) { this.estilo = e; this.tinte = [1, 3, 5].map(i => parseInt(e.c.slice(i, i + 2), 16) / 255); this.motas = motas(this.polvo.getContext('2d'), e); }
      const url = o.imagenes?.[this.arriba ? 0 : 1] || `${base}arte/${o.estilo in ESTILOS ? o.estilo : 'rey'}-${this.arriba ? 1 : 2}.webp`;
      if (this.pintor) this.pintor.poner(url); else this.sitio.style.background = `url("${url}") ${this.arriba ? 'center' : 'right 12%'} / cover`;
      this.capa.replaceChildren();
      if (this.arriba) {
        const d = el('div', 'datos', this.capa);
        // Sin título caben cuatro; con título, tres.
        for (const k of (o.datos || []).filter(k => k in DATOS).slice(0, o.pc ? (o.titulo ? 2 : 4) : o.titulo ? 3 : 4)) { const f = el('div', 'ficha', d); f.dataset.que = k; f.append(dibujo(k, 'icono')); const s = el('div', 'texto', f); el('b', '', s).textContent = DATOS[k]; el('u', '', s).textContent = ultimos[k] || ''; caja(f); }
        if (o.titulo) { const t = el('div', 'titulo', this.capa); el('span', '', t); t.dataset.t = t.firstChild.textContent = o.titulo; }
      } else {
        const r = el('div', 'redes', this.capa);
        for (const [red, quien] of (o.redes || []).filter(x => x[1]).slice(0, 3)) { const f = el('div', 'red', r); el('div', 'chapa', f).append(dibujo(red)); const s = el('div', 'texto', f); el('b', '', s).textContent = red; el('u', '', s).textContent = quien; caja(f); }
      }
      this.repaso = 0; this.nuevo = true; this.encajar(); document.fonts?.ready.then(() => this.encajar());
    }
    dato(k, v) { const f = this.capa.querySelector(`[data-que="${k}"]`); if (!f) return; f.querySelector('u').textContent = v; f.classList.remove('nuevo'); void f.offsetWidth; f.classList.add('nuevo'); }
    /** Los brillos de los bordes van al mismo paso que el dibujo; sueltos, se repintarían con cada refresco de la pantalla. */
    compas(ms) {
      if (!this.sitio.getAnimations) return;
      if (ms > (this.repaso || 0)) { this.repaso = ms + 1000; this.fijas = this.sitio.getAnimations({ subtree: true }).filter(a => a.effect?.getTiming().iterations === Infinity); for (const a of this.fijas) a.pause(); }
      for (const a of this.fijas) a.currentTime = ms;
    }
    /** «donar»: para computadoras flojas. Quieta del todo hasta que llega un regalo. */
    dormida() { return opciones.movimiento === 'donar' && performance.now() > (this.hasta || 0); }
    cuadro(t, dt) {
      const quieto = !opciones.movimiento, duerme = this.dormida();
      if (opciones.movimiento === 'donar') { this.sitio.classList.toggle('quieto', duerme); t = this.suyo = (this.suyo || 1) + (duerme ? 0 : dt); if (duerme && !this.nuevo) return; }
      if (quieto && !this.nuevo) return;
      this.nuevo = false;
      this.golpe = Math.max(0, this.golpe - dt * .7); this.rayo = Math.max(0, this.rayo - dt * 4);
      let chispazo = false;
      if (this.estilo.polvo === 'rayo' && t > this.proximo) { this.proximo = t + azar(1.6, 5); this.rayo = 1; chispazo = true; }
      if (this.estalla) { this.estalla = false; this.golpe = 1; this.rayo = 1; chispazo = true; const w = this.polvo.width, h = this.polvo.height; this.motas.estallar(w * (this.arriba ? .5 : .68), h * (this.arriba ? .3 : .45), w); }
      this.pintor?.dibujar(quieto ? 0 : t, this.estilo, this.golpe, this.rayo, this.tinte, !this.arriba);
      if (quieto) this.polvo.getContext('2d').clearRect(0, 0, this.polvo.width, this.polvo.height); else this.motas.mover(dt, this.polvo.width, this.polvo.height, this.golpe, chispazo);
    }
  }

  let antes = 0, tardes = [];
  function andar(ms) {
    if (opciones.movimiento === 'donar' && tiras.every(x => x.dormida() && !x.nuevo && x.sitio.classList.contains('quieto'))) { antes = ms; tardes = []; setTimeout(() => requestAnimationFrame(andar), 250); return; }
    // 25 por segundo de pie y 20 acostado: se ve fluido y le deja el teléfono al juego.
    const cada = tiras.some(x => x.lado) ? 50 : 40, paso = ms - antes; antes = ms;
    setTimeout(() => requestAnimationFrame(andar), cada - 12);
    alivio(paso, cada);
    for (const x of tiras) { x.cuadro(ms / 1000 % 3600, Math.min(.1, paso / 1000)); x.compas(ms); }
  }
  /** Si aun así va atrasado, se dibuja con menos puntos. Cuenta la mitad de las veces, para que un tirón suelto no valga. */
  function alivio(paso, cada) {
    if (document.hidden || paso > 1000) { tardes = []; return; }
    if (tardes.push(paso) < 25) return; const media = tardes.sort((a, b) => a - b)[12]; tardes = [];
    if (media > cada * 1.5 && calidad > .3) { calidad = Math.max(.3, calidad * .65); for (const x of tiras) x.medir(); }
  }
  requestAnimationFrame(andar);

  function anotar(k, v) { if (!v || ultimos[k] === v) return; ultimos[k] = v; for (const x of tiras) if (x.arriba) x.dato(k, v); }
  const totales = new Map(); let mejor = 0;
  return {
    ESTILOS, DATOS, FORMAS, ICONOS, Tira,
    /** Lo que ya había pasado, sin estallidos: al abrir el marco a medio live. */
    recordar(u) { if (u.regalo) anotar('regalo', `${u.regalo.nombre}: ${u.regalo.regalo}`); if (u.mejor) { mejor = u.mejor.total; anotar('donador', `${u.mejor.nombre}: ${mejor}`); } if (u.seguidor) anotar('seguidor', u.seguidor.nombre); if (u.comentario) anotar('comentario', `${u.comentario.nombre}: ${u.comentario.texto}`); },
    olvidar() { totales.clear(); mejor = 0; for (const k in ultimos) delete ultimos[k]; for (const x of tiras) x.poner(); },
    get opciones() { return opciones; },
    poner(o) { opciones = { ...opciones, ...o }; for (const x of tiras) x.poner(); },
    /** Los mismos eventos que reciben los juegos. */
    evento(e) {
      if (e.tipo !== 'comentario') for (const x of tiras) x.hasta = performance.now() + (e.tipo === 'regalo' ? 5000 : 2000);
      if (e.tipo === 'regalo') {
        anotar('regalo', e.regalo ? `${e.nombre}: ${e.regalo}${e.cantidad > 1 ? ' x' + e.cantidad : ''}` : e.nombre);
        const n = e.total ?? (totales.get(e.id) || 0) + e.monedas; totales.set(e.id, n); if (n >= mejor) { mejor = n; anotar('donador', `${e.nombre}: ${n}`); }
        for (const x of tiras) {
          x.estalla = true;
          if (!x.arriba || !opciones.titulo || !opciones.movimiento) continue;
          // Por un momento, el nombre grande es el de quien donó.
          x.titular(`¡${[...e.nombre].slice(0, 16).join('')}!`, true); clearTimeout(x.vuelve); x.vuelve = setTimeout(() => x.titular(opciones.titulo), 2800);
        }
      } else if (e.tipo === 'seguidor') { anotar('seguidor', e.nombre); for (const x of tiras) x.golpe = Math.max(x.golpe, .5); }
      else if (e.tipo === 'comentario') anotar('comentario', `${e.nombre}: ${e.texto}`);
    },
  };
})();
