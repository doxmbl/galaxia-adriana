// La pelea de Guerra: el daño entra cuando llega el arma, quien lo recibe reacciona, y ninguna batalla se queda trabada.
// Uso: node web-pruebas/guerra.e2e.js  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const web = http.createServer((q, r) => fs.readFile(path.join(W, new URL(q.url, 'http://x').pathname), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('?')[0].split('.').pop()] || 'text/plain' }); r.end(b); })).listen(0, async () => {
  const nav = await chromium.launch();
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const p = await nav.newPage({ viewport }), errores = []; p.on('pageerror', e => errores.push(e.message));
    await p.goto(`http://127.0.0.1:${web.address().port}/juegos/index.html#guerra`); await p.waitForFunction(() => Juegos.actual, null, { timeout: 15000 });
    const r = await p.evaluate(() => {
      const s = Juegos.actual, g = s.juego; s.quieto = true; let id = 0;
      const monta = l => { g.fin = 0; g.reiniciar(); g.arranca = 0; g.guardias = 1e9; g.torre = [1e9, 1e9]; for (const [b, monedas, n] of l) for (let i = 0; i < n; i++) g.evento({ tipo: 'regalo', monedas, cantidad: 1 }, { id: 'z' + id++, nombre: 'Zoe', bando: b, eligio: true }); g.lluvia = []; };
      // Duelos de soldados: se miran todos los golpes de veinte peleas.
      const v = { golpes: 0, antes: 0, empuja: 0, vuela: 0, reacciona: 0, separados: 1e9 };
      for (let k = 0; k < 20; k++) {
        monta([[0, 1, 1], [1, 1, 1]]);
        for (let i = 0; i < 2400 && !g.fin; i++) {
          const t = [...g.tropas], vida = t.map(u => u.vida), x = t.map(u => u.x); g.paso(1 / 60); s.fx.paso(1 / 60);
          t.forEach((u, n) => { if (u.vida >= vida[n]) return; v.golpes++; const otro = t[1 - n]; if (!otro.ata || otro.ata.v < otro.t.golpe[0]) v.antes++; if (u.kx * (u.b ? 1 : -1) > 0) v.empuja++; if (u.volado) v.vuela++; if (u.duele > 0) v.reacciona++; v.separados = Math.min(v.separados, Math.abs(x[0] - x[1]) / g.escala); });
          if (t.length < 2) if (i > 200) break;
        }
      }
      // Batallas mezcladas, a toda velocidad: siempre acaban y nadie sale con números raros.
      const largas = []; let raro = 0;
      for (let k = 0; k < 12; k++) {
        monta([[0, 1, 14], [0, 30, 3], [0, 500, 1], [1, 10, 8], [1, 1, 14], [1, 500, 1], [k % 2, 1000, 1], [1 - k % 2, 100, 3]]); let t = 0;
        for (; t < 300; t += 1 / 60) { g.lluvia = []; g.paso(1 / 60); s.fx.paso(1 / 60); if (g.tropas.some(u => !Number.isFinite(u.x + u.yy + u.vida + u.kx))) raro++; const n = [0, 1].map(b => g.tropas.filter(u => u.b === b).length + g.cola[b].length); if (g.fin || t > 3 && !(n[0] && n[1])) break; }
        largas.push(t);
      }
      return { v, peor: Math.max(...largas), raro, tope: [g.tajos.length, g.choques.length] };
    });
    a.ok(r.v.golpes > 60, `hubo golpes: ${r.v.golpes}`); a.equal(r.v.antes, 0, 'nadie hace daño antes de bajar el arma'); a.equal(r.v.empuja, r.v.golpes, 'todo golpe empuja hacia atrás'); a.equal(r.v.reacciona, r.v.golpes); a.ok(r.v.vuela > 2, 'los fuertes tumban');
    a.ok(r.v.separados > 45, `no pelean encimados: ${r.v.separados}`); a.equal(r.raro, 0); a.ok(r.peor < 240, `batalla trabada: ${r.peor}`); a.deepEqual(errores, []); await p.close();
  }
  console.log('Guerra: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e.message || e); process.exit(1); });
