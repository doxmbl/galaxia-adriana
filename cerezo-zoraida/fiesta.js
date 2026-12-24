// El 5 de julio: farolitos, un regalo, un pastel con su vela y fuegos artificiales.
window.Fiesta = (() => {
  const { lim, suave, mez, lienzo } = Arbol, TAU = Math.PI * 2, R = Math.random;
  const COL = { oro: '255,207,107', rosa: '255,150,186', crema: '255,244,220', lila: '200,168,255', agua: '143,224,255', rojo: '255,112,106' };
  let dec = 0, show = null, cohetes = [], humo = [], prox = 6, brinco = 0, pas = null, destello = null, sitio = [0, 0, 1];

  // ── Caja de música (melodía de dominio público, hecha con osciladores) ──
  const Caja = (() => {
    let cx = null, sal = null, voces = [], ruido = null, suena = true;
    function lista() { try { if (!cx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; cx = new A(); sal = cx.createGain(); sal.gain.value = suena ? .55 : 0; const eco = cx.createDelay(1), fb = cx.createGain(), mo = cx.createGain(), co = cx.createDynamicsCompressor(); eco.delayTime.value = .29; fb.gain.value = .3; mo.gain.value = .32; sal.connect(co); sal.connect(eco); eco.connect(fb); fb.connect(eco); eco.connect(mo); mo.connect(co); co.connect(cx.destination); const n = cx.sampleRate * 1.5; ruido = cx.createBuffer(1, n, cx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1; } if (cx.state !== 'running') cx.resume().catch(() => { }); return true; } catch { return false; } }
    function nota(m, t, v, d = 1.7) { const f = 440 * Math.pow(2, (m - 69) / 12); for (const [k, a, c] of [[1, 1, 1], [2, .32, .6], [4.02, .13, .22]]) { const o = cx.createOscillator(), g = cx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0002, t + d * c); o.connect(g); g.connect(sal); o.start(t); o.stop(t + d * c + .05); voces.push(o); } }
    const MEL = [[74, .75], [74, .25], [76, 1], [74, 1], [79, 1], [78, 2], [74, .75], [74, .25], [76, 1], [74, 1], [81, 1], [79, 2], [74, .75], [74, .25], [86, 1], [83, 1], [79, 1], [78, 1], [76, 1], [84, .75], [84, .25], [83, 1], [79, 1], [81, 1], [79, 3]];
    const ACO = [[55, 59, 62], [50, 57, 60], [50, 57, 60], [55, 59, 62], [55, 59, 62], [48, 55, 60], [55, 59, 60], [55, 59, 62]];
    function cancion(en, rica) { if (!lista()) return; const b = .56, t0 = cx.currentTime + en; let t = t0; for (const [m, d] of MEL) { nota(m, t, .2, 1.9); if (rica) nota(m + 12, t + .012, .06, 1); t += d * b; } if (rica) ACO.forEach((a, i) => { for (let k = 0; k < 3; k++) nota(i === 6 && k === 2 ? 62 : a[k], t0 + (1 + i * 3 + k) * b, k ? .07 : .12, 1.4); }); }
    function arpegio(ns, v = .12, p = .09) { if (!lista()) return; ns.forEach((m, i) => nota(m, cx.currentTime + .02 + i * p, v, 1.4)); }
    function pum(v) { if (!cx || cx.state !== 'running') return; const t = cx.currentTime; for (const [tipo, f0, f1, d, g0, en] of [['lowpass', 260, 55, .75, .5 * v, 0], ['highpass', 3800, 5200, .9, .035 * v, .28]]) { const s = cx.createBufferSource(), f = cx.createBiquadFilter(), g = cx.createGain(); s.buffer = ruido; f.type = tipo; f.frequency.setValueAtTime(f0, t + en); f.frequency.exponentialRampToValueAtTime(f1, t + en + d); g.gain.setValueAtTime(0, t + en); g.gain.linearRampToValueAtTime(g0, t + en + .015); g.gain.exponentialRampToValueAtTime(.0002, t + en + d); s.connect(f); f.connect(g); g.connect(sal); s.start(t + en, R() * .4); s.stop(t + en + d + .05); } }
    function callar() { for (const o of voces) try { o.stop(); } catch { } voces = []; }
    function mudo(q) { suena = !q; if (sal) sal.gain.setTargetAtTime(q ? 0 : .55, cx.currentTime, .08); }
    document.addEventListener('visibilitychange', () => { if (!cx) return; if (document.hidden) cx.suspend().catch(() => { }); else if (show) cx.resume().catch(() => { }); });
    return { lista, cancion, arpegio, pum, callar, mudo, get estado() { return cx ? cx.state : 'sin'; } };
  })();

  // ── Fuegos artificiales ───────────────────────────────────
  const en = (P, n) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const t = L[L.length - 1], o = []; let j = 1; for (let i = 0; i < n; i++) { const d = t * i / n; while (L[j] < d) j++; const f = (d - L[j - 1]) / (L[j] - L[j - 1] || 1); o.push([mez(P[j - 1][0], P[j][0], f), mez(P[j - 1][1], P[j][1], f)]); } return o; };
  const curva = (f, n = 160) => Array.from({ length: n + 1 }, (_, i) => f(i / n * TAU));
  const FORMAS = {
    sakura: () => [...en(curva(a => { const u = ((a / TAU * 5) % 1) * 2 - 1, r = .36 + .66 * Math.pow(Math.max(0, Math.cos(u * Math.PI / 2)), .42) - .24 * Math.max(0, 1 - Math.abs(u) * 4.5); return [Math.sin(a + Math.PI / 5) * r, -Math.cos(a + Math.PI / 5) * r]; }, 400), 120).map(q => [...q, 0]), ...Array.from({ length: 25 }, (_, i) => { const a = (i / 5 | 0) / 5 * TAU + Math.PI / 5, r = .08 + (i % 5) * .075; return [Math.sin(a) * r, -Math.cos(a) * r, 1]; })],
    corazon: () => en(curva(a => [Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]), 100).flatMap((q, i) => [[...q, 0], ...(i % 3 ? [] : [[q[0] * .6, q[1] * .6 - .04, 1]])]),
    gato: () => { const c = curva(a => [Math.cos(a) * .86, Math.sin(a) * .68 + .16], 120).filter(q => !(q[1] < -.2 && Math.abs(q[0]) > .28 && Math.abs(q[0]) < .76)), o = en(c, 54).map(q => [...q, 0]); for (const s of [-1, 1]) { en([[s * .76, -.16], [s * .8, -.92], [s * .28, -.48]], 15).forEach(q => o.push([...q, 0])); en(curva(a => [s * .34 + Math.cos(a) * .1, .04 + Math.sin(a) * .14], 30), 9).forEach(q => o.push([...q, 1])); for (const b of [-.1, .08]) en([[s * .62, .3 + b * .5], [s * 1.22, .3 + b * 2.2]], 6).forEach(q => o.push([...q, 1])); en([[0, .34], [s * .08, .47], [s * .22, .45], [s * .26, .36]], 6).forEach(q => o.push([...q, 1])); } o.push([0, .28, 1], [-.04, .25, 1], [.04, .25, 1]); return o; }
  };
  function lanzar(E, x, y, r, tipo, c1 = 'oro', c2 = 'crema', sonido = 1) {
    if (E.quieto || cohetes.length > 9) return; const eco = E.calidad() < 1 ? .65 : 1; let P;
    if (FORMAS[tipo]) P = FORMAS[tipo]().map(q => ({ dx: q[0], dy: q[1], c: q[2], h: R() }));
    else { const n = Math.round((tipo === 'sauce' ? 84 : 132) * eco); P = Array.from({ length: n }, (_, i) => { const z = 1 - 2 * (i + .5) / n, a = i * 2.39996, m = Math.sqrt(1 - z * z), v = (tipo !== 'sauce' && i % 4 === 0 ? .52 : 1) * (.93 + R() * .1); return { dx: Math.cos(a) * m * v, dy: Math.sin(a) * m * v, c: tipo !== 'sauce' && i % 4 === 0 ? 1 : 0, h: R() }; }); }
    cohetes.push({ x, y, r, tipo, P, c: [COL[c1], COL[c2]], t: 0, x0: x + (R() - .5) * E.W * .08, sube: .85 + R() * .2, forma: !!FORMAS[tipo], dur: tipo === 'sauce' ? 3.9 : FORMAS[tipo] ? 3.5 : 2.7, son: sonido });
  }
  function fuego(E, f, dt) {
    const g = E.g; f.t += dt; if (f.t < f.sube) { const p = f.t / f.sube, e = 1 - (1 - p) * (1 - p), e0 = 1 - Math.pow(1 - Math.max(0, p - .13), 2), Yx = q => [mez(f.x0, f.x, q) + Math.sin(q * 9) * 1.6, mez(E.yF, f.y, q)], a = Yx(e), b = Yx(e0); g.globalAlpha = 1; const z = g.createLinearGradient(...b, ...a); z.addColorStop(0, 'rgba(255,190,110,0)'); z.addColorStop(1, 'rgba(255,240,205,.9)'); g.strokeStyle = z; g.lineWidth = 1.8; g.beginPath(); g.moveTo(...b); g.lineTo(...a); g.stroke(); E.brillo(a[0], a[1], 9, .9); return; }
    if (!f.ya) { f.ya = 1; if (f.son) Caja.pum(f.son); destello = { x: f.x, y: f.y, t: 0, f: f.r / (E.H * .2) }; }
    const s = f.t - f.sube, k = f.forma ? 4.4 : f.tipo === 'sauce' ? 1.9 : 2.5, G = f.r * (f.tipo === 'sauce' ? .2 : .13), cola = f.forma ? .05 : f.tipo === 'sauce' ? .8 : .42;
    const en_ = (p, q) => { const u = 1 - Math.exp(-k * Math.max(0, q)), c = f.forma ? Math.max(0, q - 1.1) : Math.max(0, q); return [f.x + p.dx * f.r * u, f.y + p.dy * f.r * u + G * c * c]; };
    const vida = s / f.dur, al = Math.min(1, s * 9) * (1 - suave((vida - .5) / .5)); if (al <= 0) return;
    for (let c = 0; c < 2; c++) {
      const ruta = new Path2D(), cab = []; for (const p of f.P) { if (p.c !== c) continue; if (vida > .55 && Math.sin(s * (17 + p.h * 9) + p.h * 40) < (vida - .55) * 3 - .6) continue; const a = en_(p, s - cola * (.75 + vida)), b = en_(p, s); ruta.moveTo(a[0], a[1]); ruta.lineTo(b[0], b[1] + .4); cab.push(b); }
      g.lineCap = 'round'; g.strokeStyle = `rgba(${f.c[c]},1)`; if (E.calidad() >= 1 && cohetes.length < 6) { g.globalAlpha = al * .16; g.lineWidth = f.forma ? 11 : 7; g.stroke(ruta); } g.globalAlpha = al * .34; g.lineWidth = f.forma ? 6 : 3.6; g.stroke(ruta); g.globalAlpha = al; g.lineWidth = f.forma ? 3.2 : 1.5; g.stroke(ruta);
      { g.globalAlpha = al * .9; g.fillStyle = '#fffaf0'; g.beginPath(); for (const b of cab) { g.moveTo(b[0] + 1, b[1]); g.arc(b[0], b[1], f.forma ? 1.3 : 1.15, 0, TAU); } g.fill(); }
      (f.eco = f.eco || [])[c] = ruta; f.al = al;
    }
    if (s < .5) E.brillo(f.x, f.y, f.r * (.6 + s), .8 * (1 - s * 2)); E.halo(f.x, f.y, f.r * 1.7, f.c[0], al * .3 * (1 - vida));
  }
  function reflejos(E) { const g = E.g; g.save(); g.beginPath(); g.rect(0, E.yF + 1, E.W, E.H - E.yF); g.clip(); g.transform(1, 0, 0, -.46, Math.sin(E.T * 1.7) * 2, E.yF * 1.46); g.lineCap = 'round'; for (const f of cohetes) if (f.eco && f.al > 0) for (let c = 0; c < 2; c++) if (f.eco[c]) { g.strokeStyle = `rgba(${f.c[c]},1)`; g.globalAlpha = f.al * .2; g.lineWidth = 5; g.stroke(f.eco[c]); } g.restore(); }

  // ── Farolitos ─────────────────────────────────────────────
  const agua = Array.from({ length: 11 }, (_, i) => ({ x: (i * .6180339) % 1, z: (i * .381966 + .12) % 1, f: i * 1.7, v: i % 2 ? 1 : -.8 }));
  const cielo = Array.from({ length: 13 }, (_, i) => ({ x: (i * .6180339 + .3) % 1, z: (i * .7548) % 1, f: (i * .5698) % 1 }));
  function farolAgua(E, l, i) {
    const a = suave(dec * 5 - i * .33); if (a <= 0) return; const g = E.g, lejos = l.z < .42, y = lejos ? mez(E.yF + 9, E.yB - 34, l.z / .42) : mez(E.yB + 30, E.H * .95, (l.z - .42) / .58), s = mez(.34, 1.05, lim((y - E.yF) / (E.H - E.yF) * 1.25)) * Math.min(1.25, E.H / 800), ancho = E.W + 80, x = (((l.x * ancho + (E.quieto ? 0 : E.T * l.v * 3.4)) % ancho) + ancho) % ancho - 40, yy = y + (E.quieto ? 0 : Math.sin(E.T * .9 + l.f) * 1.4 * s), lat = E.quieto ? 1 : .88 + .12 * Math.sin(E.T * 5 + l.f * 3);
    g.save(); g.translate(x, yy); g.scale(s, s); g.rotate(E.quieto ? 0 : Math.sin(E.T * .8 + l.f) * .03);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * .5 * lat; const z = g.createLinearGradient(0, 2, 0, 46); z.addColorStop(0, 'rgba(255,176,84,.75)'); z.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = z; for (let k = 0; k < 5; k++) { const w = 11 - k * 1.5 + Math.sin(E.T * 2.4 + k * 1.9 + l.f) * 2.5; g.beginPath(); g.ellipse(Math.sin(E.T * 1.6 + k + l.f) * 1.6, 6 + k * 8, w, 2.6, 0, 0, TAU); g.fill(); }
    E.brillo(0, -13, 40, a * .5 * lat); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
    g.fillStyle = '#4b2a35'; g.beginPath(); g.moveTo(-14, -2); g.lineTo(14, -2); g.lineTo(11, 3); g.lineTo(-11, 3); g.closePath(); g.fill();
    const p = g.createRadialGradient(0, -9, 1, 0, -13, 19); p.addColorStop(0, '#fff6cf'); p.addColorStop(.45, '#ffd27c'); p.addColorStop(1, i % 3 === 1 ? '#f58fa6' : '#f79a4e'); g.fillStyle = p; g.beginPath(); g.moveTo(-10, -2); g.lineTo(-11.5, -26); g.quadraticCurveTo(0, -28, 11.5, -26); g.lineTo(10, -2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(122,52,40,.5)'; g.lineWidth = .9; g.beginPath(); g.moveTo(-11.5, -26); g.quadraticCurveTo(0, -28, 11.5, -26); g.moveTo(0, -27); g.lineTo(0, -2); g.moveTo(-10.8, -14); g.lineTo(10.8, -14); g.stroke(); g.restore(); g.globalAlpha = 1;
  }
  function farolCielo(E, l, i) {
    const a0 = suave(dec * 4 - i * .22); if (a0 <= 0) return; const g = E.g, p = E.quieto ? l.f : (E.T * (.012 + l.z * .01) + l.f) % 1, y = mez(E.yF - 4, -30, p), x = l.x * E.W + Math.sin(E.T * .25 + i) * 14 + p * 30, s = mez(.3, .85, l.z) * mez(.55, 1.05, p), a = a0 * lim(p * 9) * lim((1 - p) * 5);
    g.save(); g.translate(x, y); g.scale(s, s); g.rotate(Math.sin(E.T * .6 + i) * .06); g.globalCompositeOperation = 'lighter'; E.brillo(0, 0, 34, a * .4); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; const z = g.createLinearGradient(0, -14, 0, 11); z.addColorStop(0, '#e9713f'); z.addColorStop(.6, '#ffb765'); z.addColorStop(1, '#fff2c0'); g.fillStyle = z; g.beginPath(); g.moveTo(-7, 11); g.bezierCurveTo(-11, 2, -13, -13, 0, -15); g.bezierCurveTo(13, -13, 11, 2, 7, 11); g.closePath(); g.fill(); g.restore(); g.globalAlpha = 1;
  }

  // ── Regalo y pastel ───────────────────────────────────────
  function florcita(g, x, y, r, c = '#ffe3ec') { g.fillStyle = c; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.ellipse(x + Math.sin(a) * r * .58, y - Math.cos(a) * r * .58, r * .42, r * .55, a, 0, TAU); g.fill(); } g.fillStyle = '#f0bf5e'; g.beginPath(); g.arc(x, y, r * .24, 0, TAU); g.fill(); }
  function regalo(E, a, tiem) {
    const g = E.g, [x, y, k] = sitio, q = E.quieto ? 0 : tiem, salto = Math.abs(Math.sin(q * 14)) * 5 * (q > 0 ? 1 : 0); g.save(); g.globalCompositeOperation = 'lighter'; E.brillo(x, y - 18 * k, 62 * k, a * (.5 + .16 * Math.sin(E.T * 2.4))); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.translate(x, y - salto * k); g.rotate(q > 0 ? Math.sin(q * 28) * .07 : 0); g.scale(k, k * (1 + Math.sin(q * 28) * .03));
    let z = g.createLinearGradient(-19, 0, 19, 0); z.addColorStop(0, '#e8608a'); z.addColorStop(.55, '#d8406f'); z.addColorStop(1, '#a42a58'); g.fillStyle = z; g.beginPath(); g.roundRect ? g.roundRect(-18, -27, 36, 27, 2.5) : g.rect(-18, -27, 36, 27); g.fill();
    for (const [u, v] of [[-11, -8], [11, -17], [-10, -20], [12, -6]]) { g.globalAlpha = a * .5; florcita(g, u, v, 3.6, '#ffd3e0'); } g.globalAlpha = a;
    z = g.createLinearGradient(-21, 0, 21, 0); z.addColorStop(0, '#f57ea3'); z.addColorStop(1, '#bb3767'); g.fillStyle = z; g.beginPath(); g.roundRect ? g.roundRect(-21, -34, 42, 9, 2.5) : g.rect(-21, -34, 42, 9); g.fill(); g.fillStyle = 'rgba(70,10,50,.28)'; g.fillRect(-18, -25, 36, 2.4);
    g.fillStyle = '#ffd77a'; g.fillRect(-3.4, -34, 6.8, 34); g.fillStyle = '#e8a93f'; g.fillRect(1.6, -34, 1.8, 34);
    for (const s of [-1, 1]) { g.fillStyle = s < 0 ? '#ffe09a' : '#f3b94f'; g.beginPath(); g.moveTo(0, -34); g.bezierCurveTo(s * 5, -49, s * 20, -49, s * 17, -39); g.bezierCurveTo(s * 15, -33, s * 6, -33, 0, -34); g.fill(); g.fillStyle = 'rgba(150,80,20,.35)'; g.beginPath(); g.ellipse(s * 10, -40, 4.4, 2.4, s * .4, 0, TAU); g.fill(); } g.fillStyle = '#ffeab8'; g.beginPath(); g.ellipse(0, -35, 4, 3.6, 0, 0, TAU); g.fill(); g.restore(); g.globalAlpha = 1;
  }
  const mecha = () => [sitio[0], sitio[1] - 63 * sitio[2]];
  function pastel(E, a, esc, llama) {
    const g = E.g, [x, y, k] = sitio; if (a <= 0 || esc <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; if (llama > 0) E.brillo(x, y - 60 * k, 105 * k * (.94 + .06 * Math.sin(E.T * 9)), a * llama * .6); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.translate(x, y); g.scale(k * esc, k * esc * mez(.7, 1, lim(esc)));
    g.fillStyle = '#e9e2f5'; g.beginPath(); g.ellipse(0, 0, 27, 4.6, 0, 0, TAU); g.fill(); g.fillStyle = '#a59cc6'; g.beginPath(); g.ellipse(0, 1.6, 25, 3.6, 0, 0, Math.PI); g.fill();
    const piso = (w, h, y0, c1, c2, crema) => { const z = g.createLinearGradient(-w, 0, w, 0); z.addColorStop(0, c1); z.addColorStop(1, c2); g.fillStyle = z; g.beginPath(); g.moveTo(-w, y0 - h); g.lineTo(-w, y0); g.ellipse(0, y0, w, w * .16, 0, Math.PI, 0, true); g.lineTo(w, y0 - h); g.closePath(); g.fill(); g.fillStyle = crema; g.beginPath(); g.ellipse(0, y0 - h, w, w * .17, 0, Math.PI, TAU); const n = 7; for (let i = n; i > 0; i--) { const u = -w + 2 * w * i / n, v = -w + 2 * w * (i - 1) / n, b = y0 - h + Math.sqrt(1 - Math.pow((u + v) / 2 / w, 2)) * w * .16; g.bezierCurveTo(u, b + 4 + (i % 3) * 2.4, v, b + 4 + (i % 3) * 2.4, v, y0 - h + (i === 1 ? 0 : Math.sqrt(Math.max(0, 1 - v * v / w / w)) * w * .14)); } g.closePath(); g.fill(); };
    piso(22, 17, 0, '#f7b3c8', '#cf6b95', '#fff4ea'); piso(14, 14, -18, '#fff0dc', '#e3b9c4', '#f59ab8'); for (const [u, v, r] of [[-15, -5, 3.4], [-5, -3, 3.4], [6, -3.2, 3.4], [16, -5.6, 3.2]]) florcita(g, u, v, r); for (const [u, v] of [[-8, -34], [8, -34]]) florcita(g, u, v, 4.4, '#ffc3d4');
    g.fillStyle = '#fff'; g.fillRect(-1.9, -53, 3.8, 20); g.strokeStyle = '#ee7fa2'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-1.9, -36 - i * 5); g.lineTo(1.9, -39 - i * 5); g.stroke(); } g.strokeStyle = '#4a2838'; g.lineWidth = .9; g.beginPath(); g.moveTo(0, -53); g.lineTo(.3, -56); g.stroke();
    if (llama > 0) { const v = E.quieto ? 0 : Math.sin(E.T * 11) * .7 + Math.sin(E.T * 17) * .4, h = 13 * llama; for (const [w, q, c] of [[3.9, 1, '#ff9a3d'], [2.7, .78, '#ffd968'], [1.4, .5, '#fffbe8']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -54); g.bezierCurveTo(-w * 1.4, -57, -w * .7, -54 - h * q * .7, v, -55 - h * q); g.bezierCurveTo(w * .7, -54 - h * q * .7, w * 1.4, -57, 0, -54); g.fill(); } } g.restore(); g.globalAlpha = 1;
  }

  // ── Lo que se pinta detrás de Yuno, todo el día ───────────
  function pintar(E, dt) {
    const meta = show || E.est.fiesta ? 1 : 0; dec = E.quieto ? meta : mez(dec, meta, 1 - Math.exp(-dt * (meta ? .55 : 1.6))); if (!meta && dec < .02) dec = 0; if (destello) { destello.t += dt; const a = Math.exp(-destello.t * 3.4) * Math.min(1, destello.f); if (a < .02) { destello = null; E.luz(0, 0, 0, 1); } else E.luz(destello.x, destello.y, a * .55, E.W * .7); }
    if (!dec && !cohetes.length) return; const g = E.g; sitio = E.sitio();
    // primero el cielo; el árbol lo tapa después
    cielo.slice(0, E.calidad() < .7 ? 7 : 13).forEach((l, i) => farolCielo(E, l, i)); g.globalCompositeOperation = 'lighter'; for (const f of cohetes) { f.al = 0; fuego(E, f, dt); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; if (E.mascara) { g.globalCompositeOperation = 'destination-out'; g.drawImage(E.mascara, 0, 0, E.W, E.H); g.globalCompositeOperation = 'source-over'; }
    g.globalCompositeOperation = 'lighter'; reflejos(E); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; cohetes = cohetes.filter(f => f.t < f.sube + f.dur);
    agua.slice(0, E.calidad() < .7 ? 7 : 11).forEach((l, i) => farolAgua(E, l, i));
    if (!show && E.est.fiesta && !E.quieto) { prox -= dt; if (prox < 0) { prox = 5 + R() * 6; azarCielo(E, .35); } brinco += dt; }
    const t = show ? show.t : 99, ab = 8.7;
    if (show ? t < ab : E.est.regalo) regalo(E, show ? suave(t * 1.5) : suave(dec * 1.6), show ? (t > 6.8 ? t - 6.8 : 0) : brinco % 5 > 4.3 ? brinco % 5 - 4.3 : 0);
    else { const s = show ? t - ab : 9, e = E.quieto ? 1 : 1 - Math.exp(-s * 5) * Math.cos(s * 11); pastel(E, show ? 1 : dec, e, show ? show.llama * lim(s * 2 - .8) : 0); }
    for (const h of humo) { h.t += dt; if (h.t < 0) continue; const f = h.t / 2.4; g.globalAlpha = Math.max(0, 1 - f) * .32; g.fillStyle = '#d9d3ea'; g.beginPath(); g.arc(h.x + Math.sin(h.t * 2.2 + h.f) * 6 * f, h.y - h.t * 24, 2 + f * 8, 0, TAU); g.fill(); } humo = humo.filter(h => h.t < 2.4); g.globalAlpha = 1;
  }
  const TIPOS = [['crisantemo', 'oro', 'rosa'], ['sakura', 'rosa', 'oro'], ['crisantemo', 'lila', 'crema'], ['corazon', 'rojo', 'rosa'], ['sauce', 'oro', 'crema'], ['crisantemo', 'agua', 'crema'], ['gato', 'oro', 'rosa']]; let iT = 0;
  const radio = E => E.W > E.H ? Math.min(E.W * .14, E.H * .2) : Math.min(E.W * .27, E.H * .15);
  const lado = (E, x, i) => x === .5 && E.W > E.H ? (i % 2 ? .24 : .77) : x; // en PC el árbol ocupa el centro
  function azarCielo(E, son) { const q = TIPOS[iT++ % TIPOS.length]; lanzar(E, E.W * (R() < .5 ? .12 + R() * .2 : .68 + R() * .2), E.H * (.16 + R() * .14), radio(E) * (.6 + R() * .25), q[0], q[1], q[2], son); }
  function tocarCielo(E, x, y) { const q = TIPOS[iT++ % TIPOS.length]; Caja.lista(); lanzar(E, x, Math.min(y, E.yF - 60), radio(E) * .8, q[0], q[1], q[2], .7); }

  // ── El show ───────────────────────────────────────────────
  // 0 cae la noche · 6.8 el regalo se mueve · 8.7 pastel · 14 espera la vela · después: deseo, fuegos, letras, final
  const INICIO = [[.5, s => s.fecha + '.'], [3.4, () => 'Un día como hoy llegaste tú.'], [6.6, () => 'Yuno te guardó algo.'], [10.6, () => 'Cierra los ojos y pide un deseo.'], [14.4, () => 'Cuando lo tengas, toca la vela.']];
  const LUEGO = [[1, 'Allá va tu deseo.'], [4.4, ''], [16.6, 'Que se cumpla todo.'], [22.4, '']];
  // segundo, x, y, tamaño, forma, colores
  const PROG = [[3.6, .2, .2, .85, 'crisantemo', 'oro', 'rosa'], [4.1, .8, .17, .85, 'crisantemo', 'lila', 'crema'], [5, .5, .2, 1.05, 'gato', 'oro', 'rosa'], [6.4, .22, .24, .7, 'crisantemo', 'agua', 'crema'], [7, .72, .2, .95, 'corazon', 'rojo', 'rosa'], [10.4, .12, .32, .6, 'sauce', 'oro', 'crema'], [11.6, .88, .32, .6, 'sauce', 'oro', 'crema'], [13.2, .15, .34, .55, 'sakura', 'rosa', 'oro'], [14, .85, .34, .55, 'sakura', 'rosa', 'oro'], [16.4, .25, .2, .95, 'crisantemo', 'rosa', 'crema'], [16.8, .75, .2, .95, 'crisantemo', 'oro', 'rojo'], [17.4, .5, .15, 1.1, 'sauce', 'oro', 'crema'], [18, .18, .26, .8, 'sakura', 'rosa', 'oro'], [18.3, .82, .26, .8, 'corazon', 'rojo', 'rosa'], [18.9, .36, .16, 1, 'crisantemo', 'lila', 'agua'], [19.3, .64, .16, 1, 'crisantemo', 'oro', 'crema'], [19.9, .5, .2, 1.5, 'sauce', 'oro', 'crema']];
  function empezar(E, op) {
    cohetes = []; humo = []; show = { t: 0, tb: -1, llama: 1, i: 0, j: 0, k: 0, ...op }; const n = E.calidad() < .7 ? 330 : 620, a = E.letras('Feliz cumpleaños', Math.round(n * 1.25)), b = E.letras('Zoraida', Math.round(n * .8)), ob = E.W > E.H ? (E.H < 520 ? .41 : .33) : .285, m = E.W > E.H ? .72 : .78;
    show.ps = [...a.map(q => [q[0], q[1] - E.H * .4 + E.H * .175]), ...b.map(q => [mez(E.W / 2, q[0], m), (q[1] - E.H * .4) * m + E.H * ob])].map((q, i) => ({ q, g: i < a.length ? .78 : 1, o: [E.W * R(), E.H * (.05 + R() * .45)], h: R(), f: R() * TAU })); show.alto = E.H * ob; Caja.cancion(1.6, false);
  }
  function soplar(E) { const s = show; if (!s || s.tb >= 0 || s.t < 10.8) return false; s.tb = 0; s.i = 99; const [x, y] = mecha(); for (let i = 0; i < 7; i++) humo.push({ x, y, t: -i * .13, f: i }); Caja.callar(); Caja.arpegio([74, 79, 83, 86, 91], .1, .1); return true; }
  function encima(E, dt) {
    const s = show; if (!s) return; const g = E.g; s.t += dt; while (s.i < INICIO.length && s.t > INICIO[s.i][0]) s.texto(INICIO[s.i++][1](s)); const [mx, my] = mecha();
    if (s.t > 8.7 && !s.abre) { s.abre = 1; E.estallar(sitio[0], sitio[1] - 24 * sitio[2], E.quieto ? 0 : 64, 150, 6); Caja.arpegio([79, 83, 86, 91]); }
    if (s.t > 13 && s.tb < 0) { const p = E.quieto ? .4 : E.T * .7 % 1; g.globalAlpha = (1 - p) * .8; g.strokeStyle = '#ffe9b8'; g.lineWidth = 1.6; g.beginPath(); g.arc(mx, my, 12 + p * 22, 0, TAU); g.stroke(); g.globalAlpha = 1; if (s.t > 32) soplar(E); }
    s.foco = [mx, my]; let noche = suave(s.t / 4) * .5;
    if (s.tb >= 0) {
      const tb = s.tb += dt; s.llama = Math.max(0, s.llama - dt * 5); noche = mez(.5, .74, suave(tb / 1.2)) * (1 - suave((tb - 21) / 3)); while (s.j < LUEGO.length && tb > LUEGO[s.j][0]) s.texto(LUEGO[s.j++][1]);
      while (!E.quieto && s.k < PROG.length && tb > PROG[s.k][0]) { const p = PROG[s.k++]; lanzar(E, E.W * lado(E, p[1], p[4] === 'gato' ? 0 : s.k), E.H * p[2], radio(E) * p[3], p[4], p[5], p[6], Math.min(1, p[3])); }
      // el deseo sube desde la vela y se abre en flor
      const u = lim((tb - .5) / 1.9), X = E.W * lado(E, .5, 1), Yy = E.H * (E.W > E.H ? .27 : .2); if (!E.quieto && tb > .5 && u < 1) { const e = u * u * (3 - 2 * u), x = mez(mx, X, e) + Math.sin(u * 7) * E.W * .09 * (1 - u), y = mez(my, Yy, e); s.foco = [x, y]; g.globalCompositeOperation = 'lighter'; E.brillo(x, y, 30, 1); E.brillo(x, y, 70, .4); g.globalCompositeOperation = 'source-over'; E.chispa(x, y); } else s.foco = [X, E.H * .22];
      if (u >= 1 && !s.flor) { s.flor = 1; lanzar(E, X, Yy, radio(E) * (E.W > E.H ? 1.05 : 1.2), 'sakura', 'rosa', 'oro', 1); if (cohetes.length) cohetes[cohetes.length - 1].t = 9e-9 + cohetes[cohetes.length - 1].sube; if (navigator.vibrate) try { navigator.vibrate(60); } catch { } }
      if (tb > 3 && !s.rica) { s.rica = 1; Caja.cancion(.1, true); }
      // las luces escriben
      const d = tb - (E.quieto ? 1 : 8), v = suave(d / 2) * (1 - suave((d - 7.6) / 1.6)); if (v > 0) { const z = g.createLinearGradient(0, 0, 0, s.alto * 1.5); z.addColorStop(0, `rgba(12,14,52,${.62 * v})`); z.addColorStop(.72, `rgba(14,14,54,${.56 * v})`); z.addColorStop(1, 'rgba(14,14,54,0)'); g.fillStyle = z; g.fillRect(0, 0, E.W, s.alto * 1.5); }
      if (d > 0 && d < 11) { g.globalCompositeOperation = 'lighter'; const ch = Math.min(5.2, E.W * .0125); for (const p of s.ps) { const e = E.quieto ? 1 : suave((d - p.h * 1.1) / 1.9), f = suave((d - 7.6 - p.h * .9) / 1.5); if (f >= 1) continue; E.brillo(mez(p.o[0], p.q[0], e) + Math.sin(E.T * 1.6 + p.f) * (.6 + f * 26), mez(p.o[1], p.q[1], e) + Math.cos(E.T * 1.3 + p.f) * .6 + f * f * 70, ch * p.g, Math.min(e + .05, 1 - f) * (.8 + .2 * Math.sin(E.T * 4 + p.f))); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      E.est.lluvia = tb > 17 ? 1.4 * (1 - suave((tb - 22) / 2)) : 0; if (tb > 17.2 && !s.mimo) { s.mimo = 1; E.mimar(); }
      if (tb > (E.quieto ? 11 : 24.5)) { const f = s.fin; show = null; E.est.noche = E.est.lluvia = 0; E.luz(0, 0, 0, 1); destello = null; f(); return; }
    }
    E.est.noche = noche;
  }
  return {
    pintar, encima, empezar, soplar, tocarCielo, Caja, get show() { return show; }, get dec() { return dec; }, get cohetes() { return cohetes.length; },
    quitar() { if (show) Caja.callar(); show = null; cohetes = []; humo = []; destello = null; },
    toca(x, y) { return dec > .4 && Math.abs(x - sitio[0]) < 30 * sitio[2] && y > sitio[1] - 74 * sitio[2] && y < sitio[1] + 12; }
  };
})();
