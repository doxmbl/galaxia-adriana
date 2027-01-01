// Avisos de regalos para iPhone: mientras la persona juega, este servidor escucha su live y manda el letrero.
// Todas las cuentas viven en un solo objeto, «casa»: el plan gratis cobra el tiempo encendido por objeto, no por persona.
// Solo escucha con DoxeoMbl detrás o con la pantalla flotante abierta, y olvida todo al terminar.
import { DurableObject } from 'cloudflare:workers';
import { empujar, valida } from './empuje.js';
import { Nucleo, Hablador } from './nucleo.js';
import { Ventana, FORMAS, TROZO } from './ventana.js';
import voz from './voz/voz.wasm'; import imagen from './voz/imagen.wasm'; import ta from './voz/ta.bin'; import sg from './voz/sg.bin'; import puntos from './voz/letras.bin'; import dibujos from './voz/dibujos.bin'; import letras from './voz/letras.json';
const PIEZAS = { voz, imagen, ta, sg, puntos, dibujos, letras };

const CUENTAS = 'https://mqkhkywzedvcnlgbdlou.supabase.co', PUBLICA = 'sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w', EULER = 'wss://ws.eulerstream.com/';
const SIN_NOTICIAS = 150000, TOPE = 6 * 3600000, LATIDO = 20000, SEPARA = 6000, SEPARA_CHAT = 10000, SIN_VER = 40000;
// El plan gratis da 100 000 pedidos al día para todo. Desde AHORRO, o con varias pantallas a la vez, el video va en trozos dobles (la mitad de pedidos); en LIMITE se cierra, para que la página siga viva.
const AHORRO = 30000, LIMITE = 88000, SIN_CUPO = 'Se acabó el cupo de hoy.', JUNTAS = 3;

/** Lo que la persona escribió para cada alerta: [primer renglón, segundo renglón]. */
const textosDe = t => t && typeof t === 'object' ? Object.fromEntries(Object.entries(t).slice(0, 40).filter(([k, x]) => /^[a-z]{2,20}$/.test(k) && Array.isArray(x)).map(([k, x]) => [k, [String(x[0] || '').slice(0, 60), String(x[1] || '').slice(0, 100)]])) : {};
export class Avisos extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.cuentas = new Map(); this.marcos = new Map(); this.horas = new Map(); this.uso = { dia: 0, n: 0 };
    ctx.blockConcurrencyWhile(async () => {
      if (!ctx.id.equals(env.AVISOS.idFromName('casa'))) { await ctx.storage.deleteAlarm(); await ctx.storage.deleteAll(); return; } // de cuando había uno por cuenta
      this.uso = await ctx.storage.get('uso') || this.uso; for (const [k, e] of await ctx.storage.list({ prefix: 'e/' })) { const id = k.slice(2); this.de(id).e = e; this.horas.set(id, Date.now() + 1000); } if (this.horas.size) await this.despertador();
    });
  }
  /** Cada cuenta cree que tiene su propio almacén y su propio despertador. */
  de(id) {
    let c = this.cuentas.get(id); if (c) return c; const s = this.ctx.storage;
    c = new Cuenta({ id, waitUntil: p => this.ctx.waitUntil(p), storage: { get: k => s.get(`${k}/${id}`), put: (k, v) => s.put(`${k}/${id}`, v), delete: k => s.delete(`${k}/${id}`), setAlarm: t => { this.horas.set(id, t - Date.now() > 15000 ? Math.ceil(t / 5000) * 5000 : t); // los repasos van juntos; lo que espera alguien, a su hora
      return this.despertador(); }, deleteAlarm: async () => { this.horas.delete(id); } } }, this.env, this);
    this.cuentas.set(id, c); return c;
  }
  async despertador() { if (this.sonando || !this.horas.size) return; const t = Math.min(...this.horas.values()); if (!this.puesto || t < this.puesto || this.puesto < Date.now()) { this.puesto = t; await this.ctx.storage.setAlarm(t); } }
  async alarm() {
    this.sonando = true; this.puesto = 0; this.gasta(); const ahora = Date.now();
    try { await Promise.all([...this.horas].filter(([, t]) => t <= ahora + 500).map(async ([id]) => { this.horas.delete(id); const c = this.cuentas.get(id); try { await c?.alarm(); } catch (x) { console.error('Falló una cuenta', x.message); this.horas.set(id, ahora + LATIDO); } if (c && !c.e && !this.horas.has(id)) this.cuentas.delete(id); })); } finally { this.sonando = false; }
    await this.despertador();
  }
  gasta() { const dia = Math.floor(Date.now() / 864e5); if (this.uso.dia !== dia) this.uso = { dia, n: 0 }; if (++this.uso.n % 10 === 0) this.ctx.waitUntil(this.ctx.storage.put('uso', this.uso)); return this.uso.n; }
  /** Con muchas pantallas a la vez, las nuevas van en cinta: la que menos memoria pide. */
  apretado(tope = 50e6) { let n = 0; for (const c of this.cuentas.values()) n += c.pantalla?.peso() || 0; return n > tope; }
  /** Mejor oír cuatro segundos más tarde que quedarse sin cupo a media noche. */
  ahorra() { if (this.uso.n >= AHORRO) return true; let n = 0; for (const c of this.cuentas.values()) if (c.viva()) n++; return n >= JUNTAS; }
  async estado(id) { this.gasta(); return { ...await this.de(id).estado(), uso: this.uso.n }; }
  async perdido(id, hace) { this.gasta(); return this.de(id).perdido(hace); }
  async pedir(id, accion, d, token) { this.gasta(); return this.de(id).pedir(accion, d, token); }
  async ventana(id, d, token) { this.gasta(); return this.de(id).ventana(d, token); }
  /** El marco para la computadora: LIVE Studio lo abre con una clave y aquí le llega el live. */
  elMarco(id) { let m = this.marcos.get(id); if (!m) this.marcos.set(id, m = new Marco(id, this)); return m; }
  async marco(id, d) { this.gasta(); const m = this.elMarco(id); try { return await (d.accion === 'crear' ? m.crear(d) : m.poner(d.clave, d.o)); } finally { m.descansar(); } }
  async fetch(pedido) {
    this.gasta(); const [, , id, clave] = new URL(pedido.url).pathname.split('/'), m = this.elMarco(id); if (!await m.vale(clave)) { m.descansar(); return new Response(null, { status: 404 }); }
    const { 0: suya, 1: mia } = new WebSocketPair(); mia.accept(); m.entra(mia); return new Response(null, { status: 101, webSocket: suya });
  }
  async ver(id, clave, que) { this.gasta(); return this.cuentas.get(id)?.ver(clave, que) ?? null; }
}

