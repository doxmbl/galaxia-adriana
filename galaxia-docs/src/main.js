import { illo } from './lib/illo.js';
import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import '@fontsource/figtree/latin-800.css';
import './styles.css';
import { h, toast, toastError, pickFiles, formatBytes, formatDate, menuDialog, modal, iconBtn, UserError } from './ui.js';
import { icon } from './icons.js';
import { ACCEPT_ALL, KINDS, acceptFor, badge, badgeForFile, detectKind } from './formats.js';
import { listRecent, getRecent, addRecent, removeRecent, updateRecent } from './store.js';
import { initNavigation, screenCount } from './nav.js';
import { getPref, setPref, applyTheme, getPosition } from './lib/prefs.js';
import { showShortcutHelp } from './lib/shortcuts.js';
import { toolById, GROUPS } from './tools/catalog.js';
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
  if (id === 'convert' && !file) { go('convertir'); return; }
  try {
    const { runTool } = await import('./tools/index.js');
    await runTool(id, { file, openFile, openConverter });
  } catch (e) { toastError(e); }
}

async function chooseAndOpen(kind) {
  const [file] = await pickFiles({ accept: kind ? acceptFor(...[].concat(kind)) : ACCEPT_ALL });
  if (file) openFile(file);
}

async function openRecent(id) {
  const rec = await getRecent(id);
  if (!rec?.blob) { toast('Este archivo era demasiado grande para guardar una copia. Ábrelo de nuevo.', 'err'); return; }
  updateRecent(id, { date: Date.now() });
  openFile(new File([rec.blob], rec.name, { type: rec.type }), { kind: rec.kind, skipRecent: true });
}

/* ---------- Búsqueda rápida y ajustes ---------- */
const ACTIONS = [
  { label: 'Abrir archivo', sub: 'PDF, Word, Excel, PowerPoint, imágenes…', icon: 'open', color: '#111318', words: 'documento', run: () => chooseAndOpen() },
  { label: 'Ajustes', sub: 'Tema, tamaño de página y privacidad', icon: 'gear', color: 'var(--c-txt)', words: 'oscuro claro tema configuracion', run: () => openSettings() },
  { label: 'Cambiar entre claro y oscuro', sub: 'Aspecto de la app', icon: 'moon', color: 'var(--c-conv)', words: 'tema noche', run: () => flipTheme() },
  { label: 'Atajos de teclado', sub: 'Lista de combinaciones', icon: 'keyboard', color: 'var(--c-txt)', words: 'teclas', run: () => showShortcutHelp() },
];
async function openPalette() { (await import('./screens/palette.js')).openPalette({ actions: ACTIONS, openTool, openRecent }); }
async function openSettings() { (await import('./screens/settings.js')).openSettings({ openTool, onChange: () => { if (currentTab === 'inicio') go('inicio'); } }); }
function flipTheme() {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  setPref('theme', dark ? 'light' : 'dark');
  applyTheme();
}

const ROOT_KEYS = [
  { keys: 'mod+o', label: 'Abrir un archivo', run: () => chooseAndOpen(), typing: true },
  { keys: ['mod+k', '/'], show: 'Ctrl K', label: 'Buscar herramienta o archivo', run: openPalette },
  { keys: '1', label: 'Inicio', run: () => go('inicio') },
  { keys: '2', label: 'Convertir', run: () => go('convertir') },
  { keys: '3', label: 'Herramientas', run: () => go('herramientas') },
  { keys: 'f', label: 'Firmar un PDF', run: () => openTool('pdf-sign') },
  { keys: 'e', label: 'Escanear a PDF', run: () => openTool('scan') },
  { keys: 'u', label: 'Unir PDF', run: () => openTool('pdf-merge') },
  { keys: 'd', label: 'Documento nuevo', run: () => openTool('new-docx') },
  { keys: 'h', label: 'Hoja de cálculo nueva', run: () => openTool('new-xlsx') },
  { keys: 't', label: 'Cambiar entre claro y oscuro', run: flipTheme },
];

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
const recentBox = h('div', { class: 'recents' });
let recentFilter = 'all';

// El mapa: cada formato es una línea que llega al mismo andén, el botón de abrir.
const LINES = [
  { kind: 'pdf', label: 'PDF', color: '#e6261f' },
  { kind: 'docx', label: 'Word', color: '#2f74ff' },
  { kind: ['xlsx', 'csv'], label: 'Excel', color: '#00a05a' },
  { kind: 'pptx', label: 'PowerPoint', color: '#ffb400' },
  { kind: 'image', label: 'Imagen', color: '#00b3c4' },
];
function metroMap() {
  const ROW = 38, W = 9, GAP = 15, bend = 20;
  const height = ROW * LINES.length + 22;
  const svg = h('svg', { 'aria-hidden': 'true' });
  const rows = LINES.map((l, i) => h('button', { type: 'button', class: 'line', style: { top: i * ROW + 'px', height: ROW + 'px' }, 'aria-label': 'Abrir ' + l.label, onclick: () => chooseAndOpen(l.kind) }, h('span', {}, l.label)));
  const box = h('div', { class: 'map', style: { height: height + 'px' } }, svg, rows);
  let done = false;
  const draw = () => {
    const w = box.clientWidth;
    if (!w) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
    svg.setAttribute('class', done ? 'still' : '');
    done = true;
    svg.innerHTML = LINES.map((l, i) => {
      const y = i * ROW + 26, x = w - 34 - i * GAP;
      return `<path pathLength="1" style="animation-delay:${i * 70}ms" d="M-40 ${y}H${x - bend}l${bend} ${bend}V${height + 10}" stroke="${l.color}" stroke-width="${W}"/>`;
    }).join('') + LINES.map((l, i) => `<circle cx="13" cy="${i * ROW + 26}" r="7.5"/>`).join('');
  };
  new ResizeObserver(draw).observe(box);
  return box;
}

