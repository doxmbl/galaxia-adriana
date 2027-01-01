// Sellos: textos habituales con marco, o uno propio con fecha.
import { h, modal, formDialog } from '../ui.js';
import { getPref, setPref } from '../lib/prefs.js';

const STAMPS = [['APROBADO', '#00875a'], ['PAGADO', '#00875a'], ['RECIBIDO', '#1450d2'], ['REVISADO', '#1450d2'], ['CONFIDENCIAL', '#c81e18'], ['URGENTE', '#c81e18'], ['ANULADO', '#c81e18'], ['BORRADOR', '#5b6270'], ['COPIA', '#5b6270'], ['ORIGINAL', '#5b46c9']];

export function drawStamp(text, color, date = '') {
  const c = document.createElement('canvas');
  let ctx = c.getContext('2d');
  const F = '800 92px Figtree, Arial, sans-serif', D = '600 38px Figtree, Arial, sans-serif';
  ctx.font = F;
  const w = Math.max(ctx.measureText(text).width, 200) + 110, hh = date ? 212 : 164;
  c.width = Math.ceil(w); c.height = hh;
  ctx = c.getContext('2d');
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 10; ctx.beginPath(); ctx.roundRect(9, 9, w - 18, hh - 18, 24); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(22, 22, w - 44, hh - 44, 14); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = F; ctx.fillText(text, w / 2, date ? 90 : hh / 2 + 5);
  if (date) { ctx.font = D; ctx.fillText(date, w / 2, 160); }
  return { url: c.toDataURL('image/png'), w: c.width, h: c.height };
}

export async function stampDialog() {
  const today = new Date().toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
  const withDate = h('input', { type: 'checkbox', checked: !!getPref('stampDate') });
  const custom = getPref('stampText');
  const list = custom ? [[custom.text, custom.color], ...STAMPS] : STAMPS;
  const grid = h('div', { class: 'stamp-grid' });
  let pick;
  const paint = () => { grid.innerHTML = ''; for (const [t, c] of list) { const s = drawStamp(t, c, withDate.checked ? today : ''); grid.append(h('button', { type: 'button', class: 'sig-card', 'aria-label': 'Sello ' + t, onclick: () => pick(s) }, h('img', { src: s.url, alt: '' }))); } };
  withDate.addEventListener('change', () => { setPref('stampDate', withDate.checked); paint(); });
  const v = await modal({ title: 'Sellos', noFocus: true, body: h('div', {}, h('label', { class: 'check' }, withDate, 'Añadir la fecha de hoy'), grid), actions: [{ label: 'Cancelar', value: null }, { label: 'Texto propio', value: 'own' }], onOpen: (_, close) => { pick = close; paint(); } });
  if (v !== 'own') return v || null;
  const f = await formDialog({ title: 'Sello propio', fields: [{ key: 'text', label: 'Texto', value: custom?.text || '', placeholder: 'ENTREGADO' }, { key: 'color', label: 'Color', type: 'color', value: custom?.color || '#1450d2' }] });
  if (!f || !f.text.trim()) return null;
  const text = f.text.trim().slice(0, 28).toUpperCase();
  setPref('stampText', { text, color: f.color });
  return drawStamp(text, f.color, withDate.checked ? today : '');
}
