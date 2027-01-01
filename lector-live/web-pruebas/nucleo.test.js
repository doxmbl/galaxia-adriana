// Los mismos casos que NucleoTest.kt y JuegoTest.kt. Uso: node --test web-pruebas/
const test = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const W = path.join(__dirname, '..', 'web');
const cargar = () => vm.runInNewContext(`${fs.readFileSync(W + '/datos.js', 'utf8')}\n${fs.readFileSync(W + '/nucleo.js', 'utf8')}\nNucleo`, { module: undefined, Date, setInterval, clearInterval, setTimeout, crypto }), N = cargar();
let ahora = 1_800_000_000_000, serie = 0;
const trama = (type, cuerpo = {}, { id = 'm' + serie++, creado = ahora } = {}) => JSON.stringify({ timestamp: ahora, messages: [{ type, data: { common: { msgId: id, roomId: 'r1', createTime: '' + creado }, user: { userId: '1', uniqueId: 'ana_1', nickname: 'Ana' }, ...cuerpo } }] });
const regalo = (n, fin, tipo = 1) => trama('WebcastGiftMessage', { giftId: 5655, groupId: 'g1', repeatCount: n, repeatEnd: fin, giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: tipo, giftImage: { url: ['https://x/rosa.webp'] } } });
const de = (l, t) => l.filter(e => e.tipo === t), lector = () => new N.Lector(() => ahora);
const o = { comentarios: true, regalos: true, gracias: true, seguidores: true, nombres: 'completo', filtro: new N.Filtro() };

