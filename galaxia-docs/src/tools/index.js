// Herramientas: crear documentos y operaciones de PDF (unir, dividir, marca de agua, numerar, comprimir…).
import { h, iconBtn, toast, toastError, progress, formDialog, modal, pickFiles, formatBytes, baseName, tick, UserError } from '../ui.js';
import { icon } from '../icons.js';
import { acceptFor, badgeForFile, detectKind, ACCEPT_ALL } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { loadPdfLib, loadPdfDoc, addImagePage, saveDoc } from '../lib/pdflib.js';
import { winAnsi } from '../convert/pdf-writer.js';
import { parsePageList } from '../convert/index.js';

async function pickPdf(file) {
  if (file) return file;
  const [f] = await pickFiles({ accept: acceptFor('pdf') });
  return f || null;
}

export async function runTool(id, { file, openFile, openConverter }) {
  switch (id) {
    case 'new-docx': { const { openWordEditor } = await import('../editors/word.js'); return openWordEditor({ openFile }); }
    case 'new-xlsx': { const { openSheetEditor } = await import('../editors/sheet.js'); return openSheetEditor({ openFile }); }
    case 'pdf-annotate': { const f = await pickPdf(file); if (!f) return; const { openPdfAnnotator } = await import('../editors/pdf-annotate.js'); return withLoading(() => openPdfAnnotator({ file: f, openFile })); }
    case 'pdf-sign': { const f = await pickPdf(file); if (!f) return; const { openPdfAnnotator } = await import('../editors/pdf-annotate.js'); return withLoading(() => openPdfAnnotator({ file: f, openFile, start: 'signature' })); }
    case 'signatures': return (await import('../screens/signature.js')).openSignatureManager();
    case 'pdf-form': { const f = await pickPdf(file); if (!f) return; const m = await import('./pdf-form.js'); return withLoading(() => m.openPdfForm({ file: f, openFile, openTool: (id, g) => runTool(id, { file: g, openFile, openConverter }) })); }
    case 'pdf-crop': { const f = await pickPdf(file); if (!f) return; const m = await import('./pdf-extra.js'); return withLoading(() => m.openCrop({ file: f, openFile })); }
    case 'pdf-extract-images': { const f = await pickPdf(file); if (f) return (await import('./pdf-extra.js')).extractImages(f, openFile); return; }
    case 'pdf-nup': { const f = await pickPdf(file); if (f) await (await import('./pdf-extra.js')).nup(f, openFile); return; }
    case 'pdf-reverse': { const f = await pickPdf(file); if (f) await (await import('./pdf-extra.js')).reverse(f, openFile); return; }
    case 'pdf-protect': { const f = await pickPdf(file); if (f) await (await import('./pdf-extra.js')).protect(f, openFile); return; }
    case 'pdf-unlock': { const f = await pickPdf(file); if (f) await (await import('./pdf-extra.js')).unlock(f, openFile); return; }
    case 'scan': return (await import('./scan.js')).openScanner({ file, openFile });
    case 'templates': return (await import('./templates.js')).openTemplates({ openFile });
    case 'translate': return (await import('../screens/translator.js')).openTranslator({ openFile });
    case 'translate-doc': { const { openTranslator, pickTranslatable } = await import('../screens/translator.js'); const f = file || await pickTranslatable(); if (f) await openTranslator({ file: f, openFile }); return; }
    case 'convert': { const f = file || (await pickFiles({ accept: ACCEPT_ALL }))[0]; if (f) openConverter(f); return; }
    case 'pdf-organize': { const f = await pickPdf(file); if (!f) return; const { openPageOrganizer } = await import('../editors/pdf-pages.js'); return withLoading(() => openPageOrganizer({ file: f, openFile })); }
    case 'pdf-merge': return mergeScreen(file, openFile);
    case 'pdf-split': { const f = await pickPdf(file); if (f) await splitPdf(f, openFile); return; }
    case 'pdf-watermark': { const f = await pickPdf(file); if (f) await watermark(f, openFile); return; }
    case 'pdf-numbers': { const f = await pickPdf(file); if (f) await pageNumbers(f, openFile); return; }
    case 'pdf-compress': { const f = await pickPdf(file); if (f) await compress(f, openFile); return; }
    case 'pdf-props': { const f = await pickPdf(file); if (f) await properties(f, openFile); return; }
    case 'images-to-pdf': {
      const fs = await pickFiles({ accept: 'image/*', multiple: true });
      if (!fs.length) return;
      const { openConvertScreen } = await import('../screens/convert.js');
      return openConvertScreen({ files: fs, target: 'pdf', openFile });
    }
    case 'pdf-to-images': case 'pdf-to-word': case 'pdf-to-excel': case 'word-to-pdf': case 'excel-to-pdf': case 'ppt-to-pdf': {
      const map = { 'pdf-to-images': ['pdf', 'jpg'], 'pdf-to-word': ['pdf', 'docx'], 'pdf-to-excel': ['pdf', 'xlsx'], 'word-to-pdf': ['docx', 'pdf'], 'excel-to-pdf': ['xlsx', 'pdf'], 'ppt-to-pdf': ['pptx', 'pdf'] };
      const [from, to] = map[id];
      const [f] = file ? [file] : await pickFiles({ accept: acceptFor(from) });
      if (f) openConverter(f, to);
      return;
    }
    default: throw new Error('Herramienta desconocida: ' + id);
  }
}

