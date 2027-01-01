// Traductor dentro del teléfono: motor Bergamot (WebAssembly) con los modelos abiertos de Mozilla.
// Todo pasa por el inglés: de francés a español, por ejemplo, se encadenan fr→en y en→es.
import { UserError } from '../ui.js';
import { isNative } from '../save.js';

export const LANGS = { es: 'Español', en: 'Inglés', pt: 'Portugués', fr: 'Francés', it: 'Italiano', de: 'Alemán', ca: 'Catalán', gl: 'Gallego', eu: 'Euskera', nl: 'Neerlandés', ro: 'Rumano', ru: 'Ruso', uk: 'Ucraniano', pl: 'Polaco', ar: 'Árabe', zh: 'Chino', ja: 'Japonés', ko: 'Coreano', hi: 'Hindi', tr: 'Turco', sv: 'Sueco' };
const ROOT = new URL('traductor/', document.baseURI).href;
const CACHE = 'docs-traductor';

let indexP;
const loadIndex = () => (indexP ||= fetch(ROOT + 'index.json').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch((e) => { indexP = null; console.warn(e); throw new UserError('Esta versión web no incluye el traductor. Lo tienes en la app para Android.'); }));

export const route = (from, to) => (from === to ? [] : from === 'en' || to === 'en' ? [`${from}-${to}`] : [`${from}-en`, `en-${to}`]);

/** Idiomas que se pueden usar aquí: {código: {ready, size}}. En la web solo los que vienen con la app. */
export async function languages() {
  const { pairs } = await loadIndex();
  const out = {};
  for (const l of Object.keys(LANGS)) {
    const mine = l === 'en' ? ['es-en', 'en-es'] : [`${l}-en`, `en-${l}`];
    if (!mine.every((p) => pairs[p])) continue;
    const local = mine.every((p) => pairs[p].local);
    if (!local && !isNative()) continue;
    const states = await Promise.all(mine.map(isReady));
    out[l] = { ready: states.every(Boolean), local, size: mine.reduce((s, p, i) => s + (states[i] ? 0 : pairs[p].size), 0) };
  }
  return out;
}

const fsPath = (pair, name) => `traductor/${pair}/${name}.bin`;
async function isReady(pair) {
  const e = (await loadIndex()).pairs[pair];
  if (!e) return false;
  if (isNative()) {
    if (e.local) return true;
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    try { for (const [name, [, size]] of Object.entries(e.files)) { const s = await Filesystem.stat({ path: fsPath(pair, name), directory: Directory.Data }); if (+s.size !== size) return false; } return true; } catch { return false; }
  }
  try { const c = await caches.open(CACHE); for (const name of Object.keys(e.files)) if (!(await c.match(ROOT + `${pair}/${name}.bin`))) return false; return true; } catch { return false; }
}

/** Descarga lo que falte para traducir de from a to (y de vuelta, con both). onProgress(fracción). */
export async function ensureLanguages(from, to, onProgress, { both = false } = {}) {
  const { pairs, base } = await loadIndex();
  const need = [];
  for (const p of [...route(from, to), ...(both ? route(to, from) : [])]) if (!(await isReady(p))) need.push(p);
  const total = need.reduce((s, p) => s + pairs[p].size, 0);
  let done = 0;
  for (const p of need) {
    for (const [name, [path, size]] of Object.entries(pairs[p].files)) {
      const tick = (got) => onProgress?.(Math.min(1, (done + got) / total), total);
      if (isNative()) {
        const { Filesystem, Directory } = await import('@capacitor/filesystem');
        const sub = await Filesystem.addListener('progress', (e) => tick(e.bytes));
        try { await Filesystem.downloadFile({ url: base + path, path: fsPath(p, name), directory: Directory.Data, recursive: true, progress: true }); }
        catch (e) { console.warn(e); throw new UserError('No se pudo descargar el idioma. Hace falta internet solo esta vez.'); } finally { sub.remove(); }
      } else {
        const res = await fetch(ROOT + `${p}/${name}.bin`).catch(() => null);
        if (!res?.ok) throw new UserError('No se pudo cargar el idioma. Hace falta internet la primera vez.');
        const parts = []; let got = 0;
        const rd = res.body.getReader();
        for (;;) { const { done: end, value } = await rd.read(); if (end) break; parts.push(value); got += value.length; tick(got); }
        const blob = new Blob(parts);
        memory.set(`${p}/${name}`, blob);
        try { const c = await caches.open(CACHE); await c.put(ROOT + `${p}/${name}.bin`, new Response(blob)); } catch { /* sin caché: queda en memoria */ }
      }
      done += size;
    }
  }
}
/** En la web, guarda también el sentido contrario para poder usarlo después sin internet. */
export async function keepBothWays(from, to) {
  if (isNative() || !navigator.onLine || navigator.connection?.saveData) return;
  await ensureLanguages(to, from).catch(() => {});
}
const memory = new Map();

