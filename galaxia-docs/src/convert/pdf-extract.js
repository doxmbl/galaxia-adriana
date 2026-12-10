// Extrae la estructura de texto de un PDF (líneas, párrafos, títulos y tablas)
// para convertirlo a Word, Excel, texto o HTML.
import { escapeHtml } from '../ui.js';
import { loadPdfjs, openPdf } from '../lib/pdfjs.js';

const BULLET = /^[•●▪■◦‣∙·\-–*]\s+/;

export async function extractPdf(file, onProgress) {
  const lib = await loadPdfjs();
  const pdf = await openPdf(await file.arrayBuffer());
  const pages = [];
  const sizeCount = new Map();
  for (let p = 1; p <= pdf.numPages; p++) {
    onProgress?.((p - 1) / pdf.numPages, `Leyendo página ${p} de ${pdf.numPages}`);
    const page = await pdf.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    try { await page.getOperatorList(); } catch { /* fuentes no cargadas: sin negritas */ }
    const tc = await page.getTextContent();
    const fontInfo = new Map();
    const fontOf = (name) => {
      if (fontInfo.has(name)) return fontInfo.get(name);
      let fname = '', bold = false, italic = false;
      try {
        const f = page.commonObjs.has(name) ? page.commonObjs.get(name) : null;
        fname = (f && (f.name || f.loadedName)) || '';
        bold = !!(f && (f.bold || f.black)) || /bold|black|heavy|semibold|demi/i.test(fname);
        italic = !!(f && f.italic) || /italic|oblique/i.test(fname);
      } catch { /* nada */ }
      const fam = (tc.styles[name]?.fontFamily || '');
      if (/bold/i.test(fam)) bold = true;
      if (/italic|oblique/i.test(fam)) italic = true;
      const info = { bold, italic, mono: /mono|courier|consol/i.test(fname + fam) };
      fontInfo.set(name, info);
      return info;
    };
    const items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const t = lib.Util.transform(vp.transform, it.transform);
      const size = Math.hypot(t[2], t[3]) || Math.abs(t[3]) || 10;
      const rotated = Math.abs(t[1]) > 0.01 * size || Math.abs(t[2]) > 0.01 * size;
      if (rotated && Math.abs(t[0]) < 0.01) continue; // texto vertical: se omite
      const w = it.width * vp.scale || it.str.length * size * 0.5;
      const f = fontOf(it.fontName);
      items.push({ x: t[4], y: t[5], w, x2: t[4] + w, size, str: it.str, ...f });
      const k = Math.round(size * 2) / 2;
      sizeCount.set(k, (sizeCount.get(k) || 0) + it.str.length);
    }
    pages.push({ w: vp.width, h: vp.height, lines: groupLines(items) });
    page.cleanup();
  }
  onProgress?.(1, 'Analizando estructura…');
  let bodySize = 11, best = 0;
  for (const [k, v] of sizeCount) if (v > best) { best = v; bodySize = k; }
  const out = { pages, bodySize, numPages: pdf.numPages, hasText: pages.some((p) => p.lines.length) };
  pdf.loadingTask.destroy().catch(() => {});
  return out;
}

function groupLines(items) {
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const it of items) {
    let line = null;
    for (let i = lines.length - 1; i >= 0 && i >= lines.length - 4; i--) {
      const l = lines[i];
      if (Math.abs(l.y - it.y) < 0.45 * Math.min(l.size, it.size)) { line = l; break; }
    }
    if (!line) { line = { y: it.y, size: it.size, items: [] }; lines.push(line); }
    line.items.push(it);
    line.size = Math.max(line.size, it.size);
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    l.x = l.items[0].x;
    l.x2 = Math.max(...l.items.map((i) => i.x2));
    // Celdas: grupos separados por huecos grandes
    l.cells = [];
    let cell = null;
    for (const it of l.items) {
      if (cell && it.x - cell.x2 < Math.max(1.2, 0.9 * it.size)) { cell.items.push(it); cell.x2 = Math.max(cell.x2, it.x2); }
      else { cell = { x: it.x, x2: it.x2, items: [it] }; l.cells.push(cell); }
    }
    for (const c of l.cells) c.text = joinItems(c.items);
    l.text = joinItems(l.items);
  }
  lines.sort((a, b) => a.y - b.y);
  return lines;
}

function joinItems(items) {
  let s = '';
  let prev = null;
  for (const it of items) {
    if (prev) {
      const gap = it.x - prev.x2;
      if (gap > 0.18 * it.size && !s.endsWith(' ') && !it.str.startsWith(' ')) s += gap > 2.5 * it.size ? '   ' : ' ';
    }
    s += it.str;
    prev = it;
  }
  return s.replace(/\s+$/, '');
}

