// Firmas: crear (dibujar, escribir o foto), elegir una guardada y administrar la colección.
import { illo } from '../lib/illo.js';
import { h, iconBtn, modal, toast, toastError, pickFiles, blobToDataURL, dataURLToBytes, loadImage, menuDialog, confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { openScreen } from '../nav.js';
import { downloadBlob } from '../save.js';
import { listSignatures, saveSignature, deleteSignature, touchSignature, trimCanvas, inkStroke, SIGN_FONTS, loadSignFonts, textSignature, extractInk } from '../lib/signatures.js';
import { getPref, setPref } from '../lib/prefs.js';

const INKS = [['#111318', 'Negro'], ['#0b2a6b', 'Azul oscuro'], ['#1450d2', 'Azul'], ['#b3140f', 'Rojo']];

/** Estudio de firma a pantalla completa. Devuelve {url, w, h, kind} o null. */
export function createSignature({ kind = 'firma' } = {}) {
  return new Promise((resolve) => {
    let mode = 'draw', ink = getPref('ink') || INKS[1][0], width = getPref('inkWidth') || 4, result = null, finished = false;
    const seg = h('div', { class: 'seg grow3', role: 'tablist' }, [['draw', 'Dibujar', 'pen'], ['type', 'Escribir', 'text'], ['photo', 'Foto', 'camera']].map(([id, label, ic]) =>
      h('button', { type: 'button', role: 'tab', 'data-m': id, 'aria-pressed': String(id === mode), onclick: () => setMode(id) }, h('span', { class: 'seg-ico', html: icon(ic) }), label)));
    const pane = h('div', { class: 'sig-pane' });
    const inks = h('div', { class: 'row inks' }, INKS.map(([c, name]) => h('button', { type: 'button', class: 'ink', 'data-c': c, 'aria-label': 'Tinta ' + name, title: name, style: { '--c': c }, onclick: () => { ink = c; setPref('ink', c); paintInks(); redraw(); } })));
    const paintInks = () => inks.querySelectorAll('.ink').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === ink)));
    const extra = h('div', { class: 'row grow' });
    const kindSeg = h('div', { class: 'seg' }, [['firma', 'Firma'], ['iniciales', 'Iniciales']].map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === kind), onclick: (e) => { kind = v; kindSeg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, l)));
    const keep = h('input', { type: 'checkbox', checked: true });
    const screen = openScreen({ title: 'Nueva firma', build: (s) => {
      s.el.classList.add('sig-screen');
      s.body.append(h('div', { class: 'sig-wrap' }, seg, pane, h('div', { class: 'row sig-opts' }, inks, extra), h('div', { class: 'row sig-opts' }, kindSeg, h('label', { class: 'check' }, keep, 'Guardarla en este teléfono'))));
      s.el.append(h('div', { class: 'footbar' }, h('button', { class: 'btn primary grow', type: 'button', onclick: finish, html: icon('check') + '<span>Usar esta firma</span>' })));
    } });

    // ---------- Dibujar ----------
    const strokes = [], gone = [];
    let cur = null, canvas, ctx, dpr = 1, redraw = () => {};
    function drawPane() {
      canvas = h('canvas', { class: 'sig-canvas', 'aria-label': 'Zona para firmar' });
      const hint = h('div', { class: 'sig-hint' }, 'Firma aquí con el dedo o un lápiz');
      pane.append(canvas, h('div', { class: 'sig-line' }), hint);
      const fit = () => {
        const r = canvas.getBoundingClientRect(); if (!r.width) return;
        dpr = Math.min(3, Math.max(2, devicePixelRatio || 1));
        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
        ctx = canvas.getContext('2d'); redraw();
      };
      redraw = () => {
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const s of strokes) inkStroke(ctx, s, { color: ink, width });
        if (cur) inkStroke(ctx, cur, { color: ink, width });
        hint.hidden = strokes.length > 0 || !!cur;
      };
      const pt = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp, p: e.pointerType === 'pen' ? e.pressure : 0 }; };
      canvas.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); cur = [pt(e)]; gone.length = 0; redraw(); });
      canvas.addEventListener('pointermove', (e) => {
        if (!cur) return;
        for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = pt(ev), l = cur[cur.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) > 0.8) cur.push(p); }
        redraw();
      });
      const up = () => { if (cur) { strokes.push(cur); cur = null; redraw(); } };
      canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
      const ro = new ResizeObserver(fit); ro.observe(canvas); cleanup = () => ro.disconnect();
      const wr = h('input', { type: 'range', min: 2, max: 9, step: 0.5, value: width, 'aria-label': 'Grosor', oninput: () => { width = +wr.value; setPref('inkWidth', width); redraw(); } });
      extra.append(wr, iconBtn('undo', 'Deshacer trazo', undo), iconBtn('trash', 'Borrar todo', () => { strokes.length = 0; redraw(); }));
      result = () => trimCanvas(canvas);
    }
    const undo = () => { if (strokes.length) { gone.push(strokes.pop()); redraw(); } };
    const redo = () => { if (gone.length) { strokes.push(gone.pop()); redraw(); } };

    // ---------- Escribir ----------
    let font = SIGN_FONTS[0], text = getPref('signName') || '';
    function typePane() {
      const input = h('input', { class: 'input', type: 'text', value: text, placeholder: 'Tu nombre', maxlength: 60, autocomplete: 'name', 'aria-label': 'Nombre para la firma' });
      const list = h('div', { class: 'font-list' });
      pane.append(input, list);
      redraw = () => {
        list.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-pressed', String(SIGN_FONTS[i] === font)); b.firstChild.textContent = text.trim() || 'Tu nombre'; b.firstChild.style.color = ink; });
      };
      for (const f of SIGN_FONTS) list.append(h('button', { type: 'button', 'aria-label': 'Letra ' + f.id, onclick: () => { font = f; redraw(); } }, h('span', { style: { fontFamily: `"${f.id}", cursive`, fontSize: Math.round(38 * f.size) + 'px' } }, '')));
      input.addEventListener('input', () => { text = input.value; redraw(); });
      redraw(); loadSignFonts().then(() => redraw());
      result = async () => { if (!text.trim()) return null; await loadSignFonts(); setPref('signName', text.trim()); return textSignature(text.trim(), font, ink); };
    }

    // ---------- Foto ----------
    let photo = null, strength = 50, recolor = true;
    function photoPane() {
      let out = null, timer = 0;
      const view = h('div', { class: 'sig-photo' });
      const range = h('input', { type: 'range', min: 0, max: 100, value: strength, 'aria-label': 'Cantidad de tinta', oninput: () => { strength = +range.value; clearTimeout(timer); timer = setTimeout(redraw, 90); } });
      const tint = h('input', { type: 'checkbox', checked: recolor, onchange: () => { recolor = tint.checked; redraw(); } });
      const choose = async (capture) => {
        const [f] = await pickFiles({ accept: 'image/*', capture });
        if (!f) return;
        try { photo = await loadImage(await blobToDataURL(f)); redraw(); } catch (e) { toastError(e, 'No se pudo leer la foto'); }
      };
      redraw = () => {
        view.innerHTML = '';
        if (!photo) { view.append(h('p', {}, 'Firma en un papel blanco, hazle una foto de cerca y la app quita el fondo.')); out = null; return; }
        out = extractInk(photo, { strength, color: recolor ? ink : null });
        view.append(out ? h('img', { src: out.url, alt: 'Firma sin fondo' }) : h('p', {}, 'No se distingue la firma. Sube la cantidad de tinta o prueba con otra foto.'));
      };
      pane.append(view, h('div', { class: 'row' }, h('button', { class: 'btn grow', type: 'button', onclick: () => choose('environment'), html: icon('camera') + '<span>Hacer foto</span>' }), h('button', { class: 'btn grow', type: 'button', onclick: () => choose(null), html: icon('image') + '<span>Galería</span>' })));
      extra.append(h('label', { class: 'field grow', style: { margin: 0 } }, h('span', {}, 'Tinta'), range), h('label', { class: 'check' }, tint, 'Teñir'));
      redraw();
      result = () => out;
    }

    let cleanup = () => {};
    function setMode(m) {
      cleanup(); cleanup = () => {};
      mode = m; pane.innerHTML = ''; extra.innerHTML = ''; ctx = null; pane.dataset.mode = m;
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
      ({ draw: drawPane, type: typePane, photo: photoPane })[m]();
    }
    async function finish() {
      const sig = await result();
      if (!sig) { toast(mode === 'draw' ? 'Primero dibuja tu firma.' : mode === 'type' ? 'Escribe tu nombre.' : 'Elige una foto de tu firma.'); return; }
      const out = { ...sig, kind };
      if (keep.checked && !saveSignature(out)) toast('No quedó espacio para guardarla, pero puedes usarla ahora.', 'err');
      finished = true;
      screen.close();
      resolve(out);
    }
    screen.keys = [
      { keys: 'mod+z', label: 'Deshacer trazo', run: undo }, { keys: ['mod+shift+z', 'mod+y'], label: 'Rehacer trazo', run: redo },
      { keys: 'mod+enter', label: 'Usar la firma', run: finish, typing: true },
    ];
    screen.canClose = async () => finished || !strokes.length || confirmDialog('La firma que has dibujado se perderá.', { title: '¿Salir sin usarla?', ok: 'Salir', danger: true });
    screen.onClose = () => { cleanup(); if (!finished) resolve(null); };
    paintInks(); setMode('draw');
  });
}

