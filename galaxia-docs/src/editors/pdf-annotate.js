// Anotar y firmar PDF: firma, texto, lápiz, resaltador, formas, sellos, tapar e imágenes.
import { h, iconBtn, toast, toastError, progress, formDialog, modal, pickFiles, confirmDialog, blobToDataURL, dataURLToBytes, loadImage, baseName, tick } from '../ui.js';
import { icon } from '../icons.js';
import { badge } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { openPdf } from '../lib/pdfjs.js';
import { loadPdfLib, loadPdfDoc, saveDoc } from '../lib/pdflib.js';
import { winAnsi } from '../convert/pdf-writer.js';
import { attachZoom, keepAnchor, zoomControl } from '../lib/zoom.js';
import { shapePath, pathText, bbox, hits, rotatePt } from '../lib/anno-shapes.js';
import { chooseSignature } from '../screens/signature.js';
import { parsePageList } from '../convert/index.js';
import { getPref, setPref } from '../lib/prefs.js';

const COLORS = ['#111318', '#1450d2', '#e6261f', '#00a05a', '#ffb400'];
const SVGNS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const clone = (o) => JSON.parse(JSON.stringify(o));
const SHAPES = [['rect', 'rect', 'Rectángulo'], ['ellipse', 'ellipse', 'Óvalo'], ['line', 'line', 'Línea'], ['arrow', 'arrow', 'Flecha'], ['check', 'check', 'Visto'], ['cross', 'cross', 'Equis']];
const HINTS = {
  hand: 'Toca una anotación para moverla o cambiarla. Pellizca para acercar.', text: 'Toca donde quieras escribir.', pen: 'Dibuja con un dedo; con dos te mueves y acercas.',
  marker: 'Pasa el dedo sobre el texto. Si vas recto, la línea se endereza.', shape: 'Arrastra para dibujar la forma.', white: 'Arrastra para tapar una zona con blanco.', eraser: 'Pasa el dedo por lo que quieras borrar.',
};

