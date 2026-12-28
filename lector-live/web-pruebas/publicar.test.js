const { test } = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), os = require('os');
const cargar = async () => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')), 'w.mjs'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../publicar/_worker.js'), 'utf8')); return (await import(pathToFileURL(f))).default; };
const pide = async (ruta, visto = []) => { const w = await cargar(), env = { APPS: { get: async k => { visto.push(k.replace(/^web\/[^/]+\//, '')); return { body: 'x', size: 1, httpEtag: '"e"' }; } } }; const r = await w.fetch(new Request('https://x.test' + ruta), env); return [r.status, r.headers.get('location') || visto[0], r.headers]; };
test('direcciones limpias', async () => {
  for (const [de, a_] of [['/', 'index.html'], ['/lector', 'lector.html'], ['/juegos/', 'juegos/index.html'], ['/lector.js', 'lector.js'], ['/descargar', 'apk/__APP__.apk'], ['/descargar-32', 'apk/__APP__-32.apk']]) { const r = await pide(de); a.deepEqual([r[0], r[1]], [200, a_], de); }
});
test('las antiguas llevan a las limpias', async () => {
  for (const [de, a_] of [['/lector.html', '/lector'], ['/index.html', '/'], ['/juegos/index.html?x=1', '/juegos/?x=1'], ['/marcos/index.html', '/marcos/']]) { const r = await pide(de); a.deepEqual([r[0], r[1]], [301, 'https://x.test' + a_], de); }
});
test('el lector solo corre código propio', async () => { a.match((await pide('/lector'))[2].get('content-security-policy'), /default-src 'self'/); a.equal((await pide('/juegos/'))[2].get('content-security-policy'), null); });
