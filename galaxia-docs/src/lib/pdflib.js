// Utilidades con pdf-lib para modificar PDF.
import { UserError, loadImage, blobToDataURL, promptDialog } from '../ui.js';

let libP;
export const loadPdfLib = () => (libP ||= import('pdf-lib'));

export async function loadPdfDoc(bytes) {
  const { PDFDocument } = await loadPdfLib();
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch (e) {
    throw new UserError('No se pudo leer el PDF. Puede estar dañado.');
  }
  if (!doc.isEncrypted) return doc;
  return PDFDocument.load(await decryptPdf(bytes), { updateMetadata: false });
}

/** Quita el cifrado. Prueba primero sin contraseña y con la que ya se escribió al abrirlo. */
export async function decryptPdf(bytes, { ask = true } = {}) {
  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const { lastPassword } = await import('./pdfjs.js');
  const attempt = async (password) => {
    const doc = await PDFDocument.load(bytes, { password, updateMetadata: false });
    return doc.save({ useObjectStreams: false });
  };
  for (const pass of ['', lastPassword()]) { if (pass == null) continue; try { return await attempt(pass); } catch { /* no es esa */ } }
  for (let wrong = false; ask; wrong = true) {
    const pass = await promptDialog({ title: wrong ? 'Contraseña incorrecta' : 'PDF protegido', label: 'Escribe la contraseña del documento', type: 'password', ok: 'Continuar' });
    if (pass == null) break;
    try { return await attempt(pass); } catch (e) { console.warn('Descifrado', e.message); }
  }
  throw new UserError('Se necesita la contraseña para usar este PDF.');
}

/** Imagen (archivo) → bytes JPG/PNG listos para incrustar, respetando la orientación. */
export async function imageForPdf(file, maxSide = 2600) {
  const img = await loadImage(await blobToDataURL(file));
  const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  const ctx = c.getContext('2d');
  const png = /png|gif|webp|svg/i.test(file.type || file.name);
  if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9);
  const bin = atob(url.split(',')[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, png, w: c.width, h: c.height };
}

/** Añade una imagen como página nueva (ajustada a A4 con margen). */
export async function addImagePage(doc, file, { size = [595.28, 841.89], margin = 18 } = {}) {
  const im = await imageForPdf(file);
  const emb = im.png ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes);
  const land = im.w > im.h;
  const [pw, ph] = land ? [size[1], size[0]] : size;
  const page = doc.addPage([pw, ph]);
  const k = Math.min((pw - margin * 2) / im.w, (ph - margin * 2) / im.h);
  const w = im.w * k, h = im.h * k;
  page.drawImage(emb, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  return page;
}

export async function saveDoc(doc) {
  const bytes = await doc.save({ useObjectStreams: true });
  return new Blob([bytes], { type: 'application/pdf' });
}