async function withLoading(fn) {
  const prog = progress('Abriendo', 'Cargando el documento…');
  try { await tick(); return await fn(); } finally { prog.close(); }
}

/* ---------- Unir ---------- */
function mergeScreen(initial, openFile) {
  let list = initial ? [initial] : [];
  const screen = openScreen({ title: 'Unir PDF', subtitle: 'Combina PDF e imágenes en un solo archivo', build: () => {} });
  const body = h('div', { class: 'wrap' });
  screen.body.append(body);
  const mergeBtn = h('button', { class: 'btn primary', type: 'button', style: { flex: '1' }, onclick: run, html: icon('merge') + '<span>Unir</span>' });
  screen.el.append(h('div', { class: 'footbar' }, mergeBtn));
  async function add() {
    const fs = await pickFiles({ accept: acceptFor('pdf', 'image'), multiple: true });
    for (const f of fs) { const k = await detectKind(f); if (k === 'pdf' || k === 'image') list.push(f); else toast(`"${f.name}" no es PDF ni imagen.`, 'err'); }
    render();
  }
  function render() {
    body.innerHTML = '';
    body.append(h('p', { class: 'muted', style: { marginTop: 0 } }, 'Añade los archivos y ordénalos. Las imágenes se convierten en páginas.'));
    const box = h('div', { class: 'file-list' });
    list.forEach((f, i) => box.append(h('div', { class: 'item' }, badgeForFile(f.name, /\.pdf$/i.test(f.name) ? 'pdf' : 'image'),
      h('span', { class: 'meta' }, h('span', { class: 'name' }, `${i + 1}. ${f.name}`), h('span', { class: 'sub', style: { display: 'block' } }, formatBytes(f.size))),
      iconBtn('up', 'Subir', () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(); } }),
      iconBtn('down', 'Bajar', () => { if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; render(); } }),
      iconBtn('close', 'Quitar', () => { list.splice(i, 1); render(); }))));
    if (!list.length) box.append(h('div', { class: 'empty' }, 'Todavía no hay archivos.'));
    body.append(box, h('button', { class: 'btn block', type: 'button', onclick: add, html: icon('plus') + '<span>Añadir PDF o imágenes</span>' }));
    mergeBtn.disabled = list.length < 2;
    mergeBtn.querySelector('span').textContent = list.length >= 2 ? `Unir ${list.length} archivos` : 'Añade al menos 2 archivos';
  }
  async function run() {
    const prog = progress('Uniendo', 'Preparando…');
    try {
      const { PDFDocument } = await loadPdfLib();
      const out = await PDFDocument.create();
      for (const [i, f] of list.entries()) {
        prog.set(i / list.length, `Archivo ${i + 1} de ${list.length}`);
        await tick();
        if ((await detectKind(f)) === 'image') { await addImagePage(out, f); continue; }
        const src = await loadPdfDoc(new Uint8Array(await f.arrayBuffer()));
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      prog.set(1, 'Guardando…');
      const blob = await saveDoc(out);
      prog.close();
      await deliver(blob, `${baseName(list[0].name)} (unido).pdf`, { openFile });
    } catch (e) { prog.close(); toastError(e, 'No se pudieron unir'); }
  }
  if (!list.length) add(); else render();
  render();
  return screen;
}

