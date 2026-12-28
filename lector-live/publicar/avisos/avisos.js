// Avisos de regalos para iPhone: mientras la persona juega, este servidor escucha su live y manda el letrero.
// Todas las cuentas viven en un solo objeto, «casa»: el plan gratis cobra el tiempo encendido por objeto, no por persona.
// Solo escucha con DoxeoMbl detrás o con la pantalla flotante abierta, y olvida todo al terminar.
import { DurableObject } from 'cloudflare:workers';
import { empujar, valida } from './empuje.js';
import { Nucleo } from './nucleo.js';
import { Ventana, FORMAS, TROZO } from './ventana.js';
import voz from './voz/voz.wasm'; import imagen from './voz/imagen.wasm'; import ta from './voz/ta.bin'; import sg from './voz/sg.bin'; import puntos from './voz/letras.bin'; import dibujos from './voz/dibujos.bin'; import letras from './voz/letras.json';
const PIEZAS = { voz, imagen, ta, sg, puntos, dibujos, letras };

const CUENTAS = 'https://mqkhkywzedvcnlgbdlou.supabase.co', PUBLICA = 'sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w', EULER = 'wss://ws.eulerstream.com/';
const SIN_NOTICIAS = 150000, TOPE = 6 * 3600000, LATIDO = 20000, SEPARA = 6000, SEPARA_CHAT = 10000, SIN_VER = 40000;
// El plan gratis da 100 000 pedidos al día para todo. Desde AHORRO, o con varias pantallas a la vez, el video va en trozos dobles (la mitad de pedidos); en LIMITE se cierra, para que la página siga viva.
const AHORRO = 30000, LIMITE = 88000, SIN_CUPO = 'Se acabó el cupo de hoy.', JUNTAS = 3;

export class Avisos extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.cuentas = new Map(); this.horas = new Map(); this.uso = { dia: 0, n: 0 };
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
  async pedir(id, accion, d, token) { this.gasta(); return this.de(id).pedir(accion, d, token); }
  async ventana(id, d, token) { this.gasta(); return this.de(id).ventana(d, token); }
  async ver(id, clave, que) { this.gasta(); return this.cuentas.get(id)?.ver(clave, que) ?? null; }
}

class Cuenta {
  constructor(ctx, env, casa) { this.ctx = ctx; this.env = env; this.casa = casa; this.e = null; this.ws = null; this.junta = []; this.chat = []; this.ultimo = 0; this.vista = 0; this.trozos = new Map(); this.saltos = []; }

