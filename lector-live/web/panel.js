/* El panel del administrador. Habla con el mismo servidor que el de Android: lo que se cambia en uno sale en el otro. */
'use strict';
const PERMISOS_PANEL = [['puede_chat', 'Leer el live'], ['puede_alertas', 'Alertas'], ['puede_juego', 'Juego'], ['puede_ruleta', 'Ruleta'], ['puede_musica', 'Música'], ['puede_cortina', 'Cortina'], ['puede_traduccion', 'Traductor']];
const TIEMPOS_PANEL = [[1, '1 día'], [7, '7 días'], [30, '30 días'], [90, '90 días'], [0, 'Sin fin']];

/** Sin letras ni números que se confundan al copiarla a mano. */
function claveNueva(largo = 10) {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = '';
  while (s.length < largo) for (const n of crypto.getRandomValues(new Uint8Array(largo))) if (n < 248 && s.length < largo) s += letras[n % 31];
  return s;
}
function leQueda(hasta, ahora = Date.now()) {
  if (!hasta) return 'Sin fecha de fin'; const ms = new Date(hasta) - ahora, h = Math.floor(ms / 3600000);
  return ms <= 0 ? 'Acceso vencido' : h < 1 ? 'Le queda menos de 1 hora' : h < 48 ? `Le quedan ${h} h` : `Le quedan ${Math.round(ms / 86400000)} días`;
}

/** [pedir] manda la orden: el servidor comprueba cada vez que quien la pide es administrador. Aquí solo se dibuja. */
class Panel {
  constructor({ sitio, nodo, boton, interruptor, elegir, abrirHoja, cerrarHoja, pedir, exportar, nuevoCorreo }) {
    Object.assign(this, { sitio, nodo, boton, interruptor, elegir, abrirHoja, cerrarHoja, pedir, exportar, nuevoCorreo });
    this.d = null; this.visto = ''; this.abiertas = new Set(); this.nueva = null; this.nuevaEuler = null; this.dado = ''; this.dia = {}; this.ocupado = 0; this.fila = Promise.resolve(); this.turno = 0;
    this.recado = nodo('p.recado', { role: 'status', hidden: true });
  }

  // ---------- Hablar con el servidor ----------
  async ver(callado) {
    const turno = ++this.turno;
    try {
      const d = await this.pedir('ver', {}), s = JSON.stringify(d); if (turno !== this.turno) return;
      this.falla = ''; if (s === this.visto && callado) return; this.visto = s; this.d = d; this.pintar();
    } catch (e) { if (turno === this.turno && !callado) { this.falla = e.message; this.pintar(); } }
  }
  /** Hace algo, vuelve a leer todo y avisa. Si se tocan dos cosas seguidas, van una detrás de otra. */
  hacer(accion, datos, listo) { this.ocupado++; return this.fila = this.fila.then(() => this.mandar(accion, datos, listo)); }
  async mandar(accion, datos, listo) {
    this.turno++; this.sitio.setAttribute('aria-busy', 'true');
    try { const r = await this.pedir(accion, datos), t = typeof listo === 'function' ? listo(r) : listo; this.visto = ''; await this.ver(); if (t) this.avisar(t); return true; }
    catch (e) { this.avisar(e.message, true); this.pintar(); return false; }
    finally { if (!--this.ocupado) this.sitio.removeAttribute('aria-busy'); }
  }
  /** Trae lo que se haya cambiado desde otro teléfono, sin pisar lo que se está escribiendo. */
  alDia() {
    const escribe = this.sitio.contains(document.activeElement) && document.activeElement.matches('input:not([type=checkbox]), textarea');
    if (!this.ocupado && !escribe && !this.nueva && !this.nuevaEuler && !this.sucio()) this.ver(true);
  }
  sucio() { return [...this.sitio.querySelectorAll('input:not([type=checkbox]), textarea')].some(i => i.value !== i.defaultValue); }
  avisar(t, mal) { const r = this.recado; r.textContent = t; r.classList.toggle('mal', !!mal); r.hidden = false; if (!r.isConnected) document.body.append(r); clearTimeout(this.reloj); this.reloj = setTimeout(() => { r.hidden = true; }, mal ? 9000 : 5000); }
  seguro(pregunta, si, f) { const { nodo, boton } = this; this.abrirHoja(pregunta, nodo('div.par', {}, boton('No', () => this.cerrarHoja()), nodo('button.boton.peligro', { type: 'button', onclick: () => { this.cerrarHoja(); f(); } }, si))); }

