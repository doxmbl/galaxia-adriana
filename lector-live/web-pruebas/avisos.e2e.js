// El aviso de verdad con su avisos.js, y lo que ve un iPhone. Uso: node web-pruebas/avisos.e2e.js [carpeta]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' }, CSP = /SOLO_LO_MIO = "(.*)";/.exec(fs.readFileSync(path.join(__dirname, '../publicar/_worker.js'), 'utf8'))[1];
const web = http.createServer((q, r) => { const f = q.url === '/lector' ? 'lector.html' : q.url.slice(1).split('?')[0]; fs.readFile(path.join(W, f), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'content-security-policy': CSP }); r.end(b); }); });
web.listen(0, async () => {
  const nav = await chromium.launch({ channel: 'chromium' }), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const abrir = async (mas = {}, inicio) => {
    const c = await nav.newContext({ viewport: { width: 390, height: 844 }, permissions: ['notifications'], ...mas }), p = await c.newPage(); p.van = []; await p.addInitScript(() => { PushManager.prototype.getSubscription = async () => ({ toJSON: () => ({ endpoint: 'https://web.push.apple.com/x', keys: {} }) }); }); await p.route('**/avisos', r => { p.van.push(r.request().postDataJSON()); r.fulfill({ json: {} }); }); if (inicio) await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', r => { const u = r.request().url(), j = o => r.fulfill({ headers: cors, json: o }); if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); if (u.includes('grant_type')) return j({ access_token: 't', refresh_token: 'r', user: { id: 'u', email: 'prueba@example.com' } }); if (u.includes('/perfiles')) return j([{ estado: 'aprobado', es_admin: false, acceso_hasta: null, config_version: 0, config: null, puede_chat: true }]); return r.fulfill({ status: 404, headers: cors, json: {} }); });
    await p.goto(`http://127.0.0.1:${web.address().port}/lector`); await p.fill('[name=correo]', 'prueba@example.com'); await p.fill('[name=clave]', 'x'); await p.click('#entrar .boton'); await p.waitForSelector('#conectar:visible'); await p.click('nav [data-p=alertas]'); return p;
  };
  const enciende = async p => { await p.click('label:has-text("Avisarme mientras juego")'); await p.waitForSelector('text=Probar aviso'); };
  // El navegador entrega el envío a avisos.js, como haría Apple: tiene que salir siempre un letrero.
  const deVerdad = async () => {
    const p = await abrir(); await enciende(p); await p.click('text=Probar aviso'); await p.waitForSelector('#hoja >> text=10 segundos'); await p.click('#hoja >> text=Entendido'); a.equal(p.van.at(-1).accion, 'probar');
    const cdp = await p.context().newCDPSession(p), reg = new Promise(r => cdp.on('ServiceWorker.workerRegistrationUpdated', x => x.registrations[0] && r(x.registrations[0]))); await cdp.send('ServiceWorker.enable'); const { registrationId, scopeURL } = await reg;
    for (const data of [JSON.stringify({ titulo: 'Luna', texto: 'te regaló 5 rosas' }), JSON.stringify({ titulo: 'Tu chat', texto: 'Ana: hola', callado: true }), 'roto']) await cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(scopeURL).origin, registrationId, data });
    const ve = () => p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => n.title + '|' + n.body + '|' + n.silent).sort()), hasta = async n => { for (let i = 0; i < 40; i++) { const l = await ve(); if (l.length === n) return l; await p.waitForTimeout(150); } throw new Error('avisos: ' + JSON.stringify(await ve())); };
    const l = await hasta(3); a.equal(l[2], 'Tu chat|Ana: hola|true'); a.match(l[0], /^DoxeoMbl\|Hay novedades/); a.match(l[1], /^Luna\|te regaló 5 rosas\|(null|false)$/);
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await hasta(0);
  };
  const iPhone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }, foto = async (p, n) => { if (process.argv[2]) { await p.locator('text=Avisos encima de tu juego').evaluate(x => { x.style.scrollMarginTop = '120px'; x.scrollIntoView({ behavior: 'instant' }); }); await p.waitForTimeout(700); await p.screenshot({ path: `${process.argv[2]}/${n}.png` }); } };
  const enSafari = async () => { const p = await abrir(iPhone); a.match(await p.textContent('#alertas'), /Agregar a inicio/); a.equal(await p.locator('text=Avisarme mientras juego').count(), 0); a.match(await p.getAttribute('text=Probar mini pantalla', 'href'), /^http.*\/mini$/); await foto(p, 'iphone-safari'); };
  const enInicio = async () => {
    const p = await abrir(iPhone, true); await enciende(p); a.equal(await p.locator('text=Probar mini pantalla').count(), 1); a.match(await p.textContent('#alertas'), /Entra desde Safari a .*\/mini/); await foto(p, 'iphone-inicio'); a.equal(await p.evaluate(() => JSON.parse(localStorage['doxeombl-lector']).deFondo), false, 'no toca Spotify');
  };
  // Con la muesca del iPhone, parado y acostado, en las cinco secciones: nada se sale ni queda debajo.
  const cabe = async (n, width, height, insets) => {
    const p = await abrir({ ...iPhone, viewport: { width, height } }, true), cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    for (const s of ['live', 'jugar', 'notas', 'ajustes', 'alertas']) { await p.click(`nav [data-p=${s}]`); await p.waitForTimeout(100); a.deepEqual(await p.evaluate(([l, d]) => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#app button, #app input:not(.oculto), #app h1, #app h2, #app p, header img')].filter(x => { const b = x.getBoundingClientRect(); return b.width > 1 && (b.left < l || b.right > innerWidth - d + 1); }).map(x => x.tagName + x.textContent.slice(0, 20))], [insets.left || 0, insets.right || 0]), [0], `${n}, ${s}`); }
    const barra = await p.locator('nav').boundingBox(); a.ok(barra.height - (insets.bottom || 0) <= (width > height ? 54 : 76) && Math.round(barra.y + barra.height) === height, JSON.stringify(barra)); await foto(p, n);
  };
  await Promise.all([deVerdad(), enSafari(), enInicio(), cabe('parado', 390, 844, { top: 47, bottom: 34 }), cabe('acostado', 844, 390, { left: 47, right: 47, bottom: 21 }), cabe('acostado-chico', 667, 375, {})]); console.log('avisos: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
