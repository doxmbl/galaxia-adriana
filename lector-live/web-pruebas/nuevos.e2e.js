// Las reglas de Súper brillante, Pared limpia, Sube, gato y Defiende la casa: regalos, eventos, ganar, perder, guardar y girar la pantalla.
// Uso: node web-pruebas/nuevos.e2e.js  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' }, faltan = [];
const web = http.createServer((q, r) => fs.readFile(path.join(W, new URL(q.url, 'http://x').pathname), (e, b) => { if (e && !/favicon/.test(q.url)) faltan.push(q.url); r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('?')[0].split('.').pop()] || 'text/plain' }); r.end(b); })).listen(0, async () => {
  const nav = await chromium.launch(), DA = { super: 5, pared: 5, gato: 5, zombis: 1 };
  await Promise.all(Object.keys(DA).map(async juego => {
    const p = await (await nav.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errores = []; p.on('pageerror', e => errores.push(e.message));
    const url = `http://127.0.0.1:${web.address().port}/juegos/index.html#${juego}`, abre = async () => { await p.waitForFunction(() => Juegos.actual && Juegos.actual.juego.hojas().every(Boolean), null, { timeout: 20000 }); await p.evaluate(() => { const s = Juegos.actual; s.quieto = true; window.g = s.juego; window.anda = (t, f) => { for (let i = 0; i < t * 30 && !(f && f()); i++) g.paso(1 / 30); }; window.da = (tipo, id, x) => Juegos.evento({ tipo, id, nombre: 'Ana' + id, cantidad: 1, ...x }); }); };
    await p.goto(url); await abre();
    const r = await p.evaluate(juego => {
      const s = Juegos.actual, r = {}, sin = () => Juegos.editar(juego, 'v', 'solas', 0, 0); sin(); g.reiniciar(); const meta = Juegos.edicion(juego).v.meta; r.empieza = Math.round(g.faltan) === meta;
      // Cada regalo suma lo suyo, aunque done mil veces más; y la cuenta cuadra con lo que se dona.
      r.suma = [1, 5, 10, 100, 1000, 30000].map((m, i) => { const n = g.faltan; g.o.eventos.forEach(e => { g['ev_' + e.k + '_'] = 0; }); const antes = g.lanzar; g.lanzar = () => {}; da('regalo', 'r' + i, { monedas: m }); g.lanzar = antes; return Math.round(g.faltan - n); });
      // Seguir y compartir cuentan, compartir una sola vez; 50 toques también.
      g.reiniciar(); const f = g.faltan; da('seguidor', 'q'); const f1 = g.faltan; da('compartido', 'c'); da('compartido', 'c'); const f2 = g.faltan; da('likes', 'l', { cantidad: 49 }); const f3 = g.faltan; da('likes', 'l', { cantidad: 1 }); r.gratis = [f1 - f, f2 - f1, f3 - f2, g.faltan - f3].map(Math.round);
      // Escribir 1 o 2 deja a la persona de ese lado, y no se puede repetir enseguida.
      g.reiniciar(); let apoyos = 0; const ap = g.apoya.bind(g); g.apoya = (b, q) => { apoyos++; ap(b, q); }; da('comentario', 'x', { texto: '1' }); da('comentario', 'x', { texto: '2' }); da('comentario', 'y', { texto: '2' }); anda(2); da('comentario', 'z', { texto: '2' }); da('comentario', 'w', { texto: 'tengo 21 años' }); r.apoyos = apoyos; delete g.apoya; r.lado = [g.sirve({ ayuda: true }, { bando: 0 }), g.sirve({ ayuda: false }, { bando: 0 }), g.sirve({ ayuda: false }, { bando: 1 })];
      // Los 18 eventos corren y se dibujan; nada queda con un número roto.
      const l = Juegos.edicion(juego).eventos; r.eventos = [l.length, l.filter(e => e.ayuda).length]; const cuesta = {}; for (const e of l) cuesta[e.monedas] = (cuesta[e.monedas] || 0) + (e.ayuda ? 1 : -1); r.parejo = Object.values(cuesta).every(n => n === 0);
      for (const e of l) { g.lanzar(e.k, { nombre: 'Luz' }); anda(1.5); s.pinta(); } r.rotos = Object.keys(g).filter(k => typeof g[k] === 'number' && !Number.isFinite(g[k]));
      // Jugando solo se llega a cero, se celebra y pasa al siguiente escenario con más por hacer.
      g.reiniciar(); const mundo = g.tema.clave; anda(400, () => g.gana); r.gana = g.gana > 0; r.cero = Math.round(g.faltan); anda(8, () => !g.gana); r.pasa = g.tema.clave !== mundo; r.mas = Math.round(g.faltan) > meta; r.escenarios = g.escenarios().length;
      // Subir la cantidad en los ajustes se nota al momento.
      g.reiniciar(); const n = g.faltan; Juegos.editar(juego, 'v', 'meta', 0, meta + 700); anda(.1); r.ajusta = Math.round((g.faltan - n) / 10); Juegos.editar(juego, 'v', 'meta', 0, meta); anda(.1);
      return r;
    }, juego);
    const k = DA[juego]; a.ok(r.empieza); a.deepEqual(r.suma, [1, 5, 10, 100, 1000, 30000].map(m => m * k), juego); a.deepEqual(r.gratis, [k, k, 0, k], juego); a.equal(r.apoyos, 2, juego); a.deepEqual(r.lado, [true, false, true]); a.deepEqual(r.eventos, [18, 9]); a.ok(r.parejo, juego + ' parejo'); a.deepEqual(r.rotos, [], juego); a.ok(r.gana, juego + ' gana solo'); a.equal(r.cero, 0); a.ok(r.pasa); a.ok(r.mas); a.equal(r.escenarios, 3); a.ok(Math.abs(r.ajusta - 70) <= 1, `${juego} ajusta ${r.ajusta}`);
    if (juego === 'gato') {
      const x = await p.evaluate(() => { const r = {}; g.reiniciar(); anda(15); const sub = g.subidos, total = g.subidos + g.faltan; for (let i = 0; i < 3; i++) { g.hasta = {}; g.p.y = g.cam - 80; g.cayo(); } r.vidas = g.corazones; anda(2.2); r.vuelve = [sub > 50, g.subidos < 20, Math.abs(g.subidos + g.faltan - total) < 1, g.corazones]; Juegos.editar('gato', 'v', 'golpes', 0, 0); for (let i = 0; i < 6; i++) { g.hasta = {}; g.p.y = g.cam - 80; g.cayo(); } anda(2); r.libre = [g.corazones, g.vuelve]; Juegos.editar('gato', 'v', 'golpes', 0, 3); g.reiniciar(); anda(3); g.lanzar('red', null); g.p.y = g.cam - 80; g.cayo(); r.red = [g.corazones, g.p.vy > 0]; return r; });
      a.equal(x.vidas, 0); a.deepEqual(x.vuelve, [true, true, true, 3]); a.deepEqual(x.libre, [null, 0]); a.deepEqual(x.red, [3, true]);
    }
    if (juego === 'zombis') {
      const x = await p.evaluate(() => { const r = {}; g.reiniciar(); da('regalo', 'n', { monedas: 5 }); g.anda = () => {}; anda(8); r.nombre = g.z.some(z => z.de === 'Anan'); r.casi = g.vida < 100; const t = g.faltan + g.hechosAqui; g.hechosAqui = 7; anda(200, () => g.cayo); r.rompe = g.vida; anda(3, () => !g.cayo); r.vuelve = [g.vida, Math.round(g.faltan - t)]; Juegos.editar('zombis', 'v', 'puerta', 0, 0); anda(60); r.nunca = g.vida; Juegos.editar('zombis', 'v', 'puerta', 0, 25); delete g.anda; g.reiniciar(); da('regalo', 'm', { monedas: 30000 }); anda(20); r.muchos = g.z.length <= 45; return r; });
      a.equal(x.nombre, true); a.equal(x.rompe, 0); a.deepEqual(x.vuelve, [100, 7]); a.equal(x.nunca, 100); a.ok(x.muchos);
    }
    if (juego === 'super' || juego === 'pared') {
      const x = await p.evaluate(() => { const r = {}; g.reiniciar(); anda(3); g.lanzar(g.o.clave === 'super' ? 'trofeo' : 'paraguas', null); const e = g.e; g.hasta.preso = 0; g.cae({ x: g.p.x, y: g.p.y - (g.o.clave === 'super' ? 0 : 60 * e), m: 'm1', n: 3, c: '#fff' }); r.cuida = g.si('preso'); g.hasta = {}; g.cae({ x: g.p.x, y: g.p.y - (g.o.clave === 'super' ? 0 : 60 * e), m: 'm1', n: 3, c: '#fff' }); r.mancha = g.si('preso'); da('regalo', 'm', { monedas: 30000 }); anda(20); r.muchas = g.mugre.manchas.length + g.tiros.length <= 75; return r; });
      a.deepEqual([x.cuida, x.mancha, x.muchas], [false, true, true], juego);
    }
    // El dedo manda: al ponerlo a un lado, va para allá.
    const lado = await p.evaluate(() => { g.reiniciar(); anda(1); const C = g.C; const q = o => o === 'gato' ? g.p.x * g.e + g.X0 : o === 'pared' ? g.ojo.x : g.p.x; g.dedo = { x: C.x + C.w * .85, y: C.y + C.h * .6 }; anda(2.5); const der = q(g.o.clave); g.dedo = { x: C.x + C.w * .15, y: C.y + C.h * .6 }; anda(2.5); const izq = q(g.o.clave); g.dedo = null; return (der - izq) / C.w; }); a.ok(lado > .3, `${juego} dedo ${lado}`);
    // Al girar, todo queda dentro del campo. Al cerrar y volver, sigue donde iba.
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(600); const cabe = await p.evaluate(() => { const C = g.C; anda(1); if (g.o.clave === 'gato') return g.p.x >= -15 && g.p.x <= g.W + 15; return g.p.x >= C.x - 1 && g.p.x <= C.x + C.w + 1 && g.p.y >= C.y - 1 && g.p.y <= C.y + C.h + 1; }); a.ok(cabe, juego + ' gira');
    const queda = await p.evaluate(() => { g.guardar(); return Math.ceil(g.faltan); }); await p.reload(); await abre(); const vuelve = await p.evaluate(() => Math.ceil(g.faltan)); a.ok(Math.abs(vuelve - queda) <= Math.max(20, queda * .1), `${juego} sigue ${queda} ${vuelve}`);
    a.deepEqual(errores, [], juego);
  }));
  a.deepEqual(faltan, []); console.log('Juegos nuevos: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e.message || e); process.exit(1); });
