// Editor de documentos tipo Word: formato, listas, tablas, imágenes; guarda como DOCX, PDF, HTML, TXT o MD.
import { h, iconBtn, toast, toastError, progress, menuDialog, modal, formDialog, promptDialog, confirmDialog, pickFiles, blobToDataURL, loadImage, baseName, tick } from '../ui.js';
import { icon } from '../icons.js';
import { badge, detectKind } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { saveDraft, loadDraft, clearDraft } from '../store.js';
import { getPref, setPref } from '../lib/prefs.js';
import { sanitizeHtml } from '../lib/html-safe.js';
import { reflowZoom } from '../lib/zoom.js';
import { domSearch } from '../lib/dom-search.js';

export async function openWordEditor({ file = null, openFile, html = null, name = null } = {}) {
  let docName = name || (file ? baseName(file.name) : 'Documento nuevo');
  let dirty = false;
  const isNew = !file && html == null;

  const paper = h('div', { class: 'page-paper', contenteditable: 'true', spellcheck: 'true', 'data-placeholder': 'Empieza a escribir…', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Documento' });
  const stage = h('div', { class: 'word-stage' }, paper);

  const screen = openScreen({
    title: docName, subtitle: 'Editor de documentos', badge: badge('docx'),
    build: (s) => { s.body.append(stage); },
  });
  screen.titleBox.style.cursor = 'pointer';
  screen.titleBox.addEventListener('click', async () => {
    const v = await promptDialog({ title: 'Nombre del documento', value: docName });
    if (v && v.trim()) { docName = v.trim(); screen.setTitle(docName); }
  });

  // ---------- Selección ----------
  let savedRange = null;
  document.addEventListener('selectionchange', onSel);
  function onSel() {
    const sel = document.getSelection();
    if (sel.rangeCount && paper.contains(sel.anchorNode)) savedRange = sel.getRangeAt(0).cloneRange();
  }
  function restore() {
    // Si el cursor ya está en el documento, es el bueno (selectionchange llega con retraso al escribir rápido)
    const now = document.getSelection();
    if (document.activeElement === paper && now.rangeCount && paper.contains(now.anchorNode)) { savedRange = now.getRangeAt(0).cloneRange(); return; }
    paper.focus({ preventScroll: true });
    if (savedRange) { const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(savedRange); }
  }
  function exec(cmd, val = null, css = true) {
    restore();
    try { document.execCommand('styleWithCSS', false, css); } catch { /* nada */ }
    document.execCommand(cmd, false, val);
    markDirty();
    updateState();
  }
  const keep = { onpointerdown: (e) => e.preventDefault() };
  const tb = (name, label, fn) => iconBtn(name, label, fn, keep);

  // ---------- Barra de herramientas ----------
  const blockSel = h('select', { class: 'input', 'aria-label': 'Estilo de párrafo', onchange: () => { exec('formatBlock', blockSel.value === 'p' ? '<p>' : `<${blockSel.value}>`); } },
    h('option', { value: 'p' }, 'Normal'), h('option', { value: 'h1' }, 'Título 1'), h('option', { value: 'h2' }, 'Título 2'), h('option', { value: 'h3' }, 'Título 3'), h('option', { value: 'blockquote' }, 'Cita'), h('option', { value: 'pre' }, 'Código'));
  const sizeSel = h('select', { class: 'input', 'aria-label': 'Tamaño de letra', onchange: () => { setFontSize(sizeSel.value); } },
    h('option', { value: '' }, 'Tamaño'), ...[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48].map((n) => h('option', { value: n }, n + ' pt')));
  const colorInput = (label, cmd, initial) => {
    const bar = h('span', { class: 'bar-c', style: { background: initial } });
    const input = h('input', { type: 'color', value: initial, 'aria-label': label, oninput: () => { bar.style.background = input.value; }, onchange: () => exec(cmd, input.value) });
    return h('span', { class: 'icon-btn color-btn', title: label, html: icon(cmd === 'foreColor' ? 'text' : 'marker') }, bar, input);
  };
  const stateBtns = {};
  const toggle = (name, label, cmd) => { const b = tb(name, label, () => exec(cmd)); stateBtns[cmd] = b; return b; };

  const toolbar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Formato' },
    tb('undo', 'Deshacer', () => exec('undo')), tb('redo', 'Rehacer', () => exec('redo')), h('span', { class: 'sep' }),
    blockSel, sizeSel, h('span', { class: 'sep' }),
    toggle('bold', 'Negrita', 'bold'), toggle('italic', 'Cursiva', 'italic'), toggle('underline', 'Subrayado', 'underline'), toggle('strike', 'Tachado', 'strikeThrough'),
    colorInput('Color de texto', 'foreColor', '#e6261f'), colorInput('Resaltado', 'hiliteColor', '#ffe066'), h('span', { class: 'sep' }),
    toggle('alignLeft', 'Alinear a la izquierda', 'justifyLeft'), toggle('alignCenter', 'Centrar', 'justifyCenter'), toggle('alignRight', 'Alinear a la derecha', 'justifyRight'), toggle('alignJustify', 'Justificar', 'justifyFull'), h('span', { class: 'sep' }),
    toggle('list', 'Lista con viñetas', 'insertUnorderedList'), toggle('listNum', 'Lista numerada', 'insertOrderedList'), tb('outdent', 'Reducir sangría', () => exec('outdent')), tb('indent', 'Aumentar sangría', () => exec('indent')), h('span', { class: 'sep' }),
    tb('table', 'Insertar tabla', insertTable), tb('image', 'Insertar imagen', insertImage), tb('signature', 'Insertar firma', insertSignature), tb('calendar', 'Insertar la fecha de hoy', () => exec('insertText', new Date().toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }))), tb('link', 'Insertar enlace', insertLink), tb('pageBreak', 'Salto de página', () => exec('insertHTML', '<div class="page-break" data-page-break="1"></div><p><br></p>')), tb('clear', 'Quitar formato', () => { exec('removeFormat'); exec('formatBlock', '<p>'); }),
  );
  screen.el.insertBefore(toolbar, screen.body);
  screen.addAction(iconBtn('search', 'Buscar', () => find.open()));
  screen.addAction(iconBtn('more', 'Más opciones', moreMenu));
  screen.addAction(h('button', { type: 'button', class: 'btn primary save-btn', 'aria-label': 'Guardar', onclick: saveMenu }, 'Guardar'));

  // Zoom (la letra crece y las líneas se reacomodan), palabras y búsqueda
  const zoomer = reflowZoom({ scroller: screen.body, target: paper, initial: getPref('zoomWord') || 1, min: 0.5, max: 3, onChange: (v) => setPref('zoomWord', v) });
  const words = h('span', { class: 'small grow' });
  let wt = 0;
  const countWords = () => { clearTimeout(wt); wt = setTimeout(() => { const c = (paper.innerText.match(/\S+/g) || []).length; words.textContent = `${c.toLocaleString('es')} ${c === 1 ? 'palabra' : 'palabras'}`; }, 300); };
  screen.el.append(h('div', { class: 'toolbar bottom tight' }, words, zoomer.node));
  const find = domSearch(screen, paper);
  const style = (tag) => () => exec('formatBlock', `<${tag}>`);
  screen.keys = [...find.keys,
    ...[
      { keys: 'mod+s', label: 'Guardar como…', run: saveMenu }, { keys: 'mod+h', label: 'Buscar y reemplazar', run: () => findReplace() },
      { keys: 'mod+b', label: 'Negrita', run: () => exec('bold') }, { keys: 'mod+i', label: 'Cursiva', run: () => exec('italic') }, { keys: 'mod+u', label: 'Subrayado', run: () => exec('underline') },
      { keys: 'mod+k', label: 'Insertar enlace', run: () => insertLink() },
      { keys: 'mod+alt+1', label: 'Título 1', run: style('h1') }, { keys: 'mod+alt+2', label: 'Título 2', run: style('h2') }, { keys: 'mod+alt+3', label: 'Título 3', run: style('h3') }, { keys: 'mod+alt+0', label: 'Texto normal', run: style('p') },
      { keys: 'mod+shift+l', label: 'Lista con viñetas', run: () => exec('insertUnorderedList') },
    ].map((k) => ({ group: 'Documento', typing: true, ...k })),
    ...zoomer.keys.map((k) => ({ ...k, typing: true, keys: k.keys.filter((x) => x.startsWith('mod')) }))];

  function updateState() {
    for (const [cmd, b] of Object.entries(stateBtns)) {
      let on = false; try { on = document.queryCommandState(cmd); } catch { /* nada */ }
      b.classList.toggle('on', on);
    }
    try {
      const v = (document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '');
      blockSel.value = ['h1', 'h2', 'h3', 'blockquote', 'pre'].includes(v) ? v : 'p';
    } catch { /* nada */ }
  }
  paper.addEventListener('keyup', updateState);
  paper.addEventListener('mouseup', updateState);
  paper.addEventListener('touchend', () => setTimeout(updateState, 50));

  function setFontSize(pt) {
    if (!pt) return;
    restore();
    try { document.execCommand('styleWithCSS', false, false); } catch { /* nada */ }
    document.execCommand('fontSize', false, '7');
    paper.querySelectorAll('font[size="7"]').forEach((f) => {
      const span = document.createElement('span');
      span.style.fontSize = pt + 'pt';
      span.append(...f.childNodes);
      f.replaceWith(span);
    });
    paper.querySelectorAll('span[style*="xxx-large"]').forEach((s) => { s.style.fontSize = pt + 'pt'; });
    sizeSel.value = '';
    markDirty();
  }

  async function insertTable() {
    const v = await formDialog({ title: 'Insertar tabla', fields: [
      { key: 'rows', label: 'Filas', type: 'number', value: 3, min: 1, max: 100 },
      { key: 'cols', label: 'Columnas', type: 'number', value: 3, min: 1, max: 12 },
      { key: 'header', label: 'Primera fila como encabezado', type: 'checkbox', value: true },
    ] });
    if (!v) return;
    const rows = Math.max(1, Math.min(100, v.rows | 0)), cols = Math.max(1, Math.min(12, v.cols | 0));
    let html = '<table><tbody>';
    for (let r = 0; r < rows; r++) {
      html += '<tr>' + Array.from({ length: cols }, () => (r === 0 && v.header ? '<th><br></th>' : '<td><br></td>')).join('') + '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    exec('insertHTML', html);
  }

  async function insertImage() {
    const [f] = await pickFiles({ accept: 'image/*' });
    if (!f) return;
    try {
      const url = await blobToDataURL(f);
      const img = await loadImage(url);
      const max = 1600;
      let out = url;
      if (img.naturalWidth > max || f.size > 1.5e6) {
        const s = Math.min(1, max / img.naturalWidth);
        const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL('image/jpeg', 0.88);
      }
      exec('insertHTML', `<img src="${out}" alt="">`);
    } catch (e) { toastError(e, 'No se pudo insertar la imagen'); }
  }

  async function insertSignature() {
    const range = savedRange;
    const { chooseSignature } = await import('../screens/signature.js');
    const sig = await chooseSignature();
    if (!sig) return;
    savedRange = range;
    const w = Math.round(sig.kind === 'iniciales' ? 70 : Math.min(240, 72 * (sig.w / sig.h)));
    exec('insertHTML', `<img src="${sig.url}" width="${w}" alt="Firma">`);
  }

  async function insertLink() {
    const range = savedRange;
    let url = await promptDialog({ title: 'Insertar enlace', label: 'Dirección web', placeholder: 'https://…', type: 'url' });
    if (!url) return;
    url = url.trim();
    if (!/^(https?:|mailto:)/i.test(url)) url = 'https://' + url;
    savedRange = range;
    if (!range || range.collapsed) exec('insertHTML', `<a href="${url.replace(/"/g, '%22')}">${url.replace(/</g, '&lt;')}</a>&nbsp;`);
    else exec('createLink', url);
  }

  // ---------- Guardar ----------
  async function saveMenu() {
    const v = await menuDialog('Guardar como', [
      { label: 'Word (.docx)', sub: 'Editable en Word, Google Docs o LibreOffice', icon: 'doc', value: 'docx' },
      { label: 'PDF', sub: 'Con texto seleccionable', icon: 'file', value: 'pdf' },
      { label: 'Página web (.html)', icon: 'link', value: 'html' },
      { label: 'Markdown (.md)', icon: 'text', value: 'md' },
      { label: 'Texto sin formato (.txt)', icon: 'text', value: 'txt' },
    ]);
    if (!v) return;
    const prog = progress('Guardando', 'Preparando el documento…');
    try {
      await tick();
      const pageSize = getPref('pageSize');
      let blob;
      if (v === 'docx' || v === 'pdf') {
        const { htmlToBlocks } = await import('../convert/blocks.js');
        const blocks = htmlToBlocks(paper);
        if (v === 'docx') { const { blocksToDocx } = await import('../convert/docx-writer.js'); blob = await blocksToDocx(blocks, { title: docName, pageSize }); }
        else { const { blocksToPdf } = await import('../convert/pdf-writer.js'); blob = await blocksToPdf(blocks, { title: docName, pageSize }); }
      } else if (v === 'html') {
        blob = new Blob([htmlDocument(docName, paper.innerHTML)], { type: 'text/html' });
      } else if (v === 'md') {
        const { htmlToMarkdown } = await import('../convert/html-md.js');
        blob = new Blob([htmlToMarkdown(paper)], { type: 'text/markdown' });
      } else {
        blob = new Blob([paper.innerText.replace(/\n{3,}/g, '\n\n')], { type: 'text/plain' });
      }
      prog.close();
      dirty = false;
      if (isNew) clearDraft('word');
      await deliver(blob, `${docName}.${v}`, { openFile });
    } catch (e) { prog.close(); toastError(e, 'No se pudo guardar'); }
  }

  async function moreMenu() {
    const v = await menuDialog('Documento', [
      { label: 'Buscar y reemplazar', icon: 'search', value: 'find' },
      { label: 'Traducir', sub: 'Lo seleccionado o todo el documento', icon: 'translate', value: 'translate' },
      { label: 'Tamaño de página', sub: getPref('pageSize') === 'Letter' ? 'Carta' : 'A4', icon: 'file', value: 'page' },
      { label: 'Contar palabras', icon: 'info', value: 'count' },
      { label: 'Insertar línea horizontal', icon: 'pageBreak', value: 'hr' },
    ]);
    if (v === 'find') findReplace();
    else if (v === 'translate') translateHere();
    else if (v === 'page') {
      const r = await formDialog({ title: 'Tamaño de página', fields: [{ key: 'size', label: 'Al guardar en Word o PDF', type: 'seg', value: getPref('pageSize'), options: [{ value: 'A4', label: 'A4' }, { value: 'Letter', label: 'Carta' }] }] });
      if (r) setPref('pageSize', r.size);
    } else if (v === 'count') {
      const t = paper.innerText;
      modal({ title: 'Estadísticas', body: h('div', {}, h('p', {}, `Palabras: ${(t.match(/\S+/g) || []).length}`), h('p', {}, `Caracteres: ${t.replace(/\n/g, '').length}`), h('p', {}, `Párrafos: ${paper.querySelectorAll('p, h1, h2, h3, li').length}`)), actions: [{ label: 'Cerrar', value: null, primary: true }] });
    } else if (v === 'hr') exec('insertHTML', '<hr><p><br></p>');
  }

  async function translateHere() {
    const range = savedRange, picked = range && !range.collapsed ? range.toString().trim() : '';
    const { openTranslator } = await import('../screens/translator.js');
    if (picked) { openTranslator({ text: picked, openFile, onUse: (t) => { const sel = document.getSelection(); paper.focus({ preventScroll: true }); sel.removeAllRanges(); sel.addRange(range); exec('insertText', t); } }); return; }
    if (!paper.innerText.trim()) { openTranslator({ openFile }); return; }
    openTranslator({ file: new File([htmlDocument(docName, paper.innerHTML)], docName + '.html', { type: 'text/html' }), openFile });
  }

  async function findReplace() {
    const v = await formDialog({ title: 'Buscar y reemplazar', ok: 'Reemplazar todo', fields: [
      { key: 'find', label: 'Buscar', value: '' },
      { key: 'rep', label: 'Reemplazar por', value: '' },
      { key: 'case', label: 'Distinguir mayúsculas', type: 'checkbox', value: false },
    ] });
    if (!v || !v.find) return;
    const re = new RegExp(v.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), v.case ? 'g' : 'gi');
    let count = 0;
    const walker = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const m = n.nodeValue.match(re);
      if (m) { count += m.length; n.nodeValue = n.nodeValue.replace(re, v.rep); }
    }
    if (count) markDirty();
    toast(count ? `${count} ${count === 1 ? 'reemplazo' : 'reemplazos'}` : 'No se encontró el texto');
  }

  // ---------- Cambios y borrador ----------
  let draftTimer = 0;
  function markDirty() {
    dirty = true;
    if (isNew) { clearTimeout(draftTimer); draftTimer = setTimeout(() => saveDraft('word', { html: paper.innerHTML, name: docName }), 1200); }
  }
  paper.addEventListener('input', () => { markDirty(); countWords(); });
  paper.addEventListener('paste', (e) => {
    // Pegar contenido limpio (sin scripts ni estilos extraños)
    const htmlData = e.clipboardData?.getData('text/html');
    if (htmlData) { e.preventDefault(); document.execCommand('insertHTML', false, sanitizeHtml(htmlData)); markDirty(); }
  });
  screen.canClose = async () => !dirty || confirmDialog('Hay cambios sin guardar. Si sales ahora se perderán.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  screen.onClose = () => { find.close(); document.removeEventListener('selectionchange', onSel); clearTimeout(draftTimer); };

  // ---------- Contenido inicial ----------
  if (html != null) paper.innerHTML = sanitizeHtml(html);
  else if (file) {
    paper.innerHTML = '<p>Cargando…</p>';
    paper.contentEditable = 'false';
    try {
      const kind = await detectKind(file);
      const { anyToHtml } = await import('../convert/to-html.js');
      paper.innerHTML = await anyToHtml(file, kind);
      if (kind === 'docx') toast('Se conservan textos, títulos, listas, tablas e imágenes. Algunos estilos pueden simplificarse.');
    } catch (e) { paper.innerHTML = '<p><br></p>'; toastError(e, 'No se pudo cargar el documento'); }
    paper.contentEditable = 'true';
  } else {
    const draft = loadDraft('word');
    if (draft?.value?.html && draft.value.html.replace(/<[^>]+>/g, '').trim()) {
      const ok = await confirmDialog('Hay un documento que no llegaste a guardar. ¿Quieres recuperarlo?', { title: 'Borrador encontrado', ok: 'Recuperar' });
      if (ok) { paper.innerHTML = sanitizeHtml(draft.value.html); docName = draft.value.name || docName; screen.setTitle(docName); dirty = true; }
      else clearDraft('word');
    }
    if (!paper.innerHTML.trim()) paper.innerHTML = '<p><br></p>';
  }
  countWords();
  setTimeout(() => { if (isNew) paper.focus(); }, 300);
  return screen;
}

export function htmlDocument(title, body) {
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>body{font:16px/1.55 Calibri,Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #9aa3b2;padding:6px 8px;vertical-align:top}img{max-width:100%}blockquote{border-left:4px solid #c9ced6;margin:.6em 0;padding-left:1em;color:#444}.page-break{page-break-before:always}</style>
</head><body>
${body}
</body></html>`;
}
