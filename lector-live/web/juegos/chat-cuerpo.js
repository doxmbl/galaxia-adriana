'use strict';
/*
 * Esqueleto y cuerpo de los personajes de los juegos de chat. Cada dibujo trae sus huesos medidos (HUESOS_CHAT):
 * aquí se doblan piernas, brazos, alas y colas con una malla, y el cuadro ya doblado se guarda. En el juego solo se
 * copia una imagen, igual que antes: por eso moverse de verdad no pone lento el teléfono.
 */
const CuerpoChat = (() => {
  const CUADROS = 12, LLENO = 26e6, TAU = Math.PI * 2, guarda = new Map(), fuentes = new Map(); let pesa = 0, turno = 0, libre = 0;
  const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** Las extremidades de un dibujo, en puntos de su recorte: raíz, codo, punta y grueso. */
  const ramas = (h, w, a) => { const r = []; for (let i = 0; i < h[1].length; i += 7) { const [x, y, mx, my, tx, ty, g] = h[1].slice(i, i + 7); r.push({ x: x / 100 * w, y: y / 100 * a, mx: mx / 100 * w, my: my / 100 * a, tx: tx / 100 * w, ty: ty / 100 * a, g: Math.max(a * .032, g / 100 * a), abajo: ty > 74 && ty - y > 10, arriba: ty < y - 6, lejos: tx }); } return r; };
  /** Cuánto gira cada hueso en la fase f (de 0 a 1). `mira`: 1 si el dibujo ve a la derecha. */
  function postura(R, modo, f, mira, w, a) {
    const s = Math.sin(f * TAU), c = Math.cos(f * TAU), patas = R.filter(r => r.abajo); for (const r of R) { r.a = 0; r.b = 0; }
    if (modo === 'nada') { R.forEach((r, i) => { const atras = mira > 0 ? r.lejos < 34 : r.lejos > 66; r.a = atras ? 0 : s * .16 * (i % 2 ? 1 : -1); r.b = atras ? 0 : c * .12; }); return; }
    if (modo === 'vuela') { R.forEach((r, i) => { r.a = r.arriba ? s * .3 * (r.tx < r.x ? 1 : -1) : s * .1 * (i % 2 ? 1 : -1); r.b = r.arriba ? c * .16 : c * .14; }); return; }
    if (modo === 'respira') { R.forEach((r, i) => { if (r.abajo) return; r.a = s * .07 * (i % 2 ? 1 : -1); r.b = c * .08; }); return; }
    // Brazos, orejas y antenas siguen el paso.
    R.forEach((r, i) => { if (!r.abajo) { r.a = (r.arriba ? s * .09 : s * .17) * (r.tx < w / 2 ? 1 : -1); r.b = c * .1; } });
    const dos = a > w * .72 || patas.length < 3; if (!dos) { patas.sort((p, q) => p.tx - q.tx).forEach((r, i) => { const z = Math.sin(f * TAU + (i % 2) * Math.PI), y = Math.cos(f * TAU + (i % 2) * Math.PI); r.a = z * .17; r.b = Math.max(0, y) * .24 * (r.tx < r.x ? -1 : 1); }); return; }
    const dosPatas = patas.sort((p, q) => Math.hypot(q.tx - q.x, q.ty - q.y) - Math.hypot(p.tx - p.x, p.ty - p.y)).slice(0, 2).sort((p, q) => p.tx - q.tx); if (!dosPatas.length) return; const [i, d] = dosPatas, ang = r => Math.atan2(r.tx - r.x, r.ty - r.y);
    // Lo que no es pierna pero cuelga abajo (faldón, sombra, capa) apenas se mueve.
    for (const r of patas) if (!dosPatas.includes(r)) r.a = s * .05;
    if (!d) { i.a = s * .3; i.b = Math.max(0, c) * .35 * mira; return; }
    // Unas piernas cortitas se doblan menos: así el pie no se rompe.
    const abre = ang(d) - ang(i), cierra = (1 - c) / 2;
    if (modo === 'cierra') { const A = Math.max(0, Math.min(.5, abre * .36)) * f * 2; i.a = -A; d.a = A; (mira > 0 ? i : d).b = .25 * f * 2 * mira; return; }
    if (abre > .5) { const corta = Math.min(1, Math.min(...[i, d].map(r => Math.hypot(r.tx - r.x, r.ty - r.y))) / (a * .3)), A = Math.min(.44, abre * .4) * corta, k = .4 * corta * corta; i.a = -A * cierra; d.a = A * cierra; i.b = Math.max(0, s) * k * mira; d.b = Math.max(0, -s) * k * mira; } else { i.a = s * .32; d.a = -s * .32; i.b = Math.max(0, c) * .42 * mira; d.b = Math.max(0, -c) * .42 * mira; }
  }
  const gira = (p, x, y, a) => { const s = Math.sin(a), c = Math.cos(a), X = p[0] - x, Y = p[1] - y; p[0] = x + X * c - Y * s; p[1] = y + X * s + Y * c; };
  const cerca = (x, y, ax, ay, bx, by) => { const X = bx - ax, Y = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * X + (y - ay) * Y) / (X * X + Y * Y || 1))); return [Math.hypot(x - ax - X * t, y - ay - Y * t), t]; };
  /** Dobla el dibujo: cada punto de la malla sigue al hueso que tiene más cerca. */
  function dobla(F, R, modo, f, mira) {
    const { w, h, px } = F, M = F.m, W = w + M * 2, H = h + M * 2, paso = Math.max(4, Math.round(h / 22)), nx = Math.ceil(w / paso), ny = Math.ceil(h / paso), V = new Float32Array((nx + 1) * (ny + 1) * 4); postura(R, modo, f, mira, w, h); const activos = R.filter(r => r.a || r.b), onda = modo === 'nada';
    for (let j = 0, n = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, n += 4) {
      const x = Math.min(w, i * paso), y = Math.min(h, j * paso); let X = 0, Y = 0, suma = 0, mayor = 0; for (const r of activos) { const [d1, t1] = cerca(x, y, r.x, r.y, r.mx, r.my), [d2, t2] = cerca(x, y, r.mx, r.my, r.tx, r.ty), d = Math.min(d1, d2); // El pie es más ancho que la pierna: hacia la punta el hueso manda más lejos, y entre dos piernas gana la más cercana.
        const z = r.abajo ? 1 + 1.9 * (d2 < d1 ? suave(0, .8, t2) : 0) : 1, n = d / (r.g * z), cubre = 1 - suave(1.5, 3.1, n); if (cubre <= 0) { r.k = 0; continue; } r.k = cubre / Math.pow(.35 + d / r.g, r.abajo ? 9 : 4); suma += r.k; mayor = Math.max(mayor, cubre); r.q1 = d2 < d1 ? 1 : suave(0, .6, t1); r.q2 = d2 < d1 ? suave(-.1, .35, t2) : 0; }
      if (suma) for (const r of activos) if (r.k) { const p = [x, y], k = r.k / suma * mayor; if (r.b) gira(p, r.mx, r.my, r.b * r.q2); gira(p, r.x, r.y, r.a * r.q1); X += (p[0] - x) * k; Y += (p[1] - y) * k; }
      // Los peces ondulan todo el cuerpo: nada en la cabeza y mucho en la cola.
      if (onda) { const k = mira > 0 ? 1 - x / w : x / w; X += Math.sin(f * TAU + k * 2.2) * k * k * w * .035; Y += Math.sin(f * TAU - k * 3.4) * k * k * h * .11; }
      V[n] = x; V[n + 1] = y; V[n + 2] = x + X + M; V[n + 3] = y + Y + M;
    }
    const sale = new Uint8ClampedArray(W * H * 4);
    const punto = (sx, sy, o) => { const x = Math.max(0, Math.min(w - 1.001, sx)), y = Math.max(0, Math.min(h - 1.001, sy)), a = x | 0, b = y | 0, u = x - a, v = y - b, i = (b * w + a) * 4, j = i + w * 4, p = px[i + 3] * (1 - u) * (1 - v), q = px[i + 7] * u * (1 - v), r = px[j + 3] * (1 - u) * v, s = px[j + 7] * u * v, A = p + q + r + s; if (A <= sale[o + 3]) return; sale[o] = (px[i] * p + px[i + 4] * q + px[j] * r + px[j + 4] * s) / A; sale[o + 1] = (px[i + 1] * p + px[i + 5] * q + px[j + 1] * r + px[j + 5] * s) / A; sale[o + 2] = (px[i + 2] * p + px[i + 6] * q + px[j + 2] * r + px[j + 6] * s) / A; sale[o + 3] = A; };
    const tri = (a, b, c) => {
      const ax = V[a + 2], ay = V[a + 3], bx = V[b + 2], by = V[b + 3], cx = V[c + 2], cy = V[c + 3], D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-4) return;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) + .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) + .5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, q = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D, r = 1 - p - q; if (p < -.02 || q < -.02 || r < -.02) continue; punto(V[a] * p + V[b] * q + V[c] * r, V[a + 1] * p + V[b + 1] * q + V[c + 1] * r, (y * W + x) * 4); }
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (!F.hay(i * paso, j * paso, paso)) continue; const a = (j * (nx + 1) + i) * 4, b = a + 4, c = a + (nx + 1) * 4; tri(a, b, c); tri(b, c + 4, c); }
    const l = document.createElement('canvas'); l.width = W; l.height = H; l.getContext('2d').putImageData(new ImageData(sale, W, H), 0, 0); return l;
  }
  /** El dibujo original al tamaño en que se usa. */
  function fuente(id, img, d, alto) {
    const k = `${id}|${alto}`; let F = fuentes.get(k); if (F) return F; const w = Math.max(8, Math.round(alto * d[3] / d[4])), l = document.createElement('canvas'); l.width = w; l.height = alto; const g = l.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, d[1], d[2], d[3], d[4], 0, 0, w, alto); const px = g.getImageData(0, 0, w, alto).data;
    F = { w, h: alto, px, m: Math.round(alto * .16), hay: (x, y, n) => { for (let b = Math.max(0, y - 1); b <= Math.min(alto - 1, y + n); b += 2) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + n); a += 2) if (px[(b * w + a) * 4 + 3]) return true; return false; } }; if (fuentes.size > 40) fuentes.delete(fuentes.keys().next().value); fuentes.set(k, F); return F;
  }
  /** Se llama una vez por cuadro. Doblar un dibujo nunca ocupa más de una séptima parte del tiempo: un teléfono lento descansa más entre uno y otro. */
  const nuevoCuadro = () => { turno = performance.now() >= libre ? 1 : 0; };
  /** El cuadro ya doblado, o el más parecido que haya mientras tanto; null si todavía no hay ninguno. */
  function cuadro(id, img, d, h, modo, f, px, mira) {
    if (!h || !h[1].length) return null; const alto = Math.max(32, Math.min(208, Math.ceil(px / 16) * 16)), n = modo === 'cierra' ? Math.round(f * 2) : Math.floor((f % 1 + 1) % 1 * CUADROS), base = `${id}|${modo}|${alto}|`; let c = guarda.get(base + n);
    if (c) { guarda.delete(base + n); guarda.set(base + n, c); return c; }
    if (turno > 0) { const t = performance.now(), F = fuente(id, img, d, alto); c = { l: dobla(F, ramas(h, F.w, F.h), modo, modo === 'cierra' ? n / 2 : n / CUADROS, mira), m: F.m, w: F.w, h: F.h }; c.pesa = c.l.width * c.l.height * 4; pesa += c.pesa; guarda.set(base + n, c); while (pesa > LLENO && guarda.size > 1) { const [k, v] = guarda.entries().next().value; guarda.delete(k); pesa -= v.pesa; v.l.width = v.l.height = 0; } const ya = performance.now(); turno -= Math.max(.3, ya - t); libre = ya + (ya - t) * 6; return c; }
    for (let i = 1; i < CUADROS; i++) { c = guarda.get(base + (n - i + CUADROS) % CUADROS); if (c) return c; } return null;
  }
  /** Los círculos del cuerpo puestos en el juego. Van un pelo más chicos que la figura: rozar no cuenta, tocar sí. */
  function circulos(h, d, x, y, alto, o = {}) {
    const w = alto * d[3] / d[4], c = h ? h[0] : [50, 50, 42], l = [], v = o.v ? -1 : 1, s = o.sube ? -1 : 1, G = o.giro || 0, sn = Math.sin(G), cs = Math.cos(G), j = o.justo ?? .88; for (let i = 0; i < c.length; i += 3) { let a = (c[i] / 100 - .5) * w * v, b = (c[i + 1] / 100 - .5) * alto; if (G) { const t = a * cs - b * sn; b = a * sn + b * cs; a = t; } if (!o.medio) b -= alto / 2; l.push(x + a, y + b * s, c[i + 2] / 100 * alto * j); } return l;
  }
  const chocan = (A, B) => { for (let i = 0; i < A.length; i += 3) for (let j = 0; j < B.length; j += 3) { const x = A[i] - B[j], y = A[i + 1] - B[j + 1], r = A[i + 2] + B[j + 2]; if (x * x + y * y < r * r) return true; } return false; };
  /** Dibuja encima el esqueleto y los círculos del golpe, para revisar. El pincel ya está puesto en el recorte. */
  function muestra(g, h, w, a, u) {
    if (!h) return; g.save(); g.globalAlpha = 1; g.lineWidth = 1.6 * u; g.strokeStyle = '#ffe45c'; for (let i = 0; i < h[0].length; i += 3) { g.beginPath(); g.arc(h[0][i] / 100 * w, h[0][i + 1] / 100 * a, h[0][i + 2] / 100 * a * .88, 0, 7); g.stroke(); }
    g.strokeStyle = '#ff5ad8'; g.fillStyle = '#5ff0ff'; g.lineWidth = 2.4 * u; for (const r of ramas(h, w, a)) { g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.mx, r.my); g.lineTo(r.tx, r.ty); g.stroke(); for (const [x, y] of [[r.x, r.y], [r.mx, r.my]]) { g.beginPath(); g.arc(x, y, 2.4 * u, 0, 7); g.fill(); } } g.restore();
  }
  return { nuevoCuadro, muestra, cuadro, circulos, chocan, CUADROS, medidas: () => ({ cuadros: guarda.size, pesa }) };
})();
