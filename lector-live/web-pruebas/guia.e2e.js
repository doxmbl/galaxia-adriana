// Lo de abajo de los juegos (Escribe 1 / Escribe 2 y qué da cada moneda): cabe entero en cualquier pantalla, parada o acostada.
// Uso: node web-pruebas/guia.e2e.js  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const web = http.createServer((q, r) => fs.readFile(path.join(W, new URL(q.url, 'http://x').pathname), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('?')[0].split('.').pop()] || 'text/plain' }); r.end(b); })).listen(0, async () => {
  const nav = await chromium.launch(), TAM = [[320, 568], [360, 640], [390, 456], [390, 844], [490, 337], [667, 375], [844, 390], [1280, 720]];
  await Promise.all(['arena', 'guerra', 'pollo', 'escape', 'super', 'pared', 'gato', 'brincos', 'zombis', 'cocina', 'bichos', 'mina', 'portero', 'nave', 'pesca'].map(async juego => {
    const p = await nav.newPage({ viewport: { width: 390, height: 844 } }), errores = []; p.on('pageerror', e => errores.push(e.message));
    await p.goto(`http://127.0.0.1:${web.address().port}/juegos/index.html#${juego}`); await p.waitForFunction(() => Juegos.actual, null, { timeout: 15000 });
    for (const [width, height] of TAM) {
      await p.setViewportSize({ width, height }); await p.waitForFunction(w => { const v = Juegos.actual.vista; return Math.abs(v.ancho * v.css - w) < 2; }, width); await p.waitForTimeout(100);
      const r = await p.evaluate(() => {
        const s = Juegos.actual, j = s.juego, mal = [], ve = new Set(); s.quieto = true;
        const mira = que => { for (const e of s.abajo.querySelectorAll('.pista, .da, .moneda, .opcion, .opcion b, .opcion small, .bando, .bando > b, .bando-tropas, .juego-pie')) { const c = e.getBoundingClientRect(); if (c.left < -1 || c.right > innerWidth + 1 || c.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2 || e.classList.contains('da') && e.scrollHeight > e.clientHeight + 2) mal.push(`${que}: ${e.className || e.tagName} «${e.textContent.slice(0, 40)}» ${c.left | 0}-${c.right | 0} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}`); } };
        for (let k = 0; k < 40; k++) { s.guiar(); mira('turno'); s.guia.querySelectorAll('.da').forEach(e => ve.add(e.textContent)); }
        s.descanso = 0; s.avisa('Una persona con un nombre larguísimo de verdad manda 25 catapultas por la Sombra'); mira('aviso');
        return { mal: [...new Set(mal)], faltan: j.pistas().map(x => x[2]).filter(x => !ve.has(x)), alto: s.abajo.offsetHeight / innerHeight };
      });
      a.deepEqual(r.mal, [], `${juego} ${width}×${height}`); a.deepEqual(r.faltan, [], `${juego}: todas las pistas salen`); a.ok(r.alto < .4, `${juego} ${width}×${height} tapa ${r.alto}`);
    }
    // Un evento apagado deja de anunciarse, y un precio nuevo sale al momento.
    const otra = await p.evaluate(() => { const s = Juegos.actual, e = Juegos.edicion(s.clave).eventos.filter(x => x.si && x.monedas); return [e.length, s.juego.pistas().filter(x => e.some(y => y.nombre === x[2])).length]; }); a.equal(otra[0], otra[1]);
    // El mensaje de lo que acaba de pasar no se queda: vuelve la guía.
    if (juego !== 'arena') { const v = await p.evaluate(() => { const s = Juegos.actual; s.avisa('hola', 1); const antes = s.guia.textContent; s.turno = .01; s.turno -= 1; s.guiar(false); return [antes, s.guia.textContent]; }); a.equal(v[0], 'hola'); a.notEqual(v[1], 'hola'); }
    a.deepEqual(errores, []); await p.close();
  }));
  console.log('Guía de los juegos: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e.message || e); process.exit(1); });
