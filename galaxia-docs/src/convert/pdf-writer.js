// Escribe el modelo de bloques como PDF con texto real (seleccionable), usando jsPDF.

// Las fuentes estándar de PDF usan la codificación WinAnsi: sustituimos lo que no cabe.
const WIN_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export function winAnsi(s) {
  let out = '';
  for (const ch of String(s)) {
    const c = ch.codePointAt(0);
    if (c === 9) out += '    ';
    else if (c >= 32 && c <= 126) out += ch;
    else if (c >= 160 && c <= 255) out += ch;
    else if (WIN_EXTRA.includes(ch)) out += ch;
    else if (c === 0x2212) out += '-';
    else if (c === 0x2192) out += '->';
    else if (c === 0x2190) out += '<-';
    else if (c === 0x2713 || c === 0x2714) out += 'v';
    else if (c === 0x25e6 || c === 0x25aa || c === 0x25cf || c === 0x25cb) out += '•';
    else if (c >= 0x2000 && c <= 0x200b) out += ' ';
    else if (c === 10 || c === 13) out += ' ';
    else {
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
      out += /^[\x20-\x7e]$/.test(base) ? base : '?';
    }
  }
  return out;
}

const hex = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];

export async function newPdfDoc({ pageSize = 'a4', landscape = false } = {}) {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({ unit: 'pt', format: pageSize.toLowerCase(), orientation: landscape ? 'landscape' : 'portrait', compress: true });
}

