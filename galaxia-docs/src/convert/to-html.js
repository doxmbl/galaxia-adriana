// Lleva cualquier documento de texto a HTML limpio (para editar o convertir).
import { readAsText, escapeHtml } from '../ui.js';
import { sanitizeHtml, markdownToHtml, textToHtml } from '../lib/html-safe.js';

export async function docxToHtml(file) {
  const mod = await import('mammoth/mammoth.browser.js');
  const mammoth = mod.default || mod;
  const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
    styleMap: [
      'u => u',
      'strike => s',
      "p[style-name='Title'] => h1:fresh",
      "p[style-name='Título'] => h1:fresh",
      "p[style-name='Subtitle'] => h2:fresh",
      "p[style-name='Subtítulo'] => h2:fresh",
      "p[style-name='Quote'] => blockquote:fresh",
      "p[style-name='Cita'] => blockquote:fresh",
      "r[style-name='Strong'] => strong",
    ],
    includeDefaultStyleMap: true,
  });
  return sanitizeHtml(res.value);
}

export async function sheetToHtml(file, kind) {
  const { loadWorkbook, sheetToMatrix } = await import('../lib/sheet.js');
  const wb = await loadWorkbook(file, kind);
  return wb.SheetNames.map((name) => {
    const m = sheetToMatrix(wb.Sheets[name], { maxRows: 3000, maxCols: 60 });
    if (!m.length) return '';
    const head = `<h2>${escapeHtml(name)}</h2>`;
    const rows = m.map((r, i) => '<tr>' + r.map((c) => (i === 0 ? `<th>${escapeHtml(c)}</th>` : `<td>${escapeHtml(c)}</td>`)).join('') + '</tr>').join('');
    return head + `<table>${rows}</table>`;
  }).join('\n');
}

export async function pptxToHtml(file) {
  const { parsePptx, slideText, slideImages } = await import('../lib/pptx-render.js');
  const model = await parsePptx(file);
  const parts = [];
  for (let i = 0; i < model.slides.length; i++) {
    const s = slideText(model.slides[i]);
    parts.push(`<h2>${escapeHtml(s.title || 'Diapositiva ' + (i + 1))}</h2>`);
    let open = false;
    for (const l of s.lines) {
      if (l.text.includes('\t')) { if (open) { parts.push('</ul>'); open = false; } parts.push('<p>' + escapeHtml(l.text).replace(/\t/g, ' · ') + '</p>'); continue; }
      if (!open) { parts.push('<ul>'); open = true; }
      parts.push(`<li${l.lvl ? ` style="margin-left:${l.lvl * 24}px"` : ''}>${escapeHtml(l.text)}</li>`);
    }
    if (open) parts.push('</ul>');
    for (const url of await slideImages(model, model.slides[i])) parts.push(`<p><img src="${url}" alt=""></p>`);
  }
  return sanitizeHtml(parts.join('\n'));
}

export async function anyToHtml(file, kind, onProgress) {
  if (kind === 'docx') return docxToHtml(file);
  if (kind === 'md') return markdownToHtml(await readAsText(file));
  if (kind === 'html') return sanitizeHtml(await readAsText(file));
  if (kind === 'txt' || kind === 'json') return textToHtml(await readAsText(file));
  if (kind === 'xlsx' || kind === 'csv') return sheetToHtml(file, kind);
  if (kind === 'pptx') return pptxToHtml(file);
  if (kind === 'pdf') {
    const { pdfToHtml } = await import('./pdf-extract.js');
    return pdfToHtml(file, onProgress);
  }
  if (kind === 'image') {
    const { blobToDataURL } = await import('../ui.js');
    return `<p><img src="${await blobToDataURL(file)}" alt=""></p>`;
  }
  throw new Error('Formato no soportado');
}