/* ---------- Bloques: párrafos, títulos, listas y tablas ---------- */
export function structure(doc) {
  const blocks = [];
  doc.pages.forEach((page, pi) => {
    if (pi > 0) blocks.push({ type: 'pagebreak' });
    const lines = page.lines;
    if (!lines.length) return;
    const left = Math.min(...lines.map((l) => l.x));
    const right = Math.max(...lines.map((l) => l.x2));
    const contentW = Math.max(1, right - left);
    let i = 0;
    while (i < lines.length) {
      // ¿Tabla? líneas consecutivas con 2+ celdas
      if (lines[i].cells.length >= 2) {
        let j = i;
        while (j < lines.length && lines[j].cells.length >= 2 && (j === i || lines[j].y - lines[j - 1].y < lines[j].size * 3)) j++;
        if (j - i >= 2) { blocks.push(tableFromLines(lines.slice(i, j))); i = j; continue; }
      }
      // Párrafo
      const para = [lines[i]];
      let k = i + 1;
      while (k < lines.length) {
        const prev = para[para.length - 1], cur = lines[k];
        if (cur.cells.length >= 2 && k + 1 < lines.length && lines[k + 1].cells.length >= 2) break;
        const gap = cur.y - prev.y;
        const sizeChange = Math.abs(cur.size - prev.size) > 0.15 * prev.size;
        const bullet = BULLET.test(cur.text);
        const prevShort = prev.x2 < right - 4 * prev.size && /[.:!?;]$/.test(prev.text);
        const indentJump = cur.x > prev.x + 2.5 * cur.size;
        if (gap > Math.max(prev.size, cur.size) * 1.8 || sizeChange || bullet || prevShort || indentJump || gap < 0) break;
        para.push(cur); k++;
      }
      blocks.push(paragraphFrom(para, { left, right, contentW, pageW: page.w, bodySize: doc.bodySize }));
      i = k;
    }
  });
  return blocks;
}

function paragraphFrom(lines, { left, right, contentW, pageW, bodySize }) {
  const runs = [];
  lines.forEach((l, li) => {
    if (li > 0) {
      const last = runs[runs.length - 1];
      if (last && /-$/.test(last.text) && /^[a-záéíóúñü]/.test(l.items[0].str)) last.text = last.text.slice(0, -1);
      else if (last) last.text += ' ';
    }
    let prev = null;
    for (const it of l.items) {
      let text = it.str;
      if (prev) { const gap = it.x - prev.x2; if (gap > 0.18 * it.size && !text.startsWith(' ')) text = ' ' + text; }
      const last = runs[runs.length - 1];
      const size = Math.round(it.size * 2) / 2;
      if (last && last.bold === it.bold && last.italic === it.italic && Math.abs(last.size - size) < 0.6) last.text += text;
      else runs.push({ text, bold: it.bold, italic: it.italic, size, mono: it.mono });
      prev = it;
    }
  });
  const avgSize = lines.reduce((s, l) => s + l.size, 0) / lines.length;
  const text = runs.map((r) => r.text).join('');
  let heading = null;
  if (text.length < 200) {
    if (avgSize >= bodySize * 1.8) heading = 1;
    else if (avgSize >= bodySize * 1.4) heading = 2;
    else if (avgSize >= bodySize * 1.18) heading = 3;
  }
  const centered = lines.every((l) => Math.abs((l.x + l.x2) / 2 - (left + right) / 2) < contentW * 0.04 && (l.x2 - l.x) < contentW * 0.85);
  const rightAl = !centered && lines.every((l) => Math.abs(l.x2 - right) < bodySize && l.x > left + contentW * 0.35);
  let list = null;
  if (BULLET.test(text)) { list = { ordered: false, level: 0, id: 1, first: true }; runs[0].text = runs[0].text.replace(BULLET, ''); }
  const indent = !list && !centered && !rightAl ? Math.max(0, Math.round(lines[lines.length > 1 ? 1 : 0].x - left)) : 0;
  return { type: 'p', runs, heading, align: centered ? 'center' : rightAl ? 'right' : 'left', indent: indent > 8 ? indent : 0, list, sizePt: avgSize, bodySize };
}

