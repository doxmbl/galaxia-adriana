// Matriz de conversiones y ejecución de cada ruta.
import { baseName, readAsText, loadImage, blobToDataURL, canvasToBlob, UserError } from '../ui.js';
import { getPref } from '../lib/prefs.js';

export const ROUTES = {
  pdf: ['docx', 'xlsx', 'pptx', 'jpg', 'png', 'txt', 'html'],
  docx: ['pdf', 'xlsx', 'jpg', 'png', 'txt', 'html', 'md'],
  xlsx: ['pdf', 'docx', 'csv', 'json', 'html', 'txt', 'xlsx', 'ods'],
  csv: ['xlsx', 'pdf', 'docx', 'json', 'html', 'ods'],
  pptx: ['pdf', 'docx', 'jpg', 'png', 'txt'],
  image: ['pdf', 'docx', 'pptx', 'jpg', 'png', 'webp'],
  txt: ['pdf', 'docx', 'html', 'md'],
  md: ['pdf', 'docx', 'html', 'txt'],
  html: ['pdf', 'docx', 'txt', 'md'],
  json: ['xlsx', 'csv'],
};
export const MULTI = new Set(['image']);

const pageSizeField = () => ({ key: 'pageSize', label: 'Tamaño de página', type: 'seg', value: getPref('pageSize'), options: [{ value: 'A4', label: 'A4' }, { value: 'Letter', label: 'Carta' }] });

/** Opciones que se muestran para cada ruta. */
export function optionsFor(from, to) {
  const k = `${from}>${to}`;
  if (k === 'pdf>docx') return [{ key: 'mode', label: 'Modo', type: 'seg', value: 'text', options: [{ value: 'text', label: 'Texto editable' }, { value: 'layout', label: 'Diseño exacto (imágenes)' }], hint: 'Texto editable reconstruye párrafos, títulos y tablas. Diseño exacto conserva el aspecto pero no se puede editar el texto.' }];
  if (k === 'pdf>xlsx') return [{ key: 'sheets', label: 'Hojas', type: 'seg', value: 'one', options: [{ value: 'one', label: 'Todo en una hoja' }, { value: 'page', label: 'Una hoja por página' }] }];
  if (from === 'pdf' && (to === 'jpg' || to === 'png' || to === 'pptx')) return [
    { key: 'dpi', label: 'Calidad', type: 'seg', value: 150, options: [{ value: 96, label: 'Baja' }, { value: 150, label: 'Media' }, { value: 220, label: 'Alta' }] },
    ...(to !== 'pptx' ? [{ key: 'pages', label: 'Páginas', type: 'text', value: '', placeholder: 'Todas (o por ejemplo 1-3, 5)' }] : []),
  ];
  if (k === 'docx>pdf') return [{ key: 'mode', label: 'Modo', type: 'seg', value: 'layout', options: [{ value: 'layout', label: 'Diseño original' }, { value: 'text', label: 'Texto seleccionable' }], hint: 'Diseño original copia el aspecto de cada página. Texto seleccionable crea un PDF más liviano con texto real.' }];
  if ((from === 'xlsx' || from === 'csv') && to === 'pdf') return [{ key: 'orient', label: 'Orientación', type: 'seg', value: 'auto', options: [{ value: 'auto', label: 'Automática' }, { value: 'portrait', label: 'Vertical' }, { value: 'landscape', label: 'Horizontal' }] }, pageSizeField()];
  if (from === 'image' && to === 'pdf') return [
    { key: 'fit', label: 'Página', type: 'seg', value: 'A4', options: [{ value: 'A4', label: 'A4' }, { value: 'Letter', label: 'Carta' }, { value: 'image', label: 'Tamaño de la imagen' }] },
    { key: 'margin', label: 'Margen', type: 'seg', value: 'small', options: [{ value: 'none', label: 'Sin margen' }, { value: 'small', label: 'Pequeño' }, { value: 'large', label: 'Grande' }] },
  ];
  if (from === 'image' && ['jpg', 'webp'].includes(to)) return [{ key: 'quality', label: 'Calidad', type: 'seg', value: 0.9, options: [{ value: 0.7, label: 'Menor tamaño' }, { value: 0.9, label: 'Equilibrada' }, { value: 1, label: 'Máxima' }] }];
  if (['txt', 'md', 'html', 'pptx'].includes(from) && to === 'pdf' && from !== 'pptx') return [pageSizeField()];
  if (['txt', 'md', 'html', 'pptx', 'docx'].includes(from) && to === 'docx') return [pageSizeField()];
  return [];
}

