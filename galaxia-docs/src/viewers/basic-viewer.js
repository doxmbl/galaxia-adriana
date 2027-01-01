// Visores sencillos: imágenes, texto, Markdown, HTML y JSON, todos con zoom.
import { h, iconBtn, readAsText, loadImage, canvasToBlob, baseName } from '../ui.js';
import { sanitizeHtml, markdownToHtml } from '../lib/html-safe.js';
import { attachZoom, keepAnchor, zoomControl, reflowZoom } from '../lib/zoom.js';
import { domSearch } from '../lib/dom-search.js';
import { getPref, setPref } from '../lib/prefs.js';
import { canSpeak, startReading } from '../lib/speech.js';
import { updateRecent, recentId } from '../store.js';
import { deliver } from '../save.js';

export async function mount(screen, file, kind, ctx) {
  const bottom = (...c) => screen.el.append(h('div', { class: 'toolbar bottom' }, ...c));
  if (kind === 'image') return mountImage(screen, file, ctx, bottom);
  const text = await readAsText(file);
  const info = () => [['Líneas', text.split('\n').length], ['Palabras', (text.match(/\S+/g) || []).length], ['Caracteres', text.length]];

  if (kind === 'html') {
    // Se muestra en un marco aislado sin scripts
    const frame = h('iframe', { class: 'html-frame', sandbox: '', title: file.name, referrerpolicy: 'no-referrer' });
    frame.srcdoc = '<!DOCTYPE html><meta charset="utf-8"><style>body{font:16px/1.5 system-ui,sans-serif;padding:16px;max-width:760px;margin:auto;color:#111;background:#fff}img{max-width:100%}</style>' + sanitizeHtml(text);
    screen.body.style.overflow = 'hidden';
    screen.body.append(frame);
    let z = 1;
    const ctl = zoomControl({ get: () => z, max: 3, set: (v) => { z = v; Object.assign(frame.style, { width: 100 / z + '%', height: 100 / z + '%', transform: `scale(${z})`, transformOrigin: '0 0' }); ctl.update(); } });
    bottom(h('span', { class: 'grow' }), ctl.node);
    screen.keys = ctl.keys;
    return { info };
  }
  let node;
  if (kind === 'md') node = h('article', { class: 'md-view', html: await markdownToHtml(text) });
  else {
    let pretty = text;
    if (kind === 'json') { try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* se muestra tal cual */ } }
    node = h('pre', { class: 'text-view' }, pretty);
  }
  screen.body.append(node);
  const z = reflowZoom({ scroller: screen.body, target: node, initial: getPref('zoomText') || 1, onChange: (v) => setPref('zoomText', v), doubleTap: 1.6 });
  const find = domSearch(screen, node);
  bottom(h('span', { class: 'small grow' }, `${(text.match(/\S+/g) || []).length.toLocaleString('es')} palabras`), z.node);
  screen.keys = [...find.keys, ...z.keys];
  screen.onClose = () => { find.close(); screen.reader?.stop(); };
  return {
    search: find.open, info,
    menu: [kind !== 'json' && canSpeak() ? { label: 'Leer en voz alta', icon: 'speaker', run: () => { const parts = node.innerText.match(/[\s\S]{1,1800}(\n|$)/g) || []; startReading(screen, { next: async (i) => (parts[i] ? { text: parts[i], label: 'Leyendo…' } : null) }); } } : null],
  };
}

async function mountImage(screen, file, ctx, bottom) {
  let url = URL.createObjectURL(file);
  const img = await loadImage(url);
  img.alt = file.name; img.draggable = false;
  const box = h('div', { class: 'img-view' }, img);
  screen.body.append(box);
  let zoom = 1, rot = 0, blobNow = file;
  const fit = () => { const b = screen.body, w = b.clientWidth - 24, hh = b.clientHeight - 24; return Math.min(w / img.naturalWidth, hh / img.naturalHeight, 3); };
  const apply = () => { const k = fit() * zoom; img.style.width = Math.max(1, img.naturalWidth * k) + 'px'; img.style.maxWidth = 'none'; ctl.update(); };
  const set = (z, a) => { z = Math.max(0.5, Math.min(10, z)); keepAnchor(screen.body, [img], a, () => { zoom = z; apply(); }); };
  const ctl = zoomControl({ get: () => zoom, set, max: 10, levels: [1, 1.5, 2, 3, 4, 6, 8], fits: [{ label: 'Ajustar', value: () => 1 }, { label: 'Tamaño real', value: () => 1 / fit() / (devicePixelRatio || 1) }] });
  attachZoom({ scroller: screen.body, content: box, get: () => zoom, set, max: 10, doubleTap: 3 });

  async function rotate() {
    const c = document.createElement('canvas'); c.width = img.naturalHeight; c.height = img.naturalWidth;
    const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(img, 0, 0);
    const blob = await canvasToBlob(c, /png|webp|gif|svg/.test(file.type) ? 'image/png' : 'image/jpeg', 0.95);
    URL.revokeObjectURL(url); blobNow = blob; url = URL.createObjectURL(blob);
    await new Promise((r) => { img.onload = r; img.src = url; });
    rot = (rot + 90) % 360; zoom = 1; apply(); saveBtn.hidden = !rot;
  }
  const saveBtn = h('button', { type: 'button', class: 'btn sm', hidden: true, onclick: async () => { const b = blobNow; deliver(b, `${baseName(file.name)} (girada).${b.type === 'image/png' ? 'png' : 'jpg'}`, { openFile: ctx.openFile }); } }, 'Guardar girada');
  bottom(iconBtn('rotateCw', 'Girar', rotate), iconBtn('wand', 'Mejorar como documento', () => ctx.openTool('scan', file)), saveBtn, h('span', { class: 'grow' }), ctl.node);
  apply();
  const ro = new ResizeObserver(apply); ro.observe(screen.body);
  screen.onClose = () => { ro.disconnect(); URL.revokeObjectURL(url); };
  screen.keys = [{ keys: 'r', label: 'Girar', group: 'Imagen', run: rotate }, ...ctl.keys];
  // Miniatura para recientes
  try {
    const c = document.createElement('canvas'), k = 128 / Math.max(img.naturalWidth, img.naturalHeight);
    c.width = Math.max(1, img.naturalWidth * k); c.height = Math.max(1, img.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    updateRecent(recentId(file), { thumb: c.toDataURL('image/jpeg', 0.75) }).then(() => window.dispatchEvent(new Event('galaxia-recent')));
  } catch { /* sin miniatura */ }
  return { info: () => [['Dimensiones', `${img.naturalWidth} × ${img.naturalHeight} px`]], menu: [{ label: 'Convertir en documento escaneado', sub: 'Recorta, endereza y aclara', icon: 'wand', run: () => ctx.openTool('scan', file) }] };
}