function tableFromLines(lines) {
  const cols = columnSpans(lines);
  const rows = lines.map((l) => {
    const row = cols.map(() => []);
    for (const c of l.cells) {
      const mid = (c.x + c.x2) / 2;
      let idx = cols.findIndex((s) => mid >= s.x - 2 && mid <= s.x2 + 2);
      if (idx < 0) idx = cols.reduce((best, s, i) => (Math.abs((s.x + s.x2) / 2 - mid) < Math.abs((cols[best].x + cols[best].x2) / 2 - mid) ? i : best), 0);
      row[idx].push(c.text);
    }
    return row.map((parts) => parts.join(' '));
  });
  const boldFirst = lines[0].items.every((i) => i.bold);
  return { type: 'table', rows: rows.map((r, ri) => r.map((t) => ({ text: t, header: ri === 0 && boldFirst, colspan: 1, rowspan: 1, blocks: [] }))) };
}

function columnSpans(lines) {
  const spans = lines.flatMap((l) => (l.cells.length >= 2 ? l.cells : [])).map((c) => ({ x: c.x, x2: c.x2 })).sort((a, b) => a.x - b.x);
  const merged = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s.x <= last.x2 + 2) last.x2 = Math.max(last.x2, s.x2);
    else merged.push({ ...s });
  }
  return merged.length ? merged : [{ x: 0, x2: 1e6 }];
}

/* ---------- Salidas ---------- */
export function blocksToHtml(blocks) {
  const out = [];
  let inList = false;
  for (const b of blocks) {
    if (b.type !== 'p' || !b.list) { if (inList) { out.push('</ul>'); inList = false; } }
    if (b.type === 'pagebreak') { out.push('<div class="page-break" data-page-break="1"></div>'); continue; }
    if (b.type === 'table') {
      out.push('<table>' + b.rows.map((r) => '<tr>' + r.map((c) => (c.header ? `<th>${escapeHtml(c.text)}</th>` : `<td>${escapeHtml(c.text)}</td>`)).join('') + '</tr>').join('') + '</table>');
      continue;
    }
    const inner = b.runs.map((r) => {
      let t = escapeHtml(r.text);
      if (!b.heading && Math.abs(r.size - b.bodySize) > 1) t = `<span style="font-size:${r.size}pt">${t}</span>`;
      if (r.bold && !b.heading) t = `<strong>${t}</strong>`;
      if (r.italic) t = `<em>${t}</em>`;
      return t;
    }).join('');
    const style = [b.align !== 'left' ? `text-align:${b.align}` : '', b.indent ? `margin-left:${Math.round(b.indent / 0.75)}px` : ''].filter(Boolean).join(';');
    const attr = style ? ` style="${style}"` : '';
    if (b.list) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inner}</li>`); continue; }
    if (b.heading) out.push(`<h${b.heading}${attr}>${inner}</h${b.heading}>`);
    else out.push(`<p${attr}>${inner}</p>`);
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

export async function pdfToHtml(file, onProgress) {
  const doc = await extractPdf(file, onProgress);
  if (!doc.hasText) return '<p><em>Este PDF no contiene texto (parece un documento escaneado o una imagen).</em></p>';
  return blocksToHtml(structure(doc));
}

export function docToText(doc) {
  return doc.pages.map((p) => {
    const parts = [];
    let prev = null;
    for (const l of p.lines) {
      if (prev && l.y - prev.y > l.size * 1.9) parts.push('');
      parts.push(l.cells.length > 1 ? l.cells.map((c) => c.text).join('\t') : l.text);
      prev = l;
    }
    return parts.join('\n');
  }).join('\n\n\f\n\n');
}

function toNumber(s) {
  const t = s.trim().replace(/^[$€£]\s?/, '').replace(/\s?%$/, '');
  if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
  let n;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) n = Number(t.replace(/,/g, ''));
  else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) n = Number(t.replace(/\./g, '').replace(',', '.'));
  else if (/^-?\d+,\d+$/.test(t)) n = Number(t.replace(',', '.'));
  else n = Number(t);
  if (!Number.isFinite(n)) return null;
  return /%$/.test(s.trim()) ? n / 100 : n;
}

/** Filas y columnas por página (para Excel). */
export function docToRows(doc) {
  return doc.pages.map((page) => {
    const multi = page.lines.filter((l) => l.cells.length >= 2);
    const cols = columnSpans(multi.length ? multi : page.lines);
    return page.lines.map((l) => {
      if (l.cells.length < 2) return [toNumber(l.text) ?? l.text];
      const row = cols.map(() => []);
      for (const c of l.cells) {
        const mid = (c.x + c.x2) / 2;
        let idx = cols.findIndex((s) => mid >= s.x - 2 && mid <= s.x2 + 2);
        if (idx < 0) idx = 0;
        row[idx].push(c.text);
      }
      while (row.length && !row[row.length - 1].length) row.pop();
      return row.map((parts) => { const t = parts.join(' '); return toNumber(t) ?? t; });
    });
  });
}
