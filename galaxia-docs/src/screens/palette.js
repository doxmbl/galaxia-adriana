// Búsqueda rápida: herramientas, acciones y archivos recientes desde un solo cuadro.
import { h, modal, formatBytes } from '../ui.js';
import { icon } from '../icons.js';
import { badgeForFile } from '../formats.js';
import { searchTools, plain } from '../tools/catalog.js';
import { listRecent } from '../store.js';

export function openPalette({ actions, openTool, openRecent }) {
  const input = h('input', { class: 'input', type: 'search', placeholder: 'Firmar, unir, factura.pdf…', enterkeyhint: 'go', autocomplete: 'off', 'aria-label': 'Buscar herramienta o archivo' });
  const list = h('div', { class: 'list palette-list' });
  let recents = [], rows = [], cur = 0, closeFn = () => {};
  const ico = (name, color, dark) => h('span', { class: 'tool-ico sm' + (dark ? ' dark-ink' : ''), style: { '--c': color }, html: icon(name) });

  function render() {
    const q = plain(input.value.trim());
    const words = q.split(/\s+/).filter(Boolean);
    const hit = (s) => words.every((w) => plain(s).includes(w));
    rows = [];
    const files = recents.filter((r) => hit(r.name)).slice(0, q ? 6 : 3);
    const acts = q ? actions.filter((a) => hit(a.label + ' ' + (a.words || ''))) : actions.slice(0, 1);
    for (const a of acts) rows.push({ node: ico(a.icon, a.color || 'var(--ink)'), title: a.label, sub: a.sub, run: a.run, group: 'Acciones' });
    for (const t of searchTools(q).slice(0, q ? 14 : 6)) rows.push({ node: ico(t.icon, t.color, t.dark), title: t.title, sub: t.sub, run: () => openTool(t.id), group: 'Herramientas' });
    for (const f of files) rows.push({ node: badgeForFile(f.name, f.kind), title: f.name, sub: formatBytes(f.size), run: () => openRecent(f.id), group: 'Archivos recientes' });
    cur = 0;
    list.innerHTML = '';
    let g = '';
    rows.forEach((r, i) => {
      if (r.group !== g) { g = r.group; list.append(h('div', { class: 'list-head' }, g)); }
      r.el = h('button', { class: 'item', type: 'button', onclick: () => go(i) }, r.node, h('span', { class: 'meta' }, h('span', { class: 'name', style: { display: 'block' } }, r.title), h('span', { class: 'sub', style: { display: 'block' } }, r.sub)));
      list.append(r.el);
    });
    if (!rows.length) list.append(h('div', { class: 'empty' }, `No hay nada con «${input.value.trim()}». Prueba con «firmar», «unir» o «PDF a Word».`));
    paint();
  }
  const paint = () => rows.forEach((r, i) => r.el.classList.toggle('active', i === cur));
  function go(i) { const r = rows[i]; if (!r) return; closeFn(); r.run(); }
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % Math.max(1, rows.length); paint(); rows[cur]?.el.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); go(cur); }
  });
  listRecent().then((r) => { recents = r; render(); });
  return modal({ body: h('div', {}, input, list), cls: 'palette', onOpen: (_, close) => { closeFn = close; render(); input.focus(); } });
}