export async function openPdfAnnotator({ file, openFile, start = null }) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await openPdf(bytes);
  const n = pdf.numPages;
  let annos = []; // coordenadas de la vista a escala 1, con el origen arriba a la izquierda
  const images = new Map(); // clave → data URL (fuera del historial para no gastar memoria)
  const undo = [], redo = [];
  let tool = 'hand', shape = 'rect', selected = null, zoom = 1, dirty = false, nextId = 1;
  const style = { color: COLORS[2], width: 3, size: 14, marker: '#ffb400', markerW: 16, ...(getPref('annoStyle') || {}) };
  const saveStyle = () => setPref('annoStyle', style);

  const screen = openScreen({ title: file.name, subtitle: 'Anotar y firmar', badge: badge('pdf'), build: () => {} });
  screen.el.classList.add('anno-screen');
  const stage = h('div', { class: 'anno-stage' });
  screen.body.append(stage);
  const undoBtn = iconBtn('undo', 'Deshacer', () => step(undo, redo)), redoBtn = iconBtn('redo', 'Rehacer', () => step(redo, undo));
  screen.addAction(undoBtn); screen.addAction(redoBtn);
  screen.addAction(h('button', { type: 'button', class: 'btn primary save-btn', 'aria-label': 'Guardar PDF', onclick: save }, 'Guardar'));

  // ---------- Barras inferiores ----------
  const options = h('div', { class: 'anno-options' });
  const tools = h('div', { class: 'anno-tools', role: 'toolbar', 'aria-label': 'Herramientas' });
  const toolDefs = [
    ['hand', 'hand', 'Mover'], ['signature', 'signature', 'Firma', addSignature], ['text', 'text', 'Texto'], ['pen', 'pen', 'Lápiz'], ['marker', 'highlighter', 'Resaltar'],
    ['shape', 'shapes', 'Formas'], ['stamp', 'stamp', 'Sello', addStamp], ['date', 'calendar', 'Fecha', addDate], ['white', 'cover', 'Tapar'], ['image', 'image', 'Imagen', addImage], ['eraser', 'eraser', 'Borrar'],
  ];
  const toolBtns = {};
  for (const [id, ic, label, run] of toolDefs) { toolBtns[id] = h('button', { type: 'button', onclick: run || (() => setTool(id)), html: icon(ic) + `<span>${label}</span>` }); tools.append(toolBtns[id]); }
  screen.el.append(options, tools);
  const pageInd = h('span', { class: 'page-ind' }, `1 / ${n}`);
  const zctl = zoomControl({ get: () => zoom, set: setZoom, min: 0.6, max: 6, fits: [{ label: 'Ajustar al ancho', value: () => 1 }] });

  const swatches = (cur, on) => {
    const custom = h('input', { type: 'color', value: cur, 'aria-label': 'Otro color', onchange: () => on(custom.value) });
    const known = COLORS.includes(cur);
    return h('div', { class: 'swatches' }, COLORS.map((c) => h('button', { type: 'button', class: 'ink', 'aria-label': 'Color ' + c, 'aria-pressed': String(c === cur), style: { '--c': c }, onclick: () => on(c) })),
      h('span', { class: 'ink any', 'aria-pressed': String(!known), style: { '--c': known ? 'transparent' : cur } }, custom));
  };
  const slider = (label, min, max, value, on, done) => { const i = h('input', { type: 'range', min, max, step: max > 20 ? 1 : 0.5, value, 'aria-label': label, oninput: () => on(+i.value), onchange: () => done?.() }); return h('label', { class: 'mini-range' }, h('span', {}, label), i); };

  function paint() {
    for (const [id, b] of Object.entries(toolBtns)) b.setAttribute('aria-pressed', String(id === tool));
    undoBtn.disabled = !undo.length; redoBtn.disabled = !redo.length;
    stage.classList.toggle('drawing', tool !== 'hand');
    options.innerHTML = '';
    if (selected) {
      const a = selected;
      const hasColor = 'color' in a;
      options.append(
        a.type === 'text' ? h('button', { type: 'button', class: 'btn sm', onclick: () => editText(a), html: icon('edit') + '<span>Editar</span>' }) : null || '',
        n > 1 ? h('button', { type: 'button', class: 'btn sm', onclick: () => copyToPages(a), html: icon('layers') + '<span>Más páginas</span>' }) : '',
        iconBtn('copy', 'Duplicar', () => duplicate(a)), iconBtn('front', 'Traer al frente', () => change(() => { annos = annos.filter((x) => x !== a); annos.push(a); }, a)),
        iconBtn('trash', 'Eliminar', () => remove(a)),
        a.type === 'white' ? '' : slider('Opacidad', 10, 100, Math.round((a.op ?? 1) * 100), (v) => { a.op = v / 100; draw(a); }, () => { markUndo(before); before = snap(); }),
        a.type === 'text' ? slider('Tamaño', 6, 72, a.size, (v) => { a.size = v; draw(a); }, () => { style.size = a.size; saveStyle(); markUndo(before); before = snap(); }) : '',
        hasColor ? swatches(a.color, (c) => { change(() => { a.color = c; }, a); if (a.type !== 'marker') { style.color = c; saveStyle(); } }) : '');
      let before = snap();
    } else if (tool === 'hand') {
      options.append(pageInd, h('span', { class: 'grow' }), zctl.node);
    } else {
      if (tool === 'shape') options.append(h('div', { class: 'seg icons' }, SHAPES.map(([id, ic, label]) => h('button', { type: 'button', 'aria-label': label, title: label, 'aria-pressed': String(shape === id), onclick: () => { shape = id; paint(); }, html: icon(ic) }))));
      if (tool === 'pen' || tool === 'shape') options.append(swatches(style.color, (c) => { style.color = c; saveStyle(); paint(); }), slider('Grosor', 1, 14, style.width, (v) => { style.width = v; saveStyle(); }));
      if (tool === 'marker') options.append(swatches(style.marker, (c) => { style.marker = c; saveStyle(); paint(); }), slider('Grosor', 6, 40, style.markerW, (v) => { style.markerW = v; saveStyle(); }));
      if (tool === 'text') options.append(swatches(style.color, (c) => { style.color = c; saveStyle(); paint(); }), slider('Tamaño', 6, 72, style.size, (v) => { style.size = v; saveStyle(); }));
      if (tool === 'white' || tool === 'eraser') options.append(h('span', { class: 'small' }, HINTS[tool]));
    }
  }
  const hinted = new Set();
  function setTool(t) {
    tool = t; select(null, false); paint();
    if (!hinted.has(t) && t !== 'white' && t !== 'eraser') { hinted.add(t); toast(HINTS[t]); }
  }

  // ---------- Páginas ----------
  const pages = [];
  for (let i = 1; i <= n; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const svg = el('svg', { class: 'ov', viewBox: `0 0 ${vp.width} ${vp.height}` });
    const layer = el('g', {}), ui = el('g', {});
    svg.append(layer, ui);
    const node = h('div', { class: 'anno-page', 'data-page': i });
    node.append(svg); stage.append(node);
    pages.push({ num: i, page, vp, el: node, layer, ui, rendered: 0 });
  }
  const baseScale = () => Math.min((screen.body.clientWidth - 20) / pages[0].vp.width, 1.6);
  const scale = () => baseScale() * zoom;
  const px = (v) => v / scale(); // píxeles de pantalla → unidades de página
  function layout() {
    const s = scale();
    for (const p of pages) { p.el.style.width = Math.floor(p.vp.width * s) + 'px'; p.el.style.height = Math.floor(p.vp.height * s) + 'px'; }
  }
  layout();
  const near = new Set();
  async function renderPage(p) {
    const s = scale();
    if (p.rendered === s) return;
    p.rendered = s;
    let ratio = Math.min(2.5, devicePixelRatio || 1);
    const area = p.vp.width * p.vp.height * s * s;
    if (area * ratio * ratio > 14e6) ratio = Math.sqrt(14e6 / area);
    const vp = p.page.getViewport({ scale: s * ratio });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
    try { await p.page.render({ canvas, viewport: vp, background: '#ffffff' }).promise; } catch { return; }
    if (p.rendered !== s) return;
    p.el.querySelector('canvas')?.remove();
    p.el.prepend(canvas);
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const p = pages[+e.target.dataset.page - 1];
    if (e.isIntersecting) { near.add(p); renderPage(p); } else { near.delete(p); p.rendered = 0; p.el.querySelector('canvas')?.remove(); }
  }), { root: screen.body, rootMargin: '900px 0px' });
  pages.forEach((p) => io.observe(p.el));
  let zt = 0;
  function setZoom(z, anchor) {
    z = Math.max(0.6, Math.min(6, z));
    keepAnchor(screen.body, pages.map((p) => p.el), anchor, () => { zoom = z; layout(); });
    zctl.update(); drawSelection();
    clearTimeout(zt); zt = setTimeout(() => near.forEach(renderPage), 80);
  }
  attachZoom({ scroller: screen.body, content: stage, get: () => zoom, set: setZoom, min: 0.6, max: 6, onPinchStart: cancelGesture, canDoubleTap: () => tool === 'hand' && !selected });
  const ro = new ResizeObserver(() => { layout(); near.forEach(renderPage); drawSelection(); });
  ro.observe(screen.body);
  screen.body.addEventListener('scroll', () => { pageInd.textContent = `${visiblePage().num} / ${n}`; }, { passive: true });
  function visiblePage() {
    const r = screen.body.getBoundingClientRect(), mid = r.top + r.height * 0.45;
    return pages.find((p) => p.el.getBoundingClientRect().bottom > mid) || pages[n - 1];
  }

  // ---------- Dibujar ----------
  function draw(a) {
    const p = pages[a.page - 1];
    const old = p.layer.querySelector(`[data-id="${a.id}"]`);
    let e;
    if (a.type === 'text') {
      e = el('text', { 'font-family': 'Helvetica, Arial, sans-serif', 'font-size': a.size, fill: a.color });
      a.text.split('\n').forEach((line, i) => { const t = el('tspan', { x: a.x, y: a.y + a.size * 0.9 + i * a.size * 1.2 }); t.textContent = line || ' '; e.append(t); });
    } else if (a.type === 'image') {
      e = el('image', { x: a.x, y: a.y, width: a.w, height: a.h, preserveAspectRatio: 'none', href: images.get(a.img) });
      if (a.rot) e.setAttribute('transform', `rotate(${a.rot} ${a.x + a.w / 2} ${a.y + a.h / 2})`);
    } else {
      e = el('path', { d: pathText(shapePath(a)), fill: a.type === 'white' ? '#ffffff' : 'none', 'stroke-linejoin': 'round', 'stroke-linecap': a.type === 'marker' ? 'butt' : 'round' });
      if (a.type !== 'white') { e.setAttribute('stroke', a.color); e.setAttribute('stroke-width', a.pts ? a.w : a.sw); }
      if (a.type === 'marker') e.style.mixBlendMode = 'multiply';
    }
    e.dataset.id = a.id;
    e.setAttribute('opacity', (a.op ?? 1) * (a.type === 'marker' ? 0.42 : 1));
    if (old) old.replaceWith(e); else p.layer.append(e);
    if (selected === a) drawSelection();
  }
  function drawAll() { pages.forEach((p) => { p.layer.innerHTML = ''; }); annos.forEach(draw); drawSelection(); }
  function drawSelection() {
    pages.forEach((p) => { p.ui.innerHTML = ''; });
    const a = selected;
    if (!a) return;
    const g = pages[a.page - 1].ui, b = bbox(a), m = px(5);
    if (a.rot) g.setAttribute('transform', `rotate(${a.rot} ${b.x + b.w / 2} ${b.y + b.h / 2})`); else g.removeAttribute('transform');
    g.append(el('rect', { class: 'selbox', x: b.x - m, y: b.y - m, width: b.w + m * 2, height: b.h + m * 2, 'stroke-width': px(1.6), 'stroke-dasharray': `${px(6)} ${px(4)}`, rx: px(3) }));
    const handle = (name, x, y, ic) => {
      g.append(el('circle', { class: 'handle' + (ic ? ' alt' : ''), cx: x, cy: y, r: px(8), 'stroke-width': px(2.5) }), el('circle', { class: 'grab', 'data-h': name, cx: x, cy: y, r: px(22) }));
    };
    if (a.type === 'line' || a.type === 'arrow') { handle('p0', ...a.pts[0]); handle('p1', ...a.pts[1]); return; }
    if (a.type === 'image') { const y = b.y - m - px(26); g.append(el('line', { class: 'selline', x1: b.x + b.w / 2, y1: b.y - m, x2: b.x + b.w / 2, y2: y, 'stroke-width': px(1.6) })); handle('rot', b.x + b.w / 2, y, true); }
    if (!a.pts) handle('size', b.x + b.w + m, b.y + b.h + m);
  }
  function select(a, repaint = true) { selected = a; drawSelection(); if (repaint) paint(); }

  // ---------- Historial ----------
  const snap = () => JSON.stringify(annos);
  function markUndo(before) { undo.push(before); if (undo.length > 80) undo.shift(); redo.length = 0; dirty = true; undoBtn.disabled = false; redoBtn.disabled = true; }
  function change(fn, keep = null) { const b = snap(); fn(); markUndo(b); drawAll(); select(keep && annos.includes(keep) ? keep : null); }
  function step(from, to) {
    if (!from.length) return;
    cancelGesture();
    to.push(snap());
    const id = selected?.id;
    annos = JSON.parse(from.pop()); dirty = true;
    selected = annos.find((a) => a.id === id) || null;
    drawAll(); paint();
  }
  const make = (a) => ({ id: nextId++, ...a });
  function add(a) { const o = make(a); change(() => annos.push(o), null); tool = 'hand'; select(o); return o; }
  function remove(a) { change(() => { annos = annos.filter((x) => x !== a); }); }
  function duplicate(a) {
    const o = { ...clone(a), id: nextId++ };
    if (o.pts) o.pts = o.pts.map((p) => [p[0] + 14, p[1] + 14]); else { o.x += 14; o.y += 14; }
    change(() => annos.push(o), o);
  }
  async function copyToPages(a) {
    const v = await formDialog({ title: 'Copiar a más páginas', ok: 'Copiar', intro: `Se pondrá en el mismo lugar. El documento tiene ${n} páginas.`, fields: [
      { key: 'which', label: 'Páginas', type: 'seg', value: 'all', options: [{ value: 'all', label: 'Todas' }, { value: 'odd', label: 'Impares' }, { value: 'even', label: 'Pares' }, { value: 'list', label: 'Elegir' }] },
      { key: 'list', label: 'Si eliges «Elegir», escribe cuáles', value: `1-${n}`, hint: 'Ejemplo: 1-3, 5, 8' }] });
    if (!v) return;
    let nums;
    try { nums = v.which === 'list' ? parsePageList(v.list, n) : pages.map((p) => p.num).filter((k) => v.which === 'all' || (k % 2 === 1) === (v.which === 'odd')); } catch (e) { toastError(e); return; }
    const from = pages[a.page - 1].vp;
    const extra = [...new Set(nums)].filter((k) => k !== a.page).map((k) => {
      const o = { ...clone(a), id: nextId++, page: k }, to = pages[k - 1].vp;
      // En páginas de otro tamaño se respeta la posición relativa
      const b = bbox(a), dx = (to.width - b.w) * (b.x / Math.max(1, from.width - b.w)) - b.x, dy = (to.height - b.h) * (b.y / Math.max(1, from.height - b.h)) - b.y;
      if (o.pts) o.pts = o.pts.map((p) => [p[0] + dx, p[1] + dy]); else { o.x += dx; o.y += dy; }
      return o;
    });
    if (!extra.length) return;
    change(() => annos.push(...extra), a);
    toast(`Copiado en ${extra.length} ${extra.length === 1 ? 'página más' : 'páginas más'}`);
  }

  // ---------- Gestos ----------
  const ptOf = (p, e) => { const r = p.el.getBoundingClientRect(); return [(e.clientX - r.left) * (p.vp.width / r.width), (e.clientY - r.top) * (p.vp.height / r.height)]; };
  const hit = (page, pt, solid) => { for (let i = annos.length - 1; i >= 0; i--) if (annos[i].page === page && hits(annos[i], pt, px(9), solid)) return annos[i]; return null; };
  let gesture = null;
  function cancelGesture() {
    if (!gesture) return;
    const g = gesture; gesture = null;
    if (g.before) { annos = JSON.parse(g.before); selected = null; drawAll(); }
  }
  for (const p of pages) {
    p.el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button > 0) return;
      const pt = ptOf(p, e);
      const grab = () => { p.el.setPointerCapture(e.pointerId); e.preventDefault(); };
      if (tool === 'hand') {
        const hd = e.target.dataset?.h;
        if (hd && selected) { gesture = { kind: hd, a: selected, start: pt, orig: clone(selected), before: snap() }; grab(); return; }
        const inSel = selected && selected.page === p.num && (e.target.classList?.contains('selbox') || hits(selected, pt, px(9)));
        const a = inSel ? selected : hit(p.num, pt, false);
        const was = a && a === selected;
        if (a !== selected) select(a);
        if (a) { gesture = { kind: 'move', a, was, start: pt, orig: clone(a), before: snap() }; grab(); }
        return;
      }
      grab();
      const before = snap();
      const begin = (a, kind) => { const o = make({ page: p.num, ...a }); annos.push(o); draw(o); gesture = { kind, a: o, start: pt, before }; };
      if (tool === 'text') gesture = { kind: 'text', start: pt };
      else if (tool === 'eraser') { gesture = { kind: 'erase', before, count: 0 }; eraseAt(p, pt); }
      else if (tool === 'pen') begin({ type: 'pen', color: style.color, w: style.width, pts: [pt] }, 'draw');
      else if (tool === 'marker') begin({ type: 'marker', color: style.marker, w: style.markerW, pts: [pt] }, 'draw');
      else if (tool === 'white') begin({ type: 'white', x: pt[0], y: pt[1], w: 1, h: 1 }, 'box');
      else if (shape === 'line' || shape === 'arrow') begin({ type: shape, color: style.color, w: style.width, pts: [pt, pt] }, 'seg');
      else begin({ type: shape, color: style.color, sw: style.width, x: pt[0], y: pt[1], w: 1, h: 1 }, 'box');
    });
    p.el.addEventListener('pointermove', (e) => {
      const g = gesture;
      if (!g || !e.isPrimary) return;
      const pt = ptOf(p, e), a = g.a;
      const dx = g.start ? pt[0] - g.start[0] : 0, dy = g.start ? pt[1] - g.start[1] : 0;
      if (g.kind === 'draw') { for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const q = ptOf(p, ev), l = a.pts[a.pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > px(2)) a.pts.push(q); } }
      else if (g.kind === 'seg') { a.pts[1] = e.shiftKey ? (Math.abs(dx) > Math.abs(dy) ? [pt[0], g.start[1]] : [g.start[0], pt[1]]) : pt; }
      else if (g.kind === 'box') { a.x = Math.min(pt[0], g.start[0]); a.y = Math.min(pt[1], g.start[1]); a.w = Math.abs(dx); a.h = Math.abs(dy); if (e.shiftKey || a.type === 'check' || a.type === 'cross') a.w = a.h = Math.max(a.w, a.h); }
      else if (g.kind === 'erase') { eraseAt(p, pt); return; }
      else if (g.kind === 'move') {
        if (!g.moved && Math.hypot(dx, dy) < px(4)) return;
        g.moved = true;
        if (a.pts) a.pts = g.orig.pts.map((q) => [q[0] + dx, q[1] + dy]); else { a.x = g.orig.x + dx; a.y = g.orig.y + dy; }
      } else if (g.kind === 'p0' || g.kind === 'p1') { g.moved = true; a.pts[+g.kind[1]] = pt; }
      else if (g.kind === 'rot') { g.moved = true; const c = [a.x + a.w / 2, a.y + a.h / 2]; let d = Math.atan2(pt[1] - c[1], pt[0] - c[0]) * 180 / Math.PI + 90; const q = Math.round(d / 90) * 90; if (Math.abs(d - q) < 4) d = q; a.rot = ((Math.round(d) % 360) + 360) % 360; }
      else if (g.kind === 'size') {
        g.moved = true;
        const o = g.orig, b = bbox(o);
        const [lx, ly] = o.rot ? rotatePt([dx, dy], [0, 0], -o.rot) : [dx, dy];
        if (a.type === 'text') a.size = Math.max(5, Math.min(200, o.size * Math.max(0.2, (b.w + lx) / b.w)));
        else if (a.type === 'image' || a.type === 'check' || a.type === 'cross') { const k = Math.max(8 / o.w, (o.w + lx) / o.w); a.w = o.w * k; a.h = o.h * k; }
        else { a.w = Math.max(4, o.w + lx); a.h = Math.max(4, o.h + ly); }
        if (o.rot) { // la esquina contraria no se mueve
          const c0 = rotatePt([o.x, o.y], [o.x + o.w / 2, o.y + o.h / 2], o.rot), c1 = rotatePt([o.x, o.y], [o.x + a.w / 2, o.y + a.h / 2], o.rot);
          a.x = o.x + c0[0] - c1[0]; a.y = o.y + c0[1] - c1[1];
        }
      } else return;
      draw(a);
    });
    const end = (e) => {
      if (!e.isPrimary) return;
      const g = gesture; gesture = null;
      if (!g) return;
      const a = g.a;
      if (e.type === 'pointercancel' && g.kind !== 'draw') { if (g.before) { gesture = g; cancelGesture(); paint(); } return; }
      if (g.kind === 'text') { addText(p.num, g.start); return; }
      if (g.kind === 'erase') { if (g.count) markUndo(g.before); return; }
      if (g.kind === 'draw') {
        if (a.pts.length === 1) a.pts.push([a.pts[0][0] + 0.4, a.pts[0][1] + 0.4]);
        if (a.type === 'marker') straighten(a);
        draw(a); markUndo(g.before);
      } else if (g.kind === 'box' || g.kind === 'seg') {
        const small = g.kind === 'seg' ? Math.hypot(a.pts[1][0] - a.pts[0][0], a.pts[1][1] - a.pts[0][1]) < 5 : a.w < 5 && a.h < 5;
        if (small && (a.type === 'check' || a.type === 'cross')) { a.w = a.h = 16; a.x -= 8; a.y -= 8; draw(a); markUndo(g.before); } // un toque pone la marca
        else if (small) { gesture = g; cancelGesture(); } else markUndo(g.before);
      } else if (g.moved) { markUndo(g.before); paint(); }
      else if (g.kind === 'move' && a.type === 'text' && g.was) editText(a);
    };
    p.el.addEventListener('pointerup', end);
    p.el.addEventListener('pointercancel', end);
  }
  function eraseAt(p, pt) {
    const a = hit(p.num, pt, false);
    if (!a) return;
    annos = annos.filter((x) => x !== a); gesture.count++;
    p.layer.querySelector(`[data-id="${a.id}"]`)?.remove();
  }
  function straighten(a) {
    const ys = a.pts.map((q) => q[1]), xs = a.pts.map((q) => q[0]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y = ys.reduce((s, v) => s + v, 0) / ys.length;
    if (x1 - x0 > 26 && ys.every((v) => Math.abs(v - y) < Math.max(7, a.w * 0.5))) a.pts = [[x0, y], [x1, y]];
  }

  // ---------- Insertar ----------
  async function textDialog({ text, size }) {
    return formDialog({ title: 'Texto', fields: [
      { key: 'text', label: 'Texto', type: 'textarea', value: text, placeholder: 'Escribe aquí' },
      { key: 'size', label: 'Tamaño', type: 'range', min: 6, max: 72, value: Math.round(size), unit: ' pt' }] });
  }
  async function addText(page, pt) {
    const v = await textDialog({ text: '', size: style.size });
    if (!v || !v.text.trim()) return;
    style.size = v.size; saveStyle();
    add({ page, type: 'text', x: pt[0], y: pt[1] - v.size * 0.6, size: v.size, color: style.color, text: v.text });
  }
  async function editText(a) {
    const v = await textDialog({ text: a.text, size: a.size });
    if (!v) return;
    if (!v.text.trim()) { remove(a); return; }
    change(() => { a.text = v.text; a.size = v.size; }, a);
  }
  /** Centro de lo que se ve ahora, en coordenadas de la página visible. */
  function viewCenter() {
    const p = visiblePage(), r = p.el.getBoundingClientRect(), b = screen.body.getBoundingClientRect(), k = p.vp.width / r.width;
    const mid = (lo, hi, a, c) => (Math.max(lo, a) + Math.min(hi, c)) / 2;
    return { p, x: (mid(b.left, b.right, r.left, r.right) - r.left) * k, y: (mid(b.top, b.bottom, r.top, r.bottom) - r.top) * k };
  }
  function placeImage(src, w0, h0, frac, extra = {}) {
    let { p, x, y } = viewCenter();
    let w = p.vp.width * frac, hh = w * (h0 / w0);
    const lim = p.vp.height * 0.6; if (hh > lim) { w *= lim / hh; hh = lim; }
    // Si ya hay algo justo ahí, ponerlo debajo para que no se tapen
    while (annos.some((a) => a.page === p.num && a.type === 'image' && Math.abs(a.x + a.w / 2 - x) < 12 && Math.abs(a.y + a.h / 2 - y) < hh * 0.7) && y < p.vp.height - hh) y += hh + 12;
    let key = [...images].find(([, v]) => v === src)?.[0];
    if (!key) { key = 'i' + (images.size + 1); images.set(key, src); }
    return add({ page: p.num, type: 'image', img: key, x: Math.max(0, Math.min(p.vp.width - w, x - w / 2)), y: Math.max(0, Math.min(p.vp.height - hh, y - hh / 2)), w, h: hh, ...extra });
  }
  async function addImage() {
    const [f] = await pickFiles({ accept: 'image/*' });
    if (!f) return;
    try {
      const img = await loadImage(await blobToDataURL(f));
      const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
      const ctx = c.getContext('2d'); const jpg = /jpe?g/i.test(f.type);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      placeImage(c.toDataURL(jpg ? 'image/jpeg' : 'image/png', 0.9), c.width, c.height, 0.45);
    } catch (e) { toastError(e, 'No se pudo cargar la imagen'); }
  }
  async function addSignature() {
    const sig = await chooseSignature();
    if (!sig) return;
    const iniciales = sig.kind === 'iniciales';
    placeImage(sig.url, sig.w, sig.h, iniciales ? 0.12 : Math.min(0.34, 0.12 * (sig.w / sig.h)), { sign: 1 });
    toast('Arrástrala a su sitio. El punto azul cambia el tamaño y el de arriba la gira.');
  }
  function addDate() {
    const { p, x, y } = viewCenter();
    add({ page: p.num, type: 'text', x: x - 30, y: y - 8, size: style.size, color: style.color === COLORS[4] ? COLORS[0] : style.color, text: new Date().toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: 'numeric' }) });
  }
  async function addStamp() {
    const { stampDialog } = await import('../screens/stamps.js');
    const s = await stampDialog();
    if (s) { placeImage(s.url, s.w, s.h, 0.34); }
  }

  async function save() {
    if (!annos.length) { toast('Todavía no has añadido nada al documento.'); return; }
    select(null);
    const prog = progress('Guardando PDF', 'Aplicando anotaciones…');
    try {
      await tick();
      const blob = await applyAnnotations(bytes, annos, pages, images);
      prog.close(); dirty = false;
      const signed = annos.some((a) => a.sign);
      await deliver(blob, `${baseName(file.name)} (${signed ? 'firmado' : 'anotado'}).pdf`, { openFile });
    } catch (e) { prog.close(); toastError(e, 'No se pudo guardar'); }
  }

  const nudge = (dx, dy) => () => change(() => { const a = selected; if (a.pts) a.pts = a.pts.map((q) => [q[0] + dx, q[1] + dy]); else { a.x += dx; a.y += dy; } }, selected);
  const sel = () => !!selected;
  screen.keys = [
    { keys: 'mod+s', label: 'Guardar el PDF', group: 'Documento', run: save },
    { keys: 'mod+z', label: 'Deshacer', group: 'Documento', run: () => step(undo, redo) }, { keys: ['mod+shift+z', 'mod+y'], label: 'Rehacer', group: 'Documento', run: () => step(redo, undo) },
    { keys: 'escape', label: 'Soltar la selección o la herramienta', group: 'Documento', when: () => sel() || tool !== 'hand', run: () => { tool = 'hand'; select(null); } },
    { keys: ['delete', 'backspace'], label: 'Eliminar lo elegido', group: 'Selección', when: sel, run: () => remove(selected) },
    { keys: 'mod+d', label: 'Duplicar', group: 'Selección', when: sel, run: () => duplicate(selected) },
    { keys: 'arrowleft', show: '← ↑ ↓ →', label: 'Mover un poco', group: 'Selección', when: sel, run: nudge(-2, 0) },
    ...[['arrowright', 2, 0], ['arrowup', 0, -2], ['arrowdown', 0, 2]].map(([k, x, y]) => ({ keys: k, hidden: true, when: sel, run: nudge(x, y) })),
    ...[['v', 'hand', 'Mover'], ['t', 'text', 'Texto'], ['p', 'pen', 'Lápiz'], ['r', 'marker', 'Resaltador'], ['g', 'shape', 'Formas'], ['w', 'white', 'Tapar'], ['e', 'eraser', 'Borrador']].map(([k, id, label]) => ({ keys: k, label, group: 'Herramientas', run: () => setTool(id) })),
    { keys: 'f', label: 'Firma', group: 'Herramientas', run: addSignature }, { keys: 's', label: 'Sello', group: 'Herramientas', run: addStamp }, { keys: 'd', label: 'Fecha de hoy', group: 'Herramientas', run: addDate },
    ...zctl.keys,
  ];
  screen.canClose = async () => !dirty || confirmDialog('Las anotaciones no se han guardado.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => { io.disconnect(); ro.disconnect(); clearTimeout(zt); pdf.loadingTask.destroy().catch(() => {}); };
  paint();
  if (start === 'signature') setTimeout(addSignature, 60);
  return screen;
}

