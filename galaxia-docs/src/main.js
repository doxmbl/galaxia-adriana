import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import '@fontsource/figtree/latin-800.css';
import './styles.css';
import { h, toast, toastError, pickFiles, formatBytes, formatDate, menuDialog, confirmDialog, UserError } from './ui.js';
import { icon } from './icons.js';
import { ACCEPT_ALL, KINDS, badge, badgeForFile, detectKind } from './formats.js';
import { listRecent, getRecent, addRecent, removeRecent, clearRecent } from './store.js';
import { initNavigation, screenCount } from './nav.js';
import { warmUpPlatform, isNative } from './save.js';

const app = document.getElementById('app');
const TABS = [
  { id: 'inicio', label: 'Inicio', icon: 'home' },
  { id: 'convertir', label: 'Convertir', icon: 'convert' },
  { id: 'herramientas', label: 'Herramientas', icon: 'tools' },
];
let currentTab = 'inicio';
const main = h('main', { class: 'main', id: 'main' });
const tabBar = h('nav', { class: 'tabs', 'aria-label': 'Secciones' });

/* ---------- Abrir archivos ---------- */
export async function openFile(file, opts = {}) {
  try {
    const kind = opts.kind || await detectKind(file);
    if (kind === 'legacy-doc' || kind === 'legacy-ppt') {
      throw new UserError(`El formato antiguo .${kind.slice(7)} (Office 97-2003) no se puede leer en el teléfono. Guárdalo como .${kind === 'legacy-doc' ? 'docx' : 'pptx'} desde Office y vuelve a abrirlo.`);
    }
    if (!kind) throw new UserError('No se reconoce el tipo de archivo "' + file.name + '".');
    if (!opts.skipRecent) addRecent(file, kind).then(() => { if (currentTab === 'inicio') renderRecent(); });
    const { openViewer } = await import('./viewers/index.js');
    await openViewer(file, kind, { openFile, openConverter, openTool });
  } catch (e) { toastError(e, 'No se pudo abrir el archivo'); }
}

export async function openConverter(file, target) {
  const { openConvertScreen } = await import('./screens/convert.js');
  openConvertScreen({ file, target, openFile });
}

export async function openTool(id, file) {
  try {
    const { runTool } = await import('./tools/index.js');
    await runTool(id, { file, openFile, openConverter });
  } catch (e) { toastError(e); }
}

async function chooseAndOpen() {
  const [file] = await pickFiles({ accept: ACCEPT_ALL });
  if (file) openFile(file);
}

/* ---------- Pestañas ---------- */
function renderTabs() {
  tabBar.innerHTML = '';
  for (const t of TABS) {
    tabBar.append(h('button', { type: 'button', 'aria-current': t.id === currentTab ? 'page' : null, onclick: () => go(t.id), html: icon(t.icon) + `<span>${t.label}</span>` }));
  }
}

function go(tab, { replace = false } = {}) {
  if (!TABS.some((t) => t.id === tab)) tab = 'inicio';
  currentTab = tab;
  const hash = '#' + tab;
  if (location.hash !== hash) {
    try { replace ? history.replaceState(history.state, '', hash) : history.replaceState(history.state, '', hash); } catch { /* marco sin historial */ }
  }
  renderTabs();
  main.scrollTop = 0;
  main.innerHTML = '';
  if (tab === 'inicio') renderHome();
  else if (tab === 'convertir') import('./screens/convert.js').then((m) => m.renderConvertTab(main, { openFile, openConverter })).catch(toastError);
  else import('./screens/tools.js').then((m) => m.renderToolsTab(main, { openTool })).catch(toastError);
}

/* ---------- Inicio ---------- */
const recentBox = h('div', { class: 'list' });

