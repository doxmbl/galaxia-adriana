// Pestaña y pantalla de conversión: elegir archivo, formato de destino, opciones y convertir.
import { illo, banner } from '../lib/illo.js';
import { h, toastError, progress, pickFiles, formatBytes, tick, iconBtn } from '../ui.js';
import { icon } from '../icons.js';
import { KINDS, OUTPUTS, ACCEPT_ALL, acceptFor, badge, badgeForFile, detectKind } from '../formats.js';
import { ROUTES, MULTI, optionsFor } from '../convert/index.js';
import { openScreen } from '../nav.js';
import { deliver } from '../save.js';

const FROM_ORDER = ['pdf', 'docx', 'xlsx', 'csv', 'pptx', 'image', 'txt', 'md', 'html', 'json'];
const TO_ORDER = ['pdf', 'docx', 'xlsx', 'pptx', 'csv', 'ods', 'jpg', 'png', 'webp', 'txt', 'html', 'md', 'json'];

export function renderConvertTab(main, { openFile }) {
  const total = Object.values(ROUTES).reduce((s, r) => s + r.length, 0);
  const head = h('tr', {}, h('th', {}, ''), TO_ORDER.map((t) => h('th', { scope: 'col', title: OUTPUTS[t].label }, t.toUpperCase())));
  const rows = FROM_ORDER.map((f) => h('tr', {},
    h('th', { scope: 'row' }, h('span', { class: 'row', style: { gap: '8px', flexWrap: 'nowrap' } }, h('span', { class: 'dot', style: { '--c': KINDS[f].color } }), KINDS[f].label)),
    TO_ORDER.map((t) => {
      const ok = ROUTES[f].includes(t);
      return h('td', {}, ok ? h('button', { type: 'button', 'aria-label': `${KINDS[f].label} a ${OUTPUTS[t].label}`, title: `${KINDS[f].label} → ${OUTPUTS[t].label}`, onclick: () => start(f, t), html: `<span class="dot" style="--c:${OUTPUTS[t].color}"></span>` }) : null);
    })));

  async function start(from, to) {
    const files = await pickFiles({ accept: acceptFor(from), multiple: MULTI.has(from) });
    if (files.length) openConvertScreen({ files, target: to, openFile });
  }

  const popular = [['pdf', 'docx'], ['docx', 'pdf'], ['xlsx', 'pdf'], ['image', 'pdf'], ['pdf', 'xlsx'], ['pdf', 'jpg'], ['pptx', 'pdf'], ['csv', 'xlsx']];
  main.append(h('div', { class: 'wrap' },
    h('h1', {}, 'Convertir'),
    h('p', { class: 'lead' }, `Elige un archivo y el formato que necesitas. ${total} combinaciones, todas dentro del teléfono.`),
    banner('convertir'),
    h('button', { class: 'btn primary block', type: 'button', style: { marginTop: '12px', minHeight: '54px', fontSize: '17px' }, onclick: async () => {
      const files = await pickFiles({ accept: ACCEPT_ALL, multiple: true });
      if (files.length) openConvertScreen({ files, openFile });
    }, html: icon('open') + '<span>Elegir archivo</span>' }),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Las más usadas')),
      h('div', { class: 'targets' }, popular.map(([f, t]) => h('button', { class: 'target', type: 'button', style: { flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }, onclick: () => start(f, t) },
        h('span', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap' } }, badge(f, 'sm'), h('span', { html: icon('right'), style: { color: 'var(--muted)', display: 'inline-flex' } }), badge(t, 'sm')),
        h('span', {}, `${KINDS[f].label} a ${OUTPUTS[t].label.replace('Imagen ', '')}`))))),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Todas las conversiones')),
      h('p', { class: 'small', style: { marginTop: '-6px' } }, 'Filas: formato de origen. Columnas: formato de destino. Toca un punto para empezar.'),
      h('div', { class: 'matrix-wrap' }, h('table', { class: 'matrix' }, h('thead', {}, head), h('tbody', {}, rows)))),
  ));
}

