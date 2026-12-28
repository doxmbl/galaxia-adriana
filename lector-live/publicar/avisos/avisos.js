// Avisos de regalos para iPhone: mientras la persona juega, este servidor escucha su live y manda el letrero.
// Un objeto por cuenta. Solo escucha con DoxeoMbl detrás o con la mini pantalla abierta, y olvida todo al terminar.
import { DurableObject } from 'cloudflare:workers';
import { empujar, valida } from './empuje.js';
import { Nucleo } from './nucleo.js';
import { Ventana, FORMAS, TROZO } from './ventana.js';
import voz from './voz/voz.wasm'; import imagen from './voz/imagen.wasm'; import ta from './voz/ta.bin'; import sg from './voz/sg.bin'; import puntos from './voz/letras.bin'; import dibujos from './voz/dibujos.bin'; import letras from './voz/letras.json';
const PIEZAS = { voz, imagen, ta, sg, puntos, dibujos, letras };

const CUENTAS = 'https://mqkhkywzedvcnlgbdlou.supabase.co', PUBLICA = 'sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w', EULER = 'wss://ws.eulerstream.com/';
const SIN_NOTICIAS = 150000, TOPE = 6 * 3600000, LATIDO = 20000, SEPARA = 6000, SEPARA_CHAT = 10000, SIN_VER = 40000;

export class Avisos extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.ws = null; this.junta = []; this.chat = []; this.ultimo = 0; this.vista = 0; this.trozos = new Map(); this.saltos = []; ctx.blockConcurrencyWhile(async () => { this.e = await ctx.storage.get('e') || null; }); }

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
    if (que !== 'lista') return this.trozos.get(Number(que)) || null;
    const real = Math.floor(ahora / TROZO); if (!e.ventana.n0) await this.guardar({ ...e, ventana: { ...e.ventana, n0: real - 10 } }); const va = real - this.e.ventana.n0;
    if (!this.pantalla) this.pantalla = new Ventana(PIEZAS, e.ventana.forma, e.usuario);
    this.pantalla.avisar(e.caducado === e.token ? 'Abre DoxeoMbl un momento para seguir.' : this.sinLive ? 'No encuentro tu live. ¿Ya empezó?' : '');
    if (!this.hecho || va - this.hecho > 6) { this.hecho = va - 3; this.saltos.push(va - 2); }
    while (this.hecho < va) { const n = ++this.hecho; this.trozos.set(n, this.pantalla.trozo(n, this.e.voz)); this.trozos.delete(n - 12); }
    const l = [...this.trozos.keys()].filter(n => n > va - 6), s = TROZO / 1000;
    return `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${Math.ceil(s)}\n#EXT-X-MEDIA-SEQUENCE:${l[0]}\n#EXT-X-DISCONTINUITY-SEQUENCE:${this.saltos.filter(n => n < l[0]).length}\n${l.map(n => `${this.saltos.includes(n) ? '#EXT-X-DISCONTINUITY\n' : ''}#EXTINF:${s.toFixed(3)},\n${n}.ts\n`).join('')}`;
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
