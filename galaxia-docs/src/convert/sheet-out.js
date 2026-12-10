// Salidas de hojas de cálculo: PDF (tablas), Word, HTML, JSON y CSV.
import { escapeHtml } from '../ui.js';
import { sheetToMatrix, loadXLSX, displayValue, sheetRange } from '../lib/sheet.js';
import { addrOf, serialToDate } from '../lib/formula.js';
import { winAnsi, newPdfDoc } from './pdf-writer.js';

export async function workbookToPdf(wb, { landscape = null, pageSize = 'a4', sheets = null } = {}) {
  const { autoTable } = await import('jspdf-autotable');
  let doc = null;
  const names = sheets || wb.SheetNames;
  for (const name of names) {
    const m = sheetToMatrix(wb.Sheets[name], { maxRows: 20000, maxCols: 60 });
    if (!m.length) continue;
    const cols = Math.max(...m.map((r) => r.length));
    const land = landscape ?? cols > 6;
    if (!doc) doc = await newPdfDoc({ pageSize, landscape: land });
    else doc.addPage(pageSize, land ? 'landscape' : 'portrait');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(17, 19, 24);
    doc.text(winAnsi(name), 40, 44);
    const rows = m.map((r) => { const out = r.map((c) => winAnsi(c)); while (out.length < cols) out.push(''); return out; });
    const numeric = (s) => /^[-+$€£]?\s?[\d.,]+\s?%?$/.test(s.trim());
    autoTable(doc, {
      startY: 56,
      head: [rows[0]],
      body: rows.slice(1),
      margin: { left: 40, right: 40, top: 40, bottom: 40 },
      styles: { font: 'helvetica', fontSize: cols > 14 ? 6 : cols > 9 ? 7 : 9, cellPadding: 3, overflow: 'linebreak', lineColor: [200, 205, 212], lineWidth: 0.4, textColor: [17, 19, 24] },
      headStyles: { fillColor: [0, 160, 90], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [246, 247, 249] },
      didParseCell: (d) => { if (d.section === 'body' && numeric(String(d.cell.raw || ''))) d.cell.styles.halign = 'right'; },
      theme: 'grid',
    });
  }
  if (!doc) { doc = await newPdfDoc({ pageSize }); doc.text('(Libro vacío)', 40, 60); }
  return doc.output('blob');
}

export function workbookToHtml(wb, title = 'Libro') {
  const body = wb.SheetNames.map((name) => {
    const m = sheetToMatrix(wb.Sheets[name], { maxRows: 20000, maxCols: 100 });
    if (!m.length) return '';
    return `<h2>${escapeHtml(name)}</h2>\n<table>\n` + m.map((r, i) => '<tr>' + r.map((c) => (i === 0 ? `<th>${escapeHtml(c)}</th>` : `<td>${escapeHtml(c)}</td>`)).join('') + '</tr>').join('\n') + '\n</table>';
  }).join('\n');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>body{font:14px/1.4 Arial,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;margin-bottom:28px}td,th{border:1px solid #c8cdd4;padding:4px 8px}th{background:#00a05a;color:#fff;text-align:left}</style></head><body>\n${body}\n</body></html>`;
}

export async function workbookToJson(wb) {
  const XLSX = await loadXLSX();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` + (d.getHours() || d.getMinutes() ? `T${pad(d.getHours())}:${pad(d.getMinutes())}` : '');
  const value = (cell) => {
    if (!cell || cell.v == null || cell.t === 'z') return null;
    if (cell.t === 'd' && cell.v instanceof Date) return iso(cell.v);
    if (cell.t === 'n' && cell.z && XLSX.SSF.is_date(cell.z)) return iso(serialToDate(cell.v));
    if (cell.t === 'e') return displayValue(cell);
    return cell.v;
  };
  const out = {};
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws['!ref']) { out[name] = []; continue; }
    const rg = sheetRange(ws);
    const keys = [];
    for (let c = rg.s.c; c <= rg.e.c; c++) {
      let k = displayValue(ws[addrOf(rg.s.r, c)]) || `Columna ${c - rg.s.c + 1}`;
      while (keys.includes(k)) k += '_';
      keys.push(k);
    }
    const rows = [];
    for (let r = rg.s.r + 1; r <= rg.e.r; r++) {
      const o = {}; let any = false;
      keys.forEach((k, i) => { const v = value(ws[addrOf(r, rg.s.c + i)]); o[k] = v; if (v != null && v !== '') any = true; });
      if (any) rows.push(o);
    }
    out[name] = rows;
  }
  const names = Object.keys(out);
  return JSON.stringify(names.length === 1 ? out[names[0]] : out, null, 2);
}

export function workbookToBlocks(wb) {
  const blocks = [];
  for (const name of wb.SheetNames) {
    const m = sheetToMatrix(wb.Sheets[name], { maxRows: 3000, maxCols: 30 });
    if (!m.length) continue;
    blocks.push({ type: 'p', heading: 2, runs: [{ text: name }], align: 'left' });
    const cols = Math.max(...m.map((r) => r.length));
    blocks.push({ type: 'table', rows: m.map((r, i) => Array.from({ length: cols }, (_, j) => ({ text: r[j] ?? '', header: i === 0, colspan: 1, rowspan: 1, blocks: [] }))) });
  }
  return blocks;
}

/** CSV de cada hoja: una sola hoja → .csv; varias → .zip */
export async function workbookToCsv(wb, baseName) {
  const XLSX = await loadXLSX();
  const nonEmpty = wb.SheetNames.filter((n) => wb.Sheets[n]['!ref']);
  if (nonEmpty.length <= 1) {
    const csv = '﻿' + XLSX.utils.sheet_to_csv(wb.Sheets[nonEmpty[0] || wb.SheetNames[0]]);
    return { blob: new Blob([csv], { type: 'text/csv' }), name: baseName + '.csv' };
  }
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const n of nonEmpty) zip.file(`${baseName} - ${n.replace(/[\\/:*?"<>|]/g, '_')}.csv`, '﻿' + XLSX.utils.sheet_to_csv(wb.Sheets[n]));
  return { blob: await zip.generateAsync({ type: 'blob' }), name: baseName + ' (CSV).zip' };
}
