// Visor de Word: muestra las páginas tal como se ven en Office, ajustadas al ancho del teléfono.
import { h, iconBtn } from '../ui.js';
import { renderDocx } from '../lib/docx-render.js';

export async function mount(screen, file) {
  const stage = h('div', { class: 'doc-stage' });
  const zoomBox = h('div', { class: 'doc-zoom' });
  stage.append(zoomBox);
  screen.body.append(stage);
  const { pages, root } = await renderDocx(file, zoomBox);

  let userZoom = 1;
  const zoomLbl = h('span', { class: 'page-ind' }, '100%');
  const toolbar = h('div', { class: 'toolbar' },
    h('span', { class: 'page-ind' }, `${pages.length} ${pages.length === 1 ? 'página' : 'páginas'}`),
    h('span', { class: 'sep' }),
    iconBtn('zoomOut', 'Alejar', () => setZoom(userZoom / 1.25)),
    zoomLbl,
    iconBtn('zoomIn', 'Acercar', () => setZoom(userZoom * 1.25)),
    iconBtn('fit', 'Ajustar al ancho', () => setZoom(1)),
  );
  screen.el.insertBefore(toolbar, screen.body);

  const pageWidth = () => Math.max(...pages.map((p) => p.offsetWidth), 300);
  function apply() {
    const fit = Math.min(1, (screen.body.clientWidth - 16) / pageWidth());
    const z = fit * userZoom;
    zoomBox.style.zoom = z;
    zoomLbl.textContent = Math.round(userZoom * 100) + '%';
  }
  function setZoom(z) { userZoom = Math.max(0.5, Math.min(4, z)); apply(); }
  apply();
  const ro = new ResizeObserver(apply);
  ro.observe(screen.body);
  screen.onClose = () => ro.disconnect();

  return {
    info: () => [['Páginas (aprox.)', pages.length], ['Palabras', (root.innerText.match(/\S+/g) || []).length]],
  };
}