async function readFile(pair, name) {
  const e = (await loadIndex()).pairs[pair];
  let blob = memory.get(`${pair}/${name}`);
  if (!blob && isNative() && !e.local) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Capacitor } = await import('@capacitor/core');
    const { uri } = await Filesystem.getUri({ path: fsPath(pair, name), directory: Directory.Data });
    blob = await (await fetch(Capacitor.convertFileSrc(uri))).blob();
  }
  if (!blob) {
    const url = ROOT + `${pair}/${name}.bin`;
    let hit = null; try { hit = await (await caches.open(CACHE)).match(url); } catch { /* sin caché */ }
    blob = await (hit || await fetch(url)).blob();
  }
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (head[0] === 0x1f && head[1] === 0x8b) return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return blob.arrayBuffer();
}

/* ---------- Motor en un hilo aparte ---------- */
let worker = null, callId = 0, idle = 0;
const waiting = new Map();
let loaded = []; // pares cargados, del más antiguo al más reciente
function call(name, ...args) {
  return new Promise((resolve, reject) => { const id = ++callId; waiting.set(id, { resolve, reject }); worker.postMessage({ id, name, args }); });
}
async function engine() {
  if (worker) return;
  worker = new Worker(ROOT + 'motor/translator-worker.js');
  worker.onmessage = ({ data }) => { const w = waiting.get(data.id); if (!w) return; waiting.delete(data.id); data.error ? w.reject(new Error(data.error.message)) : w.resolve(data.result); };
  worker.onerror = (e) => { console.warn('Traductor', e.message); shutdown(new UserError('El traductor no puede funcionar en este navegador.')); };
  await call('initialize', { cacheSize: 0 });
}
function shutdown(err) {
  worker?.terminate(); worker = null; loaded = [];
  for (const w of waiting.values()) w.reject(err || new Error('Cancelado'));
  waiting.clear();
}
export const cancelTranslation = () => shutdown(Object.assign(new Error('Cancelado'), { cancelled: true }));

async function loadPair(pair) {
  if (loaded.includes(pair)) { loaded = [...loaded.filter((p) => p !== pair), pair]; return; }
  const [from, to] = pair.split('-');
  const e = (await loadIndex()).pairs[pair];
  const names = Object.keys(e.files);
  const vocabs = names.includes('vocab') ? ['vocab'] : ['srcvocab', 'trgvocab'];
  const [model, shortlist, ...v] = await Promise.all(['model', 'lex', ...vocabs].map((n) => readFile(pair, n)));
  // Como mucho dos modelos a la vez, para no agotar la memoria del teléfono
  while (loaded.length > 1) { const old = loaded.shift(); const [f, t] = old.split('-'); await call('freeTranslationModel', { from: f, to: t }); }
  await call('loadTranslationModel', { from, to }, { model, shortlist, vocabs: v });
  loaded.push(pair);
}

/** Traduce una lista de textos. html: conserva etiquetas (negritas, enlaces…). */
export async function translate(texts, from, to, { html = false, onProgress } = {}) {
  clearTimeout(idle);
  const pairs = route(from, to);
  if (!pairs.length) return texts.slice();
  await engine();
  for (const p of pairs) await loadPair(p);
  const models = pairs.map((p) => { const [f, t] = p.split('-'); return { from: f, to: t }; });
  const out = [];
  for (let i = 0; i < texts.length;) {
    const batch = []; let chars = 0;
    while (i + batch.length < texts.length && (!batch.length || chars + texts[i + batch.length].length < 1600)) { chars += texts[i + batch.length].length; batch.push(texts[i + batch.length]); }
    const res = await call('translate', { models, texts: batch.map((text) => ({ text, html, qualityScores: false })) });
    out.push(...res.map((r) => r.target.text));
    i += batch.length;
    onProgress?.(i / texts.length);
  }
  idle = setTimeout(() => { if (!waiting.size) shutdown(); }, 120000); // liberar memoria si no se usa
  return out;
}

