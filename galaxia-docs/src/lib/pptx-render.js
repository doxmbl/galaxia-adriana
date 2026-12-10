// Lector básico de PowerPoint (.pptx): posiciones, textos, imágenes, tablas, fondos y colores del tema.
const EMU = 9525; // EMU por píxel (96 ppp)
const parser = new DOMParser();

const kids = (el, name) => (el ? [...el.children].filter((c) => c.localName === name) : []);
const kid = (el, name) => (el ? [...el.children].find((c) => c.localName === name) || null : null);
const path = (el, ...names) => { let cur = el; for (const n of names) { cur = kid(cur, n); if (!cur) return null; } return cur; };
const desc = (el, name) => (el ? [...el.getElementsByTagName('*')].filter((c) => c.localName === name) : []);
const attr = (el, name) => (el ? el.getAttribute(name) : null);
const num = (v, d = 0) => (v == null || v === '' ? d : Number(v));

function resolvePath(base, target) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/'); parts.pop();
  for (const seg of target.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
  return parts.join('/');
}

export async function parsePptx(blob) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(blob);
  const xmlCache = new Map();
  async function xml(p) {
    if (xmlCache.has(p)) return xmlCache.get(p);
    const f = zip.file(p);
    const doc = f ? parser.parseFromString(await f.async('string'), 'application/xml') : null;
    xmlCache.set(p, doc);
    return doc;
  }
  async function rels(p) {
    const parts = p.split('/'); const file = parts.pop();
    const doc = await xml([...parts, '_rels', file + '.rels'].join('/'));
    const map = {};
    if (doc) for (const r of doc.getElementsByTagName('Relationship')) map[r.getAttribute('Id')] = { target: resolvePath(p, r.getAttribute('Target')), type: r.getAttribute('Type') || '', external: r.getAttribute('TargetMode') === 'External' };
    return map;
  }
  const mediaCache = new Map();
  async function media(p) {
    if (mediaCache.has(p)) return mediaCache.get(p);
    const f = zip.file(p);
    let url = null;
    if (f) {
      const ext = p.split('.').pop().toLowerCase();
      const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff' }[ext];
      if (mime) url = `data:${mime};base64,` + await f.async('base64');
    }
    mediaCache.set(p, url);
    return url;
  }

  const pres = await xml('ppt/presentation.xml');
  if (!pres) throw new Error('No es una presentación válida');
  const sz = desc(pres.documentElement, 'sldSz')[0];
  const W = num(attr(sz, 'cx'), 9144000) / EMU, H = num(attr(sz, 'cy'), 6858000) / EMU;
  const presRels = await rels('ppt/presentation.xml');
  const slidePaths = desc(pres.documentElement, 'sldId').map((s) => presRels[s.getAttribute('r:id') || [...s.attributes].find((a) => a.localName === 'id' && a.prefix)?.value]?.target).filter(Boolean);

  const slides = [];
  for (const sp of slidePaths) {
    const doc = await xml(sp);
    if (!doc) continue;
    if (attr(doc.documentElement, 'show') === '0') continue; // diapositiva oculta
    const sRels = await rels(sp);
    const layoutPath = Object.values(sRels).find((r) => r.type.endsWith('/slideLayout'))?.target;
    const layoutDoc = layoutPath ? await xml(layoutPath) : null;
    const lRels = layoutPath ? await rels(layoutPath) : {};
    const masterPath = Object.values(lRels).find((r) => r.type.endsWith('/slideMaster'))?.target;
    const masterDoc = masterPath ? await xml(masterPath) : null;
    const mRels = masterPath ? await rels(masterPath) : {};
    const themePath = Object.values(mRels).find((r) => r.type.endsWith('/theme'))?.target;
    const themeDoc = themePath ? await xml(themePath) : null;
    const notesPath = Object.values(sRels).find((r) => r.type.endsWith('/notesSlide'))?.target;
    slides.push({ path: sp, doc, rels: sRels, layout: { doc: layoutDoc, rels: lRels }, master: { doc: masterDoc, rels: mRels }, theme: themeDoc, notesPath });
  }

  return { W, H, slides, media, xml };
}