function favTiles() {
  const box = h('div', { class: 'favs' });
  const tiles = getPref('favs').map(toolById).filter(Boolean);
  for (const t of tiles) box.append(h('button', { type: 'button', class: 'fav-tile', onclick: () => openTool(t.id), oncontextmenu: (e) => { e.preventDefault(); editFavs(); } },
    h('span', { class: 'tool-ico' + (t.dark ? ' dark-ink' : ''), style: { '--c': t.color }, html: icon(t.icon) }), h('span', {}, t.short)));
  box.append(h('button', { type: 'button', class: 'fav-tile more', onclick: editFavs }, h('span', { class: 'tool-ico', html: icon('plus') }), h('span', {}, tiles.length ? 'Editar' : 'Añadir')));
  return box;
}

async function editFavs() {
  const { toolRow } = await import('./screens/tools.js');
  await modal({ title: 'Tus atajos', noFocus: true, actions: [{ label: 'Listo', value: null, primary: true }],
    body: h('div', {}, h('p', { class: 'small', style: { marginTop: 0 } }, 'Toca una herramienta para ponerla o quitarla de Inicio.'), GROUPS.map((g) => h('section', {}, h('div', { class: 'list-head' }, g.title), g.items.map((t) => toolRow(t, {}))))) });
  if (currentTab === 'inicio') document.querySelector('.favs')?.replaceWith(favTiles());
}

function renderHome() {
  const hero = h('header', { class: 'hero' }, h('div', { class: 'hero-in' },
    h('div', { class: 'brand' }, h('img', { src: 'icon.svg', alt: '' }), h('span', { class: 'grow' }, 'Docs Propio'),
      iconBtn('search', 'Buscar herramienta o archivo', openPalette), iconBtn('gear', 'Ajustes', openSettings)),
    h('h1', {}, 'Abre cualquier documento'),
    metroMap(),
    h('button', { class: 'btn open-btn', type: 'button', onclick: () => chooseAndOpen(), html: icon('open') + '<span>Abrir archivo</span>' })));
  // Arrastrar y soltar (tabletas y computadoras)
  hero.addEventListener('dragover', (e) => { e.preventDefault(); hero.classList.add('drag'); });
  hero.addEventListener('dragleave', () => hero.classList.remove('drag'));
  hero.addEventListener('drop', (e) => { e.preventDefault(); hero.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (f) openFile(f); });

  const create = (id, node, title, sub) => h('button', { class: 'tile', type: 'button', onclick: () => openTool(id) }, node, h('span', {}, title, h('small', {}, sub)));
  main.append(hero, h('div', { class: 'wrap home' },
    h('section', { class: 'section first' }, h('div', { class: 'section-head' }, h('h2', {}, 'Tus atajos'), h('button', { class: 'link', type: 'button', onclick: () => go('herramientas') }, 'Ver todo')), favTiles()),
    h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', {}, 'Recientes')), recentBox),
    h('section', { class: 'section' }, h('h2', { style: { marginBottom: '12px' } }, 'Crear'),
      h('div', { class: 'grid-create' },
        create('new-docx', badge('docx'), 'Documento', 'En blanco'),
        create('new-xlsx', badge('xlsx'), 'Hoja', 'Con fórmulas'),
        create('templates', h('span', { class: 'badge dark-ink', style: { '--c': 'var(--c-ppt)' }, html: icon('template') }), 'Plantillas', 'Carta, factura…'))),
  ));
  renderRecent();
}

async function recentMenu(it) {
  const v = await menuDialog(it.name, [
    { label: 'Abrir', icon: 'eye', value: 'open' },
    { label: it.pin ? 'Dejar de fijar' : 'Fijar arriba', icon: 'pin', value: 'pin' },
    it.kind === 'pdf' ? { label: 'Firmar', icon: 'signature', value: 'sign' } : null,
    { label: 'Convertir', icon: 'convert', value: 'convert' },
    { label: 'Quitar de recientes', icon: 'trash', value: 'remove', danger: true },
  ]);
  if (!v) return;
  if (v === 'remove') { await removeRecent(it.id); renderRecent(); return; }
  if (v === 'pin') { await updateRecent(it.id, { pin: !it.pin }); renderRecent(); return; }
  if (v === 'open') { openRecent(it.id); return; }
  const rec = await getRecent(it.id);
  if (!rec?.blob) { toast('No hay copia guardada de este archivo.', 'err'); return; }
  const f = new File([rec.blob], rec.name, { type: rec.type });
  if (v === 'sign') openTool('pdf-sign', f); else openConverter(f);
}

