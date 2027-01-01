// Zoom compartido por visores y editores: pellizco con dos dedos, doble toque, Ctrl + rueda y menú de niveles.
import { h, iconBtn, modal } from '../ui.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Cambia el tamaño del contenido sin perder el punto que se está mirando.
 * items: elementos de referencia (páginas); anchor: {x, y, toX, toY} en píxeles de pantalla dentro del contenedor.
 */
export function keepAnchor(scroller, items, anchor, apply) {
  const box = scroller.getBoundingClientRect();
  const ax = box.left + (anchor?.x ?? scroller.clientWidth / 2);
  const ay = box.top + (anchor?.y ?? scroller.clientHeight / 2);
  let ref = null, best = Infinity;
  for (const el of items) {
    const r = el.getBoundingClientRect();
    if (!r.height) continue;
    const d = ay < r.top ? r.top - ay : ay > r.bottom ? ay - r.bottom : 0;
    if (d < best) { best = d; ref = { el, fx: (ax - r.left) / r.width, fy: (ay - r.top) / r.height }; }
    if (d > best) break; // los elementos van en orden de arriba abajo
  }
  apply();
  if (!ref) return;
  const r = ref.el.getBoundingClientRect();
  const tx = box.left + (anchor?.toX ?? anchor?.x ?? scroller.clientWidth / 2);
  const ty = box.top + (anchor?.toY ?? anchor?.y ?? scroller.clientHeight / 2);
  scroller.scrollLeft += r.left + ref.fx * r.width - tx;
  scroller.scrollTop += r.top + ref.fy * r.height - ty;
}

/**
 * Añade gestos de zoom a un contenedor con desplazamiento.
 * get()/set(z, ancla): zoom actual; content: elemento que se escala durante el pellizco.
 * onPinchStart: aviso para cancelar otros gestos (dibujar, mover…).
 */
export function attachZoom({ scroller, content, get, set, min = 0.5, max = 5, doubleTap = 2, onPinchStart, canDoubleTap }) {
  scroller.classList.add('zoomable');
  let pinch = null;
  const mid = (t, r) => ({ x: (t[0].clientX + t[1].clientX) / 2 - r.left, y: (t[0].clientY + t[1].clientY) / 2 - r.top });
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const start = (e) => {
    if (e.touches.length !== 2) return;
    e.preventDefault();
    onPinchStart?.();
    const r = scroller.getBoundingClientRect();
    const c = content.getBoundingClientRect();
    const m = mid(e.touches, r);
    pinch = { r, d0: Math.max(20, dist(e.touches)), z0: get(), p0: m, p1: m, f: 1 };
    content.style.transformOrigin = `${r.left + m.x - c.left}px ${r.top + m.y - c.top}px`;
    content.style.willChange = 'transform';
  };
  const move = (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    pinch.f = clamp(dist(e.touches) / pinch.d0, min / pinch.z0, max / pinch.z0);
    pinch.p1 = mid(e.touches, pinch.r);
    content.style.transform = `translate(${pinch.p1.x - pinch.p0.x}px, ${pinch.p1.y - pinch.p0.y}px) scale(${pinch.f})`;
  };
  const end = (e) => {
    if (!pinch || (e.touches && e.touches.length >= 2)) return;
    const p = pinch; pinch = null;
    content.style.transform = ''; content.style.transformOrigin = ''; content.style.willChange = '';
    set(p.z0 * p.f, { x: p.p0.x, y: p.p0.y, toX: p.p1.x, toY: p.p1.y });
  };
  scroller.addEventListener('touchstart', start, { passive: false });
  scroller.addEventListener('touchmove', move, { passive: false });
  scroller.addEventListener('touchend', end);
  scroller.addEventListener('touchcancel', end);

  // Doble toque con el dedo (y doble clic con el ratón fuera del texto)
  const toggle = (x, y) => {
    if (canDoubleTap && !canDoubleTap()) return;
    const r = scroller.getBoundingClientRect();
    set(get() > 1.05 ? 1 : doubleTap, { x: x - r.left, y: y - r.top });
  };
  let lastTap = null, downAt = null, lastTouch = 0;
  if (doubleTap) {
    scroller.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { lastTouch = e.timeStamp; downAt = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; } });
    scroller.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch') return;
      if (!downAt || e.timeStamp - downAt.t > 260 || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 12 || e.target.closest('button, a, input, select')) { lastTap = null; return; }
      if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 34) { lastTap = null; toggle(e.clientX, e.clientY); return; }
      lastTap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });
    scroller.addEventListener('dblclick', (e) => {
      if (e.timeStamp - lastTouch < 900) return;
      if (e.target.closest('.textLayer span, button, a, input, p, td, pre')) return; // ahí el doble clic selecciona palabras
      toggle(e.clientX, e.clientY);
    });
  }
  scroller.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const r = scroller.getBoundingClientRect();
    const step = Math.abs(e.deltaY) < 30 ? Math.exp(-e.deltaY / 100) : e.deltaY < 0 ? 1.12 : 1 / 1.12;
    set(clamp(get() * step, min, max), { x: e.clientX - r.left, y: e.clientY - r.top });
  }, { passive: false });
}