test('un combo se anuncia una vez con el total y las monedas se suman una vez', () => {
  let l = lector(), todo = [...Array(20)].flatMap((_, i) => [...l.leer(regalo(i + 1, 0))]).concat([...l.leer(regalo(20, 1))]);
  a.deepEqual([...de(todo, 'regalo').map(e => e.cantidad)], [20]); a.equal(de(todo, 'monedas').reduce((s, e) => s + e.monedas, 0), 20);
  l = lector(); a.equal(de(l.leer(regalo(3, 0)), 'regalo').length, 0); a.equal(l.vencidos().length, 0);
  ahora += 7000; a.equal(l.vencidos()[0].cantidad, 3); a.equal(de(l.leer(regalo(3, 1)), 'regalo').length, 0); a.equal(de(l.leer(regalo(5, 1)), 'regalo')[0].cantidad, 2);
  a.equal(de(lector().leer(regalo(1, 0, 2)), 'regalo').length, 1);
});
test('repetidos, viejos y rotos', () => {
  const l = lector(), t = trama('WebcastChatMessage', { comment: 'hola' }, { id: 'x' });
  a.equal(de(l.leer(t), 'comentario').length, 1); a.equal(l.leer(t).length, 0);
  const v = de(lector().leer(trama('WebcastChatMessage', { comment: 'viejo' }, { creado: ahora - 60000 })), 'comentario')[0]; a.equal(v.reciente, false); a.equal(N.frase(v, o), null);
  for (const x of ['', 'hola', '{}', '[]', 'null', '{"messages":[null,1,{"type":"X"},{"type":"WebcastGiftMessage","data":{}}]}']) a.equal(lector().leer(x).length, 0, x);
});
test('nombres con letras raras', () => {
  for (const [r, b] of Object.entries({ '𝓐𝓷𝓪✨': 'Ana', 'ʟᴜɴᴀ': 'luna', '🅺🅰🆃🅴': 'KATE', 'Ⓜⓐⓡⓘⓐ': 'Maria', 'ＳＯＬ': 'SOL', 'Z̷̢̛a̸l̵g̶o̷': 'Zalgo', '꧁༺ José ༻꧂': 'José', 'ana_99281': 'ana', 'L u n a': 'Luna', 'Лена': 'Лена', 'محمد': 'محمد', 'हिन्दी': 'हिन्दी', '桜': '桜', '★彡[ᴘᴇᴅʀᴏ]彡★': '彡 pedro 彡', 'Peñáñoó': 'Peñáñoó', '👑Sofi👑': 'Sofi', 'Caro🇵🇪': 'Caro', 'Leo1️⃣': 'Leo', 'Ana™': 'Ana', '👨‍👩‍👧‍👦 Los Pérez ❤️‍🔥': 'Los Pérez', '👍🏽Luis🫶🏿': 'Luis', 'ℹ️nfo Paz': 'nfo Paz', '🆗 Mia': 'Mia', '(◕‿◕) Eva': 'Eva', 'Mаріa': 'Mapia' })) a.equal(N.nombreLimpio(r), b, r);
  a.equal(N.nombreLimpio('🔥🔥🔥', 'pepe_2024'), 'pepe'); a.equal(N.nombreLimpio('🔥'), 'alguien');
});
test('mensajes y frases', () => {
  for (const [r, b] of Object.entries({ 'hola 😂😂😂': 'hola', '😂🔥': '', 'mira https://malo.com/x?y=1': 'mira enlace', 'holaaaaaaaa': 'holaa', 'jajajajajajajajaja': 'jajaja' })) a.equal(N.mensajeHablado(r), b, r);
  a.ok(N.mensajeHablado('palabra '.repeat(100)).length <= 160);
  const r = { tipo: 'regalo', nombre: 'Ana', regalo: 'Rose', cantidad: 20, monedas: 20 };
  a.equal(N.frase(r, o).texto, 'Ana te regaló 20 rosas. ¡Gracias, Ana!'); a.equal(N.frase(r, { ...o, nombres: 'nada' }).texto, 'Alguien te regaló 20 rosas. ¡Muchas gracias!');
  a.equal(N.frase(r, { ...o, regaloDesde: r.monedas + 1 }), null); a.ok(N.frase(r, { ...o, regaloDesde: r.monedas }));
  a.equal(N.frase(r, { ...o, regalos: false, gracias: false }), null); a.equal(N.frase({ tipo: 'seguidor', nombre: 'Fernanda' }, { ...o, nombres: 'corto', letras: 4 }).texto, 'Fern empezó a seguirte.');
});
test('malas palabras', () => {
  const f = new N.Filtro(['Plátano']);
  for (const t of ['qué MIERDA', 'm1erd@', 'puuuta', 'fuck you', 'caralho', 'un platano', 'pendejos', 'perrrra', 'COÑO']) a.ok(f.sucia(t), t);
  for (const t of ['mi computadora', 'la disputa', 'hola 5 a 0', 'escuchar', '¡Vamos!', 'diputado', '3', 'una pera', 'un cono de helado', '100000']) a.ok(!f.sucia(t), t);
  a.equal(f.tapar('qué mierda, amigo'), 'qué m•••••, amigo');
});
test('cada regalo tiene su animación', () => { for (const [n, m, c] of [['Rose', 1, 'rosa'], ['Ice Cream Cone', 1, 'helado'], ['Birthday Cake', 300, 'pastel'], ['Zzz', 1, 'regalo'], ['Zzz', 700, 'corona'], ['Zzz', 9000, 'galaxia']]) a.equal(N.escena(n, m).clave, c, n); });
test('la conexión reintenta, pide otro pase si no vale y se rinde', async () => {
  const estados = [], codigos = [4401, -1, 4005, 4005, 4005, 4005, 4005]; let pases = 0, fin;
  class Socket { constructor() { const c = codigos.shift(); setTimeout(() => { if (c === -1) this.onmessage({ data: trama('WebcastChatMessage', { comment: 'hola' }) }); this.onclose({ code: c }); }, 1); } close() {} }
  const listo = new Promise(r => fin = r), textos = [];
  const c = new N.Conexion({ pase: async () => 'p' + ++pases, alEstado: (e, m) => { estados.push(e); if (e === 'error') fin(m); }, alEvento: e => e.texto && textos.push(e.texto), espera: async () => {}, Socket });
  c.abrir('ana'); a.match(await listo, /El live terminó\. Toca «Conectar»/); a.equal(pases, 2); a.deepEqual([...textos], ['hola']); a.ok(estados.includes('conectado'));
});
test('al volver de otra app no espera ni se queda con una conexión muerta', async () => {
  const abiertas = []; class Socket { constructor() { abiertas.push(this); } close() {} } // nunca avisa de que se cerró
  const c = new N.Conexion({ pase: async () => 'p', alEstado() {}, alEvento() {}, espera: () => new Promise(() => {}), Socket }), turno = () => new Promise(r => setTimeout(r, 5));
  c.abrir('ana'); await turno(); a.equal(abiertas.length, 1); c.revivir(); await turno(); a.equal(abiertas.length, 1, 'si está viva no se toca');
  c.revivir(-1); await turno(); c.revivir(); await turno(); a.equal(abiertas.length, 2);
  abiertas[1].onclose({ code: 1006 }); await turno(); a.equal(abiertas.length, 2, 'espera su turno'); c.revivir(); await turno(); a.equal(abiertas.length, 3);
  c.parar(); c.revivir(-1); await turno(); a.equal(abiertas.length, 3, 'parado se queda parado');
});
test('sin internet espera sin gastar intentos', async () => {
  let red = false, vueltas = 0; const abiertas = [], motivos = []; class Socket { constructor() { abiertas.push(this); } close() {} }
  const c = new N.Conexion({ pase: async () => 'p', alEstado: (e, m) => motivos.push([e, m]), alEvento() {}, espera: async () => { if (++vueltas === 500) red = true; await new Promise(r => setImmediate(r)); }, Socket, hayRed: () => red });
  c.abrir('ana'); while (!abiertas.length) await new Promise(r => setTimeout(r, 5)); a.equal(vueltas, 500); a.ok(motivos.every(([e]) => e === 'conectando')); a.ok(motivos.some(([, m]) => m === 'Sin internet')); c.parar();
});
test('si se queda callada abre otra, y en un live tranquilo espera cada vez más', async () => {
  const abiertas = [], estados = []; class Socket { constructor() { abiertas.push(this); setTimeout(() => this.onmessage?.({ data: trama('WebcastRoomUserSeqMessage', { viewerCount: 1 }) }), 1); } close() {} }
  const c = new N.Conexion({ pase: async () => 'p', alEstado: e => estados.push(e), alEvento() {}, espera: async () => {}, Socket, hayRed: () => true, silencio: 500 });
  c.abrir('ana'); await new Promise(r => setTimeout(r, 1500)); a.equal(abiertas.length, 2); a.ok(c.paciencia >= 1000); a.ok(!estados.includes('error')); c.parar(); await new Promise(r => setTimeout(r, 1200)); a.equal(abiertas.length, 2, 'parada no vuelve');
});
test('un live movido que se calla de golpe se cambia a los 15 segundos, no a los 60', t => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1e12 }); const abiertas = [], N = cargar(); // con el reloj de mentira
  class Socket { constructor() { this.readyState = 1; abiertas.push(this); } close() {} }
  const c = new N.Conexion({ pase: async () => 'p', alEstado() {}, alEvento() {}, espera: async () => {}, Socket, hayRed: () => true }), sigue = () => new Promise(r => setImmediate(r)), dato = trama('WebcastRoomUserSeqMessage', { viewerCount: 1 });
  c.abrir('ana'); return (async () => {
    await sigue(); for (let i = 0; i < 25; i++) { abiertas[0].onmessage({ data: dato }); t.mock.timers.tick(1000); }
    t.mock.timers.tick(12000); await sigue(); a.equal(abiertas.length, 1, 'un respiro no la corta'); t.mock.timers.tick(5000); await sigue(); a.equal(abiertas.length, 2);
    t.mock.timers.tick(40000); await sigue(); a.equal(abiertas.length, 2, 'sin conocer el ritmo espera el minuto'); c.parar();
  })();
});
test('enlaces de YouTube', () => {
  const { enlaceYT, rutaYT } = require('../web/musica.js'), v = 'dQw4w9WgXcQ', l = 'PL1234567890abcdef';
  for (const u of [`https://youtu.be/${v}?si=x`, `www.youtube.com/watch?v=${v}&t=3`, `https://m.youtube.com/shorts/${v}`, `https://music.youtube.com/watch?v=${v}`, ` https://youtube.com/live/${v} `]) a.deepEqual(enlaceYT(u), { video: v, lista: '' }, u);
  a.deepEqual(enlaceYT(`https://music.youtube.com/playlist?list=${l}`), { video: '', lista: l }); a.deepEqual(enlaceYT(`https://www.youtube.com/watch?v=${v}&list=${l}`), { video: v, lista: l });
  for (const u of ['', 'hola', 'https://open.spotify.com/track/x', `https://youtube.com.malo.com/watch?v=${v}`, 'javascript:alert(1)', 'https://youtube.com/watch?v="><script>']) a.equal(enlaceYT(u), null, u);
  a.match(rutaYT({ video: '', lista: l }, 'https://x.test'), /^https:\/\/www\.youtube-nocookie\.com\/embed\/videoseries\?.*list=PL/); a.match(rutaYT({ video: v, lista: '' }, 'https://x.test'), new RegExp(`playlist=${v}`));
});

