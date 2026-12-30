// Juegos en la página: a quién suma cada regalo, los dos tamaños, la burbuja siempre a mano y apagar desde ella.
// Uso: node web-pruebas/juego.e2e.js [carpeta para capturas]  (necesita playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2' }, sitio = process.argv[2];
const web = http.createServer((q, r) => fs.readFile(path.join(W, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/lector$/, '/lector.html').replace(/^\/juegos\/$/, '/juegos/index.html')), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('?')[0].split('.').pop()] || 'text/html' });
  // El lector vive encerrado: aquí se le abre una rendija para mirarlo por dentro.
  r.end(/lector\.js/.test(q.url) ? String(b).replace(/\}\)\(\);\s*$/, 'window.dentro_ = { o, cola, conexion, alEvento, parado: () => !conexion.usuario && !demo }; })();') : b); }));
web.listen(0, async () => {
  const nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 390, height: 844 } }), errores = []; p.on('pageerror', e => errores.push(e.message));
  const foto = async n => { if (sitio) await p.screenshot({ path: `${sitio}/juego-${n}.png` }); };
  await p.addInitScript(() => { Element.prototype.requestFullscreen = async () => { window.pidio = true; }; });
  await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', r => r.abort());
  await p.goto(`http://127.0.0.1:${web.address().port}/lector`); await p.click('#sin-cuenta'); await p.click('#b-parar'); await p.click('nav [data-p=jugar]'); await p.click('text=Arena');
  const juego = () => p.frames().find(f => /juegos\//.test(f.url())); await p.waitForFunction(() => document.querySelector('#escena iframe').contentDocument?.querySelector('.juego-mandos')); let j = juego(); await j.waitForSelector('.juego-mandos');
  const da = (id, monedas = 1) => j.evaluate(([id, monedas]) => Juegos.evento({ tipo: 'regalo', id, nombre: id, monedas, cantidad: 1, regalo: 'Rose' }), [id, monedas]);

  // Arena: el segundo regalo de la misma persona le suma a su muñeco y nunca crea otro.
  await j.evaluate(() => { Juegos.actual.quieto = true; }); await da('ana'); await da('beto'); const cuenta = () => j.evaluate(() => Juegos.actual.juego.todos().map(l => [l.q.id, l.vida]));
  const antes = await cuenta(); a.equal(antes.length, 2); await da('ana', 10); await da('ana'); const luego = await cuenta(); a.equal(luego.length, 2); a.ok(luego[0][1] > antes[0][1], 'suma vida'); a.equal(luego[1][1], antes[1][1]);
  await j.evaluate(() => { Juegos.actual.quieto = false; }); await p.waitForTimeout(1500); await da('ana'); a.equal((await cuenta()).filter(x => x[0] === 'ana').length, 1, 'peleando tampoco se repite');
  // La prueba también puede repetir persona.
  await j.click('[aria-label="Menú del juego"]'); a.equal(await j.isVisible('text=Que done otra vez la misma persona'), false); await j.click('text=Probar regalos'); await j.click('.hoja-dentro >> text="Rosa"'); const n = (await cuenta()).length; await j.click('text=Que done otra vez la misma persona'); a.equal((await cuenta()).length, n);
  a.equal(await j.getAttribute('text="Pantalla grande"', 'aria-pressed'), 'true'); await foto('menu'); await j.click('text=Seguir jugando');

  // Cinco minutos de pelea a toda velocidad: nadie se encaja con su rival, nadie cambia de lado y siempre acaba habiendo un caído.
  const pelea = await j.evaluate(() => {
    const s = Juegos.actual, g = s.juego; s.quieto = true; const r = { encajado: 0, cruces: 0, caidas: 0, tiempo: 0 }, cae = g.caer; g.caer = function (...x) { r.caidas++; return cae.apply(this, x); };
    for (let t = 0, k = 0; t < 300; t += 1 / 60) {
      while (g.todos().length < 4) { const q = { id: 'z' + k, nombre: 'z' + k, pais: null, foto: null }; g.evento({ tipo: 'regalo', monedas: [1, 10, 100, 1000, 700, 300][k++ % 6], cantidad: 1, ...q }, q); }
      g.paso(1 / 60); const [a, b] = g.duelo; if (!a || !b || a.estado === 'sube' || b.estado === 'sube' || a.vida <= 0 || b.vida <= 0) continue;
      r.tiempo += 1 / 60; if (b.x - a.x < g.alto * .4) r.encajado += 1 / 60; if (b.x < a.x) r.cruces++;
    }
    g.caer = cae; s.quieto = false; return r;
  });
  a.ok(pelea.tiempo > 150 && pelea.caidas > 5, JSON.stringify(pelea)); a.equal(pelea.cruces, 0); a.ok(pelea.encajado < pelea.tiempo * .01, JSON.stringify(pelea));

  // Tamaño: grande tapa todo; normal deja usar la página, y se recuerda.
  const caja = () => p.locator('#escena').boundingBox(); a.equal((await caja()).height, 844); await foto('grande');
  await j.click('[aria-label="Pantalla normal"]'); await p.waitForFunction(() => document.querySelector('#escena').offsetHeight < 500); await p.waitForTimeout(300); await foto('normal');
  await p.click('nav [data-p=ajustes]'); a.equal(await p.isVisible('#ajustes h1'), true); a.equal(await p.isVisible('text=Taparlas y no leerlas'), false, 'plegada'); await p.locator('#ajustes summary:has-text("Malas palabras")').evaluate(x => x.click()); a.equal(await p.isVisible('text=Taparlas y no leerlas'), true); await p.evaluate(() => scrollTo(0, 0)); const c = await caja(); a.ok((await p.locator('#ajustes h1').boundingBox()).y >= c.y + c.height, 'el juego no tapa la página'); await foto('normal-ajustes');
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(400); const h = await caja(); a.ok(h.width < 520 && h.y === 0, JSON.stringify(h)); await foto('normal-acostado'); await p.click('nav [data-p=live]'); await foto('normal-acostado-live');
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400); await foto('normal-escritorio'); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForSelector('#escena', { state: 'hidden' }); a.equal(await p.evaluate(() => document.body.classList.contains('juego-normal')), false);
  await p.click('nav [data-p=jugar]'); await p.click('text=Guerra'); await p.waitForTimeout(500); j = juego(); await j.waitForSelector('[aria-label="Pantalla grande"]'); a.ok((await caja()).height < 500, 'se acuerda');
  // Guerra: 1 y 2 eligen bando.
  const cola = await j.evaluate(() => { for (const [id, t] of [['ana', '1'], ['beto', '2']]) { Juegos.evento({ tipo: 'comentario', id, nombre: id, texto: t }); Juegos.evento({ tipo: 'regalo', id, nombre: id, monedas: 1, cantidad: 1 }); } return Juegos.actual.juego.cola.map(x => x.map(d => d.q.id)); });
  a.deepEqual(cola, [['ana'], ['beto']]);
  a.match(await j.textContent('.bandos'), /Escribe 1: Luz.*Escribe 2: Sombra/);
  // Los eventos: se corren todos en los dos juegos, y las monedas que cambia quien transmite mandan.
  const eventos = () => j.evaluate(() => { const s = Juegos.actual; s.quieto = true; const l = Juegos.edicion(s.clave).eventos.map(e => e.k); for (const q of [s.clasificacion.gente.get('ana'), null]) for (const k of l) { s.juego.lanzar(k, q); for (let t = 0; t < 40; t++) s.juego.paso(1 / 20); s.pinta?.(); } s.quieto = false; return l.length; });
  a.equal(await eventos(), 10);
  // Dejar de seguir y volver a seguir no suma dos veces.
  const sigue = () => j.evaluate(() => { const g = Juegos.actual.juego; let n = 0; const f = g.evento; g.evento = function (...x) { n++; return f.apply(this, x); }; for (let i = 0; i < 3; i++) Juegos.evento({ tipo: 'seguidor', id: 'tramposo', nombre: 'T' }); g.evento = f; return n; }); a.equal(await sigue(), 1); a.equal(await sigue(), 0);
  await j.click('[aria-label="Pantalla grande"]'); await p.waitForFunction(() => document.querySelector('#escena').offsetHeight > 700); a.equal(await p.evaluate(() => window.pidio), true);

  // El pollo: cuentas exactas, casa, mordida, monedas a gusto de quien transmite y los diez eventos.
  await p.goBack(); await p.waitForSelector('#escena', { state: 'hidden' }); await p.click('text=El pollo'); await p.waitForTimeout(500); j = juego(); await j.waitForFunction(() => Juegos.actual?.juego.m?.listo);
  const r = await j.evaluate(() => {
    const s = Juegos.actual, g = s.juego, r = {}; s.quieto = true; const anda = t => { for (let k = 0; k < t * 20; k++) g.paso(1 / 20); }, vacia = () => { g.E.fill(0); g.gana = 0; g.chorros = []; g.bichos = []; g.canasta = g.guardados = 0; g.sorpresa = g.mira = 999; };
    const suma = () => { let n = 0; for (let i = 0; i < g.E.length; i++) if (g.E[i]) n += g.V[i]; return n; };
    s.recibir?.({ tipo: 'comentario', id: 'a', nombre: 'a', texto: '2' }); g.p.x = 40; g.p.z = 0; for (const [k, monedas] of [['rosa', 1], ['diez', 10], ['cien', 100], ['mil', 1000]]) { vacia(); g.lanzar = () => {}; s.recibir?.({ tipo: 'regalo', id: 'a', nombre: 'a', monedas, cantidad: 1 }); delete g.lanzar; g.hasta.caido = 1e9; anda(12); g.hasta.caido = 0; r[k] = suma(); }
    vacia(); g.canasta = 100; g.hasta.libre = 0; g.golpea(.2, 5, 25, ''); r.mordida = [g.canasta, g.plumas < 100]; vacia(); g.canasta = 30; g.p.x = 0; g.p.z = -39; g.paso(1 / 20); r.casa = [g.canasta, g.guardados];
    // Lo que lanza el chat se suma a lo que falta; recogerlo no lo baja, dejarlo en casa sí. La canasta no tiene tope y una trampa bota una parte.
    vacia(); g.hasta.caido = 1e9; g.p.x = 40; g.p.z = 0; g.sembrar(100); g.campo = g.enCampo(); const f0 = g.faltan; g.premio('avion', 700, 'a'); r.sube = [f0, g.faltan]; anda(12); r.queda = g.faltan;
    g.hasta.caido = 0; vacia(); g.huevo(g.p.x, 3, g.p.z, 0, 0, 0, 25, 0); g.canasta = 5000; anda(3); r.tope = [g.canasta]; g.hasta.libre = 0; g.golpea(.1, 4, 8, ''); r.tope.push(g.canasta, g.faltan);
    vacia(); g.canasta = 5; anda(2); r.sinGuardar = [g.gana, g.faltan]; g.p.x = 0; g.p.z = -39; anda(.2); r.gano = g.gana > 0; anda(9); r.mundo = g.mundo; const l = Juegos.edicion('pollo').eventos.map(e => e.k); for (const k of l) { g.lanzar(k, { nombre: 'x', bando: null }); anda(3); } anda(45); r.eventos = l.length; r.sobran = g.bichos.length;
    // Las ayudas nuevas: la cartera lleva a casa la canasta y 150 más sin cambiar la cuenta; el gallo dorado corre hasta al jefe; el zorro suelta lo robado.
    vacia(); g.hasta = {}; g.p.x = 40; g.p.z = 0; g.plumas = 20; g.lanzar('maiz', null); r.maiz = g.plumas; g.sembrar(500); anda(4); g.canasta = 40; g.guardados = 0; const t0 = g.enCampo() + g.canasta; g.lanzar('mandado', null); r.mandado = [g.canasta, g.guardados, t0 - g.enCampo()];
    g.bichos.push({ k: 'zorro', x: 45, z: 0, t: 1, dura: 20, de: '', lleva: 30, huye: true, f: 0, r: 0 }); const t1 = g.enCampo(); g.lanzar('jefe', null); g.lanzar('amigo', null); r.corre = [g.enCampo() === t1, g.bichos.some(b => ['jefe', 'zorro'].includes(b.k)), g.bichos.some(b => b.k === 'amigo')];
    s.quieto = false; return r;
  });
  a.deepEqual([r.rosa, r.diez, r.cien, r.mil], [3, 60, 700, 7600], JSON.stringify(r)); a.deepEqual(r.mordida, [80, true]); a.deepEqual(r.casa, [0, 30]); a.deepEqual([r.sube, r.queda, r.sinGuardar, r.gano], [[100, 800], 800, [0, 5], true], JSON.stringify(r)); a.deepEqual(r.tope, [5025, 4522, 5025], 'la canasta no tiene tope y una trampa bota una parte'); a.equal(r.mundo, 1); a.equal(r.eventos, 26); a.equal(r.maiz, 100); a.deepEqual(r.mandado, [0, 190, 190]); a.deepEqual(r.corre, [true, false, true]); a.equal(r.sobran, 0); await foto('pollo');
  await j.click('[aria-label="Menú del juego"]'); await j.click('text=Cambiar regalos y eventos'); const caja0 = j.locator('.hoja-campo input').first(); await caja0.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('7'); a.equal(await j.evaluate(() => Juegos.edicion('pollo').premios[0].monedas), 7, 'se guarda al escribir');
  await j.click('[aria-label="Monedas del regalo 1: más"]'); a.equal(await caja0.inputValue(), '8'); await j.selectOption('[aria-label="Qué más pasa con el regalo 1"]', 'perros'); await j.selectOption('[aria-label="Cómo llega el regalo 1"]', 'portal');
  a.deepEqual(await j.evaluate(() => { const s = Juegos.actual, v = []; s.juego.lanzar = k => v.push(k); s.juego.premio = k => v.push(k); Juegos.evento({ tipo: 'comentario', id: 'q', nombre: 'q', texto: '2' }); Juegos.evento({ tipo: 'regalo', id: 'q', nombre: 'q', monedas: 8, cantidad: 1 }); delete s.juego.lanzar; delete s.juego.premio; return v; }), ['portal', 'perros'], 'el regalo hace lo elegido');
  await j.click('text=Agregar otro regalo'); a.equal(await j.locator('.hoja-regalo').count(), 11); await j.click('[aria-label="Quitar el regalo 11"]'); a.equal(await j.locator('.hoja-regalo').count(), 10); const caja1 = j.locator('.hoja-campo input').first(); await caja1.fill('5'); await caja1.blur(); a.equal(await j.evaluate(() => Juegos.edicion('pollo').premios[0].monedas), 5); await j.click('text=Volver a lo normal'); a.equal(await j.evaluate(() => Juegos.edicion('pollo').premios[0].monedas), 1); await foto('pollo-editar');
  await j.evaluate(() => { Juegos.actual.menu(false); Juegos.actual.juego.verHeroes(60); }); await j.click('[aria-label="Cerrar héroes"]'); a.equal(await j.locator('.heroes-pasa').count(), 0);
  // Escape del dragón: cuentas exactas, choques, el dragón, los golpes, los kilómetros, el portal y los 18 eventos.
  await p.goBack(); await p.waitForSelector('#escena', { state: 'hidden' }); await p.click('text=Escape del dragón'); await p.waitForTimeout(500); j = juego(); await j.waitForFunction(() => Juegos.actual?.juego.m?.listo);
  const x = await j.evaluate(() => {
    const s = Juegos.actual, g = s.juego, r = {}; s.quieto = true; const anda = t => { for (let k = 0; k < t * 30; k++) g.paso(1 / 30); }, limpio = () => { g.golpes = 0; g.vuelve = 0; g.metaDe = g.v.meta; g.cosas = []; g.sigue = 1e12; g.hasta = {}; g.peligro = 0; g.sorpresa = 999; g.fuego = g.trae = null; g.p.y = 0; g.p.bajo = 0; g.gana = 0; }, lejos = () => { g.toco = 1e9; };
    lejos(); s.recibir({ tipo: 'comentario', id: 'a', nombre: 'a', texto: '2' }); s.recibir({ tipo: 'comentario', id: 'b', nombre: 'b', texto: '1' }); r.resta = [1, 10, 100].map(monedas => { limpio(); g.faltan = 5000; g.lanzar = () => {}; s.recibir({ tipo: 'regalo', id: 'b', nombre: 'b', monedas, cantidad: 1 }); delete g.lanzar; return Math.round(5000 - g.faltan); }); r.suma = [1, 10, 100, 1000].map(monedas => { limpio(); g.faltan = 500; g.lanzar = () => {}; s.recibir({ tipo: 'regalo', id: 'a', nombre: 'a', monedas, cantidad: 1 }); delete g.lanzar; return Math.round(g.faltan - 500); });
    limpio(); g.faltan = 5000; g.corridos = 0; const f0 = g.faltan; anda(3); r.baja = Math.abs(f0 - g.faltan - g.corridos) < 1e-6 && g.corridos > 20;
    // Cada estorbo se libra de una forma y castiga si no.
    const prueba = (k, antes, o = {}) => { limpio(); g.faltan = 1e6; g.vel = 14; g.p.l = 0; g.p.x = 0; g.pone(k, 0, g.dist + 4, o); if (antes) g.hace(antes); anda(.45); return g.peligro > .1; };
    r.libra = [['baja', 'salta'], ['alta', 'agacha'], ['hueco', 'salta', { largo: 2.6 }], ['vagon', 'der', { largo: 6 }]].map(q => [prueba(q[0], null, q[2]), prueba(...q)]);
    limpio(); g.golpes = 2; g.faltan = 700; g.corridos = 300; g.monedas = 100; g.salvo = 40; g.peligro = .6; g.pone('baja', 0, g.dist + 1); g.p.l = 0; g.p.x = 0; anda(.4); r.atrapa = [g.monedas < 100 && g.monedas >= 60, g.salvo, g.si('preso')]; anda(2); r.vuelve = [g.golpes, g.corridos < 40, Math.round(g.faltan + g.corridos)];
    // Un choque quita un corazón; el corazón lo devuelve; el dragoncito, todos. Sin límite, nunca vuelve al inicio.
    const choca = () => { g.hasta = {}; g.cosas = []; g.pone('baja', 0, g.dist + 1); g.p.l = 0; g.p.x = 0; g.p.y = 0; anda(.4); }; limpio(); g.faltan = 1e6; r.corazones = [g.corazones]; for (const k of [1, 2]) { choca(); r.corazones.push(g.corazones); } g.lanzar('corazon', null); r.corazones.push(g.corazones); g.lanzar('amigo', null); r.corazones.push(g.corazones);
    Juegos.editar('escape', 'v', 'golpes', 0, 0); limpio(); g.faltan = 1e6; g.corridos = 5; for (let i = 0; i < 6; i++) choca(); r.libre = [g.corazones, g.corridos > 5]; Juegos.editar('escape', 'v', 'golpes', 0, 3);
    // Más kilómetros a media carrera: se alarga lo que falta y no se pierde lo que sumó el chat.
    limpio(); g.sigue = 1e12; g.escenario('escape-selva'); g.escenario('escape-ciudad'); limpio(); g.faltan += 250; Juegos.editar('escape', 'v', 'meta', 0, 42000); anda(.1); r.km = Math.round(g.faltan + g.corridos); Juegos.editar('escape', 'v', 'meta', 0, 1000); anda(.1); r.km1 = Math.round(g.faltan + g.corridos);
    limpio(); g.hasta.escudo = 1e9; g.pone('vagon', 0, g.dist + 2, { largo: 6 }); anda(.6); r.escudo = g.peligro === 0;
    limpio(); g.faltan = 5000; const m0 = g.mundo; g.premio('portal', 1000, 'a'); anda(4); r.portal = [g.mundo !== m0, g.faltan > 5900 && g.faltan < 6000];
    limpio(); g.monedas = 30; g.salvo = 0; g.faltan = 1; const m1 = g.mundo; anda(.5); r.gana = [g.gana > 0, g.salvo, g.monedas]; anda(8); r.sigue = g.mundo === (m1 + 1) % 4 && g.faltan > 100;
    limpio(); g.sigue = g.dist + 30; const l = Juegos.edicion('escape').eventos.map(e => e.k); for (const k of l) { g.lanzar(k, { nombre: 'x', bando: null }); anda(3); s.pinta(); } r.eventos = l.length;
    // Solo, sin que nadie lo toque, llega lejos y casi no lo atrapan.
    limpio(); g.sigue = g.dist + 30; g.toco = -99; g.faltan = 1e6; let atrapado = 0; const a0 = g.atrapa; g.atrapa = function () { atrapado++; a0.call(g); }; const d0 = g.dist; anda(120); r.solo = [g.dist - d0 > 1400, atrapado]; delete g.atrapa; s.quieto = false; return r;
  });
  a.deepEqual(x.suma, [10, 100, 1000, 10000]); a.deepEqual(x.resta, [10, 100, 1000], 'las ayudas acercan lo mismo'); a.equal(x.baja, true, 'la barra solo baja corriendo'); a.deepEqual(x.libra, Array(4).fill([true, false]), JSON.stringify(x)); a.deepEqual(x.atrapa, [true, 40, true]); a.deepEqual(x.vuelve, [0, true, 1000], 'con el tercer golpe la calle empieza otra vez'); a.deepEqual(x.corazones, [3, 2, 1, 2, 3]); a.deepEqual(x.libre, [null, true]); a.deepEqual([x.km, x.km1], [42250, 1250]); a.equal(x.escudo, true); a.deepEqual(x.portal, [true, true]); a.deepEqual(x.gana, [true, 30, 0]); a.equal(x.sigue, true); a.equal(x.eventos, 18); a.ok(x.solo[0] && x.solo[1] < 4, JSON.stringify(x.solo)); await foto('escape');
  // Parejo: en cada precio hay tantas ayudas como estorbos, y un regalo sin bando saca de los dos por igual.
  a.deepEqual(await j.evaluate(() => ['escape', 'pollo'].map(k => { const m = {}; for (const e of Juegos.edicion(k).eventos) m[e.monedas] = (m[e.monedas] || 0) + (e.ayuda ? 1 : -1); let n = 0; for (let i = 0; i < 4000; i++) n += Juegos.eventoDe(k, 30).ayuda ? 1 : 0; return [Object.values(m).every(v => v === 0), Math.abs(n / 4000 - .5) < .05]; })), [[true, true], [true, true]]);
  // La burbuja no se va: ni soltándola fuera, ni con un sitio guardado imposible, ni al girar, ni sobre la raya del iPhone.
  await p.addStyleTag({ content: '#flotantes { padding: 47px 0 34px !important; }' }); const b = () => p.locator('.burbuja').boundingBox(), lejos = async (x, y) => { const k = await b(); await p.mouse.move(k.x + 27, k.y + 27); await p.mouse.down(); await p.mouse.move(x, y, { steps: 5 }); await p.mouse.up(); };
  await lejos(200, 2000); let k = await b(); a.ok(k.y + k.height <= 844 - 34 - 10, `abajo ${k.y + k.height}`); await lejos(200, -500); k = await b(); a.ok(k.y >= 47, `arriba ${k.y}`); await lejos(900, 840);
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(200); k = await b(); a.ok(k.y + k.height <= 390 - 34 - 10 && k.x + k.width <= 844); await foto('burbuja'); await p.setViewportSize({ width: 390, height: 844 });

  // Una sola voz por regalo: se lee quién y qué, no suena la frase grabada, y el locutor del juego espera callado.
  await p.evaluate(() => { window.dicho = []; window.sono = []; const t = Sonar.tocar.bind(Sonar); Sonar.tocar = (r, ...x) => { sono.push(r); return Promise.resolve(); }; const { o } = dentro_; speechSynthesis.speak = u => { dicho.push(u.text); setTimeout(() => u.onend?.(), 600); }; o.voz.si = true; });
  const regala = () => p.evaluate(() => { sono.length = dicho.length = 0; dentro_.alEvento({ tipo: 'regalo', id: '9', usuario: 'ana', nombre: 'Ana', regalo: 'Rose', monedas: 1, cantidad: 1, reciente: true }); }), callada = v => p.waitForFunction(v => !dentro_.cola.ocupada === v, v);
  await regala(); await p.waitForTimeout(250); a.equal(await j.evaluate(() => Juegos.actual.sonido.callado), true); await callada(true); await p.waitForTimeout(100); a.equal(await j.evaluate(() => Juegos.actual.sonido.callado), false);
  a.deepEqual(await p.evaluate(() => dicho), ['Ana te regaló una rosa. ¡Gracias, Ana!']); a.equal(await p.evaluate(() => sono.filter(x => x.startsWith('voz/')).length), 0);
  await p.evaluate(() => { dentro_.o.alertas.unaVoz = false; }); await regala(); await callada(true); a.deepEqual(await p.evaluate(() => [dicho, sono.filter(x => x.startsWith('voz/')).length]), [['Ana te regaló una rosa.'], 1]);
  await p.evaluate(() => { dentro_.o.alertas.unaVoz = true; dentro_.o.voz.si = false; }); await regala(); await callada(true); a.equal(await p.evaluate(() => sono.filter(x => x.startsWith('voz/')).length), 1, 'sin lectura se oye al personaje');

  // Apagar desde la burbuja: se cierra el juego, se calla y ya no queda nada en marcha.
  await p.waitForTimeout(200); k = await b(); await p.mouse.click(k.x + 27, k.y + 27); await p.waitForSelector('#hoja[open]'); await foto('burbuja-menu'); await p.click('#hoja >> text=Apagar DoxeoMbl'); await p.waitForSelector('text=DoxeoMbl está apagado'); a.equal(await p.isVisible('#escena'), false); a.equal(await p.locator('.burbuja').count(), 0); a.equal(await p.evaluate(() => dentro_.parado()), true); await p.click('#hoja >> text=Entendido');
  a.deepEqual(errores, []); console.log('Juegos: todo bien'); await nav.close(); web.close();
}).on('error', e => { throw e; });
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