const sigCard = (s, onclick) => h('button', { type: 'button', class: 'sig-card', onclick, 'aria-label': s.kind === 'iniciales' ? 'Iniciales guardadas' : 'Firma guardada' }, h('img', { src: s.url, alt: '' }));

/** Elige una firma guardada o crea otra. Devuelve {url, w, h} o null. */
export async function chooseSignature() {
  const list = listSignatures();
  if (!list.length) return createSignature();
  const v = await modal({
    title: 'Elige una firma', actions: [{ label: 'Cancelar', value: null }, { label: 'Nueva firma', value: 'new', primary: true }],
    body: h('div', { class: 'sig-grid' }), onOpen: (el, close) => { el.querySelector('.sig-grid').append(...list.map((s) => sigCard(s, () => close(s)))); },
  });
  if (!v) return null;
  if (v === 'new') return createSignature();
  touchSignature(v.id);
  const img = await loadImage(v.url);
  return { url: v.url, w: img.naturalWidth, h: img.naturalHeight, kind: v.kind };
}

/** Pantalla «Mis firmas». */
export function openSignatureManager() {
  const screen = openScreen({ title: 'Mis firmas', subtitle: 'Solo están en este teléfono', build: () => {} });
  const wrap = h('div', { class: 'wrap narrow' });
  screen.body.append(wrap);
  const add = async (kind) => { const s = await createSignature({ kind }); if (s) render(); };
  screen.el.append(h('div', { class: 'footbar' }, h('button', { class: 'btn grow', type: 'button', onclick: () => add('iniciales') }, 'Añadir iniciales'), h('button', { class: 'btn primary grow', type: 'button', onclick: () => add('firma'), html: icon('plus') + '<span>Nueva firma</span>' })));
  screen.keys = [{ keys: 'n', label: 'Nueva firma', run: () => add('firma') }];
  function render() {
    wrap.innerHTML = '';
    const all = listSignatures();
    if (!all.length) { wrap.append(illo('firma', 'Crea tu primera firma', 'Dibújala, escribe tu nombre o sácala de una foto.')); }
    for (const [kind, title] of [['firma', 'Firmas'], ['iniciales', 'Iniciales']]) {
      const list = all.filter((s) => (s.kind || 'firma') === kind);
      if (!list.length) continue;
      wrap.append(h('section', { class: 'section first' }, h('h2', { style: { marginBottom: '12px' } }, title), h('div', { class: 'sig-grid' }, list.map((s) => sigCard(s, () => menu(s))))));
    }
    wrap.append(h('p', { class: 'small', style: { marginTop: '24px' } }, 'Es la imagen de tu firma, como firmar un papel y escanearlo. No es una firma electrónica con certificado digital.'));
  }
  async function menu(s) {
    const v = await menuDialog('Firma', [{ label: 'Guardar como imagen PNG', sub: 'Con fondo transparente', icon: 'download', value: 'png' }, { label: 'Eliminar', icon: 'trash', value: 'del', danger: true }]);
    if (v === 'png') downloadBlob(new Blob([dataURLToBytes(s.url)], { type: 'image/png' }), 'firma.png');
    if (v === 'del' && await confirmDialog('La firma se borrará de este teléfono.', { title: 'Eliminar firma', ok: 'Eliminar', danger: true })) { deleteSignature(s.id); render(); }
  }
  render();
  return screen;
}
