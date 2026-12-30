// El visor de las apps de Android no acepta que una punta y un uniforme se llamen igual (los navegadores sí). Aquí se le impone esa regla a los juegos en 3D. Uso: node web-pruebas/estricto.e2e.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict'), W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
const web = http.createServer((q, r) => { const f = q.url.split('?')[0].replace(/\/$/, '/index.html'); fs.readFile(path.join(W, f), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); });
web.listen(0, async () => {
  const n = await chromium.launch();
  await Promise.all(['escape', 'pollo'].map(async j => {
    const p = await n.newPage({ viewport: { width: 390, height: 844 } }), errores = []; p.on('pageerror', e => errores.push(e.message));
    await p.addInitScript(() => {
      const G = WebGLRenderingContext.prototype, une = G.linkProgram, dice = G.getProgramParameter, log = G.getProgramInfoLog, malos = new Map(); window.unidos = 0; window.choques = [];
      G.linkProgram = function (q) { une.call(this, q); window.unidos++; const v = new Set(); for (let i = 0; i < dice.call(this, q, this.ACTIVE_UNIFORMS); i++) v.add(this.getActiveUniform(q, i).name.replace(/\[.*/, '')); for (let i = 0; i < dice.call(this, q, this.ACTIVE_ATTRIBUTES); i++) { const x = this.getActiveAttrib(q, i).name; if (v.has(x)) { malos.set(q, x); window.choques.push(x); } } };
      G.getProgramParameter = function (q, k) { return k === this.LINK_STATUS && malos.has(q) ? false : dice.call(this, q, k); }; G.getProgramInfoLog = function (q) { return malos.has(q) ? 'Nombre repetido: ' + malos.get(q) : log.call(this, q); };
    });
    await p.goto(`http://127.0.0.1:${web.address().port}/juegos/#${j}`); await p.waitForTimeout(5000); if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/estricto-${j}.png` });
    a.deepEqual(await p.evaluate(() => window.choques), [], j); a.ok(await p.evaluate(() => window.unidos) >= 3, j); a.deepEqual(errores, [], j);
  })); console.log('estricto: todo bien'); await n.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
