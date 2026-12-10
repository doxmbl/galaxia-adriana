// Visor de PowerPoint: diapositivas escaladas al ancho de la pantalla, con notas.
import { h } from '../ui.js';
import { parsePptx, renderSlide, slideNotes } from '../lib/pptx-render.js';

export async function mount(screen, file) {
  const model = await parsePptx(file);
  const box = h('div', { class: 'slides' });
  screen.body.append(box);
  screen.el.insertBefore(h('div', { class: 'toolbar' }, h('span', { class: 'page-ind' }, `${model.slides.length} diapositivas`), h('span', { class: 'sep' }), h('span', { class: 'small', style: { whiteSpace: 'nowrap' } }, 'Vista simplificada')), screen.body);

  const frames = model.slides.map((slide, i) => {
    const frame = h('div', { class: 'slide-frame', style: { aspectRatio: `${model.W} / ${model.H}` }, 'data-i': i });
    const notes = h('div', { class: 'small', style: { maxWidth: '960px', width: '100%' } });
    box.append(frame, h('div', { class: 'slide-num' }, `Diapositiva ${i + 1}`), notes);
    return { frame, slide, notes, done: false };
  });

  const fit = (f) => {
    const s = f.frame.clientWidth / model.W;
    const el = f.frame.firstElementChild;
    if (el) el.style.transform = `scale(${s})`;
  };
  const io = new IntersectionObserver(async (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const f = frames[+e.target.dataset.i];
      if (f.done) continue;
      f.done = true;
      try {
        const el = await renderSlide(model, f.slide);
        f.frame.append(el);
        fit(f);
        const n = await slideNotes(model, f.slide);
        if (n) f.notes.textContent = 'Notas: ' + n;
      } catch (err) {
        console.warn(err);
        f.frame.append(h('div', { class: 'empty', style: { margin: '20px' } }, 'No se pudo mostrar esta diapositiva.'));
      }
    }
  }, { root: screen.body, rootMargin: '600px 0px' });
  frames.forEach((f) => io.observe(f.frame));
  const ro = new ResizeObserver(() => frames.forEach(fit));
  ro.observe(box);
  screen.onClose = () => { io.disconnect(); ro.disconnect(); };
  return { info: () => [['Diapositivas', model.slides.length], ['Tamaño', `${Math.round(model.W)} × ${Math.round(model.H)} px`]] };
}