export function parsePageList(s, max) {
  if (!s || !s.trim()) return null;
  const out = new Set();
  for (const part of s.split(/[,;\s]+/)) {
    if (!part) continue;
    const m = /^(\d+)(?:-(\d+)?)?$/.exec(part);
    if (!m) throw new UserError(`No entiendo "${part}". Usa números y rangos como 1-3, 5.`);
    const a = +m[1], b = m[2] ? +m[2] : (part.includes('-') ? max : a);
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= max) out.add(i);
  }
  if (!out.size) throw new UserError('Ninguna de esas páginas existe en el documento.');
  return [...out].sort((x, y) => x - y);
}

/**
 * Ejecuta la conversión. files: File[]; devuelve {blob, name, note}
 */
export async function convert(files, from, to, opts = {}, onProgress = () => {}) {
  const file = files[0];
  const base = files.length > 1 && from === 'image' ? 'Imágenes' : baseName(file.name);
  const out = (blob, ext, note) => ({ blob, name: `${base}.${ext}`, note });
  const k = `${from}>${to}`;
  const sheetKind = from === 'xlsx' || from === 'csv';

  // ---------- Desde PDF ----------
  if (from === 'pdf') {
    const R = await import('./raster.js');
    if (to === 'docx' || to === 'xlsx' || to === 'txt' || to === 'html') {
      const X = await import('./pdf-extract.js');
      if (to === 'docx' && opts.mode === 'layout') return pdfToDocxLayout(file, base, onProgress);
      const doc = await X.extractPdf(file, onProgress);
      if (!doc.hasText) {
        if (to === 'docx') { const r = await pdfToDocxLayout(file, base, onProgress); r.note = 'El PDF no tiene texto (parece escaneado), así que cada página se insertó como imagen.'; return r; }
        throw new UserError('Este PDF no contiene texto (parece escaneado o una imagen). Prueba a convertirlo a imágenes o a Word en modo Diseño exacto.');
      }
      if (to === 'txt') return out(new Blob([X.docToText(doc)], { type: 'text/plain' }), 'txt');
      if (to === 'html') { const { htmlDocument } = await import('../editors/word.js'); return out(new Blob([htmlDocument(base, X.blocksToHtml(X.structure(doc)))], { type: 'text/html' }), 'html'); }
      if (to === 'docx') {
        const { blocksToDocx } = await import('./docx-writer.js');
        onProgress(null, 'Creando el documento de Word…');
        const blocks = X.structure(doc);
        return out(await blocksToDocx(blocks, { title: base, pageSize: doc.pages[0] && doc.pages[0].w > 600 ? 'Letter' : 'A4' }), 'docx', 'Revisa el resultado: las columnas complejas, las imágenes y los gráficos del PDF no se trasladan al texto editable.');
      }
      // Excel
      const { loadXLSX, writeWorkbook } = await import('../lib/sheet.js');
      const XLSX = await loadXLSX();
      const pages = X.docToRows(doc);
      const wb = XLSX.utils.book_new();
      if (opts.sheets === 'page') pages.forEach((rows, i) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows.length ? rows : [['']]), `Página ${i + 1}`.slice(0, 31)));
      else XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(pages.flatMap((rows, i) => (i ? [[], ...rows] : rows))), 'PDF');
      return out(new Blob([await writeWorkbook(wb, 'xlsx')]), 'xlsx', 'Las tablas se reconstruyen a partir de la posición del texto. Revisa las columnas.');
    }
    const dpi = Number(opts.dpi) || 150;
    let pages = null;
    if (opts.pages) {
      const { openPdf } = await import('../lib/pdfjs.js');
      const pdf = await openPdf(await file.arrayBuffer());
      pages = parsePageList(opts.pages, pdf.numPages);
      pdf.loadingTask.destroy().catch(() => {});
    }
    const each = (fn) => R.eachPdfPage(file, fn, onProgress, { dpi, pages });
    if (to === 'pptx') return out(await R.pagesToPptx(each, base), 'pptx', 'Cada página es una imagen en su diapositiva.');
    if (to === 'jpg' || to === 'png') { const r = await R.pagesToImages(each, base, to, 0.9); return { ...r }; }
  }

  // ---------- Desde Word ----------
  if (from === 'docx') {
    const R = await import('./raster.js');
    if (to === 'pdf' && opts.mode !== 'text') return out(await R.pagesToPdf((fn) => R.eachDocxPage(file, fn, onProgress)), 'pdf');
    if (to === 'jpg' || to === 'png') return R.pagesToImages((fn) => R.eachDocxPage(file, fn, onProgress), base, to);
    if (to === 'txt') {
      const mod = await import('mammoth/mammoth.browser.js'); const mammoth = mod.default || mod;
      const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return out(new Blob([r.value.replace(/\n{3,}/g, '\n\n')], { type: 'text/plain' }), 'txt');
    }
    const { docxToHtml } = await import('./to-html.js');
    const html = await docxToHtml(file);
    if (to === 'html') { const { htmlDocument } = await import('../editors/word.js'); return out(new Blob([htmlDocument(base, html)], { type: 'text/html' }), 'html'); }
    if (to === 'md') { const { htmlToMarkdown } = await import('./html-md.js'); return out(new Blob([htmlToMarkdown(html)], { type: 'text/markdown' }), 'md'); }
    if (to === 'pdf') { const { htmlToBlocks } = await import('./blocks.js'); const { blocksToPdf } = await import('./pdf-writer.js'); return out(await blocksToPdf(htmlToBlocks(html), { title: base, pageSize: getPref('pageSize') }), 'pdf'); }
    if (to === 'xlsx') return out(await htmlTablesToXlsx(html), 'xlsx');
  }

  // ---------- Desde hojas de cálculo ----------
  if (sheetKind) {
    const S = await import('../lib/sheet.js');
    const O = await import('./sheet-out.js');
    const wb = await S.loadWorkbook(file, from);
    if (to === 'pdf') return out(await O.workbookToPdf(wb, { landscape: opts.orient === 'auto' || !opts.orient ? null : opts.orient === 'landscape', pageSize: opts.pageSize || getPref('pageSize') }), 'pdf');
    if (to === 'docx') {
      const { blocksToDocx } = await import('./docx-writer.js');
      const cols = Math.max(0, ...wb.SheetNames.map((n) => S.sheetRange(wb.Sheets[n]).e.c + 1));
      return out(await blocksToDocx(O.workbookToBlocks(wb), { title: base, landscape: cols > 6, pageSize: opts.pageSize || getPref('pageSize') }), 'docx');
    }
    if (to === 'csv') return O.workbookToCsv(wb, base);
    if (to === 'json') return out(new Blob([await O.workbookToJson(wb)], { type: 'application/json' }), 'json');
    if (to === 'html') return out(new Blob([O.workbookToHtml(wb, base)], { type: 'text/html' }), 'html');
    if (to === 'txt') {
      const XLSX = await S.loadXLSX();
      const txt = wb.SheetNames.map((n) => (wb.SheetNames.length > 1 ? `== ${n} ==\n` : '') + XLSX.utils.sheet_to_csv(wb.Sheets[n], { FS: '\t' })).join('\n\n');
      return out(new Blob([txt], { type: 'text/plain' }), 'txt');
    }
    if (to === 'xlsx' || to === 'ods') return out(new Blob([await S.writeWorkbook(wb, to)]), to);
  }

  // ---------- Desde PowerPoint ----------
  if (from === 'pptx') {
    const R = await import('./raster.js');
    if (to === 'pdf') return out(await R.pagesToPdf((fn) => R.eachPptxSlide(file, fn, onProgress)), 'pdf', 'Vista simplificada: fuentes, gráficos y efectos pueden variar respecto a PowerPoint.');
    if (to === 'jpg' || to === 'png') return R.pagesToImages((fn) => R.eachPptxSlide(file, fn, onProgress), base, to);
    if (to === 'txt') {
      const { parsePptx, slideText, slideNotes } = await import('../lib/pptx-render.js');
      const model = await parsePptx(file);
      const parts = [];
      for (const [i, s] of model.slides.entries()) {
        const t = slideText(s);
        parts.push(`--- Diapositiva ${i + 1}${t.title ? ': ' + t.title : ''} ---`, ...t.lines.map((l) => '  '.repeat(l.lvl) + l.text));
        const n = await slideNotes(model, s); if (n) parts.push('Notas: ' + n);
        parts.push('');
      }
      return out(new Blob([parts.join('\n')], { type: 'text/plain' }), 'txt');
    }
    if (to === 'docx') {
      const { pptxToHtml } = await import('./to-html.js');
      const { htmlToBlocks } = await import('./blocks.js');
      const { blocksToDocx } = await import('./docx-writer.js');
      return out(await blocksToDocx(htmlToBlocks(await pptxToHtml(file)), { title: base, pageSize: opts.pageSize || getPref('pageSize') }), 'docx');
    }
  }

  // ---------- Desde imágenes ----------
  if (from === 'image') {
    if (to === 'pdf') return out(await imagesToPdf(files, opts, onProgress), 'pdf');
    if (to === 'pptx') return out(await imagesToPptx(files, onProgress), 'pptx');
    if (to === 'docx') {
      const blocks = [];
      for (const [i, f] of files.entries()) {
        onProgress(i / files.length, `Imagen ${i + 1} de ${files.length}`);
        const { canvas } = await imageToCanvas(f, 2000);
        const url = canvas.toDataURL('image/jpeg', 0.9);
        const w = 480, hh = w * (canvas.height / canvas.width);
        const scale = hh > 700 ? 700 / hh : 1;
        blocks.push({ type: 'p', align: 'center', runs: [{ image: { dataUrl: url, w: w * scale, h: hh * scale } }] });
      }
      const { blocksToDocx } = await import('./docx-writer.js');
      return out(await blocksToDocx(blocks, { title: base }), 'docx');
    }
    if (['jpg', 'png', 'webp'].includes(to)) {
      const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[to];
      const results = [];
      for (const [i, f] of files.entries()) {
        onProgress(i / files.length, `Imagen ${i + 1} de ${files.length}`);
        const { canvas } = await imageToCanvas(f, 10000, to === 'jpg');
        results.push({ name: `${baseName(f.name)}.${to}`, blob: await canvasToBlob(canvas, mime, Number(opts.quality) || 0.92) });
      }
      if (results.length === 1) return { blob: results[0].blob, name: results[0].name };
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const used = new Set();
      for (const r of results) { let n = r.name, i = 2; while (used.has(n)) n = r.name.replace(/(\.\w+)$/, ` (${i++})$1`); used.add(n); zip.file(n, r.blob); }
      return { blob: await zip.generateAsync({ type: 'blob' }), name: `Imágenes (${to.toUpperCase()}).zip` };
    }
  }

  // ---------- Desde texto, Markdown y HTML ----------
  if (from === 'txt' || from === 'md' || from === 'html') {
    const { anyToHtml } = await import('./to-html.js');
    const html = await anyToHtml(file, from);
    if (to === 'pdf' || to === 'docx' || to === 'txt') {
      const { htmlToBlocks, blocksToText } = await import('./blocks.js');
      const blocks = htmlToBlocks(html);
      if (to === 'txt') return out(new Blob([blocksToText(blocks)], { type: 'text/plain' }), 'txt');
      if (to === 'pdf') { const { blocksToPdf } = await import('./pdf-writer.js'); return out(await blocksToPdf(blocks, { title: base, pageSize: opts.pageSize || getPref('pageSize') }), 'pdf'); }
      const { blocksToDocx } = await import('./docx-writer.js');
      return out(await blocksToDocx(blocks, { title: base, pageSize: opts.pageSize || getPref('pageSize') }), 'docx');
    }
    if (to === 'html') { const { htmlDocument } = await import('../editors/word.js'); return out(new Blob([htmlDocument(base, html)], { type: 'text/html' }), 'html'); }
    if (to === 'md') {
      if (from === 'txt') return out(new Blob([await readAsText(file)], { type: 'text/markdown' }), 'md');
      const { htmlToMarkdown } = await import('./html-md.js');
      return out(new Blob([htmlToMarkdown(html)], { type: 'text/markdown' }), 'md');
    }
  }

  // ---------- Desde JSON ----------
  if (from === 'json') {
    const { loadXLSX, writeWorkbook } = await import('../lib/sheet.js');
    const XLSX = await loadXLSX();
    let data;
    try { data = JSON.parse(await readAsText(file)); } catch (e) { throw new UserError('El archivo JSON no es válido: ' + e.message); }
    const wb = XLSX.utils.book_new();
    const add = (name, val) => {
      let ws;
      if (Array.isArray(val) && val.every((r) => Array.isArray(r))) ws = XLSX.utils.aoa_to_sheet(val);
      else if (Array.isArray(val)) ws = XLSX.utils.json_to_sheet(val.map((r) => (r && typeof r === 'object' ? flatten(r) : { valor: r })));
      else if (val && typeof val === 'object') ws = XLSX.utils.json_to_sheet([flatten(val)]);
      else ws = XLSX.utils.aoa_to_sheet([[val]]);
      XLSX.utils.book_append_sheet(wb, ws, String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Datos');
    };
    if (data && !Array.isArray(data) && typeof data === 'object' && Object.values(data).every((v) => Array.isArray(v))) Object.entries(data).forEach(([n, v]) => add(n, v));
    else add('Datos', data);
    if (to === 'xlsx') return out(new Blob([await writeWorkbook(wb, 'xlsx')]), 'xlsx');
    const { workbookToCsv } = await import('./sheet-out.js');
    return workbookToCsv(wb, base);
  }

  throw new UserError(`La conversión de ${from.toUpperCase()} a ${to.toUpperCase()} no está disponible.`);
}

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
  }
  return out;
}

