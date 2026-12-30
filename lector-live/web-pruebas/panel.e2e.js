// El panel de la página con un servidor simulado. Uso: node web-pruebas/panel.e2e.js [carpeta de capturas]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), a = require('assert/strict');
const W = path.join(__dirname, '..', 'web'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' }, fotos = process.argv[2];
const web = http.createServer((q, r) => { let u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u === '/lector') u += '.html'; if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(W, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); });
const PERM = ['puede_chat', 'puede_alertas', 'puede_juego', 'puede_ruleta', 'puede_musica', 'puede_cortina', 'puede_traduccion'], cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const todo = si => Object.fromEntries(PERM.map(p => [p, si]));
web.listen(0, async () => {
  // Un solo "servidor" para los dos navegadores: el del administrador y el de una persona.
  const bd = { personas: [{ id: 'u0', correo: 'jefe@example.com', nombre: 'Jefe', estado: 'aprobado', es_admin: true, acceso_hasta: null, euler_id: null, ...todo(true), usos: 3 }, { id: 'u1', correo: 'un.correo.muy.largo.de.verdad@example.com', nombre: 'Luna', estado: 'aprobado', es_admin: false, acceso_hasta: new Date(Date.now() + 9.5 * 864e5).toISOString(), euler_id: 'e1', ...todo(true), puede_juego: false, usos: 14, config: null, config_version: 0 }],
    eulers: [{ id: 'e1', nombre: 'Principal', activa: true, final: 'ab12', personas: 1, hoy: 6, fallos: 1 }, { id: 'e2', nombre: 'Respaldo', activa: true, final: 'cd34', personas: 0, hoy: 0, fallos: 0 }],
    dias: [3, 0, 12, 7, 1, 9, 6].map((pases, i) => ({ id: 'e1', dia: `2026-12-${22 + i}`, pases })), aviso: { telefono: '', con_clave: false, resultado: '' }, servicio: { mantenimiento: false, mensaje: '', caido: false } };
  const hechas = [], errores = [], nav = await chromium.launch();
  async function abre(quien, forma) {
    const p = await (await nav.newContext({ viewport: forma, locale: 'es-PE' })).newPage(); await p.addInitScript(require('./abrir.js')); p.on('pageerror', e => errores.push(e.message));
    await p.route('https://mqkhkywzedvcnlgbdlou.supabase.co/**', async r => {
      const q = r.request(), u = q.url(), j = (status, json) => r.fulfill({ status, headers: cors, json }); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (u.includes('grant_type=password')) return j(200, { access_token: quien, refresh_token: 'r', user: { id: quien, email: quien + '@example.com' } });
      if (u.includes('/servicio')) return j(200, [bd.servicio]); if (u.includes('/perfiles')) return j(200, [Object.fromEntries(new URL(u).searchParams.get('select').split(',').map(c => [c, bd.personas.find(x => x.id === quien)?.[c]]))]);
      if (!u.includes('/functions/v1/admin')) return j(404, {}); if (quien !== 'u0') return j(403, { error: 'no_admin' });
      const { accion, ...d } = q.postDataJSON(), x = bd.personas.find(y => y.id === d.id); if (accion === 'ver') return j(200, bd); hechas.push([accion, d]);
      if (accion === 'crear') { if (d.correo === 'jefe@example.com') return j(422, { mensaje: 'Ese correo ya tiene acceso.' }); const { clave, ...f } = d; bd.personas.push({ id: 'u' + bd.personas.length, estado: 'aprobado', es_admin: false, usos: 0, ...f }); }
      if (accion === 'editar') { const { clave, ...f } = d; Object.assign(x, f); } if (accion === 'borrar') bd.personas = bd.personas.filter(y => y.id !== d.id); if (accion === 'mantenimiento') Object.assign(bd.servicio, { mantenimiento: d.si, mensaje: d.mensaje });
      if (accion === 'repartir') { const l = bd.personas.filter(y => !y.es_admin && (!d.ids || d.ids.includes(y.id))); l.forEach(y => { y.config = d.config; y.config_version = (y.config_version || 0) + 1; }); return j(200, { cuantas: l.length }); }
      return j(200, accion === 'mi_acceso' ? { correo: d.correo || 'jefe@example.com' } : accion === 'aviso' ? { resultado: 'Enviado' } : {});
    });
    await p.goto(`http://127.0.0.1:${web.address().port}/lector`); await p.fill('[name=correo]', quien + '@example.com'); await p.fill('[name=clave]', 'buena-clave'); await p.click('#entrar .boton'); await p.waitForSelector('#conectar:visible'); await p.waitForTimeout(300); return p;
  }
  const foto = async (p, n) => { if (fotos) await p.screenshot({ path: path.join(fotos, `panel-${n}.png`), fullPage: true }); };
  const [p, luna] = await Promise.all([abre('u0', { width: 390, height: 844 }), abre('u1', { width: 390, height: 844 })]), dice = t => p.waitForFunction(x => document.querySelector('.recado:not([hidden])')?.textContent.includes(x), t), despierta = q => q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  a.equal(await luna.isVisible('nav [data-p=panel]'), false); a.equal(await p.evaluate(() => document.querySelector('nav').scrollWidth <= innerWidth), true);
  await p.click('nav [data-p=panel]'); await p.waitForSelector('#panel details'); await foto(p, '1');
  // Persona: abrir, permiso, tiempo. Sigue abierta tras cada cambio y al otro navegador le llega.
  await p.click('#panel summary'); await p.click('#panel details .elige button:text-is("Juego")'); await p.waitForFunction(() => document.querySelector('#panel details[open] .elige [aria-pressed=true]:nth-child(3)')); a.deepEqual(hechas.at(-1), ['editar', { id: 'u1', puede_juego: true }]); await foto(p, '2');
  await p.click('#panel details .elige button:text-is("90 días")'); await dice('Tiempo cambiado'); await p.waitForFunction(() => /quedan 90 días/.test(document.querySelector('#panel details').textContent));
  await luna.click('nav [data-p=jugar]'); await despierta(luna); await luna.waitForFunction(() => /Arena/.test(document.querySelector('#jugar').textContent));
  // Cada permiso que la página obedece tiene que pedirse al servidor.
  await p.click('#panel details .elige button:text-is("Música")'); await p.waitForFunction(() => !document.querySelector('#panel').hasAttribute('aria-busy')); a.equal(bd.personas[1].puede_musica, false); await luna.click('nav [data-p=ajustes]'); await luna.click('[role=tab]:text-is("Música")'); a.match(await luna.textContent('#ajustes'), /YouTube/);
  await despierta(luna); await luna.waitForFunction(() => /no tiene la música encendida/.test(document.querySelector('#ajustes').textContent)); await luna.click('nav [data-p=jugar]');
  await p.click('#panel details .elige button:text-is("Leer el live")'); await p.waitForFunction(() => !document.querySelector('#panel').hasAttribute('aria-busy')); await despierta(luna); await luna.waitForFunction(() => /apagó la lectura/.test(document.querySelector('#falla').textContent));
  await p.click('#panel details .elige button:text-is("Leer el live")'); await p.waitForFunction(() => !document.querySelector('#panel').hasAttribute('aria-busy')); await despierta(luna); await luna.waitForFunction(() => document.querySelector('#falla').textContent === '');
  // Cada cuenta de Euler deja elegir quién la usa: tocar pone a la persona ahí y volver a tocar la suelta.
  const usa = (cuenta, si) => p.evaluate(([c, si]) => { const f = [...document.querySelectorAll('#panel article.ficha')].find(x => x.textContent.includes('Termina en ' + c)), b = [...f.querySelectorAll('.elige button')].find(x => x.textContent.trim() === 'Luna'); const antes = b.getAttribute('aria-pressed'); if (si) b.click(); return antes; }, [cuenta, si]);
  a.equal(await usa('ab12'), 'true'); a.equal(await usa('cd34', true), 'false'); await p.waitForFunction(() => !document.querySelector('#panel').hasAttribute('aria-busy')); a.deepEqual(hechas.at(-1), ['editar', { id: 'u1', euler_id: 'e2' }]); a.equal(await usa('cd34'), 'true'); a.equal(await usa('ab12'), 'false'); await foto(p, 'euler');
  await usa('cd34', true); await p.waitForFunction(() => !document.querySelector('#panel').hasAttribute('aria-busy')); a.equal(hechas.at(-1)[1].euler_id, null); await usa('ab12', true); await p.waitForFunction(() => !document.querySelector('#panel').hasAttribute('aria-busy'));
  // Crear: el error se ve y lo escrito no se pierde; después sale el aviso para enviar.
  await p.click('text=Añadir persona'); await p.fill('#panel form.ficha input[type=email]', 'jefe@example.com'); await p.click('text=Dar acceso'); await dice('ya tiene acceso'); a.equal(await p.inputValue('#panel form.ficha input[type=email]'), 'jefe@example.com');
  await p.fill('#panel form.ficha input[type=email]', 'juan@inventado.com'); await foto(p, '3'); await p.click('text=Dar acceso'); await p.waitForSelector('.datos'); const [, nueva] = hechas.at(-1); a.equal(nueva.correo, 'juan@inventado.com'); a.match(nueva.clave, /^[a-km-np-z2-9]{10}$/); a.equal(nueva.puede_cortina, true); a.ok((await p.textContent('.datos')).includes(nueva.clave)); await p.click('text=Listo');
  // Repartir: lo que sale de aquí lo entiende la página de la otra persona.
  await p.click('nav [data-p=ajustes]'); await p.click('text=Cortado'); await p.click('nav [data-p=panel]'); await p.click('text=Enviar a todos'); await p.click('text=Sí, enviar'); await dice('Enviados a 2 personas'); a.equal(hechas.at(-1)[1].config.modoNombre, 'PRIMERAS_LETRAS');
  await despierta(luna); await luna.waitForFunction(() => JSON.parse(localStorage['doxeombl-lector']).voz.nombres === 'corto');
  // Mantenimiento: al otro lado sale la pantalla y se quita sola.
  await p.fill('#panel [placeholder="Volvemos en un rato"]', 'Vuelvo a las 5'); await p.click('text=Cerrar la app a los demás'); await dice('están en mantenimiento'); await despierta(luna); await luna.waitForSelector('#cerrada:visible'); a.match(await luna.textContent('#cerrada'), /Vuelvo a las 5/); await foto(luna, '4');
  await despierta(p); await p.waitForTimeout(200); a.equal(await p.isVisible('#panel'), true); await p.click('text=Cerrar la app a los demás'); await dice('vuelven a estar abiertas'); await despierta(luna); await luna.waitForSelector('#cerrada', { state: 'hidden' });
  // Bloquear y borrar piden confirmación.
  await p.click('#panel details[open] >> text=Bloquear'); a.equal(hechas.at(-1)[0], 'mantenimiento'); await p.click('text=Sí, bloquear'); await dice('Bloqueada'); await despierta(luna); await luna.click('nav [data-p=live]'); await luna.waitForFunction(() => /bloqueada/.test(document.querySelector('#falla').textContent));
  await p.click('#panel details[open] .peligro:text-is("Borrar")'); await p.click('text=Sí, borrar'); await dice('Persona borrada'); a.equal(await p.locator('#panel details').count(), 1);
  // Lo que cambie otro teléfono aparece solo, salvo mientras se escribe.
  bd.personas[0].nombre = 'Jefa'; await p.evaluate(() => scrollTo(0, 0)); await p.waitForFunction(() => /Jefa/.test(document.querySelector('#panel').textContent), null, { timeout: 25000 });
  await p.setViewportSize({ width: 320, height: 640 }); a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'cabe en 320'); await foto(p, '5'); await p.setViewportSize({ width: 1280, height: 800 }); await foto(p, '6');
  a.deepEqual(errores, []); console.log('panel: todo bien'); await nav.close(); web.close();
});
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
