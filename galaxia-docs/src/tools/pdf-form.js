// Rellenar los campos de un formulario PDF.
import { h, toast, toastError, progress, modal, confirmDialog, baseName, tick } from '../ui.js';
import { badge } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { openPdf } from '../lib/pdfjs.js';
import { loadPdfLib, loadPdfDoc, saveDoc } from '../lib/pdflib.js';
import { winAnsi } from '../convert/pdf-writer.js';
import { attachZoom, keepAnchor, zoomControl } from '../lib/zoom.js';

const toView = ({ transform: t }, x, y) => [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]];

export async function openPdfForm({ file, openFile, openTool }) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await openPdf(bytes), n = pdf.numPages;
  const pages = [], values = new Map(); // nombre → {type, value}
  let count = 0;
  for (let i = 1; i <= n; i++) {
    const page = await pdf.getPage(i), vp = page.getViewport({ scale: 1 });
    const fields = (await page.getAnnotations()).filter((a) => a.subtype === 'Widget' && !a.hidden && !a.pushButton && ['Tx', 'Btn', 'Ch'].includes(a.fieldType));
    count += fields.length;
    pages.push({ page, vp, fields, rendered: 0 });
  }
  if (!count) {
    pdf.loadingTask.destroy().catch(() => {});
    const go = await modal({ title: 'Este PDF no tiene campos', body: 'Es un documento normal, sin casillas que rellenar. Puedes escribir encima con la herramienta Anotar.', actions: [{ label: 'Cerrar', value: false }, { label: 'Escribir encima', value: true, primary: true }] });
    if (go) openTool('pdf-annotate', file);
    return null;
  }

  let zoom = 1, dirty = false;
  const stage = h('div', { class: 'form-stage' });
  const screen = openScreen({ title: file.name, subtitle: `Formulario, ${count} ${count === 1 ? 'campo' : 'campos'}`, badge: badge('pdf'), build: (s) => s.body.append(stage) });
  screen.addAction(h('button', { type: 'button', class: 'btn primary save-btn', onclick: save }, 'Guardar'));
  const info = h('span', { class: 'small grow', style: { paddingLeft: '6px' } });
  const zctl = zoomControl({ get: () => zoom, set: setZoom, min: 0.6, max: 5, fits: [{ label: 'Ajustar al ancho', value: () => 1 }] });
  screen.el.append(h('div', { class: 'toolbar bottom' }, info, zctl.node));
  const peers = new Map();
  const changed = (name, type, value) => { values.set(name, { type, value }); dirty = true; paintInfo(); };
  function paintInfo() {
    const names = new Map();
    pages.forEach((p) => p.fields.forEach((a) => { const v = values.has(a.fieldName) ? values.get(a.fieldName).value : a.fieldValue; names.set(a.fieldName, !!(Array.isArray(v) ? v.length : v && v !== 'Off')); }));
    info.textContent = `${[...names.values()].filter(Boolean).length} de ${names.size} rellenados`;
  }
  const controls = [];
  for (const p of pages) {
    p.el = h('div', { class: 'form-page' }); stage.append(p.el);
    for (const a of p.fields) {
      const [x0, y0] = toView(p.vp, a.rect[0], a.rect[1]), [x1, y1] = toView(p.vp, a.rect[2], a.rect[3]), name = a.fieldName, label = a.alternativeText || name || 'Campo';
      let el;
      if (a.checkBox || a.radioButton) {
        const on = a.radioButton ? a.buttonValue : a.exportValue;
        el = h('input', { class: 'ff', type: a.radioButton ? 'radio' : 'checkbox', checked: a.fieldValue === on && on != null, 'aria-label': label, onchange: () => {
          changed(name, 'btn', el.checked ? on : 'Off');
          (peers.get(name) || []).forEach((o) => { if (o.el !== el) o.el.checked = el.checked && o.on === on; });
        } });
        peers.set(name, [...(peers.get(name) || []), { el, on }]);
      } else if (a.fieldType === 'Ch') {
        const cur = [].concat(a.fieldValue ?? []);
        el = h('select', { class: 'ff', multiple: !!a.multiSelect, 'aria-label': label, onchange: () => changed(name, 'ch', [...el.selectedOptions].map((o) => o.value)) },
          a.combo && !cur.length ? h('option', { value: '' }, '') : null, a.options.map((o) => h('option', { value: o.exportValue, selected: cur.includes(o.exportValue) || cur.includes(o.displayValue) }, o.displayValue)));
      } else {
        el = h(a.multiLine ? 'textarea' : 'input', { class: 'ff', type: a.multiLine ? null : a.password ? 'password' : 'text', maxlength: a.maxLen > 0 ? a.maxLen : null, 'aria-label': label, autocapitalize: 'sentences',
          oninput: () => { changed(name, 'tx', el.value); (peers.get(name) || []).forEach((o) => { if (o.el !== el) o.el.value = el.value; }); } });
        el.value = a.fieldValue || '';
        peers.set(name, [...(peers.get(name) || []), { el }]);
      }
      el.title = label;
      if (a.readOnly) el.disabled = true;
      if (a.required) el.classList.add('req');
      p.el.append(el);
      controls.push({ el, p, x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), multi: a.multiLine, size: a.defaultAppearanceData?.fontSize });
    }
  }
  const scale = () => Math.min((screen.body.clientWidth - 20) / pages[0].vp.width, 1.6) * zoom;
  function layout() {
    const s = scale();
    for (const p of pages) { p.el.style.width = p.vp.width * s + 'px'; p.el.style.height = p.vp.height * s + 'px'; }
    for (const c of controls) Object.assign(c.el.style, { left: c.x * s + 'px', top: c.y * s + 'px', width: c.w * s + 'px', height: c.h * s + 'px', fontSize: Math.max(6, Math.min(c.size || 12, c.multi ? 12 : c.h * 0.72) * s) + 'px' });
  }
  const near = new Set();
  async function draw(p) {
    const s = scale(); if (p.rendered === s) return; p.rendered = s;
    let k = s * Math.min(2.5, devicePixelRatio || 1); k = Math.min(k, Math.sqrt(14e6 / (p.vp.width * p.vp.height)));
    const { AnnotationMode } = await import('pdfjs-dist');
    const vp = p.page.getViewport({ scale: k }), c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    try { await p.page.render({ canvas: c, viewport: vp, background: '#ffffff', annotationMode: AnnotationMode.ENABLE_FORMS }).promise; } catch { return; }
    if (p.rendered !== s) return;
    p.el.querySelector('canvas')?.remove(); p.el.prepend(c);
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => { const p = pages.find((q) => q.el === e.target); if (e.isIntersecting) { near.add(p); draw(p); } else { near.delete(p); p.rendered = 0; p.el.querySelector('canvas')?.remove(); } }), { root: screen.body, rootMargin: '800px 0px' });
  let zt = 0;
  function setZoom(z, anchor) {
    keepAnchor(screen.body, pages.map((p) => p.el), anchor, () => { zoom = Math.max(0.6, Math.min(5, z)); layout(); });
    zctl.update(); clearTimeout(zt); zt = setTimeout(() => near.forEach(draw), 80);
  }
  attachZoom({ scroller: screen.body, content: stage, get: () => zoom, set: setZoom, min: 0.6, max: 5, canDoubleTap: (e) => !e?.target?.closest?.('.ff') });
  const ro = new ResizeObserver(() => { layout(); near.forEach(draw); }); ro.observe(screen.body);
  layout(); pages.forEach((p) => io.observe(p.el)); paintInfo();

  async function save() {
    const empty = screen.body.querySelectorAll('.ff.req').length && [...screen.body.querySelectorAll('.ff.req')].filter((e) => (e.type === 'checkbox' || e.type === 'radio' ? false : !e.value)).length;
    const lock = h('input', { type: 'checkbox' });
    const ok = await modal({ title: 'Guardar formulario', noFocus: true, body: h('div', {}, empty ? h('p', { class: 'muted', style: { marginTop: 0 } }, `Quedan ${empty} campos obligatorios vacíos.`) : null, h('label', { class: 'check' }, lock, 'Fijar las respuestas (ya no se podrán cambiar)')), actions: [{ label: 'Cancelar', value: false }, { label: 'Guardar', value: true, primary: true }] });
    if (!ok) return;
    const prog = progress('Guardando', 'Escribiendo los campos…');
    try {
      await tick();
      const { PDFName } = await loadPdfLib(), doc = await loadPdfDoc(bytes), form = doc.getForm();
      const lost = [];
      for (const [name, { type, value }] of values) {
        const f = form.getFieldMaybe(name);
        if (!f) { lost.push(name); continue; }
        try {
          if (type === 'btn') { if (value !== 'Off' && f.getOptions?.().includes(value)) f.select(value); else f.acroField.setValue(PDFName.of(value || 'Off')); }
          else if (type === 'tx') f.setText(winAnsi(value));
          else { const v = value.filter(Boolean); if (v.length) f.select(labelsOf(f, v)); else f.clear(); }
        } catch (e) { console.warn(name, e); lost.push(name); }
      }
      if (lock.checked) form.flatten();
      const blob = await saveDoc(doc);
      prog.close(); dirty = false;
      await deliver(blob, `${baseName(file.name)} (rellenado).pdf`, { openFile, note: lost.length ? `No se pudieron escribir ${lost.length} campos: ${lost.slice(0, 3).join(', ')}.` : null });
    } catch (e) { prog.close(); toastError(e, 'No se pudo guardar'); }
  }
  /** pdf-lib selecciona por el texto visible; pdf.js da el valor interno. */
  function labelsOf(f, vals) { const opts = f.acroField.getOptions(); return vals.map((v) => { const o = opts.find((x) => (x.value || x.display).decodeText() === v); return o ? (o.display || o.value).decodeText() : v; }); }
  screen.keys = [{ keys: 'mod+s', label: 'Guardar', typing: true, run: save }, ...zctl.keys];
  screen.canClose = async () => !dirty || confirmDialog('Lo que has escrito en el formulario no se ha guardado.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => { io.disconnect(); ro.disconnect(); clearTimeout(zt); pdf.loadingTask.destroy().catch(() => {}); };
  toast('Toca un campo azul para rellenarlo.');
  return screen;
}
