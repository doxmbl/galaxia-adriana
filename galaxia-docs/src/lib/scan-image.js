// Visión del escáner: encontrar la hoja en la foto, enderezarla y limpiar el fondo.
import { localMean } from './signatures.js';

const ctx2d = (c) => c.getContext('2d', { willReadFrequently: true });
export function fitCanvas(src, max) {
  const w0 = src.naturalWidth || src.width, h0 = src.naturalHeight || src.height, k = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const x = ctx2d(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function grayOf(c) {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data, g = new Float32Array(c.width * c.height);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  return g;
}
export const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** Esquinas de la hoja (fracciones 0–1, desde arriba a la izquierda en sentido horario) o null si no está clara. */
export function findPage(src) {
  const c = fitCanvas(src, 260), w = c.width, h = c.height, g = localMean(grayOf(c), w, h, 2);
  // Umbral de Otsu: papel claro sobre fondo más oscuro
  const hist = new Array(256).fill(0); g.forEach((v) => hist[v | 0]++);
  const total = g.length, sumAll = hist.reduce((s, v, i) => s + v * i, 0);
  let best = 0, thr = 128, sb = 0, wb = 0, gapAt = 0;
  for (let t = 0; t < 256; t++) { wb += hist[t]; sb += t * hist[t]; if (!wb || wb === total) continue; const mb = sb / wb, mf = (sumAll - sb) / (total - wb), v = wb * (total - wb) * (mb - mf) ** 2; if (v > best) { best = v; thr = t; gapAt = mf - mb; } }
  if (gapAt < 28) return null;
  const lab = new Int32Array(total); let id = 0, top = null;
  const stack = [];
  for (let i = 0; i < total; i++) {
    if (lab[i] || g[i] <= thr) continue;
    id++; let n = 0; const ext = [[Infinity], [-Infinity], [-Infinity], [Infinity]].map((a) => [a[0], 0]); // mín x+y, máx x−y, máx x+y, mín x−y
    stack.push(i); lab[i] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0; n++;
      if (x + y < ext[0][0]) ext[0] = [x + y, p]; if (x - y > ext[1][0]) ext[1] = [x - y, p]; if (x + y > ext[2][0]) ext[2] = [x + y, p]; if (x - y < ext[3][0]) ext[3] = [x - y, p];
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < total && !lab[q] && g[q] > thr) { lab[q] = id; stack.push(q); }
    }
    if (!top || n > top.n) top = { n, pts: ext.map(([, p]) => [p % w, (p / w) | 0]) };
  }
  if (!top) return null;
  const q = top.pts, area = Math.abs(q.reduce((s, p, i) => { const r = q[(i + 1) % 4]; return s + p[0] * r[1] - r[0] * p[1]; }, 0)) / 2;
  if (area < total * 0.14 || area > total * 0.985 || top.n / area < 0.7 || top.n / area > 1.25 || !convex(q)) return null;
  const mx = q.reduce((s, p) => s + p[0], 0) / 4, my = q.reduce((s, p) => s + p[1], 0) / 4; // un pelo hacia dentro, para no coger fondo
  return q.map(([x, y]) => [(mx + (x - mx) * 0.992 + 0.5) / w, (my + (y - my) * 0.992 + 0.5) / h]);
}
export function convex(q) {
  let sign = 0;
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], v = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(v) < 1e-6) return false; if (sign && Math.sign(v) !== sign) return false; sign = Math.sign(v); }
  return true;
}

/** Resuelve la transformación que lleva el rectángulo w×h a las cuatro esquinas. */
function homography(w, h, q) {
  const A = [], B = [];
  [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); });
  for (let i = 0; i < 8; i++) {
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [B[i], B[p]] = [B[p], B[i]];
    for (let r = 0; r < 8; r++) { if (r === i) continue; const f = A[r][i] / A[i][i]; for (let k = i; k < 8; k++) A[r][k] -= f * A[i][k]; B[r] -= f * B[i]; }
  }
  return B.map((v, i) => v / A[i][i]);
}

/** Endereza la hoja. quad en fracciones; turns = cuartos de vuelta a la derecha. */
export function warp(src, quad, turns = 0, max = 1900) {
  const W = src.width, H = src.height;
  const q = [0, 1, 2, 3].map((i) => { const p = quad[(i - turns + 4) % 4]; return [p[0] * (W - 1), p[1] * (H - 1)]; });
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.max(len(q[0], q[1]), len(q[3], q[2])), h = Math.max(len(q[0], q[3]), len(q[1], q[2]));
  const k = Math.min(1, max / Math.max(w, h)); w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  const m = homography(w, h, q), s = ctx2d(src).getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = ctx2d(c), im = x.createImageData(w, h), d = im.data;
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
    const z = m[6] * i + m[7] * j + 1, u = Math.max(0, Math.min(W - 1.001, (m[0] * i + m[1] * j + m[2]) / z)), v = Math.max(0, Math.min(H - 1.001, (m[3] * i + m[4] * j + m[5]) / z));
    const a = u | 0, b = v | 0, fx = u - a, fy = v - b, p = (b * W + a) * 4, r = p + W * 4;
    for (let n = 0; n < 3; n++) d[o + n] = (s[p + n] * (1 - fx) + s[p + 4 + n] * fx) * (1 - fy) + (s[r + n] * (1 - fx) + s[r + 4 + n] * fx) * fy;
    d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

export const FILTERS = [['magic', 'Nítido'], ['bw', 'Blanco y negro'], ['gray', 'Gris'], ['none', 'Original']];
/** Devuelve un canvas nuevo con el filtro aplicado. */
export function applyFilter(src, name) {
  const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = ctx2d(c); x.drawImage(src, 0, 0);
  if (name === 'none') return c;
  const im = x.getImageData(0, 0, w, h), d = im.data, g = grayOf(src);
  // Luz del papel: la media de las zonas claras de alrededor
  const r = Math.round(Math.max(w, h) / 22), mean = localMean(g, w, h, r), lit = new Float32Array(g.length), cnt = new Float32Array(g.length);
  for (let i = 0; i < g.length; i++) { const on = g[i] >= mean[i] * 0.96 ? 1 : 0; lit[i] = on * g[i]; cnt[i] = on; }
  const a = localMean(lit, w, h, r), b = localMean(cnt, w, h, r);
  for (let i = 0, o = 0; i < g.length; i++, o += 4) {
    const paper = Math.max(40, a[i] / Math.max(0.02, b[i]));
    if (name === 'bw') { const v = g[i] / paper, t = Math.max(0, Math.min(1, (v - 0.68) / 0.16)); d[o] = d[o + 1] = d[o + 2] = t * 255; }
    else if (name === 'gray') { const t = Math.max(0, Math.min(1, (g[i] / paper - 0.12) / 0.8)); d[o] = d[o + 1] = d[o + 2] = 255 * t ** 1.15; }
    else for (let n = 0; n < 3; n++) { const t = Math.max(0, Math.min(1, (d[o + n] / paper - 0.1) / 0.82)); d[o + n] = 255 * t ** 1.2; }
  }
  x.putImageData(im, 0, 0);
  return c;
}
