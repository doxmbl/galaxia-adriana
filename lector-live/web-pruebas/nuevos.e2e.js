// Las reglas de Súper brillante, Pared limpia, Sube, gato, Gato saltarín y Defiende la casa: regalos, eventos, ganar, perder, guardar y girar la pantalla.
// Uso: node web-pruebas/nuevos.e2e.js  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' }, faltan = [];
const web = http.createServer((q, r) => fs.readFile(path.join(W, new URL(q.url, 'http://x').pathname), (e, b) => { if (e && !/favicon/.test(q.url)) faltan.push(q.url); r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('?')[0].split('.').pop()] || 'text/plain' }); r.end(b); })).listen(0, async () => {
  const nav = await chromium.launch(), DA = { super: [5, 50, 150, 500], pared: [5, 50, 150, 500], gato: [5, 30, 100, 300], brincos: [5, 30, 100, 300], zombis: [1, 10, 30, 100], cocina: [5, 30, 100, 300], bichos: [5, 30, 100, 300], mina: [5, 30, 100, 300], portero: [5, 30, 100, 300], nave: [5, 30, 100, 300], pesca: [5, 30, 100, 300] };
  await Promise.all((process.argv[2] ? process.argv.slice(2) : Object.keys(DA)).map(async juego => {
    const p = await (await nav.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errores = []; p.on('pageerror', e => errores.push(e.message));
    const url = `http://127.0.0.1:${web.address().port}/juegos/index.html#${juego}`, abre = async () => { await p.waitForFunction(() => Juegos.actual && Juegos.actual.juego.hojas().every(Boolean), null, { timeout: 20000 }); await p.evaluate(() => { const s = Juegos.actual; s.quieto = true; window.g = s.juego; window.anda = (t, f) => { for (let i = 0; i < t * 30 && !(f && f()); i++) g.paso(1 / 30); }; window.da = (tipo, id, x) => Juegos.evento({ tipo, id, nombre: 'Ana' + id, cantidad: 1, ...x }); }); };
    await p.goto(url); await abre();
    const r = await p.evaluate(juego => {
      const s = Juegos.actual, r = {}, sin = () => Juegos.editar(juego, 'v', 'solas', 0, 0); sin(); g.reiniciar(); const meta = Juegos.edicion(juego).v.meta; r.empieza = Math.round(g.faltan) === meta;
      // Dos lados parejos: con 2 cada regalo estorba y con 1 el mismo regalo ayuda exactamente lo mismo, aunque done mil veces más.
      const sube = juego === 'gato' || juego === 'brincos', v = () => sube ? g.guardaMio().subidos : -Math.round(g.faltan), manda = (id, m) => { const antes = g.lanzar, n = v(); g.lanzar = () => {}; da('regalo', id, { monedas: m }); g.lanzar = antes; return v() - n; }, M = [1, 10, 30, 100];
      if (sube) { if (juego === 'gato') g.total = 5000; else g.faltan = 5000; g.mandaA('tabla', 2000, ''); } else g.premio(g.o.simple, 9000, '', true); da('comentario', 'si', { texto: '1' }); da('comentario', 'no', { texto: '2' }); anda(.1);
      r.mal = M.map(m => manda('no', m)); r.bien = M.map(m => manda('si', m));
      // Quien no elige cae del lado que lleva menos: el live queda equilibrado.
      g.saldo = 0; let peor = 0; const antes = g.lanzar; g.lanzar = () => {}; for (let k = 0; k < 40; k++) { da('regalo', 'n' + k, { monedas: 10 }); peor = Math.max(peor, Math.abs(g.saldo)); } g.lanzar = antes; r.saldo = peor;
      // Seguir y compartir cuentan, compartir una sola vez; 50 toques también.
      g.reiniciar(); let pocos = 0; const po = g.poquito.bind(g); g.poquito = (n, q) => { pocos++; po(n, q); }; da('seguidor', 'q'); da('compartido', 'c'); da('compartido', 'c'); r.gratis = [pocos]; da('likes', 'l', { cantidad: 49 }); r.gratis.push(pocos); da('likes', 'l', { cantidad: 1 }); r.gratis.push(pocos); delete g.poquito;
      // Escribir 1 o 2 deja a la persona de ese lado, y no se puede repetir enseguida.
      g.reiniciar(); let apoyos = 0; const ap = g.apoya.bind(g); g.apoya = (b, q) => { apoyos++; ap(b, q); }; anda(2); da('comentario', 'x', { texto: '1' }); da('comentario', 'x', { texto: '2' }); da('comentario', 'y', { texto: '2' }); anda(2); da('comentario', 'z', { texto: '2' }); da('comentario', 'w', { texto: 'tengo 21 años' }); r.apoyos = apoyos; delete g.apoya; r.lado = [g.sirve({ ayuda: true }, { bando: 0 }), g.sirve({ ayuda: false }, { bando: 0 }), g.sirve({ ayuda: false }, { bando: 1 })];
      // Los 18 eventos corren y se dibujan; nada queda con un número roto.
      const l = Juegos.edicion(juego).eventos; r.eventos = [l.length, l.filter(e => e.ayuda).length]; const cuesta = {}; for (const e of l) cuesta[e.monedas] = (cuesta[e.monedas] || 0) + (e.ayuda ? 1 : -1); r.parejo = Object.values(cuesta).every(n => n === 0);
      for (const e of l) { g.lanzar(e.k, { nombre: 'Luz' }); anda(1.5); s.pinta(); } r.rotos = Object.keys(g).filter(k => typeof g[k] === 'number' && !Number.isFinite(g[k]));
      // Jugando solo se llega a cero, se celebra y pasa al siguiente escenario con más por hacer.
      g.reiniciar(); const mundo = g.tema.clave; g.ganadas = 0; if (sube) g.mandaA('tabla', 700, ''); anda(500, () => g.gana); r.gana = g.gana > 0; r.cero = Math.round(g.faltan); anda(8, () => !g.gana); r.pasa = g.tema.clave !== mundo; r.victorias = g.ganadas; r.mas = Math.round(g.faltan) > meta; r.escenarios = g.escenarios().length;
      // Subir la cantidad en los ajustes se nota al momento.
      g.reiniciar(); const n = g.faltan; Juegos.editar(juego, 'v', 'meta', 0, meta + 700); anda(.1); r.ajusta = Math.round((g.faltan - n) / 10); Juegos.editar(juego, 'v', 'meta', 0, meta); anda(.1);
      return r;
    }, juego);
    const k = DA[juego]; a.ok(r.empieza); a.deepEqual(r.bien, k, juego + ' ayuda'); a.deepEqual(r.mal, k.map(n => -n), juego + ' estorba'); a.ok(r.saldo <= 10, juego + ' equilibrio ' + r.saldo); a.deepEqual(r.gratis, [2, 2, 3], juego); a.equal(r.victorias, 1, juego + ' victorias'); a.equal(r.apoyos, 2, juego); a.deepEqual(r.lado, [true, false, true]); a.deepEqual(r.eventos, [18, 9]); a.ok(r.parejo, juego + ' parejo'); a.deepEqual(r.rotos, [], juego); a.ok(r.gana, juego + ' gana solo'); a.equal(r.cero, 0); a.ok(r.pasa); a.ok(r.mas); a.equal(r.escenarios, 3); a.ok(Math.abs(r.ajusta - 70) <= 1, `${juego} ajusta ${r.ajusta}`);
    if (juego === 'gato') {
      // Si cae, vuelve a la isla más cercana; solo con «golpes» encendido vuelve hasta abajo.
      const x = await p.evaluate(() => { const r = {}, tira = () => { g.hasta = {}; g.viaje = null; g.p.suelo = false; g.p.y -= 40; anda(.1); }; g.reiniciar(); g.solo_ = 1; anda(12); const i = g.p.i; tira(); anda(1); r.cerca = i > 5 && Math.abs(g.p.i - i) <= 2; r.sana = g.corazones; Juegos.editar('gato', 'v', 'golpes', 0, 2); g.reiniciar(); anda(12); for (let k = 0; k < 2; k++) { tira(); anda(.6); } anda(2.5); r.abajo = g.p.i < 8; Juegos.editar('gato', 'v', 'golpes', 0, 0); return r; });
      a.deepEqual(x, { cerca: true, sana: null, abajo: true });
    }
    if (juego === 'brincos') {
      // Subir y bajar se ve: el gato queda siempre dentro de la pantalla. Si cae sigue ahí; con «golpes» vuelve abajo.
      const x = await p.evaluate(() => { const r = {}, viaja = n => { const antes = g.subidos; g.cola = []; g.mandaA(n > 0 ? 'nave' : 'rayo', n, 'Ana'); let bien = true; anda(12, () => { const [X, Y] = g.en(g.p.x, g.p.y), v = g.s.vista; if (g.viaje && g.viaje.t > .3) bien = bien && X > v.x && X < v.x + v.ancho && Y > g.C.y && Y < g.C.y + g.C.h; return !g.viaje && !g.cola.length; }); return [bien, Math.abs(g.subidos - antes - n) < 3]; }; g.reiniciar(); g.lanzar = () => {}; anda(3); r.sube = viaja(300); r.baja = viaja(-120); anda(3); r.tablas = g.tablas.length > 3; const s = g.subidos; g.hasta = {}; g.p.y = g.cam - 80; g.p.vy = -300; anda(.1); r.sigue = g.subidos >= s; r.sana = g.corazones; Juegos.editar('brincos', 'v', 'golpes', 0, 2); for (let k = 0; k < 2; k++) { g.hasta = {}; g.p.y = g.cam - 80; g.p.vy = -300; anda(.1); } anda(6, () => g.subidos < 5); r.abajo = g.subidos < 5; Juegos.editar('brincos', 'v', 'golpes', 0, 0); delete g.lanzar; return r; });
      a.deepEqual(x, { sube: [true, true], baja: [true, true], tablas: true, sigue: true, sana: null, abajo: true });
    }
    if (juego === 'bichos') {
      // Un golpe no reinicia; con «golpes» empieza de nuevo sin poderes. Al llenar la barra se elige un poder, a mano o solo. Lo ganado se guarda.
      const x = await p.evaluate(() => { const r = {}, pega = () => { g.hasta = {}; g.p.kO = 0; g.escudo = 0; g.hiere(''); }; g.reiniciar(); r.uno = [g.nivel, Object.keys(g.poderes).length]; g.asciende(1); anda(.3); r.cartas = g.cartas.l.length; const k = g.cartas.l[1], c = g.naipes[1], n = g.tiene(k); g.toque({ x: c.x + 5, y: c.y + 5 }); r.toca = g.tiene(k) === n + 1 && !g.cartas; g.asciende(2); anda(8); r.sola = !g.cartas && Object.values(g.poderes).reduce((a, b) => a + b, 0) >= 4; pega(); r.sigue = g.nivel > 3 - 1; r.sana = g.corazones; Juegos.editar('bichos', 'v', 'golpes', 0, 2); pega(); pega(); r.abajo = g.nivel; Juegos.editar('bichos', 'v', 'golpes', 0, 0); for (const k in g.poderes) g.poderes[k] = 5; g.asciende(3); const m = g.guardaMio(); r.guarda = m.nivel === g.nivel && !!m.poderes.chispa; da('regalo', 'm', { monedas: 30000 }); anda(20); r.muchos = g.plaga.length <= 80; return r; });
      a.deepEqual(x, { uno: [1, 1], cartas: 3, toca: true, sola: true, sigue: true, sana: null, abajo: 1, guarda: true, muchos: true });
    }
    // Un regalo enorme no llena la pantalla de cosas, y con «golpes» encendido la partida empieza de nuevo.
    const pega = { mina: "g.hiere('')", portero: "g.gol({ x: 0, y: 40, b: 'balon', de: '' })", nave: "g.hiere('')", pesca: "g.ataca(9, null)" }[juego];
    if (pega) {
      const x = await p.evaluate(([juego, pega]) => { const r = {}, golpe = () => { g.hasta = {}; g.p.kO = 0; g.escudo = g.burbuja = 0; new Function('g', pega)(g); }, cuantos = () => Math.max(...Object.values(g).filter(Array.isArray).map(l => l.length)); g.reiniciar(); g.lanzar = () => {}; anda(3); golpe(); anda(.2); r.sana = g.corazones; Juegos.editar(juego, 'v', 'golpes', 0, 2); g.reiniciar(); g.faltan = 40; golpe(); r.queda = g.corazones; golpe(); r.vuelve = g.faltan >= g.base && g.corazones === 2; Juegos.editar(juego, 'v', 'golpes', 0, 0); g.reiniciar(); da('comentario', 'm', { texto: '2' }); da('regalo', 'm', { monedas: 30000 }); for (let k = 0; k < 40; k++) da('regalo', 'm', { monedas: 30 }); anda(15); r.muchos = cuantos() <= 160; delete g.lanzar; return r; }, [juego, pega]);
      a.deepEqual(x, { sana: null, queda: 1, vuelve: true, muchos: true }, juego);
    }
    if (juego === 'pesca') {
      // Los peces solo cuentan cuando salen del agua; el hilo lleno vale la mitad más y nunca carga de más.
      const x = await p.evaluate(() => { const r = {}; g.reiniciar(); g.peces = []; g.malos = []; const n = g.faltan; for (let i = 0; i < 12; i++) g.pez('sardina', { x: g.p.x, y: g.p.y + 8, v: 0 }); g.nadan(1 / 60); r.lleva = g.sarta.length; r.antes = g.faltan === n; g.p.y = 4; g.hasta = { a_salvo: 9e9 }; g.juega(1 / 60); r.cuenta = n - g.faltan === Math.round(6 * g.lote * 1.5); return r; });
      a.deepEqual(x, { lleva: 6, antes: true, cuenta: true });
    }
    if (juego === 'zombis') {
      const x = await p.evaluate(() => { const r = {}; g.reiniciar(); anda(20); r.siembra = g.plantas.size > 3; g.reiniciar(); g.soles = 500; const [X, Y] = g.celda(2, 2); g.elige = 'tomate'; g.toque({ x: X, y: Y }); r.toca = !!g.planta(2, 2); Juegos.editar('zombis', 'v', 'puerta', 0, 25); g.reiniciar(); da('comentario', 'n', { texto: '2' }); g.sola = () => {}; g.anda = () => {}; const vacia = () => g.plantas.clear(); da('regalo', 'n', { monedas: 30 }); anda(2); r.nombre = g.z.some(z => z.de === 'Anan'); anda(200, () => { vacia(); return g.cayo; }); r.rompe = g.vida; anda(3, () => !g.cayo); r.vuelve = g.vida; Juegos.editar('zombis', 'v', 'puerta', 0, 0); for (let k = 0; k < 30; k++) { vacia(); anda(1); } r.nunca = g.vida; Juegos.editar('zombis', 'v', 'puerta', 0, 25); delete g.anda; delete g.sola; g.reiniciar(); da('regalo', 'm', { monedas: 30000 }); anda(20); r.muchos = g.z.length <= 45; return r; });
      a.deepEqual(x, { siembra: true, toca: true, nombre: true, rompe: 0, vuelve: 100, nunca: 100, muchos: true });
    }
    if (juego === 'super' || juego === 'pared') {
      const x = await p.evaluate(() => { g.reiniciar(); da('comentario', 'm', { texto: '2' }); da('regalo', 'm', { monedas: 30000 }); anda(20); return (g.mugre ? g.mugre.manchas.length : 0) + g.tiros.length <= 120 && Number.isFinite(g.faltan); }); a.ok(x, juego + ' con un regalo enorme');
    }
    // El dedo manda y responde al momento: en un cuarto de segundo ya se movió.
    const mueve = await p.evaluate(() => { g.reiniciar(); anda(1); const C = g.C, o = g.o.clave, q = () => o === 'pared' ? g.ojo.x / C.w : g.p.x / (o === 'zombis' ? C.w : /brincos|cocina/.test(o) ? g.W : /bichos|mina|portero|nave|pesca/.test(o) ? 100 : 1); const lado = o === 'pared' || o === 'zombis' ? (q() * C.w - C.x) / C.w : /brincos|cocina/.test(o) ? g.p.x / g.W : 0; if (o === 'super') Object.assign(g.p, { x: 0, z: 0 }); const a = q(); g.dedo = { x: C.x + C.w * (lado > .5 ? .15 : .85), y: C.y + C.h * .6 }; if (g.o.palanca) g.palo = { a: o === 'cocina' && lado > .5 ? -1 : 1, b: 0, lejos: 40, en: { x: 0, y: 0 } }; anda(.25); const z = g.p.z || 0, d = Math.abs(q() - a); g.dedo = g.palo = null; return d; }); a.ok(mueve > .1, `${juego} dedo ${mueve}`);
    // Al girar, todo queda dentro del campo. Al cerrar y volver, sigue donde iba.
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(600); const cabe = await p.evaluate(() => { const C = g.C; anda(1); if (g.o.columnas && !g.C.w) return false; if (/cocina|bichos|mina|portero|nave|pesca/.test(g.o.clave)) { const [X, Y] = g.en(g.p.x, g.p.y), v = g.s.vista; return X >= v.x && X <= v.x + v.ancho && Y >= g.C.y && Y <= g.C.y + g.C.h + 40; } if (g.m || g.o.clave === 'brincos') return Number.isFinite(g.p.x) && g.p.x !== undefined; return g.p.x >= C.x - 1 && g.p.x <= C.x + C.w + 1 && g.p.y >= C.y - 1 && g.p.y <= C.y + C.h + 1; }); a.ok(cabe, juego + ' gira');
    const queda = await p.evaluate(() => { g.guardar(); return Math.ceil(g.faltan); }); await p.reload(); await abre(); const vuelve = await p.evaluate(() => Math.ceil(g.faltan)); a.ok(Math.abs(vuelve - queda) <= Math.max(20, queda * .1), `${juego} sigue ${queda} ${vuelve}`);
    a.deepEqual(errores, [], juego);
  }));
  a.deepEqual(faltan, []); console.log('Juegos nuevos: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e.message || e); process.exit(1); });
