// Editor de texto plano (TXT, Markdown, HTML, JSON).
import { h, iconBtn, toast, readAsText, confirmDialog, menuDialog } from '../ui.js';
import { badgeForFile, detectKind, extOf } from '../formats.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';
import { reflowZoom } from '../lib/zoom.js';
import { getPref, setPref } from '../lib/prefs.js';

export async function openTextEditor({ file, openFile }) {
  const kind = await detectKind(file);
  const ext = extOf(file.name) || 'txt';
  const area = h('textarea', { class: 'text-view', spellcheck: kind === 'txt' || kind === 'md', style: { width: '100%', height: '100%', border: '0', resize: 'none', background: 'var(--bg)', color: 'var(--ink)', outline: 'none' }, 'aria-label': 'Contenido' });
  area.value = await readAsText(file);
  let dirty = false;
  area.addEventListener('input', () => { dirty = true; });
  const screen = openScreen({ title: file.name, subtitle: 'Editor de texto', badge: badgeForFile(file.name, kind), build: (s) => { s.body.append(area); s.body.style.overflow = 'hidden'; } });
  const save = async () => {
    if (kind === 'json') { try { JSON.parse(area.value); } catch (e) { toast('El JSON tiene un error: ' + e.message, 'err'); return; } }
    dirty = false;
    await deliver(new Blob([area.value], { type: file.type || 'text/plain' }), file.name.replace(/\.[^.]+$/, '') + '.' + ext, { openFile });
  };
  const z = reflowZoom({ scroller: area, target: area, initial: getPref('zoomText') || 1, max: 3, apply: (v) => { area.style.fontSize = 14 * v + 'px'; }, onChange: (v) => setPref('zoomText', v) });
  screen.el.append(h('div', { class: 'toolbar bottom tight' }, h('span', { class: 'grow' }), z.node));
  screen.keys = [{ keys: 'mod+s', label: 'Guardar', group: 'Texto', typing: true, run: save }, ...z.keys.map((k) => ({ ...k, typing: true, keys: k.keys.filter((x) => x.startsWith('mod')) }))];
  const saveBtn = h('button', { type: 'button', class: 'btn primary save-btn', 'aria-label': 'Guardar', onclick: save }, 'Guardar');
  if (kind === 'md') {
    screen.addAction(iconBtn('eye', 'Vista previa', async () => {
      const v = await menuDialog('Markdown', [{ label: 'Ver con formato', icon: 'eye', value: 'view' }, { label: 'Abrir en el editor de documentos', icon: 'doc', value: 'word' }]);
      if (!v) return;
      const f = new File([area.value], file.name, { type: 'text/markdown' });
      if (v === 'view') openFile(f, { skipRecent: true });
      else { const { openWordEditor } = await import('./word.js'); openWordEditor({ file: f, openFile }); }
    }));
  }
  screen.addAction(saveBtn);
  screen.canClose = async () => !dirty || confirmDialog('Hay cambios sin guardar.', { title: '¿Salir sin guardar?', ok: 'Salir', danger: true });
  return screen;
}
