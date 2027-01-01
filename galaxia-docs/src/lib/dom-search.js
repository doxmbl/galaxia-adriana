// Búsqueda de texto dentro de un documento ya dibujado (Word, texto, Markdown, hojas).
import { h, iconBtn } from '../ui.js';

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function domSearch(screen, root) {
  const input = h('input', { class: 'input', type: 'search', placeholder: 'Buscar en el documento', enterkeyhint: 'search', 'aria-label': 'Buscar en el documento' });
  const info = h('span', { class: 'small', style: { whiteSpace: 'nowrap' }, 'aria-live': 'polite' });
  const bar = h('div', { class: 'searchbar', hidden: true }, input, info, iconBtn('up', 'Resultado anterior', () => step(-1)), iconBtn('down', 'Resultado siguiente', () => step(1)), iconBtn('close', 'Cerrar búsqueda', () => close()));
  screen.el.insertBefore(bar, screen.body);
  let found = [], idx = -1, last = '';
  // Resaltado nativo: no modifica el documento. Si el navegador no lo tiene, se usa la selección.
  const hl = typeof Highlight === 'function' && window.CSS?.highlights;
  const paint = () => {
    if (!hl) return;
    CSS.highlights.set('hallazgo', new Highlight(...found.slice(0, 3000)));
    CSS.highlights.set('hallazgo-actual', new Highlight(...(found[idx] ? [found[idx]] : [])));
  };
  function run() {
    last = input.value.trim(); found = []; idx = -1;
    const q = plain(last);
    if (q) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode, raw = node.nodeValue;
        if (node.parentElement?.closest('style, script')) continue;
        let t = plain(raw);
        if (t.length !== raw.length) t = raw.toLowerCase();
        for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) { const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + q.length); found.push(r); }
      }
    }
    if (!found.length) { info.textContent = q ? 'Sin resultados' : ''; paint(); return; }
    step(1);
  }
  function step(d) {
    if (!found.length) return;
    idx = (idx + d + found.length) % found.length;
    info.textContent = `${idx + 1} de ${found.length}`;
    paint();
    const r = found[idx];
    if (!hl) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    r.startContainer.parentElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
  function close() { bar.hidden = true; found = []; if (hl) { CSS.highlights.delete('hallazgo'); CSS.highlights.delete('hallazgo-actual'); } info.textContent = ''; }
  const open = () => { bar.hidden = false; input.focus(); input.select(); };
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 220); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); if (input.value.trim() === last && found.length) step(e.shiftKey ? -1 : 1); else run(); } });
  return { open, close, keys: [
    { keys: 'escape', hidden: true, typing: true, when: () => !bar.hidden, run: close },
    { keys: 'mod+f', label: 'Buscar', group: 'Leer', typing: true, run: open },
  ] };
}