/* ---------- Dividir ---------- */
async function splitPdf(file, openFile) {
  const { PDFDocument } = await loadPdfLib();
  const src = await loadPdfDoc(new Uint8Array(await file.arrayBuffer()));
  const total = src.getPageCount();
  const v = await formDialog({ title: 'Dividir PDF', intro: `El documento tiene ${total} páginas.`, ok: 'Dividir', fields: [
    { key: 'mode', label: 'Cómo dividir', type: 'select', value: 'ranges', options: [
      { value: 'ranges', label: 'Por rangos (un PDF por rango)' },
      { value: 'extract', label: 'Extraer páginas en un solo PDF' },
      { value: 'every', label: 'Cada N páginas' },
      { value: 'each', label: 'Cada página por separado' },
    ] },
    { key: 'ranges', label: 'Rangos o páginas', value: total > 1 ? `1-${Math.ceil(total / 2)}, ${Math.ceil(total / 2) + 1}-${total}` : '1', hint: 'Ejemplo: 1-3, 5, 8-10. Para "Cada N páginas" escribe solo el número.' },
  ] });
  if (!v) return;
  let groups;
  if (v.mode === 'each') groups = Array.from({ length: total }, (_, i) => [i + 1]);
  else if (v.mode === 'every') { const k = Math.max(1, parseInt(v.ranges, 10) || 1); groups = []; for (let i = 1; i <= total; i += k) groups.push(Array.from({ length: Math.min(k, total - i + 1) }, (_, j) => i + j)); }
  else if (v.mode === 'extract') groups = [parsePageList(v.ranges, total)];
  else {
    groups = v.ranges.split(/[,;]+/).map((part) => part.trim()).filter(Boolean).map((part) => parsePageList(part, total));
    if (!groups.length) throw new UserError('Escribe al menos un rango.');
  }
  const prog = progress('Dividiendo', 'Creando archivos…');
  try {
    const outs = [];
    for (const [i, g] of groups.entries()) {
      prog.set(i / groups.length, `Archivo ${i + 1} de ${groups.length}`);
      await tick();
      const doc = await PDFDocument.create();
      (await doc.copyPages(src, g.map((n) => n - 1))).forEach((p) => doc.addPage(p));
      const label = g.length === 1 ? `pág ${g[0]}` : `págs ${g[0]}-${g[g.length - 1]}`;
      outs.push({ name: `${baseName(file.name)} (${label}).pdf`, blob: await saveDoc(doc) });
    }
    prog.close();
    if (outs.length === 1) return deliver(outs[0].blob, outs[0].name, { openFile });
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    outs.forEach((o) => zip.file(o.name, o.blob));
    await deliver(await zip.generateAsync({ type: 'blob' }), `${baseName(file.name)} (dividido).zip`, { note: `${outs.length} archivos PDF dentro de un ZIP.` });
  } catch (e) { prog.close(); toastError(e, 'No se pudo dividir'); }
}

/* ---------- Marca de agua ---------- */
const hexToRgb = async (hex) => { const { rgb } = await loadPdfLib(); const v = hex.replace('#', ''); return rgb(parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255); };

