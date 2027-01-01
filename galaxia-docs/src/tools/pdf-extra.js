// Más herramientas de PDF: recortar, varias páginas por hoja, invertir, contraseñas y extraer imágenes.
import { h, iconBtn, toast, toastError, progress, formDialog, formatBytes, baseName, tick, canvasToBlob, UserError } from '../ui.js';
import { icon } from '../icons.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { loadPdfLib, loadPdfDoc, decryptPdf, saveDoc } from '../lib/pdflib.js';
import { openPdf, renderPageToCanvas } from '../lib/pdfjs.js';
import { getPref } from '../lib/prefs.js';

const bytesOf = async (file) => new Uint8Array(await file.arrayBuffer());
async function job(title, text, fail, fn) {
  const prog = progress(title, text);
  try { await tick(); const r = await fn(prog); prog.close(); return r; } catch (e) { prog.close(); toastError(e, fail); return null; }
}

/* ---------- Invertir ---------- */
export async function reverse(file, openFile) {
  const blob = await job('Invirtiendo', 'Reordenando páginas…', 'No se pudo invertir', async () => {
    const { PDFDocument } = await loadPdfLib();
    const src = await loadPdfDoc(await bytesOf(file)), out = await PDFDocument.create();
    if (src.getPageCount() < 2) throw new UserError('Este PDF solo tiene una página.');
    (await out.copyPages(src, src.getPageIndices().reverse())).forEach((p) => out.addPage(p));
    return saveDoc(out);
  });
  if (blob) await deliver(blob, `${baseName(file.name)} (invertido).pdf`, { openFile });
}

/* ---------- Varias páginas por hoja ---------- */
export async function nup(file, openFile) {
  const v = await formDialog({ title: 'Varias páginas por hoja', ok: 'Crear', fields: [
    { key: 'n', label: 'Páginas en cada hoja', type: 'seg', value: '2', options: ['2', '4', '6', '9'].map((x) => ({ value: x, label: x })) },
    { key: 'gap', label: 'Espacio entre páginas', type: 'range', min: 0, max: 30, value: 10, unit: ' pt' },
    { key: 'border', label: 'Dibujar un borde en cada página', type: 'checkbox', value: false },
    { key: 'booklet', label: 'Ordenar como folleto (2 por hoja, doble cara, para doblar)', type: 'checkbox', value: false },
  ] });
  if (!v) return;
  const blob = await job('Creando hojas', 'Colocando páginas…', 'No se pudo crear', async () => {
    const { PDFDocument, degrees, rgb } = await loadPdfLib();
    const src = await loadPdfDoc(await bytesOf(file)), out = await PDFDocument.create();
    const pages = src.getPages();
    const info = pages.map((p) => { const b = p.getCropBox(), rot = ((p.getRotation().angle % 360) + 360) % 360; return { b, rot, w: rot % 180 ? b.height : b.width, h: rot % 180 ? b.width : b.height }; });
    const emb = [];
    for (const [i, p] of pages.entries()) {
      const { b } = info[i];
      emb.push(p.node.Contents() ? await out.embedPage(p, { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height }) : null); // página vacía
    }
    const n = v.booklet ? 2 : +v.n;
    const wide = info[0].w > info[0].h;
    // columnas × filas según la orientación de las páginas
    const [cols, rows] = { 2: wide ? [1, 2] : [2, 1], 4: [2, 2], 6: wide ? [2, 3] : [3, 2], 9: [3, 3] }[n];
    const [sw, sh] = getPref('pageSize') === 'Letter' ? [612, 792] : [595.28, 841.89];
    const land = n === 2 || n === 6 ? !wide : wide;
    const [W, H] = land ? [sh, sw] : [sw, sh];
    let order = pages.map((_, i) => i);
    if (v.booklet) {
      const t = Math.ceil(order.length / 4) * 4; order = [];
      for (let i = 0; i < t / 2; i++) order.push(...(i % 2 ? [i, t - 1 - i] : [t - 1 - i, i]));
    }
    const m = 18, g = v.gap, cw = (W - m * 2 - g * (cols - 1)) / cols, ch = (H - m * 2 - g * (rows - 1)) / rows;
    for (let i = 0; i < order.length; i += n) {
      const sheet = out.addPage([W, H]);
      order.slice(i, i + n).forEach((idx, k) => {
        const e = emb[idx], f = info[idx];
        if (!f) return;
        const s = Math.min(cw / f.w, ch / f.h), w = f.w * s, hh = f.h * s;
        const x = m + (k % cols) * (cw + g) + (cw - w) / 2, y = H - m - Math.floor(k / cols) * (ch + g) - ch + (ch - hh) / 2;
        const at = { 0: [x, y], 90: [x, y + hh], 180: [x + w, y + hh], 270: [x + w, y] }[f.rot];
        if (e) sheet.drawPage(e, { x: at[0], y: at[1], xScale: s, yScale: s, rotate: degrees(-f.rot) });
        if (v.border) sheet.drawRectangle({ x, y, width: w, height: hh, borderColor: rgb(0.6, 0.63, 0.68), borderWidth: 0.7 });
      });
    }
    return saveDoc(out);
  });
  if (blob) await deliver(blob, `${baseName(file.name)} (${v.booklet ? 'folleto' : v.n + ' por hoja'}).pdf`, { openFile, note: v.booklet ? 'Imprime a doble cara, girando por el lado corto, y dobla por la mitad.' : null });
}

