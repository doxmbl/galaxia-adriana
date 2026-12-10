// Hojas de cálculo: carga (xlsx, xls, ods, csv), valores, fórmulas y operaciones de filas/columnas.
import { readAsText } from '../ui.js';
import { extOf } from '../formats.js';
import { parse, evaluate, toCanonical, shiftFormula, FErr, UNSUPPORTED, dateToSerial, fmtNum, addrOf } from './formula.js';

let X;
export async function loadXLSX() {
  if (!X) X = await import('xlsx');
  return X;
}

function guessDelimiter(text) {
  const line = text.split(/\r?\n/).find((l) => l.trim()) || '';
  let inQ = false; const count = { ',': 0, ';': 0, '\t': 0, '|': 0 };
  for (const ch of line) { if (ch === '"') inQ = !inQ; else if (!inQ && ch in count) count[ch]++; }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(count).sort((a, b) => b[1] - a[1])[0][0] : ',';
}

/** Parte un CSV (RFC 4180) con el separador dado. */
export function parseCsv(text, FS) {
  const rows = []; let row = []; let cell = ''; let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') inQ = true;
    else if (ch === FS) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  while (rows.length && rows[rows.length - 1].every((v) => v === '')) rows.pop();
  return rows;
}

/** Convierte el texto de una celda de CSV en número, porcentaje o fecha (día/mes/año) si corresponde. */
function csvCell(raw, decimalComma) {
  const t = raw.trim();
  if (t === '') return null;
  const plain = { t: 's', v: raw };
  if (/^[-+]?0\d+$/.test(t) || t.replace(/\D/g, '').length > 15) return plain; // códigos, teléfonos
  const num = (s) => {
    if (decimalComma) {
      if (/^[-+]?\d+(,\d+)?$/.test(s) || /^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    } else if (/^[-+]?\d+(\.\d+)?$/.test(s) || /^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return Number(s.replace(/,/g, ''));
    return null;
  };
  let n = num(t);
  if (n != null) return { t: 'n', v: n, w: t };
  const pct = /^(.+?)\s?%$/.exec(t);
  if (pct && (n = num(pct[1])) != null) return { t: 'n', v: n / 100, z: '0%', w: t };
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t);
  if (m) {
    let d = +m[1], mo = +m[2], y = +m[3];
    if (y < 100) y += y < 70 ? 2000 : 1900;
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    const dt = new Date(y, mo - 1, d);
    if (dt.getMonth() === mo - 1 && dt.getDate() === d) return { t: 'n', v: dateToSerial(dt), z: 'dd/mm/yyyy', w: t };
  }
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) {
    const dt = new Date(+m[1], +m[2] - 1, +m[3]);
    if (dt.getMonth() === +m[2] - 1) return { t: 'n', v: dateToSerial(dt), z: 'yyyy-mm-dd', w: t };
  }
  return plain;
}

export async function loadWorkbook(file, kind) {
  const XLSX = await loadXLSX();
  const ext = extOf(file.name);
  if (kind === 'csv' || ext === 'csv' || ext === 'tsv') {
    const text = (await readAsText(file)).replace(/^\uFEFF/, '');
    const FS = ext === 'tsv' ? '\t' : guessDelimiter(text);
    const rows = parseCsv(text, FS);
    // ¿Coma decimal? Con ";" casi siempre; si no, se mira qué aparece en los números.
    let decimalComma = FS === ';';
    if (FS !== ',' && FS !== ';') {
      let c = 0, d = 0;
      for (const r of rows.slice(0, 200)) for (const v of r) { if (/^-?\d+,\d+$/.test(v.trim())) c++; else if (/^-?\d+\.\d+$/.test(v.trim())) d++; }
      decimalComma = c > d;
    }
    const ws = {};
    let maxC = 0;
    rows.forEach((r, ri) => r.forEach((v, ci) => { const cell = csvCell(v, decimalComma); if (cell) { ws[addrOf(ri, ci)] = cell; maxC = Math.max(maxC, ci); } }));
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length - 1, 0), c: maxC } });
    const name = (file.name.replace(/\.[^.]+$/, '').slice(0, 31) || 'Hoja1').replace(/[\\/?*[\]:]/g, ' ');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, name);
    return wb;
  }
  return XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, cellFormula: true, cellNF: true });
}

export async function newWorkbook() {
  const XLSX = await loadXLSX();
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([[]]);
  ws['!ref'] = 'A1:A1';
  XLSX.utils.book_append_sheet(wb, ws, 'Hoja1');
  return wb;
}

