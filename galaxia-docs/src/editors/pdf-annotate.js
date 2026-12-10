// Anotar y firmar PDF: texto, lápiz, resaltador, rectángulos, tapar, imágenes y firma.
import { h, iconBtn, toast, toastError, progress, formDialog, modal, pickFiles, confirmDialog, blobToDataURL, loadImage, baseName, tick, menuDialog } from '../ui.js';
import { icon } from '../icons.js';
import { badge } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { openPdf } from '../lib/pdfjs.js';
import { loadPdfLib, loadPdfDoc, saveDoc } from '../lib/pdflib.js';
import { winAnsi } from '../convert/pdf-writer.js';

const COLORS = ['#111318', '#0a5cff', '#e6261f', '#00a05a', '#ffb400'];
const SVGNS = 'http://www.w3.org/2000/svg';

export async function openPdfAnnotator({ file, openFile }) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await openPdf(bytes);
  const n = pdf.numPages;
  const annos = []; // {id, page, type, ...} en coordenadas de la vista a escala 1 (origen arriba a la izquierda)
  const undo = [];
  let tool = 'hand', color = COLORS[2], width = 3, textSize = 16, selected = null, zoom = 1, dirty = false;
  let nextId = 1;

  const screen = openScreen({ title: file.name, subtitle: 'Anotar y firmar', badge: badge('pdf'), build: () => {} });
  const stage = h('div', { class: 'anno-stage' });
  screen.body.append(stage);

  // ---------- Barra de herramientas ----------
  const toolBtns = {};
  const toolBtn = (id, ic, label) => { const b = iconBtn(ic, label, () => setTool(id)); toolBtns[id] = b; return b; };
  const colorBtns = COLORS.map((c) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Color ' + c, onclick: () => { color = c; paintTools(); if (selected) { recolor(selected, c); } } }, h('span', { class: 'swatch', style: { background: c } })));
  const widthSel = h('select', { class: 'input', 'aria-label': 'Grosor', onchange: () => { width = +widthSel.value; } }, h('option', { value: 2 }, 'Fino'), h('option', { value: 3, selected: true }, 'Medio'), h('option', { value: 6 }, 'Grueso'));
  const toolbar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Herramientas' },
    toolBtn('hand', 'hand', 'Mover y seleccionar'), toolBtn('text', 'text', 'Texto'), toolBtn('pen', 'pen', 'Lápiz'), toolBtn('marker', 'highlighter', 'Resaltador'),
    toolBtn('rect', 'rect', 'Rectángulo'), toolBtn('white', 'eraser', 'Tapar (rectángulo blanco)'),
    iconBtn('image', 'Insertar imagen', addImage), iconBtn('signature', 'Firma', addSignature),
    h('span', { class: 'sep' }), ...colorBtns, widthSel, h('span', { class: 'sep' }),
    iconBtn('undo', 'Deshacer', doUndo), iconBtn('trash', 'Borrar selección', () => { if (selected) { pushUndo(); remove(selected); } else toast('Toca una anotación con la herramienta Mover para elegirla.'); }),
    iconBtn('zoomOut', 'Alejar', () => setZoom(zoom / 1.25)), iconBtn('zoomIn', 'Acercar', () => setZoom(zoom * 1.25)),
  );
  screen.el.insertBefore(toolbar, screen.body);
  const hint = h('div', { class: 'small', style: { padding: '6px 12px', borderBottom: '1px solid var(--line)' } });
  screen.el.insertBefore(hint, screen.body);
  screen.addAction(iconBtn('save', 'Guardar PDF', save));

  const HINTS = { hand: 'Desliza para moverte. Toca una anotación para elegirla, arrástrala para moverla.', text: 'Toca donde quieras escribir.', pen: 'Dibuja con el dedo.', marker: 'Pasa el dedo sobre el texto para resaltarlo.', rect: 'Arrastra para dibujar un rectángulo.', white: 'Arrastra para tapar una zona con blanco.' };
  function paintTools() {
    for (const [id, b] of Object.entries(toolBtns)) b.classList.toggle('on', id === tool);
    colorBtns.forEach((b, i) => b.classList.toggle('on', COLORS[i] === color));
    hint.textContent = HINTS[tool] || '';
    pages.forEach((p) => p.el.classList.toggle('drawing', tool !== 'hand'));
  }
  function setTool(t) { tool = t; select(null); paintTools(); }

  // ---------- Páginas ----------
  const pages = [];
  for (let i = 1; i <= n; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const el = h('div', { class: 'anno-page', 'data-page': i, style: { marginBottom: '16px' } });
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'ov');
    svg.setAttribute('viewBox', `0 0 ${vp.width} ${vp.height}`);
    el.append(svg);
    stage.append(el);
    pages.push({ num: i, page, vp, el, svg, rendered: 0 });
  }
  const baseScale = () => Math.min((screen.body.clientWidth - 20) / pages[0].vp.width, 1.6);
  function layout() {
    const s = baseScale() * zoom;
    for (const p of pages) { p.el.style.width = Math.floor(p.vp.width * s) + 'px'; p.el.style.height = Math.floor(p.vp.height * s) + 'px'; }
  }
  layout();
  async function renderPage(p) {
    const s = baseScale() * zoom;
    if (p.rendered === s) return;
    p.rendered = s;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vp = p.page.getViewport({ scale: s * dpr });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
    try { await p.page.render({ canvas, viewport: vp, background: '#ffffff' }).promise; } catch { return; }
    if (p.rendered !== s) return;
    p.el.querySelector('canvas')?.remove();
    p.el.prepend(canvas);
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) renderPage(pages[+e.target.dataset.page - 1]); }), { root: screen.body, rootMargin: '600px 0px' });
  pages.forEach((p) => io.observe(p.el));
  function setZoom(z) {
    zoom = Math.max(0.6, Math.min(4, z));
    const fy = screen.body.scrollTop / Math.max(1, screen.body.scrollHeight);
    layout();
    screen.body.scrollTop = fy * screen.body.scrollHeight;
    pages.forEach((p) => { p.rendered = 0; });
    pages.forEach((p) => { const r = p.el.getBoundingClientRect(); if (r.bottom > -600 && r.top < innerHeight + 600) renderPage(p); });
  }

  // ---------- Dibujar anotaciones ----------
  const bbox = (a) => {
    if (a.type === 'pen' || a.type === 'marker') {
      const xs = a.pts.map((p) => p[0]), ys = a.pts.map((p) => p[1]);
      const pad = a.w / 2 + 2;
      return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
    }
    if (a.type === 'text') { const lines = a.text.split('\n'); return { x: a.x, y: a.y, w: Math.max(...lines.map((l) => l.length)) * a.size * 0.56 + 4, h: lines.length * a.size * 1.2 }; }
    return { x: a.x, y: a.y, w: a.w, h: a.h };
  };
  function draw(a) {
    const p = pages[a.page - 1];
    p.svg.querySelector(`[data-id="${a.id}"]`)?.remove();
    let el;
    if (a.type === 'pen' || a.type === 'marker') {
      el = document.createElementNS(SVGNS, 'path');
      el.setAttribute('d', a.pts.map((pt, i) => (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join(''));
      el.setAttribute('fill', 'none'); el.setAttribute('stroke', a.color); el.setAttribute('stroke-width', a.w);
      el.setAttribute('stroke-linecap', a.type === 'marker' ? 'butt' : 'round'); el.setAttribute('stroke-linejoin', 'round');
      if (a.type === 'marker') el.setAttribute('stroke-opacity', '0.38');
    } else if (a.type === 'rect' || a.type === 'white') {
      el = document.createElementNS(SVGNS, 'rect');
      for (const k of ['x', 'y']) el.setAttribute(k, a[k]);
      el.setAttribute('width', a.w); el.setAttribute('height', a.h);
      if (a.type === 'white') { el.setAttribute('fill', '#ffffff'); }
      else { el.setAttribute('fill', 'none'); el.setAttribute('stroke', a.color); el.setAttribute('stroke-width', a.sw); }
    } else if (a.type === 'text') {
      el = document.createElementNS(SVGNS, 'text');
      el.setAttribute('font-family', 'Helvetica, Arial, sans-serif'); el.setAttribute('font-size', a.size); el.setAttribute('fill', a.color);
      a.text.split('\n').forEach((line, i) => { const t = document.createElementNS(SVGNS, 'tspan'); t.setAttribute('x', a.x); t.setAttribute('y', a.y + a.size * 0.82 + i * a.size * 1.2); t.textContent = line || ' '; el.append(t); });
    } else if (a.type === 'image') {
      el = document.createElementNS(SVGNS, 'image');
      el.setAttribute('href', a.src); el.setAttribute('x', a.x); el.setAttribute('y', a.y); el.setAttribute('width', a.w); el.setAttribute('height', a.h); el.setAttribute('preserveAspectRatio', 'none');
    }
    el.dataset.id = a.id;
    p.svg.append(el);
    if (selected === a) drawSelection();
  }
  function drawSelection() {
    pages.forEach((p) => p.svg.querySelectorAll('.selbox').forEach((e) => e.remove()));
    if (!selected) return;
    const p = pages[selected.page - 1];
    const b = bbox(selected);
    const r = document.createElementNS(SVGNS, 'rect');
    r.setAttribute('class', 'selbox sel'); r.setAttribute('x', b.x - 3); r.setAttribute('y', b.y - 3); r.setAttribute('width', b.w + 6); r.setAttribute('height', b.h + 6);
    r.style.stroke = '#0a5cff'; r.style.strokeDasharray = '6 4'; r.style.fill = 'none'; r.style.strokeWidth = 1.5 / (baseScale() * zoom) * 1.5 + '';
    p.svg.append(r);
    if (['image', 'rect', 'white', 'text'].includes(selected.type)) {
      const hs = 14 / (baseScale() * zoom);
      const hd = document.createElementNS(SVGNS, 'rect');
      hd.setAttribute('class', 'selbox handle'); hd.setAttribute('x', b.x + b.w + 3 - hs / 2); hd.setAttribute('y', b.y + b.h + 3 - hs / 2); hd.setAttribute('width', hs); hd.setAttribute('height', hs);
      hd.style.fill = '#0a5cff'; hd.style.stroke = '#fff'; hd.style.strokeWidth = String(hs / 7);
      p.svg.append(hd);
    }
  }
  function select(a) {
    selected = a; drawSelection();
    // Con una anotación elegida, arrastrar la mueve en lugar de desplazar la página
    pages.forEach((p) => { p.el.style.touchAction = a && a.page === p.num ? 'none' : ''; });
  }
  function remove(a) { const i = annos.indexOf(a); if (i >= 0) annos.splice(i, 1); pages[a.page - 1].svg.querySelector(`[data-id="${a.id}"]`)?.remove(); if (selected === a) select(null); dirty = true; }
  function recolor(a, c) { if ('color' in a) { pushUndo(); a.color = c; draw(a); dirty = true; } }
  function pushUndo() { undo.push(JSON.stringify(annos)); if (undo.length > 60) undo.shift(); }
  function doUndo() {
    if (!undo.length) return;
    const prev = JSON.parse(undo.pop());
    annos.length = 0; annos.push(...prev);
    pages.forEach((p) => p.svg.innerHTML = '');
    select(null);
    annos.forEach(draw);
    dirty = true;
  }
  function add(a) { a.id = nextId++; pushUndo(); annos.push(a); draw(a); dirty = true; return a; }

  // ---------- Gestos ----------
  const ptOf = (p, e) => { const r = p.el.getBoundingClientRect(); return [(e.clientX - r.left) * (p.vp.width / r.width), (e.clientY - r.top) * (p.vp.height / r.height)]; };
  const hit = (pageNum, pt) => {
    for (let i = annos.length - 1; i >= 0; i--) {
      const a = annos[i]; if (a.page !== pageNum) continue;
      const b = bbox(a); const pad = 6;
      if (pt[0] >= b.x - pad && pt[0] <= b.x + b.w + pad && pt[1] >= b.y - pad && pt[1] <= b.y + b.h + pad) return a;
    }
    return null;
  };
  let gesture = null;
  for (const p of pages) {
    p.el.addEventListener('pointerdown', (e) => {
      const pt = ptOf(p, e);
      if (tool === 'hand') {
        // ¿Asa de tamaño?
        if (selected && selected.page === p.num && e.target.classList?.contains('handle')) {
          gesture = { kind: 'resize', a: selected, start: pt, orig: JSON.parse(JSON.stringify(selected)) }; pushUndo();
          p.el.setPointerCapture(e.pointerId); e.preventDefault(); return;
        }
        const a = hit(p.num, pt);
        select(a);
        if (a) { gesture = { kind: 'move', a, start: pt, orig: JSON.parse(JSON.stringify(a)), moved: false }; p.el.setPointerCapture(e.pointerId); e.preventDefault(); }
        return;
      }
      e.preventDefault();
      p.el.setPointerCapture(e.pointerId);
      if (tool === 'text') { gesture = null; addText(p.num, pt); return; }
      if (tool === 'pen' || tool === 'marker') {
        const a = { page: p.num, type: tool, color: tool === 'marker' ? (color === COLORS[0] ? '#ffb400' : color) : color, w: tool === 'marker' ? width * 4 + 6 : width, pts: [pt] };
        a.id = nextId++; pushUndo(); annos.push(a); draw(a);
        gesture = { kind: 'draw', a, p };
      } else if (tool === 'rect' || tool === 'white') {
        const a = { page: p.num, type: tool, color, sw: width, x: pt[0], y: pt[1], w: 1, h: 1 };
        a.id = nextId++; pushUndo(); annos.push(a); draw(a);
        gesture = { kind: 'box', a, start: pt };
      }
    });
    p.el.addEventListener('pointermove', (e) => {
      if (!gesture) return;
      const pt = ptOf(p, e);
      const g = gesture;
      if (g.kind === 'draw') { const last = g.a.pts[g.a.pts.length - 1]; if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) > 1.2) { g.a.pts.push(pt); draw(g.a); } }
      else if (g.kind === 'box') { g.a.x = Math.min(pt[0], g.start[0]); g.a.y = Math.min(pt[1], g.start[1]); g.a.w = Math.abs(pt[0] - g.start[0]); g.a.h = Math.abs(pt[1] - g.start[1]); draw(g.a); }
      else if (g.kind === 'move') {
        const dx = pt[0] - g.start[0], dy = pt[1] - g.start[1];
        if (!g.moved && Math.hypot(dx, dy) < 3) return;
        if (!g.moved) { pushUndo(); g.moved = true; }
        if (g.a.pts) g.a.pts = g.orig.pts.map((q) => [q[0] + dx, q[1] + dy]);
        else { g.a.x = g.orig.x + dx; g.a.y = g.orig.y + dy; }
        draw(g.a); dirty = true;
      } else if (g.kind === 'resize') {
        const dx = pt[0] - g.start[0], dy = pt[1] - g.start[1];
        if (g.a.type === 'text') { const b = bbox(g.orig); g.a.size = Math.max(6, g.orig.size * Math.max(0.2, (b.w + dx) / b.w)); }
        else if (g.a.type === 'image') { const k = Math.max(0.1, (g.orig.w + dx) / g.orig.w); g.a.w = g.orig.w * k; g.a.h = g.orig.h * k; }
        else { g.a.w = Math.max(4, g.orig.w + dx); g.a.h = Math.max(4, g.orig.h + dy); }
        draw(g.a); dirty = true;
      }
    });
    const end = () => {
      const g = gesture; gesture = null;
      if (!g) return;
      if (g.kind === 'draw') { if (g.a.pts.length === 1) g.a.pts.push([g.a.pts[0][0] + 0.5, g.a.pts[0][1] + 0.5]); draw(g.a); dirty = true; }
      if (g.kind === 'box' && (g.a.w < 4 || g.a.h < 4)) { remove(g.a); undo.pop(); }
      else if (g.kind === 'box') dirty = true;
      if (g.kind === 'move' && !g.moved && g.a.type === 'text') editText(g.a);
    };
    p.el.addEventListener('pointerup', end);
    p.el.addEventListener('pointercancel', end);
  }

  async function addText(pageNum, pt) {
    const v = await textDialog({ text: '', size: textSize });
    if (!v || !v.text.trim()) return;
    textSize = v.size;
    add({ page: pageNum, type: 'text', x: pt[0], y: pt[1] - v.size * 0.6, size: v.size, color, text: v.text });
    setTool('hand');
    select(annos[annos.length - 1]);
  }
  async function editText(a) {
    const v = await textDialog({ text: a.text, size: a.size });
    if (!v) return;
    pushUndo();
    if (!v.text.trim()) { remove(a); return; }
    a.text = v.text; a.size = v.size; draw(a); dirty = true;
  }
  function textDialog({ text, size }) {
    return formDialog({ title: 'Texto', fields: [
      { key: 'text', label: 'Texto', type: 'textarea', value: text, placeholder: 'Escribe aquí' },
      { key: 'size', label: 'Tamaño', type: 'range', min: 6, max: 72, value: Math.round(size), unit: ' pt' },
    ] });
  }

  function visiblePage() {
    const top = screen.body.getBoundingClientRect().top;
    return pages.find((p) => p.el.getBoundingClientRect().bottom > top + 80) || pages[0];
  }
  async function placeImage(src, natW, natH, { widthFrac = 0.4 } = {}) {
    const p = visiblePage();
    const w = p.vp.width * widthFrac, hh = w * (natH / natW);
    const r = p.el.getBoundingClientRect(), top = screen.body.getBoundingClientRect().top;
    const visTop = Math.max(0, (top - r.top) * (p.vp.height / r.height));
    const a = add({ page: p.num, type: 'image', src, x: (p.vp.width - w) / 2, y: Math.min(p.vp.height - hh - 10, visTop + 60), w, h: hh });
    setTool('hand'); select(a);
    toast('Arrastra para colocarla. Usa el cuadrito azul para cambiar el tamaño.');
  }
  async function addImage() {
    const [f] = await pickFiles({ accept: 'image/*' });
    if (!f) return;
    try {
      const img = await loadImage(await blobToDataURL(f));
      const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      placeImage(c.toDataURL('image/png'), c.width, c.height);
    } catch (e) { toastError(e, 'No se pudo cargar la imagen'); }
  }
  async function addSignature() {
    let saved = null; try { saved = localStorage.getItem('galaxia-signature'); } catch { /* nada */ }
    if (saved) {
      const v = await menuDialog('Firma', [{ label: 'Usar mi firma guardada', icon: 'check', value: 'saved' }, { label: 'Dibujar una firma nueva', icon: 'pen', value: 'new' }]);
      if (!v) return;
      if (v === 'saved') { const img = await loadImage(saved); placeImage(saved, img.naturalWidth, img.naturalHeight, { widthFrac: 0.3 }); return; }
    }
    const sig = await signaturePad();
    if (!sig) return;
    try { localStorage.setItem('galaxia-signature', sig.url); } catch { /* nada */ }
    placeImage(sig.url, sig.w, sig.h, { widthFrac: 0.3 });
  }

  async function save() {
    const prog = progress('Guardando PDF', 'Aplicando anotaciones…');
    try {
      await tick();
      const blob = await applyAnnotations(bytes, annos, pages);
      prog.close();
      dirty = false;
      await deliver(blob, `${baseName(file.name)} (anotado).pdf`, { openFile });
    } catch (e) { prog.close(); toastError(e, 'No se pudo guardar'); }
  }

  screen.canClose = async () => !dirty || confirmDialog('Las anotaciones no se han guardado.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => { io.disconnect(); pdf.loadingTask.destroy().catch(() => {}); };
  paintTools();
  return screen;
}