async function pdfToDocxLayout(file, base, onProgress) {
  const R = await import('./raster.js');
  const blocks = [];
  let first = true;
  let landscape = false;
  await R.eachPdfPage(file, async (canvas, { wPt, hPt }) => {
    if (!first) blocks.push({ type: 'pagebreak' });
    if (first) landscape = wPt > hPt;
    first = false;
    const maxW = landscape ? 728 : 482, maxH = landscape ? 482 : 728;
    let w = maxW, hh = w * (hPt / wPt);
    if (hh > maxH) { hh = maxH; w = hh * (wPt / hPt); }
    blocks.push({ type: 'p', align: 'center', runs: [{ image: { dataUrl: canvas.toDataURL('image/jpeg', 0.85), w, h: hh } }] });
  }, onProgress, { dpi: 150 });
  const { blocksToDocx } = await import('./docx-writer.js');
  return { blob: await blocksToDocx(blocks, { title: base, landscape }), name: `${base}.docx`, note: 'Cada página se insertó como imagen: el aspecto es idéntico, pero el texto no es editable.' };
}

async function htmlTablesToXlsx(html) {
  const { loadXLSX, writeWorkbook } = await import('../lib/sheet.js');
  const XLSX = await loadXLSX();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const wb = XLSX.utils.book_new();
  const tables = [...doc.querySelectorAll('table')];
  if (tables.length) {
    tables.forEach((t, i) => {
      const rows = [...t.rows].map((r) => [...r.cells].map((c) => { const s = c.textContent.trim(); return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : s; }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), `Tabla ${i + 1}`);
    });
  } else {
    const rows = [...doc.body.querySelectorAll('h1,h2,h3,h4,p,li')].map((e) => [e.textContent.trim()]).filter((r) => r[0]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows.length ? rows : [['']]), 'Texto');
  }
  return new Blob([await writeWorkbook(wb, 'xlsx')]);
}

