// Tipos de archivo admitidos, detección y presentación.
import { h } from './ui.js';

export const KINDS = {
  pdf: { label: 'PDF', badge: 'PDF', color: 'var(--c-pdf)', exts: ['pdf'], mime: 'application/pdf' },
  docx: { label: 'Word', badge: 'DOCX', color: 'var(--c-word)', exts: ['docx', 'docm', 'dotx'], mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  xlsx: { label: 'Excel', badge: 'XLSX', color: 'var(--c-excel)', exts: ['xlsx', 'xlsm', 'xls', 'xlsb', 'ods', 'numbers'], mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  csv: { label: 'CSV', badge: 'CSV', color: 'var(--c-csv)', exts: ['csv', 'tsv'], mime: 'text/csv' },
  pptx: { label: 'PowerPoint', badge: 'PPTX', color: 'var(--c-ppt)', darkInk: true, exts: ['pptx', 'ppsx', 'potx'], mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  image: { label: 'Imagen', badge: 'IMG', color: 'var(--c-img)', exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg'], mime: 'image/*' },
  txt: { label: 'Texto', badge: 'TXT', color: 'var(--c-txt)', exts: ['txt', 'log', 'text', 'ini', 'xml', 'yml', 'yaml'], mime: 'text/plain' },
  md: { label: 'Markdown', badge: 'MD', color: 'var(--c-json)', exts: ['md', 'markdown'], mime: 'text/markdown' },
  html: { label: 'HTML', badge: 'HTML', color: 'var(--c-html)', exts: ['html', 'htm', 'xhtml'], mime: 'text/html' },
  json: { label: 'JSON', badge: 'JSON', color: 'var(--c-json)', exts: ['json'], mime: 'application/json' },
};

// Formatos de salida (lo que se puede generar)
export const OUTPUTS = {
  pdf: { label: 'PDF', badge: 'PDF', color: 'var(--c-pdf)', ext: 'pdf' },
  docx: { label: 'Word', badge: 'DOCX', color: 'var(--c-word)', ext: 'docx' },
  xlsx: { label: 'Excel', badge: 'XLSX', color: 'var(--c-excel)', ext: 'xlsx' },
  pptx: { label: 'PowerPoint', badge: 'PPTX', color: 'var(--c-ppt)', darkInk: true, ext: 'pptx' },
  csv: { label: 'CSV', badge: 'CSV', color: 'var(--c-csv)', ext: 'csv' },
  ods: { label: 'OpenDocument', badge: 'ODS', color: 'var(--c-excel)', ext: 'ods' },
  jpg: { label: 'Imagen JPG', badge: 'JPG', color: 'var(--c-img)', ext: 'jpg' },
  png: { label: 'Imagen PNG', badge: 'PNG', color: 'var(--c-img)', ext: 'png' },
  webp: { label: 'Imagen WebP', badge: 'WEBP', color: 'var(--c-img)', ext: 'webp' },
  txt: { label: 'Texto', badge: 'TXT', color: 'var(--c-txt)', ext: 'txt' },
  html: { label: 'HTML', badge: 'HTML', color: 'var(--c-html)', ext: 'html' },
  md: { label: 'Markdown', badge: 'MD', color: 'var(--c-json)', ext: 'md' },
  json: { label: 'JSON', badge: 'JSON', color: 'var(--c-json)', ext: 'json' },
};

export const ACCEPT_ALL = Object.values(KINDS).flatMap((k) => k.exts.map((e) => '.' + e)).join(',');
export const acceptFor = (...kinds) => kinds.flatMap((k) => KINDS[k].exts.map((e) => '.' + e).concat(KINDS[k].mime.includes('*') ? [KINDS[k].mime] : [])).join(',');

export function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  return m ? m[1].toLowerCase() : '';
}

/** Detecta el tipo por extensión, tipo MIME o firma de bytes. */
export async function detectKind(file) {
  const ext = extOf(file.name);
  if (ext === 'doc' || ext === 'ppt') return 'legacy-' + ext;
  for (const [k, v] of Object.entries(KINDS)) if (v.exts.includes(ext)) return k;
  const type = file.type || '';
  if (type === 'application/pdf') return 'pdf';
  if (type.startsWith('image/')) return 'image';
  if (type.includes('wordprocessingml')) return 'docx';
  if (type.includes('spreadsheetml') || type.includes('ms-excel') || type.includes('opendocument.spreadsheet')) return 'xlsx';
  if (type.includes('presentationml')) return 'pptx';
  if (type === 'text/csv') return 'csv';
  if (type === 'text/html') return 'html';
  if (type === 'text/markdown') return 'md';
  if (type === 'application/json') return 'json';
  // Firma de bytes
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const s = String.fromCharCode(...head);
  if (s.startsWith('%PDF')) return 'pdf';
  if (head[0] === 0x89 && s.slice(1, 4) === 'PNG') return 'image';
  if (head[0] === 0xff && head[1] === 0xd8) return 'image';
  if (s.startsWith('PK')) {
    try {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(file);
      if (zip.file('word/document.xml')) return 'docx';
      if (zip.file('xl/workbook.xml')) return 'xlsx';
      if (zip.file('ppt/presentation.xml')) return 'pptx';
    } catch { /* no es zip válido */ }
  }
  if (type.startsWith('text/')) return 'txt';
  return null;
}

export function badge(kindOrOut, size = '') {
  const k = KINDS[kindOrOut] || OUTPUTS[kindOrOut] || { badge: '?', color: 'var(--c-txt)' };
  return h('span', { class: `badge ${size} ${k.darkInk ? 'dark-ink' : ''}`, style: { '--c': k.color }, 'aria-hidden': 'true' }, k.badge);
}

export function badgeForFile(name, kind) {
  const ext = extOf(name).toUpperCase().slice(0, 4);
  const k = KINDS[kind] || { color: 'var(--c-txt)' };
  return h('span', { class: `badge ${k.darkInk ? 'dark-ink' : ''}`, style: { '--c': k.color }, 'aria-hidden': 'true' }, ext || k.badge || '?');
}

export function mimeFor(ext) {
  return ({
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    csv: 'text/csv;charset=utf-8', txt: 'text/plain;charset=utf-8', html: 'text/html;charset=utf-8',
    md: 'text/markdown;charset=utf-8', json: 'application/json',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', zip: 'application/zip',
  })[ext] || 'application/octet-stream';
}
