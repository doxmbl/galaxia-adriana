// Visor de Word con el diseño de las páginas: zoom, búsqueda y lectura en voz alta.
import { h } from '../ui.js';
import { renderDocx } from '../lib/docx-render.js';
import { attachZoom, keepAnchor, zoomControl } from '../lib/zoom.js';
import { domSearch } from '../lib/dom-search.js';
import { canSpeak, startReading } from '../lib/speech.js';

export async function mount(screen, file) {
  const stage = h('div', { class: 'doc-stage' });
  const zoomBox = h('div', { class: 'doc-zoom' });
  stage.append(zoomBox);
  screen.body.append(stage);
  const { pages, root } = await renderDocx(file, zoomBox);

  let zoom = 1;
  const MIN = 0.5, MAX = 5;
  const ind = h('span', { class: 'page-ind' });
  const natural = Math.max(...pages.map((p) => p.offsetWidth), 300);
  const fit = () => Math.min(1, (screen.body.clientWidth - 16) / natural);
  const apply = () => { zoomBox.style.zoom = fit() * zoom; zctl.update(); };
  const setZoom = (z, anchor) => { z = Math.max(MIN, Math.min(MAX, z)); keepAnchor(screen.body, pages, anchor, () => { zoom = z; apply(); }); };
  const zctl = zoomControl({ get: () => zoom, set: setZoom, min: MIN, max: MAX, fits: [{ label: 'Ajustar al ancho', value: () => 1 }] });
  attachZoom({ scroller: screen.body, content: stage, get: () => zoom, set: setZoom, min: MIN, max: MAX, doubleTap: 2.2 });
  screen.el.append(h('div', { class: 'toolbar bottom' }, ind, h('span', { class: 'grow' }), zctl.node));
  const current = () => { const r = screen.body.getBoundingClientRect(), y = r.top + r.height / 3; return Math.max(0, pages.findIndex((p) => p.getBoundingClientRect().bottom > y)); };
  const onScroll = () => { ind.textContent = `${current() + 1} / ${pages.length}`; };
  const goTo = (i) => { const p = pages[Math.max(0, Math.min(pages.length - 1, i))]; screen.body.scrollTop += p.getBoundingClientRect().top - screen.body.getBoundingClientRect().top - 8; };
  screen.body.addEventListener('scroll', onScroll, { passive: true });
  apply(); onScroll();
  const ro = new ResizeObserver(apply); ro.observe(screen.body);
  const find = domSearch(screen, root);
  screen.onClose = () => { ro.disconnect(); find.close(); screen.reader?.stop(); };
  screen.keys = [...find.keys,
    { keys: ['arrowright', 'pagedown'], label: 'Página siguiente', group: 'Leer', run: () => goTo(current() + 1) }, { keys: ['arrowleft', 'pageup'], label: 'Página anterior', group: 'Leer', run: () => goTo(current() - 1) },
    ...zctl.keys];
  return {
    search: find.open,
    menu: [canSpeak() ? { label: 'Leer en voz alta', sub: 'Desde la página actual', icon: 'speaker', run: () => startReading(screen, { from: current(), next: async (i) => (i < pages.length ? { text: pages[i].innerText, label: `Leyendo la página ${i + 1} de ${pages.length}` } : null), onPart: goTo }) } : null],
    info: () => [['Páginas (aprox.)', pages.length], ['Palabras', (root.innerText.match(/\S+/g) || []).length]],
  };
}
