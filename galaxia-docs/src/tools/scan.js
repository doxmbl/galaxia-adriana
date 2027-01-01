// Escáner: fotos → páginas enderezadas y limpias → un PDF.
import { h, iconBtn, toast, toastError, pickFiles, blobToDataURL, loadImage, canvasToBlob, confirmDialog, promptDialog, progress, tick } from '../ui.js';
import { icon } from '../icons.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { loadPdfLib, saveDoc } from '../lib/pdflib.js';
import { getPref, setPref } from '../lib/prefs.js';
import { findPage, warp, applyFilter, fitCanvas, convex, FILTERS, FULL } from '../lib/scan-image.js';

export async function openScanner({ file = null, openFile } = {}) {
  const pages = []; // {src, quad, turns, filter, out, url}
  let saved = true, name = 'Escaneo ' + new Date().toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
  const wrap = h('div', { class: 'wrap' });
  const screen = openScreen({ title: 'Escanear', subtitle: 'Fotos a PDF', build: (s) => s.body.append(wrap) });
  const pdfBtn = h('button', { type: 'button', class: 'btn primary grow', onclick: save, html: icon('file') + '<span>Crear PDF</span>' });
  screen.el.append(h('div', { class: 'footbar' }, h('button', { type: 'button', class: 'btn grow', onclick: () => add('environment'), html: icon('camera') + '<span>Hacer foto</span>' }), h('button', { type: 'button', class: 'btn', 'aria-label': 'Elegir de la galería', onclick: () => add(null), html: icon('image') }), pdfBtn));

  async function add(capture) {
    const fs = await pickFiles({ accept: 'image/*', multiple: !capture, capture, prompt: 'Elige o haz una foto del documento.' });
    await addFiles(fs);
  }
  async function addFiles(fs) {
    for (const [i, f] of fs.entries()) {
      let src;
      try { src = fitCanvas(await loadImage(await blobToDataURL(f)), 2400); } catch (e) { toastError(e, `No se pudo leer «${f.name}»`); continue; }
      const p = { src, quad: findPage(src) || FULL.map((q) => [...q]), turns: 0, filter: getPref('scanFilter') || 'magic' };
      if (fs.length === 1) { if (!(await editPage(p))) continue; } else { const prog = progress('Preparando páginas', `Foto ${i + 1} de ${fs.length}`); await tick(); render1(p); prog.close(); }
      pages.push(p); saved = false; await refresh(p); render();
    }
  }
  const render1 = (p) => { p.out = applyFilter(warp(p.src, p.quad, p.turns), p.filter); };
  async function refresh(p) { if (p.url) URL.revokeObjectURL(p.url); p.url = URL.createObjectURL(await canvasToBlob(p.out, 'image/jpeg', 0.8)); }
  function render() {
    wrap.innerHTML = '';
    pdfBtn.disabled = !pages.length;
    pdfBtn.querySelector('span').textContent = pages.length > 1 ? `Crear PDF (${pages.length})` : 'Crear PDF';
    if (!pages.length) { wrap.append(h('div', { class: 'empty' }, h('p', { style: { margin: '0 0 6px' } }, 'Haz una foto de cada hoja sobre un fondo más oscuro que el papel.'), 'La app busca los bordes, endereza la página y quita las sombras.')); return; }
    const swap = (i, j) => { [pages[i], pages[j]] = [pages[j], pages[i]]; render(); };
    wrap.append(h('div', { class: 'scan-pages' }, pages.map((p, i) => h('div', { class: 'scan-page' },
      h('button', { type: 'button', 'aria-label': `Ajustar la página ${i + 1}`, onclick: async () => { const q = { ...p, quad: p.quad.map((x) => [...x]) }; if (await editPage(q)) { Object.assign(p, q); saved = false; await refresh(p); render(); } } }, h('img', { src: p.url, alt: `Página ${i + 1}` })),
      h('div', { class: 'row' }, h('b', {}, String(i + 1)), h('span', { class: 'grow' }),
        i > 0 ? iconBtn('left', 'Mover antes', () => swap(i, i - 1)) : null, i < pages.length - 1 ? iconBtn('right', 'Mover después', () => swap(i, i + 1)) : null,
        iconBtn('trash', 'Quitar página', () => { URL.revokeObjectURL(p.url); pages.splice(i, 1); render(); }))))),
    h('p', { class: 'small', style: { marginTop: '16px' } }, 'Toca una página para volver a recortarla o cambiar el filtro.'));
  }
  async function save() {
    const v = await promptDialog({ title: 'Nombre del PDF', value: name, ok: 'Crear PDF' });
    if (!v?.trim()) return;
    name = v.trim();
    const prog = progress('Creando PDF', 'Preparando…');
    try {
      const { PDFDocument } = await loadPdfLib(), doc = await PDFDocument.create();
      const [pw, ph] = getPref('pageSize') === 'Letter' ? [612, 792] : [595.28, 841.89];
      for (const [i, p] of pages.entries()) {
        prog.set(i / pages.length, `Página ${i + 1} de ${pages.length}`); await tick();
        const bw = p.filter === 'bw', blob = await canvasToBlob(p.out, bw ? 'image/png' : 'image/jpeg', 0.86), bytes = new Uint8Array(await blob.arrayBuffer());
        const im = bw ? await doc.embedPng(bytes) : await doc.embedJpg(bytes), land = p.out.width > p.out.height;
        const [W, H] = land ? [ph, pw] : [pw, ph], page = doc.addPage([W, H]);
        const k = Math.min(W / im.width, H / im.height), w = im.width * k, hh = im.height * k;
        page.drawImage(im, { x: (W - w) / 2, y: (H - hh) / 2, width: w, height: hh });
      }
      doc.setTitle(name);
      const blob = await saveDoc(doc); prog.close(); saved = true;
      await deliver(blob, name + '.pdf', { openFile });
    } catch (e) { prog.close(); toastError(e, 'No se pudo crear el PDF'); }
  }
  screen.keys = [{ keys: 'n', label: 'Añadir fotos', run: () => add(null) }, { keys: 'mod+s', label: 'Crear PDF', when: () => pages.length, run: save }];
  screen.canClose = async () => saved || confirmDialog('Las páginas escaneadas no se han guardado en un PDF.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => pages.forEach((p) => URL.revokeObjectURL(p.url));
  render();
  if (file) await addFiles([file]);
  return screen;
}

/** Recorte y filtro de una foto. Cambia p y devuelve true si se acepta. */
function editPage(p) {
  return new Promise((resolve) => {
    let done = false, mode = 'crop', flat = null, view = { x: 0, y: 0, w: 1, h: 1 }, shown = null;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const loupe = h('canvas', { class: 'loupe', width: 232, height: 232, hidden: true });
    const stage = h('div', { class: 'scan-stage' }, svg, loupe);
    const filters = h('div', { class: 'filter-row', hidden: true });
    const foot = h('div', { class: 'footbar' });
    const screen = openScreen({ title: 'Ajustar bordes', build: (s) => { s.body.classList.add('scan-body'); s.body.append(stage, filters); s.el.append(foot); } });
    const btn = (ic, label, run, primary) => h('button', { type: 'button', class: 'btn grow' + (primary ? ' primary' : ''), onclick: run, html: (ic ? icon(ic) : '') + `<span>${label}</span>` });
    function put(c) { shown?.remove(); shown = c; stage.prepend(c); layout(); }
    function layout() {
      if (!shown) return;
      const W = stage.clientWidth, H = stage.clientHeight, pad = mode === 'crop' ? 26 : 12, s = Math.min((W - pad * 2) / shown.width, (H - pad * 2) / shown.height);
      view = { w: shown.width * s, h: shown.height * s }; view.x = (W - view.w) / 2; view.y = (H - view.h) / 2;
      shown.style.width = view.w + 'px'; shown.style.height = view.h + 'px';
      draw();
    }
    const at = (q) => [view.x + q[0] * view.w, view.y + q[1] * view.h];
    function draw() {
      if (mode !== 'crop') { svg.innerHTML = ''; return; }
      const c = p.quad.map(at), mid = c.map((a, i) => { const b = c[(i + 1) % 4]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
      svg.innerHTML = `<polygon class="quad" points="${c.map((q) => q.join()).join(' ')}"/>` + mid.map(([x, y], i) => `<circle class="corner" cx="${x}" cy="${y}" r="5" stroke-width="2"/><circle class="grab" data-e="${i}" cx="${x}" cy="${y}" r="22"/>`).join('') + c.map(([x, y], i) => `<circle class="corner" cx="${x}" cy="${y}" r="10"/><circle class="grab" data-c="${i}" cx="${x}" cy="${y}" r="28"/>`).join('');
    }
    let g = null;
    svg.addEventListener('pointerdown', (e) => { const { c, e: ed } = e.target.dataset || {}; if ((c == null && ed == null) || !e.isPrimary) return; g = { c, ed, x: e.clientX, y: e.clientY, o: p.quad.map((q) => [...q]) }; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener('pointermove', (e) => {
      if (!g) return;
      const dx = (e.clientX - g.x) / view.w, dy = (e.clientY - g.y) / view.h, lim = (v) => Math.max(0, Math.min(1, v));
      const next = g.o.map((q) => [...q]);
      for (const i of g.c != null ? [+g.c] : [+g.ed, (+g.ed + 1) % 4]) next[i] = [lim(g.o[i][0] + dx), lim(g.o[i][1] + dy)];
      if (!convex(next)) return;
      p.quad = next; draw();
      if (g.c != null) { // lupa para afinar la esquina
        const [u, v] = next[+g.c], [px] = at(next[+g.c]), x = loupe.getContext('2d'), R = p.src.width * 0.05;
        loupe.hidden = false; loupe.classList.toggle('r', px < stage.clientWidth / 2);
        x.fillStyle = '#15181d'; x.fillRect(0, 0, 232, 232); x.drawImage(p.src, u * p.src.width - R, v * p.src.height - R, R * 2, R * 2, 0, 0, 232, 232);
        x.strokeStyle = '#0a5cff'; x.lineWidth = 3; x.beginPath(); x.moveTo(116, 86); x.lineTo(116, 146); x.moveTo(86, 116); x.lineTo(146, 116); x.stroke();
      }
    });
    const end = () => { g = null; loupe.hidden = true; };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    function crop() {
      mode = 'crop'; screen.setTitle('Ajustar bordes'); filters.hidden = true;
      foot.replaceChildren(btn('wand', 'Detectar', () => { const q = findPage(p.src); if (q) { p.quad = q; draw(); } else toast('No se distingue el borde. Arrastra las esquinas.'); }), btn(null, 'Toda la foto', () => { p.quad = FULL.map((q) => [...q]); draw(); }), btn('check', 'Seguir', look, true));
      put(p.src);
    }
    function look() {
      mode = 'look'; screen.setTitle('Aspecto'); filters.hidden = false;
      flat = warp(p.src, p.quad, p.turns);
      const small = fitCanvas(flat, 160);
      filters.replaceChildren(...FILTERS.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === p.filter), onclick: () => { p.filter = id; setPref('scanFilter', id); filters.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(FILTERS[i][0] === id))); paint(); } }, applyFilter(small, id), label)));
      foot.replaceChildren(btn('back', 'Bordes', crop), btn('rotateCw', 'Girar', () => { p.turns = (p.turns + 1) % 4; look(); }), btn('check', 'Listo', () => { done = true; screen.close(); }, true));
      paint();
    }
    function paint() { p.out = applyFilter(flat, p.filter); put(p.out); }
    const ro = new ResizeObserver(layout); ro.observe(stage);
    screen.keys = [{ keys: 'enter', label: 'Seguir', run: () => foot.lastChild.click() }, { keys: 'r', label: 'Girar', when: () => mode === 'look', run: () => foot.children[1].click() }];
    screen.onClose = () => { ro.disconnect(); resolve(done); };
    crop();
  });
}
