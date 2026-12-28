// Recorrido del lector con un servidor simulado. Uso: node web-pruebas/lector.e2e.js  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const web = http.createServer((q, r) => fs.readFile(path.join(W, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/lector$/, "/lector.html")), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url === '/lector' ? 'html' : q.url.split('?')[0].split('.').pop()] || 'application/octet-stream' }); r.end(b); }));
web.listen(0, async () => {
  const nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 390, height: 844 } }), errores = []; p.on('pageerror', e => errores.push(e.message));
  let pases = 0, renovadas = 0, vence = false; const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', async r => {
    const q = r.request(), u = q.url(), j = (status, o) => r.fulfill({ status, headers: cors, json: o }); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (u.includes('grant_type=password')) return q.postDataJSON().password === 'buena' ? j(200, { access_token: 't1', refresh_token: 'r1', user: { id: 'u1', email: 'prueba@example.com' } }) : j(400, { error_code: 'invalid_credentials' });
    if (u.includes('refresh_token')) { renovadas++; return j(200, { access_token: 't2', refresh_token: 'r2' }); }
    if (vence && q.headers().authorization === 'Bearer t1') return j(401, {});
    if (u.includes('/perfiles')) return j(200, [{ estado: 'aprobado', es_admin: false, nombre: 'Prueba', acceso_hasta: null, config_version: 3, config: { velocidad: 1.4, modoNombre: 'PRIMERAS_LETRAS', letras: 3, ruletas: '[{"n":"Premios","o":["Uno","Dos"]}]', alertas: { personajes: ['CHISPA'], desde: 5 } }, puede_chat: true, puede_alertas: true, puede_juego: false, puede_ruleta: true }]);
    if (u.includes('/functions/v1/pase')) { pases++; return j(200, { pase: 'pase-' + pases }); } return j(404, {});
  });
  let ws, abiertos = 0; await p.routeWebSocket(/ws\.eulerstream\.com/, s => { ws = s; abiertos++; a.match(s.url(), /uniqueId=ana&jwtKey=pase-/); });
  let n = 0; const manda = (type, d, quien = ['1', 'ana_1', 'Fernanda']) => ws.send(JSON.stringify({ timestamp: Date.now(), messages: [{ type, data: { common: { msgId: 'm' + n++, roomId: '7', createTime: '' + Date.now() }, user: { userId: quien[0], uniqueId: quien[1], nickname: quien[2] }, ...d } }] }));
  await p.goto(`http://127.0.0.1:${web.address().port}/lector`);
  await p.fill('[name=correo]', 'prueba@example.com'); await p.fill('[name=clave]', 'mala'); await p.click('#entrar .boton'); await p.waitForFunction(() => /no son correctos/.test(document.querySelector('#puerta .falla').textContent));
  await p.fill('[name=clave]', 'buena'); await p.click('#entrar .boton'); await p.waitForSelector('#conectar:visible');
  await p.waitForFunction(() => JSON.parse(localStorage['doxeombl-lector']).repartida === 3); const o = await p.evaluate(() => JSON.parse(localStorage['doxeombl-lector']));
  a.equal(o.voz.velocidad, 1.4); a.equal(o.voz.nombres, 'corto'); a.deepEqual(o.alertas.personajes, ['chispa']); a.equal(o.ruletas[0].nombre, 'Premios');
  await p.click('nav [data-p=jugar]'); a.match(await p.textContent('#jugar'), /no tiene los juegos encendidos/); await p.click('nav [data-p=live]');
  vence = true; await p.fill('[name=usuario]', '@Ana'); await p.click('#b-conectar'); await p.waitForFunction(() => /Conectando/.test(document.querySelector('#estado').textContent));
  while (!ws) await p.waitForTimeout(50); a.equal(renovadas, 1); a.equal(pases, 1);
  manda('WebcastChatMessage', { comment: 'soy de Perú <img src=x onerror=alert(1)>' }); manda('WebcastChatMessage', { comment: 'Soy de Perú' }); manda('WebcastChatMessage', { comment: 'qué mierda' }, ['2', 'leo', 'Leo 🇲🇽']);
  const rosa = (c, f, de) => manda('WebcastGiftMessage', { giftId: 5, groupId: 'g', repeatCount: c, repeatEnd: f, giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 1 } }, de);
  for (let i = 1; i < 6; i++) rosa(i, 0); rosa(5, 1); rosa(1, 1, ['2', 'leo', 'Leo 🇲🇽']);
  await p.waitForFunction(() => document.querySelectorAll('#chat .regala').length === 2); const chat = await p.textContent('#chat');
  a.match(chat, /te regaló 5 rosas/); a.match(chat, /qué m•••••/); a.equal(await p.locator('#chat img[src=x]').count(), 0); a.equal(await p.textContent('#estado'), 'Conectado');
  // Traductor y palabras en todos los idiomas, con la página de mentira contestando.
  const traducidos = [], buscadas = []; let traduce = 200;
  await p.route('**/traducir', async r => { const t = r.request().postDataJSON().texto; traducidos.push([t, r.request().headers().authorization]); a.deepEqual(Object.keys(r.request().postDataJSON()), ['texto'], 'sin el nombre de nadie'); if (t === 'nice play bro') await new Promise(s => setTimeout(s, 400)); r.fulfill({ status: traduce, json: { 'nice play bro': { idioma: 'en', texto: 'buena jugada, bro' }, 'muito bom': { idioma: 'pt', texto: 'muy bueno' }, 'you are ugly': { idioma: 'en', texto: 'eres feo' } }[t] || {} }); });
  await p.route('**/variantes', r => { const l = r.request().postDataJSON().palabras; buscadas.push(...l); r.fulfill({ json: { palabras: Object.fromEntries(l.map(x => [x, ['laid', 'уродливый']])) } }); });
  manda('WebcastChatMessage', { comment: 'thanks for the live' }); await p.waitForFunction(() => /thanks for/.test(document.querySelector('#chat').textContent)); a.equal(traducidos.length, 0, 'apagado no manda nada');
  await p.click('nav [data-p=ajustes]'); a.equal(await p.locator('.cuales').isVisible(), false); await p.click('label:has-text("Traducir comentarios")'); await p.click('.cuales button:has-text("Inglés")'); a.equal(await p.getAttribute('.cuales button:has-text("Todos")', 'aria-pressed'), 'false');
  await p.fill('#ajustes textarea', 'feo'); await p.locator('#ajustes textarea').blur(); await p.waitForSelector('#variantes details'); a.match(await p.textContent('#variantes'), /feo: laid, уродливый/); a.deepEqual(buscadas, ['feo']); if (process.argv[2]) { await p.locator('#ajustes textarea').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.argv[2] + '/idiomas.png' }); }
  await p.click('nav [data-p=live]'); const van = async () => p.evaluate(() => [...document.querySelectorAll('#chat .dice')].map(x => x.textContent));
  for (const comment of ['nice play bro', 'hola a todos', 'muito bom', 'you are ugly', 'ты уродливый', 'ya terminé']) manda('WebcastChatMessage', { comment });
  await p.waitForFunction(() => /уу|ты у•/.test(document.querySelector('#chat').textContent) && /ya terminé/.test(document.querySelector('#chat').textContent) && /buena jugada/.test(document.querySelector('#chat').textContent)); const dichas = (await van()).join('|');
  a.match(dichas, /nice play bro ?buena jugada, bro/); a.match(dichas, /muito bom(\||$)/, 'solo el idioma elegido'); a.match(dichas, /••• ••• ••••eres f••/); a.ok(!traducidos.some(t => /hola|terminé/.test(t[0])), 'el español no se manda'); a.equal(traducidos[0][1], 'Bearer t2');
  a.ok(dichas.indexOf('nice play') < dichas.indexOf('muito bom') && dichas.indexOf('muito bom') < dichas.indexOf('ты'), 'en su orden');
  traduce = 503; manda('WebcastChatMessage', { comment: 'see you later' }); await p.waitForFunction(() => /see you later/.test(document.querySelector('#chat').textContent) && /traductor no está disponible/.test(document.querySelector('#chat').textContent));
  await p.click('[data-v=paises]'); await p.waitForFunction(() => /Perú/.test(document.querySelector('#tabla').textContent)); a.match(await p.textContent('#tabla'), /1🇵🇪 Perú5.*2🇲🇽 México1/);
  a.match(await p.textContent('.alerta'), /Fernanda/); // la de 1 moneda no llega al mínimo repartido
  const antes = ws; await ws.close({ code: 4000 }); for (let i = 0; i < 80 && ws === antes; i++) await p.waitForTimeout(50); a.equal(abiertos, 2); a.equal(pases, 1, 'reconecta con el mismo pase');
  manda('WebcastRoomUserSeqMessage', { viewerCount: 31 }); await p.waitForFunction(() => document.querySelector('#estado').textContent === '31 viendo');
  // Que no se cierre: la recarga pide permiso, y al volver sigue el mismo live con quién donó.
  const dialogos = []; p.on('dialog', d => { dialogos.push(d.type()); d.accept(); }); const previa = ws; await p.reload(); a.deepEqual(dialogos, ['beforeunload']);
  await p.waitForSelector('#volver'); for (let i = 0; i < 80 && ws === previa; i++) await p.waitForTimeout(50); a.equal(abiertos, 3); manda('WebcastRoomUserSeqMessage', { viewerCount: 32 }); await p.waitForFunction(() => document.querySelector('#estado').textContent === '32 viendo');
  await p.click('#volver'); await p.click('[data-v=paises]'); await p.waitForFunction(() => /Perú5/.test(document.querySelector('#tabla').textContent)); a.equal(await p.locator('#volver').count(), 0);
  // «Atrás» pregunta en vez de salir.
  await p.goBack(); await p.waitForSelector('#hoja[open]'); a.match(await p.textContent('#hoja'), /sigue en marcha/); await p.click('text=Seguir leyendo'); a.match(p.url(), /\/lector$/); a.equal(await p.textContent('#estado'), '32 viendo');
  // Una conexión muerta que nadie avisó se cambia al volver la red.
  const muerta = ws; await p.evaluate(() => dispatchEvent(new Event('online'))); for (let i = 0; i < 80 && ws === muerta; i++) await p.waitForTimeout(50); a.equal(abiertos, 4); manda('WebcastRoomUserSeqMessage', { viewerCount: 33 }); await p.waitForFunction(() => document.querySelector('#estado').textContent === '33 viendo');
  await p.click('#b-parar'); await p.waitForSelector('#conectar:visible'); a.deepEqual(errores, []); a.equal(await p.evaluate(() => localStorage['doxeombl-vivo']), undefined); await p.reload(); await p.waitForSelector('#conectar:visible'); a.equal(await p.locator('#volver').count(), 0, 'tras Parar no se retoma'); a.equal(dialogos.length, 1); a.deepEqual(errores, []); console.log('lector: todo bien'); await nav.close(); web.close();
}).on('error', e => { console.error(e); process.exit(1); });
process.on('unhandledRejection', async e => { console.error(e); if (globalThis.pag) console.error(await globalThis.pag.textContent('#chat'), globalThis.vistos); process.exit(1); });
