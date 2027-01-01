// Cuadrícula de hoja de cálculo para el visor (solo lectura) y el editor.
import { h } from '../ui.js';
import { reflowZoom } from './zoom.js';
import { getPref, setPref } from './prefs.js';
import { numToCol, addrOf } from './formula.js';
import { sheetRange, displayValue, rawValue } from './sheet.js';

const ROW_STEP = 200;
const MAX_COLS = 120;

export function createGrid({ wb, editable = false, onSelect, onEdit }) {
  let sheetIdx = 0;
  let sel = { r: 0, c: 0 };
  let rowLimit = ROW_STEP;
  const wrap = h('div', { class: 'sheet-wrap', tabindex: '0' });
  const tabs = h('div', { class: 'sheet-tabs', role: 'tablist' });
  const addr = h('span', { class: 'addr' }, 'A1');
  const fxInput = h('input', { class: 'input', readOnly: !editable, placeholder: editable ? 'Escribe un valor o =SUMA(A1:A5)' : '', enterkeyhint: 'done', autocapitalize: 'off', autocomplete: 'off', spellcheck: false });
  const fx = h('div', { class: 'fx' }, addr, fxInput);
  let table, tbody, zoom = 1;

  const ws = () => wb.Sheets[wb.SheetNames[sheetIdx]];

  function renderTabs(extra) {
    tabs.innerHTML = '';
    wb.SheetNames.forEach((name, i) => {
      tabs.append(h('button', { type: 'button', role: 'tab', 'aria-pressed': String(i === sheetIdx), onclick: () => { if (i !== sheetIdx) { sheetIdx = i; sel = { r: 0, c: 0 }; rowLimit = ROW_STEP; render(); } } }, name));
    });
    if (extra) tabs.append(extra);
  }
  let tabExtra = null;

  function bounds() {
    const rg = sheetRange(ws());
    let rows = rg.e.r + 1, cols = rg.e.c + 1;
    if (editable) { rows = Math.max(rows + 20, 60); cols = Math.max(cols + 4, 10); }
    return { rows: Math.min(rows, rowLimit), totalRows: rows, cols: Math.min(cols, MAX_COLS), totalCols: cols };
  }

  function colWidth(c) {
    const info = ws()['!cols']?.[c];
    if (!info) return null;
    const px = info.wpx || (info.wch ? info.wch * 7 + 10 : info.width ? info.width * 7 : null);
    return px ? Math.max(40, Math.min(420, px)) : null;
  }

  function render() {
    renderTabs(tabExtra);
    const sheet = ws();
    const { rows, totalRows, cols, totalCols } = bounds();
    // Celdas combinadas
    const covered = new Set(); const spans = new Map();
    for (const m of sheet['!merges'] || []) {
      if (m.s.r >= rows || m.s.c >= cols) continue;
      spans.set(m.s.r + ',' + m.s.c, { rs: Math.min(m.e.r, rows - 1) - m.s.r + 1, cs: Math.min(m.e.c, cols - 1) - m.s.c + 1 });
      for (let r = m.s.r; r <= m.e.r; r++) for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) covered.add(r + ',' + c);
    }
    const head = h('tr', {}, h('th', {}, ''));
    for (let c = 0; c < cols; c++) {
      const w = colWidth(c);
      head.append(h('th', { 'data-c': c, style: w ? { minWidth: w + 'px', maxWidth: w + 'px' } : null }, numToCol(c)));
    }
    tbody = h('tbody');
    const frag = document.createDocumentFragment();
    for (let r = 0; r < rows; r++) {
      const tr = document.createElement('tr');
      const th = document.createElement('th'); th.textContent = r + 1; th.dataset.r = r; tr.append(th);
      for (let c = 0; c < cols; c++) {
        if (covered.has(r + ',' + c)) continue;
        const td = document.createElement('td');
        td.dataset.r = r; td.dataset.c = c;
        const sp = spans.get(r + ',' + c);
        if (sp) { if (sp.rs > 1) td.rowSpan = sp.rs; if (sp.cs > 1) td.colSpan = sp.cs; }
        paintCell(td, sheet[addrOf(r, c)]);
        tr.append(td);
      }
      frag.append(tr);
    }
    tbody.append(frag);
    table = h('table', { class: 'grid' }, h('thead', {}, head), tbody);
    table.style.zoom = zoom;
    wrap.innerHTML = '';
    wrap.append(table);
    if (totalRows > rows) {
      wrap.append(h('div', { class: 'more-rows' }, h('button', { class: 'btn', type: 'button', onclick: () => { rowLimit += ROW_STEP * 2; render(); } }, `Mostrar más filas (${rows} de ${totalRows})`)));
    }
    if (totalCols > cols) wrap.append(h('p', { class: 'small', style: { padding: '0 14px' } }, `Se muestran ${cols} de ${totalCols} columnas.`));
    select(sel.r, sel.c, false);
  }

  function paintCell(td, cell) {
    td.textContent = displayValue(cell);
    td.className = '';
    if (cell && (cell.t === 'n' || cell.t === 'd')) td.classList.add('num');
    if (cell && cell.t === 'e') td.classList.add('err');
  }

  function cellEl(r, c) { return tbody?.querySelector(`td[data-r="${r}"][data-c="${c}"]`); }

  function select(r, c, scroll = true) {
    const { rows, cols } = bounds();
    r = Math.max(0, Math.min(rows - 1, r)); c = Math.max(0, Math.min(cols - 1, c));
    wrap.querySelectorAll('td.sel').forEach((x) => x.classList.remove('sel'));
    wrap.querySelectorAll('th.hl').forEach((x) => x.classList.remove('hl'));
    sel = { r, c };
    const td = cellEl(r, c);
    if (td) {
      td.classList.add('sel');
      if (scroll) td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    table?.querySelector(`thead th[data-c="${c}"]`)?.classList.add('hl');
    tbody?.querySelector(`th[data-r="${r}"]`)?.classList.add('hl');
    addr.textContent = addrOf(r, c);
    fxInput.value = rawValue(ws()[addrOf(r, c)]);
    onSelect?.(sel);
    api.onStats?.(columnStats(r, c));
  }

  /** Resumen de la columna (o del texto de la celda) para la barra inferior. */
  function columnStats(r, c) {
    const sheet = ws();
    let n = 0, sum = 0, last = sheetRange(sheet).e.r;
    for (let i = 0; i <= last; i++) { const cell = sheet[addrOf(i, c)]; if (cell?.t === 'n' && !/[dmyh]/i.test(cell.z || '')) { n++; sum += cell.v; } }
    if (n < 2) return '';
    const f = (v) => v.toLocaleString('es', { maximumFractionDigits: 2 });
    return `Columna ${numToCol(c)}: suma ${f(sum)} · media ${f(sum / n)}`;
  }

  wrap.addEventListener('click', (e) => {
    const td = e.target.closest('td');
    if (!td) return;
    const r = +td.dataset.r, c = +td.dataset.c;
    const again = r === sel.r && c === sel.c;
    select(r, c, false);
    if (editable && again) { fxInput.focus(); fxInput.select(); }
  });
  wrap.addEventListener('dblclick', (e) => { if (editable && e.target.closest('td')) { fxInput.focus(); } });
  wrap.addEventListener('keydown', (e) => {
    if (e.target !== wrap) return;
    const k = e.key;
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Tab: [0, e.shiftKey ? -1 : 1], Enter: [1, 0] };
    if (moves[k]) { e.preventDefault(); select(sel.r + moves[k][0], sel.c + moves[k][1]); return; }
    if (!editable) return;
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); onEdit?.(sel.r, sel.c, ''); return; }
    if (k.length === 1 && !e.ctrlKey && !e.metaKey) { fxInput.focus(); fxInput.value = ''; }
  });
  if (editable) {
    const commit = (move) => {
      const before = rawValue(ws()[addrOf(sel.r, sel.c)]);
      if (fxInput.value !== before) onEdit?.(sel.r, sel.c, fxInput.value);
      if (move) select(sel.r + move[0], sel.c + move[1]);
    };
    fxInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit([1, 0]); if (!matchMedia('(pointer:coarse)').matches) wrap.focus(); }
      else if (e.key === 'Tab') { e.preventDefault(); commit([0, e.shiftKey ? -1 : 1]); }
      else if (e.key === 'Escape') { fxInput.value = rawValue(ws()[addrOf(sel.r, sel.c)]); wrap.focus(); }
    });
    fxInput.addEventListener('blur', () => commit(null));
  }

  const api = {
    wrap, tabs, fx, onStats: null,
    get table() { return table; },
    set zoom(z) { zoom = z; if (table) table.style.zoom = z; },
    render,
    refreshCells() {
      const sheet = ws();
      tbody?.querySelectorAll('td').forEach((td) => paintCell(td, sheet[addrOf(+td.dataset.r, +td.dataset.c)]));
      if (document.activeElement !== fxInput) fxInput.value = rawValue(sheet[addrOf(sel.r, sel.c)]);
      cellEl(sel.r, sel.c)?.classList.add('sel');
    },
    get sheetIdx() { return sheetIdx; },
    set sheetIdx(i) { sheetIdx = i; },
    get sel() { return sel; },
    select,
    setTabExtra(node) { tabExtra = node; renderTabs(tabExtra); },
    focusInput() { fxInput.focus(); },
    /** Amplía las filas dibujadas si hace falta. Devuelve true si hay que redibujar. */
    ensureRow(r) { if (r < rowLimit) return false; rowLimit = Math.ceil((r + 50) / ROW_STEP) * ROW_STEP; return true; },
  };
  return api;
}

/** Zoom de la cuadrícula: recuerda el nivel y acepta pellizco. */
export function gridZoom(grid) {
  const proxy = { getBoundingClientRect: () => grid.table.getBoundingClientRect(), get style() { return grid.table.style; } };
  return reflowZoom({ scroller: grid.wrap, target: proxy, initial: getPref('zoomSheet') || 1, min: 0.4, max: 3, apply: (v) => { grid.zoom = v; }, onChange: (v) => setPref('zoomSheet', v) });
}
