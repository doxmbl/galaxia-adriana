// Renderiza un .docx con su diseño (páginas, tablas, imágenes) usando docx-preview.
import { h } from '../ui.js';

export async function renderDocx(blob, container) {
  const { renderAsync } = await import('docx-preview');
  const styleBox = h('div');
  const bodyBox = h('div');
  container.append(styleBox, bodyBox);
  await renderAsync(blob, bodyBox, styleBox, {
    className: 'docx',
    inWrapper: true,
    breakPages: true,
    ignoreLastRenderedPageBreak: false,
    renderHeaders: true,
    renderFooters: true,
    renderFootnotes: true,
    renderEndnotes: true,
    useBase64URL: true,
    experimental: true,
  });
  // Seguridad: los enlaces del documento solo pueden ser web o correo.
  bodyBox.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (!/^(https?:|mailto:|#)/i.test(href)) a.removeAttribute('href');
    else if (!href.startsWith('#')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  });
  return { pages: [...bodyBox.querySelectorAll('section.docx')], root: bodyBox };
}
