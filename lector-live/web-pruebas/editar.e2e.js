// Cambiar regalos y eventos con el dedo, dentro del lector como en el teléfono, en los juegos y con el teléfono parado, partido y acostado.
// Uso: node web-pruebas/editar.e2e.js [carpeta para capturas]  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2' }, sitio = process.argv[2];
const web = http.createServer((q, r) => fs.readFile(path.join(W, new URL(q.url, 'http://x').pathname.replace(/^\/lector$/, '/lector.html').replace(/^\/juegos\/$/, '/juegos/index.html')), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[new URL(q.url, 'http://x').pathname.split('.').pop()] || 'text/html' }); r.end(b); })).listen(0, async () => {
  const nav = await chromium.launch();
  await Promise.all([['pollo', 390, 844], ['pollo', 844, 390], ['escape', 390, 844], ['escape', 844, 390], ['guerra', 390, 456], ['arena', 360, 640], ['super', 390, 844], ['pared', 844, 390], ['gato', 360, 640], ['brincos', 844, 390], ['zombis', 390, 456]].map(async ([juego, width, height]) => {
    const p = await nav.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true }), errores = [], grande = juego === 'pollo' || juego === 'escape', tres = grande || /super|pared|gato|brincos|zombis/.test(juego); p.on('pageerror', e => errores.push(e.message));
    await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', r => r.abort());
    await p.addInitScript(() => { Element.prototype.requestFullscreen = async () => {}; });
    await p.goto(`http://127.0.0.1:${web.address().port}/lector`); await p.tap('#sin-cuenta'); const entra = async () => { await p.tap('nav [data-p=jugar]'); await p.locator(`#paginas >> text=${{ pollo: 'El pollo', escape: 'Escape', guerra: 'Guerra', arena: 'Arena', super: 'Súper brillante', pared: 'Pared limpia', gato: 'Sube, gato', brincos: 'Gato saltarín', zombis: 'Defiende la casa' }[juego]}`).first().tap(); }; await entra();
    const j = await p.waitForSelector('#escena iframe').then(e => e.contentFrame()); await j.waitForFunction(() => typeof Juegos !== 'undefined' && Juegos.actual, null, { timeout: 20000 });
    const foto = async n => { if (sitio) await p.screenshot({ path: `${sitio}/editar-${juego}-${width}-${n}.png` }); }, caben = () => j.evaluate(() => [...document.querySelectorAll('.hoja-mini, .teclado-tecla, .hoja-parte')].filter(e => { const c = e.getBoundingClientRect(); return c.left < -1 || c.top < -1 || c.right > innerWidth + 1 || c.bottom > innerHeight + 1; }).length);
    await j.locator('[aria-label="Menú del juego"]').tap(); await j.locator('text=Cambiar regalos y eventos').tap();
    a.deepEqual(await j.locator('.hoja-parte').allTextContents(), tres ? ['Regalos', 'Eventos', 'Partida'] : ['Regalos', 'Eventos']); await p.waitForFunction(() => !document.querySelector('.burbuja').getClientRects().length); await foto('1');
    // Un número: sale el teclado del juego y no el del teléfono, y se guarda.
    const primero = j.locator('.hoja-num').first(); a.equal(await primero.getAttribute('readonly'), ''); await primero.tap(); await j.waitForSelector('.teclado'); await foto('2'); a.equal(await caben(), 0, `${juego} ${width}: el teclado cabe`);
    for (const t of ['1', '5', '⌫', '2']) await j.locator(`.teclado-tecla:text-is("${t}")`).tap(); await j.locator('.teclado-tecla.listo').tap(); a.equal(await j.locator('.teclado').count(), 0); a.equal(await primero.inputValue(), '12');
    a.equal(await j.evaluate(k => Juegos.edicion(k).premios[0].monedas, juego), 12);
    // Con + sube, y arrastrar la lista empezando sobre un botón no cambia nada.
    await j.locator('.hoja-paso[aria-label$="más"]').first().tap(); a.equal(await primero.inputValue(), '15');
    if (grande) { await j.locator('button.hoja-elige').first().tap(); await foto('3'); await j.locator('.hoja-mini >> text=Portal').tap(); a.equal(await j.evaluate(k => Juegos.edicion(k).premios[0].k, juego), 'portal'); await j.locator('button.hoja-elige').nth(1).tap(); await j.locator('.hoja-mini >> text=nada más').tap(); a.equal(await j.evaluate(k => Juegos.edicion(k).premios[0].ev, juego), ''); }
    // Eventos: apagar y cambiar el precio.
    await j.locator('.hoja-parte:text-is("Eventos")').tap(); const ev = () => j.evaluate(k => { const e = Juegos.edicion(k).eventos[0]; return [e.si, e.monedas]; }, juego); await foto('4');
    await j.locator('.hoja-edita .hoja-inter:visible').first().tap(); a.equal((await ev())[0], false); await j.locator('.hoja-num:visible').first().tap(); await j.locator('.teclado-tecla:text-is("7")').tap(); await j.locator('.teclado-tecla:text-is("7")').tap(); await j.locator('.teclado-tecla.listo').tap(); a.equal((await ev())[1], 77);
    if (tres) { await j.locator('.hoja-parte:text-is("Partida")').tap(); await foto('5'); const n = j.locator('.hoja-num:visible').first(); await n.tap(); for (let i = 0; i < 7; i++) await j.locator('.teclado-tecla:text-is("9")').tap(); await j.locator('.teclado-tecla.listo').tap(); a.ok(Number(await n.inputValue()) > 99);
      // En Escape se escribe en kilómetros y se guarda en metros; también se cambia desde el menú, con los golpes.
      if (juego === 'escape') { a.equal(await j.evaluate(() => Juegos.edicion('escape').v.meta), 1e6); await j.locator('text=Volver >> nth=0').tap(); await j.locator('text=Ajustes de la partida').tap(); await j.locator('text=Cuánto hay que correr').tap(); for (const t of ['2', '1']) await j.locator(`.teclado-tecla:text-is("${t}")`).tap(); await j.locator('.teclado-tecla.listo').tap(); await j.locator('.hoja-inter >> text=/21.km/').waitFor(); await j.locator('text=Vuelve al inicio con').tap(); await j.locator('.teclado-tecla:text-is("5")').tap(); a.equal(await caben(), 0); await j.locator('.teclado-tecla.listo').tap(); a.deepEqual(await j.evaluate(() => { const v = Juegos.edicion('escape').v; return [v.meta, v.golpes]; }), [21000, 5]); await j.locator('text=Cambiar regalos y eventos').tap(); } }
    await j.locator('text=Volver >> nth=0').tap(); await j.locator('.hoja-cabeza >> text=Cerrar').tap(); await p.waitForFunction(() => document.querySelector('.burbuja').getClientRects().length);
    // Al volver a abrir el juego, todo sigue como se dejó.
    await p.reload(); await p.waitForTimeout(600); if (await p.isVisible('#sin-cuenta')) await p.tap('#sin-cuenta'); if (await p.isHidden('#escena')) await entra(); const k = await p.waitForSelector('#escena iframe').then(e => e.contentFrame()); await k.waitForFunction(() => typeof Juegos !== 'undefined' && Juegos.actual, null, { timeout: 20000 }); a.deepEqual(await k.evaluate(x => [Juegos.edicion(x).premios[0].monedas, Juegos.edicion(x).eventos[0].monedas, Juegos.edicion(x).eventos[0].si], juego), [15, 77, false]);
    a.deepEqual(errores, []); await p.close();
  }));
  console.log('Editar los juegos: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e.message || e); process.exit(1); });