/** Traduce texto corrido respetando líneas y espacios. */
export async function translateText(text, from, to, onProgress) {
  const lines = text.split('\n');
  const idx = lines.map((l, i) => (/\p{L}/u.test(l) ? i : -1)).filter((i) => i >= 0);
  const res = await translate(idx.map((i) => lines[i].trim()), from, to, { onProgress });
  idx.forEach((i, k) => { lines[i] = lines[i].match(/^\s*/)[0] + res[k]; });
  return lines.join('\n');
}

const BLOCK = 'p,h1,h2,h3,h4,h5,h6,li,td,th,blockquote,pre,figcaption,dt,dd,div';
/** Traduce un documento HTML por bloques, conservando formato, tablas e imágenes. */
export async function translateHtml(html, from, to, onProgress) {
  const box = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
  const units = [];
  for (const el of box.querySelectorAll(BLOCK)) {
    if (!/\p{L}/u.test(el.textContent)) continue;
    const inner = [...el.children].filter((c) => c.matches(BLOCK + ',table,ul,ol') || c.querySelector(BLOCK));
    if (!inner.length) units.push(el);
    else for (const n of [...el.childNodes]) if (n.nodeType === 3 && /\p{L}/u.test(n.nodeValue)) { const s = box.ownerDocument.createElement('span'); n.replaceWith(s); s.append(n); units.push(s); }
  }
  const keep = [];
  const src = units.map((el) => {
    // Imágenes y atributos pesados se apartan y vuelven a su sitio al terminar
    const c = el.cloneNode(true);
    c.querySelectorAll('*').forEach((n) => { const k = keep.push([...n.attributes].map((a) => [a.name, a.value])) - 1; for (const a of [...n.attributes]) n.removeAttribute(a.name); n.setAttribute('id', 'k' + k); });
    return c.innerHTML.replace(/\s+/g, ' ');
  });
  const res = await translate(src, from, to, { html: true, onProgress });
  units.forEach((el, i) => {
    el.innerHTML = res[i];
    el.querySelectorAll('[id^=k]').forEach((n) => { const a = keep[+n.id.slice(1)]; n.removeAttribute('id'); a?.forEach(([k, v]) => n.setAttribute(k, v)); });
  });
  return box.innerHTML;
}

/* ---------- Detectar el idioma ---------- */
const WORDS = {
  es: 'el la los las de que y en un una por con para no es se del al como más pero su está fue muy también',
  en: 'the of and to in is that for it with as was on are be this have from or by not you we they will',
  pt: 'o a os as de que e em um uma por com para não é se do da ao como mais mas seu está foi muito também você são',
  fr: 'le la les des de que et en un une par avec pour pas est se du au comme plus mais son sont dans vous nous être',
  it: 'il lo la gli le di che e in un una per con non è si del della al come più ma suo sono anche questo nel',
  de: 'der die das und in zu den mit von für auf ist im nicht ein eine als auch es an werden aus sie wir ich',
  ca: 'el la els les de que i en un una per amb no és es del al com més però seva està molt també aquest',
  nl: 'de het een van en in is dat op te voor met niet zijn aan er ook als door maar bij wij',
};
export function detectLanguage(text) {
  const t = text.slice(0, 3000);
  const script = [[/[\u3040-\u30ff]/g, 'ja'], [/[\uac00-\ud7af]/g, 'ko'], [/[\u4e00-\u9fff]/g, 'zh'], [/[\u0600-\u06ff]/g, 'ar'], [/[\u0900-\u097f]/g, 'hi'], [/[іїєґ]/gi, 'uk'], [/[\u0400-\u04ff]/g, 'ru']];
  for (const [re, l] of script) if ((t.match(re) || []).length > Math.max(1, t.length * 0.06)) return l;
  const words = t.toLowerCase().match(/\p{L}+/gu) || [];
  let best = null, top = 0;
  for (const [l, list] of Object.entries(WORDS)) { const set = new Set(list.split(' ')); const s = words.filter((w) => set.has(w)).length + ({ es: /[ñ¿¡]/, pt: /[ãõ]/, de: /ß/, fr: /[œêè]/ }[l]?.test(t) ? 1.5 : 0); if (s > top) { top = s; best = l; } }
  return top >= Math.max(1, words.length * 0.12) ? best : null;
}
