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
  const PALABRA = /[\p{L}\p{N}\p{M}@$]+/gu, enFila = s => (s.match(PALABRA) || []).map(llana).join(' ');
  class Filtro {
    constructor(propias = []) {
      this.malas = new Set([...MALAS, ...propias].map(llana).filter(p => p.length > 1 && !p.includes(' '))); this.frases = propias.map(enFila).filter(p => p.includes(' '));
      // El chino, el japonés, el coreano y el tailandés no separan sus palabras: se buscan dentro.
      this.seguidas = [...this.malas].filter(p => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u.test(p));
    }
    mala(p) { const l = llana(p); return this.seguidas.some(x => l.includes(x)) || ['$1', '$1$1'].some(r => { const x = l.replace(/(.)\1{2,}/gu, r); return this.malas.has(x) || this.malas.has(x.replace(/s$/, '')) || this.malas.has(x.replace(/es$/, '')); }); }
    conFrase(t) { const x = this.frases.length ? ` ${enFila(t)} ` : ''; return this.frases.some(f => x.includes(` ${f} `)); }
    sucia(t) { return (t.match(PALABRA) || []).some(p => this.mala(p)) || this.conFrase(t); }
    /** Si la mala palabra solo se nota al traducir, se tapa entero. */
    tapar(t, traduccion) { if (traduccion && this.sucia(traduccion) && !this.sucia(t)) return t.replace(PALABRA, p => '•'.repeat(p.length)); const todo = this.conFrase(t); return t.replace(PALABRA, p => todo || this.mala(p) ? p[0] + '•'.repeat(p.length - 1) : p); }
  }

  // ---------- Audios propios ----------
  const TASAS = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }, KB = { 3: [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  /** El principio de un MP3, sin volver a comprimirlo. Null si no es un MP3; los mismos datos si ya era corto. */
  function recortarMp3(d, segundos) {
    let i = 0; if (d[0] === 0x49 && d[1] === 0x44 && d[2] === 0x33) i = 10 + (d[6] << 21 | d[7] << 14 | d[8] << 7 | d[9]);
    const cuadro = i => {
      if (d[i] !== 0xff || (d[i + 1] & 0xe0) !== 0xe0) return null; const v = d[i + 1] >> 3 & 3, capa = d[i + 1] >> 1 & 3, b = d[i + 2] >> 4, h = d[i + 2] >> 2 & 3; if (v === 1 || capa !== 1 || !b || b === 15 || h === 3) return null;
      const hz = TASAS[v][h], m = v === 3 ? 1152 : 576; return { largo: Math.floor(m / 8 * KB[v === 3 ? 3 : 2][b - 1] * 1000 / hz) + (d[i + 2] >> 1 & 1), dura: m / hz };
    };
    // Dos cuadros seguidos: que no sea casualidad.
    const tope = Math.min(d.length, i + 65536); while (i < tope) { const a = cuadro(i); if (a && (i + a.largo >= d.length || cuadro(i + a.largo))) break; i++; } if (i >= tope) return null;
    // El primero puede ser una ficha con la duración de antes.
    const uno = cuadro(i), ficha = String.fromCharCode(...d.subarray(i, i + Math.min(uno.largo, 60))); const desde = /Xing|Info|VBRI/.test(ficha) ? i + uno.largo : i;
    let fin = desde, van = 0, c; while (van < segundos && (c = cuadro(fin)) && fin + c.largo <= d.length) { fin += c.largo; van += c.dura; }
    return van < segundos ? d : d.subarray(desde, fin);
  }
  /** Un WAV de un solo canal. */
  function wav(muestras, hz) {
    const v = new DataView(new ArrayBuffer(44 + muestras.length * 2)), t = (i, s) => [...s].forEach((x, k) => v.setUint8(i + k, x.charCodeAt(0)));
    t(0, 'RIFF'); v.setUint32(4, 36 + muestras.length * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, muestras.length * 2, true);
    muestras.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true)); return v.buffer;
  }

  // ---------- Idiomas ----------
  const IDIOMAS = { en: 'Inglés', pt: 'Portugués', fr: 'Francés', it: 'Italiano', de: 'Alemán', ru: 'Ruso', ar: 'Árabe', zh: 'Chino', ja: 'Japonés', ko: 'Coreano', tr: 'Turco', tl: 'Filipino', id: 'Indonesio', hi: 'Hindi' };
  const DE_AQUI = new Set('hola el los las del al una uno unos es son esta estas estoy estan eres soy somos muy pero porque cuando donde como quien cual y con sin por para mi tu su que qué se lo le les nos ya hay hoy ayer gracias saludos saludo buenas buenos bueno buena juega juegas juego jugar dale vamos amigo amiga xd jaja jeje si no de la en un me te ver mas más tambien también aqui aquí ahora siempre nunca bien mal todo todos toda todas este esto ese esa eso voy vas va van vos usted ustedes ellos ella nosotros feliz noche noches tarde tardes dia dias día días mañana otra otro algo nada nadie quiero quieres puedo puedes tengo tienes tiene hace hacer haz has jugando ganas ganar ganaste gano vida mejor peor grande lindo linda parce wey perú colombia ecuador méxico mexico saluda salúdame saludame sigue sigo regalo rosa rosas'.split(' '));
  const DE_FUERA = /[ãõçœßäöüêâîûàè]|\b(você|voce|não|nao|muito|obrigad[oa]|sua|seu|meu|minha|uma|the|you|are|your|this|what|is|je|vous|est|avec|sono|che|per|ich|nicht)\b/i;
  /** ¿Vale la pena preguntar qué idioma es? Lo que claramente es español, una risa o un número no gasta cupo. */
  function extranjero(t) {
    const l = (t.match(/[\p{L}\p{M}]+/gu) || []).map(x => x.toLowerCase()); if (l.join('').length < 2 || l.every(x => /^(.)\1*$|^(ja|je|ji|ha|he|k|rs|x|d)+$/u.test(x))) return false;
    if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t) || DE_FUERA.test(t)) return true; if (/[ñ¿¡]/i.test(t)) return false;
    return l.filter(x => DE_AQUI.has(x)).length / l.length < .3;
  }

  // ---------- Frases ----------
  const regalo = (nombre, n) => { const [uno, varios] = REGALOS[nombre.trim().toLowerCase()] || [nombre.trim(), nombre.trim()]; return n > 1 ? `${n} ${varios}` : uno; };
  /** A quién se le leen los comentarios: 'todos', 'siguen', 'donan' (desde `donaDesde` monedas en este live) o 'ambos'. Al dueño y a sus moderadores, siempre. */
  function leeA(e, o) {
    const sigue = e.sigue !== false, dono = (e.donado || 0) >= (o.donaDesde || 1);
    return !!e.casa || (o.quien === 'siguen' ? sigue : o.quien === 'donan' ? dono : o.quien === 'ambos' ? sigue || dono : true);
  }
  /** El nombre como lo dice la voz; null si se eligió no decirlo. */
  function nombreDicho(e, o) {
    if (o.nombres === 'nada') return null;
    let n = nombreLimpio(e.nombre, e.usuario); if (o.nombres === 'corto') n = [...n].slice(0, Math.max(1, o.letras || 4)).join('').trim();
    return o.filtro && o.filtro.sucia(n) ? 'alguien' : n;
  }
  /** o: { comentarios, regalos, gracias, seguidores, entradas, nombres: 'completo'|'corto'|'nada', letras, filtro } */
  function frase(e, o) {
    const quien = nombreDicho(e, o);
    if (e.tipo === 'comentario') {
      const t = mensajeHablado((o.leerTraduccion !== false && e.traduccion) || e.texto);
      if (!o.comentarios || e.reciente === false || !leeA(e, o) || !t || (o.filtro && (o.filtro.sucia(e.texto) || (e.traduccion && o.filtro.sucia(e.traduccion))))) return null;
      return { texto: quien ? `${quien} dice: ${t}` : t, urgente: false };
    }
    if (e.tipo === 'regalo') {
      if (e.monedas < (o.regaloDesde || 1)) return null; const p = []; if (o.regalos) p.push(`${quien || 'Alguien'} te regaló ${regalo(e.regalo, e.cantidad)}.`);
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

  // ---------- Silencio, repetidos y cuenta del live ----------
  const CALLA = ['comentario', 'entrada', 'seguidor', 'compartido'];
  /** Lo que escribe o hace una persona silenciada. Sus regalos sí cuentan. */
  const silenciado = (lista, e) => !!lista?.length && CALLA.includes(e.tipo) && lista.includes(String(e.usuario || '').toLowerCase());
  /** La voz no dice otra vez lo mismo de la misma persona en un minuto, ni más de dos veces en veinte segundos lo que repite todo el chat. */
  class Repetidos {
    constructor(reloj = Date.now) { this.reloj = reloj; this.vistos = []; }
    toca(e) {
      const t = this.reloj(), q = String(e.id || e.usuario), x = llano(String(e.texto)).toLowerCase().replace(/\s+/g, ' ').replace(/(.)\1+/gu, '$1').trim(); this.vistos = this.vistos.filter(v => t - v.t < 60000).slice(-200);
      const suyo = this.vistos.find(v => v.q === q && v.x === x), otros = this.vistos.filter(v => v.x === x && t - v.t < 20000).length;
      if (suyo) { suyo.t = t; return true; } this.vistos.push({ t, q, x }); return otros >= 2;
    }
  }
  /** Lo que va pasando en un live: para la meta y para el resumen del final. */
  class Libreta {
    constructor(d = {}) { Object.assign(this, { usuario: '', sala: '', inicio: Date.now(), fin: Date.now(), monedas: 0, seguidores: 0, likes: 0, comentarios: 0, pico: 0, cumplida: '' }, d); this.quienes = new Set(); }
    anotar(e) {
      this.fin = Date.now(); const n = Math.max(0, Number(e.tipo === 'monedas' ? e.monedas : e.cantidad) || 0);
      if (e.tipo === 'monedas') this.monedas += n; else if (e.tipo === 'likes') this.likes += n; else if (e.tipo === 'viendo') this.pico = Math.max(this.pico, Number(e.cuantos) || 0);
      else if (e.tipo === 'comentario') { if (e.reciente !== false) this.comentarios++; } else if (e.tipo === 'seguidor' && !this.quienes.has(e.id)) { this.quienes.add(e.id); this.seguidores++; }
    }
    /** Algo que merezca guardarse. */
    vale() { return this.monedas + this.seguidores > 0 || this.comentarios > 4 || this.fin - this.inicio > 300000 && this.comentarios > 0; }
    datos() { const { quienes, ...d } = this; return d; }
  }

  // ---------- El bot ----------
  /** Para comparar lo que escriben: sin tildes, signos ni mayúsculas, y con un espacio a cada lado. */
  const llave = s => ` ${llano(normalizar(String(s ?? ''))).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const ORDINAL = /^(?:(?:mi|voto|votos|por|a|opcion|la|el|letra) )+/, LETRAS = 'ABCD', TOPE_GENTE = 5000, CALMA = 30000;
  /** Qué opción votó: la letra o el nombre de la opción. -1 si no es un voto. Con letras y no números porque en los juegos «1» ayuda y «2» estorba. */
  function queVota(t, opciones) {
    const x = t.trim(), y = x.replace(ORDINAL, ''), i = opciones.findIndex(op => { const z = llave(op).trim(); return z && (z === x || z === y); });
    if (i >= 0) return i; const k = y.length === 1 ? LETRAS.toLowerCase().indexOf(y) : -1; return k < opciones.length ? k : -1;
  }
  /** Pone el nombre donde dice {nombre}; si no hay nombre, quita el hueco y su coma. */
  const conNombre = (t, quien) => (quien ? t.replace(/\{nombre\}/gi, () => quien) : t.replace(/[\s,]*\{nombre\}[\s,]*/gi, ' ').replace(/\s+([.,;:!?])/g, '$1')).trim();
  const juntos = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;
  /** Contesta solo, recuerda cosas cada cierto rato y lleva el sorteo y la votación. */
  class Bot {
    constructor(reloj = Date.now, azar = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) { Object.assign(this, { reloj, azar, dichas: new Map(), turno: 0, desde: reloj(), sorteo: null, voto: null }); }
    /** Lo que la persona configuró, con todo dentro de medida. */
    static limpio(d) {
      const t = (v, n) => String(v ?? '').slice(0, n), l = (v, n) => Array.isArray(v) ? v.slice(0, n) : []; d = d && typeof d === 'object' ? d : {};
      return { contesta: d.contesta !== false, respuestas: l(d.respuestas, 20).map(r => ({ cuando: t(r?.cuando, 80), dice: t(r?.dice, 200) })), recuerda: d.recuerda !== false, avisos: l(d.avisos, 10).map(x => t(x, 200)), cada: Math.max(2, Math.min(60, Math.round(Number(d.cada)) || 10)) };
    }
    /** callar: era un voto o la palabra del sorteo y no hace falta leerlo. dice: lo que contesta el bot. */
    oir(e, o = {}, quien = '', filtro = null) {
      const r = { callar: false, dice: '' }; if (e.tipo !== 'comentario' || e.reciente === false) return r;
      const t = llave(e.texto), id = String(e.id || e.usuario || ''), { voto: v, sorteo: s } = this, ahora = this.reloj();
      if (v?.abierto) { const k = queVota(t, v.opciones); if (k >= 0) { if (v.votos.has(id) || v.votos.size < TOPE_GENTE) v.votos.set(id, [k, ahora]); return { callar: true, dice: '' }; } }
      if (s?.abierto && t.includes(llave(s.palabra))) { if ((!s.siguen || e.sigue !== false) && !s.gente.has(id) && s.gente.size < TOPE_GENTE) s.gente.set(id, [nombreLimpio(e.nombre, e.usuario), String(e.usuario || '')]); r.callar = t === llave(s.palabra); }
      if (r.callar || o.contesta === false || filtro?.sucia(e.texto)) return r;
      const x = (o.respuestas || []).find(y => y.dice?.trim() && !(ahora - this.dichas.get(y.dice) < CALMA) && String(y.cuando || '').split(',').some(c => llave(c).trim() && t.includes(llave(c))));
      if (x) { this.dichas.set(x.dice, ahora); r.dice = conNombre(x.dice, quien); } return r;
    }
    /** El recordatorio que toca ahora, o nada. Se pregunta cada segundo mientras se lee un live. */
    recordar(o = {}) {
      const l = (o.avisos || []).filter(t => t.trim()), t = this.reloj(); if (o.recuerda === false || !l.length) { this.desde = t; return ''; }
      if (t - this.desde < (o.cada || 10) * 60000) return ''; this.desde = t; return l[this.turno++ % l.length].trim();
    }
    abrirSorteo(palabra, siguen = false) { this.sorteo = { id: this.nuevo(), palabra: llave(palabra).trim() ? palabra.trim().slice(0, 30) : 'yo', siguen, abierto: true, gente: new Map(), ganadores: [] }; return `Empieza el sorteo. Escribe «${this.sorteo.palabra}» en el chat para participar${siguen ? '. Es para quienes me siguen' : ''}.`; }
    /** Alguien al azar que no haya ganado ya. Todos tienen la misma suerte, escriban una vez o cien. */
    sacar() { const s = this.sorteo; if (!s) return null; const l = [...s.gente].filter(([id]) => !s.ganadores.includes(id)); if (!l.length) return null; s.abierto = false; const [id, [nombre, usuario]] = l[Math.min(l.length - 1, Math.floor(this.azar() * l.length))]; s.ganadores.push(id); return { nombre, usuario }; }
    abrirVoto(pregunta, opciones) {
      const l = opciones.map(x => String(x).trim().slice(0, 30)).filter(Boolean).slice(0, 4), q = String(pregunta || '').trim().slice(0, 80); if (l.length < 2) return ''; this.voto = { id: this.nuevo(), pregunta: q, opciones: l, abierto: true, votos: new Map() };
      return `Votación. ${q ? q + (/[.?!]$/.test(q) ? ' ' : '. ') : ''}Escribe ${l.map((x, i) => `${LETRAS[i]} para ${x}`).join(', ').replace(/, (?=[^,]*$)/, ' o ')}.`;
    }
    cuentas() { const v = this.voto, n = v ? v.opciones.map(() => 0) : []; if (v) for (const [k] of v.votos.values()) if (k in n) n[k]++; return n; }
    cerrarVoto() {
      const v = this.voto; if (!v) return ''; v.abierto = false; const n = this.cuentas(), total = v.votos.size, mas = Math.max(...n); if (!total) return 'Se cerró la votación. Nadie votó.';
      const g = v.opciones.filter((_, i) => n[i] === mas); return g.length > 1 ? `Empate entre ${juntos(g)}, con ${mas} ${mas === 1 ? 'voto' : 'votos'} cada uno.` : `Ganó ${g[0]}, con ${mas} de ${total} ${total === 1 ? 'voto' : 'votos'}.`;
    }
    /** Una línea para ponerla encima del juego. */
    letrero(entre = '   ') {
      const { voto: v, sorteo: s } = this; if (v?.abierto) { const n = this.cuentas(); return v.opciones.map((x, i) => `${LETRAS[i]} ${x}: ${n[i]}`).join(entre); }
      return s?.abierto ? `Sorteo: escribe «${s.palabra}». Van ${s.gente.size}` : '';
    }
    nuevo() { return `${this.reloj().toString(36)}${Math.floor(this.azar() * 1e6).toString(36)}`; }
    /** Lo que el servidor necesita para llevar la cuenta mientras el teléfono duerme la página. */
    abierto() { const { voto: v, sorteo: s } = this; return { sorteo: s?.abierto ? { id: s.id, palabra: s.palabra, siguen: s.siguen } : null, voto: v?.abierto ? { id: v.id, opciones: v.opciones } : null }; }
    /** En el servidor: sigue lo que el teléfono tiene abierto. Lo cerrado se olvida. */
    seguir(d) {
      const s = d?.sorteo, v = d?.voto, id = x => typeof x?.id === 'string' && /^[a-z0-9]{1,24}$/.test(x.id);
      if (!id(s) || typeof s.palabra !== 'string' || !llave(s.palabra).trim()) this.sorteo = null; else if (this.sorteo?.id !== s.id) this.sorteo = { id: s.id, palabra: s.palabra.slice(0, 30), siguen: s.siguen === true, abierto: true, gente: new Map(), ganadores: [] };
      if (!id(v) || !Array.isArray(v.opciones) || v.opciones.length < 2) this.voto = null; else if (this.voto?.id !== v.id) this.voto = { id: v.id, pregunta: '', opciones: v.opciones.slice(0, 4).map(x => String(x).slice(0, 30)), abierto: true, votos: new Map() };
    }
    /** Lo contado, listo para mandarlo o guardarlo. */
    datos() { const pon = (x, k) => x && { ...x, [k]: [...x[k]] }; return { sorteo: pon(this.sorteo, 'gente'), voto: pon(this.voto, 'votos') }; }
    cargar(d) { const pon = (x, k) => x && Array.isArray(x[k]) ? { ...x, [k]: new Map(x[k]) } : null; this.sorteo = pon(d?.sorteo, 'gente'); this.voto = pon(d?.voto, 'votos'); }
    /** Suma lo que contó el servidor. Nadie entra dos veces, y de cada quien vale su último voto. */
    mezclar(d) {
      const s = this.sorteo, v = this.voto;
      if (s?.abierto && d?.sorteo?.id === s.id) for (const [id, x] of d.sorteo.gente) if (!s.gente.has(id)) s.gente.set(id, [String(x[0]), String(x[1])]);
      if (v?.abierto && d?.voto?.id === v.id) for (const [id, [k, t]] of d.voto.votos) if (k in v.opciones && !(v.votos.get(id)?.[1] > t)) v.votos.set(id, [k, t]);
    }
  }

  // ---------- El live ----------
  const milis = t => { t = Number(t) || 0; return t > 0 && t < 1e11 ? t * 1000 : t; };
  /** Convierte los mensajes de Euler Stream en eventos. «monedas» suma; «regalo» anuncia el combo entero una sola vez. */
  class Lector {
    constructor(reloj = Date.now) { this.reloj = reloj; this.vistos = new Set(); this.combos = new Map(); this.donado = new Map(); this.sala = ''; this.desde = 0; }
    /** Lo de hasta ahora ya se contó por otro lado: lo que TikTok repita es viejo. */
    ponerseAlDia() { this.desde = 0; }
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
      if (sala && sala !== '0' && sala !== this.sala) { this.sala = sala; this.donado.clear(); s.push({ tipo: 'sala', sala }); }
      if (tipo === 'WebcastRoomUserSeqMessage') return [...s, { tipo: 'viendo', cuantos: Number(d.viewerCount) || 0 }];
      const u = d.user, usuario = String(u?.uniqueId ?? ''), uid = u?.userId && String(u.userId) !== '0' ? String(u.userId) : usuario;
      if (!uid) return s;
      const de = { id: uid, usuario, nombre: String(u.nickname || usuario), foto: u.profilePicture?.url?.[0] || null };
      if (tipo === 'WebcastChatMessage') { const texto = String(d.comment ?? '').trim(), t = milis(d.common?.createTime), q = d.userIdentity; if (texto) s.push({ tipo: 'comentario', ...de, texto, donado: this.donado.get(uid) || 0, ...(q && { sigue: !!(q.isFollowerOfAnchor || q.isMutualFollowingWithAnchor), casa: !!(q.isAnchor || q.isModeratorOfAnchor) }), reciente: !t || (ahora - t < 20000 && t >= this.desde) }); }
      else if (tipo === 'WebcastGiftMessage') { const t = milis(d.common?.createTime); const l = this.combo(de, d, t > 0 && t < this.desde); for (const m of l) if (m.tipo === 'monedas') this.donado.set(uid, (this.donado.get(uid) || 0) + m.monedas); s.push(...l); }
      else if (tipo === 'WebcastLikeMessage') { if (Number(d.likeCount) > 0) s.push({ tipo: 'likes', ...de, cantidad: Number(d.likeCount) }); }
      else if (tipo === 'WebcastMemberMessage') s.push({ tipo: 'entrada', ...de });
      else if (tipo === 'WebcastSocialMessage') { if (String(d.action) === '1') s.push({ tipo: 'seguidor', ...de }); if (String(d.action) === '3') s.push({ tipo: 'compartido', ...de }); }
      return s;
    }
    /** viejo: TikTok lo mandó otra vez al conectar. Suma sus monedas, pero la voz no lo repite. */
    combo(de, d, viejo) {
      const g = d.giftDetails || {}, valor = Number(g.diamondCount) || 0, nombre = g.giftName || 'regalo', n = Math.max(1, Number(d.repeatCount) || 0), dibujo = g.giftImage?.url?.[0] || null;
      const m = (c) => ({ tipo: 'monedas', ...de, monedas: valor * c, cantidad: c, regalo: nombre, ...(viejo && { viejo }) });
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
  /** Con cuántos mensajes se conoce el ritmo del live, y lo menos que se espera antes de darlo por cortado. */
  const CONOCE = 20, MINIMO = 15000;
  const CALLADA = -2;
  /** Mantiene abierta la conexión y reintenta sola. alEstado('conectando'|'conectado'|'parado'|'error', motivo). */
  class Conexion {
    constructor({ pase, alEstado, alEvento, servidor = 'wss://ws.eulerstream.com/', espera = ms => new Promise(r => setTimeout(r, ms)), Socket = globalThis.WebSocket, hayRed = () => globalThis.navigator?.onLine !== false, silencio = 60000 }) { Object.assign(this, { pedir: pase, alEstado, alEvento, servidor, espera, Socket, hayRed, silencio }); this.turno = 0; this.usuario = ''; this.oido = 0; }
    parar() { this.turno++; this.usuario = ''; this.soltar(); this.ws = null; this.alEstado('parado'); }
    /** Deja la conexión y la espera anteriores sin nada pendiente. */
    soltar() { this.despierta?.(); this.cortar?.(); }
    fallar(m) { this.usuario = ''; this.alEstado('error', m); }
    /** Al volver de otra app: si estaba esperando, prueba ya; si la conexión lleva callada un rato, abre otra. */
    revivir(callada = 20000) { if (!this.usuario) return; this.despierta?.(); if (this.cortar && Date.now() - this.oido > callada) this.cortar(); }
    async abrir(usuario) {
      this.soltar(); const turno = ++this.turno, lector = this.lector = new Lector(); this.usuario = usuario; this.paciencia = this.silencio; let pase = '', hasta = 0, fallos = 0;
      const dormir = ms => Promise.race([this.espera(ms), new Promise(r => { this.despierta = r; })]).then(() => { this.despierta = null; });
      this.alEstado('conectando');
      while (turno === this.turno) {
        // Sin internet no se gastan intentos: se queda esperando y vuelve sola.
        if (!this.hayRed()) { this.alEstado('conectando', 'Sin internet'); await dormir(5000); continue; }
        let codigo = -1, aviso = null;
        try {
          if (Date.now() >= hasta) { pase = await this.pedir(usuario); hasta = Date.now() + 8 * 60000; }
          if (turno !== this.turno) return;
          codigo = await this.escuchar(usuario, pase, lector, turno, () => { fallos = 0; this.alEstado('conectado'); });
        } catch (e) { if (turno !== this.turno) return; if (e.definitivo) return this.fallar(e.message); aviso = String(e.message).replace(/\.$/, ''); }
        if (turno !== this.turno) return;
        // Se quedó callada y se cambió por otra: no es un fallo ni hay que esperar.
        if (codigo === CALLADA) continue;
        fallos++; if (codigo === 4401 || codigo === 4403) hasta = 0;
        const [motivo, maximo] = MOTIVOS[codigo] || [() => aviso || 'Se cortó la conexión', 240];
        if (fallos >= maximo) return this.fallar(`${motivo(usuario)}. Toca «Conectar» para volver a intentarlo.`);
        this.alEstado('conectando', motivo(usuario));
        await dormir(codigo === 4404 || codigo === 4005 ? 30000 : fallos === 1 ? 300 : Math.min(30000, 1000 * 2 ** Math.min(fallos - 2, 5)));
      }
    }
    escuchar(usuario, pase, lector, turno, alAbrir) {
      return new Promise(fin => {
        const ws = this.ws = new this.Socket(`${this.servidor}?uniqueId=${encodeURIComponent(usuario)}&jwtKey=${encodeURIComponent(pase)}`); let abierto = false, dijo = false, van = 0, ritmo = 0;
        // Al cambiar de Wi-Fi a datos la conexión puede morir sin avisar. Si lleva mucho callada se abre otra; en un live tranquilo se espera cada vez más.
        const reloj = setInterval(() => { if (turno !== this.turno) return; lector.vencidos().forEach(this.alEvento); if (ws.readyState === 0 && Date.now() - this.oido > Math.min(20000, this.silencio)) return cortar(-1); if (Date.now() - this.oido > (van < CONOCE ? this.paciencia : Math.min(this.paciencia, Math.max(MINIMO, ritmo * 12)))) { if (!dijo) this.paciencia = Math.min(480000, this.paciencia * 2); cortar(abierto ? CALLADA : -1); } }, 1000);
        // Un teléfono que congeló la página puede no avisar nunca de que la conexión murió: se da por cortada a mano.
        this.oido = Date.now(); const cortar = this.cortar = (codigo = -1) => { ws.onmessage = ws.onclose = null; ws.close(1000); fin2(codigo); }, fin2 = codigo => { clearInterval(reloj); if (this.cortar === cortar) this.cortar = null; fin(codigo); };
        ws.onmessage = m => {
          // Un live que hablaba cada segundo y se calla de golpe está cortado: se nota en 15 segundos y no en 60.
          const ahora = Date.now(); if (++van > 1) ritmo = Math.max(ahora - this.oido, ritmo * .9); this.oido = ahora; if (turno !== this.turno || typeof m.data !== 'string') return;
          // El servidor acepta la conexión antes de entrar al live: solo cuenta al llegar datos de él.
          if (!abierto && m.data.includes('"Webcast')) { abierto = true; alAbrir(); } else if (abierto && !dijo) { dijo = true; this.paciencia = this.silencio; }
          lector.leer(m.data).forEach(this.alEvento);
        };
        ws.onclose = e => fin2(e.code);
      });
    }
  }
  return { recortarMp3, wav, nombreLimpio, mensajeHablado, IDIOMAS, extranjero, Filtro, regalo, frase, escena, Lector, Conexion, llano, silenciado, Repetidos, Libreta, Bot, nombreDicho };
})();
if (typeof module !== 'undefined') module.exports = Nucleo;
