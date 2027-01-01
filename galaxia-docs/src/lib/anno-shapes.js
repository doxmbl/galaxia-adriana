// Geometría de las anotaciones: la misma forma se dibuja en pantalla (SVG) y en el PDF guardado.

/** Lista de comandos de trazo [letra, x, y, …] en coordenadas de la vista. */
export function shapePath(a) {
  if (a.type === 'pen') return smooth(a.pts);
  if (a.type === 'marker' || a.type === 'line') return a.pts.map((p, i) => [i ? 'L' : 'M', ...p]);
  if (a.type === 'arrow') {
    const [p, q] = a.pts, ang = Math.atan2(q[1] - p[1], q[0] - p[0]), len = 7 + a.w * 2.6;
    const wing = (d) => [q[0] - len * Math.cos(ang + d), q[1] - len * Math.sin(ang + d)];
    return [['M', ...p], ['L', ...q], ['M', ...wing(0.5)], ['L', ...q], ['L', ...wing(-0.5)]];
  }
  const { x, y, w, h } = a;
  if (a.type === 'ellipse') {
    const k = 0.5523, rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
    return [['M', cx + rx, cy], ['C', cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry], ['C', cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy], ['C', cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry], ['C', cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy], ['Z']];
  }
  if (a.type === 'check') return [['M', x + w * 0.06, y + h * 0.55], ['L', x + w * 0.38, y + h * 0.88], ['L', x + w * 0.94, y + h * 0.12]];
  if (a.type === 'cross') return [['M', x + w * 0.1, y + h * 0.1], ['L', x + w * 0.9, y + h * 0.9], ['M', x + w * 0.9, y + h * 0.1], ['L', x + w * 0.1, y + h * 0.9]];
  return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]; // rect y white
}

function smooth(pts) {
  if (pts.length < 3) return pts.map((p, i) => [i ? 'L' : 'M', ...p]);
  const out = [['M', ...pts[0]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const m = i === pts.length - 2 ? pts[i + 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    out.push(['Q', ...pts[i], ...m]);
  }
  return out;
}

/** Convierte los comandos en texto SVG aplicando map(x, y) a cada punto. */
export function pathText(cmds, map = (x, y) => [x, y]) {
  return cmds.map(([c, ...n]) => {
    let s = c;
    for (let i = 0; i < n.length; i += 2) { const [x, y] = map(n[i], n[i + 1]); s += (i ? ' ' : '') + x.toFixed(2) + ' ' + y.toFixed(2); }
    return s;
  }).join('');
}

const measure = document.createElement('canvas').getContext('2d');
export function textWidth(text, size) { measure.font = '100px Helvetica, Arial, sans-serif'; return measure.measureText(text).width * size / 100; }

export const isPath = (a) => !!a.pts;
export const isFilled = (a) => ['image', 'text', 'white'].includes(a.type);

export function bbox(a) {
  if (a.pts) {
    const xs = a.pts.map((p) => p[0]), ys = a.pts.map((p) => p[1]), pad = a.w / 2 + (a.type === 'arrow' ? 5 : 1);
    const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
    return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
  }
  if (a.type === 'text') { const lines = a.text.split('\n'); return { x: a.x, y: a.y, w: Math.max(8, ...lines.map((l) => textWidth(l, a.size))) + 2, h: lines.length * a.size * 1.2 }; }
  return { x: a.x, y: a.y, w: a.w, h: a.h };
}

export function rotatePt([x, y], [cx, cy], deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

/** ¿El punto toca la anotación? pad: tolerancia. solid: vale tocar dentro aunque esté vacía. */
export function hits(a, pt, pad, solid = true) {
  const b = bbox(a);
  if (a.rot) pt = rotatePt(pt, [b.x + b.w / 2, b.y + b.h / 2], -a.rot);
  if (a.pts) {
    for (let i = 0; i < a.pts.length; i++) {
      const p = a.pts[i], q = a.pts[i + 1] || p;
      const dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((pt[0] - p[0]) * dx + (pt[1] - p[1]) * dy) / L)) : 0;
      if (Math.hypot(pt[0] - p[0] - t * dx, pt[1] - p[1] - t * dy) <= pad + a.w / 2) return true;
    }
    return false;
  }
  const inside = (m) => pt[0] >= b.x - m && pt[0] <= b.x + b.w + m && pt[1] >= b.y - m && pt[1] <= b.y + b.h + m;
  if (!inside(pad)) return false;
  return solid || isFilled(a) || !inside(-pad - 2);
}
