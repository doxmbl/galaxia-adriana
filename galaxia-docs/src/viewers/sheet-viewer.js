// Visor de Excel / CSV / ODS con pestañas de hojas y barra de contenido de celda.
import { loadWorkbook, sheetRange } from '../lib/sheet.js';
import { createGrid } from '../lib/sheet-grid.js';
import { h } from '../ui.js';
import { gridZoom } from '../lib/sheet-grid.js';
import { sheetSearch } from '../lib/sheet-search.js';

export async function mount(screen, file, kind) {
  const wb = await loadWorkbook(file, kind);
  const grid = createGrid({ wb, editable: false });
  screen.el.insertBefore(grid.fx, screen.body);
  screen.body.append(grid.wrap);
  screen.body.style.overflow = 'hidden';
  screen.el.append(grid.tabs);
  const z = gridZoom(grid);
  const stats = h('span', { class: 'small grow stats' });
  grid.onStats = (t) => { stats.textContent = t; };
  screen.el.append(h('div', { class: 'toolbar bottom tight' }, stats, z.node));
  grid.render();
  const find = sheetSearch(screen, grid, wb);
  screen.keys = [...find.keys, ...z.keys];
  return {
    search: find.open,
    info: () => [['Hojas', wb.SheetNames.length], ...wb.SheetNames.slice(0, 8).map((n) => { const r = sheetRange(wb.Sheets[n]); return [n, `${r.e.r + 1} filas × ${r.e.c + 1} columnas`]; })],
  };
}