/** Dibuja las anotaciones sobre el PDF original con pdf-lib. */
async function applyAnnotations(bytes, annos, pages) {
  const { rgb, degrees, StandardFonts } = await loadPdfLib();
  const doc = await loadPdfDoc(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const docPages = doc.getPages();
  const col = (hex) => { const v = hex.replace('#', ''); return rgb(parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255); };
  const imgCache = new Map();
  for (const a of annos) {
    const pg = pages[a.page - 1];
    const page = docPages[a.page - 1];
    const toPdf = (x, y) => pg.vp.convertToPdfPoint(x, y);
    const rot = pg.vp.rotation || 0;
    const svgPath = (pts, close) => pts.map((q, i) => { const [x, y] = toPdf(q[0], q[1]); return (i ? 'L' : 'M') + x.toFixed(2) + ' ' + (-y).toFixed(2); }).join(' ') + (close ? ' Z' : '');
    if (a.type === 'pen' || a.type === 'marker') {
      page.drawSvgPath(svgPath(a.pts), { x: 0, y: 0, borderColor: col(a.color), borderWidth: a.w, borderOpacity: a.type === 'marker' ? 0.38 : 1, borderLineCap: a.type === 'marker' ? 0 : 1 });
    } else if (a.type === 'rect' || a.type === 'white') {
      const pts = [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]];
      if (a.type === 'white') page.drawSvgPath(svgPath(pts, true), { x: 0, y: 0, color: rgb(1, 1, 1), borderWidth: 0 });
      else page.drawSvgPath(svgPath(pts, true), { x: 0, y: 0, borderColor: col(a.color), borderWidth: a.sw });
    } else if (a.type === 'text') {
      a.text.split('\n').forEach((line, i) => {
        const [x, y] = toPdf(a.x, a.y + a.size * 0.82 + i * a.size * 1.2);
        page.drawText(winAnsi(line), { x, y, size: a.size, font, color: col(a.color), rotate: degrees(rot) });
      });
    } else if (a.type === 'image') {
      let emb = imgCache.get(a.src);
      if (!emb) {
        const bin = atob(a.src.split(',')[1]); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        emb = a.src.startsWith('data:image/png') ? await doc.embedPng(u8) : await doc.embedJpg(u8);
        imgCache.set(a.src, emb);
      }
      const [x, y] = toPdf(a.x, a.y + a.h);
      page.drawImage(emb, { x, y, width: a.w, height: a.h, rotate: degrees(rot) });
    }
  }
  return saveDoc(doc);
}

