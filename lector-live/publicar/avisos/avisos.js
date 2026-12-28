// Avisos de regalos para iPhone: mientras la persona juega, este servidor escucha su live y manda el letrero.
// Un objeto por cuenta. Solo escucha con DoxeoMbl detrás, y olvida todo al terminar.
import { DurableObject } from 'cloudflare:workers';
import { empujar, valida } from './empuje.js';
import { Nucleo } from './nucleo.js';

const CUENTAS = 'https://mqkhkywzedvcnlgbdlou.supabase.co', PUBLICA = 'sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w', EULER = 'wss://ws.eulerstream.com/';
const SIN_NOTICIAS = 150000, TOPE = 6 * 3600000, LATIDO = 20000, SEPARA = 6000, SEPARA_CHAT = 10000;

export class Avisos extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.ws = null; this.junta = []; this.chat = []; this.ultimo = 0; ctx.blockConcurrencyWhile(async () => { this.e = await ctx.storage.get('e') || null; }); }

  /** Para saber en qué punto falla: qué contestó Apple al último aviso y si se está oyendo el live. */
  async estado() { return { codigo: await this.ctx.storage.get('codigo') || 0, enLive: !!this.ws && !!this.oye }; }
  /** «aqui»: la página está delante. «detras»: se fue a otra app. «fin»: dejó de leer. «probar»: un aviso en diez segundos. */
  async pedir(accion, d, token) {
    const ahora = Date.now(), suscripcion = valida(d.suscripcion || {});
    if (accion === 'fin') { await this.olvidar(); return 200; }
    if (!suscripcion) return 400;
    if (accion === 'probar') { await this.ctx.storage.delete('codigo'); await this.guardar({ ...this.e, suscripcion, prueba: ahora + 10000 }); await this.ctx.storage.setAlarm(ahora + 10000); return 200; }
    const usuario = String(d.usuario || '').toLowerCase(); if (!/^[a-z0-9._]{2,24}$/.test(usuario)) return 400;
    const t = Number(d.t) || 0; if (this.e?.t > t && this.e.usuario) return 200; // llegó tarde y desordenado
    const detras = accion === 'detras'; if (this.e?.usuario !== usuario) this.soltar();
    await this.guardar({ usuario, token, suscripcion, t, detras, visto: ahora, prueba: this.e?.prueba, fallos: 0, desde: Math.max(1, Math.min(1e6, Number(d.desde) || 1)), seguidor: d.seguidor === true, comentarios: d.comentarios === true, palabras: d.filtrar === false ? null : (Array.isArray(d.palabras) ? d.palabras : []).slice(0, 400).map(x => String(x).slice(0, 40)) });
    if (detras) this.ctx.waitUntil(this.escuchar()); else this.soltar();
    await this.ctx.storage.setAlarm(Math.min(this.e.prueba || Infinity, ahora + (detras ? LATIDO : SIN_NOTICIAS))); return 200;
  }
  async guardar(e) { this.e = e; await this.ctx.storage.put('e', e); }
  soltar() { const w = this.ws; this.ws = null; this.oye = false; clearInterval(this.reloj); clearTimeout(this.espera); clearTimeout(this.esperaChat); this.espera = this.esperaChat = 0; this.junta = []; this.chat = []; try { w?.close(1000); } catch { /* ya estaba cerrada */ } }
  async olvidar() { this.soltar(); this.e = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.delete('e'); }

  /** Además de vigilar, mantiene despierto al objeto: una conexión hacia fuera sola no basta. */
  async alarm() {
    const e = this.e, ahora = Date.now(); if (!e) return;
    if (e.prueba && e.prueba <= ahora + 500) { await this.guardar({ ...e, prueba: 0 }); await this.enviar('Luna', 'te regaló 5 rosas'); if (!this.e) return; if (!this.e.usuario) return this.olvidar(); }
    if (!this.e.detras && ahora - this.e.visto >= SIN_NOTICIAS - 1000) await this.guardar({ ...this.e, detras: true, visto: ahora });
    if (this.e.detras) { if (ahora - this.e.visto > TOPE) return this.olvidar(); await this.escuchar(); if (!this.e) return; }
    await this.ctx.storage.setAlarm(Math.min(this.e.prueba || Infinity, this.e.detras ? ahora + LATIDO : this.e.visto + SIN_NOTICIAS));
  }

  async escuchar() {
    if (this.ws || this.abriendo || !this.e?.detras) return; this.abriendo = true;
    try {
      const { usuario, token } = this.e, r = await fetch(`${CUENTAS}/functions/v1/pase`, { method: 'POST', headers: { apikey: PUBLICA, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ usuario }) });
      if (r.status === 401 || r.status === 403) { await this.enviar('DoxeoMbl', 'Ábreme un momento para seguir avisándote.'); return await this.olvidar(); }
      if (!r.ok || this.e?.usuario !== usuario || !this.e.detras) return;
      const { pase } = await r.json(), w = this.ws = new WebSocket(`${EULER}?uniqueId=${encodeURIComponent(usuario)}&jwtKey=${encodeURIComponent(pase)}`), lector = new Nucleo.Lector();
      const oir = l => { if (w === this.ws) l.forEach(x => this.toca(x)); };
      this.reloj = setInterval(() => oir(lector.vencidos()), 1000);
      w.addEventListener('message', m => { if (w !== this.ws || typeof m.data !== 'string') return; if (this.e && m.data.includes('"Webcast')) { this.oye = true; this.e.fallos = 0; } oir(lector.leer(m.data)); });
      const cae = c => { if (w !== this.ws) return; this.soltar(); if (!this.e) return; this.e.fallos = (this.e.fallos || 0) + 1; // se reintenta en el próximo latido
        if (this.e.fallos >= (c === 4005 ? 3 : 30)) this.ctx.waitUntil(this.olvidar()); };
      w.addEventListener('close', x => cae(x.code)); w.addEventListener('error', () => cae(0));
    } catch (x) { console.error('No se pudo escuchar', x.name); } finally { this.abriendo = false; }
  }
  toca(x) {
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
export default { fetch: () => new Response(null, { status: 404 }) };