async function watermark(file, openFile) {
  const v = await formDialog({ title: 'Marca de agua', ok: 'Aplicar', fields: [
    { key: 'text', label: 'Texto', value: 'CONFIDENCIAL' },
    { key: 'color', label: 'Color', type: 'color', value: '#e6261f' },
    { key: 'size', label: 'Tamaño', type: 'range', min: 16, max: 140, value: 64, unit: ' pt' },
    { key: 'opacity', label: 'Opacidad', type: 'range', min: 5, max: 100, value: 22, unit: ' %' },
    { key: 'pos', label: 'Posición', type: 'seg', value: 'diag', options: [{ value: 'diag', label: 'Diagonal' }, { value: 'center', label: 'Centro' }, { value: 'bottom', label: 'Abajo' }] },
  ] });
  if (!v || !v.text.trim()) return;
  const prog = progress('Marca de agua', 'Aplicando…');
  try {
    await tick();
    const { StandardFonts, degrees } = await loadPdfLib();
    const doc = await loadPdfDoc(new Uint8Array(await file.arrayBuffer()));
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const text = winAnsi(v.text);
    const color = await hexToRgb(v.color);
    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      const size = Math.min(v.size, (Math.hypot(width, height) * 0.85) / Math.max(1, font.widthOfTextAtSize(text, 1)));
      const tw = font.widthOfTextAtSize(text, size);
      const rot = page.getRotation().angle;
      let angle = v.pos === 'diag' ? Math.atan2(height, width) * 180 / Math.PI : 0;
      angle += rot; // compensar páginas giradas
      const rad = angle * Math.PI / 180;
      let cx = width / 2, cy = v.pos === 'bottom' ? 40 : height / 2;
      if (v.pos === 'bottom' && rot) { cx = rot === 90 ? width - 40 : rot === 270 ? 40 : width / 2; cy = rot === 180 ? height - 40 : rot ? height / 2 : 40; }
      const x = cx - (tw / 2) * Math.cos(rad) + (size * 0.35) * Math.sin(rad);
      const y = cy - (tw / 2) * Math.sin(rad) - (size * 0.35) * Math.cos(rad);
      page.drawText(text, { x, y, size, font, color, opacity: v.opacity / 100, rotate: degrees(angle) });
    }
    const blob = await saveDoc(doc);
    prog.close();
    await deliver(blob, `${baseName(file.name)} (marca de agua).pdf`, { openFile });
  } catch (e) { prog.close(); toastError(e, 'No se pudo aplicar'); }
}

/* ---------- Números de página ---------- */
async function pageNumbers(file, openFile) {
  const v = await formDialog({ title: 'Numerar páginas', ok: 'Aplicar', fields: [
    { key: 'format', label: 'Formato', type: 'select', value: 'n', options: [{ value: 'n', label: '1, 2, 3…' }, { value: 'pn', label: 'Página 1, Página 2…' }, { value: 'nt', label: '1 / 10' }, { value: 'pnt', label: 'Página 1 de 10' }] },
    { key: 'pos', label: 'Posición', type: 'seg', value: 'bc', options: [{ value: 'bl', label: 'Abajo izq.' }, { value: 'bc', label: 'Abajo centro' }, { value: 'br', label: 'Abajo der.' }, { value: 'tr', label: 'Arriba der.' }] },
    { key: 'start', label: 'Empezar en', type: 'number', value: 1, min: 0 },
    { key: 'skip', label: 'No numerar la primera página (portada)', type: 'checkbox', value: false },
    { key: 'size', label: 'Tamaño', type: 'range', min: 7, max: 20, value: 10, unit: ' pt' },
  ] });
  if (!v) return;
  const prog = progress('Numerando', 'Aplicando…');
  try {
    await tick();
    const { StandardFonts, rgb, degrees } = await loadPdfLib();
    const doc = await loadPdfDoc(new Uint8Array(await file.arrayBuffer()));
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const total = pages.length - (v.skip ? 1 : 0) + (v.start - 1);
    pages.forEach((page, i) => {
      if (v.skip && i === 0) return;
      const n = i + v.start - (v.skip ? 1 : 0);
      const text = { n: `${n}`, pn: `Página ${n}`, nt: `${n} / ${total}`, pnt: `Página ${n} de ${total}` }[v.format];
      const { width, height } = page.getSize();
      const rot = page.getRotation().angle;
      // Ancho y alto tal como se ve la página (girada o no)
      const vw = rot % 180 ? height : width, vh = rot % 180 ? width : height;
      const tw = font.widthOfTextAtSize(text, v.size);
      const m = 28;
      let vx = v.pos === 'bl' ? m : v.pos === 'bc' ? (vw - tw) / 2 : vw - m - tw;
      let vy = v.pos === 'tr' ? vh - m - v.size : m;
      // Convertir de coordenadas visibles a coordenadas de la página
      let x = vx, y = vy;
      if (rot === 90) { x = width - vy; y = vx; } else if (rot === 180) { x = width - vx; y = height - vy; } else if (rot === 270) { x = vy; y = height - vx; }
      page.drawText(text, { x, y, size: v.size, font, color: rgb(0.2, 0.22, 0.26), rotate: degrees(rot) });
    });
    const blob = await saveDoc(doc);
    prog.close();
    await deliver(blob, `${baseName(file.name)} (numerado).pdf`, { openFile });
  } catch (e) { prog.close(); toastError(e, 'No se pudo numerar'); }
}