/** Dibuja las anotaciones sobre el PDF original con pdf-lib. */
async function applyAnnotations(bytes, annos, pages, images) {
  const { rgb, degrees, StandardFonts, BlendMode } = await loadPdfLib();
  const doc = await loadPdfDoc(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const docPages = doc.getPages();
  const col = (hex) => rgb(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
  const cache = new Map();
  for (const a of annos) {
    const vp = pages[a.page - 1].vp, page = docPages[a.page - 1];
    const toPdf = (x, y) => vp.convertToPdfPoint(x, y);
    const rot = vp.rotation || 0, op = a.op ?? 1;
    if (a.type === 'text') {
      a.text.split('\n').forEach((line, i) => {
        const [x, y] = toPdf(a.x, a.y + a.size * 0.9 + i * a.size * 1.2);
        page.drawText(winAnsi(line), { x, y, size: a.size, font, color: col(a.color), opacity: op, rotate: degrees(rot) });
      });
    } else if (a.type === 'image') {
      const src = images.get(a.img);
      if (!cache.has(src)) { const u8 = dataURLToBytes(src); cache.set(src, src.startsWith('data:image/png') ? await doc.embedPng(u8) : await doc.embedJpg(u8)); }
      const [vx, vy] = rotatePt([a.x, a.y + a.h], [a.x + a.w / 2, a.y + a.h / 2], a.rot || 0);
      const [x, y] = toPdf(vx, vy);
      page.drawImage(cache.get(src), { x, y, width: a.w, height: a.h, opacity: op, rotate: degrees(rot - (a.rot || 0)) });
    } else {
      const d = pathText(shapePath(a), (x, y) => { const [px, py] = toPdf(x, y); return [px, -py]; });
      if (a.type === 'white') page.drawSvgPath(d, { x: 0, y: 0, color: rgb(1, 1, 1), borderWidth: 0 });
      else page.drawSvgPath(d, { x: 0, y: 0, borderColor: col(a.color), borderWidth: a.pts ? a.w : a.sw, borderOpacity: op * (a.type === 'marker' ? 0.42 : 1), borderLineCap: a.type === 'marker' ? 0 : 1, ...(a.type === 'marker' ? { blendMode: BlendMode.Multiply } : {}) });
    }
  }
  return saveDoc(doc);
}