  // ---------- Dibujar ----------
  campo(t, props = {}) { return this.nodo('label.campo', {}, t, this.nodo('input', { autocomplete: 'off', ...props })); }
  pintar() {
    const { nodo, boton, d } = this;
    if (!d) return this.sitio.replaceChildren(nodo('h1', {}, 'Panel'), ...(this.falla ? [nodo('p.falla', { role: 'alert' }, this.falla), boton('Intentar otra vez', () => this.ver())] : [nodo('p.nota', {}, 'Cargando el panel…')]));
    this.sitio.replaceChildren(...[nodo('h1', {}, 'Panel'), nodo('p.nota', {}, 'Es el mismo panel de la app de Android. Lo que cambies aquí llega a los dos.'),
      this.falla && nodo('p.falla', { role: 'alert' }, this.falla), d.servicio?.caido && nodo('p.falla', { role: 'alert' }, 'El lector del chat no responde ahora mismo.'),
      nodo('h2', {}, 'Personas'), this.alta(), ...d.personas.map(p => this.persona(p)),
      nodo('h2', {}, 'Cuentas de Euler'), nodo('p.nota', {}, d.eulers.length < 2 ? 'Puedes tener varias. Al añadir la segunda eliges aquí quién usa cada una.' : 'Toca los nombres para elegir quién usa cada cuenta. Quien no esté en ninguna usa la menos cargada. Las barras son las conexiones de los últimos 7 días.'),
      ...d.eulers.map(e => this.euler(e)), this.altaEuler(),
      nodo('h2', {}, 'Repartir mis ajustes'), nodo('p.nota', {}, 'Todos recibirán la voz, las alertas y las ruletas que tienes en esta página. Después cada quien puede cambiarlas. Para repartir también el juego y los tamaños de la burbuja, hazlo desde tu app de Android.'),
      boton('Enviar a todos', () => this.seguro('¿Cambiar los ajustes de todas las personas por los tuyos?', 'Sí, enviar', () => this.hacer('repartir', { config: this.exportar() }, r => !r.cuantas ? 'Todavía no hay a quién enviarlos.' : r.cuantas === 1 ? 'Enviados a 1 persona.' : `Enviados a ${r.cuantas} personas.`))),
      ...this.mantenimiento(), ...this.whatsapp(), ...this.miAcceso()].filter(Boolean));
  }

  funciones(si, f) { const { nodo } = this; return [nodo('h3', {}, 'Puede usar'), this.elegir('Puede usar', PERMISOS_PANEL, si, f, true)]; }
  asignada(id, f) { return this.d.eulers.length < 2 ? [] : [this.nodo('h3', {}, 'Cuenta de Euler'), this.elegir('Cuenta de Euler', [['', 'La menos cargada'], ...this.d.eulers.map(e => [e.id, e.nombre])], id || '', f)]; }
  fin(dias) { return dias ? new Date(Date.now() + dias * 86400000).toISOString() : null; }