/* ---------- Comprimir ---------- */
async function compress(file, openFile) {
  const v = await formDialog({ title: 'Comprimir PDF', intro: `Tamaño actual: ${formatBytes(file.size)}`, ok: 'Comprimir', fields: [
    { key: 'level', label: 'Nivel', type: 'select', value: 'medium', options: [
      { value: 'light', label: 'Ligera: sin pérdida, conserva el texto' },
      { value: 'medium', label: 'Fuerte: páginas como imagen (calidad media)' },
      { value: 'strong', label: 'Máxima: páginas como imagen (calidad baja)' },
    ] },
  ] });
  if (!v) return;
  const prog = progress('Comprimiendo', 'Preparando…');
  try {
    await tick();
    let blob;
    if (v.level === 'light') {
      const doc = await loadPdfDoc(new Uint8Array(await file.arrayBuffer()));
      doc.setProducer('Docs Propio');
      blob = await saveDoc(doc);
    } else {
      const { eachPdfPage } = await import('../convert/raster.js');
      const { jsPDF } = await import('jspdf');
      const dpi = v.level === 'medium' ? 110 : 80, q = v.level === 'medium' ? 0.62 : 0.45;
      let doc = null;
      await eachPdfPage(file, async (canvas, { wPt, hPt }) => {
        const o = wPt > hPt ? 'landscape' : 'portrait';
        if (!doc) doc = new jsPDF({ unit: 'pt', format: [wPt, hPt], orientation: o, compress: true }); else doc.addPage([wPt, hPt], o);
        doc.addImage(canvas.toDataURL('image/jpeg', q), 'JPEG', 0, 0, wPt, hPt, undefined, 'FAST');
      }, (f, m) => prog.set(f, m), { dpi });
      blob = doc.output('blob');
    }
    prog.close();
    const saved = file.size - blob.size;
    if (saved <= 0) {
      const again = await modal({ title: 'Ya está optimizado', body: `Con este nivel el PDF pasaría de ${formatBytes(file.size)} a ${formatBytes(blob.size)}, así que no se creó un archivo nuevo.${v.level === 'light' ? '' : ' Los PDF con solo texto suelen ser ya muy livianos.'}`, actions: [{ label: 'Cerrar', value: false }, { label: 'Probar otro nivel', value: true, primary: true }] });
      if (again) return compress(file, openFile);
      return;
    }
    const note = `Antes ${formatBytes(file.size)}, ahora ${formatBytes(blob.size)} (−${Math.round((saved / file.size) * 100)} %).`;
    await deliver(blob, `${baseName(file.name)} (comprimido).pdf`, { openFile, note: v.level === 'light' ? note : note + ' El texto ya no se puede seleccionar.' });
  } catch (e) { prog.close(); toastError(e, 'No se pudo comprimir'); }
}

/* ---------- Propiedades ---------- */
async function properties(file, openFile) {
  const doc = await loadPdfDoc(new Uint8Array(await file.arrayBuffer()));
  const v = await formDialog({ title: 'Propiedades del PDF', ok: 'Guardar', fields: [
    { key: 'title', label: 'Título', value: doc.getTitle() || '' },
    { key: 'author', label: 'Autor', value: doc.getAuthor() || '' },
    { key: 'subject', label: 'Asunto', value: doc.getSubject() || '' },
    { key: 'keywords', label: 'Palabras clave (separadas por comas)', value: doc.getKeywords() || '' },
  ] });
  if (!v) return;
  doc.setTitle(v.title); doc.setAuthor(v.author); doc.setSubject(v.subject);
  doc.setKeywords(v.keywords.split(',').map((s) => s.trim()).filter(Boolean));
  doc.setModificationDate(new Date());
  await deliver(await saveDoc(doc), file.name, { openFile });
}

export { ACCEPT_ALL };
