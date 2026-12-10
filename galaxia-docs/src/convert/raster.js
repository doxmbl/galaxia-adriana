// Convierte páginas (Word, PowerPoint, PDF) en imágenes, y una serie de imágenes en PDF o ZIP.
import { h, canvasToBlob, tick } from '../ui.js';
import { openPdf, safeScale } from '../lib/pdfjs.js';

function stageBox(width) {
  const box = h('div', { style: { position: 'fixed', left: '0', top: '0', zIndex: '-1', pointerEvents: 'none', width: width ? width + 'px' : 'auto', background: '#fff' }, 'aria-hidden': 'true' });
  document.body.append(box);
  return box;
}

async function snap(el, scale = 2) {
  const { default: html2canvas } = await import('html2canvas');
  return html2canvas(el, { scale, backgroundColor: '#ffffff', logging: false, useCORS: false, windowWidth: Math.max(el.scrollWidth, 400) });
}

/** Recorre cada página de un documento Word como canvas. onPage(canvas, {wPt, hPt}) */
export async function eachDocxPage(file, onPage, onProgress) {
  const { renderDocx } = await import('../lib/docx-render.js');
  const box = stageBox();
  try {
    const { pages } = await renderDocx(file, box);
    await document.fonts?.ready;
    await tick();
    let n = 0;
    for (const [i, sec] of pages.entries()) {
      onProgress?.(i / pages.length, `Página ${i + 1} de ${pages.length}`);
      const wPx = sec.offsetWidth;
      const pageHPx = parseFloat(getComputedStyle(sec).minHeight) || parseFloat(getComputedStyle(sec).height) || wPx * 1.294; // en px (docx-preview lo fija en pt)
      const scale = 2;
      const canvas = await snap(sec, scale);
      const sliceH = Math.round(pageHPx * scale);
      if (canvas.height <= sliceH * 1.04) { await onPage(canvas, { wPt: wPx * 0.75, hPt: Math.max(pageHPx, canvas.height / scale) * 0.75 }, n++); continue; }
      for (let y = 0; y < canvas.height - 4; y += sliceH) {
        const part = document.createElement('canvas');
        part.width = canvas.width; part.height = sliceH;
        const ctx = part.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, part.width, part.height);
        ctx.drawImage(canvas, 0, y, canvas.width, Math.min(sliceH, canvas.height - y), 0, 0, canvas.width, Math.min(sliceH, canvas.height - y));
        await onPage(part, { wPt: wPx * 0.75, hPt: pageHPx * 0.75 }, n++);
      }
    }
    return n;
  } finally { box.remove(); }
}

export async function eachPptxSlide(file, onPage, onProgress) {
  const { parsePptx, renderSlide } = await import('../lib/pptx-render.js');
  const model = await parsePptx(file);
  const box = stageBox(model.W);
  try {
    for (const [i, slide] of model.slides.entries()) {
      onProgress?.(i / model.slides.length, `Diapositiva ${i + 1} de ${model.slides.length}`);
      const el = await renderSlide(model, slide);
      box.innerHTML = '';
      box.append(el);
      await Promise.all([...el.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
      const scale = Math.min(2, 2400 / model.W);
      const canvas = await snap(el, scale);
      await onPage(canvas, { wPt: model.W * 0.75, hPt: model.H * 0.75 }, i);
    }
    return model.slides.length;
  } finally { box.remove(); }
}

export async function eachPdfPage(file, onPage, onProgress, { dpi = 150, pages = null } = {}) {
  const pdf = await openPdf(await file.arrayBuffer());
  try {
    const list = pages || Array.from({ length: pdf.numPages }, (_, i) => i + 1);
    for (const [i, num] of list.entries()) {
      onProgress?.(i / list.length, `Página ${num} de ${pdf.numPages}`);
      const page = await pdf.getPage(num);
      const vp1 = page.getViewport({ scale: 1 });
      const scale = safeScale(page, dpi / 72, 14e6);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      await page.render({ canvas, viewport: vp, background: '#ffffff' }).promise;
      await onPage(canvas, { wPt: vp1.width, hPt: vp1.height }, i);
      page.cleanup();
      canvas.width = canvas.height = 0;
    }
    return list.length;
  } finally { pdf.loadingTask.destroy().catch(() => {}); }
}

/** Recolecta páginas en un PDF de imágenes. */
export async function pagesToPdf(each, { quality = 0.9 } = {}) {
  const { jsPDF } = await import('jspdf');
  let doc = null;
  await each(async (canvas, { wPt, hPt }) => {
    const orient = wPt > hPt ? 'landscape' : 'portrait';
    if (!doc) doc = new jsPDF({ unit: 'pt', format: [wPt, hPt], orientation: orient, compress: true });
    else doc.addPage([wPt, hPt], orient);
    doc.addImage(canvas.toDataURL('image/jpeg', quality), 'JPEG', 0, 0, wPt, hPt, undefined, 'FAST');
  });
  if (!doc) throw new Error('No hay páginas');
  return doc.output('blob');
}

/** Recolecta páginas como imágenes: una sola → imagen; varias → ZIP. */
export async function pagesToImages(each, base, format = 'png', quality = 0.92) {
  const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const files = [];
  await each(async (canvas, _size, i) => { files.push({ name: `${base} - ${String(i + 1).padStart(3, '0')}.${format}`, blob: await canvasToBlob(canvas, mime, quality) }); });
  if (files.length === 1) return { blob: files[0].blob, name: `${base}.${format}` };
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f.blob);
  return { blob: await zip.generateAsync({ type: 'blob' }), name: `${base} (${format.toUpperCase()}).zip` };
}

/** Recolecta páginas en una presentación (una imagen por diapositiva). */
export async function pagesToPptx(each, title = 'Presentación') {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.title = title;
  let layoutSet = false;
  await each(async (canvas, { wPt, hPt }) => {
    if (!layoutSet) {
      // Diapositiva con la proporción de la primera página (en pulgadas)
      const w = 10, hh = 10 * (hPt / wPt);
      pptx.defineLayout({ name: 'PAGINA', width: w, height: hh });
      pptx.layout = 'PAGINA';
      layoutSet = { w, hh };
    }
    const s = pptx.addSlide();
    const ratio = hPt / wPt;
    let w = layoutSet.w, hh = w * ratio;
    if (hh > layoutSet.hh) { hh = layoutSet.hh; w = hh / ratio; }
    s.addImage({ data: canvas.toDataURL('image/jpeg', 0.9), x: (layoutSet.w - w) / 2, y: (layoutSet.hh - hh) / 2, w, h: hh });
  });
  return pptx.write({ outputType: 'blob' });
}
