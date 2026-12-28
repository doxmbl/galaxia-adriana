// Silenciar, meta, repetidos y resumen, con un servidor simulado. Uso: node web-pruebas/cuenta.e2e.js [carpeta de capturas]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const web = http.createServer((q, r) => fs.readFile(path.join(W, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/lector$/, '/lector.html')), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.startsWith('/lector') && !q.url.includes('.') ? 'html' : q.url.split('.').pop()] || 'application/octet-stream' }); r.end(b); }));
web.listen(0, async () => {
  const nav = await chromium.launch(), c = await nav.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errores = [], foto = async n => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${n}.png` }); p.on('pageerror', e => errores.push(e.message)); p.on('dialog', d => d.accept());
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', r => { const u = r.request().url(), j = o => r.fulfill({ status: 200, headers: cors, json: o }); if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); if (u.includes('/perfiles')) return j([{ estado: 'aprobado', es_admin: false, nombre: 'P', config_version: 0 }]); if (u.includes('/pase')) return j({ pase: 'x' }); return j([]); });
  const pedidos = []; let perdido = { monedas: 0, seguidores: 0, likes: 0, comentarios: 0, pico: 0, gente: [] };
  await p.route('**/avisos', r => { const d = r.request().postDataJSON(); pedidos.push(d); r.fulfill({ json: d.accion === 'perdido' ? perdido : d.accion === 'ventana' ? { clave: 'c/d' } : { bien: true } }); });
  let ws, n = 0; await p.routeWebSocket(/ws\.eulerstream\.com/, s => { ws = s; });
  const manda = (type, d = {}, quien = ['1', 'ana_1', 'Fernanda'], hace = 0, sala = '7') => ws.send(JSON.stringify({ timestamp: Date.now(), messages: [{ type, data: { common: { msgId: 'm' + n++, roomId: sala, createTime: '' + (Date.now() - hace) }, user: { userId: quien[0], uniqueId: quien[1], nickname: quien[2] }, ...d } }] }));
  const dice = (comment, q) => manda('WebcastChatMessage', { comment }, q), dona = (m, q, hace) => manda('WebcastGiftMessage', { giftId: 5, groupId: 'g' + n, repeatCount: 1, repeatEnd: 1, giftDetails: { giftName: 'Rose', diamondCount: m, giftType: 1 } }, q, hace);
  const espera = async (f, m) => { for (let i = 0; i < 100; i++) { if (await f()) return; await p.waitForTimeout(50); } a.fail(m); }, chat = () => p.textContent('#chat'), va = t => espera(async () => (await p.textContent('#meta')).includes(t), 'la meta no dice ' + t);
  await p.addInitScript(() => { window.dicho = []; const s = window.speechSynthesis; if (s) s.speak = u => { window.dicho.push(u.text); setTimeout(() => u.onend?.(), 5); }; localStorage['doxeombl-sesion'] ||= JSON.stringify({ token: 't', renovar: 'r', id: 'u' }); });
  await p.goto(`http://127.0.0.1:${web.address().port}/lector`); await p.waitForSelector('#conectar:visible'); a.equal(await p.locator('#ultimo').isVisible(), false); a.equal(await p.locator('#meta').isVisible(), false);
  const conecta = async () => { const antes = ws; await p.fill('[name=usuario]', 'ana'); await p.click('#b-conectar'); await espera(() => ws && ws !== antes, 'no conectó'); await p.waitForTimeout(100); }; await conecta();
  // Repetidos: en el chat sale todo, la voz lo dice una vez.
  for (const x of ['buenas', 'buenas', 'BUENAS!!', 'otra']) dice(x); await espera(async () => /otra/.test(await chat()), 'chat'); a.equal(await p.locator('#chat .dice').count(), 4);
  await espera(() => p.evaluate(() => dicho.some(x => /otra/.test(x))), 'no habló'); a.equal(await p.evaluate(() => dicho.filter(x => /^Fernanda dice: buenas$/i.test(x)).length), 1);
  // Meta.
  await p.click('#meta'); await p.fill('#hoja input', '50'); await foto('meta-hoja'); await p.click('#hoja >> text=Guardar'); await va('0 de 50 monedas');
  dona(30, ['2', 'leo', 'Leo']); await va('30 de 50 monedas'); await foto('meta'); dona(25); await va('¡Meta cumplida! 55 monedas'); dona(1); await va('56 monedas');
  await espera(() => p.evaluate(() => dicho.some(x => /Llegamos a 50 monedas/.test(x))), 'no celebró'); a.equal((await chat()).match(/Llegamos a 50/g).length, 1, 'una sola vez');
  // Silenciar tocando el nombre: desaparece, no suena, sus regalos cuentan, y el servidor se entera.
  const malo = ['3', 'Malo_1', 'Pesado']; dice('molesto', malo); await espera(async () => /molesto/.test(await chat()), 'chat'); await p.click('#chat .quien:has-text("Pesado")'); await foto('silenciar'); pedidos.length = 0; await p.click('#hoja >> text=Silenciar'); a.doesNotMatch(await chat(), /molesto/);
  dice('sigo aquí', malo); manda('WebcastMemberMessage', {}, malo); dice('hola todos'); dona(10, malo); await espera(async () => /hola todos/.test(await chat()), 'chat'); a.doesNotMatch(await chat(), /sigo aquí/); await va('66 monedas'); await p.waitForTimeout(300); a.equal(await p.evaluate(() => dicho.some(x => /sigo/.test(x))), false);
  await espera(() => pedidos.some(d => d.silenciados?.includes('malo_1')), 'el servidor no lo sabe');
  await p.click('nav [data-p=ajustes]'); a.match(await p.textContent('#ajustes'), /@malo_1/); await p.locator('text=Personas en silencio').scrollIntoViewIfNeeded(); await foto('silenciados'); await p.fill('[aria-label^="Usuario de TikTok que"]', '@Otra.Mala'); await p.click('#ajustes .fila >> text=Silenciar'); await p.click('[aria-label="Quitar el silencio a malo_1"]');
  a.deepEqual(await p.evaluate(() => JSON.parse(localStorage['doxeombl-lector']).voz.silenciados), ['otra.mala']); await p.click('nav [data-p=live]');
  // El iPhone durmió la página: al volver se suma lo que oyó el servidor, y lo que TikTok repite no cuenta dos veces.
  const dormir = ms => p.evaluate(ms => { const y = Date.now; window.salto = (window.salto || 0) + ms; if (!window.yaSalta) { window.yaSalta = 1; Date.now = () => y() + window.salto; } document.dispatchEvent(new Event('visibilitychange')); }, ms), antes = ws;
  perdido = { monedas: 100, seguidores: 3, likes: 40, comentarios: 5, pico: 88, gente: [{ id: '2', nombre: 'Leo', usuario: 'leo', monedas: 100 }] }; await dormir(600000); await va('166 monedas'); const { hace } = pedidos.find(d => d.accion === 'perdido'); a.ok(hace > 590000 && hace < 640000, `${hace}`);
  await espera(() => ws !== antes, 'no reconectó'); await p.click('[data-v=personas]'); await espera(async () => /Leo130/.test(await p.textContent('#tabla')), 'quién donó más');
  // La página se recarga del todo: sigue la misma cuenta.
  await p.waitForTimeout(300); perdido = { ...perdido, monedas: 0, gente: [] }; const v = ws; await p.reload(); await espera(() => ws !== v, 'no volvió'); await p.waitForTimeout(200); dona(500, ['2', 'leo', 'Leo'], 60000); dona(4); await va('170 monedas');
  // Resumen al terminar, y sigue guardado al volver otro día.
  await p.click('#volver'); await p.click('#b-parar'); await p.waitForSelector('#ultimo .resumen'); const r = await p.textContent('#ultimo'); a.match(r, /monedas170/); a.match(r, /Leo \(130\)/); a.match(r, /viendo a la vez88/); await foto('resumen'); await p.reload(); await p.waitForSelector('#ultimo .resumen');
  await conecta(); dona(5); await va('175 monedas'); manda('WebcastChatMessage', { comment: 'nuevo' }, undefined, 0, '8'); await va('0 de 50 monedas'); dona(7); manda('WebcastGiftMessage', { giftId: 5, groupId: 'zz', repeatCount: 1, repeatEnd: 1, giftDetails: { giftName: 'Rose', diamondCount: 7, giftType: 1 } }, undefined, 0, '8'); await p.waitForTimeout(400); await p.click('#b-parar'); await p.click('text=Ver los anteriores'); a.ok(await p.locator('#hoja .resumen').count() >= 1); await foto('anteriores');
  // Acostado no se rompe.
  await p.click('#hoja >> text=Cerrar'); await p.setViewportSize({ width: 844, height: 390 }); await foto('acostado'); a.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  a.deepEqual(errores, []); console.log('cuenta: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
