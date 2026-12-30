// La web como queda publicada: con su versión, guardada en el teléfono y con mala señal. Uso: node web-pruebas/rapida.e2e.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), a = require('assert/strict'), { pathToFileURL } = require('url');
(async () => {
  const W = path.join(__dirname, '..', 'web'), fuente = fs.readFileSync(path.join(__dirname, '../publicar/_worker.js'), 'utf8'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'rapida-'));
  const armar = async v => { const f = path.join(d, v + '.mjs'); fs.writeFileSync(f, fuente.replace('__VERSION__', v)); return (await import(pathToFileURL(f))).default; };
  // El mismo cambio que hace publicar.sh en las páginas.
  const regla = /s#(\(src\|href\)[^#]+)#/.exec(fs.readFileSync(path.join(__dirname, '../publicar/publicar.sh'), 'utf8'))[1].replaceAll('\\"', '"'); a.ok(regla);
  let v = 'uno', lento = 0; const pedidos = [], obras = { uno: await armar('uno'), dos: await armar('dos') };
  const APPS = { get: async k => { const f = k.split('/').slice(2).join('/'); let b; try { b = fs.readFileSync(path.join(W, f)); } catch { return null; } if (/^(index|lector|mini|juegos\/index)\.html$/.test(f)) b = b.toString().replace(new RegExp(regla, 'g'), `$1="$2?v=${v}"`); return { body: b, size: b.length, httpEtag: `"${v}"` }; } };
  const web = http.createServer(async (q, r) => { pedidos.push(q.url); if (lento) await new Promise(s => setTimeout(s, lento)); const x = await obras[v].fetch(new Request('http://127.0.0.1' + q.url, { headers: q.headers.range ? { range: q.headers.range } : {} }), { APPS }); r.writeHead(x.status, Object.fromEntries(x.headers)); r.end(Buffer.from(await x.arrayBuffer())); });
  await new Promise(s => web.listen(0, s)); const u = `http://127.0.0.1:${web.address().port}`;
  const nav = await chromium.launch(), c = await nav.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errores = []; p.on('pageerror', e => errores.push(e.message)); await c.route('https://**', r => r.abort());
  const guardado = () => p.evaluate(async () => (await (await caches.open('doxeombl-web')).keys()).map(k => new URL(k.url).pathname + new URL(k.url).search)), entra = async () => { await p.goto(u + '/lector'); await p.waitForSelector('#puerta:visible'); };
  await entra(); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(300); await entra(); await p.waitForTimeout(500);
  a.ok((await guardado()).some(x => x === '/lector.js?v=uno'), 'la segunda visita se guarda'); pedidos.length = 0; await entra(); await p.waitForTimeout(300);
  a.deepEqual(pedidos.filter(x => /\?v=/.test(x)), [], 'la tercera no vuelve a pedir programas'); a.ok(pedidos.length <= 4, pedidos.join(' '));
  const peso = await p.evaluate(async () => { const k = await caches.open('doxeombl-web'); let n = 0; for (const x of await k.keys()) n += (await (await k.match(x)).arrayBuffer()).byteLength; return n; }); a.ok(peso < 1e6, 'guarda ' + peso);
  // Señal malísima: la página sale a los tres segundos con lo guardado.
  lento = 9000; const t0 = Date.now(); await p.goto(u + '/lector', { waitUntil: 'commit' }); await p.waitForSelector('#puerta:visible'); const tarda = Date.now() - t0; a.ok(tarda > 2500 && tarda < 5500, 'tardó ' + tarda); lento = 0;
  await c.setOffline(true); await entra(); await p.click('#sin-cuenta'); await p.waitForSelector('#chat p'); await c.setOffline(false);
  // Al publicar otra versión se ve enseguida y la vieja no se queda ocupando sitio.
  v = 'dos'; await entra(); await p.waitForTimeout(600); const g = await guardado(); a.ok(g.includes('/lector.js?v=dos')); a.ok(!g.some(x => x.endsWith('?v=uno')), g.join(' '));
  // Un chat desbocado: mil comentarios y la pantalla no se traba; si subiste a leer, no te mueve.
  const j = o => ({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: o }); let ws, n = 0;
  await c.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', r => { const x = r.request().url(); r.fulfill(x.includes('grant_type') ? j({ access_token: 't', refresh_token: 'r', user: { id: 'u', email: 'prueba@example.com' } }) : x.includes('/perfiles') ? j([{ estado: 'aprobado', es_admin: false, acceso_hasta: null, config_version: 0, config: null, puede_chat: true }]) : x.includes('/pase') ? j({ pase: 'pase' }) : j({})); });
  await p.routeWebSocket(/ws\.eulerstream\.com/, s => { ws = s; manda(1); }); const manda = k => ws.send(JSON.stringify({ messages: Array.from({ length: k }, () => ({ type: 'WebcastChatMessage', data: { common: { msgId: 'm' + ++n, createTime: String(Date.now()) }, user: { userId: 'u' + n, nickname: 'Persona', uniqueId: 'p' + n }, comment: 'hola ' + n } })) }));
  await entra(); await p.fill('[name=correo]', 'prueba@example.com'); await p.fill('[name=clave]', 'x'); await p.click('#ver-clave'); a.equal(await p.getAttribute('[name=clave]', 'type'), 'text'); await p.click('#entrar .boton'); await p.fill('[name=usuario]', 'ana'); await p.click('#b-conectar'); await p.waitForSelector('#chat p');
  await p.evaluate(() => { window.peor = 0; let t = performance.now(); const f = () => { const x = performance.now(); window.peor = Math.max(window.peor, x - t); t = x; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  for (let i = 0; i < 40; i++) { manda(25); await p.waitForTimeout(20); } await p.waitForFunction(x => chat.lastElementChild.textContent.endsWith('hola ' + x), n); const abajo = () => p.evaluate(() => chat.scrollHeight - chat.scrollTop - chat.clientHeight);
  a.equal(await p.locator('#chat p').count(), 150); a.ok(await abajo() < 5, 'queda abajo'); const peor = await p.evaluate(() => window.peor); a.ok(peor < 250, 'se trabó ' + peor);
  await p.evaluate(() => { chat.scrollTop = 100; }); await p.waitForTimeout(100); manda(3); await p.waitForSelector('#bajar:visible'); a.equal(await p.textContent('#bajar'), '3 nuevos, bajar'); await p.click('#bajar'); await p.waitForSelector('#bajar', { state: 'hidden' }); a.ok(await abajo() < 5);
  // Se va el internet y vuelve: lo dice, espera y sigue solo.
  await c.setOffline(true); await p.waitForFunction(() => document.querySelector('#estado').textContent === 'Sin internet'); a.match(await p.textContent('#falla'), /Vuelvo solo/); await c.setOffline(false); await p.waitForFunction(() => document.querySelector('#estado').textContent === 'Conectado'); a.equal(await p.textContent('#falla'), '');
  // Cada sección recuerda por dónde ibas; tocarla otra vez sube.
  await p.click('nav [data-p=alertas]'); await p.evaluate(() => scrollTo(0, 300)); await p.click('nav [data-p=notas]'); a.equal(await p.evaluate(() => scrollY), 0); await p.click('nav [data-p=alertas]'); a.equal(await p.evaluate(() => scrollY), 300); await p.click('nav [data-p=alertas]'); a.equal(await p.evaluate(() => scrollY), 0);
  a.deepEqual(errores, []); await nav.close(); web.close(); console.log('rapida: todo bien', Math.round(peso / 1000) + ' KB guardados, peor pausa ' + Math.round(peor) + ' ms');
})().catch(e => { console.error(e); process.exit(1); });
