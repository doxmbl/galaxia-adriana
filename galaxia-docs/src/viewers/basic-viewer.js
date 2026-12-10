// Visores sencillos: imágenes, texto, Markdown, HTML y JSON.
import { h, readAsText, loadImage } from '../ui.js';
import { sanitizeHtml, markdownToHtml } from '../lib/html-safe.js';

export async function mount(screen, file, kind) {
  if (kind === 'image') {
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    screen.body.append(h('div', { class: 'img-view' }, img));
    screen.onClose = () => URL.revokeObjectURL(url);
    return { info: () => [['Dimensiones', `${img.naturalWidth} × ${img.naturalHeight} px`]] };
  }
  const text = await readAsText(file);
  if (kind === 'md') {
    const box = h('article', { class: 'md-view', html: await markdownToHtml(text) });
    screen.body.append(box);
  } else if (kind === 'html') {
    // Se muestra en un marco aislado sin scripts
    const frame = h('iframe', { class: 'html-frame', sandbox: '', title: file.name, referrerpolicy: 'no-referrer' });
    frame.srcdoc = '<!DOCTYPE html><meta charset="utf-8"><style>body{font:16px/1.5 system-ui,sans-serif;padding:16px;max-width:760px;margin:auto;color:#111;background:#fff}img{max-width:100%}</style>' + sanitizeHtml(text);
    screen.body.style.overflow = 'hidden';
    screen.body.append(frame);
  } else if (kind === 'json') {
    let pretty = text;
    try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* se muestra tal cual */ }
    screen.body.append(h('pre', { class: 'text-view' }, pretty));
  } else {
    screen.body.append(h('pre', { class: 'text-view' }, text));
  }
  return {
    info: () => [['Líneas', text.split('\n').length], ['Palabras', (text.match(/\S+/g) || []).length], ['Caracteres', text.length]],
  };
}
