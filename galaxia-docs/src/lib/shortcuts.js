// Atajos de teclado. Cada pantalla define screen.keys; los de la app (raíz) se registran una vez.
import { h, modal, closeTopModal, hasOpenModal } from '../ui.js';

let rootKeys = [];
let globalKeys = [];
let topScreen = () => null;

/** Un atajo: {keys: 'mod+s' | [...], label, group, run, typing: true si también vale mientras se escribe, show, hidden} */
export function setupShortcuts({ root, global, getTop }) {
  rootKeys = root; globalKeys = global; topScreen = getTop;
  document.addEventListener('keydown', onKey);
}

const isTyping = (el) => !!el && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|range|color|file)$/.test(el.type)));

function matches(e, combo) {
  const parts = combo.toLowerCase().split('+');
  if (combo.endsWith('++')) { parts.length = 0; parts.push(...combo.slice(0, -2).split('+'), '+'); }
  if (combo === '+') { parts.length = 0; parts.push('+'); }
  const key = parts.pop();
  const mod = parts.includes('mod'), shift = parts.includes('shift'), alt = parts.includes('alt');
  if (mod !== (e.ctrlKey || e.metaKey) || alt !== e.altKey) return false;
  const k = e.key.toLowerCase();
  // Los signos (+, ?, /) pueden necesitar Mayús según el teclado; en letras y teclas especiales sí se exige
  if (/^[a-z]$|^[a-z]{2,}|^f\d/.test(key) && shift !== e.shiftKey) return false;
  return k === key;
}

function onKey(e) {
  if (e.isComposing || e.defaultPrevented) return;
  if (hasOpenModal()) {
    if (e.key === 'Escape') { e.preventDefault(); closeTopModal(); }
    return;
  }
  const typing = isTyping(e.target);
  const top = topScreen();
  const list = [...(top ? top.keys || [] : rootKeys), ...globalKeys];
  for (const s of list) {
    if (typing && !s.typing) continue;
    if (![].concat(s.keys).some((c) => matches(e, c))) continue;
    if (s.when && !s.when()) continue;
    e.preventDefault();
    s.run(e);
    return;
  }
}

const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
const NAMES = { mod: mac ? '⌘' : 'Ctrl', shift: 'Mayús', alt: 'Alt', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', escape: 'Esc', delete: 'Supr', enter: 'Intro', pagedown: 'AvPág', pageup: 'RePág', home: 'Inicio', end: 'Fin', ' ': 'Espacio' };
const pretty = (s) => (s.show ? s.show.replace('Ctrl', NAMES.mod) : [].concat(s.keys)[0].split('+').map((k) => NAMES[k] || (k.length === 1 ? k.toUpperCase() : k.toUpperCase())).join(' ')).split(' ');

/** Hoja de ayuda con los atajos disponibles en la pantalla actual. */
export function showShortcutHelp() {
  const top = topScreen();
  const groups = new Map();
  for (const s of [...(top ? top.keys || [] : rootKeys), ...globalKeys]) {
    if (s.hidden) continue;
    const g = s.group || (top ? 'Esta pantalla' : 'Inicio');
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(s);
  }
  const body = h('div', { class: 'keys-help' },
    h('p', { class: 'small', style: { marginTop: 0 } }, 'Funcionan con un teclado conectado o en la computadora.'),
    [...groups].map(([name, list]) => h('section', {}, h('h3', {}, name), list.map((s) => h('div', { class: 'key-row' }, h('span', {}, s.label), h('span', { class: 'kbds' }, pretty(s).map((k) => h('kbd', {}, k))))))));
  return modal({ title: 'Atajos de teclado', body, actions: [{ label: 'Cerrar', value: null, primary: true }] });
}