/** Un marco abierto en LIVE Studio. Tiene su propia sesión, aparte de la del teléfono, y solo escucha mientras alguien lo mira. */
class Marco {
  constructor(id, casa) { this.id = id; this.casa = casa; this.vistas = new Set(); this.fallos = 0; this.vaciar(); }
  vaciar() { this.ultimos = {}; this.totales = new Map(); this.mejor = null; }
  get almacen() { return this.casa.ctx.storage; }
  async cargar() { return this.m ||= await this.almacen.get('m/' + this.id); }
  async guardar(m) { this.m = m; await this.almacen.put('m/' + this.id, m); }
  async vale(clave) { return (await this.cargar())?.clave === clave; }
  async crear(d) {
    const usuario = String(d.usuario || '').trim().replace(/^@/, '').toLowerCase(), antes = await this.cargar(); if (!/^[a-z0-9._]{2,24}$/.test(usuario) || !/^[\w-]{6,200}$/.test(d.renovar || '')) return null;
    if (antes?.usuario !== usuario) this.vaciar();
    await this.guardar({ clave: antes?.clave || crypto.randomUUID().replaceAll('-', ''), usuario, renovar: d.renovar, token: d.token, hasta: caduca(d.token), o: limpio(d.o) });
    this.soltar(); this.fallos = 0; this.repartir({ o: this.m.o }); this.escuchar(); return `${this.id}/${this.m.clave}`;
  }
  async poner(clave, o) { if (!await this.vale(clave)) return null; await this.guardar({ ...this.m, o: limpio(o) }); this.repartir({ o: this.m.o }); return true; }
  repartir(x) { const t = JSON.stringify(x); for (const w of this.vistas) try { w.send(t); } catch { this.sale(w); } }
  entra(w) {
    if (this.vistas.size >= 3) { const v = this.vistas.values().next().value; this.sale(v); try { v.close(1000); } catch { /* ya */ } }
    this.vistas.add(w); w.addEventListener('close', () => this.sale(w)); w.addEventListener('error', () => this.sale(w));
    w.send(JSON.stringify({ o: this.m.o, ultimos: { ...this.ultimos, mejor: this.mejor } })); this.escuchar();
  }
  sale(w) { this.vistas.delete(w); this.descansar(); }
  descansar() { if (this.vistas.size) return; this.soltar(); if (this.casa.marcos.get(this.id) === this) this.casa.marcos.delete(this.id); }
  soltar() { const w = this.ws; this.ws = null; clearInterval(this.reloj); clearTimeout(this.luego); try { w?.close(1000); } catch { /* ya */ } }
  /** Cada vez más despacio: LIVE Studio puede quedarse abierto todo el día sin live. */
  otra(ms) { clearTimeout(this.luego); if (this.vistas.size) this.luego = setTimeout(() => this.escuchar(), ms ?? Math.min(120000, 5000 * 2 ** this.fallos++)); }
  async sesion() {
    const m = this.m; if (m.hasta > Date.now() + 60000) return m.token; if (!m.renovar) return null;
    const r = await fetch(`${CUENTAS}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: PUBLICA, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: m.renovar }) });
    if (r.status >= 400 && r.status <= 403) { await this.guardar({ ...this.m, renovar: '', token: '', hasta: 0 }); return null; } if (!r.ok) throw new Error('sesion ' + r.status);
    const j = await r.json(); await this.guardar({ ...this.m, token: j.access_token, renovar: j.refresh_token, hasta: caduca(j.access_token) }); return j.access_token;
  }
  async escuchar() {
    if (this.ws || this.abriendo || !this.vistas.size) return; this.abriendo = true;
    try {
      const { usuario } = this.m, token = await this.sesion(); if (!token) return; // hay que entrar otra vez en la página del marco
      const r = await fetch(`${CUENTAS}/functions/v1/pase`, { method: 'POST', headers: { apikey: PUBLICA, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ usuario }) });
      if (r.status === 401) this.m.hasta = 0; if (!r.ok) return this.otra(r.status === 403 ? 600000 : undefined);
      const { pase } = await r.json(); if (!this.vistas.size) return; if (this.m.usuario !== usuario) return this.otra(100);
      const w = this.ws = new WebSocket(`${EULER}?uniqueId=${encodeURIComponent(usuario)}&jwtKey=${encodeURIComponent(pase)}`), lector = new Nucleo.Lector(), oir = l => { if (w === this.ws) l.forEach(x => this.toca(x)); };
      this.reloj = setInterval(() => oir(lector.vencidos()), 1000);
      w.addEventListener('message', m => { if (w !== this.ws || typeof m.data !== 'string') return; if (m.data.includes('"Webcast')) this.fallos = 0; oir(lector.leer(m.data)); });
      const cae = () => { if (w !== this.ws) return; this.soltar(); this.otra(); }; w.addEventListener('close', cae); w.addEventListener('error', cae);
    } catch (x) { console.error('El marco no pudo escuchar', x.name); this.otra(); } finally { this.abriendo = false; }
  }
  toca(x) {
    if (x.tipo === 'sala') { if (this.sala && x.sala !== this.sala) { this.vaciar(); this.repartir({ nuevo: true }); } this.sala = x.sala; return; }
    if (x.reciente === false || !['regalo', 'seguidor', 'comentario'].includes(x.tipo) || (x.tipo === 'comentario' && !this.m.o.datos.includes('comentario'))) return;
    const filtro = FILTRO ||= new Nucleo.Filtro(), e = { tipo: x.tipo, id: String(x.id || x.usuario || ''), nombre: filtro.tapar(Nucleo.nombreLimpio(x.nombre, x.usuario)).slice(0, 40) };
    if (x.tipo === 'comentario') { if (Date.now() - (this.dijo || 0) < 2000) return; this.dijo = Date.now(); e.texto = filtro.tapar(x.texto).slice(0, 120); }
    if (x.tipo === 'regalo') { e.regalo = Nucleo.regalo(x.regalo, x.cantidad); e.cantidad = 1; e.monedas = Number(x.monedas) || 0; e.total = (this.totales.get(e.id) || 0) + e.monedas; this.totales.set(e.id, e.total); if (e.total >= (this.mejor?.total || 0)) this.mejor = { nombre: e.nombre, total: e.total }; }
    this.ultimos[e.tipo] = e; this.repartir({ e });
  }
}
let FILTRO = null;
const caduca = t => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 || 0; } catch { return 0; } };
/** Lo que se guarda del aspecto: solo lo conocido y corto. */
function limpio(o = {}) {
  const t = (v, n) => String(v ?? '').slice(0, n), num = (v, a, b, d) => Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; o ||= {};
  return { estilo: t(o.estilo, 12), titulo: t(o.titulo, 22), redes: (Array.isArray(o.redes) ? o.redes : []).slice(0, 3).map(r => [t(r?.[0], 12), t(r?.[1], 24)]), datos: (Array.isArray(o.datos) ? o.datos : []).slice(0, 4).map(x => t(x, 12)), alto: num(o.alto, 24, 38, 30), largo: o.largo === true, floja: o.floja !== false };
}

class Cuenta {
  constructor(ctx, env, casa) { this.ctx = ctx; this.env = env; this.casa = casa; this.e = null; this.ws = null; this.junta = []; this.chat = []; this.ultimo = 0; this.vista = 0; this.trozos = new Map(); this.saltos = []; this.libro = []; this.repetidos = new Nucleo.Repetidos(); this.bot = new Nucleo.Bot(); }

  /** Para saber en qué punto falla: qué contestó Apple al último aviso y si se está oyendo el live. */
  async estado() { return { codigo: await this.ctx.storage.get('codigo') || 0, enLive: !!this.ws && !!this.oye }; }
  /** Lo que se oyó mientras el teléfono tenía la página dormida: para que la meta, el resumen y quién donó más queden completos. */
  perdido(hace) {
    const desde = Date.now() - Math.max(0, Math.min(TOPE, Number(hace) || 0)), s = { monedas: 0, seguidores: 0, likes: 0, comentarios: 0, pico: 0, gente: [] }, g = new Map();
    for (const x of this.libro) if (x.t > desde) {
      if (x.que === 'pico') s.pico = Math.max(s.pico, x.n); else s[x.que] += x.n;
      if (x.que === 'monedas') { const y = g.get(x.id) || { id: x.id, nombre: x.nombre, usuario: x.usuario, monedas: 0 }; y.monedas += x.n; g.set(x.id, y); }
    }
    s.gente = [...g.values()].sort((a, b) => b.monedas - a.monedas).slice(0, 100); s.bot = this.bot.datos(); return s;
  }
  apuntar(x) {
    const que = { monedas: 'monedas', seguidor: 'seguidores', likes: 'likes', comentario: 'comentarios', viendo: 'pico' }[x.tipo]; if (!que || x.viejo || x.reciente === false) return;
    const t = Date.now(), n = Math.max(0, Number({ monedas: x.monedas, likes: x.cantidad, viendo: x.cuantos }[x.tipo] ?? 1) || 0), id = que === 'monedas' ? String(x.id) : '', u = this.libro.findLast(y => y.que === que);
    if (u && t - u.t0 < 2000 && u.id === id) { u.n = que === 'pico' ? Math.max(u.n, n) : u.n + n; u.t = t; return; }
    this.libro.push({ t, t0: t, que, n, id, ...(id && { nombre: String(x.nombre || '').slice(0, 60), usuario: String(x.usuario || '').slice(0, 30) }) }); if (this.libro.length > 2000) this.libro.shift();
  }
  /** «aqui»: la página está delante. «detras»: se fue a otra app. «fin»: dejó de leer. «probar»: un aviso en diez segundos. */
  async pedir(accion, d, token) {
    const ahora = Date.now(), suscripcion = valida(d.suscripcion || {});
    if (accion === 'fin') { this.libro = []; this.bot = new Nucleo.Bot(); await this.olvidar(); return 200; }
    if (!suscripcion && accion !== 'ventana') return 400;
    if (accion === 'probar') { await this.ctx.storage.delete('codigo'); await this.guardar({ ...this.e, suscripcion, prueba: ahora + 10000 }); await this.ctx.storage.setAlarm(ahora + 10000); return 200; }
    const usuario = String(d.usuario || '').toLowerCase(); if (!/^[a-z0-9._]{2,24}$/.test(usuario)) return 400;
    const t = Number(d.t) || 0, v = accion === 'ventana'; if (!v && this.e?.t > t && this.e.usuario) return 200; // llegó tarde y desordenado
    const detras = accion === 'detras'; if (this.e?.usuario !== usuario) { this.soltar(); this.apagar(); this.libro = []; this.bot = new Nucleo.Bot(); }
    await this.guardar({ usuario, token, suscripcion: v && d.avisos === false ? null : suscripcion || this.e?.suscripcion, ventana: this.e?.ventana, voz: v ? opcionesVoz(d) : this.e?.voz, t: Math.max(t, v && this.e?.t || 0), detras, visto: ahora, prueba: this.e?.prueba, fallos: 0, desde: Math.max(1, Math.min(1e6, Number(d.desde) || 1)), seguidor: d.seguidor === true, comentarios: d.comentarios === true, textos: v || d.textos ? textosDe(d.textos) : this.e?.textos, bot: d.bot ? { ...Nucleo.Bot.limpio(d.bot), ...abiertoDe(d.bot) } : this.e?.bot, silenciados: (Array.isArray(d.silenciados) ? d.silenciados : []).slice(0, 200).map(x => String(x).slice(0, 30)), repetidos: d.repetidos !== false, palabras: d.filtrar === false ? null : (Array.isArray(d.palabras) ? d.palabras : []).slice(0, 400).map(x => String(x).slice(0, 40)) });
    this.bot.seguir(this.e.bot);
    // La forma también se cambia desde Safari: la de la app solo manda cuando cambia allí.
    const forma = Object.hasOwn(FORMAS, d.forma) ? d.forma : 'cinta', w = this.e.ventana; if (v && (!w || w.pedida !== forma)) { this.apagar(); await this.guardar({ ...this.e, ventana: { clave: w?.clave || crypto.randomUUID().replaceAll('-', ''), forma, pedida: forma, n0: w?.n0 || 0 } }); }
    if (this.oyendo()) this.ctx.waitUntil(this.escuchar()); else this.soltar();
    await this.siguiente(); return 200;
  }
  /** La clave con la que Safari abre la mini pantalla sin tener que entrar otra vez. */
  async ventana(d, token) { const n = await this.pedir('ventana', d, token); return n === 200 && this.e?.ventana ? { clave: `${this.ctx.id}/${this.e.ventana.clave}` } : null; }
  viva() { return !!this.e?.ventana && Date.now() - this.vista < SIN_VER; }
  oyendo() { return !!this.e?.usuario && (this.e.detras || this.viva()); }
  apagar() { this.pantalla?.cerrar(); this.pantalla = null; this.trozos.clear(); this.hecho = 0; }
  /** Lo que pide el video: la lista de trozos o uno de ellos. Mientras los pida, se escucha el live. */
  async ver(clave, que) {
    const e = this.e; if (!e?.ventana || e.ventana.clave !== clave) return null; const ahora = Date.now(), estaba = this.viva(); this.vista = ahora;
    if (!estaba) { this.bot.desde = ahora; this.ctx.waitUntil(this.escuchar()); await this.ctx.storage.setAlarm(ahora + LATIDO); }
    if (que === 'hola') { this.pantalla?.poner({}, 'Pantalla flotante lista. Te leo el chat.'); return true; }
    if (Object.hasOwn(FORMAS, que)) { if (que !== e.ventana.forma) { this.apagar(); await this.guardar({ ...e, ventana: { ...e.ventana, forma: que } }); } return true; }
    if (que !== 'lista') { const n = Number(que), x = this.trozos.get(n); if (!x || e.ventana.largo !== 2) return x || null; const y = this.trozos.get(n + 1), z = new Uint8Array(x.length + y.length); z.set(x); z.set(y, x.length); return z; }
    const lleno = this.casa.uso.n >= LIMITE; if (!this.pantalla && (lleno || this.casa.apretado(88e6))) { // sin memoria se caerían todas
      this.vista = 0; return 'cupo'; }
    const real = Math.floor(ahora / TROZO), va = real - (e.ventana.n0 || real - 10); let w = e.ventana;
    if (!this.pantalla) {
      // Al abrir se elige el largo de los trozos; la numeración sigue siempre hacia delante.
      const largo = this.casa.ahorra() ? 2 : 1; if (w.largo !== largo) { w = { ...w, n0: real - va, largo, base: w.largo ? Math.floor(w.base + (va - w.corte) / w.largo) + 10 : va, corte: va }; await this.guardar({ ...this.e, ventana: w }); }
      this.pantalla ||= new Ventana(PIEZAS, this.casa.apretado() ? 'cinta' : w.forma, e.usuario); this.cierra = 0;
    }
    if (lleno && !this.cierra) { this.cierra = va + 6; this.pantalla.cola = []; this.pantalla.poner({}, SIN_CUPO + (e.suscripcion ? ' Los regalos te llegan como aviso.' : '')); }
    this.pantalla.avisar(lleno ? SIN_CUPO : e.caducado === e.token ? 'Abre DoxeoMbl un momento para seguir.' : this.sinLive ? 'No encuentro tu live. ¿Ya empezó?' : '');
    const L = w.largo, c = w.corte + Math.floor((va - w.corte) / L) * L; if (!this.hecho || va - this.hecho > 6) { this.hecho = c - 2 * L - 1; this.saltos.push(c - 2 * L); }
    while (this.hecho < c + L - 1) { const n = ++this.hecho; this.trozos.set(n, this.pantalla.trozo(n, this.e.voz)); this.trozos.delete(n - 20); }
    const l = [...this.trozos.keys()].filter(n => n > c - 6 * L && (n - w.corte) % L === 0), s = L * TROZO / 1000, fin = this.cierra && va >= this.cierra;
    if (fin) { this.apagar(); this.vista = 0; await this.guardar({ ...this.e, detras: !!this.e.suscripcion, comentarios: false }); await this.siguiente(); }
    return `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${Math.ceil(s)}\n#EXT-X-MEDIA-SEQUENCE:${w.base + (l[0] - w.corte) / L}\n#EXT-X-DISCONTINUITY-SEQUENCE:${this.saltos.filter(n => n < l[0]).length}\n${l.map(n => `${this.saltos.includes(n) ? '#EXT-X-DISCONTINUITY\n' : ''}#EXTINF:${s.toFixed(3)},\n${n}.ts\n`).join('')}${fin ? '#EXT-X-ENDLIST\n' : ''}`;
  }
  /** Los dos renglones de una alerta, con lo que la persona cambió en el lector. */
  renglones(x, quien) {
    const regalo = x.tipo === 'regalo', que = regalo ? Nucleo.regalo(x.regalo, x.cantidad) : 'empezó a seguirte', [t, l] = this.e.textos?.[regalo ? Nucleo.escena(x.regalo, x.monedas).clave : 'seguidor'] || [], pon = y => (y || '').replaceAll('{nombre}', quien).replaceAll('{regalo}', que).trim();
    return [pon(t) || quien, pon(l) || (regalo ? `te regaló ${que}` : que), !!(t || l)];
  }
  /** Todo lo que pasa en el live, escrito y dicho igual que en el lector. */
  mostrar(x, b) {
    if (x.reciente === false || !['comentario', 'regalo', 'seguidor', 'entrada'].includes(x.tipo)) return;
    const v = this.e.voz || {}, filtro = this.filtro(), tapa = t => filtro ? filtro.tapar(t) : t, quien = tapa(Nucleo.nombreLimpio(x.nombre, x.usuario)), dice = v.si === false || b?.callar || this.repite(x) ? '' : Nucleo.frase(x, { ...v, filtro })?.texto || '';
    if (x.tipo === 'comentario') this.pantalla.poner({ quien, texto: tapa(x.texto).slice(0, 200) }, b?.dice && dice ? `${dice}${/[.!?]$/.test(dice) ? '' : '.'} ${b.dice}` : dice), this.responde(b?.dice, !!dice);
    else if (x.tipo === 'regalo' || x.tipo === 'seguidor') {
      const [t, l, propio] = this.renglones(x, quien), voz = propio && dice ? this.renglones(x, filtro?.sucia(x.nombre || '') ? 'alguien' : Nucleo.nombreLimpio(x.nombre, x.usuario)) : null;
      this.pantalla.poner({ quien: t, que: l, dibujo: x.tipo === 'regalo' ? Nucleo.escena(x.regalo, x.monedas).clave : 'corazon' }, voz ? `${voz[0]} ${voz[1]}.` : dice);
    }
    else if (dice) this.pantalla.poner({}, dice);
  }
  /** Armarlo cuesta: se guarda hasta que cambien las palabras. */
  filtro() { const p = this.e?.palabras; if (!p || this.e.voz?.filtrar === false) return null; if (this.deQue !== p) { this.deQue = p; this.suyo = new Nucleo.Filtro(p); } return this.suyo; }
  /** Lo que dice el bot sale escrito con el nombre de la app. */
  responde(t, callado) { if (t) this.pantalla.poner({ quien: 'DoxeoMbl', texto: t }, callado || this.e.voz?.si === false ? '' : t); }
  async siguiente() { const e = this.e, ahora = Date.now(); if (e) await this.ctx.storage.setAlarm(Math.max(ahora + 500, Math.min(e.prueba || Infinity, this.oyendo() ? ahora + LATIDO : e.visto + (e.suscripcion ? SIN_NOTICIAS : TOPE)))); }
  async guardar(e) { this.e = e; await this.ctx.storage.put('e', e); }
  soltar() { const w = this.ws; this.ws = null; this.oye = false; clearInterval(this.reloj); clearTimeout(this.espera); clearTimeout(this.esperaChat); this.espera = this.esperaChat = 0; this.junta = []; this.chat = []; try { w?.close(1000); } catch { /* ya estaba cerrada */ } }
  async olvidar() { this.soltar(); this.apagar(); this.vista = 0; this.e = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.delete('e'); }

  /** Además de vigilar, mantiene despierto al objeto: una conexión hacia fuera sola no basta. */
  async alarm() {
    const e = this.e, ahora = Date.now(); if (!e) return;
    if (e.prueba && e.prueba <= ahora + 500) { await this.guardar({ ...e, prueba: 0 }); await this.enviar('Luna', 'te regaló 5 rosas'); if (!this.e) return; if (!this.e.usuario) return this.olvidar(); }
    if (this.e.suscripcion && !this.e.detras && ahora - this.e.visto >= SIN_NOTICIAS - 1000) await this.guardar({ ...this.e, detras: true, visto: ahora });
    if (!this.viva()) this.apagar();
    if (ahora - this.e.visto >= TOPE) return this.olvidar();
    if (this.oyendo()) { await this.escuchar(); if (!this.e) return; } else this.soltar();
    await this.siguiente();
  }

  async escuchar() {
    if (this.ws || this.abriendo || !this.oyendo() || this.e.caducado === this.e.token) return; this.abriendo = true; this.bot.seguir(this.e.bot);
    try {
      const { usuario, token } = this.e, r = await fetch(`${CUENTAS}/functions/v1/pase`, { method: 'POST', headers: { apikey: PUBLICA, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ usuario }) });
      if (r.status === 401 || r.status === 403) { await this.enviar('DoxeoMbl', 'Ábreme un momento para seguir avisándote.'); if (this.viva()) return await this.guardar({ ...this.e, caducado: token }); return await this.olvidar(); }
      if (!r.ok || this.e?.usuario !== usuario || !this.oyendo()) return;
      const { pase } = await r.json(), w = this.ws = new WebSocket(`${EULER}?uniqueId=${encodeURIComponent(usuario)}&jwtKey=${encodeURIComponent(pase)}`), lector = new Nucleo.Lector();
      const oir = l => { if (w === this.ws) l.forEach(x => this.toca(x)); };
      this.reloj = setInterval(() => { oir(lector.vencidos()); if (w === this.ws && this.oye && this.viva() && this.pantalla) this.responde(this.bot.recordar(this.e.bot)); }, 1000);
      w.addEventListener('message', m => { if (w !== this.ws || typeof m.data !== 'string') return; if (this.e && m.data.includes('"Webcast')) { this.oye = true; this.sinLive = false; this.e.fallos = 0; } oir(lector.leer(m.data)); });
      const cae = c => { if (w !== this.ws) return; this.soltar(); if (!this.e) return; this.e.fallos = (this.e.fallos || 0) + 1; // se reintenta en el próximo latido
        if (this.viva()) { if (c === 4005 || this.e.fallos > 2) this.sinLive = true; return; }
        if (this.e.fallos >= (c === 4005 ? 3 : 30)) this.ctx.waitUntil(this.olvidar()); };
      w.addEventListener('close', x => cae(x.code)); w.addEventListener('error', () => cae(0));
    } catch (x) { console.error('No se pudo escuchar', x.name); } finally { this.abriendo = false; }
  }
  repite(x) { return this.e.repetidos !== false && x.tipo === 'comentario' && this.repetidos.toca(x); }
  toca(x) {
    this.apuntar(x); if (!this.e || Nucleo.silenciado(this.e.silenciados, x)) return;
    // Votos y participantes se cuentan siempre: el teléfono los pide al volver.
    const filtro = this.filtro(), b = x.tipo === 'comentario' ? this.bot.oir(x, this.viva() ? this.e.bot : { contesta: false }, Nucleo.nombreDicho(x, { ...this.e.voz, filtro }), filtro) : null;
    if (this.viva()) { if (this.pantalla) this.mostrar(x, b); return; } // con la mini pantalla abierta los letreros sobran
    if (!this.e.detras) return;
    if (x.tipo === 'comentario') return b?.callar ? undefined : this.comenta(x);
    if (x.reciente === false || !(x.tipo === 'regalo' && x.monedas >= this.e.desde || x.tipo === 'seguidor' && this.e.seguidor)) return;
    const quien = Nucleo.nombreLimpio(x.nombre, x.usuario) || 'Alguien', f = this.filtro();
    this.junta.push(this.renglones(x, f ? f.tapar(quien) : quien).slice(0, 2));
    // Lo que llega a la vez va en un solo aviso, y nunca más de uno cada seis segundos.
    this.espera ||= setTimeout(() => { const l = this.junta; this.junta = []; this.espera = 0; this.ultimo = Date.now(); this.ctx.waitUntil(l.length === 1 ? this.enviar(...l[0]) : this.enviar(`${l.length} novedades en tu live`, l.slice(0, 3).map(y => y.join(' ')).join('\n') + (l.length > 3 ? `\nY ${l.length - 3} más` : ''))); }, Math.max(1200, SEPARA - (Date.now() - this.ultimo)));
  }
  /** Los comentarios van aparte y callados: uno cada diez segundos como mucho, con los tres últimos. */
  comenta(x) {
    if (x.reciente === false || !this.e.comentarios || this.repite(x)) return; const f = this.filtro(), tapa = t => f ? f.tapar(t) : t;
    this.chat.push([tapa(Nucleo.nombreLimpio(x.nombre, x.usuario) || 'Alguien'), tapa(x.texto.replace(/\s+/g, ' ')).slice(0, 90)]); if (this.chat.length > 3) this.chat.shift();
    this.esperaChat ||= setTimeout(() => { const l = this.chat; this.chat = []; this.esperaChat = 0; this.ultimoChat = Date.now(); this.ctx.waitUntil(l.length === 1 ? this.enviar(...l[0], true) : this.enviar('Tu chat', l.map(y => y.join(': ')).join('\n'), true)); }, Math.max(1500, SEPARA_CHAT - (Date.now() - (this.ultimoChat || 0))));
  }
  async enviar(titulo, texto, callado = false) {
    const s = this.e?.suscripcion; if (!s) return 0;
    try { const c = await empujar(s, { titulo, texto, ...(callado && { callado }) }, this.env.LLAVE); await this.ctx.storage.put('codigo', c); if (c === 404 || c === 410) await this.olvidar(); return c; } catch (x) { console.error('No salió el aviso', x.name); return 0; }
  }
}
/** El sorteo y la votación que el teléfono tiene abiertos. Lo que no cuadre, `seguir` lo descarta. */
const abiertoDe = ({ sorteo: s, voto: v }) => ({ sorteo: s ? { id: String(s.id).slice(0, 24), palabra: String(s.palabra ?? '').slice(0, 30), siguen: s.siguen === true } : null, voto: v && Array.isArray(v.opciones) ? { id: String(v.id).slice(0, 24), opciones: v.opciones.slice(0, 4).map(x => String(x).slice(0, 30)) } : null });
/** Solo pasan las opciones conocidas y con valores posibles. */
function opcionesVoz(d) {
  const v = d.voz || {}, n = (x, de, a, si) => Number.isFinite(x) ? Math.max(de, Math.min(a, x)) : si, r = { velocidad: n(v.velocidad, .5, 1.8, 1), pausa: n(v.pausa, 0, 15, 0), volumen: n(v.volumen, 0, 1, 1), tono: n(v.tono, .6, 1.7, 1), efecto: Hablador.EFECTOS.includes(v.efecto) ? v.efecto : '', suavidad: n(v.suavidad, 0, 1, 0), nombres: ['completo', 'corto', 'nada'].includes(v.nombres) ? v.nombres : 'completo', letras: n(v.letras, 1, 12, 4), quien: ['siguen', 'donan', 'ambos'].includes(v.quien) ? v.quien : 'todos', donaDesde: n(v.donaDesde, 1, 1e6, 1), regaloDesde: n(v.regaloDesde, 1, 1e6, 1) };
  for (const k of ['si', 'comentarios', 'regalos', 'gracias', 'seguidores', 'entradas', 'filtrar']) r[k] = v[k] === true || v[k] === undefined && k !== 'entradas'; return r;
}
export default { fetch: () => new Response(null, { status: 404 }) };
