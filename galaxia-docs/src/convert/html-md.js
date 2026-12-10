// HTML → Markdown sencillo (títulos, negrita, cursiva, listas, enlaces, tablas, imágenes).
export function htmlToMarkdown(html) {
  const root = typeof html === 'string' ? new DOMParser().parseFromString(html, 'text/html').body : html;
  const out = [];
  const inline = (node) => {
    let s = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { s += n.nodeValue.replace(/\s+/g, ' ').replace(/([*_`[\]])/g, '\\$1'); continue; }
      if (n.nodeType !== 1) continue;
      const t = n.tagName;
      const inner = inline(n);
      if (t === 'STRONG' || t === 'B') s += inner.trim() ? `**${inner.trim()}** ` : '';
      else if (t === 'EM' || t === 'I') s += inner.trim() ? `*${inner.trim()}* ` : '';
      else if (t === 'S' || t === 'DEL' || t === 'STRIKE') s += `~~${inner}~~`;
      else if (t === 'CODE') s += '`' + n.textContent + '`';
      else if (t === 'A') s += `[${inner}](${n.getAttribute('href') || ''})`;
      else if (t === 'BR') s += '  \n';
      else if (t === 'IMG') s += `![${n.getAttribute('alt') || 'imagen'}](${(n.getAttribute('src') || '').startsWith('data:') ? 'imagen' : n.getAttribute('src')})`;
      else s += inner;
    }
    return s;
  };
  const block = (node, depth = 0) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { const t = n.nodeValue.trim(); if (t) out.push(t, ''); continue; }
      if (n.nodeType !== 1) continue;
      const t = n.tagName;
      if (/^H[1-6]$/.test(t)) out.push('#'.repeat(+t[1]) + ' ' + inline(n).trim(), '');
      else if (t === 'P' || t === 'DIV' && !n.querySelector('p,div,table,ul,ol,h1,h2,h3')) { const s = inline(n).trim(); if (s) out.push(s, ''); }
      else if (t === 'UL' || t === 'OL') {
        let i = 1;
        for (const li of n.children) {
          if (li.tagName !== 'LI') continue;
          const nested = [...li.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
          const clone = li.cloneNode(true); clone.querySelectorAll('ul,ol').forEach((x) => x.remove());
          out.push('  '.repeat(depth) + (t === 'OL' ? `${i++}. ` : '- ') + inline(clone).trim());
          for (const sub of nested) block({ childNodes: [sub] }, depth + 1);
        }
        if (!depth) out.push('');
      } else if (t === 'TABLE') {
        const rows = [...n.rows].map((r) => [...r.cells].map((c) => inline(c).trim().replace(/\|/g, '\\|') || ' '));
        if (rows.length) {
          const w = Math.max(...rows.map((r) => r.length));
          rows.forEach((r) => { while (r.length < w) r.push(' '); });
          out.push('| ' + rows[0].join(' | ') + ' |', '|' + ' --- |'.repeat(w));
          rows.slice(1).forEach((r) => out.push('| ' + r.join(' | ') + ' |'));
          out.push('');
        }
      } else if (t === 'BLOCKQUOTE') out.push('> ' + inline(n).trim(), '');
      else if (t === 'PRE') out.push('```', n.textContent.replace(/\n$/, ''), '```', '');
      else if (t === 'HR') out.push('---', '');
      else if (t === 'IMG') out.push(inline({ childNodes: [n] }), '');
      else block(n, depth);
    }
  };
  block(root);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