test('al volver a conectar no se repite lo que ya se dijo', () => {
  const l = lector(), g = { giftId: 1, repeatCount: 1, giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 2 } };
  const e = l.leer(trama('WebcastGiftMessage', g, { creado: ahora - 15000 }));
  a.equal(de(e, 'regalo').length, 0); a.equal(de(e, 'monedas').length, 1);
  a.equal(de(l.leer(trama('WebcastChatMessage', { comment: 'hola' }, { creado: ahora - 15000 })), 'comentario')[0].reciente, false);
  a.equal(de(l.leer(trama('WebcastGiftMessage', g)), 'regalo').length, 1);
});

test('palabras prohibidas en todos los idiomas', () => {
  const f = new N.Filtro(['plátano', 'liga de quito', 'банан', '香蕉', 'banana']);
  for (const t of ['Банан!', '我喜欢香蕉啊', 'I love BANANAS', 'viva la Liga de Quito', 'viva la l1ga de quito', 'сука', 'du bist ein Arschloch', '你是傻逼吗', '씨발아']) a.equal(f.sucia(t), true, t);
  for (const t of ['me gusta la liga', 'quito de la liga', 'спасибо', '你好主播', '안녕하세요', 'qué buena computadora', 'merhaba']) a.equal(f.sucia(t), false, t);
  a.equal(f.tapar('viva la Liga de Quito'), 'v••• l• L••• d• Q••••'); a.equal(f.tapar('hello friend', 'hola plátano'), '••••• ••••••'); a.equal(f.tapar('hello friend', 'hola amigo'), 'hello friend');
});
test('qué comentarios se mandan a traducir', () => {
  for (const t of ['nice play bro', 'you are ugly', 'I love your stream', 'gg bro ur cracked', 'de onde você é?', 'твой стрим лучший', '你好主播', 'muito bom', 'boa noite', 'bonjour', 'thanks for the live']) a.equal(N.extranjero(t), true, t);
  for (const t of ['hola que tal', 'jajajaja', 'jajaja qué buena', '¡Hola! ¿Qué juegas hoy?', '1', '🔥🔥', 'kkkkk', 'saludos desde ecuador ñaño', 'hola a todos', 'saludos desde Ecuador', 'eres el mejor', 'salúdame porfa', 'hola bro', 'xd', 'rrrr']) a.equal(N.extranjero(t), false, t);
});
test('la voz dice la traducción, y calla si esconde una mala palabra', () => {
  const e = { tipo: 'comentario', id: 'z', nombre: 'Ana', usuario: 'ana', texto: 'nice play', traduccion: 'buena jugada', reciente: true };
  a.equal(N.frase(e, o).texto, 'Ana dice: buena jugada'); a.equal(N.frase(e, { ...o, leerTraduccion: false }).texto, 'Ana dice: nice play'); a.equal(N.frase({ ...e, traduccion: 'eres un idiota' }, o), null);
});