  /** Para saber en qué punto falla: qué contestó Apple al último aviso y si se está oyendo el live. */
  async estado() { return { codigo: await this.ctx.storage.get('codigo') || 0, enLive: !!this.ws && !!this.oye }; }
  /** «aqui»: la página está delante. «detras»: se fue a otra app. «fin»: dejó de leer. «probar»: un aviso en diez segundos. */
  async pedir(accion, d, token) {
    const ahora = Date.now(), suscripcion = valida(d.suscripcion || {});
    if (accion === 'fin') { await this.olvidar(); return 200; }
    if (!suscripcion && accion !== 'ventana') return 400;
    if (accion === 'probar') { await this.ctx.storage.delete('codigo'); await this.guardar({ ...this.e, suscripcion, prueba: ahora + 10000 }); await this.ctx.storage.setAlarm(ahora + 10000); return 200; }
    const usuario = String(d.usuario || '').toLowerCase(); if (!/^[a-z0-9._]{2,24}$/.test(usuario)) return 400;
    const t = Number(d.t) || 0, v = accion === 'ventana'; if (!v && this.e?.t > t && this.e.usuario) return 200; // llegó tarde y desordenado
    const detras = accion === 'detras'; if (this.e?.usuario !== usuario) { this.soltar(); this.apagar(); }
    await this.guardar({ usuario, token, suscripcion: v && d.avisos === false ? null : suscripcion || this.e?.suscripcion, ventana: this.e?.ventana, voz: v ? opcionesVoz(d) : this.e?.voz, t: Math.max(t, v && this.e?.t || 0), detras, visto: ahora, prueba: this.e?.prueba, fallos: 0, desde: Math.max(1, Math.min(1e6, Number(d.desde) || 1)), seguidor: d.seguidor === true, comentarios: d.comentarios === true, palabras: d.filtrar === false ? null : (Array.isArray(d.palabras) ? d.palabras : []).slice(0, 400).map(x => String(x).slice(0, 40)) });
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
    if (!estaba) { this.ctx.waitUntil(this.escuchar()); await this.ctx.storage.setAlarm(ahora + LATIDO); }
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
  /** Todo lo que pasa en el live, escrito y dicho igual que en el lector. */
  mostrar(x) {
    if (x.reciente === false || !['comentario', 'regalo', 'seguidor', 'entrada'].includes(x.tipo)) return;
    const v = this.e.voz || {}, filtro = v.filtrar === false || !this.e.palabras ? null : new Nucleo.Filtro(this.e.palabras), tapa = t => filtro ? filtro.tapar(t) : t, quien = tapa(Nucleo.nombreLimpio(x.nombre, x.usuario)), dice = v.si === false ? '' : Nucleo.frase(x, { ...v, filtro })?.texto || '';
    if (x.tipo === 'comentario') this.pantalla.poner({ quien, texto: tapa(x.texto).slice(0, 200) }, dice);
    else if (x.tipo === 'regalo') this.pantalla.poner({ quien, que: `te regaló ${Nucleo.regalo(x.regalo, x.cantidad)}`, dibujo: Nucleo.escena(x.regalo, x.monedas).clave }, dice);
    else if (x.tipo === 'seguidor') this.pantalla.poner({ quien, que: 'empezó a seguirte', dibujo: 'corazon' }, dice);
    else if (dice) this.pantalla.poner({}, dice);
  }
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
    if (this.ws || this.abriendo || !this.oyendo() || this.e.caducado === this.e.token) return; this.abriendo = true;
    try {
      const { usuario, token } = this.e, r = await fetch(`${CUENTAS}/functions/v1/pase`, { method: 'POST', headers: { apikey: PUBLICA, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ usuario }) });
      if (r.status === 401 || r.status === 403) { await this.enviar('DoxeoMbl', 'Ábreme un momento para seguir avisándote.'); if (this.viva()) return await this.guardar({ ...this.e, caducado: token }); return await this.olvidar(); }
      if (!r.ok || this.e?.usuario !== usuario || !this.oyendo()) return;
      const { pase } = await r.json(), w = this.ws = new WebSocket(`${EULER}?uniqueId=${encodeURIComponent(usuario)}&jwtKey=${encodeURIComponent(pase)}`), lector = new Nucleo.Lector();
      const oir = l => { if (w === this.ws) l.forEach(x => this.toca(x)); };
      this.reloj = setInterval(() => oir(lector.vencidos()), 1000);
      w.addEventListener('message', m => { if (w !== this.ws || typeof m.data !== 'string') return; if (this.e && m.data.includes('"Webcast')) { this.oye = true; this.sinLive = false; this.e.fallos = 0; } oir(lector.leer(m.data)); });
      const cae = c => { if (w !== this.ws) return; this.soltar(); if (!this.e) return; this.e.fallos = (this.e.fallos || 0) + 1; // se reintenta en el próximo latido
        if (this.viva()) { if (c === 4005 || this.e.fallos > 2) this.sinLive = true; return; }
        if (this.e.fallos >= (c === 4005 ? 3 : 30)) this.ctx.waitUntil(this.olvidar()); };
      w.addEventListener('close', x => cae(x.code)); w.addEventListener('error', () => cae(0));
    } catch (x) { console.error('No se pudo escuchar', x.name); } finally { this.abriendo = false; }
  }
  toca(x) {
    if (this.viva()) { if (this.pantalla) this.mostrar(x); return; } // con la mini pantalla abierta los letreros sobran
    if (!this.e.detras) return;
    if (x.tipo === 'comentario') return this.comenta(x);
    if (x.reciente === false || !(x.tipo === 'regalo' && x.monedas >= this.e.desde || x.tipo === 'seguidor' && this.e.seguidor)) return;
    const quien = Nucleo.nombreLimpio(x.nombre, x.usuario) || 'Alguien', f = this.e.palabras && new Nucleo.Filtro(this.e.palabras);
    this.junta.push([f ? f.tapar(quien) : quien, x.tipo === 'regalo' ? `te regaló ${Nucleo.regalo(x.regalo, x.cantidad)}` : 'empezó a seguirte']);
    // Lo que llega a la vez va en un solo aviso, y nunca más de uno cada seis segundos.
    this.espera ||= setTimeout(() => { const l = this.junta; this.junta = []; this.espera = 0; this.ultimo = Date.now(); this.ctx.waitUntil(l.length === 1 ? this.enviar(...l[0]) : this.enviar(`${l.length} novedades en tu live`, l.slice(0, 3).map(y => y.join(' ')).join('\n') + (l.length > 3 ? `\nY ${l.length - 3} más` : ''))); }, Math.max(1200, SEPARA - (Date.now() - this.ultimo)));
  }
  /** Los comentarios van aparte y callados: uno cada diez segundos como mucho, con los tres últimos. */
  comenta(x) {
    if (x.reciente === false || !this.e.comentarios) return; const f = this.e.palabras && new Nucleo.Filtro(this.e.palabras), tapa = t => f ? f.tapar(t) : t;
    this.chat.push([tapa(Nucleo.nombreLimpio(x.nombre, x.usuario) || 'Alguien'), tapa(x.texto.replace(/\s+/g, ' ')).slice(0, 90)]); if (this.chat.length > 3) this.chat.shift();
    this.esperaChat ||= setTimeout(() => { const l = this.chat; this.chat = []; this.esperaChat = 0; this.ultimoChat = Date.now(); this.ctx.waitUntil(l.length === 1 ? this.enviar(...l[0], true) : this.enviar('Tu chat', l.map(y => y.join(': ')).join('\n'), true)); }, Math.max(1500, SEPARA_CHAT - (Date.now() - (this.ultimoChat || 0))));
  }
  async enviar(titulo, texto, callado = false) {
    const s = this.e?.suscripcion; if (!s) return 0;
    try { const c = await empujar(s, { titulo, texto, ...(callado && { callado }) }, this.env.LLAVE); await this.ctx.storage.put('codigo', c); if (c === 404 || c === 410) await this.olvidar(); return c; } catch (x) { console.error('No salió el aviso', x.name); return 0; }
  }
}
/** Solo pasan las opciones conocidas y con valores posibles. */
function opcionesVoz(d) {
  const v = d.voz || {}, n = (x, de, a, si) => Number.isFinite(x) ? Math.max(de, Math.min(a, x)) : si, r = { velocidad: n(v.velocidad, .6, 1.8, 1), volumen: n(v.volumen, 0, 1, 1), nombres: ['completo', 'corto', 'nada'].includes(v.nombres) ? v.nombres : 'completo', letras: n(v.letras, 1, 12, 4) };
  for (const k of ['si', 'comentarios', 'regalos', 'gracias', 'seguidores', 'entradas', 'filtrar']) r[k] = v[k] === true || v[k] === undefined && k !== 'entradas'; return r;
}
export default { fetch: () => new Response(null, { status: 404 }) };
