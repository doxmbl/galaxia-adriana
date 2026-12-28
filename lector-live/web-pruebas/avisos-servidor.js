// El servidor de avisos entero con un live de mentira. Uso: NODE_PATH=<node_modules con ws> node web-pruebas/avisos-servidor.js  (wrangler en el PATH)
const { WebSocketServer } = require('ws'), http = require('http'), fs = require('fs'), os = require('os'), a = require('assert/strict'), c = require('crypto'), path = require('path'), { spawn, execFileSync } = require('child_process'), { telefono, abrir } = require('./empuje.test.js');
const D = path.join(__dirname, '../publicar/avisos'), espera = ms => new Promise(r => setTimeout(r, ms)), T = fs.mkdtempSync(os.tmpdir() + '/avisos-'); let proceso; const cerrar = n => { try { process.kill(-proceso.pid); } catch { /* ya */ } fs.rmSync(T, { recursive: true, force: true }); process.exit(n); };
(async () => {
  const t = telefono(), llegan = []; let pases = 0, permiso = 200, apple = 201; const vivos = [];
  // Un solo puerto hace de Supabase, de Apple y del live.
  const falso = http.createServer((q, r) => { const b = []; q.on('data', x => b.push(x)).on('end', () => {
    if (q.url === '/functions/v1/pase') { pases++; a.equal(q.headers.authorization, 'Bearer tok'); r.writeHead(permiso, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ pase: 'pase-' + pases })); }
    a.equal(q.url, '/abc'); llegan.push(JSON.parse(abrir(t, Buffer.concat(b)))); r.writeHead(apple); r.end(); }); });
  await new Promise(r => falso.listen(0, '127.0.0.1', r)); const P = falso.address().port, live = new WebSocketServer({ server: falso }); live.on('connection', (w, q) => { a.match(q.url, /uniqueId=ana&jwtKey=pase-/); vivos.push(w); });
  fs.cpSync(D, T, { recursive: true, filter: f => !f.includes('.wrangler') }); execFileSync('bash', [D + '/armar.sh', T]);
  fs.writeFileSync(T + '/prueba.js', `import { Avisos } from './avisos.js'; export { Avisos }; const f = fetch, W = WebSocket;
    globalThis.fetch = (u, x) => f(String(u).replace(/^https:\\/\\/[^/]+/, 'http://127.0.0.1:${P}'), x); globalThis.WebSocket = class { constructor(u) { return new W(u.replace(/^wss:\\/\\/[^/]+/, 'ws://127.0.0.1:${P}')); } };
    export default { async fetch(q, env) { const [accion, d, tok] = await q.json(); const x = env.AVISOS.get(env.AVISOS.idFromName('u')); return accion === 'estado' ? Response.json(await x.estado()) : new Response(await x.pedir(accion, d, tok)); } };`);
  fs.writeFileSync(T + '/.dev.vars', `LLAVE='${JSON.stringify(c.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }))}'`);
  const puerto = 20000 + Math.random() * 20000 | 0; proceso = spawn('wrangler', ['dev', 'prueba.js', '--port', puerto, '--inspector-port', '0', '--local'], { cwd: T, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', HTTPS_PROXY: '', HTTP_PROXY: '', https_proxy: '', http_proxy: '' } }); let registro = ''; proceso.stdout.on('data', x => { registro += x; }); proceso.stderr.on('data', x => { registro += x; }); process.on('exit', n => { if (n) console.error(registro.slice(-1500)); });
  for (let i = 0; !/Ready on/.test(registro); i++) { if (i > 250) throw new Error('no arrancó ' + registro); await espera(100); }
  let reloj = Date.now(); const pide = async (accion, d = {}) => +await (await fetch(`http://127.0.0.1:${puerto}`, { method: 'POST', body: JSON.stringify([accion, { t: ++reloj, usuario: 'ana', suscripcion: t.s, desde: 5, seguidor: true, palabras: ['feo'], ...d }, 'tok']) })).text();
  const estado = async () => (await fetch(`http://127.0.0.1:${puerto}`, { method: 'POST', body: '["estado"]' })).json();
  let n = 0; const dona = (nombre, k) => vivos.at(-1).send(JSON.stringify({ timestamp: Date.now(), messages: [{ type: 'WebcastGiftMessage', data: { common: { msgId: 'm' + ++n, roomId: '7', createTime: '' + Date.now() }, user: { userId: nombre, uniqueId: nombre, nickname: nombre }, giftId: 5, groupId: 'g' + n, repeatCount: k, repeatEnd: 1, giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 1 } } }] })), hasta = async (f, m, ms = 9000) => { for (const z = Date.now(); !f();) { if (Date.now() - z > ms) throw new Error(m + ' ' + JSON.stringify(llegan)); await espera(50); } };
  a.equal(await pide('aqui', { suscripcion: { endpoint: 'https://malo.com' } }), 400); a.equal(await pide('aqui', { usuario: 'a/b' }), 400);
  a.equal(await pide('aqui'), 200); await espera(300); a.equal(pases, 0, 'delante no escucha');
  a.equal(await pide('detras'), 200); await hasta(() => vivos.length === 1, 'no conectó'); await espera(100);
  dona('Fernanda', 5); await hasta(() => llegan.length === 1, 'no avisó'); a.deepEqual(llegan[0], { titulo: 'Fernanda', texto: 'te regaló 5 rosas' });
  const z = Date.now(); dona('Poco', 1); for (const q of ['Leo', 'Feo', 'Mar', 'Sol']) dona(q, 6); await hasta(() => llegan.length === 2, 'no juntó'); a.equal(llegan[1].titulo, '4 novedades en tu live'); a.match(llegan[1].texto, /^Leo te regaló 6 rosas\nF•• te.*\nMar te.*\nY 1 más$/); a.ok(Date.now() - z > 4000, 'no más de uno cada seis segundos');
  const habla = (nombre, comment) => vivos.at(-1).send(JSON.stringify({ timestamp: Date.now(), messages: [{ type: 'WebcastChatMessage', data: { common: { msgId: 'm' + ++n, roomId: '7', createTime: '' + Date.now() }, user: { userId: nombre, uniqueId: nombre, nickname: nombre }, comment } }] }));
  habla('Ana', 'hola'); await espera(1800); a.equal(llegan.length, 2, 'los comentarios solo si se piden'); await pide('detras', { comentarios: true }); for (const x of ['uno', 'dos', 'eres feo', 'cuatro']) habla('Ana', x); await hasta(() => llegan.length === 3, 'no llegó el chat'); a.deepEqual(llegan.pop(), { titulo: 'Tu chat', texto: 'Ana: dos\nAna: eres f••\nAna: cuatro', callado: true });
  const cerro = new Promise(r => vivos[0].on('close', r)); await pide('aqui'); await cerro; a.equal(await pide('detras', { t: 5 }), 200); await espera(400); a.equal(vivos.length, 1, 'lo atrasado no cuenta');
  await pide('detras'); await hasta(() => vivos.length === 2, 'no volvió'); vivos[1].close(1011); await hasta(() => vivos.length === 3, 'no reconecta solo', 24000);
  a.deepEqual(await estado(), { codigo: 201, enLive: false }); vivos[2].send(JSON.stringify({ messages: [{ type: 'WebcastRoomUserSeqMessage', data: { viewerCount: 3 } }] })); await espera(200); a.equal((await estado()).enLive, true);
  permiso = 401; await pide('aqui'); await pide('detras'); await hasta(() => llegan.length === 3, 'no pidió abrir'); a.match(llegan[2].texto, /Ábreme/); permiso = 200;
  await pide('probar'); await hasta(() => llegan.length === 4, 'la prueba no salió', 13000); a.deepEqual(llegan[3], { titulo: 'Luna', texto: 'te regaló 5 rosas' });
  await pide('detras'); await hasta(() => vivos.length === 4, 'no conectó'); const fin = new Promise(r => vivos[3].on('close', r)); await pide('fin'); await fin;
  apple = 410; await pide('detras'); await hasta(() => vivos.length === 5, 'no conectó'); await espera(100); const f5 = new Promise(r => vivos[4].on('close', r)); dona('Zoe', 9); await f5; // el teléfono quitó la app: deja de escuchar
  console.log('servidor de avisos: todo bien'); cerrar(0);
})().catch(e => { console.error(e); cerrar(1); });