test('un MP3 largo se queda en su primer medio minuto', () => {
  const cuadro = [0xff, 0xfb, 0x90, 0, ...Array(413).fill(0)], hacer = (n, antes = []) => Uint8Array.from([...antes, ...Array(n).fill(cuadro).flat()]);
  a.equal(N.recortarMp3(hacer(3000), 30).length, 1149 * 417); a.equal(N.recortarMp3(hacer(100), 30).length, 41700, 'el corto queda igual');
  a.equal(N.recortarMp3(hacer(3000, [0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 20, ...Array(20).fill(65)]), 30).length, 1149 * 417, 'sin la portada'); a.equal(N.recortarMp3(Uint8Array.from(Array(5000).fill(7)), 30), null);
});
test('lo repetido se dice una vez y quien está en silencio no suena', () => {
  let t = 0; const r = new N.Repetidos(() => t), c = (id, texto) => r.toca({ id, texto });
  a.equal(c('1', 'Hola'), false); a.equal(c('1', '  holaaa '), true); a.equal(c('1', 'otra cosa'), false); a.equal(c('2', 'hola'), false); a.equal(c('3', 'hola'), true, 'el tercero igual ya cansa');
  t = 50000; a.equal(c('1', 'hola'), true); t = 100000; a.equal(c('1', 'hola'), true, 'insistir no lo libra'); t = 161000; a.equal(c('1', 'hola'), false);
  const s = (tipo, usuario) => N.silenciado(['malo_1'], { tipo, usuario }); a.equal(s('comentario', 'Malo_1'), true); a.equal(s('regalo', 'malo_1'), false); a.equal(s('monedas', 'malo_1'), false); a.equal(s('comentario', 'bueno'), false); a.equal(N.silenciado(undefined, { tipo: 'comentario' }), false);
});
test('la libreta del live', () => {
  const l = new N.Libreta({ usuario: 'ana' }); a.equal(l.vale(), false);
  for (const e of [{ tipo: 'monedas', monedas: 30 }, { tipo: 'regalo', monedas: 30, cantidad: 1 }, { tipo: 'seguidor', id: '1' }, { tipo: 'seguidor', id: '1' }, { tipo: 'likes', cantidad: 15 }, { tipo: 'viendo', cuantos: 9 }, { tipo: 'viendo', cuantos: 4 }, { tipo: 'comentario', reciente: false }, { tipo: 'comentario' }]) l.anotar(e);
  const { monedas, seguidores, likes, pico, comentarios } = l.datos(); a.deepEqual([monedas, seguidores, likes, pico, comentarios], [30, 1, 15, 9, 1]); a.equal(l.vale(), true); a.equal('quienes' in l.datos(), false);
});
test('un regalo de antes de conectar va marcado', () => { const x = lector().leer(trama('WebcastGiftMessage', { giftId: 1, groupId: 'g', repeatCount: 2, repeatEnd: 1, giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 1 } }, { creado: ahora - 60000 })); a.equal(de(x, 'monedas')[0].viejo, true); a.equal(de(lector().leer(regalo(1, 1)), 'monedas')[0].viejo, undefined); });

