// Firmas guardadas en el teléfono y utilidades para crearlas (trazo, texto y foto).
const KEY = 'galaxia-signatures';
const OLD = 'galaxia-signature'; // versión 1: una sola firma
export const MAX_SIGNATURES = 12;

export function listSignatures() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw).filter((s) => s && s.url);
    const old = localStorage.getItem(OLD);
    if (old) return [{ id: 'v1', kind: 'firma', url: old, date: 0 }];
  } catch { /* sin almacenamiento */ }
  return memory;
}
let memory = [];
function store(list) {
  memory = list;
  try { localStorage.setItem(KEY, JSON.stringify(list)); localStorage.removeItem(OLD); return true; } catch { return false; }
}
export const countSignatures = () => listSignatures().length;
export function saveSignature(sig) {
  const list = [{ id: 's' + Date.now(), date: Date.now(), kind: sig.kind || 'firma', url: sig.url, w: sig.w, h: sig.h }, ...listSignatures()].slice(0, MAX_SIGNATURES);
  return store(list);
}
export function deleteSignature(id) { store(listSignatures().filter((s) => s.id !== id)); }
/** La última usada pasa a ser la primera. */
export function touchSignature(id) { const l = listSignatures(); const i = l.findIndex((s) => s.id === id); if (i > 0) { const [s] = l.splice(i, 1); l.unshift(s); store(l); } }

/** Recorta los bordes transparentes. Devuelve {url, w, h} o null si está vacío. */
export function trimCanvas(c, maxW = 1000) {
  const { data, width, height } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 3 && y1 - y0 < 3) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(width - 1, x1 + pad); y1 = Math.min(height - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, maxW / w);
  const out = document.createElement('canvas'); out.width = Math.max(1, Math.round(w * k)); out.height = Math.max(1, Math.round(h * k));
  const ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, x0, y0, w, h, 0, 0, out.width, out.height);
  return { url: out.toDataURL('image/png'), w: out.width, h: out.height };
}

/** Dibuja un trazo con grosor según la velocidad o la presión, como una pluma. */
export function inkStroke(ctx, pts, { color, width }) {
  ctx.fillStyle = color;
  if (pts.length < 2) { const p = pts[0]; ctx.beginPath(); ctx.arc(p.x, p.y, width * 0.6, 0, Math.PI * 2); ctx.fill(); return; }
  let last = width * 0.75;
  const dot = (x, y, r) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); };
  ctx.beginPath();
  for (let i = 0; i < pts.length - 1; i++) {
    // Curva entre los puntos medios, para que el trazo no tenga esquinas
    const a = i ? { x: (pts[i - 1].x + pts[i].x) / 2, y: (pts[i - 1].y + pts[i].y) / 2 } : pts[0];
    const c = pts[i];
    const b = i === pts.length - 2 ? pts[i + 1] : { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    const len = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y);
    const dt = Math.max(1, pts[i + 1].t - pts[i].t);
    const speed = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y) / dt;
    const target = pts[i].p > 0 ? width * (0.35 + pts[i].p * 1.1) : width * Math.max(0.38, 1.12 / (1 + speed * 0.9));
    const next = last + (target - last) * 0.35;
    const n = Math.max(1, Math.ceil(len / 0.7));
    for (let k = 0; k <= n; k++) {
      const u = k / n, v = 1 - u;
      dot(v * v * a.x + 2 * v * u * c.x + u * u * b.x, v * v * a.y + 2 * v * u * c.y + u * u * b.y, (last + (next - last) * u) / 2);
    }
    last = next;
  }
  ctx.fill();
}

/** Tipos de letra manuscritos incluidos en la app. */
export const SIGN_FONTS = [
  { id: 'Mrs Saint Delafield', size: 1.25, load: () => import('@fontsource/mrs-saint-delafield/latin-400.css') },
  { id: 'Homemade Apple', size: 0.78, load: () => import('@fontsource/homemade-apple/latin-400.css') },
  { id: 'Sacramento', size: 1.15, load: () => import('@fontsource/sacramento/latin-400.css') },
  { id: 'Dancing Script', size: 1, load: () => import('@fontsource/dancing-script/latin-400.css') },
  { id: 'Caveat', size: 1.1, load: () => import('@fontsource/caveat/latin-400.css') },
];
export async function loadSignFonts() {
  await Promise.all(SIGN_FONTS.map(async (f) => { await f.load(); try { await document.fonts.load(`60px "${f.id}"`, 'Añ'); } catch { /* letra del sistema */ } }));
}

export function textSignature(text, font, color) {
  const size = 150 * font.size;
  const c = document.createElement('canvas');
  let ctx = c.getContext('2d');
  const f = `${size}px "${font.id}", cursive`;
  ctx.font = f;
  c.width = Math.ceil(ctx.measureText(text).width + size * 1.6); c.height = Math.ceil(size * 2.8);
  ctx = c.getContext('2d'); ctx.font = f; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, size * 0.8, size * 1.7);
  return trimCanvas(c);
}

/**
 * Saca la firma de una foto: compara cada punto con la luz del papel a su alrededor,
 * así funciona aunque haya sombras. strength 0-100: cuánta tinta se conserva.
 */
export function extractInk(img, { strength = 50, color = null } = {}) {
  const k = Math.min(1, 1100 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * k)), h = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const im = ctx.getImageData(0, 0, w, h), d = im.data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  const bg = localMean(g, w, h, Math.round(Math.max(w, h) / 14));
  const low = 0.34 - strength * 0.0031, high = low + 0.13; // contraste relativo al papel
  const rgb = color ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) : null;
  for (let i = 0; i < g.length; i++) {
    const dark = 1 - g[i] / Math.max(1, bg[i]);
    d[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, (dark - low) / (high - low))));
    if (rgb) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; }
  }
  // Quitar motas sueltas
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]);
  const kill = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!A(x, y)) continue;
    let n = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (A(x + a, y + b) > 60) n++;
    if (n < 6) kill.push((y * w + x) * 4 + 3);
  }
  for (const i of kill) d[i] = 0;
  ctx.putImageData(im, 0, 0);
  return trimCanvas(c, 900);
}

/** Media local con imagen integral (sirve para estimar la luz del papel). */
export function localMean(g, w, h, r) {
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}
