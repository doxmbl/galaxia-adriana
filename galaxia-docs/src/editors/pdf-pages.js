// Organizar páginas de un PDF: girar, borrar, mover, duplicar, extraer e insertar (PDF, imágenes o en blanco).
import { h, iconBtn, toast, toastError, progress, menuDialog, confirmDialog, pickFiles, baseName, tick } from '../ui.js';
import { badge, detectKind, acceptFor } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { openPdf } from '../lib/pdfjs.js';
import { attachZoom } from '../lib/zoom.js';
import { getPref, setPref } from '../lib/prefs.js';
import { loadPdfLib, loadPdfDoc, addImagePage, saveDoc } from '../lib/pdflib.js';

export async function openPageOrganizer({ file, openFile }) {
  // Fuentes: el PDF original y los que se inserten
  const sources = [];
  async function addSource(f) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const pdf = await openPdf(bytes);
    const src = { id: sources.length, name: f.name, bytes, pdf };
    sources.push(src);
    return src;
  }
  const first = await addSource(file);
  let uid = 1;
  let items = Array.from({ length: first.pdf.numPages }, (_, i) => ({ uid: uid++, kind: 'pdf', src: 0, index: i, rot: 0 }));
  let dirty = false;
  const selected = new Set();
  const undo = [];
  const fileMap = new Map(); // imágenes insertadas: id → {file, url}

  const screen = openScreen({ title: file.name, subtitle: 'Organizar páginas', badge: badge('pdf'), build: () => {} });
  const grid = h('div', { class: 'pages-grid' });
  screen.body.append(grid);
  const info = h('span', { class: 'page-ind', style: { flex: 'none' } });
  const toolbar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Páginas' },
    info,
    h('span', { class: 'sep' }),
    iconBtn('check', 'Seleccionar todas / ninguna', () => { if (selected.size === items.length) selected.clear(); else items.forEach((it) => selected.add(it.uid)); paintSel(); }),
    iconBtn('rotateCcw', 'Girar a la izquierda', () => act(() => sel().forEach((it) => { it.rot = (it.rot + 270) % 360; }))),
    iconBtn('rotateCw', 'Girar a la derecha', () => act(() => sel().forEach((it) => { it.rot = (it.rot + 90) % 360; }))),
    iconBtn('left', 'Mover antes', () => act(() => move(-1))),
    iconBtn('right', 'Mover después', () => act(() => move(1))),
    iconBtn('copy', 'Duplicar', () => act(() => { const out = []; for (const it of items) { out.push(it); if (selected.has(it.uid)) out.push({ ...it, uid: uid++ }); } items = out; })),
    iconBtn('trash', 'Eliminar', async () => {
      if (!selected.size) return need();
      if (selected.size === items.length) { toast('No puedes eliminar todas las páginas.', 'err'); return; }
      act(() => { items = items.filter((it) => !selected.has(it.uid)); selected.clear(); });
    }),
    h('span', { class: 'sep' }),
    iconBtn('plus', 'Insertar páginas', insert),
    iconBtn('download', 'Extraer selección como PDF', extract),
    iconBtn('undo', 'Deshacer', doUndo),
  );
  screen.el.insertBefore(toolbar, screen.body);
  screen.el.insertBefore(h('div', { class: 'small', style: { padding: '6px 12px', borderBottom: '1px solid var(--line)' } }, 'Toca las páginas para elegirlas y usa los botones de arriba.'), screen.body);
  screen.addAction(h('button', { type: 'button', class: 'btn primary save-btn', 'aria-label': 'Guardar PDF', onclick: save }, 'Guardar'));
  function doUndo() { if (!undo.length) return; const s = JSON.parse(undo.pop()); items = s.items; uid = s.uid; selected.clear(); render(); }
  const press = (label) => () => toolbar.querySelector(`[aria-label="${label}"]`).click();
  // Tamaño de las miniaturas
  let size = getPref('thumbSize') || 140;
  const setSize = (v) => { size = Math.max(90, Math.min(320, Math.round(v))); grid.style.setProperty('--thumb', size + 'px'); setPref('thumbSize', size); };
  toolbar.append(h('span', { class: 'sep' }), iconBtn('zoomOut', 'Miniaturas más pequeñas', () => setSize(size / 1.3)), iconBtn('zoomIn', 'Miniaturas más grandes', () => setSize(size * 1.3)));
  attachZoom({ scroller: screen.body, content: grid, get: () => size / 140, set: (z) => setSize(z * 140), min: 90 / 140, max: 320 / 140, doubleTap: 0 });
  setSize(size);
  screen.keys = [
    { keys: 'mod+s', label: 'Guardar el PDF', group: 'Páginas', run: save }, { keys: 'mod+z', label: 'Deshacer', group: 'Páginas', run: doUndo },
    { keys: 'mod+a', label: 'Elegir todas', group: 'Páginas', run: press('Seleccionar todas / ninguna') }, { keys: ['delete', 'backspace'], label: 'Eliminar las elegidas', group: 'Páginas', run: press('Eliminar') },
    { keys: 'r', label: 'Girar a la derecha', group: 'Páginas', run: press('Girar a la derecha') }, { keys: 'd', label: 'Duplicar', group: 'Páginas', run: press('Duplicar') },
    { keys: 'arrowleft', label: 'Mover antes', group: 'Páginas', run: press('Mover antes') }, { keys: 'arrowright', label: 'Mover después', group: 'Páginas', run: press('Mover después') },
  ];

  const sel = () => items.filter((it) => selected.has(it.uid));
  const need = () => toast('Primero elige una o más páginas.');
  function act(fn) {
    if (!selected.size) return need();
    undo.push(JSON.stringify({ items, uid })); if (undo.length > 50) undo.shift();
    fn(); dirty = true; render();
  }
  function move(d) {
    const arr = [...items];
    const idxs = arr.map((it, i) => (selected.has(it.uid) ? i : -1)).filter((i) => i >= 0);
    if (d < 0) { for (const i of idxs) { if (i > 0 && !selected.has(arr[i - 1].uid)) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; } }
    else { for (const i of idxs.reverse()) { if (i < arr.length - 1 && !selected.has(arr[i + 1].uid)) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; } }
    items = arr;
  }

  // Miniaturas (se guardan en caché por fuente/página)
  const thumbCache = new Map();
  async function thumb(it) {
    const key = it.kind === 'pdf' ? `${it.src}:${it.index}` : `${it.kind}:${it.uid}`;
    if (thumbCache.has(key)) return thumbCache.get(key);
    let node;
    if (it.kind === 'pdf') {
      const page = await sources[it.src].pdf.getPage(it.index + 1);
      const vp1 = page.getViewport({ scale: 1 });
      const scale = Math.min(260 / vp1.width, 340 / vp1.height);
      const vp = page.getViewport({ scale });
      node = document.createElement('canvas');
      node.width = Math.floor(vp.width); node.height = Math.floor(vp.height);
      await page.render({ canvas: node, viewport: vp, background: '#ffffff' }).promise;
    } else if (it.kind === 'image') {
      node = document.createElement('img'); node.src = fileMap.get(it.fid).url; node.alt = '';
    } else {
      node = document.createElement('div');
      Object.assign(node.style, { width: '100px', height: '140px', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.2)' });
    }
    thumbCache.set(key, node);
    return node;
  }
  function paintSel() {
    grid.querySelectorAll('.thumb').forEach((t) => t.classList.toggle('selected', selected.has(+t.dataset.uid)));
    info.textContent = selected.size ? `${selected.size} de ${items.length}` : `${items.length} páginas`;
  }
  const io = new IntersectionObserver((es) => es.forEach(async (e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const it = items.find((x) => x.uid === +e.target.dataset.uid);
    if (!it) return;
    try {
      const node = await thumb(it);
      const holder = e.target.querySelector('.tcanvas');
      holder.innerHTML = '';
      const clone = node.tagName === 'CANVAS' ? cloneCanvas(node) : node.cloneNode(true);
      holder.append(clone);
      // Encajar la miniatura girada dentro de su recuadro.
      const fit = () => {
        const w = clone.naturalWidth || clone.width || 100, hh = clone.naturalHeight || clone.height || 140;
        const swap = it.rot % 180 !== 0;
        const s = Math.min(holder.clientWidth / (swap ? hh : w), holder.clientHeight / (swap ? w : hh));
        Object.assign(clone.style, { width: `${w * s}px`, height: `${hh * s}px`, transform: `translate(-50%, -50%) rotate(${it.rot}deg)` });
      };
      if (clone.tagName === 'IMG' && !clone.complete) clone.onload = fit; else fit();
    } catch (err) { console.warn(err); }
  }), { root: screen.body, rootMargin: '400px 0px' });
  function cloneCanvas(c) { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; }

  function render() {
    grid.innerHTML = '';
    items.forEach((it, i) => {
      const t = h('button', { class: 'thumb', type: 'button', 'data-uid': it.uid, 'aria-label': `Página ${i + 1}`, onclick: () => { if (selected.has(it.uid)) selected.delete(it.uid); else selected.add(it.uid); paintSel(); } },
        h('span', { class: 'tick', html: '<svg class="i" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="m5 12 5 5L20 7"/></svg>' }),
        h('div', { class: 'tcanvas' }),
        h('span', { class: 'tnum' }, String(i + 1) + (it.kind === 'blank' ? ' · en blanco' : it.kind === 'image' ? ' · imagen' : it.src ? ' · insertada' : '')));
      grid.append(t);
      io.observe(t);
    });
    paintSel();
  }

  async function insert() {
    const v = await menuDialog('Insertar páginas', [
      { label: 'Desde otro PDF', icon: 'file', value: 'pdf' },
      { label: 'Desde imágenes o fotos', icon: 'image', value: 'image' },
      { label: 'Página en blanco', icon: 'plus', value: 'blank' },
    ]);
    if (!v) return;
    const lastSel = items.reduce((m, it, i) => (selected.has(it.uid) ? i : m), -1);
    const at = lastSel >= 0 ? lastSel + 1 : items.length;
    let added = [];
    try {
      if (v === 'pdf') {
        const fs = await pickFiles({ accept: acceptFor('pdf'), multiple: true });
        for (const f of fs) { const s = await addSource(f); added.push(...Array.from({ length: s.pdf.numPages }, (_, i) => ({ uid: uid++, kind: 'pdf', src: s.id, index: i, rot: 0 }))); }
      } else if (v === 'image') {
        const fs = await pickFiles({ accept: 'image/*', multiple: true });
        for (const f of fs) if ((await detectKind(f)) === 'image') { const id = uid++; fileMap.set(id, { file: f, url: URL.createObjectURL(f) }); added.push({ uid: id, kind: 'image', fid: id, rot: 0 }); }
      } else added.push({ uid: uid++, kind: 'blank', rot: 0 });
    } catch (e) { toastError(e); return; }
    if (!added.length) return;
    undo.push(JSON.stringify({ items, uid }));
    items.splice(at, 0, ...added);
    selected.clear(); added.forEach((a) => selected.add(a.uid));
    dirty = true; render();
    toast(`${added.length} ${added.length === 1 ? 'página insertada' : 'páginas insertadas'}`);
  }

  async function build(list) {
    const { PDFDocument, degrees } = await loadPdfLib();
    const out = await PDFDocument.create();
    const libDocs = new Map();
    const getLib = async (id) => { if (!libDocs.has(id)) libDocs.set(id, await loadPdfDoc(sources[id].bytes)); return libDocs.get(id); };
    let lastSize = [595.28, 841.89];
    for (const it of list) {
      let page;
      if (it.kind === 'pdf') {
        const src = await getLib(it.src);
        [page] = await out.copyPages(src, [it.index]);
        out.addPage(page);
        lastSize = [page.getWidth(), page.getHeight()];
      } else if (it.kind === 'image') {
        page = await addImagePage(out, fileMap.get(it.fid).file, { size: [Math.min(...lastSize), Math.max(...lastSize)] });
      } else {
        page = out.addPage(lastSize);
      }
      if (it.rot) page.setRotation(degrees((page.getRotation().angle + it.rot) % 360));
    }
    return saveDoc(out);
  }

  async function save() {
    const prog = progress('Guardando PDF', 'Reordenando páginas…');
    try { await tick(); const blob = await build(items); prog.close(); dirty = false; await deliver(blob, `${baseName(file.name)} (organizado).pdf`, { openFile }); }
    catch (e) { prog.close(); toastError(e, 'No se pudo guardar'); }
  }
  async function extract() {
    if (!selected.size) return need();
    const prog = progress('Extrayendo', 'Creando PDF con las páginas elegidas…');
    try { await tick(); const blob = await build(sel()); prog.close(); await deliver(blob, `${baseName(file.name)} (páginas).pdf`, { openFile }); }
    catch (e) { prog.close(); toastError(e, 'No se pudo extraer'); }
  }

  screen.canClose = async () => !dirty || confirmDialog('Los cambios en las páginas no se han guardado.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => { io.disconnect(); sources.forEach((s) => s.pdf.loadingTask.destroy().catch(() => {})); fileMap.forEach((v) => URL.revokeObjectURL(v.url)); };
  render();
  return screen;
}