/* ---------- Colores ---------- */
function themeColors(themeDoc) {
  const out = {};
  const scheme = themeDoc ? desc(themeDoc.documentElement, 'clrScheme')[0] : null;
  if (!scheme) return { dk1: '000000', lt1: 'FFFFFF', dk2: '44546A', lt2: 'E7E6E6', accent1: '4472C4', accent2: 'ED7D31', accent3: 'A5A5A5', accent4: 'FFC000', accent5: '5B9BD5', accent6: '70AD47', hlink: '0563C1', folHlink: '954F72' };
  for (const c of scheme.children) {
    const s = kid(c, 'srgbClr'), sys = kid(c, 'sysClr');
    out[c.localName] = attr(s, 'val') || attr(sys, 'lastClr') || '000000';
  }
  return out;
}
function hexToHsl(hex) {
  const r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b); let hh = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; }
  return [hh, s, l];
}
function hslToHex(hh, s, l) {
  const f = (n) => { const k = (n + hh * 12) % 12; const a = s * Math.min(l, 1 - l); const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
  return f(0) + f(8) + f(4);
}

function makeColorResolver(theme, clrMap) {
  const map = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
  if (clrMap) for (const k of Object.keys(map)) { const v = attr(clrMap, k); if (v) map[k] = v; }
  return function color(el) {
    if (!el) return null;
    const c = el.localName === 'srgbClr' || el.localName === 'schemeClr' || el.localName === 'sysClr' || el.localName === 'prstClr' ? el : (kid(el, 'srgbClr') || kid(el, 'schemeClr') || kid(el, 'sysClr') || kid(el, 'prstClr'));
    if (!c) return null;
    let hex;
    if (c.localName === 'srgbClr') hex = attr(c, 'val');
    else if (c.localName === 'sysClr') hex = attr(c, 'lastClr') || '000000';
    else if (c.localName === 'prstClr') hex = { black: '000000', white: 'FFFFFF', red: 'FF0000', blue: '0000FF', green: '008000', yellow: 'FFFF00' }[attr(c, 'val')] || '000000';
    else { const v = attr(c, 'val'); hex = theme[map[v] || v] || theme[v] || '000000'; }
    if (!hex || hex.length !== 6) return null;
    let alpha = 1;
    for (const m of c.children) {
      const v = num(attr(m, 'val')) / 100000;
      const [hh, s, l] = hexToHsl(hex);
      if (m.localName === 'lumMod') hex = hslToHex(hh, s, Math.min(1, l * v));
      else if (m.localName === 'lumOff') hex = hslToHex(hh, s, Math.min(1, l + v));
      else if (m.localName === 'tint') hex = hslToHex(hh, s, l + (1 - l) * (1 - v));
      else if (m.localName === 'shade') hex = hslToHex(hh, s, l * v);
      else if (m.localName === 'alpha') alpha = v;
    }
    return alpha < 1 ? `rgba(${parseInt(hex.slice(0, 2), 16)},${parseInt(hex.slice(2, 4), 16)},${parseInt(hex.slice(4, 6), 16)},${alpha})` : '#' + hex;
  };
}

/* ---------- Renderizado ---------- */
export async function renderSlide(model, slide) {
  const { W, H, media } = model;
  const theme = themeColors(slide.theme);
  const clrMap = slide.master.doc ? desc(slide.master.doc.documentElement, 'clrMap')[0] : null;
  const color = makeColorResolver(theme, clrMap);
  const root = document.createElement('div');
  root.className = 'slide';
  root.style.width = W + 'px';
  root.style.height = H + 'px';

  // Estilos de texto por defecto del patrón
  const txStyles = slide.master.doc ? desc(slide.master.doc.documentElement, 'txStyles')[0] : null;
  const styleFor = (kind, lvl) => {
    const st = kid(txStyles, kind === 'title' ? 'titleStyle' : kind === 'body' ? 'bodyStyle' : 'otherStyle');
    const p = kid(st, `lvl${lvl + 1}pPr`);
    const def = kid(p, 'defRPr');
    return { size: num(attr(def, 'sz'), kind === 'title' ? 4400 : kind === 'body' ? [2800, 2400, 2000, 1800, 1800][lvl] || 1800 : 1800) / 100, color: color(kid(def, 'solidFill')), bullet: !!kid(p, 'buChar') && kind === 'body', bold: attr(def, 'b') === '1', font: attr(kid(def, 'latin'), 'typeface') };
  };

  // Fondo
  const bgOf = async (doc, rels) => {
    const bg = doc ? desc(doc.documentElement, 'bg')[0] : null;
    if (!bg) return null;
    const pr = kid(bg, 'bgPr');
    if (pr) {
      const solid = kid(pr, 'solidFill'); if (solid) return { color: color(solid) };
      const grad = kid(pr, 'gradFill');
      if (grad) { const stops = desc(grad, 'gs').map((g) => color(g)).filter(Boolean); if (stops.length) return { gradient: `linear-gradient(180deg, ${stops.join(',')})` }; }
      const blip = desc(pr, 'blip')[0];
      if (blip) { const rid = [...blip.attributes].find((a) => a.localName === 'embed')?.value; const t = rels[rid]?.target; if (t) return { image: await media(t) }; }
    }
    const ref = kid(bg, 'bgRef');
    if (ref) return { color: color(ref) };
    return null;
  };
  const bg = (await bgOf(slide.doc, slide.rels)) || (await bgOf(slide.layout.doc, slide.layout.rels)) || (await bgOf(slide.master.doc, slide.master.rels));
  if (bg?.color) root.style.background = bg.color;
  if (bg?.gradient) root.style.background = bg.gradient;
  if (bg?.image) { root.style.backgroundImage = `url("${bg.image}")`; root.style.backgroundSize = 'cover'; }

  // Marcadores de posición del diseño y del patrón (para heredar posiciones)
  const phIndex = (doc) => {
    const out = [];
    if (!doc) return out;
    for (const sp of desc(doc.documentElement, 'sp')) {
      const ph = desc(sp, 'ph')[0];
      if (!ph) continue;
      out.push({ type: attr(ph, 'type') || 'body', idx: attr(ph, 'idx'), sp });
    }
    return out;
  };
  const layoutPh = phIndex(slide.layout.doc), masterPh = phIndex(slide.master.doc);
  const findPh = (list, type, idx) => list.find((p) => idx != null && p.idx === idx) || list.find((p) => p.type === type) || (type === 'ctrTitle' && list.find((p) => p.type === 'title')) || (type === 'subTitle' && list.find((p) => p.type === 'body')) || null;

  const ctx = { color, styleFor, media, root, findPh, layoutPh, masterPh };
  // Formas del patrón y del diseño que no son marcadores (logotipos, barras decorativas)
  const showMaster = attr(slide.doc.documentElement, 'showMasterSp') !== '0';
  if (showMaster && slide.master.doc && attr(slide.layout.doc?.documentElement, 'showMasterSp') !== '0') await renderTree(path(slide.master.doc.documentElement, 'cSld', 'spTree'), { ...ctx, rels: slide.master.rels, skipPh: true });
  if (showMaster && slide.layout.doc) await renderTree(path(slide.layout.doc.documentElement, 'cSld', 'spTree'), { ...ctx, rels: slide.layout.rels, skipPh: true });
  await renderTree(path(slide.doc.documentElement, 'cSld', 'spTree'), { ...ctx, rels: slide.rels, skipPh: false });
  return root;
}

function xfrmOf(el) {
  const x = kid(kid(el, 'spPr') || kid(el, 'grpSpPr'), 'xfrm') || kid(el, 'xfrm');
  if (!x) return null;
  const off = kid(x, 'off'), ext = kid(x, 'ext');
  if (!off || !ext) return null;
  return {
    x: num(attr(off, 'x')) / EMU, y: num(attr(off, 'y')) / EMU, w: num(attr(ext, 'cx')) / EMU, h: num(attr(ext, 'cy')) / EMU,
    rot: num(attr(x, 'rot')) / 60000, flipH: attr(x, 'flipH') === '1', flipV: attr(x, 'flipV') === '1',
    chOff: kid(x, 'chOff') ? { x: num(attr(kid(x, 'chOff'), 'x')) / EMU, y: num(attr(kid(x, 'chOff'), 'y')) / EMU } : null,
    chExt: kid(x, 'chExt') ? { w: num(attr(kid(x, 'chExt'), 'cx')) / EMU, h: num(attr(kid(x, 'chExt'), 'cy')) / EMU } : null,
  };
}

async function renderTree(tree, ctx, tf = (b) => b) {
  if (!tree) return;
  for (const el of tree.children) {
    const name = el.localName;
    try {
      if (name === 'sp' || name === 'cxnSp') await renderShape(el, ctx, tf);
      else if (name === 'pic') await renderPic(el, ctx, tf);
      else if (name === 'graphicFrame') await renderFrame(el, ctx, tf);
      else if (name === 'grpSp') {
        const g = xfrmOf(el);
        if (!g) { await renderTree(el, ctx, tf); continue; }
        const sx = g.chExt && g.chExt.w ? g.w / g.chExt.w : 1, sy = g.chExt && g.chExt.h ? g.h / g.chExt.h : 1;
        const inner = (b) => tf({ ...b, x: g.x + (b.x - (g.chOff?.x || 0)) * sx, y: g.y + (b.y - (g.chOff?.y || 0)) * sy, w: b.w * sx, h: b.h * sy });
        await renderTree(el, ctx, inner);
      } else if (name === 'AlternateContent') {
        const fb = kid(el, 'Fallback') || kid(el, 'Choice');
        if (fb) await renderTree(fb, ctx, tf);
      }
    } catch (e) { console.warn('Forma no soportada', e); }
  }
}

function place(div, box, ctx) {
  Object.assign(div.style, { left: box.x + 'px', top: box.y + 'px', width: Math.max(1, box.w) + 'px', height: Math.max(1, box.h) + 'px' });
  const t = [];
  if (box.rot) t.push(`rotate(${box.rot}deg)`);
  if (box.flipH) t.push('scaleX(-1)');
  if (box.flipV) t.push('scaleY(-1)');
  if (t.length) div.style.transform = t.join(' ');
  ctx.root.append(div);
}

function shapeStyle(div, spPr, ctx, styleEl) {
  if (!spPr) return;
  const solid = kid(spPr, 'solidFill');
  const grad = kid(spPr, 'gradFill');
  const noFill = kid(spPr, 'noFill');
  if (solid) div.style.background = ctx.color(solid);
  else if (grad) { const stops = desc(grad, 'gs').map((g) => ctx.color(g)).filter(Boolean); if (stops.length) div.style.background = `linear-gradient(180deg, ${stops.join(',')})`; }
  else if (!noFill && styleEl) { const fr = kid(styleEl, 'fillRef'); if (fr && attr(fr, 'idx') !== '0') { const c = ctx.color(fr); if (c) div.style.background = c; } }
  const ln = kid(spPr, 'ln');
  if (ln && (kid(ln, 'solidFill') || kid(ln, 'gradFill'))) {
    const c = ctx.color(kid(ln, 'solidFill')) || ctx.color(desc(ln, 'gs')[0]) || '#444';
    const w = Math.max(1, num(attr(ln, 'w'), 12700) / EMU);
    div.style.border = `${w}px solid ${c}`;
  } else if ((!ln || (!kid(ln, 'noFill') && !ln.children.length)) && styleEl) {
    const lr = kid(styleEl, 'lnRef');
    if (lr && attr(lr, 'idx') !== '0') { const c = ctx.color(lr); if (c) div.style.border = `1px solid ${c}`; }
  }
  const geom = attr(kid(spPr, 'prstGeom'), 'prst');
  if (geom === 'ellipse') div.style.borderRadius = '50%';
  else if (geom === 'roundRect') div.style.borderRadius = '12px';
}

async function renderShape(sp, ctx, tf) {
  const ph = desc(kid(sp, 'nvSpPr') || sp, 'ph')[0];
  if (ph && ctx.skipPh) return;
  const type = ph ? (attr(ph, 'type') || 'body') : null;
  if (ph && ['sldNum', 'dt', 'ftr'].includes(type) && !desc(sp, 't').length) return;
  const idx = ph ? attr(ph, 'idx') : null;
  const inherited = ph ? [ctx.findPh(ctx.layoutPh, type, idx), ctx.findPh(ctx.masterPh, type, idx)].filter(Boolean) : [];
  let box = xfrmOf(sp);
  if (!box) for (const p of inherited) { box = xfrmOf(p.sp); if (box) break; }
  if (!box) return;
  box = tf(box);
  const div = document.createElement('div');
  div.className = 'shp';
  shapeStyle(div, kid(sp, 'spPr'), ctx, kid(sp, 'style'));
  if (sp.localName === 'cxnSp') {
    const ln = kid(kid(sp, 'spPr'), 'ln');
    const c = ctx.color(kid(ln, 'solidFill')) || ctx.color(kid(kid(sp, 'style'), 'lnRef')) || '#444';
    div.style.border = 'none';
    div.style.borderTop = `${Math.max(1, num(attr(ln, 'w'), 12700) / EMU)}px solid ${c}`;
    if (box.h < 2) box.h = 2;
    place(div, box, ctx);
    return;
  }
  const txBody = kid(sp, 'txBody');
  if (txBody) renderText(div, txBody, ctx, type, inherited);
  place(div, box, ctx);
}

function renderText(div, txBody, ctx, phType, inherited) {
  const kind = phType === 'title' || phType === 'ctrTitle' ? 'title' : phType && phType !== 'sldNum' && phType !== 'dt' && phType !== 'ftr' ? 'body' : 'other';
  const bodyPr = kid(txBody, 'bodyPr');
  const inhBody = inherited.map((p) => kid(kid(p.sp, 'txBody'), 'bodyPr')).filter(Boolean);
  const anchor = attr(bodyPr, 'anchor') || inhBody.map((b) => attr(b, 'anchor')).find(Boolean) || (kind === 'title' ? 'ctr' : 't');
  div.style.justifyContent = anchor === 'ctr' ? 'center' : anchor === 'b' ? 'flex-end' : 'flex-start';
  const ins = (n, d) => num(attr(bodyPr, n) ?? inhBody.map((b) => attr(b, n)).find((v) => v != null), d) / EMU;
  div.style.padding = `${ins('tIns', 45720)}px ${ins('rIns', 91440)}px ${ins('bIns', 45720)}px ${ins('lIns', 91440)}px`;
  const autofit = kid(bodyPr, 'normAutofit');
  const fontScale = autofit ? num(attr(autofit, 'fontScale'), 100000) / 100000 : 1;
  const vert = attr(bodyPr, 'vert');
  if (vert === 'vert' || vert === 'eaVert') div.style.writingMode = 'vertical-rl';
  // Tamaño heredado del marcador del diseño
  const inhSize = (lvl) => {
    for (const p of inherited) {
      const ls = kid(kid(p.sp, 'txBody'), 'lstStyle');
      const d = kid(kid(ls, `lvl${lvl + 1}pPr`), 'defRPr');
      if (attr(d, 'sz')) return num(attr(d, 'sz')) / 100;
    }
    return null;
  };
  const inhAlign = (lvl) => { for (const p of inherited) { const ls = kid(kid(p.sp, 'txBody'), 'lstStyle'); const a = attr(kid(ls, `lvl${lvl + 1}pPr`), 'algn'); if (a) return a; } return null; };
  const counters = {};
  for (const p of kids(txBody, 'p')) {
    const pPr = kid(p, 'pPr');
    const lvl = num(attr(pPr, 'lvl'));
    const base = ctx.styleFor(kind, lvl);
    const size = (inhSize(lvl) || base.size) * fontScale;
    const el = document.createElement('p');
    const algn = attr(pPr, 'algn') || inhAlign(lvl);
    el.style.textAlign = { ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[algn] || 'left';
    el.style.fontSize = (size * 4 / 3).toFixed(1) + 'px';
    if (base.color) el.style.color = base.color;
    if (base.bold) el.style.fontWeight = '700';
    const spc = kid(kid(pPr, 'spcBef'), 'spcPts');
    if (spc) el.style.marginTop = (num(attr(spc, 'val')) / 100 * 4 / 3) + 'px';
    const lnSpc = kid(kid(pPr, 'lnSpc'), 'spcPct');
    if (lnSpc) el.style.lineHeight = (num(attr(lnSpc, 'val')) / 100000 * 1.15).toFixed(2);
    // Viñetas
    const runs = kids(p, 'r').concat(kids(p, 'fld'));
    const hasText = desc(p, 't').some((t) => t.textContent.trim());
    let bullet = null;
    if (hasText && !kid(pPr, 'buNone')) {
      const bc = kid(pPr, 'buChar'), an = kid(pPr, 'buAutoNum');
      if (bc) bullet = attr(bc, 'char');
      else if (an) { counters[lvl] = (counters[lvl] || 0) + 1; bullet = counters[lvl] + '.'; }
      else if (base.bullet && kind === 'body' && phType !== 'subTitle' && phType !== 'ctrTitle') bullet = '•';
    }
    if (bullet) {
      el.style.paddingLeft = (lvl * 28 + 22) + 'px';
      el.style.textIndent = '-22px';
      const b = document.createElement('span'); b.textContent = (/^[!-~]$/.test(bullet) && !/\d/.test(bullet) ? '•' : bullet) + ' '; b.style.display = 'inline-block'; b.style.width = '22px'; b.style.textIndent = '0';
      el.append(b);
    } else if (lvl) el.style.paddingLeft = lvl * 28 + 'px';
    for (const node of p.children) {
      if (node.localName === 'br') { el.append(document.createElement('br')); continue; }
      if (node.localName !== 'r' && node.localName !== 'fld') continue;
      const t = kid(node, 't');
      if (!t) continue;
      const span = document.createElement('span');
      span.textContent = t.textContent;
      const rPr = kid(node, 'rPr');
      if (rPr) {
        if (attr(rPr, 'sz')) span.style.fontSize = (num(attr(rPr, 'sz')) / 100 * fontScale * 4 / 3).toFixed(1) + 'px';
        if (attr(rPr, 'b') === '1') span.style.fontWeight = '700';
        if (attr(rPr, 'b') === '0') span.style.fontWeight = '400';
        if (attr(rPr, 'i') === '1') span.style.fontStyle = 'italic';
        if (attr(rPr, 'u') && attr(rPr, 'u') !== 'none') span.style.textDecoration = 'underline';
        if (attr(rPr, 'strike') && attr(rPr, 'strike') !== 'noStrike') span.style.textDecoration = 'line-through';
        const c = ctx.color(kid(rPr, 'solidFill'));
        if (c) span.style.color = c;
        const hl = kid(rPr, 'highlight');
        if (hl) span.style.background = ctx.color(hl);
        const face = attr(kid(rPr, 'latin'), 'typeface');
        if (face && !face.startsWith('+')) span.style.fontFamily = `"${face}", Calibri, Carlito, Arial, sans-serif`;
        if (attr(rPr, 'baseline') && num(attr(rPr, 'baseline')) > 0) span.style.verticalAlign = 'super';
      }
      el.append(span);
    }
    if (!runs.length && !el.textContent) el.innerHTML = '&nbsp;';
    div.append(el);
  }
}

async function renderPic(pic, ctx, tf) {
  let box = xfrmOf(pic);
  if (!box) return;
  box = tf(box);
  const blip = desc(pic, 'blip')[0];
  const rid = blip ? [...blip.attributes].find((a) => a.localName === 'embed')?.value : null;
  const target = rid ? ctx.rels[rid]?.target : null;
  const url = target ? await ctx.media(target) : null;
  const div = document.createElement('div');
  div.className = 'shp';
  if (url) {
    const img = document.createElement('img');
    img.src = url; img.alt = '';
    const src = kid(kid(pic, 'blipFill'), 'srcRect');
    if (src) {
      // Recorte de imagen
      const l = num(attr(src, 'l')) / 1e5, t = num(attr(src, 't')) / 1e5, r = num(attr(src, 'r')) / 1e5, b = num(attr(src, 'b')) / 1e5;
      const sw = 1 / (1 - l - r || 1), shh = 1 / (1 - t - b || 1);
      Object.assign(img.style, { position: 'absolute', width: sw * 100 + '%', height: shh * 100 + '%', left: -l * sw * 100 + '%', top: -t * shh * 100 + '%', maxWidth: 'none' });
    }
    div.append(img);
  } else {
    div.style.background = '#eef0f3';
  }
  shapeStyle(div, kid(pic, 'spPr'), { ...ctx, color: ctx.color }, null);
  if (url) div.style.background = 'none';
  place(div, box, ctx);
}

async function renderFrame(fr, ctx, tf) {
  let box = xfrmOf(fr);
  if (!box) return;
  box = tf(box);
  const div = document.createElement('div');
  div.className = 'shp';
  const tbl = desc(fr, 'tbl')[0];
  if (tbl) {
    const table = document.createElement('table');
    const cols = desc(kid(tbl, 'tblGrid'), 'gridCol').map((c) => num(attr(c, 'w')) / EMU);
    const cg = document.createElement('colgroup');
    for (const w of cols) { const col = document.createElement('col'); col.style.width = w + 'px'; cg.append(col); }
    table.append(cg);
    for (const tr of kids(tbl, 'tr')) {
      const row = document.createElement('tr');
      row.style.height = num(attr(tr, 'h')) / EMU + 'px';
      for (const tc of kids(tr, 'tc')) {
        if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') continue;
        const td = document.createElement('td');
        if (attr(tc, 'gridSpan')) td.colSpan = num(attr(tc, 'gridSpan'));
        if (attr(tc, 'rowSpan')) td.rowSpan = num(attr(tc, 'rowSpan'));
        const fill = kid(kid(tc, 'tcPr'), 'solidFill');
        if (fill) td.style.background = ctx.color(fill);
        const inner = document.createElement('div');
        const tx = kid(tc, 'txBody');
        if (tx) renderText(inner, tx, ctx, null, []);
        inner.style.padding = '0';
        td.append(...inner.childNodes);
        row.append(td);
      }
      table.append(row);
    }
    div.append(table);
  } else {
    const isChart = desc(fr, 'chart').length > 0;
    Object.assign(div.style, { border: '1px dashed #9aa3b2', alignItems: 'center', justifyContent: 'center', color: '#5b6270', fontSize: '18px', background: 'rgba(240,242,245,.6)' });
    div.textContent = isChart ? 'Gráfico' : 'Objeto incrustado';
  }
  place(div, box, ctx);
}

/** Texto plano de cada diapositiva (para convertir a texto o a Word). */
export function slideText(slide) {
  const out = { title: '', lines: [] };
  const tree = path(slide.doc.documentElement, 'cSld', 'spTree');
  for (const sp of desc(tree, 'sp')) {
    const ph = desc(sp, 'ph')[0];
    const type = ph ? attr(ph, 'type') || 'body' : null;
    if (['sldNum', 'dt', 'ftr'].includes(type)) continue;
    const paras = kids(kid(sp, 'txBody'), 'p').map((p) => ({ text: desc(p, 't').map((t) => t.textContent).join(''), lvl: num(attr(kid(p, 'pPr'), 'lvl')) })).filter((p) => p.text.trim());
    if (!paras.length) continue;
    if ((type === 'title' || type === 'ctrTitle') && !out.title) out.title = paras.map((p) => p.text).join(' ');
    else out.lines.push(...paras);
  }
  for (const tbl of desc(tree, 'tbl')) {
    for (const tr of kids(tbl, 'tr')) out.lines.push({ text: kids(tr, 'tc').map((tc) => desc(tc, 't').map((t) => t.textContent).join('')).join('\t'), lvl: 0 });
  }
  return out;
}

export async function slideImages(model, slide) {
  const out = [];
  for (const pic of desc(slide.doc.documentElement, 'pic')) {
    const blip = desc(pic, 'blip')[0];
    const rid = blip ? [...blip.attributes].find((a) => a.localName === 'embed')?.value : null;
    const t = rid ? slide.rels[rid]?.target : null;
    const url = t ? await model.media(t) : null;
    if (url && !url.startsWith('data:image/tiff')) out.push(url);
  }
  return out;
}

export async function slideNotes(model, slide) {
  if (!slide.notesPath) return '';
  const doc = await model.xml(slide.notesPath);
  if (!doc) return '';
  const parts = [];
  for (const sp of desc(doc.documentElement, 'sp')) {
    const ph = desc(sp, 'ph')[0];
    if (ph && attr(ph, 'type') !== 'body') continue;
    for (const p of desc(sp, 'p')) { const t = desc(p, 't').map((x) => x.textContent).join(''); if (t.trim()) parts.push(t); }
  }
  return parts.join('\n');
}
