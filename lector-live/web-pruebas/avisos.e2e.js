// El aviso de verdad con su avisos.js, y lo que ve un iPhone. Uso: node web-pruebas/avisos.e2e.js [carpeta]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' }, CSP = /SOLO_LO_MIO = "(.*)";/.exec(fs.readFileSync(path.join(__dirname, '../publicar/_worker.js'), 'utf8'))[1];
const web = http.createServer((q, r) => { const f = q.url === '/lector' ? 'lector.html' : q.url.slice(1).split('?')[0]; fs.readFile(path.join(W, f), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'content-security-policy': CSP }); r.end(b); }); });
web.listen(0, async () => {
  const nav = await chromium.launch({ channel: 'chromium' }), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const abrir = async (mas = {}, inicio) => {
    const c = await nav.newContext({ viewport: { width: 390, height: 844 }, permissions: ['notifications'], ...mas }), p = await c.newPage(); if (inicio) await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', r => { const u = r.request().url(), j = o => r.fulfill({ headers: cors, json: o }); if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); if (u.includes('grant_type')) return j({ access_token: 't', refresh_token: 'r', user: { id: 'u', email: 'prueba@example.com' } }); if (u.includes('/perfiles')) return j([{ estado: 'aprobado', es_admin: false, acceso_hasta: null, config_version: 0, config: null, puede_chat: true }]); return r.fulfill({ status: 404, headers: cors, json: {} }); });
    await p.goto(`http://127.0.0.1:${web.address().port}/lector`); await p.fill('[name=correo]', 'prueba@example.com'); await p.fill('[name=clave]', 'x'); await p.click('#entrar .boton'); await p.waitForSelector('#conectar:visible'); await p.click('nav [data-p=alertas]'); return p;
  };
  const enciende = async p => { await p.click('label:has-text("Avisarme mientras juego")'); await p.waitForSelector('text=Probar aviso'); };
  const deVerdad = async () => {
    const p = await abrir(); await enciende(p); await p.click('text=Probar aviso'); a.match(await p.textContent('#hoja'), /10 segundos/); await p.click('#hoja >> text=Entendido');
    await p.waitForFunction(async () => (await (await navigator.serviceWorker.ready).getNotifications()).some(n => n.title === 'Luna' && n.body === 'te regaló 5 rosas'), null, { timeout: 15000, polling: 500 });
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForFunction(async () => !(await (await navigator.serviceWorker.ready).getNotifications()).length, null, { polling: 200 });
  };
  const iPhone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }, foto = async (p, n) => { if (process.argv[2]) { await p.locator('text=Avisos encima de tu juego').evaluate(x => x.scrollIntoView()); await p.screenshot({ path: `${process.argv[2]}/${n}.png` }); } };
  const enSafari = async () => { const p = await abrir(iPhone); a.match(await p.textContent('#alertas'), /Agregar a inicio/); a.equal(await p.locator('text=Avisarme mientras juego').count(), 0); await foto(p, 'iphone-safari'); };
  const enInicio = async () => {
    const p = await abrir(iPhone, true); await enciende(p); await foto(p, 'iphone-inicio'); const l = () => p.evaluate(() => JSON.parse(localStorage['doxeombl-lector'])); a.equal((await l()).deFondo, true, 'sigue detrás');
    await p.click('nav [data-p=ajustes]'); await p.click('text=Música'); await p.click('text=Que siga sonando'); a.equal((await l()).avisos, false, 'con Spotify sonando iOS lo duerme');
  };
  await Promise.all([deVerdad(), enSafari(), enInicio()]); console.log('avisos: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