/* ---------- Contraseñas ---------- */
export async function protect(file, openFile) {
  const v = await formDialog({ title: 'Proteger con contraseña', ok: 'Proteger', intro: 'Hará falta escribirla cada vez que se abra el PDF. Si se olvida, no hay forma de recuperarla.', fields: [
    { key: 'pass', label: 'Contraseña', type: 'password' },
    { key: 'again', label: 'Repítela', type: 'password' },
    { key: 'print', label: 'Permitir imprimir', type: 'checkbox', value: true },
    { key: 'copy', label: 'Permitir copiar el texto', type: 'checkbox', value: false },
    { key: 'edit', label: 'Permitir cambios', type: 'checkbox', value: false },
  ] });
  if (!v) return;
  if (v.pass.length < 4) { toast('Usa al menos 4 caracteres.', 'err'); return protect(file, openFile); }
  if (v.pass !== v.again) { toast('Las dos contraseñas no coinciden.', 'err'); return protect(file, openFile); }
  const blob = await job('Protegiendo', 'Cifrando el documento…', 'No se pudo proteger', async () => {
    const plain = await saveDoc(await loadPdfDoc(await bytesOf(file)));
    const { PDFDocument } = await import('@cantoo/pdf-lib');
    const doc = await PDFDocument.load(await plain.arrayBuffer(), { updateMetadata: false });
    const owner = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(36)).join('').slice(0, 30);
    doc.encrypt({ userPassword: v.pass, ownerPassword: owner, permissions: { printing: v.print ? 'highResolution' : false, copying: v.copy, modifying: v.edit, annotating: v.edit, fillingForms: v.edit, documentAssembly: v.edit, contentAccessibility: true } });
    return new Blob([await doc.save({ useObjectStreams: false })], { type: 'application/pdf' });
  });
  if (blob) await deliver(blob, `${baseName(file.name)} (protegido).pdf`, { openFile, note: 'Guarda la contraseña en un lugar seguro: la app no la conserva.' });
}

export async function unlock(file, openFile) {
  const { PDFDocument } = await loadPdfLib();
  const bytes = await bytesOf(file);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }).catch(() => { throw new UserError('No se pudo leer el PDF. Puede estar dañado.'); });
  if (!doc.isEncrypted) { toast('Este PDF no tiene contraseña.'); return; }
  const out = await decryptPdf(bytes);
  await deliver(new Blob([out], { type: 'application/pdf' }), `${baseName(file.name)} (sin contraseña).pdf`, { openFile });
}

