// Carga perezosa de pdf.js y apertura de documentos (con contraseña si hace falta).
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { promptDialog, UserError } from '../ui.js';

let libPromise;
export function loadPdfjs() {
  if (!libPromise) {
    libPromise = import('pdfjs-dist').then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = workerUrl;
      return lib;
    });
  }
  return libPromise;
}

let remembered = null; // solo en memoria, mientras la app está abierta
export const lastPassword = () => remembered;

const assetBase = () => new URL('pdfjs/', document.baseURI).href;

/** Abre un PDF a partir de bytes. Pide la contraseña si está protegido. */
export async function openPdf(bytes) {
  const lib = await loadPdfjs();
  const data = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0));
  const base = assetBase();
  const task = lib.getDocument({
    data,
    standardFontDataUrl: base + 'standard_fonts/',
    wasmUrl: base + 'wasm/',
    iccUrl: base + 'iccs/',
    isEvalSupported: false,
    enableXfa: false,
  });
  task.onPassword = async (update, reason) => {
    const wrong = reason === lib.PasswordResponses.INCORRECT_PASSWORD;
    const pass = await promptDialog({ title: wrong ? 'Contraseña incorrecta' : 'PDF protegido', label: 'Escribe la contraseña del documento', type: 'password', ok: 'Abrir' });
    if (pass == null) { task.destroy(); return; }
    remembered = pass;
    update(pass);
  };
  try {
    return await task.promise;
  } catch (e) {
    if (e && e.name === 'PasswordException') throw new UserError('Se necesita la contraseña para abrir este PDF.');
    if (e && e.name === 'InvalidPDFException') throw new UserError('El archivo PDF está dañado o no es un PDF válido.');
    throw e;
  }
}

/** Dibuja una página en un canvas nuevo con la escala indicada. */
export async function renderPageToCanvas(page, scale, { background = '#ffffff', rotation } = {}) {
  const viewport = page.getViewport({ scale, rotation: rotation ?? page.rotate });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  await page.render({ canvas, viewport, background }).promise;
  return canvas;
}

/** Escala para que una página no supere un número de píxeles (protege la memoria del teléfono). */
export function safeScale(page, wanted, maxPixels = 12e6) {
  const vp = page.getViewport({ scale: 1 });
  const max = Math.sqrt(maxPixels / (vp.width * vp.height));
  return Math.min(wanted, max);
}