export function openConvertScreen({ file = null, files = null, target = null, openFile }) {
  let list = files ? [...files] : file ? [file] : [];
  let from = null;
  let to = target;
  let optValues = {};

  const screen = openScreen({ title: 'Convertir', subtitle: 'Elige el formato de destino', build: () => {} });
  const body = h('div', { class: 'wrap' });
  screen.body.append(body);
  const convertBtn = h('button', { class: 'btn primary', type: 'button', style: { flex: '1' }, onclick: run, html: icon('convert') + '<span>Convertir</span>' });
  const foot = h('div', { class: 'footbar' }, convertBtn);
  screen.el.append(foot);

  async function setFiles(newFiles) {
    if (!newFiles.length) return;
    const kinds = await Promise.all(newFiles.map(detectKind));
    const k0 = kinds[0];
    if (!k0 || !ROUTES[k0]) { toastError({ userMessage: `No se puede convertir "${newFiles[0].name}".` }); return; }
    if (MULTI.has(k0)) {
      const imgs = newFiles.filter((_, i) => kinds[i] === k0);
      list = from === k0 ? [...list, ...imgs] : imgs;
    } else list = [newFiles[0]];
    from = k0;
    if (to && !ROUTES[from].includes(to)) to = null;
    if (!to) to = ROUTES[from][0];
    render();
  }

  function render() {
    body.innerHTML = '';
    if (!list.length) {
      body.append(illo('convertir', 'Elige un archivo', 'Después decides a qué formato pasarlo.'), h('button', { class: 'btn primary block', type: 'button', style: { marginTop: '12px' }, onclick: async () => setFiles(await pickFiles({ accept: ACCEPT_ALL, multiple: true })) }, 'Elegir archivo'));
      convertBtn.disabled = true;
      return;
    }
    convertBtn.disabled = !to;
    // Archivos elegidos
    const fileBox = h('div', { class: 'file-list' });
    list.forEach((f, i) => {
      fileBox.append(h('div', { class: 'item' }, badgeForFile(f.name, from),
        h('span', { class: 'meta' }, h('span', { class: 'name' }, f.name), h('span', { class: 'sub', style: { display: 'block' } }, formatBytes(f.size))),
        list.length > 1 ? iconBtn('up', 'Subir', () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(); } }) : null,
        list.length > 1 ? iconBtn('down', 'Bajar', () => { if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; render(); } }) : null,
        list.length > 1 ? iconBtn('close', 'Quitar', () => { list.splice(i, 1); render(); }) : null,
      ));
    });
    body.append(fileBox,
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: async () => { const f = await pickFiles({ accept: ACCEPT_ALL, multiple: true }); if (f.length) { list = []; from = null; setFiles(f); } }, html: icon('open') + '<span>Cambiar archivo</span>' }),
        MULTI.has(from) ? h('button', { class: 'btn', type: 'button', onclick: async () => setFiles(await pickFiles({ accept: acceptFor(from), multiple: true })), html: icon('plus') + '<span>Añadir imágenes</span>' }) : null,
      ));

    // Ruta (estación de origen → estación de destino)
    const fk = KINDS[from], tk = to ? OUTPUTS[to] : null;
    body.append(h('div', { class: 'route', 'aria-hidden': 'true' },
      h('div', { class: 'stn', style: { '--c': fk.color } }, h('span', { class: 'ring' }), fk.label),
      h('div', { class: 'trk', style: { '--a': fk.color, '--b': tk ? tk.color : 'var(--line)' } }),
      h('div', { class: 'stn' + (tk ? '' : ' empty'), style: { '--c': tk ? tk.color : 'var(--line)' } }, h('span', { class: 'ring' }), tk ? tk.label.replace('Imagen ', '') : '¿?'),
    ));

    body.append(h('h2', { style: { margin: '18px 0 10px' } }, 'Convertir a'));
    const grid = h('div', { class: 'targets', role: 'group', 'aria-label': 'Formato de destino' });
    for (const t of ROUTES[from]) {
      const o = OUTPUTS[t];
      grid.append(h('button', { class: 'target', type: 'button', 'aria-pressed': String(t === to), onclick: () => { to = t; optValues = {}; render(); } }, badge(t, 'sm'), h('span', {}, o.label, h('small', {}, '.' + o.ext))));
    }
    body.append(grid);

    // Opciones
    const fields = to ? optionsFor(from, to) : [];
    if (fields.length) {
      const box = h('div', { style: { marginTop: '22px' } }, h('h2', { style: { marginBottom: '10px' } }, 'Opciones'));
      for (const f of fields) {
        if (!(f.key in optValues)) optValues[f.key] = f.value;
        let control;
        if (f.type === 'seg') {
          control = h('div', { class: 'seg', role: 'group', 'aria-label': f.label });
          for (const o of f.options) control.append(h('button', { type: 'button', 'aria-pressed': String(optValues[f.key] === o.value), onclick: () => { optValues[f.key] = o.value; render(); } }, o.label));
        } else {
          control = h('input', { class: 'input', type: 'text', value: optValues[f.key] ?? '', placeholder: f.placeholder || '', oninput: (e) => { optValues[f.key] = e.target.value; } });
        }
        box.append(h('div', { class: 'field' }, h('span', {}, f.label), control, f.hint ? h('span', { class: 'small' }, f.hint) : null));
      }
      body.append(box);
    }
    if (MULTI.has(from) && list.length > 1 && ['pdf', 'docx', 'pptx'].includes(to)) body.append(h('p', { class: 'small' }, `Se unirán las ${list.length} imágenes en un solo archivo, en este orden.`));
    screen.setTitle('Convertir', `${fk.label} → ${tk ? tk.label : '…'}`);
  }

  async function run() {
    if (!list.length || !to) return;
    const prog = progress('Convirtiendo', 'Preparando…');
    try {
      await tick();
      const { convert } = await import('../convert/index.js');
      const res = await convert(list, from, to, optValues, (frac, msg) => prog.set(frac, msg));
      prog.close();
      await deliver(res.blob, res.name, { openFile: (f) => openFile(f), note: res.note });
    } catch (e) {
      prog.close();
      toastError(e, 'No se pudo convertir');
    }
  }

  if (list.length) setFiles(list); else render();
  return screen;
}
