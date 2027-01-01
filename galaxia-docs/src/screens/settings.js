// Ajustes: tema, documentos, privacidad y ayuda.
import { h, toast, confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { openScreen } from '../nav.js';
import { getPref, setPref, applyTheme, clearPositions } from '../lib/prefs.js';
import { clearRecent } from '../store.js';
import { showShortcutHelp } from '../lib/shortcuts.js';
import { countSignatures } from '../lib/signatures.js';

export function openSettings({ openTool, onChange }) {
  const seg = (key, options, after) => {
    const box = h('div', { class: 'seg' });
    for (const [value, label, ic] of options) {
      box.append(h('button', { type: 'button', 'aria-pressed': String(getPref(key) === value), onclick: (e) => {
        setPref(key, value);
        box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        after?.(); onChange?.();
      } }, ic ? h('span', { html: icon(ic), class: 'seg-ico' }) : null, label));
    }
    return box;
  };
  const sw = (key, label, sub, after) => {
    const input = h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: !!getPref(key), onchange: () => { setPref(key, input.checked); after?.(input.checked); onChange?.(); } });
    return h('label', { class: 'set-row' }, h('span', { class: 'meta' }, h('b', {}, label), h('span', { class: 'small', style: { display: 'block' } }, sub)), input);
  };
  const link = (ic, label, sub, run, danger) => h('button', { class: 'item', type: 'button', onclick: run, style: danger ? { color: 'var(--danger)' } : null },
    h('span', { html: icon(ic), style: { display: 'inline-flex', width: '42px', justifyContent: 'center' } }), h('span', { class: 'meta' }, h('span', { class: 'name', style: { display: 'block' } }, label), h('span', { class: 'sub', style: { display: 'block', whiteSpace: 'normal' } }, sub)));
  const nSig = countSignatures();

  const screen = openScreen({ title: 'Ajustes', build: (s) => {
    s.body.append(h('div', { class: 'wrap narrow' },
      h('section', {}, h('h2', {}, 'Aspecto'), h('p', { class: 'small' }, 'Automático sigue el modo claro u oscuro del teléfono.'),
        seg('theme', [['auto', 'Automático'], ['light', 'Claro', 'sun'], ['dark', 'Oscuro', 'moon']], applyTheme)),
      h('section', { class: 'section' }, h('h2', {}, 'Documentos'), h('p', { class: 'small' }, 'Tamaño de página al crear un Word o un PDF.'),
        seg('pageSize', [['A4', 'A4'], ['Letter', 'Carta']]),
        sw('resume', 'Seguir donde lo dejé', 'Abre cada PDF en la última página que leíste.', (on) => { if (!on) clearPositions(); }),
        sw('history', 'Guardar archivos recientes', 'Conserva una copia en este teléfono para volver a abrirlos.')),
      h('section', { class: 'section' }, h('h2', {}, 'Firmas y ayuda'), h('div', { class: 'list' },
        link('signature', 'Mis firmas', nSig ? `${nSig} ${nSig === 1 ? 'guardada' : 'guardadas'} en este teléfono` : 'Todavía no has guardado ninguna', () => openTool('signatures')),
        link('keyboard', 'Atajos de teclado', 'Para teclado Bluetooth o computadora', () => { screen.forceShortcutHelp(); }),
        link('trash', 'Vaciar recientes', 'Borra la lista y las copias guardadas', async () => {
          if (await confirmDialog('Se borrará la lista de recientes y las copias guardadas en este teléfono. Los archivos originales no se tocan.', { title: 'Vaciar recientes', ok: 'Vaciar', danger: true })) { await clearRecent(); clearPositions(); onChange?.(); toast('Recientes vaciados'); }
        }, true))),
      h('p', { class: 'small', style: { marginTop: '28px' } }, 'Docs Propio 2.0. Tus archivos y firmas se quedan en este teléfono; la app no los sube a ningún sitio.'),
    ));
  } });
  screen.forceShortcutHelp = showShortcutHelp;
  return screen;
}
