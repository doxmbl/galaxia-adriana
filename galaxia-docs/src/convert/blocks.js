// Convierte HTML (del editor o de otras conversiones) en un modelo de bloques simple
// que luego se escribe como Word (.docx) o PDF con texto real.
import { h } from '../ui.js';

const BLOCK = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'BLOCKQUOTE', 'PRE', 'HR', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'NAV', 'ASIDE', 'FIGURE', 'FIGCAPTION', 'DL', 'DT', 'DD', 'CENTER', 'ADDRESS']);

function rgbToHex(c) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c || '');
  if (!m) return null;
  if (m[4] !== undefined && Number(m[4]) < 0.05) return null;
  return [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase();
}
const isDark = (hex) => { if (!hex) return true; const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16); return r < 40 && g < 40 && b < 40; };
const pxToPt = (px) => Math.round(parseFloat(px) * 0.75 * 2) / 2;

/**
 * htmlToBlocks(htmlOrElement) → [{type:'p'|'table'|'hr'|'pagebreak', ...}]
 * Párrafo: {type:'p', runs:[{text,bold,italic,underline,strike,color,size,font,highlight,link,sup,sub}|{image}|{br:true}], heading, align, indent, list:{ordered,level,id}, pre}
 */
export function htmlToBlocks(source, { baseSizePx } = {}) {
  let root = source;
  let temp = null;
  if (typeof source === 'string') {
    temp = h('div', { class: 'page-paper', style: { position: 'fixed', left: '-10000px', top: '0', width: '700px', minHeight: '0' } });
    temp.innerHTML = source;
    document.body.append(temp);
    root = temp;
  }
  try {
    const base = getComputedStyle(root);
    const baseSize = baseSizePx || parseFloat(base.fontSize) || 16;
    const baseColor = rgbToHex(base.color);
    const blocks = [];
    let listCounter = 0;

    const walk = (container, ctx, out) => {
      let para = null;
      const flush = () => {
        if (para && para.runs.some((r) => r.image || r.br || (r.text && r.text.trim()))) {
          // Quitar espacios al inicio y al final
          const first = para.runs.find((r) => r.text != null); if (first && !para.pre) first.text = first.text.replace(/^\s+/, '');
          const last = [...para.runs].reverse().find((r) => r.text != null); if (last && !para.pre) last.text = last.text.replace(/\s+$/, '');
          out.push(para);
        }
        para = null;
      };
      const ensurePara = (el) => {
        if (!para) para = makePara(el || container, ctx);
        return para;
      };
      for (const node of container.childNodes) {
        if (node.nodeType === 3) {
          const t = ctx.pre ? node.nodeValue : node.nodeValue.replace(/\s+/g, ' ');
          if (!t || (!ctx.pre && t === ' ' && !para)) continue;
          ensurePara().runs.push(textRun(t, node.parentElement, ctx));
          continue;
        }
        if (node.nodeType !== 1) continue;
        const el = node;
        const tag = el.tagName;
        const cs = getComputedStyle(el);
        if (cs.display === 'none') continue;
        if (el.classList.contains('page-break') || el.dataset.pageBreak || cs.breakBefore === 'page' || cs.pageBreakBefore === 'always') {
          flush(); out.push({ type: 'pagebreak' });
          if (!el.childNodes.length) continue;
        }
        if (tag === 'BR') { ensurePara().runs.push({ br: true }); continue; }
        if (tag === 'IMG') {
          const img = imageRun(el);
          if (img) {
            const blockImg = cs.display === 'block' || (el.parentElement && el.parentElement.childNodes.length === 1);
            if (blockImg) { flush(); const p = makePara(el.parentElement || container, ctx); p.runs.push(img); out.push(p); }
            else ensurePara().runs.push(img);
          }
          continue;
        }
        if (tag === 'HR') { flush(); out.push({ type: 'hr' }); continue; }
        if (tag === 'TABLE') { flush(); out.push(tableBlock(el, ctx)); continue; }
        if (tag === 'UL' || tag === 'OL') {
          flush();
          const ordered = tag === 'OL';
          const id = ++listCounter;
          const level = ctx.list ? ctx.list.level + 1 : 0;
          for (const li of el.children) {
            if (li.tagName !== 'LI') { walk(li, ctx, out); continue; }
            walk(li, { ...ctx, list: { ordered, level, id }, liStart: true }, out);
          }
          continue;
        }
        if (BLOCK.has(tag) || cs.display === 'block' || cs.display === 'list-item' || cs.display === 'flex' || cs.display === 'grid') {
          flush();
          const sub = { ...ctx };
          if (/^H[1-6]$/.test(tag)) sub.heading = +tag[1];
          if (tag === 'PRE') sub.pre = true;
          if (tag === 'BLOCKQUOTE') sub.quote = (ctx.quote || 0) + 1;
          sub.blockEl = el;
          const before = out.length;
          walk(el, sub, out);
          if (tag === 'P' && out.length === before && !el.textContent.trim() && !el.querySelector('img')) {
            out.push({ type: 'p', runs: [{ text: '' }], empty: true, align: 'left', ...listInfo(sub) });
          }
          continue;
        }
        // Elemento en línea: recorrer sus hijos dentro del párrafo actual
        if (tag === 'A' && el.getAttribute('href')) {
          const p = ensurePara();
          const sub = { ...ctx, link: el.getAttribute('href') };
          inline(el, sub, p);
          continue;
        }
        inline(el, ctx, ensurePara());
      }
      flush();

      function inline(el, c, p) {
        for (const n of el.childNodes) {
          if (n.nodeType === 3) {
            const t = c.pre ? n.nodeValue : n.nodeValue.replace(/\s+/g, ' ');
            if (t) p.runs.push(textRun(t, n.parentElement, c));
          } else if (n.nodeType === 1) {
            if (n.tagName === 'BR') p.runs.push({ br: true });
            else if (n.tagName === 'IMG') { const im = imageRun(n); if (im) p.runs.push(im); }
            else if (BLOCK.has(n.tagName)) { // bloque dentro de línea: tratar como salto
              p.runs.push({ br: true }); inline(n, c, p);
            } else if (n.tagName === 'A' && n.getAttribute('href')) inline(n, { ...c, link: n.getAttribute('href') }, p);
            else inline(n, c, p);
          }
        }
      }
    };

    function listInfo(ctx) { return ctx.list ? { list: { ...ctx.list } } : {}; }

    function makePara(el, ctx) {
      const blockEl = ctx.blockEl || el;
      const cs = getComputedStyle(blockEl);
      const ta = cs.textAlign;
      const p = {
        type: 'p', runs: [],
        heading: ctx.heading || null,
        align: ta === 'center' ? 'center' : (ta === 'right' || ta === 'end') ? 'right' : ta === 'justify' ? 'justify' : 'left',
        indent: ctx.list ? 0 : Math.max(0, Math.round(((parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.paddingLeft) || 0)) * 0.75) + (ctx.quote ? 18 * ctx.quote : 0)),
        pre: !!ctx.pre,
        quote: !!ctx.quote,
        blockSizePt: pxToPt(cs.fontSize),
        ...listInfo(ctx),
      };
      if (ctx.liStart && ctx.list) { p.list.first = true; ctx.liStart = false; }
      if (blockEl === root) p.indent = 0;
      return p;
    }

    function textRun(text, el, ctx) {
      const cs = getComputedStyle(el);
      const r = { text };
      const weight = parseInt(cs.fontWeight, 10) || (cs.fontWeight === 'bold' ? 700 : 400);
      if (weight >= 600 && !ctx.heading) r.bold = true;
      if (ctx.heading && weight >= 600) r.headingBold = true;
      if (cs.fontStyle === 'italic' || cs.fontStyle === 'oblique') r.italic = true;
      const deco = cs.textDecorationLine || cs.textDecoration || '';
      // la decoración no se hereda en computed style: revisar ancestros dentro del bloque
      let a = el;
      while (a && a !== root) {
        const d = getComputedStyle(a).textDecorationLine || '';
        if (d.includes('underline')) r.underline = true;
        if (d.includes('line-through')) r.strike = true;
        if (a === ctx.blockEl) break;
        a = a.parentElement;
      }
      if (deco.includes('underline')) r.underline = true;
      if (deco.includes('line-through')) r.strike = true;
      const color = rgbToHex(cs.color);
      if (color && color !== baseColor && !isDark(color)) r.color = color;
      const size = parseFloat(cs.fontSize);
      if (!ctx.heading && Math.abs(size - baseSize) > 0.6) r.size = pxToPt(size);
      if (ctx.heading) r.size = pxToPt(size);
      let bgEl = el; let bg = null;
      while (bgEl && bgEl !== root && !bg) { if (bgEl === ctx.blockEl) break; bg = rgbToHex(getComputedStyle(bgEl).backgroundColor); bgEl = bgEl.parentElement; }
      if (bg && bg !== 'FFFFFF') r.highlight = bg;
      const fam = (cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
      if (fam && !/^(Calibri|Carlito|Figtree|system-ui|sans-serif|serif|Arial|-apple-system)$/i.test(fam)) r.font = fam;
      if (/monospace|courier|consolas|menlo/i.test(cs.fontFamily) || ctx.pre) r.mono = true;
      const va = cs.verticalAlign;
      if (va === 'super') r.sup = true; else if (va === 'sub') r.sub = true;
      if (ctx.link) { r.link = ctx.link; }
      return r;
    }

    function imageRun(img) {
      const src = img.getAttribute('src') || '';
      if (!src.startsWith('data:image/')) return null;
      const w = img.naturalWidth || img.width || 300, hh = img.naturalHeight || img.height || 200;
      const shownW = img.getBoundingClientRect().width || img.width || w;
      // Escala en puntos (máx. ancho de página útil ~ 480pt)
      const scale = Math.min(1, 480 / (shownW * 0.75 || 1));
      const wPt = shownW * 0.75 * scale;
      return { image: { dataUrl: src, w: wPt, h: wPt * (hh / w), natW: w, natH: hh } };
    }

    function tableBlock(table, ctx) {
      const rows = [];
      for (const tr of table.rows) {
        const row = [];
        for (const cell of tr.cells) {
          const blocksIn = [];
          walk(cell, { ...ctx, blockEl: cell, list: null, heading: null }, blocksIn);
          const bg = rgbToHex(getComputedStyle(cell).backgroundColor);
          row.push({ blocks: blocksIn, text: cell.innerText.replace(/\s+\n/g, '\n').trim(), header: cell.tagName === 'TH', colspan: cell.colSpan || 1, rowspan: cell.rowSpan || 1, fill: bg && bg !== 'FFFFFF' ? bg : null });
        }
        rows.push(row);
      }
      return { type: 'table', rows };
    }

    walk(root, { blockEl: root }, blocks);
    return blocks;
  } finally {
    temp?.remove();
  }
}

/** Texto plano a partir de bloques. */
export function blocksToText(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'p') {
      const t = b.runs.map((r) => (r.br ? '\n' : r.text || '')).join('');
      const prefix = b.list ? '  '.repeat(b.list.level) + (b.list.ordered ? '- ' : '• ') : '';
      out.push(prefix + t);
    } else if (b.type === 'table') out.push(b.rows.map((r) => r.map((c) => c.text.replace(/\n/g, ' ')).join('\t')).join('\n'));
    else if (b.type === 'hr') out.push('----------');
    else if (b.type === 'pagebreak') out.push('\f');
  }
  return out.join('\n\n').replace(/\n{3,}/g, '\n\n');
}
