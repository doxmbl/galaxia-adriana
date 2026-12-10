// Pestaña de herramientas.
import { h } from '../ui.js';
import { icon } from '../icons.js';

const GROUPS = [
  { title: 'Editar PDF', items: [
    ['pdf-annotate', 'Firmar y anotar', 'Texto, lápiz, resaltador, tapar, imagen y firma', 'signature', 'var(--c-word)'],
    ['pdf-organize', 'Organizar páginas', 'Girar, borrar, mover, duplicar e insertar', 'pages', 'var(--c-excel)'],
    ['pdf-merge', 'Unir PDF', 'Combina varios PDF e imágenes', 'merge', 'var(--c-pdf)'],
    ['pdf-split', 'Dividir PDF', 'Por rangos, cada N páginas o por página', 'split', 'var(--c-ppt)', true],
    ['pdf-watermark', 'Marca de agua', 'Texto en diagonal, centro o pie', 'droplet', 'var(--c-img)'],
    ['pdf-numbers', 'Numerar páginas', 'Página 1 de N, en la posición que elijas', 'hash', '#6b5bd6'],
    ['pdf-compress', 'Comprimir PDF', 'Reduce el tamaño para enviarlo', 'compress', 'var(--c-pdf)'],
    ['pdf-props', 'Propiedades del PDF', 'Título, autor y palabras clave', 'info', 'var(--c-txt)'],
  ] },
  { title: 'Convertir rápido', items: [
    ['pdf-to-word', 'PDF a Word', 'Texto editable o diseño exacto', 'doc', 'var(--c-word)'],
    ['word-to-pdf', 'Word a PDF', 'Conserva el diseño de las páginas', 'file', 'var(--c-pdf)'],
    ['pdf-to-excel', 'PDF a Excel', 'Reconstruye tablas', 'sheet', 'var(--c-excel)'],
    ['excel-to-pdf', 'Excel a PDF', 'Tablas listas para imprimir', 'file', 'var(--c-pdf)'],
    ['images-to-pdf', 'Imágenes a PDF', 'Fotos, escaneos y capturas', 'image', 'var(--c-img)'],
    ['pdf-to-images', 'PDF a imágenes', 'JPG o PNG por página', 'image', 'var(--c-img)'],
    ['ppt-to-pdf', 'PowerPoint a PDF', 'Una página por diapositiva', 'slides', 'var(--c-ppt)', true],
  ] },
  { title: 'Crear', items: [
    ['new-docx', 'Documento nuevo', 'Editor con formato, tablas e imágenes', 'doc', 'var(--c-word)'],
    ['new-xlsx', 'Hoja de cálculo nueva', 'Celdas, fórmulas y varias hojas', 'sheet', 'var(--c-excel)'],
  ] },
];

export function renderToolsTab(main, { openTool }) {
  const wrap = h('div', { class: 'wrap' }, h('h1', {}, 'Herramientas'), h('p', { class: 'lead' }, 'Todo se procesa en tu teléfono: nada se sube a internet.'));
  for (const g of GROUPS) {
    wrap.append(h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, g.title)),
      h('div', { class: 'list' }, g.items.map(([id, title, sub, ic, color, dark]) => h('button', { class: 'item', type: 'button', onclick: () => openTool(id) },
        h('span', { class: 'tool-ico' + (dark ? ' dark-ink' : ''), style: { '--c': color }, html: icon(ic) }),
        h('span', { class: 'meta' }, h('span', { class: 'name' }, title), h('span', { class: 'sub', style: { display: 'block', whiteSpace: 'normal' } }, sub)),
        h('span', { html: icon('right'), style: { color: 'var(--muted)', display: 'inline-flex' } }))))));
  }
  main.append(wrap);
}
