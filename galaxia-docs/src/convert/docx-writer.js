// Escribe el modelo de bloques como documento de Word (.docx) real.
import { dataURLToBytes } from '../ui.js';

export async function blocksToDocx(blocks, { title = 'Documento', pageSize = 'A4', landscape = false, sections = null } = {}) {
  const D = await import('docx');
  const { Document, Packer, Paragraph, TextRun, ImageRun, ExternalHyperlink, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, PageBreak, LevelFormat, ShadingType, PageOrientation } = D;

  const HL = [null, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
  const AL = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED };
  const instances = new Map();
  let nextInstance = 1;

  function imgType(dataUrl) {
    const m = /^data:image\/(png|jpe?g|gif|bmp)/i.exec(dataUrl);
    if (!m) return null;
    const t = m[1].toLowerCase();
    return t === 'jpeg' ? 'jpg' : t;
  }
  async function toSupportedImage(dataUrl) {
    if (imgType(dataUrl)) return dataUrl;
    // webp u otros: convertir a PNG con un canvas
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/png');
  }

  async function runsFor(p) {
    const out = [];
    for (const r of p.runs) {
      if (r.br) { out.push(new TextRun({ break: 1 })); continue; }
      if (r.image) {
        try {
          const url = await toSupportedImage(r.image.dataUrl);
          const px = r.image.w / 0.75;
          out.push(new ImageRun({ type: imgType(url), data: dataURLToBytes(url), transformation: { width: Math.round(px), height: Math.round(px * (r.image.h / r.image.w)) } }));
        } catch (e) { console.warn('Imagen omitida', e); }
        continue;
      }
      if (!r.text) continue;
      const opts = {
        text: r.text,
        bold: r.bold || undefined,
        italics: r.italic || undefined,
        underline: r.underline ? {} : undefined,
        strike: r.strike || undefined,
        color: r.color || undefined,
        size: r.size && !p.heading ? Math.round(r.size * 2) : undefined,
        font: r.mono ? 'Consolas' : r.font || undefined,
        superScript: r.sup || undefined,
        subScript: r.sub || undefined,
        shading: r.highlight ? { type: ShadingType.CLEAR, fill: r.highlight, color: 'auto' } : undefined,
      };
      if (r.link && /^https?:|^mailto:/i.test(r.link)) {
        out.push(new ExternalHyperlink({ link: r.link, children: [new TextRun({ ...opts, color: '0563C1', underline: {} })] }));
      } else out.push(new TextRun(opts));
    }
    return out;
  }

  async function paragraphFor(p) {
    const opts = {
      children: await runsFor(p),
      alignment: AL[p.align] || undefined,
      heading: p.heading ? HL[Math.min(6, p.heading)] : undefined,
      spacing: p.pre ? { after: 0 } : undefined,
    };
    if (p.list) {
      if (p.list.first !== false && p.list.first) {
        const key = p.list.id;
        if (!instances.has(key)) instances.set(key, nextInstance++);
        opts.numbering = { reference: p.list.ordered ? 'num' : 'bullet', level: Math.min(8, p.list.level), instance: p.list.ordered ? instances.get(key) : undefined };
      } else {
        opts.indent = { left: 720 * (p.list.level + 1) };
      }
    } else if (p.indent) opts.indent = { left: Math.round(p.indent * 20) };
    if (p.quote) opts.border = { left: { style: BorderStyle.SINGLE, size: 12, color: 'C9CED6', space: 8 } };
    return new Paragraph(opts);
  }

  async function tableFor(t) {
    const maxCols = Math.max(1, ...t.rows.map((r) => r.reduce((s, c) => s + (c.colspan || 1), 0)));
    const rows = [];
    for (const r of t.rows) {
      const cells = [];
      for (const c of r) {
        const kids = [];
        for (const b of c.blocks.length ? c.blocks : [{ type: 'p', runs: [{ text: c.text || '' }] }]) {
          if (b.type === 'p') {
            if (c.header) b.runs.forEach((x) => { if (x.text) x.bold = true; });
            kids.push(await paragraphFor(b));
          } else if (b.type === 'table') kids.push(await tableFor(b), new Paragraph(''));
        }
        if (!kids.length) kids.push(new Paragraph(''));
        cells.push(new TableCell({
          children: kids,
          columnSpan: c.colspan > 1 ? c.colspan : undefined,
          rowSpan: c.rowspan > 1 ? c.rowspan : undefined,
          shading: c.fill ? { type: ShadingType.CLEAR, fill: c.fill, color: 'auto' } : (c.header ? { type: ShadingType.CLEAR, fill: 'EEF0F3', color: 'auto' } : undefined),
          margins: { top: 60, bottom: 60, left: 100, right: 100 },
        }));
      }
      if (cells.length) rows.push(new TableRow({ children: cells, tableHeader: r.every((c) => c.header) || undefined }));
    }
    const border = { style: BorderStyle.SINGLE, size: 4, color: '9AA3B2' };
    return new Table({
      rows: rows.length ? rows : [new TableRow({ children: [new TableCell({ children: [new Paragraph('')] })] })],
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: Array.from({ length: maxCols }, () => Math.floor(9000 / maxCols)),
      borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    });
  }

  async function childrenFor(list) {
    const children = [];
    let pendingBreak = false;
    for (const b of list) {
      if (b.type === 'pagebreak') { pendingBreak = true; continue; }
      let node;
      if (b.type === 'p') node = await paragraphFor(b);
      else if (b.type === 'table') node = await tableFor(b);
      else if (b.type === 'hr') node = new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '9AA3B2', space: 1 } } });
      if (!node) continue;
      if (pendingBreak) { children.push(new Paragraph({ children: [new PageBreak()] })); pendingBreak = false; }
      children.push(node);
      if (b.type === 'table') children.push(new Paragraph(''));
    }
    if (!children.length) children.push(new Paragraph(''));
    return children;
  }

  const sizes = { A4: { width: 11906, height: 16838 }, Letter: { width: 12240, height: 15840 } };
  const sz = sizes[pageSize] || sizes.A4;
  const pageProps = (land) => ({
    page: {
      size: land ? { width: sz.height, height: sz.width, orientation: PageOrientation.LANDSCAPE } : { width: sz.width, height: sz.height },
      margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 },
    },
  });
  const secList = sections || [{ blocks, landscape }];
  const docSections = [];
  for (const s of secList) docSections.push({ properties: pageProps(s.landscape), children: await childrenFor(s.blocks) });

  const levels = (ordered) => Array.from({ length: 9 }, (_, i) => ({
    level: i,
    format: ordered ? [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][i % 3] : LevelFormat.BULLET,
    text: ordered ? `%${i + 1}.` : ['•', '◦', '▪'][i % 3],
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } },
  }));

  const doc = new Document({
    creator: 'Galaxia Docs',
    title,
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 22 }, paragraph: { spacing: { after: 120, line: 276 } } },
        heading1: { run: { font: 'Calibri', size: 36, bold: true, color: '111318' }, paragraph: { spacing: { before: 240, after: 120 } } },
        heading2: { run: { font: 'Calibri', size: 30, bold: true, color: '111318' }, paragraph: { spacing: { before: 200, after: 100 } } },
        heading3: { run: { font: 'Calibri', size: 26, bold: true, color: '111318' }, paragraph: { spacing: { before: 160, after: 80 } } },
        heading4: { run: { font: 'Calibri', size: 24, bold: true, italics: true }, paragraph: { spacing: { before: 120, after: 60 } } },
      },
    },
    numbering: { config: [{ reference: 'bullet', levels: levels(false) }, { reference: 'num', levels: levels(true) }] },
    sections: docSections,
  });
  return Packer.toBlob(doc);
}