  alta() {
    const { nodo, boton } = this;
    if (this.dado) {
      const t = this.dado, copiar = async () => { try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); this.avisar('Copiado. Pégalo donde quieras.'); } } catch (e) { if (e.name !== 'AbortError') this.avisar('No se pudo copiar. Mantén el dedo sobre el texto para copiarlo.', true); } };
      return nodo('article.ficha', {}, nodo('h3', {}, 'Dale estos datos'), nodo('p.datos', {}, t), nodo('p.nota', {}, 'La clave no se vuelve a mostrar.'), boton(navigator.share ? 'Enviar por WhatsApp u otra app' : 'Copiar', copiar, false), boton('Listo', () => { this.dado = ''; this.pintar(); }));
    }
    if (!this.nueva) return boton('Añadir persona', () => { this.nueva = { nombre: '', correo: '', clave: claveNueva(), dias: 30, si: PERMISOS_PANEL.map(p => p[0]), euler: '' }; this.pintar(); this.sitio.querySelector('form input').focus(); }, false);
    const n = this.nueva, poner = k => e => { n[k] = e.target.value; }, dar = nodo('button.boton', {}, 'Dar acceso');
    return nodo('form.ficha', { onsubmit: async e => {
      e.preventDefault(); dar.disabled = true; const correo = n.correo.trim().toLowerCase(), texto = `DoxeoMbl\n${location.origin}\nCorreo: ${correo}\nClave: ${n.clave}`;
      const bien = await this.hacer('crear', { nombre: n.nombre, correo, clave: n.clave, acceso_hasta: this.fin(n.dias), euler_id: n.euler || null, ...Object.fromEntries(PERMISOS_PANEL.map(([k]) => [k, n.si.includes(k)])) }, () => { this.nueva = null; this.dado = texto; return 'Listo. Ya puede entrar.'; });
      if (!bien) dar.disabled = false;
    } }, this.campo('Nombre', { value: n.nombre, maxLength: 40, oninput: poner('nombre') }), this.campo('Correo con el que entrará', { type: 'email', required: true, autocapitalize: 'none', value: n.correo, placeholder: 'juan@doxeo.com', oninput: poner('correo') }), nodo('p.nota', {}, 'Puede ser inventado: no hay que verificarlo y entra enseguida.'),
    this.campo('Clave, 8 o más caracteres', { required: true, minLength: 8, autocapitalize: 'none', spellcheck: false, value: n.clave, oninput: poner('clave') }),
    nodo('h3', {}, 'Tiempo de acceso'), this.elegir('Tiempo de acceso', TIEMPOS_PANEL, n.dias, k => { n.dias = k; }), ...this.funciones(n.si, (k, si) => { n.si = si ? [...n.si, k] : n.si.filter(x => x !== k); }), ...this.asignada(n.euler, k => { n.euler = k; }),
    dar, boton('Cancelar', () => { this.nueva = null; this.pintar(); }));
  }

  persona(p) {
    const { nodo, boton } = this, vencido = p.acceso_hasta && new Date(p.acceso_hasta) <= Date.now(), quien = p.nombre || p.correo.split('@')[0], editar = (d, t) => this.hacer('editar', { id: p.id, ...d }, t);
    const [clase, estado] = p.es_admin ? ['jefe', 'Administrador'] : p.estado === 'bloqueado' ? ['mal', 'Bloqueada'] : vencido ? ['mal', 'Acceso vencido'] : p.estado !== 'aprobado' ? ['espera', 'Sin aprobar'] : ['bien', leQueda(p.acceso_hasta)];
    const cabeza = [nodo('i.punto.' + clase, { 'aria-hidden': 'true' }), nodo('span', {}, nodo('strong', {}, quien), nodo('small', {}, `${estado}. ${!p.usos ? 'Sin conexiones' : p.usos === 1 ? '1 conexión' : p.usos + ' conexiones'} esta semana`))];
    if (p.es_admin) return nodo('article.ficha', {}, nodo('div.cabeza', {}, ...cabeza));
    const clave = nodo('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: false, minLength: 8, required: true }), caja = nodo('details.ficha', { open: this.abiertas.has(p.id), ontoggle: () => { caja.open ? this.abiertas.add(p.id) : this.abiertas.delete(p.id); } }, nodo('summary.cabeza', {}, ...cabeza),
      nodo('div.dentro', {}, nodo('p.nota', {}, p.correo), ...this.funciones(PERMISOS_PANEL.map(x => x[0]).filter(k => p[k]), (k, si) => editar({ [k]: si })),
        nodo('h3', {}, 'Dar tiempo desde hoy'), this.elegir('Dar tiempo desde hoy', TIEMPOS_PANEL, p.acceso_hasta ? null : 0, k => editar({ acceso_hasta: this.fin(k) }, 'Tiempo cambiado.')), ...this.asignada(p.euler_id, k => editar({ euler_id: k || null })),
        nodo('form.renglon', { onsubmit: e => { e.preventDefault(); editar({ clave: clave.value }, 'Clave cambiada. Tendrá que volver a entrar.'); } }, nodo('label.campo', {}, 'Clave nueva, 8 o más caracteres', clave), nodo('button.boton.linea', {}, 'Cambiar su clave')),
        boton('Enviarle mis ajustes', () => this.hacer('repartir', { config: this.exportar(), ids: [p.id] }, `Tus ajustes le llegarán a ${quien} en un momento.`)),
        p.estado === 'aprobado' ? boton('Bloquear', () => this.seguro(`¿Bloquear a ${quien}? Saldrá y no podrá leer lives.`, 'Sí, bloquear', () => editar({ estado: 'bloqueado' }, 'Bloqueada.'))) : boton('Volver a dar acceso', () => editar({ estado: 'aprobado' }, 'Ya puede entrar.'), false),
        nodo('button.boton.peligro', { type: 'button', onclick: () => this.seguro(`¿Borrar para siempre a ${p.correo}?`, 'Sí, borrar', () => this.hacer('borrar', { id: p.id }, 'Persona borrada.')) }, 'Borrar')));
    return caja;
  }

  euler(e) {
    const { nodo } = this, guardar = this.hacer.bind(this);
    return nodo('article.ficha', {}, this.interruptor(e.nombre, e.activa, v => guardar('euler_guardar', { id: e.id, activa: v }), `Termina en ${e.final}. ${e.personas === 1 ? '1 persona asignada' : e.personas + ' personas asignadas'}.`), ...this.quienes(e), this.barras(e),
      nodo('p.nota', {}, `Hoy: ${e.hoy} ${e.hoy === 1 ? 'conexión' : 'conexiones'}, ${!e.fallos ? 'sin fallos' : e.fallos === 1 ? '1 fallida' : e.fallos + ' fallidas'}.`),
      this.d.eulers.length > 1 && nodo('button.boton.peligro', { type: 'button', onclick: () => this.seguro(`¿Quitar ${e.nombre}? Sus personas pasarán a otra.`, 'Sí, quitar', () => guardar('euler_borrar', { id: e.id }, 'Cuenta quitada.')) }, 'Quitar cuenta'));
  }
  /** Con dos cuentas o más, los nombres de quienes usan esta: se tocan para ponerlos o quitarlos. */
  quienes(e) {
    const { d, nodo } = this, corto = p => p.nombre || p.correo.split('@')[0]; if (d.eulers.length < 2) return [];
    return [nodo('h3', {}, 'Quién la usa'), this.elegir(`Quién usa ${e.nombre}`, d.personas.map(p => [p.id, corto(p)]), d.personas.filter(p => p.euler_id === e.id).map(p => p.id), (id, si) => this.hacer('editar', { id, euler_id: si ? e.id : null }, `${corto(d.personas.find(p => p.id === id))} usa ${si ? e.nombre : 'la menos cargada'}.`), true)];
  }
  /** Conexiones por día. Una sola serie: un color, sin leyenda; el número sale en el día más alto y en el que se toca. */
  barras(e) {
    const { nodo } = this, dias = this.d.dias.filter(x => x.id === e.id), mayor = Math.max(1, ...dias.map(x => x.pases)); if (!dias.length) return null;
    const alto = this.dia[e.id] ?? dias.reduce((m, x, i) => x.pases >= dias[m].pases ? i : m, 0), nombre = (d, largo) => new Date(d + 'T12:00').toLocaleDateString('es', { weekday: largo ? 'long' : 'short' }).replace('.', '');
    const caja = nodo('div.dias', { role: 'group', 'aria-label': 'Conexiones por día' }, ...dias.map((x, i) => nodo('button', { type: 'button', 'aria-pressed': i === alto, 'aria-label': `${nombre(x.dia, true)}: ${x.pases}`, onclick: () => { this.dia[e.id] = i; [...caja.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); } },
      nodo('b', {}, String(x.pases)), nodo('span.riel', {}, nodo('i', { style: `height:${x.pases ? Math.max(4, x.pases / mayor * 100) : 0}%` })), nodo('small', {}, nombre(x.dia)))));
    return caja;
  }
  altaEuler() {
    const { nodo, boton } = this; if (!this.nuevaEuler) return boton('Añadir cuenta de Euler', () => { this.nuevaEuler = { nombre: '', cuenta: '', clave: '' }; this.pintar(); });
    const n = this.nuevaEuler, poner = k => e => { n[k] = e.target.value.trim(); };
    return nodo('form.ficha', { onsubmit: e => { e.preventDefault(); this.hacer('euler_guardar', { ...n }, () => { this.nuevaEuler = null; return 'Cuenta añadida y probada. Ya puedes elegir quién la usa.'; }); } }, nodo('p.nota', {}, 'Los dos datos están en tu panel de eulerstream.com. Se prueban antes de guardarse y la clave queda cifrada en el servidor.'),
      this.campo('Nombre para reconocerla', { required: true, maxLength: 40, value: n.nombre, oninput: poner('nombre') }), this.campo('Número de cuenta', { required: true, value: n.cuenta, oninput: poner('cuenta') }), this.campo('Clave de la API', { type: 'password', autocomplete: 'new-password', required: true, value: n.clave, oninput: poner('clave') }),
      nodo('button.boton', {}, 'Probar y guardar'), boton('Cancelar', () => { this.nuevaEuler = null; this.pintar(); }));
  }

  mantenimiento() {
    const { nodo } = this, s = this.d.servicio || {}, mensaje = nodo('input', { maxLength: 200, value: s.mensaje || '', placeholder: 'Volvemos en un rato' }); mensaje.defaultValue = s.mensaje || '';
    return [nodo('h2', {}, 'Mantenimiento'), nodo('label.campo', {}, 'Mensaje para todos (opcional)', mensaje),
      this.interruptor('Cerrar la app a los demás', !!s.mantenimiento, si => this.hacer('mantenimiento', { si, mensaje: mensaje.value }, si ? 'La app y la página están en mantenimiento.' : 'La app y la página vuelven a estar abiertas.'), 'Verán una pantalla de mantenimiento en Android y en la página. Tú puedes seguir entrando.')];
  }
  whatsapp() {
    const { nodo } = this, a = this.d.aviso || {}, tel = nodo('input', { type: 'tel', autocomplete: 'off', value: a.telefono || '' }), clave = nodo('input', { autocomplete: 'off', autocapitalize: 'none' }); tel.defaultValue = a.telefono || '';
    return [nodo('h2', {}, 'Avisos por WhatsApp'), nodo('p.nota', {}, 'Te escribe si el lector del chat se cae y cuando vuelve. Usa CallMeBot, un servicio gratis y no oficial: a veces tarda.'),
      !a.con_clave && nodo('p.nota', {}, 'Para activarlo: guarda en tus contactos el número que da callmebot.com, mándale «I allow callmebot to send me messages» y pega aquí la clave que te responda.'),
      nodo('form.renglon', { onsubmit: e => { e.preventDefault(); this.hacer('aviso', { telefono: tel.value, clave: clave.value }, r => `Resultado: ${r.resultado || 'guardado'}`); } }, nodo('label.campo', {}, 'Tu WhatsApp, con código de país', tel), nodo('label.campo', {}, a.con_clave ? 'Clave guardada. Escribe otra para cambiarla' : 'Clave de CallMeBot', clave), nodo('button.boton.linea', {}, 'Guardar y enviar prueba'))];
  }
  miAcceso() {
    const { nodo } = this, correo = nodo('input', { type: 'email', autocomplete: 'off', autocapitalize: 'none' }), clave = nodo('input', { type: 'password', autocomplete: 'new-password', minLength: 8 });
    return [nodo('h2', {}, 'Mi acceso'), nodo('p.nota', {}, 'Vale para la app y para la página.'), nodo('form.renglon', { onsubmit: e => {
      e.preventDefault(); if (!correo.value && !clave.value) return this.avisar('Escribe un correo o una contraseña nueva.', true);
      this.hacer('mi_acceso', { correo: correo.value.trim(), clave: clave.value }, r => { if (r.correo) this.nuevoCorreo(r.correo); return 'Acceso cambiado. Úsalo la próxima vez que entres.'; });
    } }, nodo('label.campo', {}, 'Correo nuevo (opcional)', correo), nodo('label.campo', {}, 'Contraseña nueva (opcional)', clave), nodo('button.boton.linea', {}, 'Cambiar mi acceso'))];
  }
}
if (typeof module !== 'undefined') module.exports = { claveNueva, leQueda };
