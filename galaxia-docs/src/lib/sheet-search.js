// Buscar en todas las hojas de un libro.
import { h, iconBtn } from '../ui.js';
import { displayValue } from './sheet.js';

const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function sheetSearch(screen, grid, wb) {
  const input = h('input', { class: 'input', type: 'search', placeholder: 'Buscar en el libro', enterkeyhint: 'search', 'aria-label': 'Buscar en el libro' });
  const info = h('span', { class: 'small', style: { whiteSpace: 'nowrap' }, 'aria-live': 'polite' });
  const bar = h('div', { class: 'searchbar', hidden: true }, input, info, iconBtn('up', 'Resultado anterior', () => step(-1)), iconBtn('down', 'Resultado siguiente', () => step(1)), iconBtn('close', 'Cerrar búsqueda', () => close()));
  screen.el.insertBefore(bar, screen.body);
  let found = [], idx = -1, last = null;
  function run() {
    last = input.value.trim(); found = []; idx = -1;
    const q = plain(last);
    if (q) wb.SheetNames.forEach((name, s) => {
      for (const [a, cell] of Object.entries(wb.Sheets[name])) {
        if (a[0] === '!' || !plain(displayValue(cell)).includes(q)) continue;
        const m = /^([A-Z]+)(\d+)$/.exec(a); if (!m) continue;
        found.push({ s, r: +m[2] - 1, c: [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 });
      }
    });
    found.sort((a, b) => a.s - b.s || a.r - b.r || a.c - b.c);
    if (!found.length) { info.textContent = q ? 'Sin resultados' : ''; return; }
    step(1);
  }
  function step(d) {
    if (!found.length) return;
    idx = (idx + d + found.length) % found.length;
    info.textContent = `${idx + 1} de ${found.length}`;
    const f = found[idx];
    if (grid.sheetIdx !== f.s) { grid.sheetIdx = f.s; grid.ensureRow(f.r); grid.render(); } else if (grid.ensureRow(f.r)) grid.render();
    grid.select(f.r, f.c);
  }
  function close() { bar.hidden = true; info.textContent = ''; }
  const open = () => { bar.hidden = false; input.focus(); input.select(); };
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 220); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); if (input.value.trim() === last && found.length) step(e.shiftKey ? -1 : 1); else run(); } });
  return { open, close, keys: [{ keys: 'escape', hidden: true, typing: true, when: () => !bar.hidden, run: close }, { keys: 'mod+f', label: 'Buscar', group: 'Hoja', typing: true, run: open }] };
}