test('la voz lee solo a quien se elige: seguidores, quien donó o los dos', () => {
  const l = new N.Lector(() => 1e12), m = (type, data) => l.leer(JSON.stringify({ messages: [{ type, data }] })), chat = (id, q) => m('WebcastChatMessage', { user: { userId: id, uniqueId: id }, comment: 'hola', ...(q && { userIdentity: q }) }).find(e => e.tipo === 'comentario');
  const lee = (e, quien, donaDesde) => !!N.frase(e, { ...o, quien, donaDesde });
  const nadie = chat('1', {}), sigue = chat('2', { isFollowerOfAnchor: true }), amigo = chat('3', { isMutualFollowingWithAnchor: true }), mod = chat('4', { isModeratorOfAnchor: true }), sinDato = chat('5');
  m('WebcastGiftMessage', { user: { userId: '6', uniqueId: '6' }, giftId: '1', repeatCount: 3, repeatEnd: 1, giftDetails: { giftType: 1, diamondCount: 10, giftName: 'Rose' } }); const dono = chat('6', {}); a.equal(dono.donado, 30);
  a.deepEqual([nadie, sigue, amigo, mod, sinDato, dono].map(e => lee(e, 'todos')), [true, true, true, true, true, true]);
  a.deepEqual([nadie, sigue, amigo, mod, sinDato, dono].map(e => lee(e, 'siguen')), [false, true, true, true, true, false]);
  a.deepEqual([nadie, sigue, mod, dono].map(e => lee(e, 'donan', 30)), [false, false, true, true]); a.equal(lee(dono, 'donan', 31), false);
  a.deepEqual([nadie, sigue, dono].map(e => lee(e, 'ambos', 10)), [false, true, true]);
});

