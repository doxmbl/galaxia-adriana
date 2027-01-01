// Android: abrir los documentos que otras apps envían con "Abrir con…" (intents VIEW).
import { Capacitor } from '@capacitor/core';
import { KINDS, detectKind } from './formats.js';
import { toastError, UserError } from './ui.js';

function nameFromUri(uri) {
  try {
    const last = decodeURIComponent(uri.split('?')[0]).split(/[/:]/).pop() || '';
    return /\.[a-z0-9]{2,5}$/i.test(last) ? last : '';
  } catch { return ''; }
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function readUri(uri) {
  // 1) El servidor local de Capacitor entrega content:// y file:// sin pasar por base64.
  try {
    const res = await fetch(Capacitor.convertFileSrc(uri));
    if (res.ok) return await res.blob();
  } catch { /* se prueba con Filesystem */ }
  // 2) Plan B: el plugin Filesystem.
  const { Filesystem } = await import('@capacitor/filesystem');
  const r = await Filesystem.readFile({ path: uri });
  return typeof r.data === 'string' ? new Blob([base64ToBytes(r.data)]) : r.data;
}

export async function initNativeOpen(openFile, openTool) {
  const { App } = await import('@capacitor/app');
  let last = '', lastAt = 0;
  const handle = async (url) => {
    // Atajos del icono (mantener pulsado): galaxiadocs://herramienta/pdf-sign
    const tool = /^galaxiadocs:\/\/herramienta\/([a-z0-9-]+)/i.exec(url || '');
    if (tool) { openTool(tool[1]); return; }
    // Texto compartido o seleccionado en otra app
    if (/^galaxiadocs:\/\/traducir/i.test(url || '')) {
      const text = new URL(url).searchParams.get('texto') || '';
      (await import('./screens/translator.js')).openTranslator({ text, openFile });
      return;
    }
    if (!url || !/^(content|file):/i.test(url)) return;
    if (url === last && Date.now() - lastAt < 3000) return; // el mismo aviso puede llegar dos veces
    last = url; lastAt = Date.now();
    // MainActivity añade el nombre real del archivo detrás de #
    let realName = '';
    const cut = url.indexOf('#');
    if (/^content:/i.test(url) && cut > 0) { try { realName = decodeURIComponent(url.slice(cut + 1)); } catch { /* sin nombre */ } url = url.slice(0, cut); }
    try {
      const blob = await readUri(url);
      if (!blob.size) throw new UserError('El archivo está vacío o no se pudo leer.');
      const name = realName || nameFromUri(url);
      let file = new File([blob], name || 'documento');
      const kind = await detectKind(file);
      if (!kind) throw new UserError('No se reconoce el tipo de este archivo.');
      if (!name && KINDS[kind]) file = new File([blob], `documento.${KINDS[kind].exts[0]}`);
      openFile(file, { kind });
    } catch (e) { toastError(e, 'No se pudo abrir el archivo recibido'); }
  };
  let launched = false;
  App.addListener('appUrlOpen', (e) => { launched = true; handle(e.url); });
  try { const r = await App.getLaunchUrl(); if (r && r.url && !launched) handle(r.url); } catch { /* sin URL de arranque */ }
}
