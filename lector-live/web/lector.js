/* El lector para iPhone y computadora: entra al live, muestra el chat, lo lee y lanza las alertas. */
(() => {
'use strict';
const SERVIDOR = 'https://mqkhkywzedvcnlgbdlou.supabase.co', PUBLICA = 'sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w';
const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
const { bandera, nombrePais, pais: paisDe, Clasificacion } = Juegos.util;
/** nodo('p.nota', { onclick }, 'texto', otroNodo): el texto entra siempre como texto, nunca como HTML. */
function nodo(que, props = {}, ...hijos) {
  const [etq, ...clases] = que.split('.'), n = document.createElement(etq); n.className = clases.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on') || k in n) n[k] = v; else n.setAttribute(k, v);
  n.append(...hijos.filter(h => h != null && h !== false)); return n;
}
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
/** El plazo de una petición: sin él, una señal mala deja la pantalla esperando para siempre. */
const plazo = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const guardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// ---------- Ajustes ----------
const DE_FABRICA = {
  usuario: '', voz: { si: true, nombre: '', velocidad: 1.1, pausa: 0, tono: 1, suavidad: 0, efecto: '', volumen: 1, comentarios: true, regalos: true, gracias: true, seguidores: true, entradas: false, nombres: 'completo', letras: 4, filtrar: true, palabras: [], enTodos: true, variantes: {}, leerTraduccion: true, traducir: false, idiomas: [], repetidos: true, quien: 'todos', donaDesde: 1, regaloDesde: 1, silenciados: [] },
  alertas: { si: true, unaVoz: true, maximo: 15, volumen: .85, desde: 1, personajes: ['animador', 'chispa', 'primo'], seguidor: true, compartir: false, likes: false, cambios: {} },
  ruletas: [{ nombre: 'Mi ruleta', opciones: ['Saludo', 'Canción', 'Reto', 'Baile', 'Pregunta', 'Otra vez'] }], ruleta: 0, notas: [], letra: 16, meta: null, repartida: 0, deFondo: false, avisos: false, avisosChat: false, forma: 'cinta', bot: { contesta: true, respuestas: [], recuerda: true, avisos: [], cada: 10 }, musica: { lista: [], actual: 0, volumen: .35, bajar: true, yt: '', ytAbierto: false },
};
const g = leer('doxeombl-lector', {});
const o = { ...DE_FABRICA, ...g, voz: { ...DE_FABRICA.voz, ...g.voz }, alertas: { ...DE_FABRICA.alertas, ...g.alertas }, bot: Nucleo.Bot.limpio(g.bot), musica: { ...structuredClone(DE_FABRICA.musica), ...g.musica } };
let filtro = null;
const apuntar = () => { filtro = o.voz.filtrar ? new Nucleo.Filtro([...o.voz.palabras, ...(o.voz.enTodos ? o.voz.palabras.flatMap(p => o.voz.variantes[p] || []) : [])]) : null; if (!guardar('doxeombl-lector', o)) decir('No queda sitio en el navegador para guardar esto. Prueba con una foto más pequeña.'); };
const opVoz = () => ({ ...o.voz, filtro });

// Los audios propios van aparte: pesan demasiado para los ajustes.
const baul = (modo, f) => new Promise((si, no) => {
  const a = indexedDB.open('doxeombl', 1); a.onupgradeneeded = () => a.result.createObjectStore('audios'); a.onerror = () => no(a.error);
  a.onsuccess = () => { const t = a.result.transaction('audios', modo), p = f(t.objectStore('audios')); t.oncomplete = () => { si(p.result); a.result.close(); }; t.onerror = t.onabort = () => { no(t.error); a.result.close(); }; };
});

// ---------- Cuenta ----------
class Falla extends Error { constructor(m, definitivo) { super(m); this.definitivo = definitivo; } }
const cuenta = {
  s: leer('doxeombl-sesion', null), perfil: null, renovando: null,
  async pedir(metodo, ruta, cuerpo, token) {
    let r; try { r = await fetch(SERVIDOR + ruta, { method: metodo, headers: { apikey: PUBLICA, ...(cuerpo && { 'content-type': 'application/json' }), ...(token && { authorization: 'Bearer ' + token }) }, body: cuerpo && JSON.stringify(cuerpo), signal: plazo(15000) }); }
    catch (e) { throw new Falla(e.name === 'AbortError' ? 'El internet está muy lento. Inténtalo otra vez.' : 'Sin conexión a internet.', false); }
    return { codigo: r.status, j: await r.json().catch(() => ({})) };
  },
  guardar(j) { this.s = { token: j.access_token, renovar: j.refresh_token, correo: j.user?.email || this.s?.correo, id: j.user?.id || this.s?.id }; guardar('doxeombl-sesion', this.s); },
  async entrar(correo, clave) {
    const { codigo, j } = await this.pedir('POST', '/auth/v1/token?grant_type=password', { email: correo.trim(), password: clave });
    if (codigo !== 200) throw new Falla({ invalid_credentials: 'El correo o la contraseña no son correctos.', validation_failed: 'Revisa el correo: no parece válido.', over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.' }[j.error_code] || `No se pudo entrar (${codigo}). Inténtalo de nuevo.`, true);
    this.guardar(j);
  },
  salir() { this.s = this.perfil = null; guardar('doxeombl-sesion', null); },
  async conSesion(f) {
    if (!this.s) throw new Falla('Tu sesión terminó. Vuelve a entrar.', true);
    const r = await f(this.s.token); if (r.codigo !== 401) return r;
    // El token de renovación es de un solo uso: nunca dos renovaciones a la vez.
    await (this.renovando ??= (async () => {
      const x = await this.pedir('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: this.s.renovar });
      if (x.codigo >= 400 && x.codigo <= 403) { this.salir(); throw new Falla('Tu sesión terminó. Vuelve a entrar.', true); }
      if (x.codigo !== 200) throw new Falla(`No se pudo renovar la sesión (${x.codigo}).`, false);
      this.guardar(x.j);
    })().finally(() => { this.renovando = null; }));
    return f(this.s.token);
  },
  async actualizar() {
    const r = await this.conSesion(t => this.pedir('GET', `/rest/v1/perfiles?select=estado,es_admin,nombre,acceso_hasta,config,config_version,puede_chat,puede_alertas,puede_juego,puede_ruleta,puede_musica,puede_traduccion&id=eq.${this.s.id}`, null, t));
    if (r.codigo !== 200) throw new Falla('No se pudo comprobar tu cuenta. Inténtalo de nuevo.', false);
    this.perfil = r.j[0] || { estado: 'pendiente' }; return this.perfil;
  },
  motivo() {
    const p = this.perfil; if (!p) return null;
    if (p.estado === 'bloqueado') return 'Tu cuenta está bloqueada.'; if (p.estado !== 'aprobado') return 'Tu cuenta todavía espera aprobación.';
    if (p.es_admin) return null; if (p.acceso_hasta && new Date(p.acceso_hasta) < Date.now()) return 'Tu tiempo de acceso terminó. Habla con el administrador para renovarlo.';
    return p.puede_chat === false ? 'El administrador apagó la lectura del live en tu cuenta.' : null;
  },
  puede(k) { return !this.perfil || this.perfil.es_admin || this.perfil['puede_' + k] !== false; },
  async pase(usuario) {
    const r = await this.conSesion(t => this.pedir('POST', '/functions/v1/pase', { usuario }, t)); if (r.codigo === 200) return r.j.pase;
    const m = { pendiente: ['Tu cuenta todavía espera aprobación.', 1], bloqueado: ['Tu cuenta está bloqueada.', 1], vencido: ['Tu tiempo de acceso terminó. Habla con el administrador para renovarlo.', 1], mantenimiento: ['Estamos en mantenimiento. Vuelve en un rato.', 0], euler: ['El lector del chat está fallando. Ya avisamos al administrador.', 0], sin_permiso: ['Tu cuenta no tiene permiso para leer el chat.', 1], usuario: ['Ese usuario de TikTok no es válido.', 1], sin_configurar: ['El administrador todavía no conectó el lector.', 1] }[r.j.error];
    throw new Falla(m ? m[0] : `El servidor no respondió bien (${r.codigo}).`, !!(m && m[1]));
  },
  /** Lo que resuelve la propia página: traducir y buscar palabras en otros idiomas. */
  propia(ruta, cuerpo, ms) {
    return this.conSesion(async t => { const r = await fetch(ruta, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` }, body: JSON.stringify(cuerpo), signal: plazo(ms) }); return { codigo: r.status, j: await r.json().catch(() => ({})) }; });
  },
  async admin(accion, datos) {
    const r = await this.conSesion(t => this.pedir('POST', '/functions/v1/admin', { ...datos, accion }, t)); if (r.codigo === 200) return r.j;
    throw new Falla(r.j.mensaje || (r.j.error === 'no_admin' ? 'Esta cuenta no es de administrador.' : `El servidor no respondió bien (${r.codigo}).`), r.codigo === 403);
  },
  /** Se puede leer sin sesión: si todo está cerrado, la página tiene que poder decirlo. */
  async servicio() { const r = await this.pedir('GET', '/rest/v1/servicio?select=mantenimiento,mensaje,caido'); return r.codigo === 200 ? r.j[0] || null : null; },
};
/** A quién le lee la voz, con los nombres que usa la app de Android. */
const A_QUIEN = { todos: 'TODOS', siguen: 'SEGUIDORES', donan: 'DONARON', ambos: 'AMBOS' }, enMonedas = n => Math.max(1, Math.min(1e6, Math.round(n) || 1));
/** Lo contrario de importar(): lo que el administrador reparte desde aquí. Android ignora lo que falte. */
function exportar() {
  const v = o.voz, a = o.alertas, cambios = {};
  for (const [k, c] of Object.entries(a.cambios)) if (c.apagada || c.callada || c.mensaje || c.titulo || c.linea) cambios[k] = { ...(c.apagada && { activa: false }), ...(c.callada && { callada: true }), ...(c.mensaje && { mensaje: c.mensaje }), ...(c.titulo && { titulo: c.titulo }), ...(c.linea && { linea: c.linea }) };
  return {
    vozActiva: v.si, saltarRepetidos: v.repetidos, aQuien: A_QUIEN[v.quien], donaDesde: v.donaDesde, regaloDesde: v.regaloDesde, comentarios: v.comentarios, regalos: v.regalos, agradecer: v.gracias, seguidores: v.seguidores, entradas: v.entradas, filtrar: v.filtrar, velocidad: v.velocidad, pausa: v.pausa, tono: v.tono, suavidad: v.suavidad, efecto: v.efecto, volumen: v.volumen, letras: v.letras,
    modoNombre: { completo: 'COMPLETO', corto: 'PRIMERAS_LETRAS', nada: 'SIN_NOMBRE' }[v.nombres], palabras: v.palabras.join('\n'), enTodos: v.enTodos, variantes: JSON.stringify(v.variantes), traducir: v.traducir, leerTraduccion: v.leerTraduccion, idiomas: v.idiomas.join(','), ruletas: JSON.stringify(o.ruletas.map(r => ({ n: r.nombre, o: r.opciones }))),
    alertas: { activas: a.si, unaVoz: a.unaVoz, maximo: a.maximo, volumen: a.volumen, desde: a.desde, personajes: a.personajes.map(p => p.toUpperCase()), momentos: ['seguidor', 'compartir', 'likes'].filter(m => a[m]).map(m => m.toUpperCase()), cambios },
  };
}
/** Lo que reparte el administrador: los mismos nombres que usa la app de Android. */
function importar(c) {
  const v = o.voz, si = (k, d) => { if (typeof c[k] === 'boolean') v[d] = c[k]; };
  for (const [k, d] of [['vozActiva', 'si'], ['saltarRepetidos', 'repetidos'], ['comentarios', 'comentarios'], ['regalos', 'regalos'], ['agradecer', 'gracias'], ['seguidores', 'seguidores'], ['entradas', 'entradas'], ['filtrar', 'filtrar'], ['enTodos', 'enTodos'], ['traducir', 'traducir'], ['leerTraduccion', 'leerTraduccion']]) si(k, d);
  v.quien = Object.keys(A_QUIEN).find(k => A_QUIEN[k] === c.aQuien) || v.quien; for (const k of ['donaDesde', 'regaloDesde']) if (Number.isFinite(c[k])) v[k] = enMonedas(c[k]);
  if (Number.isFinite(c.pausa)) v.pausa = Math.max(0, Math.min(15, Math.round(c.pausa)));
  if (Number.isFinite(c.tono)) v.tono = Math.max(.6, Math.min(1.7, c.tono)); if (EFECTOS.some(e => e[0] === c.efecto)) v.efecto = c.efecto; if (Number.isFinite(c.suavidad)) v.suavidad = Math.max(0, Math.min(1, c.suavidad));
  if (Number.isFinite(c.velocidad)) v.velocidad = c.velocidad; if (Number.isFinite(c.volumen)) v.volumen = c.volumen; if (Number.isFinite(c.letras)) v.letras = c.letras;
  v.nombres = { COMPLETO: 'completo', PRIMERAS_LETRAS: 'corto', SIN_NOMBRE: 'nada' }[c.modoNombre] || v.nombres;
  if (typeof c.idiomas === 'string') v.idiomas = c.idiomas.split(',').filter(k => Nucleo.IDIOMAS[k]);
  try { for (const [k, l] of Object.entries(JSON.parse(c.variantes || '{}'))) if (Array.isArray(l)) v.variantes[k] = l.map(String); } catch { /* lo repartido no trae variantes */ }
  if (typeof c.palabras === 'string') v.palabras = c.palabras.split('\n').filter(Boolean);
  const r = typeof c.ruletas === 'string' ? (() => { try { return JSON.parse(c.ruletas); } catch { return null; } })() : null;
  if (Array.isArray(r) && r.length) { o.ruletas = r.map(x => ({ nombre: String(x.n), opciones: (x.o || []).map(String) })); o.ruleta = 0; }
  const a = c.alertas; if (!a) return;
  if (typeof a.activas === 'boolean') o.alertas.si = a.activas; if (typeof a.unaVoz === 'boolean') o.alertas.unaVoz = a.unaVoz; if (Number.isFinite(a.volumen)) o.alertas.volumen = a.volumen; if (Number.isFinite(a.desde)) o.alertas.desde = a.desde;
  if (Number.isFinite(a.maximo)) o.alertas.maximo = a.maximo ? Math.max(5, Math.min(30, a.maximo)) : 30;
  if (Array.isArray(a.personajes)) o.alertas.personajes = a.personajes.map(p => String(p).toLowerCase()).filter(p => PERSONAJES[p]);
  if (Array.isArray(a.momentos)) for (const m of ['seguidor', 'compartir', 'likes']) o.alertas[m] = a.momentos.includes(m.toUpperCase());
  for (const [k, x] of Object.entries(a.cambios || {})) o.alertas.cambios[k] = { ...o.alertas.cambios[k], apagada: x.activa === false, callada: !!x.callada, mensaje: String(x.mensaje || '').slice(0, 200), titulo: String(x.titulo || '').slice(0, 60), linea: String(x.linea || '').slice(0, 100) };
}

/** La configuración de una persona en un archivo, para llevarla a otro teléfono, también a un Android. Sin contraseñas, audios ni fotos. */
function exportarMio() {
  return JSON.stringify({ ...exportar(), doxeombl: 1, personal: { usuario: o.usuario, silenciados: o.voz.silenciados, meta: o.meta, bot: o.bot, notas: o.notas.filter(n => n.texto && !n.foto).map(n => ({ id: n.id, t: n.texto, i: '', f: n.flota, c: n.color, l: n.letra })) } }, null, 1);
}
/** False si el archivo no es de DoxeoMbl. Lo que traiga cambia lo de aquí; los audios, las fotos y las notas de este teléfono se quedan. */
function importarMio(texto) {
  let j; try { j = JSON.parse(texto); } catch { return false; } if (!j || typeof j !== 'object' || !(j.doxeombl > 0)) return false;
  importar(j); const p = j.personal || {}, num = (v, a, b, d) => Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
  if (typeof p.usuario === 'string' && p.usuario.trim()) o.usuario = p.usuario.trim().replace(/^@/, '').slice(0, 40);
  if (Array.isArray(p.silenciados)) for (const x of p.silenciados) silencio.anotar(x); if (p.meta && METAS[p.meta.que] && p.meta.cuanto > 0) o.meta = { que: p.meta.que, cuanto: num(p.meta.cuanto, 1, 1e8, 100) | 0 };
  if (p.bot) o.bot = Nucleo.Bot.limpio(p.bot);
  if (Array.isArray(p.notas)) o.notas.unshift(...p.notas.filter(n => n && typeof n.t === 'string' && n.t.trim() && !o.notas.some(x => x.texto === n.t)).slice(0, 50).map((n, i) => ({ id: Date.now().toString(36) + i, texto: n.t.slice(0, 300), foto: '', color: num(n.c, 0, 5, 1) | 0, letra: num(n.l, 14, 60, 24), flota: n.f === true })));
  apuntar(); mandos(); $('#conectar').usuario.value = o.usuario; return true;
}

// ---------- Voz ----------
/** Los mismos que en Android: nombre, tono, suavidad y efecto. */
const ESTILOS = [['Normal', 1, 0, ''], ['Suave', .95, 1, ''], ['Gruesa', .8, 0, ''], ['Gigante', .65, 0, ''], ['Monstruo', .72, 0, 'monstruo'], ['Aguda', 1.25, 0, ''], ['Ardilla', 1.6, 0, ''], ['Robot', 1, 0, 'robot'], ['Eco', 1, 0, 'eco'], ['Radio', 1, 0, 'radio']], EFECTOS = [['', 'Ninguno'], ['robot', 'Robot'], ['monstruo', 'Monstruo'], ['eco', 'Eco'], ['radio', 'Radio']];
const comoTono = t => t < .75 ? 'Muy gruesa' : t < .96 ? 'Gruesa' : t <= 1.04 ? 'Normal' : t < 1.4 ? 'Aguda' : 'Muy aguda';
const PERSONAJES = { animador: 'Animador', chispa: 'Chispa', primo: 'El primo' };
const voces = () => (window.speechSynthesis?.getVoices() || []).filter(v => /^es/i.test(v.lang)).sort((a, b) => /MX|US|419/.test(b.lang) - /MX|US|419/.test(a.lang) || a.name.localeCompare(b.name));
/** Muchas voces del teléfono casi no cambian de tono: los estilos los dice la voz de la app, hecha aparte en obrero.js. */
const propia = {
  obrero: null, n: 0, faltan: new Map(),
  pedir(texto) {
    if (!this.obrero) { this.obrero = new Worker('motor/obrero.js'); this.obrero.onmessage = ({ data }) => { this.faltan.get(data.n)?.(data.s || null); this.faltan.delete(data.n); }; this.obrero.onerror = () => { for (const f of this.faltan.values()) f(null); this.faltan.clear(); this.obrero = null; }; }
    const n = ++this.n, { tono, suavidad, efecto, velocidad } = o.voz; return new Promise(r => { this.faltan.set(n, r); setTimeout(() => { if (this.faltan.delete(n)) r(null); }, 12000); this.obrero.postMessage({ n, texto, velocidad, timbre: { tono, suavidad, efecto } }); });
  },
};
let hablando = null, tanda = 0;
async function hablar(texto) {
  if (!o.voz.si || !texto) return; const { tono, suavidad, efecto, volumen } = o.voz, mia = tanda;
  if (tono !== 1 || suavidad || efecto) { let s = null; try { s = await propia.pedir(texto); } catch { /* este navegador no puede */ } if (tanda !== mia) return; if (s?.length && await Sonar.decir(s, 16000, volumen)) return; }
  return new Promise(fin => {
    if (!window.speechSynthesis) return fin();
    const u = hablando = new SpeechSynthesisUtterance(texto), v = voces().find(x => x.voiceURI === o.voz.nombre) || voces()[0];
    if (v) u.voice = v; u.lang = v?.lang || 'es-MX'; u.rate = o.voz.velocidad; u.pitch = Math.max(.3, Math.min(1.8, 1 + (o.voz.tono - 1) * 1.5)); u.volume = o.voz.volumen * (1 - .3 * o.voz.suavidad);
    // Safari a veces no avisa de que terminó: la cola no puede quedarse esperando.
    const t = setTimeout(() => { speechSynthesis.cancel(); fin(); }, 4000 + texto.length * 130 / o.voz.velocidad);
    u.onend = u.onerror = () => { clearTimeout(t); fin(); }; if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u);
  });
}
/** Mientras se habla, la música baja y el locutor del juego se calla. */
function baja(si) { musica.baja(si); if (!$('#escena').hidden) $('#escena iframe').contentWindow?.postMessage(si ? 'doxeombl-habla' : 'doxeombl-calla', location.origin); }
/** Una cosa a la vez: los regalos pasan delante y los comentarios viejos se descartan. */
const cola = {
  lista: [], ocupada: false, libre: 0, reloj: 0,
  poner(x) {
    if (x.urgente) { const i = this.lista.findIndex(y => !y.urgente); this.lista.splice(i < 0 ? this.lista.length : i, 0, x); } else this.lista.push(x);
    while (this.lista.filter(y => !y.urgente).length > (o.voz.pausa ? 2 : 4)) this.lista.splice(this.lista.findIndex(y => !y.urgente), 1);
    if (this.lista.length > 14) this.lista.splice(8, 1);
    this.seguir();
  },
  async seguir() {
    // En la pausa entre comentarios solo pasan los regalos, y la música vuelve a su volumen.
    const toca = () => this.lista.length && (this.lista[0].urgente || Date.now() >= this.libre); if (this.ocupada) return;
    if (toca()) { this.ocupada = true; baja(true); while (toca()) { const x = this.lista.shift(); try { await x.hacer(); } catch { /* que una falla no calle al resto */ } this.libre = Date.now() + o.voz.pausa * 1000; } this.ocupada = false; baja(false); }
    clearTimeout(this.reloj); if (this.lista.length) this.reloj = setTimeout(() => this.seguir(), Math.max(20, this.libre - Date.now()));
  },
  callar() { this.lista.length = 0; tanda++; Sonar.callar(); window.speechSynthesis?.cancel(); },
};

// ---------- Alertas ----------
const escenario = new Escenario($('#alertero')); let likes = 0;
const al = l => l[Math.random() * l.length | 0];
/** Con `frases` en null la alerta sale y suena, pero sin voz. */
function alerta(clave, escena, sonido, nombre, detalle, hablado, frases, grande, prueba) {
  let c = o.alertas.cambios[clave] || {}; if (c.apagada) return false; if (!frases) { frases = []; c = { ...c, mensaje: '' }; }
  const mias = frases.filter(([a]) => o.alertas.personajes.includes(a.split('_')[0])), dicha = c.audio || c.mensaje ? null : mias.length ? al(mias) : null;
  const pone = (t, n) => (t || '').replaceAll('{nombre}', n).replaceAll('{regalo}', detalle.replace(/^te regaló /, '')).trim(), propio = pone(c.mensaje, nombre), visto = filtro ? filtro.tapar(nombre) : nombre;
  // Con textos propios la voz dice lo mismo que se lee en la pantalla.
  const titulo = pone(c.titulo, visto) || visto, linea = pone(c.linea, visto) || detalle; if ((hablado || (frases.length && ['compartir', 'likes'].includes(clave))) && (c.titulo || c.linea)) { const dice = filtro?.sucia(nombre) ? 'alguien' : nombre; hablado = `${pone(c.titulo, dice) || dice} ${pone(c.linea, dice) || detalle}.`; }
  // Una sola voz: o lee quién donó y qué, o suena la frase grabada. Las dos juntas repetían el regalo.
  const una = o.alertas.unaVoz && o.voz.si && !!hablado, suena = una ? null : dicha, lee = o.alertas.unaVoz && (c.mensaje || '').includes('{nombre}') ? '' : hablado;
  cola.poner({ urgente: true, hacer: async () => {
    // Con un juego abierto solo se oye: él ya dibuja el regalo.
    const dibuja = $('#escena').hidden, espera = new Promise(r => setTimeout(r, dibuja ? 1900 : 0));
    if (dibuja) escenario.caja.classList.toggle('chica', !prueba && document.body.dataset.pagina !== 'live' && innerWidth < 980), escenario.mostrar({ escena, nombre: titulo, detalle: linea, dicho: dicha?.[1] || propio, grande });
    if (c.audio) { try { const b = await baul('readonly', s => s.get(clave)); const u = URL.createObjectURL(b); await Sonar.tocar(u, o.alertas.volumen, o.alertas.maximo); URL.revokeObjectURL(u); } catch { /* se borró */ } }
    else { const s = c.callada ? null : Sonar.tocar(`son/${sonido}.mp3`, o.alertas.volumen * (una ? .45 : .8), 6); if (suena || una) await new Promise(r => setTimeout(r, 450)); if (suena) await Sonar.tocar(`voz/${suena[0]}.mp3`, o.alertas.volumen, o.alertas.maximo); else if (!una) await s; }
    await Promise.all([hablar([lee, propio].filter(Boolean).join(' ')), espera]); if (dibuja) escenario.ocultar();
  } });
  return true;
}
function alertaDe(e) {
  if (!o.alertas.si || !cuenta.puede('alertas')) return false;
  const q = o.voz.nombres === 'nada' ? 'Alguien' : Nucleo.nombreLimpio(e.nombre || '', e.usuario), cx = x => ESCENAS.find(s => s.clave === x);
  if (e.tipo === 'regalo') {
    if (e.monedas < o.alertas.desde) return false; const s = Nucleo.escena(e.regalo, e.monedas), mega = e.monedas >= 1000, que = `te regaló ${Nucleo.regalo(e.regalo, e.cantidad)}`;
    return alerta(s.clave, s, mega ? 'epico' : s.sonido, q, que, Nucleo.frase(e, { ...opVoz(), gracias: o.voz.gracias && o.voz.regalos && o.alertas.unaVoz && !o.alertas.cambios[s.clave]?.mensaje })?.texto || '', e.monedas < o.voz.regaloDesde ? null : [...s.frases, ...(e.cantidad >= 10 ? MOMENTOS.combo : []), ...(mega ? MOMENTOS.mega : [])], mega);
  }
  if (e.tipo === 'seguidor') return o.alertas.seguidor && alerta('seguidor', cx('confeti'), 'aviso', q, 'empezó a seguirte', Nucleo.frase(e, opVoz())?.texto || '', MOMENTOS.seguidor);
  if (e.tipo === 'compartido') return o.alertas.compartir && alerta('compartir', cx('nave'), 'nave', q, 'compartió tu live', '', MOMENTOS.compartir);
  if (e.tipo === 'likes') { const a = Math.floor(likes / 1000); likes += e.cantidad; const b = Math.floor(likes / 1000); return b > a && o.alertas.likes && alerta('likes', cx('corazon'), 'latido', '¡Gracias!', `${b * 1000} likes`, '', MOMENTOS.likes); }
  return false;
}

// ---------- Live ----------
let clasif = new Clasificacion(), vista = 'chat', demo = 0; const canal = (() => { try { return new BroadcastChannel('doxeombl'); } catch { return null; } })();
const conexion = new Nucleo.Conexion({ pase: u => cuenta.pase(u), alEstado, alEvento });
const fotoSegura = f => /^https:\/\//.test(f || '') ? f : null;
/** El live es el mismo de antes: los regalos viejos que TikTok repite al conectar ya están contados. */
let continua = false;
/** Lo que llega se escribe junto, una vez por cuadro: con el chat muy rápido la pantalla sigue suave. */
const escrito = {
  cola: [], reloj: 0, pegado: true, sin: 0,
  poner(n) { this.cola.push(n); if (this.cola.length > 150) this.cola.shift(); this.reloj ||= document.hidden ? setTimeout(() => this.vaciar(), 250) : requestAnimationFrame(() => this.vaciar()); },
  vaciar() {
    this.reloj = 0; const c = $('#chat'), l = this.cola; if (!l.length) return; this.cola = []; if (l.length < 6) for (const n of l) n.classList.add('nuevo');
    c.append(...l); while (c.childElementCount > 150) c.firstElementChild.remove(); document.body.classList.add('con-chat');
    if (this.pegado) this.abajo(); else { this.sin += l.length; this.boton(); } if (flota.chat) flota.chat.pintar();
  },
  limpiar() { this.cola = []; $('#chat').replaceChildren(); document.body.classList.remove('con-chat'); this.pegado = true; this.abajo(); },
  abajo() { const c = $('#chat'); this.sin = 0; this.pegado = true; c.scrollTop = c.scrollHeight; this.boton(); },
  boton() { const b = $('#bajar'); b.hidden = !this.sin || vista !== 'chat'; if (this.sin) b.textContent = `${this.sin} ${this.sin === 1 ? 'nuevo' : 'nuevos'}, bajar`; },
};
$('#chat').addEventListener('scroll', e => { const c = e.target; if (!c.clientHeight) return; escrito.pegado = c.scrollHeight - c.scrollTop - c.clientHeight < 60; if (escrito.pegado && escrito.sin) { escrito.sin = 0; escrito.boton(); } }, { passive: true });
$('#bajar').onclick = () => escrito.abajo();
function renglon(e, clase, ...dentro) {
  const quien = filtro ? filtro.tapar(e.nombre) : e.nombre, p = clasif.gente.get(e.id)?.pais;
  escrito.poner(nodo('p.' + clase, e.tipo === 'comentario' && e.usuario ? { 'data-u': e.usuario.toLowerCase() } : {}, nodo(e.tipo === 'comentario' && e.usuario ? 'button.quien' : 'b', {}, p && !/[\u{1F1E6}-\u{1F1FF}]/u.test(quien) ? bandera(p) + ' ' : '', quien), ' ', ...dentro.filter(Boolean)));
}
// ---------- Silenciar, meta y resumen ----------
const silencio = {
  anotar(u) { const x = String(u || '').trim().replace(/^@/, '').toLowerCase(); if (!/^[a-z0-9._]{2,30}$/.test(x)) return ''; if (!o.voz.silenciados.includes(x)) o.voz.silenciados = [x, ...o.voz.silenciados].slice(0, 200); return x; },
  /** El servidor también tiene que saberlo: él es quien lee mientras juegas. */
  cambio() { apuntar(); avisos.aqui(); if (ventana.direccion) ventana.preparar(); },
  preguntar(usuario, nombre) {
    abrirHoja(nombre, nodo('p.nota', {}, `@${usuario}. Si silencias a esta persona, no sale en tu chat ni la lee la voz. Sus regalos siguen contando.`), nodo('div.par', {}, boton('Silenciar', () => { this.anotar(usuario); this.cambio(); $$('#chat [data-u]').forEach(p => { if (p.dataset.u === usuario) p.remove(); }); hoja.close(); apunte(`@${usuario} está en silencio. Para quitarlo, ve a Ajustes.`); if (document.body.dataset.pagina === 'ajustes') ir('ajustes'); }), boton('Cancelar', () => hoja.close())));
  },
  panel() {
    const lista = nodo('ul.opciones'), falla = nodo('p.falla', { role: 'alert' }), c = nodo('input', { placeholder: 'usuario', autocapitalize: 'none', spellcheck: false, maxLength: 31, 'aria-label': 'Usuario de TikTok que quieres silenciar' });
    const pintar = () => lista.replaceChildren(...o.voz.silenciados.map(u => nodo('li', {}, `@${u}`, nodo('button', { type: 'button', 'aria-label': `Quitar el silencio a ${u}`, onclick: () => { o.voz.silenciados = o.voz.silenciados.filter(x => x !== u); this.cambio(); pintar(); } }, '✕')))); pintar();
    return [nodo('h2', {}, 'Personas en silencio'), nodo('p.nota', {}, 'Toca un nombre en el chat para silenciarlo, o escribe aquí su usuario. No lo verás ni lo oirás; sus regalos siguen contando.'),
      nodo('form.fila', { onsubmit: e => { e.preventDefault(); const bien = this.anotar(c.value); falla.textContent = bien ? '' : 'Escribe su usuario de TikTok, sin espacios.'; if (bien) { c.value = ''; this.cambio(); pintar(); } } }, c, nodo('button.boton', {}, 'Silenciar')), falla, lista];
  },
};
$('#chat').addEventListener('click', e => { const b = e.target.closest('button.quien'); if (b) silencio.preguntar(b.closest('[data-u]').dataset.u, b.textContent); });

const METAS = { monedas: 'monedas', seguidores: 'seguidores nuevos', likes: 'likes' }, miles = n => Math.round(n).toLocaleString('es'), cifra = n => n < 10000 ? miles(n) : n < 1e6 ? `${miles(n / 1000)} mil` : `${(n / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} M`;
let libreta = new Nucleo.Libreta(); const repetidos = new Nucleo.Repetidos();
const meta = {
  texto() { const m = o.meta, va = libreta[m.que]; return va >= m.cuanto ? `¡Meta cumplida! ${miles(va)} ${METAS[m.que]}` : `${miles(va)} de ${miles(m.cuanto)} ${METAS[m.que]}`; },
  barra() { const m = o.meta; return [nodo('i', { style: `width:${Math.min(100, libreta[m.que] / m.cuanto * 100)}%` }), nodo('span', {}, this.texto())]; },
  pintar() {
    for (const x of $$('#tira [data-c]')) { const t = cifra(libreta[x.dataset.c]); if (x.textContent !== t) x.textContent = t; }
    const b = $('#meta'); b.classList.toggle('vacia', !o.meta); b.replaceChildren(...(o.meta ? this.barra() : ['Poner meta'])); b.setAttribute('aria-label', o.meta ? `Meta: ${this.texto()}. Toca para cambiarla.` : 'Poner una meta');
    if (flota.meta) { if (o.meta) $('.meta', flota.meta).replaceChildren(...this.barra()); else flotarMeta(); }
  },
  /** Se celebra una vez por meta; si la cambias, vuelve a contar para la nueva. */
  mirar() {
    if (this.espera) return; this.espera = setTimeout(() => { this.espera = 0; this.pintar(); }, 250); const m = o.meta; if (!m || libreta[m.que] < m.cuanto) return; const cual = `${m.que}${m.cuanto}`; if (libreta.cumplida === cual) return; libreta.cumplida = cual;
    const dice = `¡Meta cumplida! Llegamos a ${miles(m.cuanto)} ${METAS[m.que]}. ¡Gracias a todos!`; apunte(dice);
    if (!(o.alertas.si && cuenta.puede('alertas') && alerta('meta', ESCENAS.find(s => s.clave === 'trofeo'), 'epico', '¡Meta cumplida!', `${miles(m.cuanto)} ${METAS[m.que]}`, dice, [], true)) && o.voz.si) cola.poner({ urgente: true, hacer: () => hablar(dice) });
  },
  editar() {
    let que = o.meta?.que || 'monedas'; const n = nodo('input', { type: 'number', inputMode: 'numeric', min: 1, max: 1e8, value: o.meta?.cuanto || 500 }), pon = m => { o.meta = m; apuntar(); hoja.close(); this.pintar(); this.mirar(); };
    abrirHoja('Meta del live', nodo('p.nota', {}, 'Cuenta desde que empieza tu live. Al llegar, la app lo celebra en voz alta.'), elegir('Qué cuenta', [['monedas', 'Monedas'], ['seguidores', 'Seguidores'], ['likes', 'Likes']], que, k => { que = k; }), nodo('label.campo', {}, 'A cuánto quieres llegar', n),
      nodo('div.par', {}, boton('Guardar', () => pon({ que, cuanto: Math.max(1, Math.min(1e8, Math.round(+n.value) || 1)) }), false), o.meta ? boton('Quitar', () => pon(null)) : boton('Cancelar', () => hoja.close())));
  },
};
$('#meta').onclick = () => meta.editar();

/** Los diez últimos lives. Pesan menos que una foto pequeña. */
const lives = {
  lista: leer('doxeombl-lives', []),
  guardar() {
    if (!libreta.usuario || !libreta.vale()) return; const d = { ...libreta.datos() }, m = new Map(); for (const p of [...(this.lista.find(x => x.inicio === d.inicio)?.mejores || []), ...clasif.personas(3).map(p => ({ nombre: Nucleo.nombreLimpio(p.nombre), monedas: p.monedas }))]) m.set(p.nombre, Math.max(m.get(p.nombre) || 0, p.monedas));
    d.mejores = [...m].map(([nombre, monedas]) => ({ nombre, monedas })).sort((a, b) => b.monedas - a.monedas).slice(0, 3);
    this.lista = [d, ...this.lista.filter(x => x.inicio !== d.inicio)].slice(0, 10); guardar('doxeombl-lives', this.lista);
  },
  dura(d) { const m = Math.max(1, Math.round((d.fin - d.inicio) / 60000)); return m < 60 ? `${m} min` : `${m / 60 | 0} h ${m % 60} min`; },
  datos(d) { return [[miles(d.monedas), 'monedas'], [miles(d.seguidores), 'seguidores nuevos'], [miles(d.likes), 'likes'], [miles(d.comentarios), 'comentarios'], [miles(d.pico), 'viendo a la vez'], [this.dura(d), 'de live']]; },
  escrito(d) { return [`Mi live en TikTok, @${d.usuario}`, ...this.datos(d).map(x => x.join(' ')), ...(d.mejores?.length ? ['', 'Quién donó más:', ...d.mejores.map((p, i) => `${i + 1}. ${p.nombre}, ${miles(p.monedas)}`)] : [])].join('\n'); },
  async compartir(d) { const text = this.escrito(d); if (navigator.share) { try { return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text); decir('Resumen copiado. Pégalo donde quieras.'); } catch { decir('No se pudo copiar el resumen.'); } },
  tarjeta(d, t) {
    return nodo('article.resumen', {}, nodo('h2', {}, t || new Date(d.inicio).toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })), nodo('dl', {}, ...this.datos(d).map(([n, que]) => nodo('div', {}, nodo('dt', {}, que), nodo('dd', {}, n)))),
      d.mejores?.length ? nodo('p', {}, nodo('span.nota', {}, 'Quién donó más: '), d.mejores.map(p => `${p.nombre} (${miles(p.monedas)})`).join(', ')) : null, boton('Compartir resumen', () => this.compartir(d)));
  },
  pintar() { const d = this.lista[0]; $('#ultimo').replaceChildren(...(d ? [this.tarjeta(d, 'Tu último live'), this.lista.length > 1 && boton('Ver los anteriores', () => abrirHoja('Tus lives', ...this.lista.slice(1).map(x => this.tarjeta(x)), boton('Cerrar', () => hoja.close(), false)))].filter(Boolean) : [])); document.body.classList.toggle('con-ultimo', !!d); },
};
/** Al volver de otra app: el servidor cuenta lo que esta página no oyó. */
async function recuperar(hace, oia = !!ventana.direccion || o.avisos) {
  if (!cuenta.s || !conexion.usuario || hace < 20000 || !oia) return; const deQuien = conexion.usuario, l = conexion.lector;
  try {
    const { codigo, j } = await cuenta.propia('avisos', { accion: 'perdido', hace }, 4000); if (codigo !== 200 || conexion.usuario !== deQuien || !Array.isArray(j.gente)) return;
    if (l === conexion.lector) l?.ponerseAlDia(); continua = true;
    for (const p of j.gente) clasif.de({ ...p, tipo: 'regalo', monedas: Number(p.monedas) || 0 });
    for (const k of ['monedas', 'seguidores', 'likes', 'comentarios']) libreta[k] += Number(j[k]) || 0; libreta.pico = Math.max(libreta.pico, Number(j.pico) || 0); libreta.fin = Date.now(); likes += Number(j.likes) || 0; bot.mezclar(j.bot); pintarBot(); meta.mirar(); tabla();
  } catch { /* sin red: queda lo que se oyó aquí */ }
}
// ---------- Traductor ----------
const traductor = {
  yaDichos: new Map(), pendientes: 0, descanso: 0, lentos: 0, avisado: false, fila: Promise.resolve(),
  toca(e) { return o.voz.traducir && e.reciente !== false && cuenta.s && cuenta.puede('traduccion') && Nucleo.extranjero(e.texto); },
  /** Deja en e.traduccion el español. Si tarda, falla o se acaba el cupo del día, el comentario sale como vino. */
  async pasar(e) {
    const clave = e.texto.trim().toLowerCase(); let t = this.yaDichos.get(clave);
    if (!t && this.pendientes < 5 && Date.now() > this.descanso) {
      this.pendientes++;
      try {
        const r = await cuenta.propia('/traducir', { texto: e.texto.slice(0, 200) }, 2500); this.lentos = 0;
        if (r.codigo === 200) { t = r.j; this.yaDichos.set(clave, t); if (this.yaDichos.size > 300) this.yaDichos.delete(this.yaDichos.keys().next().value); }
        else { this.descanso = Date.now() + (r.codigo === 429 ? 15000 : 120000); if (r.codigo !== 429 && !this.avisado) { this.avisado = true; apunte('El traductor no está disponible ahora. El chat sigue igual.'); } }
      } catch { if (++this.lentos > 1) this.descanso = Date.now() + 30000; /* internet lento: el chat va primero, y en un rato se prueba otra vez */ } finally { this.pendientes--; }
    }
    if (t?.texto && (!o.voz.idiomas.length || o.voz.idiomas.includes(t.idioma))) e.traduccion = t.texto; return e;
  },
  /** Se traducen a la vez, pero salen en el orden en que llegaron. */
  poner(e) { const listo = this.pasar(e), vivo = conectado(); this.fila = this.fila.then(() => listo).then(x => { if (conectado() === vivo) sale(x); }).catch(console.error); },
};
const apunte = t => escrito.poner(nodo('p.aviso', {}, t));
let buscando = false;
/** Cómo se dicen las palabras prohibidas en otros idiomas. Se pregunta una vez y se guarda. */
async function buscarVariantes() {
  const v = o.voz, faltan = v.filtrar && v.enTodos && cuenta.s ? v.palabras.filter(p => !v.variantes[p]).slice(0, 12) : []; if (buscando || !faltan.length) return;
  buscando = true; let bien = false;
  try { const r = await cuenta.propia('/variantes', { palabras: faltan }, 25000); if (r.codigo === 200) { for (const p of faltan) v.variantes[p] = r.j.palabras?.[p] || []; bien = true; } } catch { /* se intenta otra vez al volver a entrar */ }
  buscando = false; if (bien) { for (const k of Object.keys(v.variantes)) if (!v.palabras.includes(k)) delete v.variantes[k]; apuntar(); } pintarVariantes(!bien); if (bien) buscarVariantes();
}
function pintarVariantes(falla) {
  const s = $('#variantes'), v = o.voz; if (!s) return; if (!v.filtrar || !v.enTodos || !v.palabras.length) return s.replaceChildren();
  const faltan = v.palabras.filter(p => !v.variantes[p]), hay = v.palabras.filter(p => v.variantes[p]?.length);
  s.replaceChildren(...[faltan.length ? nodo('p.nota', { role: 'status' }, !cuenta.s ? 'Entra con tu cuenta para buscarlas en otros idiomas.' : falla ? 'No se pudieron buscar ahora. Se intenta otra vez cuando vuelvas a abrir Ajustes.' : `Buscando: ${faltan.join(', ')}…`) : null,
    hay.length ? nodo('details.variantes', {}, nodo('summary', {}, 'Ver qué se bloquea'), ...hay.map(p => nodo('p.nota', {}, nodo('b', {}, p), `: ${v.variantes[p].join(', ')}`))) : null].filter(Boolean));
}

/** Los comentarios en otro idioma pasan antes por el traductor; lo demás no espera. */
function alEvento(e) { e.tipo === 'comentario' && !Nucleo.silenciado(o.voz.silenciados, e) && traductor.toca(e) ? traductor.poner(e) : sale(e); }
function sale(e) {
  if (e.tipo === 'sala') { continua = e.sala === sala; if (!continua) { lives.guardar(); clasif = new Clasificacion(); const de = lives.lista.find(x => x.sala === e.sala && x.usuario === conexion.usuario); continua = !!de; libreta = new Nucleo.Libreta(de || { usuario: conexion.usuario, sala: e.sala }); likes = libreta.likes; meta.pintar(); } sala = e.sala; return tabla(); }
  if (e.viejo && continua) return; libreta.anotar(e); meta.mirar(); if (Nucleo.silenciado(o.voz.silenciados, e)) return;
  if (e.tipo === 'viendo') { $('#estado').textContent = `${e.cuantos} viendo`; return; }
  if (e.foto) e.foto = fotoSegura(e.foto);
  // Las monedas de un combo entran según llegan; el regalo se anuncia cuando el combo acaba.
  const persona = e.tipo === 'monedas' ? clasif.de({ ...e, tipo: 'regalo' }) : clasif.de({ ...e, tipo: e.tipo === 'regalo' ? 'aviso' : e.tipo, monedas: 0 });
  const para = { ...e, pais: persona.pais, apodo: e.nombre, nombre: Nucleo.nombreLimpio(e.nombre, e.usuario), texto: e.texto && filtro ? filtro.tapar(e.texto, e.traduccion) : e.texto };
  if (e.reciente !== false && ['monedas', 'regalo', 'seguidor', 'comentario', 'likes'].includes(e.tipo)) {
    // El juego, aquí dentro o en otra ventana, escucha este canal.
    if (e.tipo !== 'regalo') canal?.postMessage({ para: 'juego', ...para, tipo: e.tipo === 'monedas' ? 'regalo' : e.tipo });
  }
  if (e.tipo === 'monedas') return tabla();
  if (e.tipo === 'comentario') renglon(e, 'dice', filtro ? filtro.tapar(e.texto, e.traduccion) : e.texto, e.traduccion ? nodo('span.traduccion', {}, filtro ? filtro.tapar(e.traduccion) : e.traduccion) : null);
  else if (e.tipo === 'regalo') renglon(e, 'regala', nodo('img', { src: `img/${Nucleo.escena(e.regalo, e.monedas).clave}.webp`, alt: '' }), `te regaló ${Nucleo.regalo(e.regalo, e.cantidad)}`);
  else if (e.tipo === 'seguidor') renglon(e, 'aviso', 'empezó a seguirte'); else if (e.tipo === 'compartido') renglon(e, 'aviso', 'compartió tu live');
  // Al reconectar, la cuenta de quien lee empieza de cero; la de la tabla sigue.
  if (e.tipo === 'comentario') e.donado = Math.max(e.donado || 0, persona.monedas || 0);
  if (alertaDe(e)) return;
  const b = e.tipo === 'comentario' ? bot.oir(e, o.bot, Nucleo.nombreDicho(e, opVoz()), filtro) : null; if (b?.dice) escribeBot(b.dice); if (b?.callar) { pintarBot(); return; }
  const f = Nucleo.frase(e, opVoz()), lee = f && !(e.tipo === 'comentario' && o.voz.repetidos && repetidos.toca(e)) ? f.texto : ''; if (!o.voz.si || !lee && !b?.dice) return;
  // La respuesta va pegada a la pregunta, para que se entienda.
  cola.poner({ urgente: !!f?.urgente, hacer: () => hablar(!b?.dice ? lee : !lee ? b.dice : `${lee}${/[.!?]$/.test(lee) ? '' : '.'} ${b.dice}`) });
}
let pendiente = 0;
function tabla() {
  if (vista === 'chat' || pendiente) return; pendiente = requestAnimationFrame(() => {
    pendiente = 0; const l = $('#tabla'), fila = (n, t, m, ...x) => nodo('li', {}, nodo('span.n', {}, `${n}`), nodo('span.t', {}, t), nodo('b', {}, `${m}`), ...x);
    const abiertos = new Set($$('details[open]', l).map(d => d.dataset.p));
    if (vista === 'personas') l.replaceChildren(...clasif.personas(50).map((p, i) => fila(i + 1, `${p.pais ? bandera(p.pais) + ' ' : ''}${Nucleo.nombreLimpio(p.nombre)}`, p.monedas)));
    else l.replaceChildren(...clasif.paises().map((p, i) => { const d = nodo('details', {}, nodo('summary', {}, nodo('span.n', {}, `${i + 1}`), nodo('span.t', {}, `${p.pais ? bandera(p.pais) + ' ' + nombrePais(p.pais) : '🌎 Sin país'}`), nodo('b', {}, `${p.monedas}`)), nodo('ol', {}, ...p.gente.slice(0, 10).map((q, j) => fila(j + 1, Nucleo.nombreLimpio(q.nombre), q.monedas)))); d.dataset.p = p.pais; d.open = i === 0 && !abiertos.size || abiertos.has(p.pais); return nodo('li.pais', {}, d); }));
    if (!l.childElementCount) l.append(nodo('li.vacio', {}, vista === 'personas' ? 'Aquí sale quién dona, en cuanto llegue el primer regalo.' : 'TikTok no dice de dónde es cada quien. Sale su país si tiene la bandera en el nombre o si escribe «soy de Perú» en el chat.'));
  });
}
function alEstado(que, motivo) {
  const con = que === 'conectado'; $('#conectar').hidden = con || que === 'conectando'; $('#mandos').hidden = que === 'parado' || que === 'error'; document.body.classList.toggle('en-vivo', con); document.body.dataset.live = que === 'error' ? 'parado' : que; document.body.classList.toggle('en-marcha', con || que === 'conectando'); $('#tira').hidden = !con && que !== 'conectando';
  $('#estado').textContent = que === 'conectando' ? motivo === 'Sin internet' ? motivo : motivo ? 'Reconectando…' : 'Conectando…' : con ? 'Conectado' : '';
  $('#falla').textContent = que === 'error' ? motivo : que === 'conectando' && motivo ? motivo === 'Sin internet' ? 'Vuelvo solo cuando regrese. No toques nada.' : `${motivo}. Sigo probando.` : '';
  Juegos.senal(que === 'conectando' && motivo ? motivo === 'Sin internet' ? 'Sin internet. Vuelve solo' : 'Buscando la señal del live' : '');
  if (que === 'conectando' && !motivo) bot.desde = Date.now(); if (que === 'parado' || que === 'error') { lives.guardar(); lives.pintar(); } $('#ultimo').hidden = que !== 'parado' && que !== 'error'; $('#meta').hidden = !con; if (con || que === 'conectando') meta.pintar(); $('#b-conectar').textContent = que === 'error' ? 'Conectar otra vez' : 'Conectar';
  if (con) { vigilia(); avisos.aqui(); ventana.preparar(); } if (que === 'error') { recordar(null); latido.no(); avisos.fin(); }
}
const conectado = () => $('#conectar').hidden;
function parar() { clearInterval(demo); demo = 0; if (conexion.usuario) avisos.fin(); cola.callar(); conexion.parar(); recordar(null); latido.no(); }
// La pantalla no se apaga sola mientras lee.
let candado = null; const vigilia = () => navigator.wakeLock?.request('screen').then(v => { candado = v; }).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden && candado) vigilia(); });

// ---------- Que no se cierre ----------
// Si el teléfono recarga la página para ahorrar memoria, el live y quién donó siguen donde estaban.
let sala = '';
function recordar(v) { guardar('doxeombl-vivo', v); }
function apuntaVivo() { if (conexion.usuario) { lives.guardar(); recordar({ u: conexion.usuario, t: Date.now(), oido: conexion.oido, oia: !!ventana.direccion || o.avisos, libreta: libreta.datos(), sala, likes, escena: $('#escena').hidden ? null : $('#escena').dataset.ruta, gente: [...clasif.gente.values()].filter(x => x.monedas || x.pais).sort((a, b) => b.monedas - a.monedas).slice(0, 400) }); } }
function retomar() {
  const v = leer('doxeombl-vivo', null); if (!v || Date.now() - v.t > 3 * 3600000 || !cuenta.s) return recordar(null);
  sala = v.sala || ''; likes = v.likes || 0; clasif = new Clasificacion(); for (const x of v.gente || []) clasif.gente.set(x.id, x); if (v.libreta) libreta = new Nucleo.Libreta(v.libreta); continua = true;
  conexion.abrir(v.u); recuperar(Date.now() - Math.min(v.t, v.oido || v.t), !!v.oia); if (/^juegos\/(#\w+)?$/.test(v.escena)) abrir(v.escena); latido.si();
  // El navegador no deja sonar una página recién cargada hasta que se toca.
  const b = nodo('button', { type: 'button', id: 'volver' }, nodo('strong', {}, 'Tu live siguió solo'), 'La página se recargó. Toca para que vuelva el sonido.');
  document.addEventListener('click', () => { b.remove(); despertar(); latido.si(); vigilia(); if (o.musica.ytAbierto && cuenta.puede('musica')) musica.abrirYT(); }, { once: true, capture: true }); document.body.append(b);
}
// Una página que está sonando no se duerme al cambiar de app. Este sonido es tan bajo que no se oye.
const latido = {
  a: null,
  si() {
    if (!o.deFondo || !conexion.usuario) return;
    if (!this.a) {
      const n = 80000, d = new DataView(new ArrayBuffer(44 + n * 2)), t = (i, s) => [...s].forEach((c, j) => d.setUint8(i + j, c.charCodeAt(0)));
      t(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 16000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.round(24 * Math.sin(i * Math.PI / 100)), true);
      this.a = new Audio(URL.createObjectURL(new Blob([d], { type: 'audio/wav' }))); this.a.loop = true;
    }
    this.a.play().catch(() => {});
    if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: `Leyendo a @${conexion.usuario}`, artist: 'DoxeoMbl', artwork: [{ src: 'img/icono-180.png', sizes: '180x180', type: 'image/png' }] });
  },
  no() { this.a?.pause(); if (navigator.mediaSession) navigator.mediaSession.metadata = null; },
};
/**
 * En iPhone nadie puede dibujar encima de otra app, pero los avisos sí bajan sobre el juego.
 * Los manda el servidor (publicar/avisos), así que llegan con sonido aunque el iPhone haya dormido esta página.
 */
const esApple = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const avisos = {
  LLAVE: 'BPLUopORhjuldGEemOswni32SCUvZQ_QP1EP9FHrmWAURbRhW70eRIXhQUNp6mkDtAnEOdRwK08JO2XXLG6XQRo',
  enInicio: () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
  hay: () => 'serviceWorker' in navigator && 'Notification' in window && 'PushManager' in window,
  puede() { return o.avisos && this.hay() && Notification.permission === 'granted'; },
  async suscribir() {
    await navigator.serviceWorker.register('avisos.js'); const r = await navigator.serviceWorker.ready;
    const llave = Uint8Array.from(atob(this.LLAVE.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    return this.suscripcion = ((await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llave })).toJSON();
  },
  datos(accion) { return { accion, t: Date.now(), usuario: conexion.usuario, suscripcion: this.suscripcion, desde: o.alertas.desde, seguidor: o.alertas.seguidor, comentarios: o.avisosChat, bot: { ...o.bot, ...bot.abierto() }, silenciados: o.voz.silenciados, repetidos: o.voz.repetidos, textos: Object.fromEntries(Object.entries(o.alertas.cambios).filter(([, c]) => c.titulo || c.linea).map(([k, c]) => [k, [c.titulo || '', c.linea || '']])), filtrar: o.voz.filtrar, palabras: [...o.voz.palabras, ...(o.voz.enTodos ? o.voz.palabras.flatMap(p => o.voz.variantes[p] || []) : [])].slice(0, 400) }; },
  /** Delante, cada minuto: el servidor queda listo y callado. */
  async aqui() { if (document.hidden || !this.puede() || !conexion.usuario) return; try { if (!this.suscripcion) await this.suscribir(); if (!document.hidden && conexion.usuario) await cuenta.propia('avisos', this.datos('aqui'), 8000); } catch { /* al minuto se intenta otra vez */ } },
  /** Al irse a otra app hay muy poco tiempo: una sola petición que el navegador termina solo. */
  detras() { if (!this.puede() || !conexion.usuario || !this.suscripcion || !cuenta.s) return; fetch('avisos', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', authorization: `Bearer ${cuenta.s.token}` }, body: JSON.stringify(this.datos('detras')) }).catch(() => {}); },
  fin() { const v = ventana.direccion; ventana.quitar(); if (cuenta.s && (v || o.avisos && this.suscripcion)) cuenta.propia('avisos', { accion: 'fin' }, 8000).catch(() => {}); },
  async limpiar() { if (this.puede()) try { (await (await navigator.serviceWorker.ready).getNotifications()).forEach(n => n.close()); } catch { /* ya no están */ } },
  async encender() {
    const permiso = await Notification.requestPermission(); if (permiso !== 'granted') { decir('Los avisos están apagados para DoxeoMbl. Enciéndelos en Ajustes del teléfono, en Notificaciones.'); return; }
    try { await this.suscribir(); } catch { decir('No se pudieron encender los avisos. Revisa tu internet y prueba otra vez.'); return; }
    o.avisos = true; apuntar(); this.aqui();
  },
  async probar() {
    despertar(); try { await this.suscribir(); const r = await cuenta.propia('avisos', this.datos('probar'), 10000); if (r.codigo !== 200) throw 0; this.probado = Date.now(); decir('Abre tu juego ahora. En 10 segundos baja un aviso con sonido.'); }
    catch { decir('No se pudo pedir el aviso. Revisa tu internet y prueba otra vez.'); }
  },
  /** Al volver de la prueba dice en qué punto quedó: así se sabe si falló el envío o lo tapó el teléfono. */
  async resultado() {
    if (!this.probado || Date.now() - this.probado < 9000) return; this.probado = 0; let c = 0; try { c = (await cuenta.propia('avisos', { accion: 'estado' }, 8000)).j.codigo; } catch { return; }
    decir(c >= 200 && c < 300 ? 'El aviso salió bien. Si no lo viste, quita No molestar y revisa Ajustes del teléfono, Notificaciones, DoxeoMbl.' : c ? `El teléfono rechazó el aviso (código ${c}). Apaga y enciende «Avisarme mientras juego» y prueba otra vez.` : 'El aviso todavía no ha salido. Espera un poco y prueba otra vez.');
  },
  panel() {
    const t = nodo('h2', {}, 'Avisos encima de tu juego');
    if (esApple && !this.enInicio()) return [t, nodo('p.nota', {}, 'En iPhone los regalos pueden bajar como aviso mientras juegas. Primero pon DoxeoMbl en tu pantalla de inicio: en Safari toca Compartir y «Agregar a inicio». Luego ábrelo desde ese icono, entra con tu cuenta y vuelve aquí.')];
    if (!this.hay()) return [t, nodo('p.nota', {}, 'Este teléfono no permite avisos de una web. En iPhone hace falta iOS 16.4 o más nuevo.')];
    return [t, interruptor('Avisarme mientras juego', this.puede(), async v => { if (v) await this.encender(); else { if (!ventana.direccion) this.fin(); o.avisos = false; apuntar(); ventana.preparar(); } pAlertas(); }, 'Quién donó y qué, arriba de la pantalla y con sonido, cuando estás en otra app.'),
      this.puede() && interruptor('También los comentarios', o.avisosChat, v => { o.avisosChat = v; apuntar(); this.aqui(); }, 'Los últimos del chat, cada diez segundos como mucho.'),
      this.puede() && boton('Probar aviso', () => this.probar()), this.puede() && esApple && nodo('p.nota', {}, 'Conecta tu live antes de abrir el juego. Si el aviso baja sin sonido, quita el modo silencio. Si no baja, quita No molestar y revisa en Ajustes del iPhone, en Notificaciones, la opción de compartir pantalla.')].filter(Boolean);
  },
};
if (o.avisos && avisos.hay()) avisos.suscribir().catch(() => {});
setInterval(() => avisos.aqui(), 60000);
setInterval(() => { apuntaVivo(); guardarBot(); }, 10000); addEventListener('pagehide', () => { apuntaVivo(); guardarBot(); }); addEventListener('online', () => conexion.revivir(0)); addEventListener('offline', () => conexion.revivir(0));
// Pasar de Wi-Fi a datos deja la conexión colgada: se abre otra al momento.
navigator.connection?.addEventListener?.('change', () => conexion.revivir(5000));
document.addEventListener('visibilitychange', () => { if (document.hidden) { avisos.detras(); return apuntaVivo(); } avisos.limpiar(); avisos.aqui(); ventana.preparar(); avisos.resultado(); { const hace = Date.now() - conexion.oido; recuperar(hace); } conexion.revivir(); if (conexion.usuario) { Sonar.despertar(); latido.si(); } });
// Cerrar o recargar sin querer pide confirmación. Safari en iPhone no lo permite: ahí lo salva retomar().
addEventListener('beforeunload', e => { apuntaVivo(); if (conexion.usuario) { e.preventDefault(); e.returnValue = ''; } });
const guardia = () => { if (!history.state?.vivo) history.pushState({ vivo: 1 }, ''); };
function quiereSalir() {
  guardia(); abrirHoja('Tu live sigue en marcha', nodo('p.nota', {}, 'Si sales, DoxeoMbl deja de leer el chat.'), nodo('div.par', {}, boton('Dejar de leer', () => { hoja.close(); parar(); }), boton('Seguir leyendo', () => hoja.close(), false)));
}

function demostrar() {
  parar(); alEstado('conectado'); $('#estado').textContent = 'Demostración'; clasif = new Clasificacion(); libreta = new Nucleo.Libreta(); sala = ''; meta.pintar(); escrito.limpiar();
  const gente = [['Sofía 🇵🇪', 'pe'], ['Mateo 🇲🇽', 'mx'], ['Luna', 'co'], ['Dani 🇦🇷', 'ar'], ['Vale', 've'], ['Nico 🇪🇨', 'ec']], dice = ['¡Hola! ¿Qué juegas hoy?', 'jajajaja qué buena', 'Saludos desde Colombia', '¿Cuándo es la revancha?', '¡Dale, tú puedes!', 'Soy de Venezuela'];
  const regalos = [['Rose', 1, 5], ['Ice Cream Cone', 1, 1], ['Rose', 1, 1], ['Perfume', 20, 1], ['Lion', 2990, 1], ['Confetti', 100, 1]]; let i = 0;
  // Con una votación o un sorteo abiertos, la gente inventada también participa.
  const participa = () => bot.voto?.abierto ? 'ABCD'[Math.floor(Math.random() * bot.voto.opciones.length)] : bot.sorteo?.abierto ? bot.sorteo.palabra : '';
  const paso = () => {
    const k = i++, [nombre] = gente[k % 6], e = { id: 'd' + k % 6, usuario: 'demo' + k % 6, nombre, foto: null };
    if (k % 3 === 2) { const [r, m, n] = regalos[(k / 3 | 0) % 6]; alEvento({ ...e, tipo: 'monedas', regalo: r, monedas: m * n, cantidad: n }); alEvento({ ...e, tipo: 'regalo', regalo: r, monedas: m * n, cantidad: n }); }
    else if (k % 7 === 3) alEvento({ ...e, tipo: 'seguidor' });
    else if (k % 5 === 1 && o.voz.traducir) sale({ ...e, tipo: 'comentario', texto: 'Great play, bro!', traduccion: '¡Gran jugada, bro!', reciente: true }); else alEvento({ ...e, tipo: 'comentario', texto: participa() || dice[k % 6], reciente: true });
  };
  paso(); demo = setInterval(paso, 3600);
}
document.addEventListener('click', () => { if (conectado()) Sonar.despertar(); }, true);
function despertar() { Sonar.despertar(); if (window.speechSynthesis && !despertar.ya) { despertar.ya = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } }

// ---------- Avisos y hoja ----------
const hoja = $('#hoja');
function abrirHoja(titulo, ...dentro) { hoja.replaceChildren(nodo('h2', { id: 'hoja-t' }, titulo), ...dentro.filter(Boolean)); if (!hoja.open) hoja.showModal(); }
hoja.addEventListener('click', e => { if (e.target === hoja) hoja.close(); });
function decir(t) { abrirHoja(t, nodo('button.boton', { onclick: () => hoja.close() }, 'Entendido')); }
const boton = (t, f, linea = true) => nodo('button.boton' + (linea ? '.linea' : ''), { type: 'button', onclick: f }, t);
const interruptor = (t, v, f, nota) => nodo('label.si', {}, nodo('span', {}, t, nota ? nodo('small', {}, nota) : null), nodo('input', { type: 'checkbox', checked: v, role: 'switch', onchange: e => f(e.target.checked) }));
const barra = (t, v, min, max, paso, f, d = x => x) => { const s = nodo('output', {}, d(v)); return nodo('label.barra', {}, nodo('span', {}, t, s), nodo('input', { type: 'range', min, max, step: paso, value: v, oninput: e => { s.textContent = d(+e.target.value); f(+e.target.value); } })); };
const elegir = (nombre, lista, v, f, varios) => nodo('div.elige', { role: 'group', 'aria-label': nombre }, ...lista.map(([k, t]) => nodo('button', { type: 'button', 'aria-pressed': varios ? v.includes(k) : v === k, onclick: e => { const b = e.currentTarget; if (!varios) { $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b)); return f(k); } const si = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', si); f(k, si); } }, t)));
const con = f => x => { f(x); apuntar(); };

// ---------- Páginas ----------
function pAlertas() {
  const ocupan = nodo('p.nota', { hidden: true }); baul('readonly', b => b.getAll()).then(l => { const n = l.reduce((s, x) => s + (x?.size || 0), 0); if (n) { ocupan.hidden = false; ocupan.textContent = `Tus audios y canciones ocupan ${(n / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} MB en este teléfono.`; } }).catch(() => {});
  const a = o.alertas, rejilla = nodo('div.regalos', {}, ...ESCENAS.map(s => nodo('button' + (a.cambios[s.clave]?.apagada ? '.apagado' : ''), { type: 'button', onclick: () => editar(s) }, nodo('img', { src: `img/${s.clave}.webp`, alt: '', loading: 'lazy', width: 256, height: 256 }), s.nombre)));
  $('#alertas').replaceChildren(nodo('h1', {}, 'Alertas'), interruptor('Alertas encendidas', a.si, con(v => { a.si = v; }), 'Un dibujo animado, un sonido y una frase con cada regalo.'),
    nodo('h2', {}, 'Regalos'), nodo('p.nota', {}, 'Toca uno para probarlo o cambiarlo.'), rejilla,
    nodo('h2', {}, 'Quién dice las frases'), elegir('Quién dice las frases', Object.entries(PERSONAJES), a.personajes, con((k, si) => { a.personajes = si ? [...a.personajes, k] : a.personajes.filter(x => x !== k); }), true), interruptor('Una sola voz por regalo', a.unaVoz, con(v => { a.unaVoz = v; }), 'Dice quién donó y qué. Apágalo para oír también la frase del personaje.'),
    barra('Volumen de las alertas', Math.round(a.volumen * 100), 0, 100, 5, con(v => { a.volumen = v / 100; }), v => `${v} %`),
    barra('Duración máxima de cada audio', a.maximo, 5, 30, 5, con(v => { a.maximo = v; }), v => `${v} s`), ocupan,
    nodo('label.campo', {}, 'Desde cuántas monedas', nodo('input', { type: 'number', min: 1, max: 100000, value: a.desde, inputMode: 'numeric', onchange: con(e => { a.desde = Math.max(1, +e.target.value || 1); }) })),
    ...ventana.panel(), ...avisos.panel(),
    nodo('h2', {}, 'Otros momentos'), interruptor('Alguien te sigue', a.seguidor, con(v => { a.seguidor = v; })), interruptor('Comparten tu live', a.compartir, con(v => { a.compartir = v; })), interruptor('Juntas mil likes', a.likes, con(v => { a.likes = v; })),
    nodo('p.nota', {}, 'Cambia lo que dicen, su sonido o ponles tu voz:'), nodo('div.elige', {}, ...OTROS().map(m => boton(m.nombre, () => editar(m)))));
  plegar('#alertas', ['Regalos', 'Pantalla flotante', 'Otros momentos']);
}
/** La pantalla flotante: un video en vivo que hace el servidor y que flota sobre el juego. Desde el icono de inicio un video no flota: ahí se manda a Safari, que sí. */
const ventana = {
  direccion: '',
  /** Con el live en marcha se pide la dirección antes de que haga falta, y se renueva cada minuto. */
  async preparar() {
    if (document.hidden || !conexion.usuario || !conectado() || !cuenta.s) return; const v = o.voz;
    try { const { j } = await cuenta.propia('avisos', { ...avisos.datos('ventana'), avisos: o.avisos, forma: o.forma, voz: { si: v.si, velocidad: v.velocidad, pausa: v.pausa, tono: v.tono, suavidad: v.suavidad, efecto: v.efecto, volumen: v.volumen, comentarios: v.comentarios, regalos: v.regalos, gracias: v.gracias, seguidores: v.seguidores, entradas: v.entradas, nombres: v.nombres, letras: v.letras, filtrar: v.filtrar, quien: v.quien, donaDesde: v.donaDesde, regaloDesde: v.regaloDesde } }, 8000); if (j?.clave && conexion.usuario) { const antes = this.direccion; this.direccion = `${new URL('mini', location.href).href}#${j.clave}`; if (antes !== this.direccion) this.pintar(); } }
    catch { /* al minuto se intenta otra vez */ }
  },
  quitar() { if (this.direccion) { this.direccion = ''; this.pintar(); } },
  enlace(e) { if (esApple && avisos.enInicio()) e.href = this.direccion.replace(/^https:/, 'x-safari-https:'); else { e.href = this.direccion; e.target = '_blank'; e.rel = 'noopener'; } return e; },
  pintar() { const e = $('#b-mini'); e.classList.toggle('linea', !this.direccion); if (this.direccion) this.enlace(e); else { e.href = 'mini'; e.removeAttribute('target'); } if (document.body.dataset.pagina === 'alertas') $('#mini-panel')?.replaceChildren(...this.dentro()); },
  dentro() {
    if (!this.direccion) return [nodo('p.nota', {}, 'Conecta tu live y aquí sale el botón.')];
    return [this.enlace(nodo('a.boton', {}, 'Abrir pantalla flotante')), esApple && avisos.enInicio() && boton('¿No se abre? Copia el enlace', async () => { try { await navigator.clipboard.writeText(this.direccion); decir('Enlace copiado. Abre Safari, pégalo arriba y toca Ir. Es solo tuyo: no se lo pases a nadie.'); } catch { decir('No se pudo copiar. Entra a DoxeoMbl desde Safari y toca «Pantalla flotante» ahí.'); } }, false)].filter(Boolean);
  },
  panel() {
    return [nodo('h2', {}, 'Pantalla flotante'), nodo('p.nota', {}, 'Una ventanita con tu chat, escrito y leído en voz alta, encima del juego. La cinta es la que menos tapa. Al abrirla también puedes elegir solo la voz, sin nada encima.'),
      elegir('Forma de la pantalla flotante', [['cinta', 'Cinta'], ['ancha', 'Ancha'], ['alta', 'Alta']], o.forma, k => { o.forma = k; apuntar(); this.preparar(); }), nodo('div', { id: 'mini-panel' }, ...this.dentro())];
  },
};
setInterval(() => ventana.preparar(), 60000);
$('#b-mini').onclick = async e => {
  if (ventana.direccion) return; e.preventDefault();
  if (!conexion.usuario || !conectado()) { decir('Primero escribe tu usuario de TikTok y toca «Conectar». Luego toca otra vez «Pantalla flotante».'); return; }
  await ventana.preparar(); decir(ventana.direccion ? 'Lista. Toca otra vez «Pantalla flotante».' : 'No se pudo abrir. Revisa tu internet y prueba otra vez.');
};
/** De un audio largo se guardan solo los primeros 30 segundos, que es lo más que suena. */
async function acortar(f, tope = 30) {
  if (f.size < 300000) return f; if (f.size > 60e6) throw new Falla('Ese audio pesa demasiado. Recórtalo o elige uno de menos de 60 MB.', true);
  const d = await f.arrayBuffer(), m = Nucleo.recortarMp3(new Uint8Array(d), tope); if (m) return m.length < f.size ? new Blob([m], { type: 'audio/mpeg' }) : f;
  try {
    const b = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(d); if (b.duration <= tope + 1) return f;
    const n = Math.round(tope * b.sampleRate), junto = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const x = b.getChannelData(k); for (let i = 0; i < n; i++) junto[i] += x[i] / b.numberOfChannels; }
    const w = new Blob([Nucleo.wav(junto, b.sampleRate)], { type: 'audio/wav' }); return w.size < f.size ? w : f;
  } catch { return f; }
}
/** Los momentos que no son un regalo, con lo que traen de fábrica. `quien` y `que`: los dos renglones de la alerta. */
const OTROS = () => [['seguidor', 'Seguidor nuevo', 'confeti', 'aviso', '{nombre}', 'empezó a seguirte', MOMENTOS.seguidor], ['compartir', 'Comparten tu live', 'nave', 'nave', '{nombre}', 'compartió tu live', MOMENTOS.compartir], ['likes', 'Mil likes', 'corazon', 'latido', '¡Gracias!', '1000 likes', MOMENTOS.likes], ['meta', 'Meta cumplida', 'trofeo', 'epico', '¡Meta cumplida!', '1000 likes', []]]
  .map(([clave, nombre, escena, sonido, quien, que, frases]) => ({ clave, nombre, sonido, quien, que, frases, escena: ESCENAS.find(x => x.clave === escena) }));
/** Graba la voz de quien transmite. Al terminar recorta el silencio de las orillas y sube el volumen si quedó bajito. */
const grabadora = {
  puede: () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder),
  async empezar(nivel, acabo, tope = 30) {
    // Con el sonido en modo «solo reproducir», el iPhone no presta el micrófono.
    cola.callar(); try { navigator.audioSession.type = 'play-and-record'; } catch { /* solo Safari */ }
    let voz; try { voz = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { sonidoDe(); throw new Falla(e.name === 'NotAllowedError' ? (esApple ? 'Falta el permiso del micrófono. En Ajustes del iPhone, entra a Safari o a DoxeoMbl, Micrófono, y elige Permitir.' : 'Falta el permiso del micrófono. Tócalo junto a la dirección de la página y elige Permitir.') : 'No encuentro el micrófono, o lo está usando otra app.', true); }
    const tipo = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)), g = new MediaRecorder(voz, tipo ? { mimeType: tipo, audioBitsPerSecond: 96000 } : {}), partes = [], inicio = Date.now();
    let C = null, mide = null; try { C = new (window.AudioContext || window.webkitAudioContext)(); mide = C.createAnalyser(); mide.fftSize = 512; C.createMediaStreamSource(voz).connect(mide); } catch { /* sin medidor también graba */ }
    const olas = new Uint8Array(512), reloj = setInterval(() => { let alto = 0; if (mide) { mide.getByteTimeDomainData(olas); for (const x of olas) alto = Math.max(alto, Math.abs(x - 128) / 128); } const t = (Date.now() - inicio) / 1000; nivel(t, alto); if (t >= tope) parar(); }, 80);
    const soltar = () => { clearInterval(reloj); voz.getTracks().forEach(t => t.stop()); C?.close().catch(() => {}); sonidoDe(); }, parar = () => { if (g.state !== 'inactive') g.stop(); };
    let tirar = false; g.ondataavailable = e => { if (e.data.size) partes.push(e.data); }; g.onerror = parar; voz.getTracks()[0].onended = parar;
    g.onstop = async () => { soltar(); if (tirar) return; const b = new Blob(partes, { type: g.mimeType || tipo || 'audio/mp4' }); acabo(b.size ? await this.arreglar(b) : null); }; g.start(500); return { parar, tirar() { tirar = true; parar(); } };
  },
  async arreglar(b) {
    try {
      const d = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await b.arrayBuffer()), x = d.getChannelData(0), hz = d.sampleRate; let tope = 0; for (const v of x) tope = Math.max(tope, Math.abs(v)); if (tope < .01) return null;
      const suena = Math.max(.012, tope * .06); let i = 0, f = x.length - 1; while (i < f && Math.abs(x[i]) < suena) i++; while (f > i && Math.abs(x[f]) < suena) f--; i = Math.max(0, i - hz * .08 | 0); f = Math.min(x.length, f + hz * .2 | 0);
      const y = x.slice(i, f), sube = Math.min(6, .92 / tope); for (let k = 0; k < y.length; k++) y[k] *= sube; return new Blob([Nucleo.wav(y, hz)], { type: 'audio/wav' });
    } catch { return b; }
  },
};
const conArticulo = s => (['confeti', 'fuegos'].includes(s.clave) ? '' : ['rosa', 'dona', 'gorra', 'corona', 'galaxia', 'nave', 'regalo'].includes(s.clave) ? 'una ' : 'un ') + s.nombre.toLowerCase();
/** Todo lo que se puede cambiar de una alerta: lo que se lee, lo que se dice y lo que suena. */
function editar(s) {
  const c = o.alertas.cambios[s.clave] ||= {}, escena = s.escena || s, quien = s.quien || '{nombre}', que = s.que || 'te regaló {regalo}', regalo = s.que || conArticulo(s), cambio = f => con(v => { f(v); muestra(); });
  const probar = () => { despertar(); const d = s.que || `te regaló ${regalo}`, q = quien === '{nombre}' ? 'Luna' : quien; alerta(s.clave, escena, s.sonido, q, d, c.titulo || c.linea ? `${q} ${d}` : '', s.frases, false, true) || decir('Esta alerta está apagada.'); };
  const llena = t => t.replaceAll('{nombre}', 'Luna').replaceAll('{regalo}', regalo), arriba = nodo('b'), abajo = nodo('span'), dicho = nodo('i'), muestra = () => { arriba.textContent = llena(c.titulo || quien); abajo.textContent = llena(c.linea || que); dicho.textContent = llena(c.mensaje || ''); };
  const campos = [['titulo', 'Primer renglón', quien, 60], ['linea', 'Segundo renglón', que, 100], ['mensaje', 'Además, la voz dice', quien === '{nombre}' ? (s.que ? '¡Gracias, {nombre}!' : '¡Gracias por tu {regalo}, {nombre}!') : '¡Gracias a todos!', 200]]
    .map(([k, t, falta, maxLength]) => nodo('label.campo', {}, t, nodo('input', { value: c[k] || '', maxLength, placeholder: falta, onfocus: e => { ultimo = e.target; }, oninput: cambio(e => { c[k] = e.target.value.trim(); }) })));
  let ultimo = $('input', campos[2]), graba = null; const mete = t => { const i = ultimo.selectionStart; if (i && !/[\s¡¿(]/.test(ultimo.value[i - 1])) t = ' ' + t; ultimo.setRangeText(t, ultimo.selectionStart, ultimo.selectionEnd, 'end'); ultimo.dispatchEvent(new Event('input')); ultimo.focus(); };
  const guardarAudio = async (b, nombre) => { try { await baul('readwrite', x => x.put(b, s.clave)); navigator.storage?.persist?.().catch(() => {}); c.audio = nombre; apuntar(); editar(s); pAlertas(); } catch { decir('No se pudo guardar el audio en este navegador.'); } };
  const falla = nodo('p.falla', { role: 'alert' }), sonido = nodo('div.graba');
  const alGrabar = async () => {
    falla.textContent = ''; const nivel = nodo('i'), cuenta = nodo('b', {}, '0:00'), para = boton('Terminar', () => graba?.parar(), false); sonido.replaceChildren(nodo('div.grabando', {}, nodo('span', {}, 'Habla ahora'), cuenta, nodo('div.nivel', {}, nivel)), para);
    try { graba = await grabadora.empezar((t, a) => { cuenta.textContent = `0:${String(Math.min(o.alertas.maximo, t | 0)).padStart(2, '0')}`; nivel.style.transform = `scaleX(${Math.min(1, a * 1.8)})`; }, b => { graba = null; despertar(); if (!b) { falla.textContent = 'No se oyó nada. Acércate al micrófono y prueba otra vez.'; return audio(); } escucha(b); }, o.alertas.maximo); if (!hoja.open) graba.tirar(); }
    catch (x) { falla.textContent = x instanceof Falla ? x.message : 'No se pudo grabar en este navegador.'; audio(); }
  };
  const escucha = b => { const oir = () => { const u = URL.createObjectURL(b); Sonar.tocar(u, o.alertas.volumen, 30).finally(() => URL.revokeObjectURL(u)); }; oir(); sonido.replaceChildren(nodo('p.nota', {}, 'Así quedó tu voz. ¿Te gusta?'), nodo('div.par', {}, boton('Oír otra vez', oir), boton('Repetir', alGrabar)), boton('Usar esta voz', () => guardarAudio(b, 'Mi voz'), false)); };
  const audio = () => sonido.replaceChildren(...[...(c.audio ? [nodo('p.nota', {}, `Suena tu audio: ${c.audio}`), boton('Quitar mi audio', () => { delete c.audio; apuntar(); baul('readwrite', b => b.delete(s.clave)).catch(() => {}); editar(s); })] : []), grabadora.puede() && boton(c.audio ? 'Grabar otra vez' : 'Grabar mi voz', alGrabar),
    !c.audio && nodo('label.boton.linea', {}, 'Elegir un audio', nodo('input.oculto', { type: 'file', accept: 'audio/*', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { await guardarAudio(await acortar(f), f.name); } catch (x) { falla.textContent = x instanceof Falla ? x.message : 'No se pudo usar ese audio.'; } } }))].filter(Boolean));
  muestra(); audio(); hoja.addEventListener('close', () => graba?.tirar(), { once: true });
  abrirHoja(s.nombre, nodo('div.muestra', {}, nodo('img', { src: `img/${escena.clave}.webp`, alt: '', width: 256, height: 256 }), nodo('p', {}, arriba, abajo, dicho)), interruptor('Encendida', !c.apagada, con(v => { c.apagada = !v; pAlertas(); })),
    nodo('h3', {}, 'Lo que dice'), ...campos, nodo('div.par', {}, ...(quien === '{nombre}' ? [boton('+ Nombre', () => mete('{nombre}'))] : []), boton(s.que ? '+ Dato' : '+ Regalo', () => mete('{regalo}'))), nodo('p.nota', {}, 'Vacío, queda como venía. {nombre} y {regalo} se cambian solos por los de cada quien.'),
    nodo('h3', {}, 'Lo que suena'), interruptor('Con su sonido', !c.callada, con(v => { c.callada = !v; })), sonido, falla,
    boton('Probar', () => { hoja.close(); probar(); }, false), (c.titulo || c.linea || c.mensaje) && boton('Volver a los textos de antes', () => { c.titulo = c.linea = c.mensaje = ''; apuntar(); editar(s); }), boton('Cerrar', () => hoja.close()));
}

/** Cada título con lo suyo se vuelve una sección que se abre al tocarla. Se recuerda cuáles dejó abiertas. */
function plegar(pagina, abiertas) {
  let caja = null; const ya = (() => { try { return JSON.parse(localStorage.getItem('secciones')) || {}; } catch { return {}; } })();
  for (const x of [...$(pagina).children]) {
    // Un bloque que se redibuja solo trae su título dentro: se le pone otro fuera.
    const suyo = x.tagName !== 'H2' && x.firstElementChild?.tagName === 'H2' && x.firstElementChild;
    if (x.tagName !== 'H2' && !suyo) { if (caja) caja.append(x); continue; }
    const t = (suyo || x).textContent, d = nodo('details.seccion', { open: ya[t] ?? abiertas.includes(t), ontoggle: () => { ya[t] = d.open; try { localStorage.setItem('secciones', JSON.stringify({ ...JSON.parse(localStorage.getItem('secciones') || '{}'), [t]: d.open })); } catch { /* sin sitio donde recordarlo */ } } });
    x.replaceWith(d); caja = nodo('div.dentro'); d.append(nodo('summary', {}, suyo ? nodo('h2', {}, t) : x), caja); if (suyo) { x.classList.add('sin-titulo'); caja.append(x); }
  }
}
// ---------- El bot: contesta, recuerda, sortea y cuenta votos ----------
const bot = new Nucleo.Bot(), guardarBot = () => { if (bot.sorteo || bot.voto) guardar('doxeombl-bot', { t: Date.now(), ...bot.datos() }); else if (leer('doxeombl-bot', null)) guardar('doxeombl-bot', null); };
{ const d = leer('doxeombl-bot', null); if (d && Date.now() - d.t < 12 * 3600000) bot.cargar(d); }
const escribeBot = t => escrito.poner(nodo('p.bot', {}, nodo('b', {}, 'DoxeoMbl'), ' ', t));
/** Lo escribe en el chat y lo dice, delante de los comentarios. */
function diceBot(t) { if (!t) return; escribeBot(t); if (o.voz.si) cola.poner({ urgente: true, hacer: () => hablar(t) }); }
/** Al abrir o cerrar algo, el servidor tiene que saberlo ya: puede que lo siguiente sea entrar al juego. */
function cambioBot(t) { despertar(); guardarBot(); diceBot(t); avisos.aqui(); ventana.preparar(); pintarBot(true); }
setInterval(() => { if (document.body.dataset.live === 'conectado') diceBot(bot.recordar(o.bot)); }, 1000);
let esperaBot = 0;
/** La cuenta en vivo, como mucho cuatro veces por segundo: en una votación llegan votos sin parar. Solo se cambian los números: lo que estés tocando o escribiendo no se mueve. */
function pintarBot(todo) {
  if (!todo) { esperaBot ||= setTimeout(() => { esperaBot = 0; $('#voto-vivo')?.replaceChildren(...votoVivo()); $('#sorteo-vivo')?.replaceChildren(...sorteoVivo()); if (flota.bot) $('.letrero', flota.bot).textContent = bot.letrero('\n'); }, 250); return; }
  $('#bot-voto')?.replaceChildren(...votoDentro()); $('#bot-sorteo')?.replaceChildren(...sorteoDentro()); if (flota.bot) { const t = bot.letrero('\n'); if (t) $('.letrero', flota.bot).textContent = t; else flotarBot(); }
}
function sacarGanador() { const g = bot.sacar(); if (!g) return false; Sonar.tocar('son/fanfarria.mp3', .7, 4); cambioBot(`¡Ganó ${filtro?.sucia(g.nombre) ? 'alguien' : g.nombre}! ¡Felicidades!`); return true; }
const borrador = { palabra: 'yo', siguen: false, pregunta: '', opciones: ['', ''] }, porciento = (n, total) => total ? Math.round(n / total * 100) : 0, sinLive = () => !conectado() && nodo('p.nota', {}, 'Conecta tu live para que el chat participe. Para verlo antes, prueba con la demostración.');
function votoVivo() {
  const v = bot.voto, n = bot.cuentas(), total = v?.votos.size || 0, mas = Math.max(1, ...n); if (!v) return [];
  return [nodo('ol.votos', {}, ...v.opciones.map((x, i) => nodo('li' + (!v.abierto && n[i] === mas ? '.gana' : ''), { style: `--va:${porciento(n[i], total)}%` }, nodo('b', {}, 'ABCD'[i]), nodo('span', {}, x), nodo('b', {}, `${n[i]}`), nodo('small', {}, `${porciento(n[i], total)} %`)))),
    nodo('p.nota', {}, v.abierto ? `${total === 1 ? 'Votó 1 persona' : `Votaron ${total} personas`}. Cada quien vota una vez; si cambia, vale el último.` : total ? 'Votación cerrada.' : 'Se cerró sin votos.')];
}
function votoDentro() {
  const v = bot.voto, d = borrador;
  if (v) return [v.pregunta && nodo('h3', {}, v.pregunta), nodo('div.renglon', { id: 'voto-vivo' }, ...votoVivo()), v.abierto && sinLive(),
    v.abierto ? boton('Cerrar y decir quién ganó', () => cambioBot(bot.cerrarVoto()), false) : boton('Nueva votación', () => { bot.voto = null; cambioBot(''); }, false)].filter(Boolean);
  const campos = nodo('div.renglon', {}), falla = nodo('p.falla', { role: 'alert' }), pintar = () => campos.replaceChildren(...d.opciones.map((x, i) => nodo('input', { value: x, maxLength: 30, placeholder: `Opción ${'ABCD'[i]}`, 'aria-label': `Opción ${'ABCD'[i]}`, oninput: e => { d.opciones[i] = e.target.value; } })), ...(d.opciones.length < 4 ? [boton('Otra opción', () => { d.opciones.push(''); pintar(); })] : [])); pintar();
  return [nodo('p.nota', {}, 'Tu gente vota escribiendo la letra en el chat. La voz dice las opciones al empezar y quién ganó al cerrar.'), nodo('label.campo', {}, 'Pregunta', nodo('input', { value: d.pregunta, maxLength: 80, placeholder: '¿Qué jugamos?', oninput: e => { d.pregunta = e.target.value; } })), campos, falla,
    boton('Empezar votación', () => { const t = bot.abrirVoto(d.pregunta, d.opciones); if (!t) { falla.textContent = 'Escribe al menos dos opciones.'; return; } cambioBot(t); }, false)];
}
function sorteoDentro() {
  const s = bot.sorteo, d = borrador; if (!s) return [nodo('p.nota', {}, 'Participa quien escriba la palabra en el chat. Cada persona entra una sola vez y todas tienen la misma suerte.'), nodo('label.campo', {}, 'Palabra para participar', nodo('input', { value: d.palabra, maxLength: 30, autocapitalize: 'none', oninput: e => { d.palabra = e.target.value; } })), interruptor('Solo quienes me siguen', d.siguen, x => { d.siguen = x; }), boton('Empezar sorteo', () => cambioBot(bot.abrirSorteo(d.palabra, d.siguen)), false)];
  const gano = s.ganadores.length > 0, falla = nodo('p.falla', { role: 'alert' });
  return [nodo('div.renglon', { id: 'sorteo-vivo' }, ...sorteoVivo()), s.abierto && sinLive(), falla,
    boton(gano ? 'Sacar otro' : 'Sacar ganador', () => { if (!sacarGanador()) falla.textContent = gano ? 'Ya ganaron todos los que participaron.' : 'Todavía no participa nadie.'; }, false), boton(gano ? 'Nuevo sorteo' : 'Cancelar sorteo', () => { bot.sorteo = null; cambioBot(''); })].filter(Boolean);
}
function sorteoVivo() {
  const s = bot.sorteo; if (!s) return []; const van = s.gente.size, g = s.gente.get(s.ganadores.at(-1));
  return [nodo('p.sale', { role: 'status' }, g ? filtro ? filtro.tapar(g[0]) : g[0] : van === 1 ? 'Participa 1' : `Participan ${van}`), g?.[1] && nodo('p.nota.centro', {}, `@${g[1]}`),
    nodo('p.nota', {}, s.abierto ? `Para entrar escriben «${s.palabra}» en el chat.${s.siguen ? ' Solo quienes te siguen.' : ''}` : `${van === 1 ? 'Participó 1 persona' : `Participaron ${van} personas`}. Ya no entra nadie más.`)].filter(Boolean);
}
function pBot() {
  const b = o.bot, lista = nodo('div.renglon', {}), frases = nodo('div.renglon', {}), cambia = () => { apuntar(); };
  const respuestas = () => lista.replaceChildren(...b.respuestas.map((r, i) => nodo('article.nota-hoja', {}, nodo('label.campo', {}, 'Si escriben', nodo('input', { value: r.cuando, maxLength: 80, autocapitalize: 'none', placeholder: 'edad, cuántos años', oninput: e => { r.cuando = e.target.value; cambia(); } })), nodo('label.campo', {}, 'La voz contesta', nodo('textarea', { value: r.dice, rows: 2, maxLength: 200, placeholder: '{nombre}, tengo 25 años', oninput: e => { r.dice = e.target.value; cambia(); } })),
    nodo('div.par', {}, boton('Probar', () => { if (r.dice.trim()) { despertar(); cola.callar(); hablar(r.dice.replace(/\{nombre\}/gi, 'Luna')); } }), boton('Borrar', () => { b.respuestas.splice(i, 1); cambia(); respuestas(); })))),
    ...(b.respuestas.length ? [] : [nodo('div.ejemplos', {}, ...[['edad, cuántos años', '{nombre}, tengo 25 años', 'Mi edad'], ['de dónde eres, qué país', 'Soy de Perú', 'De dónde soy'], ['cuándo, a qué hora', 'Hago live todos los días a las 9 de la noche', 'Mi horario']].map(([cuando, dice, t]) => nodo('button', { type: 'button', onclick: () => { b.respuestas.push({ cuando, dice }); cambia(); respuestas(); } }, t)))]),
    ...(b.respuestas.length < 20 ? [boton('Añadir respuesta', () => { b.respuestas.push({ cuando: '', dice: '' }); cambia(); respuestas(); $$('article', lista).at(-1).querySelector('input').focus(); })] : []));
  const avisa = () => frases.replaceChildren(...b.avisos.map((t, i) => nodo('div.fila', {}, nodo('input', { value: t, maxLength: 200, 'aria-label': `Recordatorio ${i + 1}`, placeholder: 'Síganme, que falta poco para los mil', oninput: e => { b.avisos[i] = e.target.value; cambia(); } }), nodo('button.boton.linea.equis', { type: 'button', 'aria-label': `Quitar el recordatorio ${i + 1}`, onclick: () => { b.avisos.splice(i, 1); cambia(); avisa(); } }, '✕'))), ...(b.avisos.length < 10 ? [boton('Añadir recordatorio', () => { b.avisos.push(''); cambia(); avisa(); $$('input', frases).at(-1).focus(); })] : []));
  respuestas(); avisa();
  return [nodo('h2', {}, 'Votación'), nodo('div.renglon', { id: 'bot-voto' }, ...votoDentro()), nodo('h2', {}, 'Sorteo'), nodo('div.renglon', { id: 'bot-sorteo' }, ...sorteoDentro()),
    nodo('h2', {}, 'Respuestas solas'), interruptor('Contestar por mí', b.contesta, x => { b.contesta = x; cambia(); }, 'Cuando alguien escribe una de tus palabras, la voz contesta y sale en tu chat de la app. Separa las palabras con comas. No repite la misma respuesta en medio minuto.'), lista,
    nodo('h2', {}, 'Recordatorios'), interruptor('Decirlos mientras estoy en vivo', b.recuerda, x => { b.recuerda = x; cambia(); }, 'Uno cada vez, por turnos.'), barra('Cada cuánto', b.cada, 2, 60, 1, x => { b.cada = x; cambia(); }, x => `${x} min`), frases];
}
let parteJugar = 'juegos';
function pJugar() {
  const juego = cuenta.puede('juego'), tarjeta = (img, t, d, f) => nodo('button.tarjeta', { type: 'button', onclick: f }, nodo('img', { src: img, alt: '', loading: 'lazy' }), nodo('strong', {}, t), nodo('span', {}, d));
  const partes = [['juegos', 'Juegos'], cuenta.puede('ruleta') && ['ruleta', 'Ruleta'], ['bot', 'Bot']].filter(Boolean); if (!partes.some(x => x[0] === parteJugar)) parteJugar = 'juegos';
  const arriba = [nodo('h1', {}, 'Jugar'), nodo('div.lengua', { role: 'tablist' }, ...partes.map(([k, t]) => nodo('button', { type: 'button', role: 'tab', 'aria-selected': parteJugar === k, onclick: () => { parteJugar = k; pJugar(); } }, t)))];
  if (parteJugar === 'ruleta') return pRuleta(arriba);
  if (parteJugar === 'bot') { $('#jugar').replaceChildren(...arriba, ...pBot()); return plegar('#jugar', ['Votación', 'Sorteo']); }
  $('#jugar').replaceChildren(...arriba, juego ? nodo('div.tarjetas', {}, tarjeta('img/juego-pesca.webp', 'Pesca loca', 'Baja el anzuelo y sube peces. Tu chat pesca contigo o manda tiburones.', () => abrir('juegos/#pesca')), tarjeta('img/juego-nave.webp', 'Nave estelar', 'Vuela y derriba invasores. Tu chat manda aliadas o jefes.', () => abrir('juegos/#nave')), tarjeta('img/juego-portero.webp', 'Portero loco', 'Ataja los penales. Cada tiro lleva el nombre de quien lo mandó.', () => abrir('juegos/#portero')), tarjeta('img/juego-mina.webp', 'Topo minero', 'Cava hasta el fondo. Tu chat presta el taladro o tira rocas.', () => abrir('juegos/#mina')), tarjeta('img/juego-bichos.webp', 'Noche de bichos', 'Sube de nivel y elige poderes. Tu chat espanta bichos o manda más.', () => abrir('juegos/#bichos')), tarjeta('img/juego-cocina.webp', 'Taquería loca', 'Atrapa la comida y échala a la olla. Tu chat ayuda o pide más.', () => abrir('juegos/#cocina')), tarjeta('img/juego-super.webp', 'Súper brillante', 'Trapea un súper en 3D. Tu chat limpia o ensucia.', () => abrir('juegos/#super')), tarjeta('img/juego-pared.webp', 'Pared limpia', 'Lava un mural. Tu chat limpia o ensucia.', () => abrir('juegos/#pared')), tarjeta('img/juego-gato.webp', 'Sube, gato', 'Sube mil pisos en 3D. Tu chat lo sube o lo baja.', () => abrir('juegos/#gato')), tarjeta('img/juego-brincos.webp', 'Gato saltarín', 'Brinca de tabla en tabla. Tu chat lo lanza o lo tumba.', () => abrir('juegos/#brincos')), tarjeta('img/juego-zombis.webp', 'Defiende la casa', 'Siembra plantas y frena a los zombis en cinco carriles.', () => abrir('juegos/#zombis')), tarjeta('img/juego-escape.webp', 'Escape del dragón', 'Corre, salta y escapa. Tu chat ayuda o estorba.', () => abrir('juegos/#escape')), tarjeta('img/juego-pollo.webp', 'El pollo', 'Junta los huevos que te lanza tu chat.', () => abrir('juegos/#pollo')), tarjeta('img/juego-arena.webp', 'Arena', 'Cada regalo es un muñeco que sube a pelear.', () => abrir('juegos/#arena')), tarjeta('img/juego-guerra.webp', 'Guerra', 'Tu chat manda tropas: la Luz contra la Sombra.', () => abrir('juegos/#guerra'))) : nodo('p.nota', {}, 'Tu cuenta no tiene los juegos encendidos. Pídeselos al administrador.'));
}
function pRuleta(arriba) {
  const lienzo = nodo('canvas.rueda', { role: 'img', 'aria-label': 'Ruleta' }), rueda = new Ruleta(lienzo), r = () => o.ruletas[o.ruleta] || o.ruletas[0], sale = nodo('p.sale', { role: 'status' });
  const girar = async () => { despertar(); if (r().opciones.length < 2) return decir('Añade al menos dos opciones.'); Sonar.tocar('son/arcade.mp3', .5, 3); const x = await rueda.girar(); if (x) { sale.textContent = x; Sonar.tocar('son/fanfarria.mp3', .7, 4); hablar(`Salió: ${x}`); } };
  const chips = nodo('div.elige'), lista = nodo('ul.opciones');
  const pintar = () => {
    rueda.poner(r().opciones); flota.ruleta?.pintar();
    chips.replaceChildren(...o.ruletas.map((x, i) => nodo('button', { type: 'button', 'aria-pressed': i === o.ruleta, onclick: () => { o.ruleta = i; apuntar(); pintar(); } }, x.nombre)), nodo('button', { type: 'button', onclick: () => { o.ruletas.push({ nombre: `Ruleta ${o.ruletas.length + 1}`, opciones: ['Sí', 'No'] }); o.ruleta = o.ruletas.length - 1; apuntar(); pintar(); } }, '+ Nueva'));
    lista.replaceChildren(...r().opciones.map((x, i) => nodo('li', {}, nodo('span', {}, x), nodo('button', { type: 'button', 'aria-label': `Quitar ${x}`, onclick: () => { r().opciones.splice(i, 1); apuntar(); pintar(); } }, '✕'))));
    nombre.value = r().nombre; borrar.hidden = o.ruletas.length < 2;
  };
  const nombre = nodo('input', { maxLength: 24, 'aria-label': 'Nombre de la ruleta', onchange: e => { r().nombre = e.target.value.trim() || r().nombre; apuntar(); pintar(); } });
  const borrar = boton('Borrar esta ruleta', () => { o.ruletas.splice(o.ruleta, 1); o.ruleta = 0; apuntar(); pintar(); });
  const nueva = nodo('form.fila', { onsubmit: e => { e.preventDefault(); const i = $('input', e.target), t = i.value.trim(); if (t) { r().opciones.push(t.slice(0, 40)); i.value = ''; apuntar(); pintar(); } } }, nodo('input', { maxLength: 40, 'aria-label': 'Nueva opción', placeholder: 'Nueva opción' }), nodo('button.boton.linea', {}, 'Añadir'));
  lienzo.onclick = girar;
  $('#jugar').replaceChildren(...arriba, chips, lienzo, sale, boton('Girar', girar, false), nueva, boton('Llenar con quienes donaron', () => { const l = clasif.personas(12).map(p => Nucleo.nombreLimpio(p.nombre)); if (l.length < 2) return decir('Todavía no donaron dos personas.'); r().opciones = l; apuntar(); pintar(); }), lista, nodo('label.campo', {}, 'Nombre de esta ruleta', nombre), borrar);
  pintar();
}

const PAPELES = [['#1c0f12', '#ffc53d'], ['#ffc53d', '#1c0f12'], ['#b3142f', '#fff7ea'], ['#fff7ea', '#1c0f12'], ['#0d6b45', '#fff7ea'], ['transparent', '#ffffff']], nombresPapel = ['Negro y oro', 'Oro', 'Rojo', 'Crema', 'Verde', 'Sin fondo'];
/** Las fotos se achican antes de guardarlas: un QR o un cartel no necesita más. */
async function achicar(f) { const u = URL.createObjectURL(f), i = new Image(); i.src = u; try { await i.decode(); } finally { URL.revokeObjectURL(u); } const e = Math.min(1, 720 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = i.naturalWidth * e; c.height = i.naturalHeight * e; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL(f.type === 'image/png' ? 'image/png' : 'image/jpeg', .86); }
function pNotas() {
  const nueva = x => { o.notas.unshift({ id: Date.now().toString(36), texto: '', foto: '', color: 1, letra: 24, flota: false, ...x }); apuntar(); pNotas(); $('#notas textarea')?.focus(); };
  $('#notas').replaceChildren(nodo('h1', {}, 'Notas'), nodo('p.nota', {}, 'Apunta lo que quieras. Las que pongas a flotar salen encima de los juegos: tu número, un aviso o un QR.'),
    nodo('div.par', {}, boton('Nota', () => nueva({}), false), nodo('label.boton', {}, 'Foto o QR', nodo('input.oculto', { type: 'file', accept: 'image/*', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { nueva({ foto: await achicar(f) }); } catch { decir('Esa imagen no se pudo abrir. Prueba con otra.'); } } }))),
    ...(o.notas.length ? [] : [nodo('h2', {}, 'Empieza con una de estas'), nodo('div.ejemplos', {}, ...[['Mi número: 999 999 999', 1], ['Sígueme para jugar contigo', 2], ['Hoy hay sorteo a las 9', 4]].map(([t, c]) => nodo('button', { type: 'button', style: `background:${PAPELES[c][0]};color:${PAPELES[c][1]}`, onclick: () => nueva({ texto: t, color: c, flota: true }) }, t)))]),
    ...o.notas.map(n => nodo('article.nota-hoja', {}, n.foto && nodo('img', { src: n.foto, alt: 'Foto de la nota' }), nodo('textarea', { value: n.texto, rows: 2, maxLength: 300, 'aria-label': 'Texto de la nota', placeholder: 'Escribe aquí', oninput: e => { n.texto = e.target.value; apuntar(); pegadas(); } }),
      interruptor('Flotando', n.flota, con(v => { n.flota = v; pegadas(); })), nodo('div.papeles', { role: 'group', 'aria-label': 'Color' }, ...PAPELES.map(([f, t], i) => nodo('button', { type: 'button', 'aria-label': nombresPapel[i], 'aria-pressed': n.color === i, style: `background:${f};color:${t}`, onclick: () => { n.color = i; apuntar(); pNotas(); } }, 'Aa'))),
      barra('Tamaño', n.letra, 14, 60, 2, con(v => { n.letra = v; pegadas(); })), nodo('div.par', {}, boton('Ver en grande', () => cartel(n)), boton('Borrar', () => { o.notas = o.notas.filter(x => x !== n); apuntar(); pNotas(); })))));
  pegadas();
}
const papel = (n, clase) => nodo('div.' + clase, { style: `background:${PAPELES[n.color][0]};color:${PAPELES[n.color][1]};font-size:${n.letra}px` }, n.foto && nodo('img', { src: n.foto, alt: '' }), n.texto && nodo('p', {}, n.texto));
function cartel(n) { const d = nodo('dialog.cartel', { onclick: () => { d.close(); d.remove(); } }, papel({ ...n, letra: 44, color: n.color === 5 ? 0 : n.color }, 'papel')); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); }

let enMusica = false;
const pestanas = () => nodo('div.lengua', { role: 'tablist' }, ...[[false, 'Voz y chat'], [true, 'Música']].map(([k, t]) => nodo('button', { type: 'button', role: 'tab', 'aria-selected': enMusica === k, onclick: () => { enMusica = k; pAjustes(); } }, t)));
function pMusica() {
  const m = o.musica, l = m.lista, p = musica.pista, sitio = $('#ajustes'); if (!cuenta.puede('musica')) return sitio.replaceChildren(nodo('h1', {}, 'Ajustes'), pestanas(), nodo('p.nota', {}, 'Tu cuenta no tiene la música encendida. Pídesela al administrador.'));
  const falla = nodo('p.falla', { role: 'alert' }), enlace = nodo('input', { type: 'url', inputMode: 'url', value: m.yt, placeholder: 'https://youtube.com/…', autocapitalize: 'none', oninput: e => { m.yt = e.target.value.trim(); } });
  sitio.replaceChildren(...[nodo('h1', {}, 'Ajustes'), pestanas(),
    nodo('h2', {}, 'YouTube'), nodo('p.nota', {}, 'Pega un video o una lista de YouTube o YouTube Music. Se guarda en este teléfono y no hace falta cuenta.'), nodo('label.campo', {}, 'Tu enlace', enlace), falla,
    musica.yt ? boton('Cerrar YouTube', () => musica.cerrarYT()) : boton('Abrir y tocar', () => { m.yt = enlace.value.trim(); apuntar(); despertar(); if (!musica.abrirYT()) falla.textContent = 'Ese enlace no es de un video o lista de YouTube.'; }, false), nodo('p.nota', {}, 'Si no arranca solo, toca el video. En iPhone su volumen se cambia con los botones del teléfono.'),
    nodo('h2', {}, 'Tus canciones'), nodo('p.nota', {}, 'Archivos MP3 o M4A de tu teléfono. Lo descargado dentro de Spotify está bloqueado y no aparece.'),
    p && nodo('div.ficha.tocador', {}, nodo('strong', {}, p.nombre), nodo('div.par', {}, boton('Anterior', () => musica.tocar(m.actual - 1)), boton(musica.sonando ? 'Pausar' : 'Tocar', () => { despertar(); musica.alternar(); }, false), boton('Siguiente', () => musica.tocar(m.actual + 1)))),
    l.length > 0 && nodo('ul.canciones', {}, ...l.map((x, i) => nodo('li' + (i === m.actual ? '.esta' : ''), {}, nodo('button', { type: 'button', onclick: () => { despertar(); musica.tocar(i); } }, x.nombre), nodo('button.quita', { type: 'button', 'aria-label': `Quitar ${x.nombre}`, onclick: () => musica.quitar(i) }, 'Quitar')))),
    nodo('label.boton', {}, 'Añadir canciones', nodo('input.oculto', { type: 'file', accept: 'audio/*,.mp3,.m4a', multiple: true, onchange: e => musica.agregar([...e.target.files]) })),
    nodo('h3', {}, 'Incluidas, sin problemas de derechos'), nodo('div.elige', { role: 'group', 'aria-label': 'Canciones incluidas' }, ...INCLUIDAS.map(([k, t]) => nodo('button', { type: 'button', 'aria-pressed': l.some(x => x.incluida === k), onclick: () => musica.incluir(k, t) }, t))),
    barra('Volumen de la música', Math.round(m.volumen * 100), 0, 100, 5, con(v => { m.volumen = v / 100; musica.volumen(); }), v => `${v} %`), interruptor('Bajarla cuando habla la voz', m.bajar, con(v => { m.bajar = v; })),
    nodo('h2', {}, 'Spotify y otras apps'), nodo('p.nota', {}, 'Pon tu música en Spotify y vuelve aquí. ¿Qué hacemos con ella?'),
    elegir('Spotify y otras apps', [[false, 'Que siga sonando'], [true, 'Pausarla']], o.deFondo, con(v => { o.deFondo = v; sonidoDe(); })), boton('Probar juntos', async () => { despertar(); cola.callar(); await Sonar.tocar('son/magia.mp3', o.alertas.volumen * .8, 3); hablar('Luna te regaló una rosa. Si oyes tu música y a mí, está listo.'); }), nodo('p.nota', {}, 'Si sigue sonando, quita el modo silencio del iPhone para oír la voz. Si la pausas, DoxeoMbl suena aunque esté en silencio e intenta seguir leyendo cuando cambias de app.'),
    nodo('h2', {}, 'Antes de ponerla en vivo'), nodo('p.nota', {}, 'TikTok puede silenciar o cortar un live con canciones que no tienes permiso para usar.')].filter(Boolean));
}
const sonidoDe = () => { Sonar.mezclar(!o.deFondo); o.deFondo ? latido.si() : latido.no(); };
function probarVoz() { despertar(); cola.callar(); hablar(Nucleo.frase({ tipo: 'comentario', nombre: 'Luna', texto: '¿qué juegas hoy?' }, { ...opVoz(), comentarios: true }).texto); }
function estiloVoz() {
  const v = o.voz, caja = nodo('div.suelta', {}), cual = () => ESTILOS.find(e => e[1] === v.tono && e[2] === v.suavidad && e[3] === v.efecto)?.[0], marcar = () => $$('[aria-label="Estilo de la voz"] button', caja).forEach(b => b.setAttribute('aria-pressed', b.textContent === cual()));
  const pintar = () => caja.replaceChildren(nodo('h2', {}, 'Estilo de la voz'), nodo('p.nota', {}, 'Toca uno para oírlo. «Normal» usa la voz de tu teléfono; los demás, la voz de la app, que cambia mucho más.'),
    elegir('Estilo de la voz', ESTILOS.map(e => [e[0], e[0]]), cual(), con(k => { [, v.tono, v.suavidad, v.efecto] = ESTILOS.find(e => e[0] === k); pintar(); $$('.elige button', caja).find(b => b.textContent === k).focus(); probarVoz(); })),
    barra('Tono', v.tono, .6, 1.7, .01, con(x => { v.tono = x; marcar(); }), comoTono), barra('Suavidad', v.suavidad, 0, 1, .05, con(x => { v.suavidad = x; marcar(); }), x => x ? `${Math.round(x * 100)} %` : 'Sin suavizar'),
    nodo('h2', {}, 'Efecto'), elegir('Efecto', EFECTOS, v.efecto, con(k => { v.efecto = k; marcar(); probarVoz(); })));
  pintar(); return caja;
}
function pAjustes() {
  if (enMusica) return pMusica();
  const v = o.voz, lista = voces(), p = cuenta.perfil, cuales = nodo('div.cuales', { hidden: !v.traducir });
  const pintar = () => cuales.replaceChildren(interruptor('La voz dice la traducción', v.leerTraduccion, con(x => { v.leerTraduccion = x; }), 'Apagado, lee el comentario original.'), nodo('p.nota', {}, 'Qué idiomas se traducen. Los que no elijas se quedan como los escribieron.'),
    nodo('div.elige', { role: 'group', 'aria-label': 'Idiomas que se traducen' }, ...[['', 'Todos'], ...Object.entries(Nucleo.IDIOMAS)].map(([k, t]) => nodo('button', { type: 'button', 'aria-pressed': k ? v.idiomas.includes(k) : !v.idiomas.length, onclick: con(e => { v.idiomas = !k ? [] : v.idiomas.includes(k) ? v.idiomas.filter(x => x !== k) : [...v.idiomas, k]; $$('button', e.currentTarget.parentNode).forEach((b, i) => b.setAttribute('aria-pressed', i ? v.idiomas.includes(Object.keys(Nucleo.IDIOMAS)[i - 1]) : !v.idiomas.length)); }) }, t))));
  pintar(); const traduccion = !cuenta.puede('traduccion') ? [] : [nodo('h2', {}, 'Traductor'), interruptor('Traducir comentarios', v.traducir, con(x => { v.traducir = x; cuales.hidden = !x; }), 'Lo que escriban en otro idioma sale también en español. Se manda solo el texto del comentario, sin el nombre.'), cuales];
  const cuantas = nodo('div.suelta', { hidden: v.nombres !== 'corto' }, barra('Letras que dice', v.letras, 1, 10, 1, con(x => { v.letras = x; asi(); }))), oye = nodo('p.nota'), asi = () => { oye.textContent = `Así lo dice: «${Nucleo.frase({ tipo: 'comentario', nombre: 'Lunara', texto: '¿qué juegas hoy?' }, { ...opVoz(), comentarios: true }).texto}»`; }; asi();
  // A quién le lee y desde cuántas monedas.
  const monedas = (t, k) => nodo('label.campo', {}, t, nodo('input', { type: 'number', inputMode: 'numeric', min: 1, max: 1e6, value: v[k], onchange: con(e => { e.target.value = v[k] = enMonedas(+e.target.value); }) }));
  const cuantasDono = monedas('Desde cuántas monedas donadas', 'donaDesde'), soloA = nodo('p.nota', {}, 'A los demás no les lee, pero sus mensajes salen en el chat. A ti y a tus moderadores les lee siempre.'), verA = () => { cuantasDono.hidden = !['donan', 'ambos'].includes(v.quien); soloA.hidden = v.quien === 'todos'; }; verA();
  const aQuien = nodo('div.suelta', { hidden: !v.comentarios }, nodo('h3', {}, 'A quién le lee los comentarios'), elegir('A quién le lee los comentarios', [['todos', 'Todos'], ['siguen', 'Los que me siguen'], ['donan', 'Los que donaron'], ['ambos', 'Me siguen o donaron']], v.quien, con(k => { v.quien = k; verA(); })), cuantasDono, soloA), desdeRegalo = nodo('div.suelta', { hidden: !v.regalos }, monedas('Decir regalos desde estas monedas', 'regaloDesde'));
  $('#ajustes').replaceChildren(nodo('h1', {}, 'Ajustes'), pestanas(), nodo('h2', {}, 'La voz'),
    lista.length ? nodo('label.campo', {}, 'Quién lee', nodo('select', { onchange: con(e => { v.nombre = e.target.value; }) }, ...lista.map(x => nodo('option', { value: x.voiceURI, selected: x.voiceURI === v.nombre }, `${x.name} (${x.lang})`)))) : nodo('p.nota', {}, 'Este navegador todavía no muestra voces en español. En iPhone se añaden en Ajustes, Accesibilidad, Contenido leído, Voces.'),
    boton('Escuchar', probarVoz), barra('Velocidad', v.velocidad, .5, 1.8, .1, con(x => { v.velocidad = x; }), x => `${x.toFixed(1)}×`),
    barra('Pausa entre comentarios', v.pausa, 0, 15, 1, con(x => { v.pausa = x; }), x => x ? `${x} s` : 'Sin pausa'), nodo('p.nota', {}, 'Mientras espera, los regalos sí suenan. Si el chat va rápido, lee los más nuevos.'),
    estiloVoz(),
    nodo('h2', {}, 'Cómo dice los nombres'), elegir('Cómo dice los nombres', [['completo', 'Completo'], ['corto', 'Cortado'], ['nada', 'Sin nombre']], v.nombres, con(k => { v.nombres = k; cuantas.hidden = k !== 'corto'; asi(); })), cuantas, oye,
    nodo('h2', {}, 'Qué lee'), interruptor('Comentarios', v.comentarios, con(x => { v.comentarios = x; aQuien.hidden = !x; })), aQuien, interruptor('Regalos', v.regalos, con(x => { v.regalos = x; desdeRegalo.hidden = !x; })), desdeRegalo, interruptor('Dar las gracias', v.gracias, con(x => { v.gracias = x; })), interruptor('Seguidores nuevos', v.seguidores, con(x => { v.seguidores = x; })), interruptor('Quién entra', v.entradas, con(x => { v.entradas = x; })), interruptor('Saltar lo repetido', v.repetidos, con(x => { v.repetidos = x; }), 'Si alguien manda lo mismo muchas veces, la voz lo dice una sola. En el chat sale todo.'),
    nodo('h2', {}, 'Malas palabras'), interruptor('Taparlas y no leerlas', v.filtrar, con(x => { v.filtrar = x; pintarVariantes(); }), 'Trae insultos de 14 idiomas.'), nodo('label.campo', {}, 'Otras palabras o frases que no quieres, una por línea', nodo('textarea', { rows: 3, value: v.palabras.join('\n'), onchange: con(e => { v.palabras = e.target.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 200); pintarVariantes(); buscarVariantes(); }) })),
    interruptor('En todos los idiomas', v.enTodos, con(x => { v.enTodos = x; pintarVariantes(); buscarVariantes(); }), 'Busca cómo se dicen tus palabras en otros 14 idiomas y también las bloquea.'), nodo('div', { id: 'variantes' }),
    ...silencio.panel(), ...traduccion,
    nodo('h2', {}, 'El chat'), barra('Tamaño de letra', o.letra, 13, 28, 1, con(x => { o.letra = x; letra(); })),
    nodo('h2', {}, 'Tu configuración'), nodo('p.nota', {}, 'Guárdala en un archivo y cárgala en otro teléfono, iPhone o Android. Lleva tus ajustes, tu @, tus ruletas y notas. No lleva contraseñas, audios ni fotos.'),
    boton('Exportar configuración', guardarMio), nodo('label.boton.linea', {}, 'Cargar configuración', nodo('input.oculto', { type: 'file', accept: '.json,application/json', onchange: cargarMio })),
    nodo('h2', {}, 'Tu cuenta'), nodo('p.nota', {}, cuenta.s ? `${cuenta.s.correo}${p?.acceso_hasta && !p.es_admin ? `. Acceso hasta el ${new Date(p.acceso_hasta).toLocaleDateString('es')}` : ''}` : 'Estás viendo la demostración, sin cuenta.'),
    boton(cuenta.s ? 'Salir de mi cuenta' : 'Entrar con mi acceso', () => { parar(); musica.parar(); cuenta.salir(); puerta(); }), nodo('p.nota', {}, 'El juego de la luna y el regalo que cierra tu juego están en la app de Android: Safari no los permite.'));
  pintarVariantes(); buscarVariantes();
  plegar('#ajustes', ['La voz', 'Qué lee']);
}
async function guardarMio() {
  const f = new File([exportarMio()], 'DoxeoMbl-configuracion.json', { type: 'application/json' });
  // En iPhone sale la hoja de compartir: WhatsApp, Archivos, AirDrop…
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(f), a = nodo('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
}
async function cargarMio(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const t = f.size < 1e6 ? await f.text() : '';
  abrirHoja('¿Cambiar tus ajustes por los del archivo?', nodo('p.nota', {}, 'Tus audios y fotos se quedan.'), nodo('div.par', {}, boton('Cargar', () => { const bien = importarMio(t); hoja.close(); pAjustes(); decir(bien ? 'Lista. Este teléfono ya tiene esa configuración.' : 'Ese archivo no es una configuración de DoxeoMbl.'); }, false), boton('No', () => hoja.close())));
}
const letra = () => document.documentElement.style.setProperty('--letra-chat', o.letra + 'px');

// ---------- Pantalla del live: juego con piezas flotantes encima ----------
const flota = { chat: null, ruleta: null, meta: null, bot: null, notas: [] }, capa = $('#flotantes');
/** Una pieza que se arrastra con el dedo y recuerda dónde quedó. */
// De lado sobra ancho y falta alto: cada pieza empieza en otro hueco.
const acostado = () => innerWidth > innerHeight;
function flotar(clave, dentro, x, y, alTocar) {
  const p = nodo('div.pieza', {}, dentro), sitio = leer('doxeombl-sitios', {})[clave] || [x, y]; let a = null;
  // Nunca debajo de la muesca ni de la raya de inicio del iPhone: ahí el dedo mueve el teléfono y no la pieza.
  const lugar = () => { const m = getComputedStyle(capa), n = k => parseFloat(m[k]) || 0, izq = n('paddingLeft') + 4, arr = n('paddingTop') + 4; return { izq, arr, an: Math.max(1, innerWidth - izq - n('paddingRight') - 4 - p.offsetWidth), al: Math.max(1, innerHeight - arr - n('paddingBottom') - 14 - p.offsetHeight) }; };
  const poner = () => { if (puesta && !p.isConnected) return removeEventListener('resize', poner); const h = lugar(); for (const i of [0, 1]) sitio[i] = Math.max(0, Math.min(1, Number(sitio[i]) || 0)); p.style.left = `${h.izq + sitio[0] * h.an}px`; p.style.top = `${h.arr + sitio[1] * h.al}px`; }; let puesta = false;
  p.onpointerdown = e => { if (e.target.closest('input, .asa button')) return; a = { x: e.clientX, y: e.clientY, l: p.offsetLeft, t: p.offsetTop, mueve: false }; p.setPointerCapture(e.pointerId); };
  p.onpointermove = e => { if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; if (!a.mueve && Math.hypot(dx, dy) < 8) return; a.mueve = true; const h = lugar(); sitio[0] = (a.l + dx - h.izq) / h.an; sitio[1] = (a.t + dy - h.arr) / h.al; poner(); };
  p.onpointerup = p.onpointercancel = e => { if (!a) return; const toque = !a.mueve && e.type === 'pointerup'; a = null; guardar('doxeombl-sitios', { ...leer('doxeombl-sitios', {}), [clave]: sitio }); if (toque) alTocar?.(e); };
  new ResizeObserver(poner).observe(p); addEventListener('resize', poner); capa.append(p); puesta = true; poner(); if (clave === 'burbuja') p.style.zIndex = 2; return p;
}
function pegadas() { flota.notas.forEach(p => p.remove()); flota.notas = $('#escena').hidden ? [] : o.notas.filter(n => n.flota && (n.texto || n.foto)).map((n, i) => flotar('nota-' + n.id, papel(n, 'papel'), acostado() ? .42 : .5, (acostado() ? .3 : .4) + i * .12)); }
function ponerChat() {
  if (flota.chat) { flota.chat.p.remove(); flota.chat = null; return; }
  const c = nodo('div.mini-chat'), p = flotar('chat', c, acostado() ? .02 : .05, acostado() ? .82 : .55); flota.chat = { p, pintar() { c.replaceChildren(...[...$('#chat').children].slice(-5).map(x => x.cloneNode(true))); } }; flota.chat.pintar();
}
function flotarMeta() {
  if (flota.meta) { flota.meta.remove(); flota.meta = null; return; }
  flota.meta = flotar('meta', nodo('div.meta', {}, ...meta.barra()), .5, acostado() ? .02 : .08);
}
/** La votación o el sorteo, a la vista de tu público mientras juegas. */
function flotarBot() {
  if (flota.bot) { flota.bot.remove(); flota.bot = null; return; }
  const t = bot.letrero('\n'); if (t) flota.bot = flotar('bot', nodo('div.letrero', {}, t), acostado() ? .1 : .5, acostado() ? 0 : .27);
}
function ponerRuleta() {
  if (flota.ruleta) { flota.ruleta.p.remove(); flota.ruleta = null; return; }
  const l = nodo('canvas.rueda-mini'), sale = nodo('p', { role: 'status' }), r = new Ruleta(l), p = flotar('ruleta', nodo('div.mini-ruleta', {}, l, sale), acostado() ? .76 : .5, acostado() ? .5 : .04, async () => { despertar(); const x = await r.girar(); if (x) { sale.textContent = x; Sonar.tocar('son/fanfarria.mp3', .7, 4); hablar(`Salió: ${x}`); } });
  flota.ruleta = { p, pintar() { r.poner((o.ruletas[o.ruleta] || o.ruletas[0]).opciones); } }; flota.ruleta.pintar();
}
let burbuja = null;
/** El juego puede tapar toda la pantalla o dejar la página a la vista. */
function tamanoJuego(grande, tocado) {
  if (tocado) guardar('doxeombl-juego', grande ? 'grande' : 'normal');
  document.body.style.setProperty('--cabeza', `${$('header').offsetHeight}px`); document.body.classList.toggle('juego-normal', !grande);
  // El iPhone no deja a una página quitar sus barras: ahí «grande» es todo lo que el navegador da.
  if (tocado && grande && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); else if (!grande && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
const musica = new Musica({ o: o.musica, apuntar, baul, fuente: a => Sonar.fuente(a), flotar, nodo, decir, alCambiar: () => { if (enMusica && document.body.dataset.pagina === 'ajustes') pMusica(); } });
addEventListener('message', e => musica.oir(e)); Sonar.mezclar(!o.deFondo);
/** Sin dejar huella en el historial: si no, «atrás» movía el juego por dentro en vez de cerrarlo. */
function llevar(ruta) { $('#escena').dataset.ruta = ruta; $('#escena iframe').contentWindow.location.replace(ruta ? new URL(ruta, location.href).href : 'about:blank'); }
function abrir(ruta) {
  despertar(); tamanoJuego(leer('doxeombl-juego', 'grande') !== 'normal'); $('#escena').hidden = false; document.body.classList.add('en-escena'); llevar(ruta); vigilia(); pegadas(); if (!history.state?.escena) history.pushState({ escena: 1 }, ''); apuntaVivo();
  burbuja = flotar('burbuja', nodo('button.burbuja', { type: 'button', 'aria-label': 'Menú de DoxeoMbl' }, nodo('img', { src: 'img/emblema.webp', alt: '', draggable: false })), .98, .5, menu);
  $('button', burbuja).onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menu(); } };
}
function cerrar(atras) {
  if ($('#escena').hidden) return; $('#escena').hidden = true; document.body.classList.remove('en-escena'); llevar(''); document.body.classList.remove('juego-normal', 'menu-juego'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); burbuja?.remove(); if (flota.chat) ponerChat(); if (flota.ruleta) ponerRuleta(); if (flota.meta) flotarMeta(); if (flota.bot) flotarBot(); pegadas(); if (!atras && history.state?.escena) history.back();
}
addEventListener('popstate', () => { const juego = !$('#escena').hidden, hojaAbierta = hoja.open; hoja.close(); cerrar(true); if (juego) apuntaVivo(); else if (conexion.usuario && !history.state?.vivo) hojaAbierta ? guardia() : quiereSalir(); });
addEventListener('message', e => { if (e.origin === location.origin && e.data === 'doxeombl-salir') cerrar(); else if (e.origin === location.origin && /^doxeombl-(grande|normal)$/.test(e.data)) tamanoJuego(e.data === 'doxeombl-grande', true); else if (e.origin === location.origin && /^doxeombl-(sin-)?menu$/.test(e.data)) document.body.classList.toggle('menu-juego', e.data === 'doxeombl-menu'); });
/** Todo de una vez: deja de leer, calla la voz y la música y quita lo que haya encima. */
function apagar() {
  const dice = () => decir('DoxeoMbl está apagado. Conecta cuando quieras.');
  // Cerrar el juego vuelve atrás en el historial y eso cierra las hojas: el aviso sale después.
  if (history.state?.escena) addEventListener('popstate', dice, { once: true }); else dice();
  parar(); musica.parar(); cerrar();
}
function menu() {
  const si = f => () => { hoja.close(); f(); };
  abrirHoja('Encima de tu pantalla', interruptor('Chat', !!flota.chat, () => ponerChat()), interruptor('Ruleta', !!flota.ruleta, () => ponerRuleta()), o.meta && interruptor('Meta', !!flota.meta, () => flotarMeta()), bot.letrero() && interruptor(bot.voto?.abierto ? 'Votación' : 'Sorteo', !!flota.bot, () => flotarBot()), bot.voto?.abierto && boton('Cerrar votación', si(() => cambioBot(bot.cerrarVoto()))), !bot.voto?.abierto && bot.sorteo?.abierto && bot.sorteo.gente.size > 0 && boton('Sacar ganador', si(sacarGanador)), cuenta.puede('musica') && o.musica.lista.length > 0 && interruptor('Música', musica.sonando, () => { despertar(); musica.alternar(); }), cuenta.puede('musica') && o.musica.yt && interruptor('YouTube', !!musica.yt, v => { v ? musica.abrirYT() : musica.cerrarYT(); }), interruptor('Voz', o.voz.si, con(v => { o.voz.si = v; if (!v) cola.callar(); mandos(); })),
    ...o.notas.filter(n => n.texto || n.foto).map(n => interruptor(n.texto.slice(0, 30) || 'Foto', n.flota, con(v => { n.flota = v; pegadas(); }))), nodo('p.nota', {}, 'Arrastra cada pieza a donde quieras.'),
    nodo('div.par', {}, boton('Salir del juego', si(() => cerrar())), boton('Seguir', () => hoja.close(), false)), boton('Apagar DoxeoMbl', si(apagar)));
}

// ---------- Panel del administrador ----------
const panel = new Panel({ sitio: $('#panel'), nodo, boton, interruptor, elegir, abrirHoja, cerrarHoja: () => hoja.close(), pedir: (a, d) => cuenta.admin(a, d), exportar, nuevoCorreo: c => { cuenta.s.correo = c; guardar('doxeombl-sesion', cuenta.s); } });
const manda = () => !!cuenta.perfil?.es_admin && !cuenta.motivo();

// ---------- Moverse ----------
const PAGINAS = { alertas: pAlertas, jugar: pJugar, notas: pNotas, ajustes: pAjustes, panel: () => { panel.pintar(); panel.ver(); } };
const altura = {};
function ir(p) {
  // Tocar otra vez la misma sección sube; al volver a una, sigue donde estaba.
  const de = document.body.dataset.pagina, misma = de === p; if (!misma) altura[de] = scrollY;
  $('nav [data-p=panel]').hidden = !manda(); if (p === 'panel' && !manda()) p = 'live';
  document.body.dataset.pagina = p; $$('nav button').forEach(b => b.dataset.p === p ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const q = p === 'live' ? 'alertas' : p; $$('#paginas > section').forEach(s => { s.hidden = s.id !== q; }); PAGINAS[q](); scrollTo({ top: misma ? 0 : altura[p] || 0, behavior: 'instant' }); if (p === 'live' && escrito.pegado) escrito.abajo(); if (p !== 'live' && innerWidth < 980) escenario.caja.classList.add('chica');
}
$$('nav button').forEach(b => { b.onclick = () => ir(b.dataset.p); });
const mandos = () => { $('#b-voz').setAttribute('aria-pressed', o.voz.si); $('#b-voz span').textContent = o.voz.si ? 'Voz' : 'Sin voz'; $('#volumen').value = o.voz.volumen * 100; };
$('#b-voz').onclick = () => { o.voz.si = !o.voz.si; if (!o.voz.si) cola.callar(); apuntar(); mandos(); };
$('#volumen').oninput = e => { o.voz.volumen = e.target.value / 100; apuntar(); };
$('#b-parar').onclick = parar;
$$('#vistas button').forEach(b => { b.onclick = () => { vista = b.dataset.v; $$('#vistas button').forEach(x => x.setAttribute('aria-selected', x === b)); $('#chat').hidden = vista !== 'chat'; $('#tabla').hidden = vista === 'chat'; if (vista === 'chat' && escrito.pegado) escrito.abajo(); else escrito.boton(); tabla(); }; });
$('#b-demo').onclick = () => { despertar(); demostrar(); };
$('#conectar').onsubmit = e => {
  e.preventDefault(); despertar(); const u = e.target.usuario.value.trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9._]{2,24}$/.test(u)) { $('#falla').textContent = 'Escribe tu usuario de TikTok sin espacios, como sale en tu perfil.'; return; }
  if (!cuenta.s) return puerta('Para leer un live de verdad, entra con tu acceso.'); const m = cuenta.motivo(); if (m) { $('#falla').textContent = m; return; }
  o.usuario = u; apuntar(); escrito.limpiar(); if (u !== libreta.usuario) { clasif = new Clasificacion(); sala = ''; likes = 0; libreta = new Nucleo.Libreta(); } conexion.abrir(u); guardia(); latido.si(); apuntaVivo();
};

function puerta(m = '') { document.body.dataset.pagina = 'live'; $('#app').hidden = true; $('#cerrada').hidden = true; $('#puerta').hidden = false; $('#puerta .falla').textContent = m; }
function dentro() {
  $('#puerta').hidden = true; $('#cerrada').hidden = true; $('#app').hidden = false; $('#conectar').usuario.value = o.usuario; mandos(); letra(); $('#vistas button').click(); ir(location.hash === '#flotante' ? 'live' : document.body.dataset.pagina || 'live'); alEstado('parado');
}
async function revisar() {
  if (!cuenta.s) return;
  try {
    const p = await cuenta.actualizar(); if (!p.es_admin && p.config && p.config_version > o.repartida) { importar(p.config); o.repartida = p.config_version; apuntar(); mandos(); }
    ir(document.body.dataset.pagina || 'live'); $('#falla').textContent = cuenta.motivo() || ''; await alDia();
  } catch (e) { if (!cuenta.s) puerta(e.message); else $('#falla').textContent = e.message; }
}
/** Cada 3 minutos, y al volver a la página: lo que cambie el administrador se nota sin cerrar y abrir. */
async function alDia() {
  if (!cuenta.s) return;
  try {
    const antes = JSON.stringify(cuenta.perfil), p = await cuenta.actualizar(), s = await cuenta.servicio(), motivo = cuenta.motivo(), cierra = !!s?.mantenimiento && !p.es_admin;
    if (!p.es_admin && p.config && p.config_version > o.repartida) { importar(p.config); o.repartida = p.config_version; apuntar(); mandos(); }
    if ((cierra || motivo) && conectado()) parar();
    if (cierra) { cerrar(); $('#app').hidden = true; $('#cerrada').hidden = false; $('#cerrada .nota').textContent = s.mensaje || 'Volvemos en un rato. Esta pantalla se quita sola cuando esté listo.'; return; }
    if (!$('#cerrada').hidden) { dentro(); return; }
    if (antes === JSON.stringify(p)) return; if (!cuenta.puede('musica')) musica.parar();
    const aqui = document.body.dataset.pagina, q = aqui === 'live' ? 'alertas' : aqui; $('nav [data-p=panel]').hidden = !manda(); if (aqui === 'panel' ? !manda() : false) ir('live'); else if (aqui !== 'panel' && !$('#paginas').contains(document.activeElement)) PAGINAS[q]();
    $('#falla').textContent = motivo || '';
  } catch (e) { if (!cuenta.s) { parar(); cerrar(); puerta(e.message); } }
}
setInterval(() => { if (!document.hidden || conectado()) alDia(); }, 180000);
setInterval(() => { if (document.hidden || !cuenta.s) return; if (!$('#cerrada').hidden) alDia(); else if (document.body.dataset.pagina === 'panel' && $('#escena').hidden) panel.alDia(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) alDia(); });
$('#entrar').onsubmit = async e => {
  e.preventDefault(); const f = e.target, b = $('.boton', f), falla = $('.falla', f); b.disabled = true; b.textContent = 'Entrando…'; falla.textContent = '';
  try { await cuenta.entrar(f.correo.value, f.clave.value); f.clave.value = ''; dentro(); revisar(); } catch (x) { falla.textContent = x.message; }
  b.disabled = false; b.textContent = 'Entrar';
};
$('#ver-clave').onclick = e => { const b = e.currentTarget, i = b.previousElementSibling, ve = i.type === 'password'; i.type = ve ? 'text' : 'password'; b.textContent = ve ? 'Tapar' : 'Ver'; b.setAttribute('aria-pressed', ve); };
$('#sin-cuenta').onclick = () => { despertar(); dentro(); demostrar(); };
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { if (document.body.dataset.pagina === 'ajustes') pAjustes(); };
// La web se guarda en el teléfono (menos de 1 MB): la próxima vez abre al momento.
if ('serviceWorker' in navigator) setTimeout(() => navigator.serviceWorker.register('avisos.js').catch(() => {}), 2500);
apuntar(); Promise.race([document.fonts.load('20px Lilita'), new Promise(r => setTimeout(r, 700))]).finally(() => { if (location.hash === '#demo') { dentro(); demostrar(); } else if (cuenta.s) { dentro(); retomar(); revisar(); } else puerta(); });
})();