export async function blocksToPdf(blocks, { pageSize = 'a4', landscape = false, margin = 56, title = '' } = {}) {
  const doc = await newPdfDoc({ pageSize, landscape });
  const { autoTable } = await import('jspdf-autotable');
  if (title) doc.setProperties({ title, creator: 'Galaxia Docs' });
  const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight();
  const left = margin, right = PW - margin, top = margin, bottom = PH - margin;
  let y = top;
  const BASE = 11;
  const HEAD = [0, 20, 16, 13.5, 12, 11, 11];
  const counters = new Map();

  const newPage = () => { doc.addPage(); y = top; };
  const ensure = (h) => { if (y + h > bottom && y > top + 1) newPage(); };

  function fontFor(r, p) {
    const bold = r.bold || (p.heading && r.headingBold !== false) || r.headingBold;
    const style = bold && r.italic ? 'bolditalic' : bold ? 'bold' : r.italic ? 'italic' : 'normal';
    return { family: r.mono ? 'courier' : (r.font && /times|georgia|garamond|serif/i.test(r.font) && !/sans/i.test(r.font) ? 'times' : 'helvetica'), style };
  }
  function sizeFor(r, p) {
    if (p.heading) return HEAD[p.heading] || BASE;
    let s = r.size || (p.blockSizePt && Math.abs(p.blockSizePt - 12) > 0.5 ? p.blockSizePt * (BASE / 12) : BASE);
    if (r.sup || r.sub) s *= 0.7;
    return Math.max(5, Math.min(72, s));
  }

  function layoutParagraph(p, x0, width) {
    // Separar en piezas (palabras con su estilo)
    const pieces = [];
    for (const r of p.runs) {
      if (r.br) { pieces.push({ br: true }); continue; }
      if (r.image) { pieces.push({ image: r.image }); continue; }
      const text = winAnsi(r.text || '');
      const parts = p.pre ? text.split(/(\s+)/) : text.split(/(\s+)/);
      for (const t of parts) { if (t) pieces.push({ text: t, r, space: /^\s+$/.test(t) }); }
    }
    const lines = [];
    let line = { items: [], w: 0, h: 0 };
    const push = () => { lines.push(line); line = { items: [], w: 0, h: 0 }; };
    for (const pc of pieces) {
      if (pc.br) { push(); continue; }
      if (pc.image) {
        const iw = Math.min(width, pc.image.w), ih = iw * (pc.image.h / pc.image.w);
        if (line.items.length && line.w + iw > width) push();
        line.items.push({ image: pc.image, w: iw, h: ih });
        line.w += iw; line.h = Math.max(line.h, ih);
        continue;
      }
      const f = fontFor(pc.r, p), size = sizeFor(pc.r, p);
      doc.setFont(f.family, f.style); doc.setFontSize(size);
      let w = doc.getTextWidth(pc.text);
      if (pc.space && !line.items.length) continue; // sin espacios al inicio de línea
      if (!pc.space && line.w + w > width && line.items.length) {
        // quitar espacio final
        while (line.items.length && line.items[line.items.length - 1].space) line.w -= line.items.pop().w;
        push();
      }
      // palabra más larga que la línea: cortarla
      let text = pc.text;
      while (!pc.space && w > width && text.length > 1) {
        let n = text.length;
        while (n > 1 && doc.getTextWidth(text.slice(0, n)) > width - line.w) n--;
        line.items.push({ text: text.slice(0, n), r: pc.r, f, size, w: doc.getTextWidth(text.slice(0, n)) });
        line.h = Math.max(line.h, size * 1.3);
        push();
        text = text.slice(n); w = doc.getTextWidth(text);
      }
      line.items.push({ text, r: pc.r, f, size, w, space: pc.space });
      line.w += w; line.h = Math.max(line.h, size * (p.heading ? 1.2 : 1.35));
    }
    if (line.items.length || !lines.length) push();
    for (const l of lines) { while (l.items.length && l.items[l.items.length - 1].space) l.w -= l.items.pop().w; if (!l.h) l.h = BASE * 1.35; }
    return lines;
  }

  function drawParagraph(p) {
    let indent = (p.indent || 0);
    let bullet = null;
    if (p.list) {
      indent = 18 * (p.list.level + 1);
      if (p.list.first) {
        if (p.list.ordered) { const n = (counters.get(p.list.id) || 0) + 1; counters.set(p.list.id, n); bullet = n + '.'; }
        else bullet = ['•', '-', '•'][p.list.level % 3];
      }
    }
    const x0 = left + indent, width = right - x0;
    const lines = layoutParagraph(p, x0, width);
    const before = p.heading ? (p.heading <= 2 ? 14 : 10) : 0;
    const after = p.heading ? 6 : p.pre ? 0 : 6;
    if (before && y > top) y += before;
    lines.forEach((l, li) => {
      ensure(l.h);
      const baseline = y + l.h * 0.78;
      let x = x0;
      const isLast = li === lines.length - 1;
      let extra = 0;
      if (p.align === 'center') x = x0 + (width - l.w) / 2;
      else if (p.align === 'right') x = right - l.w;
      else if (p.align === 'justify' && !isLast) { const gaps = l.items.filter((it) => it.space).length; if (gaps) extra = (width - l.w) / gaps; }
      if (li === 0 && bullet) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(BASE); doc.setTextColor(17, 19, 24);
        doc.text(bullet, x0 - 14, baseline, { align: 'left' });
      }
      for (const it of l.items) {
        if (it.image) {
          try { doc.addImage(it.image.dataUrl, /png/i.test(it.image.dataUrl.slice(0, 30)) ? 'PNG' : 'JPEG', x, y, it.w, it.h); } catch (e) { console.warn('Imagen omitida', e); }
          x += it.w; continue;
        }
        if (it.space) { x += it.w + extra; continue; }
        doc.setFont(it.f.family, it.f.style); doc.setFontSize(it.size);
        const col = it.r.link ? '0563C1' : it.r.color;
        if (col) doc.setTextColor(...hex(col)); else doc.setTextColor(17, 19, 24);
        let by = baseline;
        if (it.r.sup) by -= it.size * 0.5; if (it.r.sub) by += it.size * 0.25;
        if (it.r.highlight) { doc.setFillColor(...hex(it.r.highlight)); doc.rect(x, by - it.size * 0.8, it.w, it.size * 1.05, 'F'); }
        doc.text(it.text, x, by);
        if (it.r.underline || it.r.link) { doc.setDrawColor(...(col ? hex(col) : [17, 19, 24])); doc.setLineWidth(Math.max(0.4, it.size / 18)); doc.line(x, by + 1.5, x + it.w, by + 1.5); }
        if (it.r.strike) { doc.setDrawColor(...(col ? hex(col) : [17, 19, 24])); doc.setLineWidth(Math.max(0.4, it.size / 18)); doc.line(x, by - it.size * 0.3, x + it.w, by - it.size * 0.3); }
        if (it.r.link && /^https?:|^mailto:/i.test(it.r.link)) doc.link(x, by - it.size, it.w, it.size * 1.2, { url: it.r.link });
        x += it.w;
      }
      y += l.h;
    });
    if (p.quote) { /* línea lateral para citas */ }
    y += after;
  }

  for (const b of blocks) {
    if (b.type === 'pagebreak') { newPage(); continue; }
    if (b.type === 'hr') { ensure(12); doc.setDrawColor(154, 163, 178); doc.setLineWidth(0.8); doc.line(left, y + 6, right, y + 6); y += 14; continue; }
    if (b.type === 'p') { if (b.empty) { y += BASE * 1.1; continue; } drawParagraph(b); continue; }
    if (b.type === 'table') {
      const cols = Math.max(1, ...b.rows.map((r) => r.reduce((s, c) => s + (c.colspan || 1), 0)));
      const headRows = [];
      let i = 0;
      while (i < b.rows.length && b.rows[i].length && b.rows[i].every((c) => c.header)) headRows.push(b.rows[i++]);
      const cell = (c) => ({ content: winAnsi(c.text), colSpan: c.colspan > 1 ? c.colspan : undefined, rowSpan: c.rowspan > 1 ? c.rowspan : undefined, styles: c.fill ? { fillColor: hex(c.fill) } : undefined });
      ensure(30);
      autoTable(doc, {
        startY: y,
        head: headRows.map((r) => r.map(cell)),
        body: b.rows.slice(i).map((r) => r.map((c) => ({ ...cell(c), styles: { ...(cell(c).styles || {}), fontStyle: c.header ? 'bold' : 'normal' } }))),
        margin: { left, right: PW - right, top, bottom: PH - bottom },
        styles: { font: 'helvetica', fontSize: cols > 8 ? 7 : cols > 5 ? 8.5 : 10, cellPadding: 4, lineColor: [154, 163, 178], lineWidth: 0.5, textColor: [17, 19, 24], overflow: 'linebreak' },
        headStyles: { fillColor: [238, 240, 243], textColor: [17, 19, 24], fontStyle: 'bold' },
        theme: 'grid',
      });
      y = doc.lastAutoTable.finalY + 10;
    }
  }
  return doc.output('blob');
}
