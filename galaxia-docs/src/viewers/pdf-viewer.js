// Visor PDF: páginas con carga perezosa, zoom con dos dedos, búsqueda y selección de texto.
import { h, iconBtn, toast } from '../ui.js';
import { loadPdfjs, openPdf } from '../lib/pdfjs.js';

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
  const pageInd = h('span', { class: 'page-ind' }, `1 / ${n}`);
  const zoomLbl = h('span', { class: 'page-ind' }, '100%');
  const toolbar = h('div', { class: 'toolbar' },
    iconBtn('up', 'Página anterior', () => goTo(currentPage() - 1)),
    pageInd,
    iconBtn('down', 'Página siguiente', () => goTo(currentPage() + 1)),
    h('span', { class: 'sep' }),
    iconBtn('zoomOut', 'Alejar', () => setZoom(zoom / 1.25)),
    zoomLbl,
    iconBtn('zoomIn', 'Acercar', () => setZoom(zoom * 1.25)),
    iconBtn('fit', 'Ajustar al ancho', () => setZoom(1)),
  );
  pageInd.addEventListener('click', async () => {
    const { promptDialog } = await import('../ui.js');
    const v = await promptDialog({ title: 'Ir a la página', label: `Número de página (1 a ${n})`, type: 'number', value: String(currentPage()) });
    if (v) goTo(parseInt(v, 10));
  });
  pageInd.style.cursor = 'pointer';
  screen.el.insertBefore(toolbar, body);

  // Barra de búsqueda
  const searchInput = h('input', { class: 'input', type: 'search', placeholder: 'Buscar en el documento', enterkeyhint: 'search' });
  const searchInfo = h('span', { class: 'small', style: { whiteSpace: 'nowrap' } }, '');
  const searchBar = h('div', { class: 'searchbar', hidden: true },
    searchInput, searchInfo,
    iconBtn('up', 'Resultado anterior', () => stepResult(-1)),
    iconBtn('down', 'Resultado siguiente', () => stepResult(1)),
    iconBtn('close', 'Cerrar búsqueda', () => { searchBar.hidden = true; query = ''; clearHits(); }),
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
    zoomLbl.textContent = Math.round(zoom * 100) + '%';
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
    raf = requestAnimationFrame(() => { raf = 0; pageInd.textContent = `${currentPage()} / ${n}`; });
  }, { passive: true });

  function goTo(num) {
    num = Math.max(1, Math.min(n, num || 1));
    body.scrollTop = pageEls[num - 1].offsetTop - 8;
    pageInd.textContent = `${num} / ${n}`;
  }

  function setZoom(z, anchor) {
    z = Math.max(minZoom, Math.min(maxZoom, z));
    if (Math.abs(z - zoom) < 0.001) return;
    const ax = anchor ? anchor.x : body.clientWidth / 2;
    const ay = anchor ? anchor.y : body.clientHeight / 2;
    const fx = (body.scrollLeft + ax) / body.scrollWidth;
    const fy = (body.scrollTop + ay) / body.scrollHeight;
    zoom = z;
    layout();
    body.scrollLeft = fx * body.scrollWidth - ax;
    body.scrollTop = fy * body.scrollHeight - ay;
    for (const num of visible) renderPage(num);
  }

  // Zoom con dos dedos
  let pinch = null;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  body.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      const r = body.getBoundingClientRect();
      pinch = { d0: dist(e.touches), z0: zoom, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top, f: 1 };
      pagesBox.style.transformOrigin = `${body.scrollLeft + pinch.cx}px ${body.scrollTop + pinch.cy}px`;
    }
  }, { passive: true });
  body.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    pinch.f = Math.max(minZoom / pinch.z0, Math.min(maxZoom / pinch.z0, dist(e.touches) / pinch.d0));
    pagesBox.style.transform = `scale(${pinch.f})`;
  }, { passive: false });
  const endPinch = () => {
    if (!pinch) return;
    const p = pinch; pinch = null;
    pagesBox.style.transform = '';
    setZoom(p.z0 * p.f, { x: p.cx, y: p.cy });
  };
  body.addEventListener('touchend', (e) => { if (e.touches.length < 2) endPinch(); });
  body.addEventListener('touchcancel', endPinch);
  // Doble toque: alternar zoom
  body.addEventListener('dblclick', (e) => {
    const r = body.getBoundingClientRect();
    setZoom(zoom > 1.05 ? 1 : 2, { x: e.clientX - r.left, y: e.clientY - r.top });
  });
  // Ctrl + rueda en computadoras
  body.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const r = body.getBoundingClientRect();
    setZoom(zoom * (e.deltaY < 0 ? 1.1 : 0.9), { x: e.clientX - r.left, y: e.clientY - r.top });
  }, { passive: false });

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

  screen.onClose = () => { io.disconnect(); ro.disconnect(); pdf.loadingTask.destroy().catch(() => {}); };

  let meta = null;
  pdf.getMetadata().then((m) => { meta = m; }).catch(() => {});
  if (n > 300) toast(`Documento de ${n} páginas: las páginas se cargan al desplazarte.`);
  return {
    search() { searchBar.hidden = false; searchInput.focus(); },
    info() {
      const out = [['Páginas', n], ['Tamaño de página', `${Math.round(vp1.width * 0.3528)} × ${Math.round(vp1.height * 0.3528)} mm`]];
      if (meta?.info?.Title) out.push(['Título', meta.info.Title]);
      if (meta?.info?.Author) out.push(['Autor', meta.info.Author]);
      if (meta?.info?.Producer) out.push(['Creado con', meta.info.Producer]);
      return out;
    },
  };
}