export function sheetRange(ws) {
  const ref = ws['!ref'];
  if (!ref) return { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
  return X.utils.decode_range(ref);
}

/** Texto a mostrar en una celda. */
export function displayValue(cell) {
  if (!cell) return '';
  if (cell.t === 'e') return cell.w || (cell.v instanceof FErr ? cell.v.code : '#ERROR');
  if (cell.w != null && cell.w !== '') return cell.w;
  if (cell.v == null) return '';
  if (cell.t === 'n' && cell.z && X) { try { return X.SSF.format(cell.z, cell.v); } catch { /* formato raro */ } }
  if (cell.t === 'n') return fmtNum(cell.v);
  if (cell.t === 'b') return cell.v ? 'VERDADERO' : 'FALSO';
  if (cell.t === 'd' && cell.v instanceof Date) return cell.v.toLocaleDateString();
  return String(cell.v);
}

/** Lo que se ve en la barra de fórmulas. */
export function rawValue(cell) {
  if (!cell) return '';
  if (cell.f) return '=' + cell.f;
  if (cell.t === 'd' && cell.v instanceof Date) return cell.w || cell.v.toLocaleDateString();
  if (cell.t === 'n' && cell.z && /%/.test(cell.z)) return fmtNum(cell.v * 100) + '%';
  if (cell.t === 'n' && cell.w && /[dmy]/i.test(cell.z || '')) return cell.w;
  if (cell.t === 'b') return cell.v ? 'VERDADERO' : 'FALSO';
  if (cell.v == null) return '';
  return cell.t === 'n' ? fmtNum(cell.v) : String(cell.v);
}

function cellToFormulaValue(cell) {
  if (!cell) return null;
  if (cell.t === 'e') return new FErr(cell.w || '#ERROR');
  if (cell.t === 'd' && cell.v instanceof Date) return dateToSerial(cell.v);
  if (cell.t === 'z') return null;
  return cell.v ?? null;
}

/** Interpreta lo que escribe el usuario y lo convierte en celda. */
export function parseInput(raw) {
  const s = String(raw ?? '');
  if (s.trim() === '') return null;
  if (s.startsWith('=') && s.length > 1) return { t: 'n', f: toCanonical(s.slice(1)), v: 0 };
  const t = s.trim();
  if (/^[-+]?\d+([.,]\d+)?$/.test(t)) return { t: 'n', v: Number(t.replace(',', '.')) };
  if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return { t: 'n', v: Number(t.replace(/,/g, '')) };
  if (/^[-+]?\d+([.,]\d+)?\s?%$/.test(t)) return { t: 'n', v: Number(t.replace('%', '').replace(',', '.').trim()) / 100, z: '0%' };
  const money = /^([$€£])\s?([-+]?\d+([.,]\d{1,2})?)$/.exec(t);
  if (money) return { t: 'n', v: Number(money[2].replace(',', '.')), z: `"${money[1]}"#,##0.00` };
  const date = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(t);
  if (date) {
    let y = +date[3]; if (y < 100) y += 2000;
    const d = new Date(y, +date[2] - 1, +date[1]);
    if (d.getMonth() === +date[2] - 1) return { t: 'n', v: dateToSerial(d), z: 'dd/mm/yyyy' };
  }
  const up = t.toUpperCase();
  if (up === 'VERDADERO' || up === 'TRUE') return { t: 'b', v: true };
  if (up === 'FALSO' || up === 'FALSE') return { t: 'b', v: false };
  return { t: 's', v: s };
}

export function setCell(ws, r, c, cell) {
  const a = addrOf(r, c);
  if (!cell) delete ws[a];
  else ws[a] = cell;
  const rg = sheetRange(ws);
  if (cell) {
    rg.e.r = Math.max(rg.e.r, r); rg.e.c = Math.max(rg.e.c, c);
    rg.s.r = Math.min(rg.s.r, r); rg.s.c = Math.min(rg.s.c, c);
  }
  ws['!ref'] = X.utils.encode_range(rg);
}

/** Recalcula todas las fórmulas del libro. Mantiene el valor guardado si la función no está soportada. */
export function recalc(wb) {
  const memo = new Map();
  const visiting = new Set();
  const ctx = {
    resolveSheet: (name) => {
      if (name == null) return ctx.current;
      const found = wb.SheetNames.find((n) => n.toLowerCase() === String(name).toLowerCase());
      return found ?? null;
    },
    getCell: (sheet, r, c) => {
      const key = sheet + '!' + r + ',' + c;
      const ws = wb.Sheets[sheet];
      const cell = ws?.[addrOf(r, c)];
      if (!cell || !cell.f) return cellToFormulaValue(cell);
      if (memo.has(key)) return memo.get(key);
      if (visiting.has(key)) return new FErr('#CIRC!');
      return evalCell(sheet, cell, key);
    },
    lastRow: (sheet) => sheetRange(wb.Sheets[sheet]).e.r,
    formatText: (v, f) => { try { return X.SSF.format(f, v); } catch { return fmtNum(v); } },
    current: null,
  };
  function evalCell(sheet, cell, key) {
    visiting.add(key);
    const prev = ctx.current;
    ctx.current = sheet;
    let v;
    try { v = evaluate(parse(cell.f), ctx); } catch (e) { v = e instanceof FErr ? e : new FErr('#VALUE!'); }
    ctx.current = prev;
    visiting.delete(key);
    if (v === UNSUPPORTED) { memo.set(key, cellToFormulaValue(cell)); return memo.get(key); }
    applyResult(cell, v);
    memo.set(key, v);
    return v;
  }
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    for (const a of Object.keys(ws)) {
      if (a[0] === '!') continue;
      const cell = ws[a];
      if (!cell?.f) continue;
      const { r, c } = X.utils.decode_cell(a);
      const key = name + '!' + r + ',' + c;
      if (!memo.has(key)) evalCell(name, cell, key);
    }
  }
}