/**
 * Botones − [100 %] + con menú de niveles. fits: [{label, value: () => zoom}].
 * Devuelve {node, update, keys}: keys son los atajos de teclado de la pantalla.
 */
export function zoomControl({ get, set, min = 0.5, max = 5, fits = [], levels = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] }) {
  const step = (d) => set(clamp(get() * (d > 0 ? 1.25 : 1 / 1.25), min, max));
  const pct = () => Math.round(get() * 100) + ' %';
  const label = h('button', { type: 'button', class: 'zoom-label', title: 'Elegir nivel de zoom', 'aria-label': 'Nivel de zoom', onclick: open }, pct());
  const node = h('div', { class: 'zoom-ctl', role: 'group', 'aria-label': 'Zoom' },
    iconBtn('zoomOut', 'Alejar', () => step(-1)), label, iconBtn('zoomIn', 'Acercar', () => step(1)));
  const update = () => { label.textContent = pct(); };

  function open() {
    // El control deslizante usa escala logarítmica para que alejar y acercar se sientan igual
    const slider = h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Zoom', value: Math.round(Math.log(get() / min) / Math.log(max / min) * 100) });
    const out = h('b', { class: 'zoom-big' }, pct());
    const refresh = () => {
      out.textContent = pct();
      slider.value = Math.round(Math.log(get() / min) / Math.log(max / min) * 100);
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(+b.dataset.z - get()) < 0.005)));
    };
    const pickLevel = (z) => { set(z); refresh(); };
    slider.addEventListener('input', () => { set(min * Math.pow(max / min, slider.value / 100)); out.textContent = pct(); });
    slider.addEventListener('change', refresh);
    const seg = h('div', { class: 'seg' }, levels.filter((z) => z >= min && z <= max).map((z) => h('button', { type: 'button', 'data-z': z, onclick: () => pickLevel(z) }, Math.round(z * 100) + ' %')));
    const body = h('div', {}, out, slider, seg,
      fits.length ? h('div', { class: 'row', style: { marginTop: '14px' } }, fits.map((f) => h('button', { type: 'button', class: 'btn grow', onclick: () => pickLevel(clamp(f.value(), min, max)) }, f.label))) : null,
      h('p', { class: 'small', style: { margin: '14px 0 0' } }, matchMedia('(pointer: coarse)').matches ? 'También puedes pellizcar con dos dedos o tocar dos veces.' : 'También puedes usar Ctrl + rueda, o Ctrl con + y −.'));
    modal({ title: 'Zoom', body, noFocus: true, actions: [{ label: 'Listo', primary: true, value: null }], onOpen: refresh });
  }
  const keys = [
    { keys: ['mod+=', 'mod++', '+'], show: 'Ctrl +', label: 'Acercar', group: 'Zoom', run: () => step(1) },
    { keys: ['mod+-', '-'], show: 'Ctrl −', label: 'Alejar', group: 'Zoom', run: () => step(-1) },
    { keys: ['mod+0', '0'], show: 'Ctrl 0', label: 'Tamaño normal', group: 'Zoom', run: () => set(1) },
  ];
  return { node, update, keys, step };
}

/** Zoom para contenido que se reacomoda al ancho (texto, documentos, hojas): agranda la letra sin cortar líneas. */
export function reflowZoom({ scroller, target, initial = 1, min = 0.6, max = 4, onChange, doubleTap = 0, apply }) {
  let z = clamp(initial || 1, min, max);
  const paint = apply || ((v) => { target.style.zoom = v; });
  const ctl = zoomControl({ get: () => z, set, min, max, levels: [0.75, 1, 1.25, 1.5, 2, 3] });
  function set(v, anchor) {
    v = clamp(Math.abs(v - 1) < 0.03 ? 1 : v, min, max);
    if (Math.abs(v - z) < 0.002) return;
    keepAnchor(scroller, [target], anchor, () => { z = v; paint(z); });
    ctl.update();
    onChange?.(z);
  }
  attachZoom({ scroller, content: target, get: () => z, set, min, max, doubleTap });
  paint(z); ctl.update();
  return { ...ctl, set, get: () => z };
}