function renderHome() {
  const zone = h('section', { class: 'open-zone', 'aria-label': 'Abrir un archivo' },
    h('svg', { class: 'lines', viewBox: '0 0 210 120', 'aria-hidden': 'true', html:
      '<path d="M210 22H120l-24 24H60" stroke="#e6261f" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M210 46h-56l-24 24H86" stroke="#0a5cff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M210 70h-40l-24 24h-30" stroke="#00a05a" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M210 94h-26" stroke="#ffb400" stroke-width="9" fill="none" stroke-linecap="round"/>' +
      '<circle cx="60" cy="46" r="8" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="116" cy="94" r="8" fill="#fff" stroke="#111" stroke-width="4"/>' }),
    h('div', { class: 'title' }, 'Abre cualquier documento'),
    h('p', {}, 'PDF, Word, Excel, PowerPoint, CSV, imágenes y texto. Tus archivos no salen del teléfono.'),
    h('div', { class: 'fmt-row' }, ['pdf', 'docx', 'xlsx', 'pptx', 'csv', 'image', 'txt'].map((k) => badge(k))),
    h('button', { class: 'btn primary block', type: 'button', onclick: chooseAndOpen, html: icon('open') + '<span>Abrir archivo</span>' }),
  );
  // Arrastrar y soltar (tabletas y computadoras)
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (f) openFile(f); });

  const tool = (id, title, sub, ic, color, darkInk) => h('button', { class: 'tile', type: 'button', onclick: () => (id === 'convert' ? go('convertir') : openTool(id)) },
    h('span', { class: 'tool-ico' + (darkInk ? ' dark-ink' : ''), style: { '--c': color }, html: icon(ic) }), h('span', {}, title, h('small', {}, sub)));

  main.append(h('div', { class: 'wrap' },
    h('div', { class: 'brand' }, h('img', { src: 'icon.svg', alt: '' }), 'Galaxia Docs'),
    h('h1', { style: { marginTop: '18px' } }, 'Tus documentos'),
    zone,
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Crear nuevo')),
      h('div', { class: 'grid2' },
        h('button', { class: 'tile', type: 'button', onclick: () => openTool('new-docx') }, badge('docx'), h('span', {}, 'Documento', h('small', {}, 'Word en blanco'))),
        h('button', { class: 'tile', type: 'button', onclick: () => openTool('new-xlsx') }, badge('xlsx'), h('span', {}, 'Hoja de cálculo', h('small', {}, 'Excel con fórmulas'))),
      )),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Herramientas'), h('button', { class: 'link', type: 'button', onclick: () => go('herramientas') }, 'Ver todas')),
      h('div', { class: 'grid3' },
        tool('convert', 'Convertir', 'PDF ⇄ Word, Excel…', 'convert', '#6b5bd6'),
        tool('pdf-merge', 'Unir PDF', 'Varios en uno', 'merge', 'var(--c-pdf)'),
        tool('pdf-annotate', 'Firmar y anotar', 'Texto, dibujo, firma', 'signature', 'var(--c-word)'),
        tool('pdf-organize', 'Organizar páginas', 'Girar, borrar, mover', 'pages', 'var(--c-excel)'),
        tool('images-to-pdf', 'Imágenes a PDF', 'Fotos y escaneos', 'image', 'var(--c-img)'),
        tool('pdf-split', 'Dividir PDF', 'Por rangos o páginas', 'split', 'var(--c-ppt)', true),
      )),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Recientes'), h('button', { class: 'link', type: 'button', onclick: async () => {
        if (await confirmDialog('Se borrará la lista de archivos recientes guardada en este teléfono.', { title: 'Vaciar recientes', ok: 'Vaciar', danger: true })) { await clearRecent(); renderRecent(); }
      } }, 'Vaciar')),
      recentBox),
  ));
  renderRecent();
}

async function renderRecent() {
  const items = await listRecent();
  recentBox.innerHTML = '';
  if (!items.length) {
    recentBox.append(h('div', { class: 'empty' }, 'Los archivos que abras aparecerán aquí para volver a ellos rápido.'));
    return;
  }
  for (const it of items) {
    const row = h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '0' } },
      h('button', { class: 'item', type: 'button', onclick: async () => {
        const rec = await getRecent(it.id);
        if (!rec?.blob) { toast('Este archivo era demasiado grande para guardar una copia. Ábrelo de nuevo.', 'err'); return; }
        openFile(new File([rec.blob], rec.name, { type: rec.type }), { kind: rec.kind, skipRecent: true });
      } }, badgeForFile(it.name, it.kind), h('span', { class: 'meta' }, h('span', { class: 'name' }, it.name), h('span', { class: 'sub', style: { display: 'block' } }, `${KINDS[it.kind]?.label || ''} · ${formatBytes(it.size)} · ${formatDate(it.date)}`))),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Opciones de ' + it.name, html: icon('more'), onclick: async () => {
        const v = await menuDialog(it.name, [
          { label: 'Abrir', icon: 'eye', value: 'open' },
          { label: 'Convertir', icon: 'convert', value: 'convert' },
          { label: 'Quitar de recientes', icon: 'trash', value: 'remove', danger: true },
        ]);
        if (!v) return;
        if (v === 'remove') { await removeRecent(it.id); renderRecent(); return; }
        const rec = await getRecent(it.id);
        if (!rec?.blob) { toast('No hay copia guardada de este archivo.', 'err'); return; }
        const f = new File([rec.blob], rec.name, { type: rec.type });
        if (v === 'open') openFile(f, { kind: rec.kind, skipRecent: true });
        else openConverter(f);
      } }),
    );
    recentBox.append(row);
  }
}

/* ---------- Arranque ---------- */
function boot() {
  app.append(main, tabBar);
  app.hidden = false;
  document.getElementById('boot')?.remove();
  initNavigation({ onBackAtRoot: () => { if (currentTab !== 'inicio') { go('inicio'); return true; } return false; } });
  window.addEventListener('hashchange', () => {
    const t = location.hash.slice(1);
    if (TABS.some((x) => x.id === t) && t !== currentTab && !screenCount()) go(t);
  });
  go(location.hash.slice(1) || 'inicio', { replace: true });
  warmUpPlatform();

  // Abrir archivos enviados desde el sistema (PWA instalada con "Abrir con")
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (params) => {
      for (const handle of params.files || []) { try { openFile(await handle.getFile()); } catch { /* nada */ } }
    });
  }
  // App Android: documentos recibidos con "Abrir con…"
  if (isNative()) import('./native-open.js').then((m) => m.initNativeOpen(openFile)).catch(() => {});
  // Modo sin conexión (solo navegador, no dentro de un marco ni de la app Android)
  let framed = false; try { framed = window.top !== window.self; } catch { framed = true; }
  if ('serviceWorker' in navigator && !isNative() && !framed && import.meta.env.PROD && /^https:|localhost/.test(location.href)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
boot();