/* ---------- Recortar márgenes ---------- */
export async function openCrop({ file, openFile }) {
  const bytes = await bytesOf(file);
  const pdf = await openPdf(bytes), n = pdf.numPages;
  let num = 1, all = true, canvas = null, view = { x: 0, y: 0, w: 1, h: 1 };
  let box = { l: 0.05, t: 0.05, r: 0.95, b: 0.95 }; // fracciones de la página visible
  const perPage = new Map();
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  const stage = h('div', { class: 'scan-stage' }, svg);
  const ind = h('span', { class: 'page-ind' });
  const screen = openScreen({ title: 'Recortar márgenes', subtitle: file.name, build: (s) => { s.body.classList.add('scan-body'); s.body.append(stage); } });
  const seg = h('div', { class: 'seg' }, [[true, 'Todas las páginas'], [false, 'Solo esta']].map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === all), onclick: (e) => { all = v; seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, l)));
  screen.el.append(h('div', { class: 'toolbar bottom' }, n > 1 ? iconBtn('left', 'Página anterior', () => show(num - 1)) : null, ind, n > 1 ? iconBtn('right', 'Página siguiente', () => show(num + 1)) : null, h('span', { class: 'grow' }),
    h('button', { type: 'button', class: 'btn sm', onclick: auto, html: icon('wand') + '<span>Detectar</span>' })),
  h('div', { class: 'footbar' }, n > 1 ? seg : null, h('button', { type: 'button', class: 'btn primary grow', onclick: save, html: icon('crop') + '<span>Recortar</span>' })));

  async function show(k) {
    if (k < 1 || k > n) return;
    num = k; ind.textContent = `${num} / ${n}`;
    const page = await pdf.getPage(num), vp = page.getViewport({ scale: 1 });
    const c = await renderPageToCanvas(page, Math.min(2, 1400 / Math.max(vp.width, vp.height)));
    if (num !== k) return;
    canvas?.remove(); canvas = c; stage.prepend(c);
    if (perPage.has(num)) box = { ...perPage.get(num) };
    layout();
  }
  function layout() {
    if (!canvas) return;
    const W = stage.clientWidth, H = stage.clientHeight, s = Math.min((W - 36) / canvas.width, (H - 36) / canvas.height);
    const w = canvas.width * s, hh = canvas.height * s;
    canvas.style.width = w + 'px'; canvas.style.height = hh + 'px';
    view = { x: (W - w) / 2, y: (H - hh) / 2, w, h: hh };
    draw();
  }
  function draw() {
    const x0 = view.x + box.l * view.w, x1 = view.x + box.r * view.w, y0 = view.y + box.t * view.h, y1 = view.y + box.b * view.h;
    const V = `M${view.x} ${view.y}h${view.w}v${view.h}h${-view.w}z`, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const pts = [['lt', x0, y0], ['rt', x1, y0], ['lb', x0, y1], ['rb', x1, y1], ['l', x0, my], ['r', x1, my], ['t', mx, y0], ['b', mx, y1]];
    svg.innerHTML = `<path class="crop-veil" fill-rule="evenodd" d="${V}M${x0} ${y0}H${x1}V${y1}H${x0}z"/><rect class="crop-box" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/><rect class="grab" data-h="move" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`
      + pts.map(([k, x, y]) => `<circle class="corner" cx="${x}" cy="${y}" r="${k.length > 1 ? 9 : 6}"/><circle class="grab" data-h="${k}" cx="${x}" cy="${y}" r="24"/>`).join('');
  }
  let g = null;
  svg.addEventListener('pointerdown', (e) => { const k = e.target.dataset?.h; if (!k || !e.isPrimary) return; g = { k, x: e.clientX, y: e.clientY, o: { ...box } }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', (e) => {
    if (!g) return;
    const dx = (e.clientX - g.x) / view.w, dy = (e.clientY - g.y) / view.h, o = g.o, lim = (v, a, b) => Math.max(a, Math.min(b, v));
    if (g.k === 'move') { const a = lim(dx, -o.l, 1 - o.r), b = lim(dy, -o.t, 1 - o.b); box = { l: o.l + a, r: o.r + a, t: o.t + b, b: o.b + b }; }
    else {
      if (g.k.includes('l')) box.l = lim(o.l + dx, 0, box.r - 0.08); if (g.k.includes('r')) box.r = lim(o.r + dx, box.l + 0.08, 1);
      if (g.k.includes('t')) box.t = lim(o.t + dy, 0, box.b - 0.08); if (g.k === 'b' || g.k.endsWith('b')) box.b = lim(o.b + dy, box.t + 0.08, 1);
    }
    perPage.set(num, { ...box }); draw();
  });
  const end = () => { g = null; };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  /** Busca el contenido: la primera y última fila y columna que no son blancas. */
  function auto() {
    const c = document.createElement('canvas'), k = 300 / Math.max(canvas.width, canvas.height);
    c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let l = c.width, r = -1, t = c.height, b = -1;
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) { const o = (j * c.width + i) * 4; if (d[o] + d[o + 1] + d[o + 2] < 705) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); b = Math.max(b, j); } }
    if (r < 0) { toast('Esta página está en blanco.'); return; }
    const m = 0.015; box = { l: Math.max(0, l / c.width - m), r: Math.min(1, (r + 1) / c.width + m), t: Math.max(0, t / c.height - m), b: Math.min(1, (b + 1) / c.height + m) };
    perPage.set(num, { ...box }); draw();
  }
  async function save() {
    const blob = await job('Recortando', 'Aplicando…', 'No se pudo recortar', async () => {
      const doc = await loadPdfDoc(bytes);
      for (const [i, p] of doc.getPages().entries()) {
        if (!all && i + 1 !== num) continue;
        const vp = (await pdf.getPage(i + 1)).getViewport({ scale: 1 });
        const [ax, ay] = vp.convertToPdfPoint(box.l * vp.width, box.t * vp.height), [bx, by] = vp.convertToPdfPoint(box.r * vp.width, box.b * vp.height);
        p.setCropBox(Math.min(ax, bx), Math.min(ay, by), Math.abs(ax - bx), Math.abs(ay - by));
      }
      return saveDoc(doc);
    });
    if (blob) await deliver(blob, `${baseName(file.name)} (recortado).pdf`, { openFile, note: 'Los bordes quedan ocultos, no se borran del archivo. No lo uses para esconder datos.' });
  }
  const ro = new ResizeObserver(layout); ro.observe(stage);
  screen.keys = [{ keys: ['arrowright', 'pagedown'], label: 'Página siguiente', run: () => show(num + 1) }, { keys: ['arrowleft', 'pageup'], label: 'Página anterior', run: () => show(num - 1) }, { keys: 'a', label: 'Detectar márgenes', run: auto }, { keys: 'mod+s', label: 'Recortar', run: save }];
  screen.onClose = () => { ro.disconnect(); pdf.loadingTask.destroy().catch(() => {}); };
  await show(1);
  return screen;
}

