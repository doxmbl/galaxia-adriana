// Editor de hojas de cálculo: celdas, fórmulas, filas/columnas, hojas, ordenar; guarda XLSX, ODS, CSV o PDF.
import { h, iconBtn, toast, toastError, progress, menuDialog, formDialog, promptDialog, confirmDialog, baseName, tick, modal } from '../ui.js';
import { badge } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { loadWorkbook, newWorkbook, loadXLSX, parseInput, setCell, recalc, shiftSheet, sortSheet, writeWorkbook, sheetRange } from '../lib/sheet.js';
import { createGrid, gridZoom } from '../lib/sheet-grid.js';
import { sheetSearch } from '../lib/sheet-search.js';
import { numToCol, addrOf, moveRefs } from '../lib/formula.js';
import { saveDraft, loadDraft, clearDraft } from '../store.js';

export async function openSheetEditor({ file = null, kind = 'xlsx', openFile, book = null, name = null } = {}) {
  const XLSX = await loadXLSX();
  let wb = book || (file ? await loadWorkbook(file, kind) : await newWorkbook());
  let docName = name || (file ? baseName(file.name) : 'Hoja nueva');
  let dirty = false;
  const isNew = !file && !book;

  if (isNew) {
    const draft = loadDraft('sheet');
    if (draft?.value?.data) {
      const ok = await confirmDialog('Hay una hoja que no llegaste a guardar. ¿Quieres recuperarla?', { title: 'Borrador encontrado', ok: 'Recuperar' });
      if (ok) { try { wb = XLSX.read(draft.value.data, { type: 'base64', cellFormula: true, cellNF: true }); docName = draft.value.name || docName; dirty = true; } catch { /* borrador dañado */ } }
      else clearDraft('sheet');
    }
  }

  const undoStack = [], redoStack = [];
  const snapshot = () => JSON.stringify({ names: wb.SheetNames, sheets: wb.SheetNames.map((n) => wb.Sheets[n]) });
  const restoreSnap = (s) => {
    const o = JSON.parse(s);
    wb.SheetNames = o.names; wb.Sheets = {};
    o.names.forEach((n, i) => { wb.Sheets[n] = o.sheets[i]; });
    if (wb.Workbook) wb.Workbook.Sheets = o.names.map((n) => ({ name: n }));
    grid.sheetIdx = Math.min(grid.sheetIdx, wb.SheetNames.length - 1);
  };
  const pushUndo = () => { undoStack.push(snapshot()); if (undoStack.length > 40) undoStack.shift(); redoStack.length = 0; };

  const grid = createGrid({
    wb, editable: true,
    onEdit: (r, c, raw) => {
      pushUndo();
      const ws = wb.Sheets[wb.SheetNames[grid.sheetIdx]];
      const prev = ws[addrOf(r, c)];
      const cell = parseInput(raw);
      if (cell && prev && prev.z && cell.t === 'n' && !cell.z && !cell.f) cell.z = prev.z; // conservar formato numérico
      setCell(ws, r, c, cell);
      const hadFormulas = cell?.f || Object.values(wb.Sheets).some((s) => Object.keys(s).some((k) => k[0] !== '!' && s[k].f));
      if (hadFormulas) recalc(wb);
      const { rows, cols } = { rows: sheetRange(ws).e.r, cols: sheetRange(ws).e.c };
      markDirty();
      // Si la celda está fuera de la zona dibujada, redibujar
      if (r >= rows - 1 || c >= cols - 1) grid.render(); else grid.refreshCells();
    },
  });

  const screen = openScreen({ title: docName, subtitle: 'Hoja de cálculo', badge: badge('xlsx'), build: () => {} });
  screen.titleBox.style.cursor = 'pointer';
  screen.titleBox.addEventListener('click', async () => {
    const v = await promptDialog({ title: 'Nombre del archivo', value: docName });
    if (v && v.trim()) { docName = v.trim(); screen.setTitle(docName); }
  });

  const ws = () => wb.Sheets[wb.SheetNames[grid.sheetIdx]];
  const op = (fn) => () => { pushUndo(); try { fn(); } catch (e) { toastError(e); } recalcIfNeeded(); markDirty(); grid.render(); };
  const recalcIfNeeded = () => recalc(wb);

  const toolbar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Hoja' },
    iconBtn('undo', 'Deshacer', doUndo),
    iconBtn('redo', 'Rehacer', doRedo),
    h('span', { class: 'sep' }),
    iconBtn('rowPlus', 'Insertar fila arriba', op(() => shiftSheet(ws(), { row: grid.sel.r, delta: 1 }))),
    iconBtn('colPlus', 'Insertar columna a la izquierda', op(() => shiftSheet(ws(), { col: grid.sel.c, delta: 1 }))),
    iconBtn('rowMinus', 'Eliminar fila', op(() => shiftSheet(ws(), { row: grid.sel.r, delta: -1 }))),
    iconBtn('colMinus', 'Eliminar columna', op(() => shiftSheet(ws(), { col: grid.sel.c, delta: -1 }))),
    h('span', { class: 'sep' }),
    iconBtn('sort', 'Ordenar por esta columna', sortDialog),
    iconBtn('calc', 'Insertar función', insertFunction),
    iconBtn('percent', 'Formato de número', numberFormat),
    iconBtn('copy', 'Rellenar hacia abajo', op(fillDown)),
    iconBtn('search', 'Buscar', () => find.open()),
    iconBtn('trash', 'Borrar celda', () => { grid.select(grid.sel.r, grid.sel.c); pushUndo(); setCell(ws(), grid.sel.r, grid.sel.c, null); recalc(wb); markDirty(); grid.refreshCells(); }),
  );
  screen.el.insertBefore(toolbar, screen.body);
  screen.el.insertBefore(grid.fx, screen.body);
  screen.body.append(grid.wrap);
  screen.body.style.overflow = 'hidden';
  screen.el.append(grid.tabs);
  grid.setTabExtra(h('button', { type: 'button', 'aria-label': 'Opciones de hojas', onclick: sheetMenu }, '＋ Hojas'));
  const zoomer = gridZoom(grid);
  const stats = h('span', { class: 'small grow stats' });
  grid.onStats = (t) => { stats.textContent = t; };
  screen.el.append(h('div', { class: 'toolbar bottom tight' }, stats, zoomer.node));
  grid.render();
  const find = sheetSearch(screen, grid, wb);
  screen.addAction(h('button', { type: 'button', class: 'btn primary save-btn', 'aria-label': 'Guardar', onclick: saveMenu }, 'Guardar'));
  screen.keys = [...find.keys,
    { keys: 'mod+s', label: 'Guardar como…', group: 'Hoja', typing: true, run: saveMenu },
    { keys: 'mod+z', label: 'Deshacer', group: 'Hoja', run: doUndo }, { keys: ['mod+y', 'mod+shift+z'], label: 'Rehacer', group: 'Hoja', run: doRedo },
    { keys: 'mod+c', label: 'Copiar celda', group: 'Hoja', run: copyCell }, { keys: 'mod+v', label: 'Pegar', group: 'Hoja', run: pasteCell }, { keys: 'mod+d', label: 'Rellenar hacia abajo', group: 'Hoja', run: op(fillDown) },
    { keys: 'f2', label: 'Editar la celda', group: 'Hoja', run: () => grid.focusInput() },
    { keys: 'arrowup', show: '← ↑ ↓ →', label: 'Moverse por las celdas', group: 'Hoja', when: () => false, run() {} },
    ...zoomer.keys.filter((k) => k.show !== 'Ctrl 0').map((k) => ({ ...k, keys: k.keys.filter((x) => x.startsWith('mod')) }))];

  function doUndo() { if (!undoStack.length) return; redoStack.push(snapshot()); restoreSnap(undoStack.pop()); markDirty(); grid.render(); }
  function doRedo() { if (!redoStack.length) return; undoStack.push(snapshot()); restoreSnap(redoStack.pop()); markDirty(); grid.render(); }
  let clip = null;
  function copyCell() { const { r, c } = grid.sel; clip = { r, c, raw: grid.fx.querySelector('input').value, z: ws()[addrOf(r, c)]?.z }; navigator.clipboard?.writeText(clip.raw).catch(() => {}); toast('Celda copiada'); }
  async function pasteCell() {
    let raw = clip?.raw ?? null;
    try { const t = await navigator.clipboard.readText(); if (t && t !== clip?.raw) { clip = null; raw = t; } } catch { /* sin permiso: se usa la copia interna */ }
    if (raw == null) return;
    const { r, c } = grid.sel;
    const rows = raw.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    op(() => rows.forEach((line, i) => line.forEach((v, j) => {
      const cell = parseInput(clip && v.startsWith('=') ? moveRefs(v, r - clip.r, c - clip.c) : v);
      if (cell && clip?.z && cell.t === 'n') cell.z = clip.z;
      setCell(ws(), r + i, c + j, cell);
    })))();
  }
  /** Copia la celda de arriba (con sus fórmulas ajustadas) en la celda elegida. */
  function fillDown() {
    const { r, c } = grid.sel;
    if (!r) { toast('Elige una celda que tenga otra encima.'); return; }
    const up = ws()[addrOf(r - 1, c)];
    if (!up) return;
    const cell = up.f ? parseInput('=' + moveRefs(up.f, 1, 0)) : { ...up };
    if (up.z && cell) cell.z = up.z;
    setCell(ws(), r, c, cell);
    setTimeout(() => grid.select(r + 1, c));
  }
  async function numberFormat() {
    const { r, c } = grid.sel;
    const v = await formDialog({ title: 'Formato de número', fields: [
      { key: 'z', label: 'Mostrar como', type: 'select', value: '#,##0.00', options: [['General', 'General'], ['0', 'Entero: 1234'], ['#,##0.00', 'Con miles: 1,234.50'], ['#,##0.00 "€"', 'Euros: 1,234.50 €'], ['"$"#,##0.00', 'Dólares o pesos: $1,234.50'], ['0%', 'Porcentaje: 25%'], ['0.0%', 'Porcentaje con decimal: 25.5%'], ['dd/mm/yyyy', 'Fecha: 31/12/2026']].map(([value, label]) => ({ value, label })) },
      { key: 'col', label: 'Aplicar a toda la columna', type: 'checkbox', value: true }] });
    if (!v) return;
    op(() => { const s = ws(), last = sheetRange(s).e.r; for (let i = v.col ? 0 : r; i <= (v.col ? last : r); i++) { const cell = s[addrOf(i, c)]; if (cell && cell.t === 'n') { cell.z = v.z; delete cell.w; } } })();
  }

  async function sortDialog() {
    const col = grid.sel.c;
    const v = await formDialog({ title: `Ordenar por la columna ${numToCol(col)}`, fields: [
      { key: 'dir', label: 'Orden', type: 'seg', value: 'asc', options: [{ value: 'asc', label: 'A → Z / menor a mayor' }, { value: 'desc', label: 'Z → A / mayor a menor' }] },
      { key: 'header', label: 'La primera fila es encabezado', type: 'checkbox', value: true },
    ] });
    if (!v) return;
    op(() => sortSheet(ws(), col, v.dir === 'asc', v.header ? sheetRange(ws()).s.r + 1 : sheetRange(ws()).s.r))();
  }

  async function insertFunction() {
    const fns = [
      ['SUMA', 'Suma un rango', '=SUMA(A1:A10)'], ['PROMEDIO', 'Promedio', '=PROMEDIO(A1:A10)'], ['CONTAR', 'Cuenta números', '=CONTAR(A1:A10)'],
      ['MAX', 'Valor máximo', '=MAX(A1:A10)'], ['MIN', 'Valor mínimo', '=MIN(A1:A10)'], ['SI', 'Condición', '=SI(A1>10;"Alto";"Bajo")'],
      ['CONTAR.SI', 'Cuenta con condición', '=CONTAR.SI(A1:A10;">5")'], ['SUMAR.SI', 'Suma con condición', '=SUMAR.SI(A1:A10;">5")'],
      ['BUSCARV', 'Busca en una tabla', '=BUSCARV(A1;B1:C10;2;FALSO)'], ['REDONDEAR', 'Redondea', '=REDONDEAR(A1;2)'],
      ['CONCATENAR', 'Une textos', '=CONCATENAR(A1;" ";B1)'], ['HOY', 'Fecha de hoy', '=HOY()'],
    ];
    const v = await menuDialog('Insertar función', fns.map(([n, d, ex]) => ({ label: n, sub: `${d} · ${ex}`, value: ex })));
    if (!v) return;
    // Proponer el rango de la columna por encima de la celda seleccionada
    const { r, c } = grid.sel;
    let text = v;
    if (r > 0 && /A1:A10/.test(v)) text = v.replace('A1:A10', `${numToCol(c)}1:${numToCol(c)}${r}`);
    grid.select(r, c);
    const input = grid.fx.querySelector('input');
    input.value = text;
    input.focus();
  }

  async function sheetMenu() {
    const cur = wb.SheetNames[grid.sheetIdx];
    const v = await menuDialog('Hojas', [
      { label: 'Nueva hoja', icon: 'plus', value: 'add' },
      { label: `Cambiar nombre a "${cur}"`, icon: 'edit', value: 'rename' },
      { label: `Duplicar "${cur}"`, icon: 'copy', value: 'dup' },
      wb.SheetNames.length > 1 ? { label: `Eliminar "${cur}"`, icon: 'trash', value: 'del', danger: true } : null,
    ]);
    if (!v) return;
    const unique = (base) => { let n = base, i = 2; while (wb.SheetNames.includes(n)) n = `${base} ${i++}`; return n; };
    if (v === 'add') {
      pushUndo();
      const name = unique('Hoja' + (wb.SheetNames.length + 1));
      const s = XLSX.utils.aoa_to_sheet([[]]); s['!ref'] = 'A1:A1';
      XLSX.utils.book_append_sheet(wb, s, name);
      grid.sheetIdx = wb.SheetNames.length - 1;
    } else if (v === 'rename') {
      let name = await promptDialog({ title: 'Nombre de la hoja', value: cur });
      if (!name) return;
      name = name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim();
      if (!name || (name !== cur && wb.SheetNames.includes(name))) { toast('Ese nombre no es válido o ya existe.', 'err'); return; }
      pushUndo();
      wb.Sheets[name] = wb.Sheets[cur]; if (name !== cur) delete wb.Sheets[cur];
      wb.SheetNames[grid.sheetIdx] = name;
    } else if (v === 'dup') {
      pushUndo();
      const name = unique(cur + ' (copia)'.slice(0, 31));
      XLSX.utils.book_append_sheet(wb, JSON.parse(JSON.stringify(wb.Sheets[cur])), name.slice(0, 31));
      grid.sheetIdx = wb.SheetNames.length - 1;
    } else if (v === 'del') {
      if (!(await confirmDialog(`Se eliminará la hoja "${cur}" con todo su contenido.`, { title: 'Eliminar hoja', ok: 'Eliminar', danger: true }))) return;
      pushUndo();
      delete wb.Sheets[cur];
      wb.SheetNames.splice(grid.sheetIdx, 1);
      grid.sheetIdx = Math.max(0, grid.sheetIdx - 1);
    }
    if (wb.Workbook?.Sheets) wb.Workbook.Sheets = wb.SheetNames.map((n) => ({ name: n }));
    markDirty();
    grid.render();
  }

  async function saveMenu() {
    const v = await menuDialog('Guardar como', [
      { label: 'Excel (.xlsx)', sub: 'Con fórmulas y todas las hojas', icon: 'sheet', value: 'xlsx' },
      { label: 'OpenDocument (.ods)', sub: 'Para LibreOffice', icon: 'sheet', value: 'ods' },
      { label: 'CSV (hoja actual)', sub: 'Texto separado por comas', icon: 'text', value: 'csv' },
      { label: 'PDF', sub: 'Tablas listas para imprimir', icon: 'file', value: 'pdf' },
    ]);
    if (!v) return;
    const prog = progress('Guardando', 'Generando archivo…');
    try {
      await tick();
      let blob;
      if (v === 'xlsx' || v === 'ods') blob = new Blob([await writeWorkbook(wb, v)]);
      else if (v === 'csv') blob = new Blob(['﻿' + XLSX.utils.sheet_to_csv(ws())], { type: 'text/csv' });
      else { const { workbookToPdf } = await import('../convert/sheet-out.js'); blob = await workbookToPdf(wb, {}); }
      prog.close();
      dirty = false;
      if (isNew) clearDraft('sheet');
      await deliver(blob, `${docName}.${v}`, { openFile });
    } catch (e) { prog.close(); toastError(e, 'No se pudo guardar'); }
  }

  let draftTimer = 0;
  function markDirty() {
    dirty = true;
    if (isNew) {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => { try { saveDraft('sheet', { name: docName, data: XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }) }); } catch { /* sin espacio */ } }, 1500);
    }
  }
  screen.canClose = async () => !dirty || confirmDialog('Hay cambios sin guardar. Si sales ahora se perderán.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => clearTimeout(draftTimer);

  if (isNew && !dirty) setTimeout(() => modal({ title: 'Consejo', body: 'Toca una celda para elegirla y vuelve a tocarla para escribir. Las fórmulas empiezan con = y aceptan nombres en español, por ejemplo =SUMA(A1:A5).', actions: [{ label: 'Entendido', value: null, primary: true }] }), 250);
  return screen;
}