test('el bot contesta solo, sin repetirse y sin tropezar con tildes ni mayúsculas', () => {
  let t = 0; const b = new N.Bot(() => t), c = { contesta: true, respuestas: [{ cuando: 'edad, cuantos años', dice: '{nombre}, tengo 25.' }, { cuando: '', dice: 'nunca' }, { cuando: 'país', dice: 'De Perú.' }] }, di = (texto, mas = {}) => b.oir({ tipo: 'comentario', id: '1', texto, ...mas }, c, 'Ana').dice;
  a.equal(di('¿Qué EDAD tienes?'), 'Ana, tengo 25.'); a.equal(di('edad?'), '', 'no lo dice otra vez enseguida'); t = 31000; a.equal(di('CUÁNTOS AÑOS tienes'), 'Ana, tengo 25.');
  a.equal(di('navedades'), '', 'solo palabras enteras'); a.equal(di('de qué pais eres'), 'De Perú.'); a.equal(di('hola'), ''); t = 99000; a.equal(di('edad', { reciente: false }), '', 'lo viejo no');
  a.equal(b.oir({ tipo: 'comentario', id: '1', texto: 'edad' }, c, null).dice, 'tengo 25.'); t = 199000; a.equal(b.oir({ tipo: 'comentario', id: '1', texto: 'mierda de edad' }, c, 'Ana', new N.Filtro()).dice, '', 'a los insultos no contesta');
  a.equal(b.oir({ tipo: 'comentario', id: '1', texto: 'edad' }, { ...c, contesta: false }, 'Ana').dice, '');
});
test('los recordatorios se turnan cada tantos minutos', () => {
  let t = 0; const b = new N.Bot(() => t), c = { avisos: ['Uno', ' ', 'Dos'], cada: 5 }; a.equal(b.recordar(c), ''); t = 299000; a.equal(b.recordar(c), ''); t = 300000; a.equal(b.recordar(c), 'Uno'); a.equal(b.recordar(c), ''); t = 600000; a.equal(b.recordar(c), 'Dos'); t = 900000; a.equal(b.recordar(c), 'Uno');
  t = 5e6; a.equal(b.recordar({ ...c, recuerda: false }), ''); a.equal(b.recordar(c), '', 'al encenderlo espera su rato');
});
test('el sorteo: cada quien entra una vez, gana alguien al azar y no se repite', () => {
  let z = .99; const b = new N.Bot(() => 0, () => z), entra = (id, texto, mas) => b.oir({ tipo: 'comentario', id, usuario: 'u' + id, nombre: 'N ' + id, texto, ...mas }); a.match(b.abrirSorteo('Yo', true), /«Yo»/);
  a.equal(entra('1', 'yo').callar, true); entra('1', 'YO!!'); a.equal(entra('2', 'yo quiero ganar').callar, false); entra('3', 'yo', { sigue: false }); entra('4', 'yoyo'); entra('5', 'yo', { sigue: true }); a.equal(b.letrero(), 'Sorteo: escribe «Yo». Van 3');
  a.deepEqual({ ...b.sacar() }, { nombre: 'N 5', usuario: 'u5' }); entra('9', 'yo'); a.equal(b.sorteo.gente.size, 3, 'ya cerró'); z = 0; a.equal(b.sacar().usuario, 'u1'); a.equal(b.sacar().usuario, 'u2'); a.equal(b.sacar(), null);
});
test('la votación: un voto por persona, el último vale, y dice quién ganó', () => {
  let t = 0; const b = new N.Bot(() => ++t), vota = (id, texto) => b.oir({ tipo: 'comentario', id, texto }).callar; a.equal(b.abrirVoto('¿Qué jugamos?', ['Solo']), '');
  a.equal(b.abrirVoto('¿Qué jugamos?', ['Free Fire', 'Roblox', ' ', 'Minecraft']), 'Votación. ¿Qué jugamos? Escribe A para Free Fire, B para Roblox o C para Minecraft.');
  for (const [id, x, si] of [['1', 'A', true], ['2', 'voto a la b', true], ['3', 'voto por Roblox', true], ['4', 'free fire!', true], ['1', 'B!', true], ['5', 'd', false], ['6', '2', false], ['7', 'a ver', false], ['9', 'ab', false]]) a.equal(vota(id, x), si, x);
  a.deepEqual([...b.cuentas()], [1, 3, 0]); a.equal(b.letrero(), 'A Free Fire: 1   B Roblox: 3   C Minecraft: 0'); a.equal(b.cerrarVoto(), 'Ganó Roblox, con 3 de 4 votos.'); a.equal(vota('8', 'a'), false);
  b.abrirVoto('', ['A', 'B']); a.match(b.cerrarVoto(), /Nadie votó/); b.abrirVoto('', ['A', 'B']); vota('1', 'a'); vota('2', 'b'); a.equal(b.cerrarVoto(), 'Empate entre A y B, con 1 voto cada uno.');
});
test('lo que contó el servidor se suma sin repetir a nadie', () => {
  let t = 10; const casa = new N.Bot(() => t), fuera = new N.Bot(() => t), c = (b, id, texto) => b.oir({ tipo: 'comentario', id, usuario: id, nombre: id, texto }); casa.abrirSorteo('yo'); casa.abrirVoto('', ['A', 'B']);
  c(casa, 'ana', 'yo'); c(casa, 'ana', 'a'); fuera.seguir(JSON.parse(JSON.stringify(casa.abierto()))); t = 20; c(fuera, 'ana', 'yo'); c(fuera, 'leo', 'yo'); c(fuera, 'ana', 'B'); c(fuera, 'leo', 'b'); fuera.seguir(casa.abierto()); a.equal(fuera.sorteo.gente.size, 2, 'repetir el aviso no borra la cuenta');
  const d = JSON.parse(JSON.stringify(fuera.datos())); casa.mezclar(d); casa.mezclar(d); a.equal(casa.sorteo.gente.size, 2); a.deepEqual([...casa.cuentas()], [0, 2]);
  const otra = new N.Bot(); otra.cargar(JSON.parse(JSON.stringify(casa.datos()))); a.deepEqual([...otra.cuentas()], [0, 2]); casa.sacar(); fuera.seguir(casa.abierto()); a.equal(fuera.sorteo, null);
  a.deepEqual(JSON.parse(JSON.stringify(N.Bot.limpio({ respuestas: [{ cuando: 'x'.repeat(99), dice: 5 }, null], avisos: 'no', cada: 999 }))), { contesta: true, respuestas: [{ cuando: 'x'.repeat(80), dice: '5' }, { cuando: '', dice: '' }], recuerda: true, avisos: [], cada: 60 });
});
