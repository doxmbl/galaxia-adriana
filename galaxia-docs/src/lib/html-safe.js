// Limpieza de HTML externo: quita scripts, eventos y enlaces peligrosos antes de mostrarlo.
const ALLOWED = new Set(['a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'code', 'col', 'colgroup', 'dd', 'del', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'font', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'ins', 'kbd', 'li', 'mark', 'ol', 'p', 'pre', 's', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul', 'section', 'article', 'header', 'footer', 'main', 'nav', 'aside', 'label', 'center']);
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'form', 'input', 'button', 'select', 'textarea', 'svg', 'math', 'video', 'audio', 'source', 'template', 'noscript', 'frame', 'frameset', 'title', 'head']);
const ATTRS = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'width', 'height', 'align', 'valign', 'style', 'color', 'face', 'size', 'start', 'type', 'class', 'data-page-break']);

export function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  clean(doc.body);
  return doc.body.innerHTML;
}

function clean(node) {
  for (const el of [...node.children]) {
    const tag = el.tagName.toLowerCase();
    if (DROP.has(tag)) { el.remove(); continue; }
    clean(el);
    if (!ALLOWED.has(tag)) { el.replaceWith(...el.childNodes); continue; }
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (!ATTRS.has(n)) { el.removeAttribute(a.name); continue; }
      if (n === 'href' && !/^(https?:|mailto:|#)/i.test(a.value.trim())) el.removeAttribute(a.name);
      if (n === 'src' && !/^data:image\/(png|jpe?g|gif|webp|bmp);/i.test(a.value.trim())) el.removeAttribute(a.name);
      if (n === 'style' && /url\s*\(|expression|javascript:/i.test(a.value)) el.removeAttribute(a.name);
    }
    if (tag === 'a' && el.hasAttribute('href') && !el.getAttribute('href').startsWith('#')) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
  }
}

/** Markdown → HTML seguro. */
export async function markdownToHtml(md) {
  const { marked } = await import('marked');
  return sanitizeHtml(marked.parse(String(md), { gfm: true, breaks: false }));
}

export function textToHtml(text) {
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return String(text).replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n');
}