export async function imageToCanvas(file, maxSide = 2500, whiteBg = true) {
  const url = await blobToDataURL(file);
  const img = await loadImage(url);
  const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * s));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
  const ctx = canvas.getContext('2d');
  if (whiteBg) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, img };
}

export async function imagesToPdf(files, opts = {}, onProgress = () => {}) {
  const { jsPDF } = await import('jspdf');
  const sizes = { A4: [595.28, 841.89], Letter: [612, 792] };
  const margin = opts.margin === 'none' ? 0 : opts.margin === 'large' ? 48 : 18;
  let doc = null;
  for (const [i, f] of files.entries()) {
    onProgress(i / files.length, `Imagen ${i + 1} de ${files.length}`);
    const { canvas } = await imageToCanvas(f, 2600);
    const land = canvas.width > canvas.height;
    let pw, ph;
    if (opts.fit === 'image') { pw = canvas.width * 0.75 + margin * 2; ph = canvas.height * 0.75 + margin * 2; const k = Math.min(1, 1600 / Math.max(pw, ph)); pw *= k; ph *= k; }
    else { const [a, b] = sizes[opts.fit] || sizes.A4; [pw, ph] = land ? [b, a] : [a, b]; }
    if (!doc) doc = new jsPDF({ unit: 'pt', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait', compress: true });
    else doc.addPage([pw, ph], pw > ph ? 'landscape' : 'portrait');
    const aw = pw - margin * 2, ah = ph - margin * 2;
    const k = Math.min(aw / canvas.width, ah / canvas.height);
    const w = canvas.width * k, hh = canvas.height * k;
    doc.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', (pw - w) / 2, (ph - hh) / 2, w, hh, undefined, 'FAST');
  }
  return doc.output('blob');
}

async function imagesToPptx(files, onProgress) {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  for (const [i, f] of files.entries()) {
    onProgress(i / files.length, `Imagen ${i + 1} de ${files.length}`);
    const { canvas } = await imageToCanvas(f, 2400);
    const W = 10, H = 5.625;
    const k = Math.min(W / canvas.width, H / canvas.height);
    const w = canvas.width * k, hh = canvas.height * k;
    pptx.addSlide().addImage({ data: canvas.toDataURL('image/jpeg', 0.9), x: (W - w) / 2, y: (H - hh) / 2, w, h: hh });
  }
  return pptx.write({ outputType: 'blob' });
}
