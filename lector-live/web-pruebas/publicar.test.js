const { test } = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), os = require('os');
const cargar = async () => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')), 'w.mjs'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../publicar/_worker.js'), 'utf8')); return (await import(pathToFileURL(f))).default; };
const pide = async (ruta, visto = []) => { const w = await cargar(), env = { APPS: { get: async k => { visto.push(k.replace(/^web\/[^/]+\//, '')); return { body: 'x', size: 1, httpEtag: '"e"' }; } } }; const r = await w.fetch(new Request('https://x.test' + ruta), env); return [r.status, r.headers.get('location') || visto[0], r.headers]; };
test('direcciones limpias', async () => {
  for (const [de, a_] of [['/', 'index.html'], ['/lector', 'lector.html'], ['/juegos/', 'juegos/index.html'], ['/lector.js', 'lector.js'], ['/descargar', 'apk/__APP__.apk'], ['/descargar-32', 'apk/__APP__-32.apk'], ['/voz-espana-1', 'voces/espana-1.onnx']]) { const r = await pide(de); a.deepEqual([r[0], r[1]], [200, a_], de); }
});
test('las antiguas llevan a las limpias', async () => {
  for (const [de, a_] of [['/lector.html', '/lector'], ['/index.html', '/'], ['/juegos/index.html?x=1', '/juegos/?x=1'], ['/marcos/index.html', '/marcos/']]) { const r = await pide(de); a.deepEqual([r[0], r[1]], [301, 'https://x.test' + a_], de); }
});
// Supabase y el modelo, de mentira: aquí se comprueba quién puede pedir y qué se devuelve.
const traductor = async (fila, modelo) => {
  const w = await cargar(), dichos = [], real = globalThis.fetch; let miradas = 0; globalThis.fetch = async u => { miradas++; a.match(String(u), /id=eq\.11111111-/); return Response.json(fila ? [fila] : []); };
  const pide = (ruta, cuerpo, t = 'x.' + Buffer.from(JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111' })).toString('base64url') + '.y') => w.fetch(new Request('https://x.test' + ruta, { method: 'POST', headers: t ? { authorization: 'Bearer ' + t } : {}, body: JSON.stringify(cuerpo) }), { AI: { run: async (m, o) => { dichos.push(o.messages[1].content); return { choices: [{ message: { content: await modelo(o.messages[1].content) } }] }; } } });
  return { pide, dichos, miradas: () => miradas, fin: () => { globalThis.fetch = real; } };
};
test('traducir: solo con cuenta aprobada, y la cuenta se mira una vez', async () => {
  const bien = { estado: 'aprobado', es_admin: false, acceso_hasta: null, puede_traduccion: true };
  for (const [fila, status] of [[bien, 200], [null, 401], [{ ...bien, estado: 'bloqueado' }, 401], [{ ...bien, puede_traduccion: false }, 401], [{ ...bien, acceso_hasta: '2020-01-01T00:00:00Z' }, 401], [{ ...bien, estado: 'pendiente', es_admin: true }, 200]]) {
    const t = await traductor(fila, () => 'en|Buena jugada'); try { const r = await t.pide('/traducir', { texto: 'Nice play' }); a.equal(r.status, status, JSON.stringify(fila)); if (status === 200) a.deepEqual(await r.json(), { idioma: 'en', texto: 'Buena jugada' }); else a.equal(t.dichos.length, 0); } finally { t.fin(); }
  }
  const t = await traductor(bien, x => ({ hola: '=', oi: 'pt|hola', raro: 'No puedo ayudar con eso', ola: 'es|hola' }[x] ?? 'en|x'));
  try {
    a.equal((await t.pide('/traducir', { texto: 'oi' }, '')).status, 401); a.equal((await t.pide('/traducir', { texto: 'oi' }, 'basura')).status, 401); a.equal(t.miradas(), 0);
    for (const x of ['hola', 'raro', 'ola', '']) a.deepEqual(await (await t.pide('/traducir', { texto: x })).json(), {}, x);
    a.deepEqual(await (await t.pide('/traducir', { texto: 'oi' })).json(), { idioma: 'pt', texto: 'hola' }); a.equal(t.miradas(), 1);
    await t.pide('/traducir', { texto: 'z'.repeat(5000) }); a.equal(t.dichos.at(-1).length, 200); a.equal((await t.pide('/traducir', { texto: 'z'.repeat(9000) })).status, 200);
    let n = 0; while ((await t.pide('/traducir', { texto: 'oi' })).status === 200) n++; a.ok(n < 40, 'hay un tope por minuto');
    a.equal((await t.pide('/otra', {})).status, 405);
  } finally { t.fin(); }
  const caido = await traductor(bien, () => { throw new Error('sin cupo'); }); try { a.equal((await caido.pide('/traducir', { texto: 'oi' })).status, 503); } finally { caido.fin(); }
});
test('variantes: cada palabra con las suyas, sin las que en español son de todos los días', async () => {
  const t = await traductor({ estado: 'aprobado', puede_traduccion: true }, x => ({ plátano: 'banana, banane, банан, 香蕉, plátano, to\n', burro: 'donkey, âne, casa, 太, 太った' }[x]));
  try { a.deepEqual(await (await t.pide('/variantes', { palabras: ['plátano', ' burro '] })).json(), { palabras: { plátano: ['banana', 'banane', 'банан', '香蕉'], burro: ['donkey', 'âne', '太った'] } }); } finally { t.fin(); }
});
test('el lector solo corre código propio', async () => { a.match((await pide('/lector'))[2].get('content-security-policy'), /default-src 'self'/); a.equal((await pide('/juegos/'))[2].get('content-security-policy'), null); });
test('lo que lleva la versión se guarda para siempre; lo demás se vuelve a preguntar', async () => {
  const c = async r => (await pide(r))[2].get('cache-control');
  a.match(await c('/lector.js?v=__VERSION__'), /immutable/); for (const r of ['/lector.js', '/lector.js?v=otra', '/lector', '/avisos.js']) a.equal(await c(r), 'no-cache', r); a.match(await c('/img/x.webp'), /max-age=86400/);
});
