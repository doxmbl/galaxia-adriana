// Pila de pantallas (visor, editores, herramientas) sobre las pestañas principales.
import { h, iconBtn, closeTopModal, hasOpenModal } from './ui.js';
import { isNative } from './save.js';

const stack = [];
let framed = false;
try { framed = window.top !== window.self; } catch { framed = true; }
const useHistory = !isNative() && !framed;

/**
 * Abre una pantalla. build(screen) debe rellenar screen.body / screen.bar.
 * screen.canClose = async () => boolean  (para avisar de cambios sin guardar)
 * screen.onClose = () => void            (limpieza)
 */
export function openScreen({ title, subtitle, badge, build, actions = [] }) {
  const titleBox = h('div', { class: 'title' }, badge || null, h('div', { style: { overflow: 'hidden' } }, h('b', {}, title), subtitle ? h('small', {}, subtitle) : null));
  const bar = h('header', { class: 'bar' }, iconBtn('back', 'Volver', () => requestClose()), titleBox, ...actions);
  const body = h('div', { class: 'screen-body' });
  const el = h('section', { class: 'screen' }, bar, body);
  const screen = {
    el, bar, body, titleBox, canClose: null, onClose: null,
    setTitle(t, sub) { titleBox.querySelector('b').textContent = t; const s = titleBox.querySelector('small'); if (s && sub != null) s.textContent = sub; },
    addAction(node) { bar.append(node); },
    close: () => requestClose(screen),
    forceClose: () => doClose(screen),
  };
  document.body.append(el);
  stack.push(screen);
  if (useHistory) history.pushState({ galaxiaScreen: stack.length }, '');
  try { build(screen); } catch (e) { console.error(e); }
  return screen;
}

function doClose(screen) {
  const i = stack.indexOf(screen);
  if (i < 0) return;
  stack.splice(i, 1);
  try { screen.onClose?.(); } catch (e) { console.error(e); }
  screen.el.remove();
}

let ignorePop = 0;
export async function requestClose(screen = stack[stack.length - 1]) {
  if (!screen) return false;
  if (screen.canClose && !(await screen.canClose())) return false;
  doClose(screen);
  if (useHistory) { ignorePop++; history.back(); }
  return true;
}

export const screenCount = () => stack.length;

export function initNavigation({ onBackAtRoot }) {
  if (useHistory) {
    window.addEventListener('popstate', async () => {
      if (ignorePop > 0) { ignorePop--; return; }
      if (hasOpenModal()) { closeTopModal(); history.pushState({ galaxiaScreen: stack.length }, ''); return; }
      const top = stack[stack.length - 1];
      if (!top) return;
      if (top.canClose && !(await top.canClose())) { history.pushState({ galaxiaScreen: stack.length }, ''); return; }
      doClose(top);
    });
  }
  // Teclado físico: Escape cierra el diálogo de arriba.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && hasOpenModal()) { e.preventDefault(); closeTopModal(); }
  });
  if (isNative()) {
    import('@capacitor/app').then(({ App }) => {
      App.addListener('backButton', async () => {
        if (hasOpenModal()) { closeTopModal(); return; }
        if (stack.length) { await requestClose(); return; }
        if (!onBackAtRoot()) App.exitApp();
      });
    }).catch(() => {});
  }
}
