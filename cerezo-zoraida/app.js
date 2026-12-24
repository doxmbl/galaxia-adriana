// El recorrido: capullo, cuenta regresiva, renacer, un pétalo cada día y el final.
(() => {
  const $ = id => document.getElementById(id), DIA = 864e5, TOTAL = 365;
  const INICIO = Date.UTC(2026, 11, 25, 5), FINAL = Date.UTC(2027, 11, 25, 5); // medianoche en Perú (UTC-5)
  const CLAVE = 'cerezo-de-zoraida', PE = window.PERSONAL || {}, PA = window.PALABRAS, body = document.body;
  const MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
  const SEM = 'domingo lunes martes miércoles jueves viernes sábado'.split(' ');

  // ── Memoria ───────────────────────────────────────────────
  const limpio = () => ({ renacido: false, carta: false, final: false, abiertos: [], musica: true, avisos: [] });
  function leer() { try { const d = JSON.parse(localStorage.getItem(CLAVE)); if (d && typeof d === 'object') { const e = { ...limpio(), ...d }; e.abiertos = [...new Set((Array.isArray(e.abiertos) ? e.abiertos : []).filter(n => Number.isInteger(n) && n >= 1 && n <= TOTAL))]; if (!Array.isArray(e.avisos)) e.avisos = []; return e; } } catch { } return limpio(); }
  let real = leer(), S = real, prueba = null, ajuste = 0;
  const guardar = () => { if (prueba) return; try { localStorage.setItem(CLAVE, JSON.stringify(real)); } catch { } };
  const ahora = () => Date.now() + ajuste + (prueba ? prueba.salto : 0);
  const diaDe = t => t < INICIO ? 0 : Math.min(TOTAL + 1, Math.floor((t - INICIO) / DIA) + 1);
  const fechaDe = n => new Date(INICIO + (n - 1) * DIA - 5 * 36e5); // se lee con getUTC*
  const fecha = (n, sem) => { const d = fechaDe(n); return (sem ? SEM[d.getUTCDay()] + ' ' : '') + d.getUTCDate() + ' de ' + MES[d.getUTCMonth()]; };

  // ── Textos ────────────────────────────────────────────────
  const apodo = (PE.apodo || '').trim() || 'mi amor';
  const llenar = t => t.replace(/\{apodo\}/g, apodo);
  function diaPropio(f) { const m = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(f || ''); if (!m) return 0; for (let n = 1; n <= TOTAL; n++) { const d = fechaDe(n); if (d.getUTCDate() === +m[1] && d.getUTCMonth() + 1 === +m[2]) return n; } return 0; }
  const cumple = diaPropio(PE.cumpleanos), aniv = diaPropio(PE.aniversario), oro = { ...PA.dorados }, recuerdos = {};
  (PE.recuerdos || []).forEach((r, i) => { if (r && r.trim() && PA.diasDeRecuerdo[i]) { let d = PA.diasDeRecuerdo[i]; recuerdos[d] = r.trim(); oro[d] = 'Un recuerdo nuestro'; } });
  if (aniv) oro[aniv] = 'Nuestro aniversario'; if (cumple) oro[cumple] = 'Tu cumpleaños';
  const mensaje = n => llenar(n === cumple ? PA.cumpleanos.join(' ') : n === aniv ? PA.aniversario : MENSAJES[n - 1]);
  const pendientes = () => { const h = Math.min(TOTAL, diaDe(ahora())), v = new Set(S.abiertos), p = []; for (let n = 1; n <= h; n++) if (!v.has(n)) p.push(n); return p; };
  const siguiente = () => { const p = pendientes(), h = diaDe(ahora()); return p.includes(h) ? h : p[0] || 0; };

  // ── Música ────────────────────────────────────────────────
  const audio = $('audio'); let rampa = 0, esperandoToque = false;
  function volumen(a, ms, fin) { clearInterval(rampa); const de = audio.volume, t0 = performance.now(); rampa = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); try { audio.volume = de + (a - de) * k; } catch { } if (k >= 1) { clearInterval(rampa); fin && fin(); } }, 60); }
  function pintarMusica() { const s = body.dataset.modo === 'fiesta' ? S.musica : !audio.paused; $('musica').setAttribute('aria-pressed', s); $('musica').setAttribute('aria-label', s ? 'Pausar la música' : 'Poner la música'); }
  function sonar() {
    if (!S.musica || !audio.paused) return; try { audio.volume = 0; } catch { }
    const p = audio.play(); if (p) p.then(() => { esperandoToque = false; volumen(.8, 5000); pintarMusica(); }).catch(() => { esperandoToque = true; pintarMusica(); });
  }
  for (const e of ['pointerup', 'touchend', 'keydown']) document.addEventListener(e, ev => { if (esperandoToque && !(ev.target.closest && ev.target.closest('#musica'))) sonar(); }, { passive: true });
  $('musica').onclick = () => { esperandoToque = false; if (body.dataset.modo === 'fiesta') { S.musica = !S.musica; Fiesta.Caja.mudo(!S.musica); $('musica').setAttribute('aria-pressed', S.musica); guardar(); return; } if (audio.paused) { S.musica = true; sonar(); } else { S.musica = false; volumen(0, 500, () => { audio.pause(); pintarMusica(); }); $('musica').setAttribute('aria-pressed', false); } guardar(); };
  document.addEventListener('pointerup', () => { if (cumple && Math.abs(diaDe(ahora()) - cumple) < 2) Fiesta.Caja.lista(); }, { passive: true }); // el navegador pide un toque antes de sonar
  audio.addEventListener('play', pintarMusica); audio.addEventListener('pause', pintarMusica);
  let pausada = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { pausada = !audio.paused; if (pausada) audio.pause(); } else { if (pausada) sonar(); latido(); vela(); } });

  // ── Pantalla ──────────────────────────────────────────────
  const modo = m => { body.dataset.modo = m; $('espera').hidden = m !== 'antes'; $('pie').hidden = m !== 'anio'; $('musica').hidden = m === 'capullo' || m === 'cargando'; };
  let tSus; const susurrar = (t, ms) => { clearTimeout(tSus); const s = $('susurro'); s.classList.remove('ve'); if (!t) return; tSus = setTimeout(() => { s.textContent = t; s.classList.add('ve'); if (ms) tSus = setTimeout(() => s.classList.remove('ve'), ms); }, s.textContent ? 500 : 30); };
  let tGlo; const globo = (t, ms = 2600) => { const g = $('globo'), p = Escena.dondeYuno(); g.textContent = t; g.style.left = Math.max(Math.min(g.offsetWidth, innerWidth * .62) + 12, p[0] + 6) + 'px'; g.style.top = p[1] - 4 + 'px'; g.classList.add('ve'); clearTimeout(tGlo); tGlo = setTimeout(() => g.classList.remove('ve'), ms); };
  const dos = n => String(n).padStart(2, '0');
  const partes = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; };
  const reloj = ms => { const [d, h, m, s] = partes(ms); return `${dos(d * 24 + h)}:${dos(m)}:${dos(s)}`; };
  const pl = (n, u, p) => `${n} ${n === 1 ? u : p}`;
  const barra = (id, f) => { const v = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + '%', e = $(id); if (e.dataset.v !== v) { e.dataset.v = v; e.style.setProperty('--v', v); } };
  const poner = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };

  // Ventanas: foco dentro, Escape y toque afuera para salir
  let abierta = null, volverA = null;
  function abrirVentana(el, cerrar) { volverA = volverA || document.activeElement; if (abierta) abierta.el.hidden = true; el.hidden = false; abierta = { el, cerrar }; body.classList.add('ventana'); for (const q of ['principal', 'musica', 'chipPrueba']) if ($(q) !== el) $(q).inert = q !== 'musica'; const d = el.querySelector('[role=dialog]'); d.scrollTop = 0; d.focus({ preventScroll: true }); }
  function cerrarVentana() { if (!abierta) return; abierta.el.hidden = true; abierta = null; body.classList.remove('ventana'); for (const q of ['principal', 'chipPrueba']) $(q).inert = false; if (volverA && volverA.isConnected && volverA !== body) volverA.focus({ preventScroll: true }); volverA = null; }
  addEventListener('keydown', e => { if (!abierta) return; if (e.key === 'Escape') abierta.cerrar(); if (e.key === 'Tab') { const f = [...abierta.el.querySelectorAll('button:not([hidden])')].filter(b => b.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } });
  for (const c of document.querySelectorAll('.cortina')) { c.addEventListener('click', e => { if (e.target === c || e.target.closest('.salir')) cerrarVentana(); }); }

  // ── El papel ──────────────────────────────────────────────
  let alCerrar = null, cerrando = false;
  function papel({ titulo, parrafos, pie = '', clase = '', boton = 'Cerrar', otro = null, fin = null, vuela = false, otroTexto = 'Otro mensaje' }) {
    const v = $('velo'); v.className = clase; $('papelTitulo').textContent = titulo; const c = $('papelTexto'); c.textContent = ''; let largo = 0;
    for (const p of parrafos) { const e = document.createElement('p'); let t = p.t || p; if (p.c) e.className = p.c; const k = t.indexOf(': '); largo += t.length; if (/ \/ /.test(t) && k > 0) { e.append(t.slice(0, k + 1)); c.append(e); const h = document.createElement('p'); for (const l of t.slice(k + 2).split(' / ')) { const s = document.createElement('span'); s.className = 'verso'; s.textContent = l; h.append(s); } c.append(h); } else { e.textContent = t; c.append(e); } }
    c.classList.toggle('largo', largo > 125); $('papelFecha').textContent = pie; $('cerrar').textContent = boton; $('otro').hidden = !otro; $('otro').textContent = otroTexto; $('otro').onclick = otro; alCerrar = { fin, vuela }; cerrando = false; abrirVentana(v, cerrarPapel); v.querySelector('.hoja').scrollTop = 0;
  }
  function cerrarPapel() {
    if (cerrando) return; cerrando = true; const v = $('velo'), { fin, vuela } = alCerrar, r = v.querySelector('.hoja').getBoundingClientRect(); v.classList.add('sale'); if (vuela) v.classList.add('vuela');
    setTimeout(() => { cerrarVentana(); v.classList.remove('sale', 'vuela'); cerrando = false; fin && fin([r.left + r.width / 2, r.top + r.height * .45]); }, Escena.quieto ? 20 : vuela ? 640 : 380);
  }
  $('cerrar').onclick = cerrarPapel; $('velo').addEventListener('click', e => { if (e.target === $('velo')) cerrarPapel(); });

  const firmar = l => [...l.map(llenar), ...(PE.firma && PE.firma.trim() ? [PE.firma.trim()] : [])];
  const verCarta = fin => papel({ titulo: 'Carta de Navidad', parrafos: firmar(PA.carta), pie: '25 de diciembre de 2026', clase: 'carta', boton: 'Guardar la carta', fin });
  const verFinal = fin => papel({ titulo: 'Un año después', parrafos: firmar(PA.final), pie: '25 de diciembre de 2027', clase: 'carta oro', boton: 'Mirar el árbol', fin });
  // Su cumpleaños: el show y después la carta
  let enFiesta = false;
  function fiesta(n) {
    if (enFiesta || Escena.ocupada()) return; const yo = prueba, sonaba = !audio.paused; enFiesta = true; if (abierta) cerrarVentana(); $('globo').classList.remove('ve'); modo('fiesta'); pintarMusica(); Fiesta.Caja.lista(); Fiesta.Caja.mudo(!S.musica); if (sonaba) volumen(0, 900, () => audio.pause()); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }); } catch { }
    Escena.fiesta({ texto: susurrar, fecha: fecha(cumple), fin: () => { enFiesta = false; if (yo !== prueba) return; modo('anio'); latido(); sonar(); verPetalo(n, null, true); } });
  }
  function verPetalo(n, volver, visto) {
    const nuevo = !S.abiertos.includes(n); if (n > diaDe(ahora()) || n < 1 || n > TOTAL || (nuevo && Escena.ocupada())) return; const suyo = n === cumple; if (suyo && nuevo && !visto) return fiesta(n);
    const par = suyo ? firmar(PA.cumpleanos) : [mensaje(n)]; if (recuerdos[n]) par.push({ t: recuerdos[n], c: 'recuerdo' });
    papel({ titulo: oro[n] ? `Pétalo dorado ${n}${oro[n] === '-' ? '' : ', ' + oro[n]}` : `Pétalo ${n}`, parrafos: par, pie: fecha(n, true), clase: suyo ? 'carta oro' : oro[n] ? 'oro' : '', otroTexto: 'Ver la fiesta', otro: suyo && !nuevo ? () => fiesta(n) : null, boton: nuevo ? 'Dejarlo en el árbol' : 'Cerrar', vuela: nuevo, fin: nuevo ? xy => plantar(n, xy) : volver || null });
  }
  function plantar(n, xy) {
    if (S.abiertos.includes(n)) return; S.abiertos.push(n); guardar(); const c = S.abiertos.length;
    const listo = () => { latido(); if (c === 1) globo('Este es Yuno. Es bebé y va a crecer con tu árbol.', 4800); const h = { 12: 'A Yuno le gusta el agua. Toca el estanque.', 60: 'Yuno ya alcanza ramas que ayer no alcanzaba.', 183: 'Yuno ya casi es grande. Los mimos los pide igual.', 30: 'Yuno encontró una flor y decidió que le queda bien.', 100: 'Yuno estrena cascabel.', 300: 'Yuno ya tiene su corona de flores.', 365: 'Yuno creció contigo todo el año.' }[c]; if (n === cumple && diaDe(ahora()) === n) globo('Hoy el cielo es tuyo. Tócalo.', 5200); else if (h) globo(h, 4600); if (c === TOTAL && ahora() < FINAL) susurrar('Tu árbol está completo.', 5000); };
    if (ahora() >= FINAL) { acomodar(); listo(); } else Escena.plantar(xy, !!oro[n], listo); latido();
  }
  // Orden de las flores en el árbol: primero las que abrió; al final del año, todas.
  let orden = []; function acomodar() { orden = S.abiertos.slice(); if (ahora() >= FINAL) orden = orden.concat(pendientes()); const d = new Set(); orden.forEach((n, i) => { if (oro[n]) d.add(i); }); Escena.poner({ tipo: 'nuevo', cuenta: orden.length, dorados: d, capullo: pendientes().length > 0 }); }

  // ── Lista ─────────────────────────────────────────────────
  const flor = (c1, c2, extra = '') => `<svg viewBox="-20 -20 40 40" aria-hidden="true">${[0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a})" d="M0 0C-9-3-12-13-4-18Q-1-18 0-15 1-18 4-18C12-13 9-3 0 0Z" fill="${c1}"/>`).join('')}<circle r="3.4" fill="${c2}"/>${extra}</svg>`;
  const CANDADO = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0 12C-10 8-9-5 0-14 9-5 10 8 0 12Z" fill="none" stroke="#8f8dbd" stroke-width="1.6" stroke-dasharray="3 3"/></svg>', BROTE = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="17" fill="#f6bfcb" opacity=".22"/><path d="M0 13C-11 8-9-6 0-15 9-6 11 8 0 13Z" fill="#f6a9bf"/><path d="M0 13C-4 6-4-4 0-15 4-4 4 6 0 13Z" fill="#ffe3e9"/></svg>';
  function fila(n, tipo) { const b = document.createElement(tipo === 'cerrada' ? 'div' : 'button'); b.className = 'fila ' + tipo; if (b.type) b.type = 'button'; b.innerHTML = tipo === 'cerrada' ? CANDADO : tipo === 'nueva' ? BROTE : oro[n] ? flor('#f3c25e', '#a8641c') : flor('#f8c4d2', '#c2557f'); const s = document.createElement('span'), t = document.createElement('b'), u = document.createElement('span'); t.textContent = `Pétalo ${n}, ${fecha(n)}`; u.textContent = tipo === 'cerrada' ? (n === diaDe(ahora()) + 1 ? 'Se abre a medianoche' : 'Todavía es un capullo') : tipo === 'nueva' ? 'Listo para abrir' : mensaje(n).replace(/ \/ /g, ' '); s.append(t, u); b.append(s); if (tipo !== 'cerrada') b.onclick = () => { cerrarVentana(); verPetalo(n); }; return b; }
  // Calendario: cada día es una flor
  const mesDe = n => { const d = fechaDe(n); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }, MES0 = mesDe(1), MES1 = mesDe(TOTAL), nombreMes = k => MES[k % 12].charAt(0).toUpperCase() + MES[k % 12].slice(1) + ' de ' + (k / 12 | 0);
  const DIA_CERRADO = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0 15C-18 13-17-5 0-17 17-5 18 13 0 15Z" fill="rgba(195,191,224,.07)" stroke="#8f8dbd" stroke-width="1.1" stroke-dasharray="2.4 2.6"/></svg>', DIA_NUEVO = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="19" fill="#f6bfcb" opacity=".22"/><path d="M0 15C-18 13-17-5 0-17 17-5 18 13 0 15Z" fill="#f6a9bf"/><path d="M0 15C-10 9-9-5 0-17 9-5 10 9 0 15Z" fill="#ffe3e9"/></svg>';
  let mesVer = MES0, vista = 'cal';
  const avisar = t => { $('avisoDia').textContent = t; };
  const reabrir = () => { pintarMes(); abrirVentana($('hojaLista'), cerrarVentana); };
  function cartas(caja, volver) { const una = (t, d, f) => { const b = fila(1, 'abierta'); b.querySelector('svg').outerHTML = flor('#f3c25e', '#a8641c'); b.querySelector('b').textContent = t; b.querySelector('span span').textContent = d; b.onclick = () => { cerrarVentana(); f(volver); }; caja.append(b); }; if (S.final) una('Un año después', '25 de diciembre de 2027', verFinal); una('Carta de Navidad', '25 de diciembre de 2026', verCarta); }
  function pintarMes(lado) {
    const c = $('dias'), hoy = diaDe(ahora()), ya = new Set(S.abiertos), k = mesVer, a = k / 12 | 0, m = k % 12, largo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(), n0 = Math.round((Date.UTC(a, m, 1) - Date.UTC(2026, 11, 25)) / DIA) + 1;
    c.textContent = ''; c.className = ''; if (lado) { void c.offsetWidth; c.className = lado > 0 ? 'der' : 'izq'; }
    for (let d = 1; d <= largo; d++) {
      const n = n0 + d - 1, f = `${d} de ${MES[m]}`, ultima = n === TOTAL + 1, fuera = n < 1 || n > TOTAL + 1, e = document.createElement(fuera ? 'span' : 'button'), t = document.createElement('b'); let tipo = 'fuera';
      if (!fuera) { e.type = 'button'; const abre = ultima ? S.final : ya.has(n), lista = !abre && n <= hoy; tipo = abre ? 'abierta' : lista ? 'nueva' : 'cerrada'; e.innerHTML = abre ? (ultima || oro[n] ? flor('#f3c25e', '#f3c25e') : flor('#f8c4d2', '#f8c4d2')) : lista ? DIA_NUEVO : DIA_CERRADO;
        e.setAttribute('aria-label', `${f}, ${ultima ? 'última carta' : 'pétalo ' + n}, ${abre ? 'abierto' : lista ? 'listo para abrir' : 'todavía cerrado'}`);
        if (tipo === 'cerrada') { e.onclick = () => { avisar(ultima ? 'El 25 de diciembre llega tu última carta.' : n === hoy + 1 ? 'Ese pétalo se abre a medianoche.' : `Ese pétalo se abre el ${f}.`); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); }; }
        else e.onclick = () => { cerrarVentana(); ultima ? verFinal(S.final ? reabrir : () => { S.final = true; guardar(); }) : verPetalo(n, reabrir); }; }
      e.className = 'dia ' + tipo + (n === hoy ? ' hoy' : ''); if (n === hoy) e.setAttribute('aria-current', 'date'); if (d === 1) e.style.gridColumnStart = (new Date(Date.UTC(a, m, 1)).getUTCDay() + 6) % 7 + 1; t.textContent = d; e.append(t); c.append(e);
    }
    $('mesNombre').textContent = nombreMes(k); $('mesAntes').disabled = k <= MES0; $('mesSigue').disabled = k >= MES1;
    const p = pendientes(), otros = p.filter(n => mesDe(n) !== k), aqui = p.length - otros.length, o = $('otrosMeses');
    avisar(aqui ? aqui === 1 ? 'Un capullo te espera. Tócalo para abrirlo.' : aqui + ' capullos te esperan. Toca uno para abrirlo.' : n0 > hoy ? 'Estos pétalos todavía están cerrados.' : 'Toca una flor para volver a leerla.');
    o.hidden = !otros.length; o.textContent = `${otros.length === 1 ? 'Un pétalo te espera' : otros.length + ' pétalos te esperan'} en otro mes. Ir a verlo${otros.length === 1 ? '' : 's'}`; o.onclick = () => { const q = mesDe(otros[otros.length - 1]); const l = q - mesVer; mesVer = q; pintarMes(l); };
    $('cartas').textContent = ''; cartas($('cartas'), reabrir);
  }
  const moverMes = l => { const q = Math.max(MES0, Math.min(MES1, mesVer + l)); if (q !== mesVer) { mesVer = q; pintarMes(l); } };
  $('mesAntes').onclick = () => moverMes(-1); $('mesSigue').onclick = () => moverMes(1);
  { let x0 = 0, y0 = 0; const d = $('dias'); d.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true }); d.addEventListener('touchend', e => { const x = e.changedTouches[0].clientX - x0, y = e.changedTouches[0].clientY - y0; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.6) { if (e.cancelable) e.preventDefault(); moverMes(x < 0 ? 1 : -1); } }); }
  function ver(q) { vista = q; $('calendario').hidden = q !== 'cal'; $('lista').hidden = q === 'cal'; $('vCal').setAttribute('aria-pressed', q === 'cal'); $('vLis').setAttribute('aria-pressed', q !== 'cal'); if (q === 'cal') pintarMes(); else pintarLista(); }
  $('vCal').onclick = () => ver('cal'); $('vLis').onclick = () => ver('lis');
  $('verLista').onclick = () => {
    $('cuentaLista').textContent = S.abiertos.length ? `${pl(S.abiertos.length, 'pétalo', 'pétalos')} de ${TOTAL} en tu árbol.` : 'Aquí se guardan los pétalos que vayas abriendo.';
    mesVer = Math.max(MES0, Math.min(MES1, mesDe(diaDe(ahora())))); ver(vista); abrirVentana($('hojaLista'), cerrarVentana); $('calendario').scrollTop = 0;
  };
  function pintarLista() {
    const l = $('lista'), hoy = diaDe(ahora()), p = pendientes(); l.textContent = '';
    const h3 = t => { const h = document.createElement('h3'); h.textContent = t; l.append(h); };
    if (p.length) { h3('Por abrir'); p.slice().reverse().forEach(n => l.append(fila(n, 'nueva'))); }
    h3('Cartas'); cartas(l);
    let mes = -1; S.abiertos.slice().sort((a, b) => b - a).forEach(n => { const d = fechaDe(n), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); if (k !== mes) { mes = k; h3(nombreMes(k)); } l.append(fila(n, 'abierta')); });
    if (hoy < TOTAL) { h3('Los que vienen'); for (let n = hoy + 1; n <= Math.min(TOTAL, hoy + 3); n++) l.append(fila(n, 'cerrada')); const r = TOTAL - hoy - 3; if (r > 0) { const m = document.createElement('p'); m.className = 'masfuturo'; m.textContent = `Y ${r} más, cada uno en su día.`; l.append(m); } }
    l.scrollTop = 0;
  }

  // ── ¿Cómo te sientes? ─────────────────────────────────────
  const T = 'fill="none" stroke="#5b2348" stroke-width="1.5" stroke-linecap="round"', ojo = (x, y = -1.5) => `<circle cx="${x}" cy="${y}" r="1.35" fill="#5b2348"/>`;
  const CARAS = {
    feliz: ['Feliz', '#f9c6d3', `<path ${T} d="M-5-1q1.6-2.4 3.2 0M1.8-1q1.6-2.4 3.2 0M-3 2.4q3 3.6 6 0"/>`], triste: ['Triste', '#a9b4e6', `${ojo(-3.4)}${ojo(3.4)}<path ${T} d="M-2.6 4.6q2.6-2.8 5.2 0"/><path d="M4.4 1.2q2 2.6 0 3.6-2-1 0-3.6" fill="#5f86dd"/>`],
    cansada: ['Cansada', '#c9b5dd', `<path ${T} d="M-5.2-1.4h3.4M1.8-1.4h3.4M-1.6 3.6h3.2"/>`], estresada: ['Estresada', '#f3a48f', `<path ${T} d="M-5.2-3l2.8 1.5-2.8 1.5M5.2-3L2.4-1.5 5.2 0M-3.6 4l1.8-1.6L0 4l1.8-1.6L3.6 4"/>`],
    molesta: ['Molesta', '#ee8a96', `${ojo(-3.2, -.6)}${ojo(3.2, -.6)}<path ${T} d="M-5.4-4.2l3.6 1.8M5.4-4.2L1.8-2.4M-2.4 4q2.4-1.8 4.8 0"/>`], extrano: ['Te extraño', '#f7a8c4', `<path d="M-3.6 1q-4.2-3-1.7-4.4 1.2-.5 1.7.8.5-1.3 1.7-.8Q.6-2-3.6 1M3.6 1Q-.6-2 1.9-3.4q1.2-.5 1.7.8.5-1.3 1.7-.8Q7.8-2 3.6 1" fill="#c8373a"/><path ${T} d="M-2 3.8q2 1.6 4 0"/>`],
    sueno: ['Sin sueño', '#8fa0de', `<circle cx="-3.4" cy="-1.4" r="2.5" fill="#fff"/><circle cx="3.4" cy="-1.4" r="2.5" fill="#fff"/>${ojo(-3.4, -1.3)}${ojo(3.4, -1.3)}<path ${T} d="M-1.2 4h2.4"/>`], insegura: ['Insegura', '#c6d2a8', `${ojo(-2.4)}${ojo(4)}<path ${T} d="M-4-5q1.4-1 2.8-.2M2.6-5.2q1.4-.8 2.8.2M-2.6 3.8q1.3-1.4 2.6 0t2.6 0"/>`]
  };
  const bolsa = {};
  function animo(k) { const t = PA.animos[k]; if (!bolsa[k] || !bolsa[k].length) { const u = bolsa[k] && bolsa[k].u; bolsa[k] = t.map((_, i) => i).sort(() => Math.random() - .5); if (bolsa[k][bolsa[k].length - 1] === u) bolsa[k].reverse(); } const i = bolsa[k].pop(); bolsa[k].u = i; papel({ titulo: `Para cuando estás ${{ extrano: 'extrañándome', sueno: 'sin sueño' }[k] || CARAS[k][0].toLowerCase()}`, parrafos: [llenar(t[i])], boton: 'Gracias', otro: () => animo(k) }); }
  for (const k in CARAS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'animo'; b.dataset.k = k; b.innerHTML = flor(CARAS[k][1], '#fff3df', `<circle r="8.6" fill="#fff3ea"/>${CARAS[k][2]}`); const s = document.createElement('span'); s.textContent = CARAS[k][0]; b.append(s); b.onclick = () => { cerrarVentana(); animo(k); }; $('animos').append(b); }
  $('verAnimo').onclick = () => abrirVentana($('hojaAnimo'), cerrarVentana);

  // ── Tocar la escena ───────────────────────────────────────
  let iY = 0; $('mundo').addEventListener('click', e => {
    const m = body.dataset.modo; if (m === 'fiesta') { if (!Escena.soplar() && Fiesta.show && Fiesta.show.tb > 3) Escena.fuego(e.clientX, e.clientY); return; } if (m !== 'antes' && m !== 'anio') return; const q = Escena.tocar(e.clientX, e.clientY);
    if (q.tipo === 'yuno') { Escena.mimar(); globo(PA.yuno[iY++ % PA.yuno.length]); } else if (q.tipo === 'pelota') Yuno.lanzar(); else if (q.tipo === 'regalo') verPetalo(cumple); else if (q.tipo === 'pastel') globo('Yuno ya probó la crema.'); else if (q.tipo === 'cielo') Escena.fuego(e.clientX, e.clientY); else if (q.tipo === 'capullo') { const n = siguiente(); if (n) verPetalo(n); } else if (q.tipo === 'flor' && orden[q.i] && !Escena.ocupada()) verPetalo(orden[q.i]); else if (!Escena.irYuno(e.clientX, e.clientY)) Escena.onda(e.clientX, e.clientY);
  });
  $('abrir').onclick = () => { const n = siguiente(); if (n) verPetalo(n); };

  // ── Latido: relojes y cambios de etapa ────────────────────
  let diaVisto = -1, cola = false, enVivo = false; // enVivo: la medianoche de su cumpleaños la encontró aquí
  function latido() {
    const t = ahora(), m = body.dataset.modo, h = diaDe(t);
    if (m === 'antes') { if (t >= INICIO) return empezarRenacer(); const [d, H, M, s] = partes(INICIO - t); $('uD').hidden = !d; poner('cD', String(d)); poner('cH', dos(H)); poner('cM', dos(M)); poner('cS', dos(s)); barra('bH', 1 - H / 24); barra('bM', 1 - M / 60); barra('bS', 1 - s / 60); barra('bTotal', 1 - (INICIO - t) / DIA); return; }
    if (m !== 'anio') return;
    const suyo = !!cumple && h === cumple, falta = suyo && !S.abiertos.includes(cumple); Escena.est.fiesta = suyo; Escena.est.regalo = falta;
    if (h !== diaVisto) { enVivo = diaVisto > 0 && falta; diaVisto = h; if (!Escena.ocupada()) Escena.est.capullo = true; }
    if (enVivo && !abierta && !document.hidden && !Escena.ocupada()) { enVivo = false; if (falta) return fiesta(cumple); }
    if (t >= FINAL && !S.final && !abierta && !Escena.ocupada() && !cola) return celebrar();
    const p = pendientes(), n = siguiente(), c = S.abiertos.length; Escena.est.capullo = p.length > 0; if (!Escena.ocupada() && t < FINAL) orden = S.abiertos;
    poner('dia', h > TOTAL ? `Tu año está completo` : `Día ${h} de 365`);
    if (t < FINAL) { const [d, H, M, s] = partes(FINAL - t); poner('resta', d ? `Faltan ${pl(d, 'día', 'días')} y ${H} h` : `Faltan ${dos(H)}:${dos(M)}:${dos(s)}`); } else poner('resta', `${c} de 365 pétalos leídos`);
    const b = $('abrir'); b.hidden = !n; if (n) poner('abrir', n === h && suyo ? 'Abrir tu regalo' : n === h ? 'Abrir el pétalo de hoy' : p.length === 1 ? `Abrir el pétalo del ${fecha(n)}` : `Abrir un pétalo (te esperan ${p.length})`);
    $('pie').classList.toggle('sinhoy', !n && h <= TOTAL); const q = $('proximo'), txt = cumple && h === cumple - 1 ? 'Mañana hay fiesta. Empieza en ' : h < TOTAL ? 'Próximo pétalo en ' : h === TOTAL ? 'Tu última carta llega en ' : c >= TOTAL ? 'Toca cualquier flor para volver a leerla' : '', r = h <= TOTAL ? reloj(INICIO + h * DIA - t) : '';
    barra('bAnio', h / TOTAL); $('bDia').hidden = h > TOTAL; barra('bDia', (t - INICIO) / DIA % 1);
    q.hidden = !txt; if (q.dataset.t !== txt) { q.dataset.t = txt; q.textContent = txt; if (r) q.append(document.createElement('b')); } if (r && q.lastChild.textContent !== r) q.lastChild.textContent = r;
  }
  setInterval(latido, 250);

  // ── Etapas ────────────────────────────────────────────────
  function mostrarCapullo() {
    modo('capullo'); Escena.poner({ tipo: 'viejo', cuenta: 365, capullo: false }); Yuno.fijar('dormido', 25); const b = $('capullo'); b.hidden = false; b.classList.remove('fuera'); let ya = false;
    Escena.capullo(() => { b.hidden = true; if (ahora() < INICIO) { modo('antes'); latido(); } else { modo('renace'); susurrar('Este árbol te estaba esperando.', 4600); cola = setTimeout(() => { cola = false; empezarRenacer(); }, Escena.quieto ? 3000 : 6200); } });
    b.onclick = () => { if (ya) return; ya = true; sonar(); b.classList.add('fuera'); Escena.abrirCapullo(); vela(); };
  }
  function empezarRenacer() {
    if (body.dataset.modo === 'naciendo') return; modo('renace'); const yo = prueba; if (abierta) cerrarVentana(); $('globo').classList.remove('ve');
    Escena.renacer({ texto: susurrar, fin: () => { if (yo !== prueba) return; S.renacido = true; guardar(); orden = []; entrarAnio(true); } });
  }
  function entrarAnio(recien) {
    modo('anio'); diaVisto = -1; if (!recien) acomodar(); else { orden = S.abiertos; Escena.est.capullo = pendientes().length > 0; if (ahora() >= FINAL) cola = true; }
    latido(); if (!S.carta) { const yo = prueba; cola = setTimeout(() => { if (yo !== prueba) return; verCarta(() => { S.carta = true; guardar(); cola = false; latido(); }); }, recien ? 1100 : 700); }
  }
  function celebrar() {
    cola = true; const yo = prueba; acomodar(); $('pie').hidden = true; Escena.est.lluvia = 1.2; Escena.escribir('Te amo', 7);
    setTimeout(() => { if (yo !== prueba) return; verFinal(() => { S.final = true; guardar(); cola = false; $('pie').hidden = false; latido(); }); }, Escena.quieto ? 1500 : 10500);
  }
  function arrancar() { clearTimeout(cola); cola = false; susurrar(''); enFiesta = enVivo = false; Fiesta.quitar(); $('capullo').hidden = true; Escena.quitarCapullo(); if (abierta) cerrarVentana(); if (S.renacido && ahora() >= INICIO) { entrarAnio(false); sonar(); } else mostrarCapullo(); pintarMusica(); }

  // ── Modo de prueba: 5 toques al título ────────────────────
  let toques = []; $('titulo').addEventListener('click', () => { const t = performance.now(); toques = toques.filter(x => t - x < 2500); toques.push(t); if (toques.length >= 5) { toques = []; abrirVentana($('hojaPrueba'), cerrarVentana); } });
  $('chipPrueba').onclick = () => abrirVentana($('hojaPrueba'), cerrarVentana);
  const ir = (cuando, estado, directo) => { cerrarVentana(); clearTimeout(cola); prueba = { salto: 0 }; prueba.salto = cuando - (Date.now() + ajuste); S = { ...limpio(), musica: real.musica, ...estado }; $('chipPrueba').hidden = false; $('pie').hidden = true; if (directo) { Escena.quitarCapullo(); $('capullo').hidden = true; susurrar(''); Escena.poner({ tipo: 'viejo', cuenta: 365, capullo: false }); modo('antes'); latido(); } else arrancar(); };
  const hasta = n => Array.from({ length: n }, (_, i) => i + 1), dia = n => INICIO + (n - 1) * DIA + 10 * 36e5;
  const PRUEBAS = [['Capullo y cuenta regresiva', () => ir(INICIO - 3 * 36e5, {})], ['Medianoche (faltan 8 segundos)', () => ir(INICIO - 8000, {}, true)], ['Primera visita después de medianoche', () => ir(dia(1), {})], ['Día 1', () => ir(dia(1), { renacido: true, carta: true })], ['Día 100', () => ir(dia(100), { renacido: true, carta: true, abiertos: hasta(99) })], ...(cumple ? [['Su cumpleaños', () => ir(dia(cumple), { renacido: true, carta: true, abiertos: hasta(cumple - 1) })], ['Su cumpleaños a medianoche (faltan 8 segundos)', () => ir(INICIO + (cumple - 1) * DIA - 8000, { renacido: true, carta: true, abiertos: hasta(cumple - 1) })]] : []), ['Día 365', () => ir(dia(365), { renacido: true, carta: true, abiertos: hasta(364) })], ['Final del año', () => ir(FINAL - 5000, { renacido: true, carta: true, abiertos: hasta(365) })], ['Salir y volver a la fecha real', () => { cerrarVentana(); prueba = null; S = real; $('chipPrueba').hidden = true; arrancar(); }]];
  for (const [t, f] of PRUEBAS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; $('pruebas').append(b); }

  // Que la pantalla no se apague cuando falta poco para la medianoche
  async function vela() { try { if (!document.hidden && navigator.wakeLock && !S.renacido && Math.abs(INICIO - ahora()) < 12e5) await navigator.wakeLock.request('screen'); } catch { } }
  setInterval(vela, 6e4);
  // Hora correcta aunque el reloj del celular esté mal
  async function hora() { if (location.protocol !== 'https:') return; try { const a = Date.now(), r = await Promise.race([fetch('hora.txt?' + a, { cache: 'no-store' }), new Promise((_, n) => setTimeout(n, 2500))]), d = Date.parse(r.headers.get('date')), b = Date.now(), dif = d + 500 - (a + b) / 2; if (r.ok && Math.abs(dif) > 4000) ajuste = dif; } catch { } }

  Yuno.color(PE.colorDeYuno); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  Promise.all([Promise.race([document.fonts ? Promise.all([document.fonts.load('40px "Yuji Syuku"', 'Zoraida'), document.fonts.load('500 16px "Zen Maru"')]) : 0, new Promise(r => setTimeout(r, 2500))]).catch(() => { }), hora()]).then(() => { Escena.iniciar($('lienzo'), $('encima')); arrancar(); });
})();