/** Panel para dibujar una firma. Devuelve {url, w, h} recortada y con fondo transparente. */
export function signaturePad() {
  const canvas = h('canvas', { class: 'sig-pad' });
  let ctx, drawing = false, last = null, empty = true;
  const body = h('div', {}, h('p', { class: 'small', style: { marginTop: 0 } }, 'Firma con el dedo dentro del recuadro.'), canvas,
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); empty = true; } }, 'Borrar')));
  return modal({
    title: 'Tu firma', body,
    actions: [{ label: 'Cancelar', value: null }, { label: 'Usar firma', primary: true, value: () => (empty ? null : trimCanvas(canvas)) }],
    onOpen: () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = r.width * dpr; canvas.height = r.height * dpr;
      ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b2a6b';
      const pos = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      canvas.addEventListener('pointerdown', (e) => { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(last[0], last[1], 1.2, 0, Math.PI * 2); ctx.fillStyle = '#0b2a6b'; ctx.fill(); empty = false; });
      canvas.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; });
      const stop = () => { drawing = false; };
      canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
    },
  });
}

function trimCanvas(c) {
  const ctx = c.getContext('2d');
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(width - 1, x1 + pad); y1 = Math.min(height - 1, y1 + pad);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { url: out.toDataURL('image/png'), w: out.width, h: out.height };
}
