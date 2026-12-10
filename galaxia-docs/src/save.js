// Entrega de archivos generados: guardar en el teléfono, compartir o abrir en la app.
import { Capacitor } from '@capacitor/core';
import { h, modal, toast, formatBytes, blobToDataURL } from './ui.js';
import { badgeForFile, detectKind, extOf, mimeFor } from './formats.js';

export const isNative = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

// Dentro de Claude (artefacto) las descargas pasan por la capacidad "downloads".
let claudeDownloads;
function getClaudeDownloads() {
  if (!window.claude || typeof window.claude.use !== 'function') return Promise.resolve(null);
  if (!claudeDownloads) {
    claudeDownloads = Promise.race([
      window.claude.use('downloads').catch(() => null),
      new Promise((r) => setTimeout(() => r(null), 15000)),
    ]);
  }
  return claudeDownloads;
}
export function warmUpPlatform() { getClaudeDownloads(); }

async function nativeWrite(blob, filename, directory) {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const data = (await blobToDataURL(blob)).split(',')[1];
  const dir = Directory[directory];
  let path = (directory === 'Documents' ? 'Galaxia Docs/' : '') + filename;
  if (directory === 'Documents') {
    try {
      await Filesystem.stat({ path, directory: dir });
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      path = path.replace(/(\.[^.]+)?$/, ` ${stamp}$1`);
    } catch { /* no existe: bien */ }
  }
  const res = await Filesystem.writeFile({ path, data, directory: dir, recursive: true });
  return { uri: res.uri, path };
}

export async function downloadBlob(blob, filename) {
  const dl = await getClaudeDownloads();
  if (dl) {
    try {
      await dl.save({ filename, data: blob });
      toast('Archivo guardado');
      return true;
    } catch (e) {
      if (e && e.code === 'declined') return false;
      if (e && e.code === 'host_unavailable') { toast('Esta app no puede guardar archivos aquí. Ábrela en el navegador.', 'err'); return false; }
      if (e && e.code === 'rejected_extension') { toast('Este tipo de archivo no se puede descargar aquí.', 'err'); return false; }
      toast('No se pudo descargar el archivo.', 'err');
      return false;
    }
  }
  if (isNative()) {
    try {
      const { path } = await nativeWrite(blob, filename, 'Documents');
      toast('Guardado en Documentos/' + path.replace(/^Galaxia Docs\//, 'Galaxia Docs/'));
      return true;
    } catch (e) {
      console.warn('No se pudo escribir en Documentos, se comparte', e);
      return shareBlob(blob, filename);
    }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  return true;
}

export function canShare(blob, filename) {
  if (isNative()) return true;
  if (window.claude) return false;
  try {
    const f = new File([blob], filename, { type: blob.type || mimeFor(extOf(filename)) });
    return !!(navigator.canShare && navigator.canShare({ files: [f] }));
  } catch { return false; }
}

export async function shareBlob(blob, filename) {
  try {
    if (isNative()) {
      const { uri } = await nativeWrite(blob, filename, 'Cache');
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: filename, files: [uri], dialogTitle: 'Compartir ' + filename });
      return true;
    }
    const f = new File([blob], filename, { type: blob.type || mimeFor(extOf(filename)) });
    await navigator.share({ files: [f], title: filename });
    return true;
  } catch (e) {
    if (e && (e.name === 'AbortError' || /cancel/i.test(e.message || ''))) return false;
    toast('No se pudo compartir.', 'err');
    return false;
  }
}

/**
 * Muestra el resultado de una conversión o edición con opciones para guardarlo.
 * openFile: función (File) para abrir el archivo en la app.
 */
export async function deliver(blob, filename, { openFile, note } = {}) {
  if (!blob.type) blob = new Blob([blob], { type: mimeFor(extOf(filename)) });
  const file = new File([blob], filename, { type: blob.type });
  const kind = await detectKind(file);
  const body = h('div', {},
    h('div', { class: 'result' }, badgeForFile(filename, kind), h('div', { class: 'meta' }, h('div', { class: 'name' }, filename), h('div', { class: 'small' }, formatBytes(blob.size)))),
    note ? h('p', { class: 'small', style: { margin: '10px 0 0' } }, note) : null,
  );
  const actions = [];
  actions.push({ label: 'Cerrar', value: 'close' });
  if (openFile && kind && extOf(filename) !== 'zip') actions.push({ label: 'Abrir', value: 'open' });
  if (canShare(blob, filename)) actions.push({ label: 'Compartir', value: 'share' });
  actions.push({ label: isNative() ? 'Guardar' : 'Descargar', value: 'download', primary: true });

  // El diálogo queda abierto hasta cerrarlo, para poder descargar y además compartir.
  for (;;) {
    const choice = await modal({ title: 'Listo', body, actions });
    if (choice === 'download') { await downloadBlob(blob, filename); continue; }
    if (choice === 'share') { await shareBlob(blob, filename); continue; }
    if (choice === 'open') { openFile(file); return; }
    return;
  }
}
