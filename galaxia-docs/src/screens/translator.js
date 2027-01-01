// Traductor: texto o documentos completos, sin internet.
import { h, iconBtn, toast, toastError, modal, progress, pickFiles, formatBytes, baseName, tick, UserError } from '../ui.js';
import { icon } from '../icons.js';
import { openScreen } from '../nav.js';
import { deliver, isNative } from '../save.js';
import { acceptFor, badgeForFile, detectKind } from '../formats.js';
import { getPref, setPref } from '../lib/prefs.js';
import { canSpeak } from '../lib/speech.js';
import { LANGS, languages, ensureLanguages, keepBothWays, translateText, translateHtml, detectLanguage, cancelTranslation } from '../lib/translate.js';

const DOC_KINDS = ['docx', 'pdf', 'txt', 'md', 'html', 'pptx'];

export const pickTranslatable = async () => (await pickFiles({ accept: acceptFor(...DOC_KINDS) }))[0];

export async function openTranslator({ file = null, text = '', openFile, onUse } = {}) {
  let from = getPref('trFrom') || 'auto', to = getPref('trTo') || 'en';
  const screen = openScreen({ title: 'Traductor', subtitle: 'Funciona sin internet', build: () => {} });
  const wrap = h('div', { class: 'wrap narrow tr' });
  screen.body.append(wrap);
  let langs;
  try { langs = await languages(); } catch (e) { screen.setTitle('Traductor', ''); wrap.append(h('div', { class: 'empty' }, e.userMessage || 'El traductor no está disponible aquí.')); return screen; }
  if (!langs[to]) to = 'en'; if (from !== 'auto' && !langs[from]) from = 'auto';

  const fromBtn = h('button', { type: 'button', class: 'lang', onclick: () => chooseLang('from') });
  const toBtn = h('button', { type: 'button', class: 'lang', onclick: () => chooseLang('to') });
  const input = h('textarea', { class: 'tr-in', placeholder: 'Escribe o pega el texto', 'aria-label': 'Texto para traducir', maxlength: 20000 }, text);
  const output = h('div', { class: 'tr-out', 'aria-live': 'polite', lang: to });
  const status = h('span', { class: 'small grow' });
  const speak = (getText, getLang) => iconBtn('speaker', 'Escuchar', () => { const t = getText(); if (!t) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.slice(0, 1500)); u.lang = getLang(); speechSynthesis.speak(u); });
  const copyBtn = iconBtn('copy', 'Copiar la traducción', async () => { if (!result) return; try { await navigator.clipboard.writeText(result); toast('Traducción copiada'); } catch { const s = getSelection(); s.selectAllChildren(output); toast('Selecciona «Copiar» en el menú del texto.'); } });
  wrap.append(
    h('div', { class: 'lang-bar' }, fromBtn, iconBtn('swap', 'Intercambiar idiomas', swap, { class: 'icon-btn swap' }), toBtn),
    h('div', { class: 'tr-box' }, input, h('div', { class: 'row tr-tools' }, status, canSpeak() ? speak(() => input.value, () => source()) : null, iconBtn('close', 'Borrar el texto', () => { input.value = ''; run(); input.focus(); }))),
    h('div', { class: 'tr-box res' }, output, h('div', { class: 'row tr-tools' }, h('span', { class: 'grow' }), canSpeak() ? speak(() => result, () => to) : null, copyBtn,
      onUse ? h('button', { type: 'button', class: 'btn sm primary', onclick: () => { if (result) { onUse(result); screen.close(); } } }, 'Usar en el documento') : h('button', { type: 'button', class: 'btn sm', onclick: asDocument }, 'Pasar a Word'))),
    onUse ? null : h('button', { type: 'button', class: 'btn block doc-btn', onclick: () => pickDocument(), html: icon('doc') + '<span>Traducir un documento completo</span>' }),
    onUse ? null : h('p', { class: 'small', style: { textAlign: 'center' } }, 'Word, PDF, PowerPoint, texto, Markdown o HTML'),
    h('p', { class: 'small credit' }, 'Traducción automática: revisa los textos importantes. Motor Bergamot y modelos de Mozilla.'));

  let result = '', detected = null, job = 0, timer = 0, busy = false, again = false;
  const source = () => (from === 'auto' ? detected || (to === 'es' ? 'en' : 'es') : from);
  const paint = () => {
    fromBtn.textContent = from === 'auto' ? (detected ? `${LANGS[detected]} (detectado)` : 'Detectar idioma') : LANGS[from];
    toBtn.textContent = LANGS[to]; output.lang = to; output.dir = to === 'ar' ? 'rtl' : 'auto'; input.dir = 'auto';
  };
  const save = () => { setPref('trFrom', from); setPref('trTo', to); };
  function swap() {
    const s = source(); from = to; to = s; save(); detected = null;
    if (result) { input.value = result; result = ''; output.textContent = ''; }
    paint(); run();
  }
  async function chooseLang(which) {
    langs = await languages();
    const list = Object.keys(langs);
    const row = (id, label, sub, close) => h('button', { type: 'button', class: 'item slim' + (id === (which === 'from' ? from : to) ? ' active' : ''), onclick: () => close(id) }, h('span', { class: 'meta' }, h('span', { class: 'name', style: { display: 'block' } }, label), sub ? h('span', { class: 'sub', style: { display: 'block' } }, sub) : null), !langs[id] || langs[id].ready || langs[id].local ? null : h('span', { html: icon('download'), style: { color: 'var(--muted)' } }));
    const box = h('div', { class: 'list' });
    const v = await modal({ title: which === 'from' ? 'Traducir desde' : 'Traducir a', body: box, actions: [{ label: 'Cerrar', value: null }], onOpen: (_, close) => {
      if (which === 'from') box.append(row('auto', 'Detectar idioma', '', close));
      for (const l of list) box.append(row(l, LANGS[l], langs[l].ready || langs[l].local ? '' : `Descargar una vez: ${formatBytes(langs[l].size)}`, close));
    } });
    if (!v) return;
    if (which === 'from') { from = v; if (v === to) to = v === 'es' ? 'en' : 'es'; } else { to = v; if (v === from) from = v === 'es' ? 'en' : 'es'; }
    save(); detected = null; paint(); run();
  }
  /** Prepara los idiomas (pregunta antes de una descarga grande). */
  async function prepare(f, t) {
    const need = Object.entries(langs).filter(([l, v]) => (l === f || l === t) && !v.ready);
    if (!need.length) return true;
    if (need.some(([, v]) => !v.local)) {
      const ok = await modal({ title: 'Descargar idioma', body: `Para traducir de ${LANGS[f].toLowerCase()} a ${LANGS[t].toLowerCase()} hay que descargarlo una vez (unos ${formatBytes(need.reduce((s, [, v]) => s + v.size, 0))}). Después funciona sin internet.`, actions: [{ label: 'Ahora no', value: false }, { label: 'Descargar', value: true, primary: true }] });
      if (!ok) return false;
    }
    const prog = progress('Preparando el idioma', 'Solo la primera vez…');
    try { await ensureLanguages(f, t, (x, total) => prog.set(x, `${Math.round(x * 100)} % de ${formatBytes(total)}`), { both: isNative() }); langs = await languages(); return true; }
    catch (e) { toastError(e); return false; } finally { prog.close(); }
  }
  async function run() {
    clearTimeout(timer);
    const t = input.value;
    if (!t.trim()) { job++; result = ''; output.textContent = ''; status.textContent = ''; if (from === 'auto') detected = null; paint(); return; }
    if (from === 'auto') { const d = detectLanguage(t); if (d && langs[d]) detected = d; if (source() === to) { to = to === 'es' ? 'en' : 'es'; } paint(); }
    if (busy) { again = true; return; }
    busy = true;
    const me = ++job, f = source();
    try {
      if (!(await prepare(f, to))) return;
      status.textContent = 'Traduciendo…';
      const r = await translateText(t, f, to);
      if (me !== job) return;
      result = r; output.textContent = r;
      status.textContent = `${(t.match(/\S+/g) || []).length} palabras`;
      keepBothWays(f, to);
    } catch (e) { status.textContent = ''; if (!e.cancelled) toastError(e, 'No se pudo traducir'); } finally { busy = false; if (again) { again = false; run(); } }
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 550); });
  async function asDocument() {
    if (!result) { toast('Primero traduce un texto.'); return; }
    const { openWordEditor } = await import('../editors/word.js');
    const { textToHtml } = await import('../lib/html-safe.js');
    openWordEditor({ html: textToHtml(result), name: 'Traducción', openFile });
  }

  // ---------- Documentos ----------
  async function pickDocument(f) {
    if (!f) f = await pickTranslatable();
    if (!f) return;
    const prog = progress('Abriendo', 'Leyendo el documento…');
    let html, kind;
    try {
      await tick();
      kind = await detectKind(f);
      if (!DOC_KINDS.includes(kind)) throw new UserError('Ese formato no se puede traducir. Usa Word, PDF, PowerPoint, texto, Markdown o HTML.');
      const { anyToHtml } = await import('../convert/to-html.js');
      html = await anyToHtml(f, kind, (x, m) => prog.set(x, m));
    } catch (e) { prog.close(); toastError(e, 'No se pudo leer'); return; }
    prog.close();
    const plain = new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();
    if (!/\p{L}/u.test(plain)) { toast('Este documento no tiene texto que traducir. Si es un escaneo, la app no reconoce las letras.', 'err'); return; }
    let f0 = detectLanguage(plain); if (!langs[f0]) f0 = from === 'auto' ? 'es' : from;
    let t0 = to === f0 ? (f0 === 'es' ? 'en' : 'es') : to;
    const sel = (v) => h('select', { class: 'input' }, Object.keys(langs).map((l) => h('option', { value: l, selected: l === v }, LANGS[l])));
    const sF = sel(f0), sT = sel(t0), words = (plain.match(/\S+/g) || []).length;
    const fmt = await modal({ title: 'Traducir documento', noFocus: true, body: h('div', {}, h('div', { class: 'result' }, badgeForFile(f.name, kind), h('div', { class: 'meta' }, h('div', { class: 'name' }, f.name), h('div', { class: 'small' }, `${words.toLocaleString('es')} palabras`))),
      h('div', { class: 'grid2', style: { marginTop: '12px' } }, h('label', { class: 'field' }, h('span', {}, 'De'), sF), h('label', { class: 'field' }, h('span', {}, 'A'), sT)),
      h('p', { class: 'small', style: { margin: 0 } }, 'Se conservan títulos, negritas, listas, tablas e imágenes. El diseño exacto de la página puede cambiar.')),
      actions: [{ label: 'Crear PDF', value: 'pdf' }, { label: 'Crear Word', value: 'docx', primary: true }] });
    if (!fmt) return;
    f0 = sF.value; t0 = sT.value;
    if (f0 === t0) { toast('Elige dos idiomas distintos.'); return; }
    if (!(await prepare(f0, t0))) return;
    const p2 = progress('Traduciendo', 'Empezando…', { onCancel: cancelTranslation });
    try {
      const started = Date.now();
      const out = await translateHtml(html, f0, t0, (x) => { const left = Math.round((Date.now() - started) / x * (1 - x) / 1000); p2.set(x * 0.95, `${Math.round(x * 100)} %${x > 0.1 && left > 4 ? `, quedan unos ${left} s` : ''}`); });
      p2.set(0.97, 'Creando el archivo…'); await tick();
      const { htmlToBlocks } = await import('../convert/blocks.js');
      const box = h('div', { html: (await import('../lib/html-safe.js')).sanitizeHtml(out) });
      const blocks = htmlToBlocks(box), opts = { title: baseName(f.name), pageSize: getPref('pageSize') };
      const blob = fmt === 'docx' ? await (await import('../convert/docx-writer.js')).blocksToDocx(blocks, opts) : await (await import('../convert/pdf-writer.js')).blocksToPdf(blocks, opts);
      p2.close();
      await deliver(blob, `${baseName(f.name)} (${LANGS[t0].toLowerCase()}).${fmt}`, { openFile, note: fmt === 'pdf' && /^(ru|uk|ar|zh|ja|ko|hi)$/.test(t0) ? 'El PDF no incluye letras de este idioma. Para este caso es mejor crear un Word.' : null });
    } catch (e) { p2.close(); if (!e.cancelled) toastError(e, 'No se pudo traducir'); }
  }

  screen.keys = [{ keys: 'mod+enter', label: 'Traducir ahora', typing: true, run }, { keys: 'mod+shift+s', label: 'Intercambiar idiomas', typing: true, run: swap }];
  screen.onClose = () => { clearTimeout(timer); job++; if (canSpeak()) speechSynthesis.cancel(); };
  paint();
  if (file) pickDocument(file); else if (text) run(); else if (matchMedia('(pointer: fine)').matches) input.focus();
  return screen;
}
