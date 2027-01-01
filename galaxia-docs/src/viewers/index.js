// Pantalla de visualización: elige el visor según el tipo de archivo y añade acciones.
import { h, iconBtn, menuDialog, toastError, formatBytes, modal } from '../ui.js';
import { badgeForFile, KINDS } from '../formats.js';
import { openScreen } from '../nav.js';
import { downloadBlob, shareBlob, canShare } from '../save.js';

const EDITABLE = { docx: 'word', xlsx: 'sheet', csv: 'sheet', pdf: 'pdf', txt: 'text', md: 'text', json: 'text', html: 'text' };

export async function openViewer(file, kind, ctx) {
  const screen = openScreen({
    title: file.name,
    subtitle: `${KINDS[kind]?.label || ''} · ${formatBytes(file.size)}`,
    badge: badgeForFile(file.name, kind),
    build: () => {},
  });
  screen.body.append(h('div', { class: 'empty', style: { margin: '24px' } }, 'Abriendo…'));

  const edit = async () => {
    try {
      const mode = EDITABLE[kind];
      if (mode === 'pdf') {
        const v = await menuDialog('Editar PDF', [
          { label: 'Firmar', sub: 'Dibujada, escrita o desde una foto', icon: 'signature', value: 'pdf-sign' },
          { label: 'Anotar', sub: 'Texto, lápiz, resaltador, formas, sellos o tapar', icon: 'pen', value: 'pdf-annotate' },
          { label: 'Rellenar formulario', icon: 'form', value: 'pdf-form' },
          { label: 'Organizar páginas', sub: 'Girar, borrar, mover, extraer o insertar', icon: 'pages', value: 'pdf-organize' },
          { label: 'Marca de agua', icon: 'droplet', value: 'pdf-watermark' },
          { label: 'Numerar páginas', icon: 'hash', value: 'pdf-numbers' },
        ]);
        if (v) ctx.openTool(v, file);
        return;
      }
      const ed = await import('../editors/index.js');
      if (mode === 'word') ed.openWordEditor({ file, openFile: ctx.openFile });
      else if (mode === 'sheet') ed.openSheetEditor({ file, kind, openFile: ctx.openFile });
      else if (mode === 'text') ed.openTextEditor({ file, openFile: ctx.openFile });
    } catch (e) { toastError(e); }
  };

  const more = async () => {
    const extra = (api.menu || []).filter(Boolean);
    const items = [
      ...extra.map((m, i) => ({ ...m, value: 'x' + i })),
      { label: 'Convertir a otro formato', icon: 'convert', value: 'convert' },
      ['docx', 'pdf', 'txt', 'md', 'html', 'pptx'].includes(kind) ? { label: 'Traducir', sub: 'A otro idioma, sin internet', icon: 'translate', value: 'translate-doc' } : null,
      EDITABLE[kind] ? { label: 'Editar', icon: 'edit', value: 'edit' } : null,
      kind === 'pdf' ? { label: 'Dividir PDF', icon: 'split', value: 'pdf-split' } : null,
      kind === 'pdf' ? { label: 'Comprimir PDF', icon: 'compress', value: 'pdf-compress' } : null,
      kind === 'pdf' ? { label: 'Recortar márgenes', icon: 'crop', value: 'pdf-crop' } : null,
      kind === 'pdf' ? { label: 'Proteger con contraseña', icon: 'lock', value: 'pdf-protect' } : null,
      kind === 'pdf' ? { label: 'Unir con otros PDF', icon: 'merge', value: 'pdf-merge' } : null,
      canShare(file, file.name) ? { label: 'Compartir', icon: 'share', value: 'share' } : null,
      { label: 'Guardar una copia', icon: 'download', value: 'download' },
      { label: 'Información', icon: 'info', value: 'info' },
    ];
    const v = await menuDialog(file.name, items);
    if (!v) return;
    if (/^x\d+$/.test(v)) extra[+v.slice(1)].run();
    else if (v === 'convert') ctx.openConverter(file);
    else if (v === 'edit') edit();
    else if (v === 'share') shareBlob(file, file.name);
    else if (v === 'download') downloadBlob(file, file.name);
    else if (v === 'info') showInfo(file, kind, api);
    else ctx.openTool(v, file);
  };

  let api = {};
  try {
    let mod;
    if (kind === 'pdf') mod = await import('./pdf-viewer.js');
    else if (kind === 'docx') mod = await import('./docx-viewer.js');
    else if (kind === 'xlsx' || kind === 'csv') mod = await import('./sheet-viewer.js');
    else if (kind === 'pptx') mod = await import('./pptx-viewer.js');
    else mod = await import('./basic-viewer.js');
    screen.body.innerHTML = '';
    api = (await mod.mount(screen, file, kind, ctx)) || {};
  } catch (e) {
    screen.body.innerHTML = '';
    screen.body.append(h('div', { class: 'empty', style: { margin: '24px' } }, 'No se pudo mostrar este archivo. ' + (e.userMessage || e.message || '')));
    toastError(e, 'No se pudo abrir el archivo');
  }
  if (kind === 'pdf') screen.addAction(h('button', { type: 'button', class: 'btn primary save-btn', onclick: () => ctx.openTool('pdf-sign', file) }, 'Firmar'));
  screen.keys.push(
    EDITABLE[kind] ? { keys: 'e', label: 'Editar', group: 'Documento', run: edit } : null,
    kind === 'pdf' ? { keys: 'f', label: 'Firmar', group: 'Documento', run: () => ctx.openTool('pdf-sign', file) } : null,
    { keys: 'c', label: 'Convertir', group: 'Documento', run: () => ctx.openConverter(file) },
    { keys: 'mod+s', label: 'Guardar una copia', group: 'Documento', run: () => downloadBlob(file, file.name) },
    { keys: 'i', label: 'Información', group: 'Documento', run: () => showInfo(file, kind, api) },
  );
  screen.keys = screen.keys.filter(Boolean);
  if (api.search) screen.addAction(iconBtn('search', 'Buscar', () => api.search()));
  if (EDITABLE[kind]) screen.addAction(iconBtn('edit', 'Editar', edit));
  if (kind !== 'pdf') screen.addAction(iconBtn('convert', 'Convertir', () => ctx.openConverter(file)));
  screen.addAction(iconBtn('more', 'Más opciones', more));
  return screen;
}

function showInfo(file, kind, api) {
  const rows = [
    ['Nombre', file.name],
    ['Tipo', KINDS[kind]?.label || kind],
    ['Tamaño', formatBytes(file.size)],
    file.lastModified ? ['Modificado', new Date(file.lastModified).toLocaleString('es')] : null,
    ...(api.info ? api.info() : []),
  ].filter(Boolean);
  const body = h('div', { class: 'list' }, rows.map(([k, v]) => h('div', { class: 'row', style: { justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--line)', flexWrap: 'nowrap' } }, h('span', { class: 'muted' }, k), h('b', { style: { textAlign: 'right', wordBreak: 'break-word' } }, String(v)))));
  modal({ title: 'Información', body, actions: [{ label: 'Cerrar', value: null, primary: true }] });
}
