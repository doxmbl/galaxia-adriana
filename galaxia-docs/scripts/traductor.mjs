// Prepara el traductor sin internet en public/traductor/: motor (Bergamot, WebAssembly) y modelos de Mozilla.
// TRADUCTOR_IDIOMAS=es,pt,fr elige qué idiomas van dentro de la app (siempre con el inglés). Por defecto, solo español.
import { mkdirSync, existsSync, readFileSync, writeFileSync, copyFileSync, statSync, rmSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const OUT = 'public/traductor';
const MOTOR = 'node_modules/@browsermt/bergamot-translator/worker';
const { base, pairs } = JSON.parse(readFileSync('scripts/traductor-modelos.json', 'utf8'));
const langs = (process.env.TRADUCTOR_IDIOMAS || 'es').split(',').map((s) => s.trim()).filter(Boolean);
const wanted = new Set(langs.flatMap((l) => [`${l}-en`, `en-${l}`]));

mkdirSync(`${OUT}/motor`, { recursive: true });
copyFileSync(`${MOTOR}/bergamot-translator-worker.js`, `${OUT}/motor/bergamot-translator-worker.js`);
copyFileSync(`${MOTOR}/bergamot-translator-worker.wasm`, `${OUT}/motor/bergamot-translator-worker.wasm`);
// Único cambio al original: no depender del tipo MIME con que se sirva el .wasm
const src = readFileSync(`${MOTOR}/translator-worker.js`, 'utf8');
const patched = src.replace('WebAssembly.instantiateStreaming(response, {', 'response.arrayBuffer().then((wasm) => WebAssembly.instantiate(wasm, {')
  .replace('}).then(({instance}) => accept(instance)).catch(reject);', '})).then(({instance}) => accept(instance)).catch(reject);');
if (patched === src) throw new Error('El motor de traducción cambió: revisar scripts/traductor.mjs');
writeFileSync(`${OUT}/motor/translator-worker.js`, patched);

const md5 = (buf) => createHash('md5').update(buf).digest('base64');
const index = { base, pairs: {} };
for (const d of readdirSync(OUT)) if (/^[a-z_]+-[a-z_]+$/.test(d) && !wanted.has(d)) rmSync(`${OUT}/${d}`, { recursive: true });
for (const [pair, files] of Object.entries(pairs)) {
  let local = wanted.has(pair);
  const entry = { files: {}, size: 0 };
  for (const [name, [path, size, hash]] of Object.entries(files)) {
    entry.files[name] = [path, size]; entry.size += size;
    if (!local) continue;
    const dest = `${OUT}/${pair}/${name}.bin`;
    if (existsSync(dest) && statSync(dest).size === size) continue;
    try {
      const res = await fetch(base + path);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (md5(buf) !== hash) throw new Error('el archivo no coincide con el esperado');
      mkdirSync(`${OUT}/${pair}`, { recursive: true });
      writeFileSync(dest, buf);
    } catch (e) { console.warn(`[traductor] ${pair}/${name}: ${e.message}. Ese idioma no irá dentro de la app.`); local = false; }
  }
  entry.local = local;
  index.pairs[pair] = entry;
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(index));
console.log('[traductor] dentro de la app:', Object.entries(index.pairs).filter(([, v]) => v.local).map(([k]) => k).join(', ') || 'ninguno');
if (process.env.CI && ![...wanted].every((p) => index.pairs[p]?.local)) { console.error('[traductor] Faltan idiomas: no se compila una app con el traductor incompleto.'); process.exit(1); }
