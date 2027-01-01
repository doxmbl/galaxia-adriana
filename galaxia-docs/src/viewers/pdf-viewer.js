// Visor PDF: páginas con carga perezosa, zoom con dos dedos, búsqueda y selección de texto.
import { h, iconBtn, toast, promptDialog } from '../ui.js';
import { icon } from '../icons.js';
import { loadPdfjs, openPdf } from '../lib/pdfjs.js';
import { attachZoom, keepAnchor, zoomControl } from '../lib/zoom.js';
import { getPref, setPref, getPosition, setPosition } from '../lib/prefs.js';
import { canSpeak, startReading } from '../lib/speech.js';
import { updateRecent, recentId } from '../store.js';

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export async function mount(screen, file) {
  const lib = await loadPdfjs();
  const pdf = await openPdf(await file.arrayBuffer());
  const n = pdf.numPages;
  const first = await pdf.getPage(1);
  const vp1 = first.getViewport({ scale: 1 });
  const sizes = Array.from({ length: n }, () => ({ w: vp1.width, h: vp1.height }));
  sizes.known = new Set([1]);

  let zoom = 1;
  const minZoom = 0.5, maxZoom = 5;
  const body = screen.body;
  const pagesBox = h('div', { class: 'pdf-pages' });
  const pageInd = h('button', { class: 'page-ind', type: 'button', title: 'Ir a la página' }, `1 / ${n}`);
  const fitPage = () => Math.max(minZoom, Math.min(1, (body.clientHeight - 24) / (vp1.height * baseScale())));
  const zctl = zoomControl({ get: () => zoom, set: setZoom, min: minZoom, max: maxZoom, fits: [{ label: 'Ancho', value: () => 1 }, { label: 'Página entera', value: fitPage }] });
  const nightBtn = iconBtn('moon', 'Modo noche', () => { setPref('pdfNight', !getPref('pdfNight')); paintNight(); });
  const markBtn = iconBtn('bookmark', 'Marcar esta página', toggleMark);
  const toolbar = h('div', { class: 'toolbar bottom' },
    iconBtn('grid', 'Páginas, índice y marcadores', () => openPanel()), pageInd, markBtn, nightBtn,
    h('span', { class: 'grow' }), zctl.node);
  const paintNight = () => { const on = !!getPref('pdfNight'); pagesBox.classList.toggle('night', on); nightBtn.classList.toggle('on', on); };
  pageInd.addEventListener('click', askPage);
  async function askPage() {
    const v = await promptDialog({ title: 'Ir a la página', label: `Número de página (1 a ${n})`, type: 'number', value: String(currentPage()) });
    if (v) goTo(parseInt(v, 10));
  }
  screen.el.append(toolbar);

  // Barra de búsqueda
  const searchInput = h('input', { class: 'input', type: 'search', placeholder: 'Buscar en el documento', enterkeyhint: 'search' });
  const searchInfo = h('span', { class: 'small', style: { whiteSpace: 'nowrap' } }, '');
  const searchBar = h('div', { class: 'searchbar', hidden: true },
    searchInput, searchInfo,
    iconBtn('up', 'Resultado anterior', () => stepResult(-1)),
    iconBtn('down', 'Resultado siguiente', () => stepResult(1)),
    iconBtn('close', 'Cerrar búsqueda', () => closeSearch()),
  );
  screen.el.insertBefore(searchBar, body);

  body.append(pagesBox);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const baseScale = () => Math.min((body.clientWidth - 16) / vp1.width, 1.6);
  const scale = () => baseScale() * zoom;

  const pageEls = [];
  for (let i = 1; i <= n; i++) {
    const el = h('div', { class: 'pdf-page', 'data-page': i }, h('span', { class: 'pnum' }, String(i)));
    pageEls.push(el);
    pagesBox.append(el);
  }
  function layout() {
    const s = scale();
    pageEls.forEach((el, i) => {
      el.style.width = Math.floor(sizes[i].w * s) + 'px';
      el.style.height = Math.floor(sizes[i].h * s) + 'px';
      el.style.setProperty('--total-scale-factor', s);
    });
    zctl.update();
  }
  layout();

  // Tamaños reales de todas las páginas (en segundo plano)
  (async () => {
    for (let i = 2; i <= n; i++) {
      try {
        const p = await pdf.getPage(i);
        const v = p.getViewport({ scale: 1 });
        sizes[i - 1] = { w: v.width, h: v.height };
      } catch { /* página dañada */ }
      if (i % 20 === 0 || i === n) layout();
    }
  })();

  // Renderizado perezoso
  const rendered = new Map(); // num -> {scale, task}
  async function renderPage(num) {
    const s = scale();
    const prev = rendered.get(num);
    if (prev && prev.scale === s) return;
    if (prev?.task) { try { prev.task.cancel(); } catch { /* nada */ } }
    const entry = { scale: s, task: null };
    rendered.set(num, entry);
    const page = await pdf.getPage(num);
    if (rendered.get(num) !== entry) return;
    const el = pageEls[num - 1];
    const viewport = page.getViewport({ scale: s });
    const pixelBudget = 16e6;
    let ratio = dpr;
    if (viewport.width * viewport.height * ratio * ratio > pixelBudget) ratio = Math.sqrt(pixelBudget / (viewport.width * viewport.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width * ratio);
    canvas.height = Math.floor(viewport.height * ratio);
    const task = page.render({ canvas, viewport: page.getViewport({ scale: s * ratio }) });
    entry.task = task;
    try { await task.promise; } catch (e) { if (e?.name !== 'RenderingCancelledException') console.warn(e); return; }
    if (rendered.get(num) !== entry) return;
    el.querySelector('canvas')?.remove();
    el.querySelector('.textLayer')?.remove();
    el.prepend(canvas);
    // Capa de texto para seleccionar y copiar
    try {
      const tl = h('div', { class: 'textLayer' });
      el.append(tl);
      const layer = new lib.TextLayer({ textContentSource: page.streamTextContent(), container: tl, viewport });
      await layer.render();
      if (query) highlightIn(num);
    } catch (e) { console.warn('Capa de texto', e); }
  }
  function unrender(num) {
    const r = rendered.get(num);
    if (r?.task) { try { r.task.cancel(); } catch { /* nada */ } }
    rendered.delete(num);
    const el = pageEls[num - 1];
    el.querySelector('canvas')?.remove();
    el.querySelector('.textLayer')?.remove();
  }
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const num = +e.target.dataset.page;
      if (e.isIntersecting) { visible.add(num); renderPage(num); }
      else { visible.delete(num); }
    }
    // Liberar memoria de páginas lejanas
    if (rendered.size > 10) {
      const cur = currentPage();
      for (const num of [...rendered.keys()]) if (!visible.has(num) && Math.abs(num - cur) > 4) unrender(num);
    }
  }, { root: body, rootMargin: '800px 0px' });
  pageEls.forEach((el) => io.observe(el));

  function currentPage() {
    const mid = body.scrollTop + body.clientHeight / 3;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      const el = pageEls[m];
      if (el.offsetTop + el.offsetHeight < mid) lo = m + 1; else hi = m;
    }
    return lo + 1;
  }
  let raf = 0;
  body.addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; onPage(); });
  }, { passive: true });

  function goTo(num) {
    num = Math.max(1, Math.min(n, num || 1));
    body.scrollTop = pageEls[num - 1].offsetTop - 8;
    onPage(num);
  }

  // Recordar por dónde iba la lectura y los marcadores de página
  const saved = getPosition(file);
  let marks = new Set(saved?.marks || []);
  let remT = 0, shown = 0;
  function onPage(num = currentPage()) {
    if (num === shown) return;
    shown = num;
    pageInd.textContent = `${num} / ${n}`;
    markBtn.classList.toggle('on', marks.has(num));
    remember();
  }
  function remember() { clearTimeout(remT); remT = setTimeout(() => setPosition(file, { page: currentPage(), n, zoom, marks: [...marks] }), 400); }
  function toggleMark() {
    const num = currentPage();
    if (marks.has(num)) { marks.delete(num); toast(`Página ${num} sin marcador`); } else { marks.add(num); toast(`Página ${num} marcada`); }
    markBtn.classList.toggle('on', marks.has(num));
    setPosition(file, { page: num, n, zoom, marks: [...marks] });
  }

  // Panel lateral: miniaturas, índice del documento y marcadores
  let panel = null;
  function closePanel() { panel?.close(); }
  async function openPanel(tab = 'pages') {
    if (panel) { closePanel(); return; }
    const content = h('div', { class: 'panel-body' });
    const tabs = h('div', { class: 'seg grow3' }, [['pages', 'Páginas'], ['outline', 'Índice'], ['marks', 'Marcadores']].map(([id, l]) => h('button', { type: 'button', 'data-t': id, onclick: () => show(id) }, l)));
    const box = h('aside', { class: 'side-panel', 'aria-label': 'Páginas del documento' }, h('div', { class: 'panel-head' }, tabs, iconBtn('close', 'Cerrar panel', () => panel?.close())), content);
    const veil = h('div', { class: 'panel-veil', onclick: () => panel?.close() });
    let pio = null;
    screen.el.append(veil, box);
    panel = { close() { pio?.disconnect(); veil.remove(); box.remove(); panel = null; } };
    const jump = (num) => { closePanel(); goTo(num); };
    async function show(id) {
      pio?.disconnect(); content.innerHTML = '';
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === id)));
      if (id === 'pages') {
        const cur = currentPage();
        const grid = h('div', { class: 'mini-grid' }, pageEls.map((_, i) => h('button', { type: 'button', class: 'mini' + (i + 1 === cur ? ' cur' : ''), 'data-p': i + 1, 'aria-label': 'Ir a la página ' + (i + 1), onclick: () => jump(i + 1) }, h('span', { class: 'mini-c', style: { aspectRatio: `${sizes[i].w} / ${sizes[i].h}` } }), h('span', {}, String(i + 1), marks.has(i + 1) ? h('span', { class: 'mini-mark', html: icon('bookmark') }) : null))));
        content.append(grid);
        pio = new IntersectionObserver((es) => es.forEach(async (e) => {
          const cell = e.target.firstChild;
          if (!e.isIntersecting || cell.firstChild) return;
          try { const c = await pageImage(+e.target.dataset.p, 150); if (!cell.firstChild) cell.append(c); } catch { /* página dañada */ }
        }), { root: content, rootMargin: '300px' });
        grid.querySelectorAll('.mini').forEach((m) => pio.observe(m));
        grid.querySelector('.cur')?.scrollIntoView({ block: 'center' });
      } else if (id === 'outline') {
        const items = await pdf.getOutline().catch(() => null);
        if (!items?.length) { content.append(h('div', { class: 'empty' }, 'Este PDF no trae índice.')); return; }
        const list = h('div', { class: 'list' });
        const go = async (dest) => { try { const d = typeof dest === 'string' ? await pdf.getDestination(dest) : dest; if (d) jump((typeof d[0] === 'number' ? d[0] : await pdf.getPageIndex(d[0])) + 1); } catch { toast('Ese apartado no lleva a ninguna página.'); } };
        const walk = (arr, lvl) => arr.forEach((it) => { list.append(h('button', { type: 'button', class: 'item slim', style: { paddingLeft: 8 + lvl * 16 + 'px' }, onclick: () => go(it.dest) }, h('span', { class: 'meta' }, h('span', { class: 'name', style: { whiteSpace: 'normal' } }, it.title)))); if (it.items?.length && lvl < 4) walk(it.items, lvl + 1); });
        walk(items, 0); content.append(list);
      } else {
        if (!marks.size) { content.append(h('div', { class: 'empty' }, 'Sin marcadores. Usa el botón de la cinta para marcar la página que estás viendo.')); return; }
        content.append(h('div', { class: 'list' }, [...marks].sort((x, y) => x - y).map((m) => h('div', { class: 'tool-row' }, h('button', { type: 'button', class: 'item slim', onclick: () => jump(m) }, h('span', { html: icon('bookmark') }), h('span', { class: 'meta' }, h('span', { class: 'name' }, `Página ${m}`))), iconBtn('close', 'Quitar marcador', () => { marks.delete(m); setPosition(file, { page: currentPage(), n, zoom, marks: [...marks] }); markBtn.classList.toggle('on', marks.has(currentPage())); show('marks'); })))));
      }
    }
    show(tab);
  }
  async function pageImage(num, width) {
    const page = await pdf.getPage(num);
    const v = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (width * Math.min(2, dpr)) / v.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width); canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport, background: '#ffffff' }).promise;
    return canvas;
  }

  // Modo lectura: el texto se acomoda al ancho del teléfono
  const pageText = async (num) => {
    const tc = await (await pdf.getPage(num)).getTextContent();
    let out = '', lastY = null, lastH = 0;
    for (const it of tc.items) {
      const y = it.transform?.[5], hh = it.height || lastH;
      if (lastY != null && y != null && Math.abs(y - lastY) > Math.max(2, hh * 0.5)) out += Math.abs(y - lastY) > hh * 1.9 ? '\n\n' : ' ';
      out += it.str; if (it.str.trim()) { lastY = y; lastH = hh; }
    }
    return out.replace(/-\s(?=[a-záéíóúñü])/g, '').replace(/[ \t]+/g, ' ').trim();
  };
  async function readMode() {
    const { openReader } = await import('../screens/reader.js');
    openReader({ title: file.name, count: n, start: currentPage(), pageText });
  }
  const speak = () => startReading(screen, { from: currentPage() - 1, next: async (i) => (i < n ? { text: await pageText(i + 1), label: `Leyendo la página ${i + 1} de ${n}` } : null), onPart: (i) => goTo(i + 1) });

  let zt = 0;
  function setZoom(z, anchor) {
    z = Math.max(minZoom, Math.min(maxZoom, z));
    if (Math.abs(z - zoom) < 0.001) return;
    keepAnchor(body, pageEls, anchor, () => { zoom = z; layout(); });
    clearTimeout(zt); zt = setTimeout(() => { for (const num of visible) renderPage(num); remember(); }, 70);
  }
  attachZoom({ scroller: body, content: pagesBox, get: () => zoom, set: setZoom, min: minZoom, max: maxZoom, doubleTap: 2.2 });

  paintNight();
  if (saved?.zoom && Math.abs(saved.zoom - 1) > 0.02) { zoom = Math.max(minZoom, Math.min(maxZoom, saved.zoom)); layout(); }
  if (saved?.page > 1 && saved.page <= n) { goTo(saved.page); toast(`Sigues en la página ${saved.page}`); } else onPage(1);

  // Miniatura para la lista de recientes
  pageImage(1, 64).then((c) => updateRecent(recentId(file), { thumb: c.toDataURL('image/jpeg', 0.75) })).then(() => window.dispatchEvent(new Event('galaxia-recent'))).catch(() => {});

  const ro = new ResizeObserver(() => { layout(); for (const num of visible) renderPage(num); });
  ro.observe(body);

  // Búsqueda
  let query = '';
  let texts = null;
  let results = [];
  let resultIdx = -1;
  async function loadTexts() {
    if (texts) return texts;
    texts = [];
    for (let i = 1; i <= n; i++) {
      searchInfo.textContent = `Leyendo ${i}/${n}`;
      const p = await pdf.getPage(i);
      const tc = await p.getTextContent();
      texts.push(norm(tc.items.map((it) => it.str + (it.hasEOL ? '\n' : '')).join('')));
    }
    return texts;
  }
  function clearHits() { pagesBox.querySelectorAll('.hit').forEach((s) => s.classList.remove('hit')); searchInfo.textContent = ''; }
  function highlightIn(num) {
    const q = norm(query);
    if (!q) return;
    pageEls[num - 1].querySelectorAll('.textLayer span').forEach((s) => {
      if (norm(s.textContent).includes(q)) s.classList.add('hit');
    });
  }
  async function runSearch() {
    query = searchInput.value.trim();
    clearHits();
    if (!query) return;
    const t = await loadTexts();
    const q = norm(query);
    results = [];
    t.forEach((txt, i) => {
      let from = 0, idx;
      while ((idx = txt.indexOf(q, from)) !== -1) { results.push(i + 1); from = idx + q.length; }
    });
    if (!results.length) { searchInfo.textContent = 'Sin resultados'; return; }
    for (const num of rendered.keys()) highlightIn(num);
    resultIdx = -1;
    stepResult(1);
  }
  function stepResult(d) {
    if (!results.length) return;
    resultIdx = (resultIdx + d + results.length) % results.length;
    searchInfo.textContent = `${resultIdx + 1} de ${results.length}`;
    goTo(results[resultIdx]);
  }
  searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (norm(searchInput.value.trim()) === norm(query) && results.length) stepResult(1); else runSearch(); } });

  screen.onClose = () => { clearTimeout(remT); setPosition(file, { page: currentPage(), n, zoom, marks: [...marks] }); window.dispatchEvent(new Event('galaxia-recent')); screen.reader?.stop(); closePanel(); io.disconnect(); ro.disconnect(); pdf.loadingTask.destroy().catch(() => {}); };

  let meta = null;
  pdf.getMetadata().then((m) => { meta = m; }).catch(() => {});
  if (n > 300) toast(`Documento de ${n} páginas: las páginas se cargan al desplazarte.`);
  const openSearch = () => { searchBar.hidden = false; searchInput.focus(); searchInput.select(); };
  const closeSearch = () => { searchBar.hidden = true; query = ''; clearHits(); };
  const page = (d) => () => goTo(currentPage() + d);
  screen.keys = [
    { keys: 'escape', label: 'Cerrar el panel o la búsqueda', typing: true, group: 'Ver', hidden: true, when: () => !!panel || !searchBar.hidden, run: () => { if (panel) closePanel(); else closeSearch(); } },
    { keys: 'mod+f', label: 'Buscar', group: 'Leer', typing: true, run: openSearch },
    { keys: ['arrowright', 'pagedown'], label: 'Página siguiente', group: 'Leer', run: page(1) }, { keys: ['arrowleft', 'pageup'], label: 'Página anterior', group: 'Leer', run: page(-1) },
    { keys: 'home', label: 'Primera página', group: 'Leer', run: () => goTo(1) }, { keys: 'end', label: 'Última página', group: 'Leer', run: () => goTo(n) },
    { keys: 'g', label: 'Ir a una página', group: 'Leer', run: askPage }, { keys: 'b', label: 'Marcar la página', group: 'Leer', run: toggleMark },
    { keys: 'm', label: 'Panel de páginas', group: 'Leer', run: () => openPanel() }, { keys: 'n', label: 'Modo noche', group: 'Leer', run: () => nightBtn.click() }, { keys: 'l', label: 'Modo lectura', group: 'Leer', run: readMode },
    ...zctl.keys,
  ];
  screen.canClose = async () => { if (panel) { closePanel(); return false; } return true; };
  return {
    menu: [{ label: 'Modo lectura', sub: 'Solo el texto, con letra grande', icon: 'book', run: readMode }, canSpeak() ? { label: 'Leer en voz alta', sub: 'Desde la página actual', icon: 'speaker', run: speak } : null],
    search: openSearch,
    info() {
      const out = [['Páginas', n], ['Tamaño de página', `${Math.round(vp1.width * 0.3528)} × ${Math.round(vp1.height * 0.3528)} mm`]];
      if (meta?.info?.Title) out.push(['Título', meta.info.Title]);
      if (meta?.info?.Author) out.push(['Autor', meta.info.Author]);
      if (meta?.info?.Producer) out.push(['Creado con', meta.info.Producer]);
      return out;
    },
  };
}
