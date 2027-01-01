// Pestaña de herramientas: buscador, lista por grupos y estrella para añadir a los atajos de Inicio.
import { h, toast } from '../ui.js';
import { icon } from '../icons.js';
import { GROUPS, searchTools } from '../tools/catalog.js';
import { getPref, setPref } from '../lib/prefs.js';

export function toggleFav(id) {
  const favs = getPref('favs');
  const on = !favs.includes(id);
  setPref('favs', on ? [...favs, id] : favs.filter((x) => x !== id));
  return on;
}

/** Fila de herramienta con estrella. onOpen se omite cuando solo se eligen atajos. */
export function toolRow(t, { onOpen, onFav }) {
  const fav = h('button', { class: 'icon-btn fav', type: 'button', html: icon('star') });
  const paint = () => { const on = getPref('favs').includes(t.id); fav.classList.toggle('is-fav', on); fav.setAttribute('aria-pressed', String(on)); fav.setAttribute('aria-label', `${on ? 'Quitar' : 'Añadir'} ${t.title} ${on ? 'de' : 'a'} tus atajos`); };
  const flip = () => { const on = toggleFav(t.id); paint(); onFav?.(on, t); };
  fav.addEventListener('click', flip);
  paint();
  return h('div', { class: 'tool-row' },
    h('button', { class: 'item', type: 'button', onclick: () => (onOpen ? onOpen(t.id) : flip()) },
      h('span', { class: 'tool-ico' + (t.dark ? ' dark-ink' : ''), style: { '--c': t.color }, html: icon(t.icon) }),
      h('span', { class: 'meta' }, h('span', { class: 'name', style: { display: 'block' } }, t.title), h('span', { class: 'sub', style: { display: 'block', whiteSpace: 'normal' } }, t.sub))),
    fav);
}

export function renderToolsTab(main, { openTool }) {
  const input = h('input', { class: 'input search-input', type: 'search', placeholder: 'Buscar herramienta', 'aria-label': 'Buscar herramienta', autocomplete: 'off' });
  const box = h('div');
  const opts = { onOpen: openTool, onFav: (on, t) => toast(on ? `«${t.short}» está en tus atajos de Inicio` : `«${t.short}» ya no está en tus atajos`) };
  function render() {
    box.innerHTML = '';
    const q = input.value.trim();
    if (q) {
      const found = searchTools(q);
      box.append(h('div', { class: 'list', style: { marginTop: '14px' } }, found.map((t) => toolRow(t, opts))));
      if (!found.length) box.append(h('div', { class: 'empty', style: { marginTop: '14px' } }, `No hay ninguna herramienta con «${q}».`));
      return;
    }
    for (const g of GROUPS) box.append(h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', {}, g.title)), h('div', { class: 'list cols' }, g.items.map((t) => toolRow(t, opts)))));
  }
  input.addEventListener('input', render);
  main.append(h('div', { class: 'wrap' }, h('h1', {}, 'Herramientas'), h('p', { class: 'lead' }, 'Marca la estrella para tenerla en los atajos de Inicio.'), h('div', { class: 'search-box' }, h('span', { html: icon('search') }), input), box));
  render();
}