/* ---------- Extraer imágenes ---------- */
export async function extractImages(file, openFile) {
  const found = await job('Buscando imágenes', 'Revisando páginas…', 'No se pudo leer', async (prog) => {
    const pdf = await openPdf(await bytesOf(file)), { OPS, ImageKind } = await import('pdfjs-dist');
    const out = [], seen = new Set();
    try {
      for (let i = 1; i <= pdf.numPages; i++) {
        prog.set(i / pdf.numPages, `Página ${i} de ${pdf.numPages}`);
        const page = await pdf.getPage(i), ops = await page.getOperatorList();
        for (let k = 0; k < ops.fnArray.length; k++) {
          if (ops.fnArray[k] !== OPS.paintImageXObject && ops.fnArray[k] !== OPS.paintInlineImageXObject) continue;
          const arg = ops.argsArray[k][0];
          const img = typeof arg === 'string' ? await new Promise((res) => { const s = arg.startsWith('g_') ? page.commonObjs : page.objs; const t = setTimeout(() => res(null), 8000); s.get(arg, (v) => { clearTimeout(t); res(v); }); }) : arg;
          if (!img || img.width < 24 || img.height < 24) continue;
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const x = c.getContext('2d', { willReadFrequently: true });
          if (img.bitmap) x.drawImage(img.bitmap, 0, 0); else if (img.data) x.putImageData(toImageData(img, ImageKind), 0, 0); else continue;
          const d = x.getImageData(0, 0, c.width, c.height).data;
          let hash = 7, alpha = false;
          for (let p = 0; p < d.length; p += 4 * Math.max(1, Math.floor(d.length / 4 / 4000))) { hash = (hash * 31 + d[p] * 3 + d[p + 1] * 5 + d[p + 2] * 7) | 0; if (d[p + 3] < 250) alpha = true; }
          const key = `${c.width}x${c.height}:${hash}`;
          if (seen.has(key)) continue; seen.add(key);
          const blob = await canvasToBlob(c, alpha || c.width * c.height < 90000 ? 'image/png' : 'image/jpeg', 0.94);
          out.push({ blob, w: c.width, h: c.height, page: i, on: true });
          c.width = c.height = 0;
        }
        page.cleanup();
      }
    } finally { pdf.loadingTask.destroy().catch(() => {}); }
    return out;
  });
  if (!found) return;
  if (!found.length) { toast('Este PDF no tiene imágenes dentro.'); return; }
  const urls = found.map((f) => URL.createObjectURL(f.blob));
  const grid = h('div', { class: 'img-picks' }, found.map((f, i) => { const b = h('button', { type: 'button', class: 'img-pick', 'aria-pressed': 'true', onclick: () => { f.on = !f.on; b.setAttribute('aria-pressed', String(f.on)); paint(); } }, h('img', { src: urls[i], alt: `Imagen ${i + 1}` }), `${f.w} × ${f.h} · pág. ${f.page}`); return b; }));
  const btn = h('button', { type: 'button', class: 'btn primary grow', onclick: save });
  const paint = () => { const k = found.filter((f) => f.on).length; btn.textContent = k ? `Guardar ${k} ${k === 1 ? 'imagen' : 'imágenes'}` : 'Elige alguna imagen'; btn.disabled = !k; };
  const screen = openScreen({ title: 'Imágenes del PDF', subtitle: `${found.length} en ${file.name}`, build: (s) => { s.body.append(h('div', { class: 'wrap' }, grid)); s.el.append(h('div', { class: 'footbar' }, btn)); } });
  screen.onClose = () => urls.forEach((u) => URL.revokeObjectURL(u));
  async function save() {
    const list = found.filter((f) => f.on), base = baseName(file.name), ext = (f) => (f.blob.type === 'image/png' ? 'png' : 'jpg');
    if (list.length === 1) { await deliver(list[0].blob, `${base} (imagen).${ext(list[0])}`, { openFile }); return; }
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip(); list.forEach((f, i) => zip.file(`${base} ${String(i + 1).padStart(2, '0')}.${ext(f)}`, f.blob));
    await deliver(await zip.generateAsync({ type: 'blob' }), `${base} (imágenes).zip`, { note: `${list.length} imágenes, ${formatBytes(list.reduce((s, f) => s + f.blob.size, 0))}.` });
  }
  paint();
}
function toImageData(img, K) {
  const { width: w, height: hh, data, kind } = img, out = new ImageData(w, hh), d = out.data;
  if (kind === K.RGBA_32BPP) d.set(data.subarray(0, d.length));
  else if (kind === K.RGB_24BPP) for (let i = 0, j = 0; j < d.length; i += 3, j += 4) { d[j] = data[i]; d[j + 1] = data[i + 1]; d[j + 2] = data[i + 2]; d[j + 3] = 255; }
  else { const row = (w + 7) >> 3; for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const v = data[y * row + (x >> 3)] & (128 >> (x & 7)) ? 255 : 0, j = (y * w + x) * 4; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; } }
  return out;
}