async function renderRecent() {
  const items = await listRecent();
  recentBox.innerHTML = '';
  if (!items.length) {
    recentBox.append(getPref('history') ? illo('recientes', 'Aquí estarán tus archivos', 'Lo que abras se queda a mano para volver rápido.') : h('div', { class: 'empty' }, 'El historial está desactivado en Ajustes.'));
    return;
  }
  const kinds = [...new Set(items.map((i) => i.kind))];
  if (recentFilter !== 'all' && !kinds.includes(recentFilter)) recentFilter = 'all';
  if (kinds.length > 1) recentBox.append(h('div', { class: 'chips' }, ['all', ...kinds].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === recentFilter), onclick: () => { recentFilter = k; renderRecent(); } }, k === 'all' ? 'Todos' : [h('span', { class: 'dot', style: { '--c': KINDS[k]?.color } }), KINDS[k]?.label || k]))));
  const list = h('div', { class: 'list cols' });
  for (const it of items) {
    if (recentFilter !== 'all' && it.kind !== recentFilter) continue;
    const pos = it.kind === 'pdf' ? getPosition(it.id) : null;
    const part = pos?.n > 1 ? pos.page / pos.n : 0;
    list.append(h('div', { class: 'tool-row' },
      h('button', { class: 'item', type: 'button', onclick: () => openRecent(it.id), oncontextmenu: (e) => { e.preventDefault(); recentMenu(it); } },
        it.thumb ? h('span', { class: 'doc-thumb', style: { '--c': KINDS[it.kind]?.color } }, h('img', { src: it.thumb, alt: '' })) : badgeForFile(it.name, it.kind),
        h('span', { class: 'meta' }, h('span', { class: 'name', style: { display: 'block' } }, it.pin ? h('span', { class: 'pin-ico', html: icon('pin') }) : null, it.name),
          h('span', { class: 'sub', style: { display: 'block' } }, part ? `Página ${pos.page} de ${pos.n}` : `${KINDS[it.kind]?.label || ''} · ${formatBytes(it.size)}`, ' · ', formatDate(it.date)),
          part ? h('span', { class: 'read-bar' }, h('i', { style: { width: Math.round(part * 100) + '%' } })) : null)),
      iconBtn('more', 'Opciones de ' + it.name, () => recentMenu(it))));
  }
  recentBox.append(list);
}
window.addEventListener('galaxia-recent', () => { if (currentTab === 'inicio') renderRecent(); });

/* ---------- Arranque ---------- */
function boot() {
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  app.append(main, tabBar);
  app.hidden = false;
  document.getElementById('boot')?.remove();
  initNavigation({ rootKeys: ROOT_KEYS, onBackAtRoot: () => { if (currentTab !== 'inicio') { go('inicio'); return true; } return false; } });
  window.addEventListener('hashchange', () => {
    const t = location.hash.slice(1);
    if (TABS.some((x) => x.id === t) && t !== currentTab && !screenCount()) go(t);
  });
  go(location.hash.slice(1) || 'inicio', { replace: true });
  warmUpPlatform();

  // Atajos del icono de la app (mantener pulsado): ./?herramienta=pdf-sign
  const params = new URLSearchParams(location.search);
  const start = params.get('herramienta');
  if (start && (toolById(start) || start === 'open')) {
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* nada */ }
    start === 'open' ? chooseAndOpen() : openTool(start);
  }
  // Archivos recibidos con «Compartir» en la app web instalada (los deja aquí el service worker)
  if (params.has('compartido')) receiveShared();

  // Abrir archivos enviados desde el sistema (PWA instalada con "Abrir con")
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (params) => {
      for (const handle of params.files || []) { try { openFile(await handle.getFile()); } catch { /* nada */ } }
    });
  }
  // App Android: documentos recibidos con "Abrir con…"
  if (isNative()) import('./native-open.js').then((m) => m.initNativeOpen(openFile, openTool)).catch(() => {});
  // Modo sin conexión (solo navegador, no dentro de un marco ni de la app Android)
  let framed = false; try { framed = window.top !== window.self; } catch { framed = true; }
  if ('serviceWorker' in navigator && !isNative() && !framed && import.meta.env.PROD && /^https:|localhost/.test(location.href)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function receiveShared() {
  try {
    history.replaceState(history.state, '', location.pathname + location.hash);
    const cache = await caches.open('galaxia-compartido');
    for (const req of await cache.keys()) {
      const res = await cache.match(req);
      const name = decodeURIComponent(res.headers.get('x-nombre') || 'documento');
      const file = new File([await res.blob()], name, { type: res.headers.get('content-type') || '' });
      await cache.delete(req);
      await openFile(file);
    }
  } catch (e) { toastError(e, 'No se pudo abrir el archivo compartido'); }
}
boot();
