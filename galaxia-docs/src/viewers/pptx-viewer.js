// Visor de PowerPoint: diapositivas al ancho de la pantalla, con zoom, notas y presentación a pantalla completa.
import { h, iconBtn } from '../ui.js';
import { icon } from '../icons.js';
import { openScreen } from '../nav.js';
import { parsePptx, renderSlide, slideNotes } from '../lib/pptx-render.js';
import { attachZoom, keepAnchor, zoomControl } from '../lib/zoom.js';

export async function mount(screen, file) {
  const model = await parsePptx(file);
  const n = model.slides.length;
  const box = h('div', { class: 'slides' });
  screen.body.append(box);
  let zoom = 1;
  const frames = model.slides.map((slide, i) => {
    const frame = h('div', { class: 'slide-frame', style: { aspectRatio: `${model.W} / ${model.H}` }, 'data-i': i });
    const notes = h('div', { class: 'small notes' });
    box.append(frame, h('div', { class: 'slide-num' }, `Diapositiva ${i + 1}`), notes);
    return { frame, slide, notes, done: false };
  });
  const fit = (f) => { const s = f.frame.clientWidth / model.W; const el = f.frame.firstElementChild; if (el) el.style.transform = `scale(${s})`; };
  const layout = () => { const w = Math.min(960, screen.body.clientWidth - 24) * zoom; frames.forEach((f) => { f.frame.style.width = w + 'px'; fit(f); }); ctl.update(); };
  const set = (z, a) => { z = Math.max(0.5, Math.min(5, z)); keepAnchor(screen.body, frames.map((f) => f.frame), a, () => { zoom = z; layout(); }); };
  const ctl = zoomControl({ get: () => zoom, set, fits: [{ label: 'Ajustar al ancho', value: () => 1 }] });
  attachZoom({ scroller: screen.body, content: box, get: () => zoom, set });

  const io = new IntersectionObserver(async (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const f = frames[+e.target.dataset.i];
      if (f.done) continue;
      f.done = true;
      try {
        f.frame.append(await renderSlide(model, f.slide));
        fit(f);
        const t = await slideNotes(model, f.slide);
        if (t) f.notes.textContent = 'Notas: ' + t;
      } catch (err) {
        console.warn(err);
        f.frame.append(h('div', { class: 'empty', style: { margin: '20px' } }, 'No se pudo mostrar esta diapositiva.'));
      }
    }
  }, { root: screen.body, rootMargin: '600px 0px' });
  frames.forEach((f) => io.observe(f.frame));
  const current = () => { const r = screen.body.getBoundingClientRect(), y = r.top + r.height * 0.2; const i = frames.findIndex((f) => f.frame.getBoundingClientRect().bottom > y); return i < 0 ? n - 1 : i; };
  const goTo = (i) => frames[Math.max(0, Math.min(n - 1, i))].frame.scrollIntoView({ block: 'start' });
  const ind = h('span', { class: 'page-ind' }, `1 / ${n}`);
  screen.body.addEventListener('scroll', () => { ind.textContent = `${current() + 1} / ${n}`; }, { passive: true });
  const play = () => present(model, current(), goTo);
  screen.el.append(h('div', { class: 'toolbar bottom' }, h('button', { type: 'button', class: 'btn sm', onclick: play, html: icon('play') + '<span>Presentar</span>' }), ind, h('span', { class: 'grow' }), ctl.node));
  const ro = new ResizeObserver(layout); ro.observe(screen.body);
  layout();
  screen.onClose = () => { io.disconnect(); ro.disconnect(); };
  screen.keys = [{ keys: ['f5', 'p'], show: 'F5', label: 'Presentar', group: 'Diapositivas', run: play }, { keys: ['arrowright', 'pagedown'], label: 'Siguiente', group: 'Diapositivas', run: () => goTo(current() + 1) }, { keys: ['arrowleft', 'pageup'], label: 'Anterior', group: 'Diapositivas', run: () => goTo(current() - 1) }, ...ctl.keys];
  return { menu: [{ label: 'Presentar a pantalla completa', icon: 'play', run: play }], info: () => [['Diapositivas', n], ['Tamaño', `${Math.round(model.W)} × ${Math.round(model.H)} px`], ['Vista', 'Simplificada, sin animaciones']] };
}

/** Presentación: una diapositiva por pantalla; se avanza tocando, deslizando o con el teclado. */
function present(model, start, onEnd) {
  const n = model.slides.length;
  let i = start, token = 0;
  const holder = h('div', { class: 'present-slide', style: { width: model.W + 'px', height: model.H + 'px' } });
  const count = h('span', { class: 'page-ind' });
  const ui = h('div', { class: 'present-ui' }, iconBtn('left', 'Anterior', () => go(-1)), count, iconBtn('right', 'Siguiente', () => go(1)), iconBtn('close', 'Terminar', () => screen.close()));
  const screen = openScreen({ title: 'Presentación', build: (s) => { s.el.classList.add('present'); s.body.append(holder); s.el.append(ui); } });
  const fit = () => { const r = screen.el.getBoundingClientRect(); const k = Math.min(r.width / model.W, r.height / model.H); holder.style.transform = `translate(-50%, -50%) scale(${k})`; };
  async function show() {
    const t = ++token;
    count.textContent = `${i + 1} / ${n}`;
    const el = await renderSlide(model, model.slides[i]).catch(() => h('div', { class: 'empty' }, 'No se pudo mostrar esta diapositiva.'));
    if (t !== token) return;
    holder.replaceChildren(el); el.classList.add('fade-in'); fit();
  }
  const go = (d) => { const k = i + d; if (k < 0) return; if (k >= n) { screen.close(); return; } i = k; show(); };
  let down = null;
  screen.body.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  screen.body.addEventListener('pointerup', (e) => { if (!down) return; const dx = e.clientX - down[0]; down = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); else go(e.clientX < innerWidth * 0.3 ? -1 : 1); });
  const ro = new ResizeObserver(fit); ro.observe(screen.el);
  screen.keys = [{ keys: ['arrowright', ' ', 'enter', 'pagedown'], label: 'Siguiente', run: () => go(1) }, { keys: ['arrowleft', 'pageup', 'backspace'], label: 'Anterior', run: () => go(-1) }];
  screen.onClose = () => { ro.disconnect(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); onEnd(i); };
  screen.el.requestFullscreen?.().catch(() => {});
  show();
}
