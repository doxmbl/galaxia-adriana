// Modo lectura de un PDF: texto corrido con letra grande, márgenes cómodos y tres fondos.
import { h, iconBtn } from '../ui.js';
import { openScreen } from '../nav.js';
import { reflowZoom } from '../lib/zoom.js';
import { getPref, setPref } from '../lib/prefs.js';
import { canSpeak, startReading } from '../lib/speech.js';

export function openReader({ title, count, start, pageText }) {
  const screen = openScreen({ title, subtitle: 'Modo lectura', build: () => {} });
  const art = h('article', { class: 'reader-text' });
  screen.body.append(art);
  const parts = [];
  for (let i = 1; i <= count; i++) { const p = h('section', { 'data-p': i }, h('div', { class: 'small' }, `Página ${i}`)); parts.push(p); art.append(p); }
  const fill = async (p) => {
    if (p.dataset.ok) return; p.dataset.ok = 1;
    const t = await pageText(+p.dataset.p).catch(() => '');
    if (!t) p.append(h('p', { class: 'muted' }, 'Esta página no tiene texto (puede ser una imagen o un escaneo).'));
    for (const par of t.split(/\n{2,}/)) if (par.trim()) p.append(h('p', {}, par.trim()));
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) fill(e.target); }), { root: screen.body, rootMargin: '600px 0px' });
  const z = reflowZoom({ scroller: screen.body, target: art, initial: getPref('zoomRead') || 1.15, min: 0.8, max: 3, onChange: (v) => setPref('zoomRead', v) });
  const tones = [['', 'Claro'], ['sepia', 'Sepia'], ['dark', 'Oscuro']];
  const paint = () => { screen.body.dataset.tone = getPref('readTone') || ''; };
  const seg = h('div', { class: 'seg' }, tones.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String((getPref('readTone') || '') === v), onclick: (e) => { setPref('readTone', v); paint(); seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, l)));
  const current = () => { const r = screen.body.getBoundingClientRect(); return parts.findIndex((p) => p.getBoundingClientRect().bottom > r.top + 40); };
  if (canSpeak()) screen.addAction(iconBtn('speaker', 'Leer en voz alta', () => startReading(screen, { from: Math.max(0, current()), next: async (i) => (i < count ? { text: await pageText(i + 1), label: `Leyendo la página ${i + 1} de ${count}` } : null), onPart: (i) => parts[i].scrollIntoView({ block: 'start' }) })));
  screen.el.append(h('div', { class: 'toolbar bottom' }, seg, h('span', { class: 'grow' }), z.node));
  screen.keys = z.keys;
  screen.onClose = () => { io.disconnect(); screen.reader?.stop(); };
  paint();
  // Primero la página actual, para colocarse en ella sin saltos
  fill(parts[start - 1]).then(() => { parts[start - 1].scrollIntoView({ block: 'start' }); parts.forEach((p) => io.observe(p)); });
  return screen;
}
