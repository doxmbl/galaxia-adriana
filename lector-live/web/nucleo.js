/* Las reglas del lector, las mismas de la app: limpiar nombres, filtrar, armar frases y entender el live. */
const Nucleo = (() => {
  'use strict';
  const LETRA = /\p{L}/u, LETRA_O_NUMERO = /[\p{L}\p{Nd}]/u, MARCA = /[\p{Mn}\p{Mc}]/u;
  const esMarca = c => MARCA.test(c) && !/[\uFE00-\uFE0F]/.test(c);
  const llano = s => s.normalize('NFD').replace(/\p{Mn}/gu, '');

  // ---------- Nombres y mensajes ----------
  const VERSALITAS = Object.fromEntries([...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡʏᴢ'].map((c, i) => [c, 'abcdefghijklmnopqrstuvwyz'[i]]));
  const PARECIDAS = Object.fromEntries(('αaβbγyδdεeηnιiκkμuνvοoπnρpσoτtυuχxωw' + 'аaвbсcеeнhкkмmоoрpтtуyхxіiѕsјjиnяrгrшwд' + 'd').match(/../gu).map(p => [p[0], p[1]]));
  const repetida = s => s.replace(/(.)\1{3,}/gu, '$1$1');
  function normalizar(s) {
    let t = '';
    for (const c of s.replace(/[0-9#*]\uFE0F?\u20E3|[™℠©®ℹ㊗㊙]\uFE0F?|[\u{1F18E}-\u{1F19A}\u{1F200}-\u{1F265}]/gu, ' ')) {
      const n = c.codePointAt(0);
      const de = [0x1F130, 0x1F150, 0x1F170].find(b => n >= b && n < b + 26);
      t += de ? String.fromCharCode(65 + n - de) : c;
    }
    t = [...t.normalize('NFKC')].map(c => VERSALITAS[c] || c).join('');
    // Solo se cambian si la palabra mezcla alfabetos: un nombre ruso de verdad se respeta.
    t = t.split(' ').map(p => /\p{Script=Latin}/u.test(p) && /[\p{Script=Greek}\p{Script=Cyrillic}]/u.test(p) ? [...p].map(c => PARECIDAS[c.toLowerCase()] || c).join('') : p).join(' ');
    // Fuera las marcas apiladas, sin tocar las que son parte del árabe, el hindi y otros.
    let tras = false, r = '';
    for (const c of t) if (esMarca(c)) { if (!tras) r += c; } else { tras = !LETRA.test(c) || /\p{Script=Latin}/u.test(c); r += c; }
    return r;
  }
  function limpiar(s) {
    const palabras = [...normalizar(s)].map(c => LETRA_O_NUMERO.test(c) || esMarca(c) ? c : ' ').join('').split(' ').filter(Boolean);
    const sin = palabras.map(p => LETRA.test(p) ? p.replace(/\d{3,}$/, '') : p).filter(p => !(palabras.length > 1 && p.length > 2 && /^\d+$/.test(p)));
    return repetida(sin.length > 2 && sin.every(p => [...p].length === 1) ? sin.join('') : sin.join(' ')).trim();
  }
  const nombreLimpio = (apodo, usuario = '') => (limpiar(apodo) || limpiar(usuario)).slice(0, 30).trim() || 'alguien';
  function mensajeHablado(texto, maximo = 160) {
    const limpio = [...normalizar(texto.replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' enlace '))].map(c => LETRA_O_NUMERO.test(c) || esMarca(c) || ".,;:¿?¡!'%$+-/".includes(c) ? c : ' ').join('');
    const s = repetida(limpio).replace(/(\p{L}{2,3}?)\1{3,}\p{L}?/giu, (_, a) => a.repeat(3)).replace(/\s+/g, ' ').trim();
    if (!LETRA_O_NUMERO.test(s)) return '';
    return s.length <= maximo ? s : s.slice(0, maximo).replace(/ [^ ]*$/, '');
  }

  // ---------- Malas palabras ----------
  const DISFRAZ = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
  function llana(s) {
    const b = s.toLowerCase().normalize('NFKC').replace(/ñ/g, 'ŋ').normalize('NFKD').replace(/\p{Mn}/gu, '');
    return LETRA.test(b) ? [...b].map(c => DISFRAZ[c] || c).join('') : b;
  }
  class Filtro {
    constructor(propias = []) { this.malas = new Set([...MALAS, ...propias].map(llana).filter(p => p.length > 1)); }
    mala(p) { const l = llana(p); return ['$1', '$1$1'].some(r => { const x = l.replace(/(.)\1{2,}/gu, r); return this.malas.has(x) || this.malas.has(x.replace(/s$/, '')) || this.malas.has(x.replace(/es$/, '')); }); }
    sucia(t) { return (t.match(/[\p{L}\p{N}\p{M}@$]+/gu) || []).some(p => this.mala(p)); }
    tapar(t) { return t.replace(/[\p{L}\p{N}\p{M}@$]+/gu, p => this.mala(p) ? p[0] + '•'.repeat(p.length - 1) : p); }
  }

  // ---------- Frases ----------
  const regalo = (nombre, n) => { const [uno, varios] = REGALOS[nombre.trim().toLowerCase()] || [nombre.trim(), nombre.trim()]; return n > 1 ? `${n} ${varios}` : uno; };
  /** o: { comentarios, regalos, gracias, seguidores, entradas, nombres: 'completo'|'corto'|'nada', letras, filtro } */
  function frase(e, o) {
    const nombre = () => {
      if (o.nombres === 'nada') return null;
      let n = nombreLimpio(e.nombre, e.usuario); if (o.nombres === 'corto') n = [...n].slice(0, Math.max(1, o.letras || 4)).join('').trim();
      return o.filtro && o.filtro.sucia(n) ? 'alguien' : n;
    };
    const quien = nombre();
    if (e.tipo === 'comentario') {
      const t = mensajeHablado(e.texto);
      if (!o.comentarios || e.reciente === false || !t || (o.filtro && o.filtro.sucia(e.texto))) return null;
      return { texto: quien ? `${quien} dice: ${t}` : t, urgente: false };
    }
    if (e.tipo === 'regalo') {
      const p = []; if (o.regalos) p.push(`${quien || 'Alguien'} te regaló ${regalo(e.regalo, e.cantidad)}.`);
      if (o.gracias) p.push(quien ? `¡Gracias, ${quien}!` : '¡Muchas gracias!');
      return p.length ? { texto: p.join(' '), urgente: true } : null;
    }
    if (e.tipo === 'seguidor') return o.seguidores ? { texto: `${quien || 'Alguien'} empezó a seguirte.`, urgente: false } : null;
    if (e.tipo === 'entrada') return o.entradas && quien ? { texto: `Entró ${quien}.`, urgente: false } : null;
    return null;
  }

  /** La del nombre del regalo; si no se reconoce, una más grande cuanto más cuesta. */
  function escena(nombre, monedas) {
    for (const p of llano(nombre).toLowerCase().split(/[^a-z0-9]+/)) { const e = p && ESCENAS.find(x => x.palabras.split(' ').includes(p)); if (e) return e; }
    const c = monedas < 30 ? 'regalo' : monedas < 100 ? 'confeti' : monedas < 500 ? 'monedas' : monedas < 1000 ? 'corona' : monedas < 5000 ? 'fuegos' : 'galaxia';
    return ESCENAS.find(x => x.clave === c);
  }

  // ---------- El live ----------
  const milis = t => { t = Number(t) || 0; return t > 0 && t < 1e11 ? t * 1000 : t; };
  /** Convierte los mensajes de Euler Stream en eventos. «monedas» suma; «regalo» anuncia el combo entero una sola vez. */
  class Lector {
    constructor(reloj = Date.now) { this.reloj = reloj; this.vistos = new Set(); this.combos = new Map(); this.sala = ''; this.desde = 0; }
    leer(trama) {
      let r; try { r = JSON.parse(trama); } catch { return []; }
      if (!Array.isArray(r?.messages)) return [];
      const ahora = milis(r.timestamp) || this.reloj();
      this.desde ||= ahora - 5000; // lo de antes de conectar ya se dijo o llegó tarde
      return r.messages.flatMap(m => m?.data ? this.uno(m.type, m.data, ahora) : []);
    }
    uno(tipo, d, ahora) {
      const id = String(d.common?.msgId ?? '');
      if (id && id !== '0') { if (this.vistos.has(id)) return []; this.vistos.add(id); if (this.vistos.size > 3000) this.vistos.delete(this.vistos.values().next().value); }
      const s = [], sala = String(d.common?.roomId ?? '');
      if (sala && sala !== '0' && sala !== this.sala) { this.sala = sala; s.push({ tipo: 'sala', sala }); }
      if (tipo === 'WebcastRoomUserSeqMessage') return [...s, { tipo: 'viendo', cuantos: Number(d.viewerCount) || 0 }];
      const u = d.user, usuario = String(u?.uniqueId ?? ''), uid = u?.userId && String(u.userId) !== '0' ? String(u.userId) : usuario;
      if (!uid) return s;
      const de = { id: uid, usuario, nombre: String(u.nickname || usuario), foto: u.profilePicture?.url?.[0] || null };
      if (tipo === 'WebcastChatMessage') { const texto = String(d.comment ?? '').trim(), t = milis(d.common?.createTime); if (texto) s.push({ tipo: 'comentario', ...de, texto, reciente: !t || (ahora - t < 20000 && t >= this.desde) }); }
      else if (tipo === 'WebcastGiftMessage') { const t = milis(d.common?.createTime); s.push(...this.combo(de, d, t > 0 && t < this.desde)); }
      else if (tipo === 'WebcastLikeMessage') { if (Number(d.likeCount) > 0) s.push({ tipo: 'likes', ...de, cantidad: Number(d.likeCount) }); }
      else if (tipo === 'WebcastMemberMessage') s.push({ tipo: 'entrada', ...de });
      else if (tipo === 'WebcastSocialMessage') { if (String(d.action) === '1') s.push({ tipo: 'seguidor', ...de }); if (String(d.action) === '3') s.push({ tipo: 'compartido', ...de }); }
      return s;
    }
    /** viejo: TikTok lo mandó otra vez al conectar. Suma sus monedas, pero la voz no lo repite. */
    combo(de, d, viejo) {
      const g = d.giftDetails || {}, valor = Number(g.diamondCount) || 0, nombre = g.giftName || 'regalo', n = Math.max(1, Number(d.repeatCount) || 0), dibujo = g.giftImage?.url?.[0] || null;
      const m = (c) => ({ tipo: 'monedas', ...de, monedas: valor * c, cantidad: c, regalo: nombre });
      if (Number(g.giftType) !== 1) return viejo ? [m(n)] : [m(n), { tipo: 'regalo', ...de, regalo: nombre, cantidad: n, monedas: valor * n, dibujo }];
      const k = `${de.id}/${d.giftId}/${d.groupId ?? ''}`; let c = this.combos.get(k);
      if (!c) this.combos.set(k, c = { de, nombre, valor, dibujo, cantidad: 0, anunciado: 0 });
      c.ultimo = this.reloj(); const s = [], nuevas = n - c.cantidad;
      if (nuevas > 0) { c.cantidad = n; s.push(m(nuevas)); } if (viejo) c.anunciado = c.cantidad;
      if (Number(d.repeatEnd) === 1) s.push(...this.anunciar(c));
      return s;
    }
    anunciar(c) { const n = c.cantidad - c.anunciado; if (n <= 0) return []; c.anunciado = c.cantidad; return [{ tipo: 'regalo', ...c.de, regalo: c.nombre, cantidad: n, monedas: c.valor * n, dibujo: c.dibujo }]; }
    /** Combos sin noticias hace 6 s. Hay que llamarlo cada segundo. */
    vencidos() {
      const t = this.reloj(), s = [];
      for (const [k, c] of this.combos) { if (t - c.ultimo >= 6000) s.push(...this.anunciar(c)); if (t - c.ultimo >= 120000) this.combos.delete(k); }
      return s;
    }
  }

  const MOTIVOS = { 4404: [u => `@${u} no está en vivo todavía`, 20], 4005: [() => 'El live terminó', 5], 4429: [() => 'Hay otra conexión abierta con este live', 10], 4401: [() => 'El pase no fue aceptado', 3], 4403: [() => 'El pase no fue aceptado', 3] };
  /** Mantiene abierta la conexión y reintenta sola. alEstado('conectando'|'conectado'|'parado'|'error', motivo). */
  class Conexion {
    constructor({ pase, alEstado, alEvento, servidor = 'wss://ws.eulerstream.com/', espera = ms => new Promise(r => setTimeout(r, ms)), Socket = globalThis.WebSocket }) { Object.assign(this, { pedir: pase, alEstado, alEvento, servidor, espera, Socket }); this.turno = 0; this.usuario = ''; this.oido = 0; }
    parar() { this.turno++; this.usuario = ''; this.soltar(); this.ws = null; this.alEstado('parado'); }
    /** Deja la conexión y la espera anteriores sin nada pendiente. */
    soltar() { this.despierta?.(); this.cortar?.(); }
    fallar(m) { this.usuario = ''; this.alEstado('error', m); }
    /** Al volver de otra app: si estaba esperando, prueba ya; si la conexión lleva callada un rato, abre otra. */
    revivir(callada = 20000) { if (!this.usuario) return; this.despierta?.(); if (this.cortar && Date.now() - this.oido > callada) this.cortar(); }
    async abrir(usuario) {
      this.soltar(); const turno = ++this.turno, lector = new Lector(); this.usuario = usuario; let pase = '', hasta = 0, fallos = 0;
      this.alEstado('conectando');
      while (turno === this.turno) {
        let codigo = -1, aviso = null;
        try {
          if (Date.now() >= hasta) { pase = await this.pedir(usuario); hasta = Date.now() + 8 * 60000; }
          if (turno !== this.turno) return;
          codigo = await this.escuchar(usuario, pase, lector, turno, () => { fallos = 0; this.alEstado('conectado'); });
        } catch (e) { if (turno !== this.turno) return; if (e.definitivo) return this.fallar(e.message); aviso = String(e.message).replace(/\.$/, ''); }
        if (turno !== this.turno) return;
        fallos++; if (codigo === 4401 || codigo === 4403) hasta = 0;
        const [motivo, maximo] = MOTIVOS[codigo] || [() => aviso || 'Se cortó la conexión', 30];
        if (fallos >= maximo) return this.fallar(`${motivo(usuario)}. Toca «Conectar» para volver a intentarlo.`);
        this.alEstado('conectando', motivo(usuario));
        await Promise.race([this.espera(codigo === 4404 || codigo === 4005 ? 30000 : Math.min(30000, 1500 * 2 ** Math.min(fallos - 1, 5))), new Promise(r => { this.despierta = r; })]); this.despierta = null;
      }
    }
    escuchar(usuario, pase, lector, turno, alAbrir) {
      return new Promise(fin => {
        const ws = this.ws = new this.Socket(`${this.servidor}?uniqueId=${encodeURIComponent(usuario)}&jwtKey=${encodeURIComponent(pase)}`); let abierto = false;
        const reloj = setInterval(() => { if (turno === this.turno) lector.vencidos().forEach(this.alEvento); }, 1000);
        // Un teléfono que congeló la página puede no avisar nunca de que la conexión murió: se da por cortada a mano.
        this.oido = Date.now(); const cortar = this.cortar = () => { ws.onmessage = ws.onclose = null; ws.close(1000); fin2(-1); }, fin2 = codigo => { clearInterval(reloj); if (this.cortar === cortar) this.cortar = null; fin(codigo); };
        ws.onmessage = m => {
          this.oido = Date.now(); if (turno !== this.turno || typeof m.data !== 'string') return;
          // El servidor acepta la conexión antes de entrar al live: solo cuenta al llegar datos de él.
          if (!abierto && m.data.includes('"Webcast')) { abierto = true; alAbrir(); }
          lector.leer(m.data).forEach(this.alEvento);
        };
        ws.onclose = e => fin2(e.code);
      });
    }
  }
  return { nombreLimpio, mensajeHablado, Filtro, regalo, frase, escena, Lector, Conexion, llano };
})();
if (typeof module !== 'undefined') module.exports = Nucleo;