function applyResult(cell, v) {
  delete cell.w;
  if (v instanceof FErr) { cell.t = 'e'; cell.v = v; cell.w = v.code; return; }
  if (typeof v === 'number') { cell.t = 'n'; cell.v = v; if (/^(TODAY|NOW|DATE)\(/i.test(cell.f) && !cell.z) cell.z = /^NOW/i.test(cell.f) ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy'; return; }
  if (typeof v === 'boolean') { cell.t = 'b'; cell.v = v; return; }
  if (v == null) { cell.t = 'n'; cell.v = 0; return; }
  cell.t = 's'; cell.v = String(v);
}

/** Inserta (delta>0) o borra (delta<0) filas/columnas desplazando celdas y fórmulas. */
export function shiftSheet(ws, { row = null, col = null, delta }) {
  const cells = [];
  for (const a of Object.keys(ws)) { if (a[0] !== '!') { cells.push([X.utils.decode_cell(a), ws[a]]); delete ws[a]; } }
  const rg = sheetRange(ws);
  for (const [{ r, c }, cell] of cells) {
    let nr = r, nc = c;
    if (row != null) { if (delta < 0 && r >= row && r < row - delta) continue; if (r >= row) nr = r + delta; }
    if (col != null) { if (delta < 0 && c >= col && c < col - delta) continue; if (c >= col) nc = c + delta; }
    if (cell.f) cell.f = shiftFormula(cell.f, { row, col, delta });
    ws[addrOf(nr, nc)] = cell;
  }
  if (row != null) rg.e.r = Math.max(0, rg.e.r + delta);
  if (col != null) rg.e.c = Math.max(0, rg.e.c + delta);
  ws['!ref'] = X.utils.encode_range(rg);
  if (ws['!merges']) ws['!merges'] = [];
  // Ajustar fórmulas de otras celdas que no se movieron ya está hecho arriba (todas se reescriben).
}

/** Ordena las filas (desde startRow) por una columna. */
export function sortSheet(ws, col, asc, startRow) {
  const rg = sheetRange(ws);
  const rows = [];
  for (let r = startRow; r <= rg.e.r; r++) {
    const row = [];
    for (let c = rg.s.c; c <= rg.e.c; c++) row.push(ws[addrOf(r, c)]);
    rows.push(row);
  }
  const key = (row) => { const cell = row[col - rg.s.c]; if (!cell || cell.v == null || cell.v === '') return null; return cell.v instanceof Date ? cell.v.getTime() : cell.v; };
  rows.sort((a, b) => {
    const x = key(a), y = key(b);
    if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
    const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true, sensitivity: 'base' });
    return asc ? cmp : -cmp;
  });
  rows.forEach((row, i) => row.forEach((cell, j) => {
    const a = addrOf(startRow + i, rg.s.c + j);
    if (cell) ws[a] = cell; else delete ws[a];
  }));
}

/** Matriz de textos visibles de una hoja (para convertir a PDF, Word, etc.). */
export function sheetToMatrix(ws, { maxRows = 100000, maxCols = 200 } = {}) {
  if (!ws || !ws['!ref']) return [];
  const rg = sheetRange(ws);
  const out = [];
  const r1 = Math.min(rg.e.r, rg.s.r + maxRows - 1), c1 = Math.min(rg.e.c, rg.s.c + maxCols - 1);
  for (let r = rg.s.r; r <= r1; r++) {
    const row = [];
    for (let c = rg.s.c; c <= c1; c++) row.push(displayValue(ws[addrOf(r, c)]));
    out.push(row);
  }
  // Quitar filas y columnas vacías al final
  while (out.length && out[out.length - 1].every((v) => v === '')) out.pop();
  let lastCol = -1;
  for (const row of out) for (let i = row.length - 1; i > lastCol; i--) if (row[i] !== '') { lastCol = i; break; }
  return out.map((row) => row.slice(0, lastCol + 1));
}

export async function writeWorkbook(wb, bookType = 'xlsx') {
  const XLSX = await loadXLSX();
  const out = XLSX.write(wb, { bookType, type: 'array', compression: true });
  return new Uint8Array(out);
}
