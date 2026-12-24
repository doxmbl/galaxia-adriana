// La estampa viva: cielo, montañas, estanque, viento, luz y las grandes escenas.
window.Escena = (() => {
  const { lim, suave, mez, azar, lienzo } = Arbol, TAU = Math.PI * 2;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, U, base, yF, yB, dprT, dpr2, esc, gl, cgl, c2, g, pr, un = {}, tex = {}, fuentes = {}, plano = null;
  let T = 0, ultimo = 0, calidad = 1, arb = null, arbolViejo, arbolNuevo, luz = [0, 0, 0, 1], ondas = [], sec = null, vuelo = null, intro = null;
  const est = { tipo: 'viejo', cuenta: 365, dorados: new Set(), capullo: false, florD: 0, madD: 0, gris: 0, noche: 0, pulso: 0, estrellas: 1 };
  let pos = [], geo = null, pet = [], luc = [], chispas = [], corazones = [], estrellas = [], gotas = [], aros = [];
  const M = () => [U, base[0], base[1]];

  // ── Pinceles ──────────────────────────────────────────────
  function medir() {
    W = innerWidth; H = innerHeight; const bajo = W > H && H < 520; yB = Math.round(bajo ? H * .8 : Math.min(H * .775, H - 238)); yF = Math.round(yB - H * .12); base = [W * (bajo ? .42 : .5), Math.round(yB - H * .023)];
    // que la copa entera quepa, con aire a los lados y debajo del título
    U = Math.min(W * (W > H ? .5 : .81), (base[1] - (bajo ? 34 : W > H ? 62 : 132)) / 1.18);
    dpr2 = Math.min(devicePixelRatio || 1, 2) * (calidad < .7 ? .75 : 1); esc = Math.min(devicePixelRatio || 1, 2) * (calidad >= 1 ? .85 : calidad); dprT = Math.min(devicePixelRatio || 1, 2) * (calidad < .7 ? .7 : .9);
  }
  const ruido1 = s => { const R = azar(s), a = [...Array(9)].map((_, i) => [R() * TAU, (.6 + i * .9) * (1 + R() * .4), 1 / (1 + i * .75)]); return x => a.reduce((t, q) => t + Math.sin(x * q[1] + q[0]) * q[2], 0) / 3.2; };
  let lunaEn = 0; // la luna sube a medida que el árbol crece
  const lunaY = () => est.tipo === 'viejo' ? .19 : mez(.28, .19, suave(est.cuenta / 300));
  function pintarFondo() {
    const c = lienzo(W * dprT, H * dprT), q = c.getContext('2d'); q.scale(dprT, dprT); const R = azar(4);
    let gr = q.createLinearGradient(0, 0, 0, yF);
    [[0, '#080d2b'], [.16, '#0f1942'], [.42, '#1e3272'], [.66, '#44559c'], [.82, '#8478b0'], [.93, '#c794b4'], [1, '#e8b3ba']].forEach(s => gr.addColorStop(...s)); q.fillStyle = gr; q.fillRect(0, 0, W, H);
    // veta de la madera, como en un grabado
    q.lineWidth = .7; for (let y = 0, i = 0; y < yF; y += 3.5 + R() * 5, i++) { q.strokeStyle = i % 2 ? 'rgba(255,240,255,.030)' : 'rgba(5,8,35,.075)'; q.beginPath(); for (let x = 0; x <= W; x += 14) { const dy = Math.sin(x * .011 + y * .021) * 5 + 9 * Math.exp(-(((x - W * .22) / 70) ** 2 + ((y - H * .3) / 60) ** 2)); x ? q.lineTo(x, y + dy) : q.moveTo(x, y + dy); } q.stroke(); }
    // estrellas
    estrellas = []; for (let i = 0; i < 120; i++) { const x = R() * W, y = Math.pow(R(), 1.35) * yF * .72, r = R() < .12 ? 1.5 : .5 + R() * .6; q.fillStyle = `rgba(255,246,228,${.3 + R() * .6})`; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); if (i < 26) estrellas.push([x, y, R() * TAU, .6 + R() * 1.6]); }
    // luna
    const mr = Math.min(W * .185, H * .115), mx = W * (W > H ? .7 : mez(.7, .69, (0.28 - lunaY()) / .09)), my = H * lunaY(); Escena_.luna = [mx, my, mr]; lunaEn = lunaY();
    gr = q.createRadialGradient(mx, my, mr * .8, mx, my, mr * 4.6); [[0, 'rgba(255,232,205,.5)'], [.12, 'rgba(255,214,205,.27)'], [.4, 'rgba(190,160,220,.12)'], [1, 'rgba(120,130,220,0)']].forEach(s => gr.addColorStop(...s)); q.fillStyle = gr; q.fillRect(0, 0, W, yF);
    gr = q.createRadialGradient(mx - mr * .25, my - mr * .3, mr * .1, mx, my, mr); [[0, '#fffaf0'], [.6, '#fff0d8'], [.9, '#fbdcc0'], [1, '#f2c7b4']].forEach(s => gr.addColorStop(...s)); q.fillStyle = gr; q.beginPath(); q.arc(mx, my, mr, 0, TAU); q.fill();
    q.save(); q.clip(); for (const m of [[-.35, -.2, .3, .24], [-.1, -.45, .26, .15], [.22, -.12, .3, .22], [-.2, .28, .22, .15], [.38, .3, .18, .22], [.05, .55, .3, .12], [-.55, .2, .14, .2]]) { const X = mx + m[0] * mr, Y = my + m[1] * mr, r = m[2] * mr * 1.5; const z = q.createRadialGradient(X, Y, 0, X, Y, r); z.addColorStop(0, 'rgba(206,150,158,.34)'); z.addColorStop(.6, 'rgba(206,150,158,.18)'); z.addColorStop(1, 'rgba(206,150,158,0)'); q.fillStyle = z; q.fillRect(X - r, Y - r, 2 * r, 2 * r); } q.restore();
    // nubes en franja (suyari-gasumi)
    const nube = (x, y, l, h, col, a) => { q.globalAlpha = a; const z = q.createLinearGradient(x, 0, x + l, 0); z.addColorStop(0, col + '00'); z.addColorStop(.25, col + 'ff'); z.addColorStop(.75, col + 'ff'); z.addColorStop(1, col + '00'); q.fillStyle = z; const p = (X, Y, L, h) => { q.beginPath(); q.moveTo(X + h, Y); q.lineTo(X + L - h, Y); q.arc(X + L - h, Y + h / 2, h / 2, -Math.PI / 2, Math.PI / 2); q.lineTo(X + h, Y + h); q.arc(X + h, Y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); q.fill(); }; p(x, y, l, h); p(x + l * .16, y + h * 1.5, l * .6, h * .75); p(x + l * .34, y - h * 1.25, l * .5, h * .7); q.globalAlpha = 1; };
    nube(W * .36, H * .315, W * .74, H * .011, '#e9c3cf', .34); nube(-W * .2, H * .2, W * .62, H * .009, '#8f92cc', .3); nube(-W * .1, H * .43, W * .6, H * .012, '#d6a8c4', .3); nube(W * .55, H * .47, W * .7, H * .012, '#e9bcc6', .3);
    // el gran monte nevado
    const fx = W * .22, fy = yF - H * .14, ancho = Math.max(Math.min(W * .6, H * .6), H * .28), rf = ruido1(3), per = d => 1 - Math.exp(-Math.abs(d) * 2.5) * (1 + .02 * rf(d * 14)), alt = yF - fy + 24;
    const monte = () => { q.beginPath(); q.moveTo(fx - ancho * 1.3, yF + 6); for (let i = -130; i <= 130; i++) { const d = i / 100; let y = fy + per(d) * alt; if (Math.abs(d) < .055) y = Math.max(y, fy + per(.055) * alt + Math.sin(i * 1.7) * 1.2); q.lineTo(fx + d * ancho, y); } q.lineTo(fx + ancho * 1.3, yF + 6); q.closePath(); };
    monte(); gr = q.createLinearGradient(0, fy, 0, yF); [[0, '#34448c'], [.45, '#4c5aa2'], [.8, '#8f82b8'], [1, '#c99bbb']].forEach(s => gr.addColorStop(...s)); q.fillStyle = gr; q.fill();
    q.save(); monte(); q.clip(); q.beginPath(); q.moveTo(fx - ancho, fy - 20); const nv = azar(21); for (let i = -34; i <= 34; i++) { const d = i / 34 * .42, y0 = fy + per(d) * alt, l = alt * (.2 + .1 * Math.abs(Math.sin(i * 1.9)) + nv() * .1) * (1 - Math.abs(d) * 1.4); q.lineTo(fx + d * ancho, Math.min(y0, fy + alt * .33) + l * .55 + (i % 2 ? alt * .055 : 0)); } q.lineTo(fx + ancho, fy - 20); q.closePath(); gr = q.createLinearGradient(fx - ancho * .3, 0, fx + ancho * .3, 0); gr.addColorStop(0, '#a9abdc'); gr.addColorStop(.5, '#e6dcf0'); gr.addColorStop(1, '#fff3ee'); q.fillStyle = gr; q.fill();
    q.strokeStyle = 'rgba(40,52,120,.22)'; q.lineWidth = 1; for (let i = -9; i <= 9; i++) { const d = i / 9 * .5; q.beginPath(); q.moveTo(fx + d * ancho * .25, fy + per(d * .25) * alt + 4); q.quadraticCurveTo(fx + d * ancho * .6, fy + alt * .45, fx + d * ancho * 1.5, yF); q.stroke(); } q.restore();
    // sierras con bruma
    const sierra = (s, y0, am, fr, c1, c2_, pinos) => { const f = ruido1(s), Yy = x => y0 - am * (.5 + .5 * f(x / W * fr)); q.beginPath(); q.moveTo(-5, yF + 4); for (let x = -5; x <= W + 5; x += 2) { let y = Yy(x); if (pinos) y -= Math.abs(((x * .37 + Math.sin(x * .9) * 1.2) % 2) - 1) * pinos * (.6 + .4 * Math.sin(x * .31)); q.lineTo(x, y); } q.lineTo(W + 5, yF + 4); q.closePath(); const z = q.createLinearGradient(0, y0 - am, 0, yF); z.addColorStop(0, c1); z.addColorStop(1, c2_); q.fillStyle = z; q.fill(); return Yy; };
    sierra(8, yF - H * .03, H * .062, 5, '#5561a4', '#c39cc0');
    const y2 = sierra(15, yF - H * .012, H * .052, 6.5, '#36437f', '#a583b4', 5);
    // pagoda lejana
    const px = W * .885, py = y2(W * .885) + 3, pk = H * .0125; q.fillStyle = '#1d2459'; for (let i = 0; i < 5; i++) { const w = pk * (2.1 - i * .24), y = py - i * pk * 1.15; q.fillRect(px - w * .42, y - pk * .75, w * .84, pk * .8); q.beginPath(); q.moveTo(px - w, y - pk * .55); q.quadraticCurveTo(px - w * .55, y - pk * .72, px - w * .3, y - pk * 1.22); q.lineTo(px + w * .3, y - pk * 1.22); q.quadraticCurveTo(px + w * .55, y - pk * .72, px + w, y - pk * .55); q.closePath(); q.fill(); q.fillStyle = '#ffce7a'; q.fillRect(px - w * .2, y - pk * .45, w * .14, pk * .35); q.fillRect(px + w * .08, y - pk * .45, w * .14, pk * .35); q.fillStyle = '#1d2459'; } q.fillRect(px - .7, py - pk * 8.1, 1.4, pk * 2.4);
    sierra(31, yF + 2, H * .03, 9, '#1f2a63', '#584f90', 7);
    for (let i = 0; i < 9; i++) { const x = W * (.52 + R() * .46), y = yF - 3 - R() * H * .009; const z = q.createRadialGradient(x, y, 0, x, y, 6); z.addColorStop(0, 'rgba(255,214,130,.95)'); z.addColorStop(.25, 'rgba(255,190,100,.45)'); z.addColorStop(1, 'rgba(255,180,90,0)'); q.fillStyle = z; q.fillRect(x - 6, y - 6, 12, 12); }
    gr = q.createLinearGradient(0, yF - H * .05, 0, yF); gr.addColorStop(0, 'rgba(240,190,205,0)'); gr.addColorStop(1, 'rgba(240,190,205,.38)'); q.fillStyle = gr; q.fillRect(0, yF - H * .05, W, H * .05);
    // debajo del horizonte (por si se ve sin WebGL)
    q.save(); q.translate(0, yF); q.scale(1, -1 / 2.1); q.translate(0, -yF); q.globalAlpha = 1; q.beginPath(); q.rect(0, -H * .1, W, yF + H * .1); q.clip(); q.drawImage(c, 0, 0, W * dprT, yF * dprT, 0, 0, W, yF); q.restore(); q.fillStyle = 'rgba(12,20,66,.45)'; q.fillRect(0, yF, W, H);
    return c;
  }
  const orilla = x => { const a = W > H ? (x - W * .5) / (H * .62) + .48 : x / W; return yB - 4 + 7 * Math.sin(a * 5 + .6) - 9 * Math.sin(lim(a) * Math.PI) * -1 * .6; };
  function pintarSuelo() {
    const c = lienzo(W * dprT, H * dprT), q = c.getContext('2d'); q.scale(dprT, dprT); const R = azar(12), x1 = W > H ? base[0] + U * .75 : W * .97, x0 = W > H ? base[0] - U * .85 : -20, bx = base[0], by = base[1];
    const arriba = x => { const d = (x - bx) / U; const borde = suave((x1 - x) / (U * .2)) * (W > H ? suave((x - x0) / (U * .2)) : 1); return mez(yB + 2, by + 3 + 17 * (1 - Math.exp(-d * d * 7)) - 4 * Math.sin(d * 9), borde); }; Escena_.arriba = arriba;
    const abajo = x => { const borde = suave((x1 - x) / (U * .16)) * (W > H ? suave((x - x0) / (U * .16)) : 1); return yB + borde * (9 + 5 * Math.sin(x * .021 + 1) + 2.5 * Math.sin(x * .07)); };
    const isla = () => { q.beginPath(); q.moveTo(x0, arriba(x0)); for (let x = x0; x <= x1; x += 3) q.lineTo(x, arriba(x)); for (let x = x1; x >= x0; x -= 3) q.lineTo(x, abajo(x)); q.closePath(); };
    isla(); let gr = q.createLinearGradient(0, by - 4, 0, yB + 16); [[0, '#4b6a78'], [.3, '#33506e'], [.75, '#1d2f58'], [1, '#111a40']].forEach(s => gr.addColorStop(...s)); q.fillStyle = gr; q.fill();
    q.save(); isla(); q.clip(); for (let i = 0; i < 420; i++) { const x = mez(Math.max(x0, -10), x1, R()), y = mez(arriba(x), abajo(x), Math.pow(R(), 1.2)); q.strokeStyle = ['#6f93904d', '#1a2b554d', '#8fb0a04d', '#2a447080'][R() * 4 | 0]; q.lineWidth = 1; q.beginPath(); q.moveTo(x, y); q.lineTo(x + 3 + R() * 9, y + R() * 1.4); q.stroke(); }
    // luz de luna sobre el musgo y sombra del tronco
    gr = q.createRadialGradient(bx + U * .16, by + 4, 0, bx + U * .16, by + 4, U * .45); gr.addColorStop(0, 'rgba(190,205,215,.30)'); gr.addColorStop(1, 'rgba(190,205,215,0)'); q.fillStyle = gr; q.fillRect(0, by - 40, W, 90); q.restore();
    // pétalos caídos
    for (let i = 0; i < 90; i++) { const x = bx + (R() + R() - 1) * U * .62, y = mez(arriba(x) + 1, abajo(x) - 3, R()); if (x > x1 - 14) continue; q.fillStyle = ['#f3b9cc', '#fbdbe3', '#c77ba4'][R() * 3 | 0]; q.globalAlpha = .85; q.beginPath(); q.ellipse(x, y, 2 + R() * 1.2, 1, R() * 3, 0, TAU); q.fill(); } q.globalAlpha = 1;
    // piedras de la orilla
    const piedra = (x, y, r) => { q.save(); q.translate(x, y); q.beginPath(); q.moveTo(-r, r * .32); q.bezierCurveTo(-r * 1.05, -r * .35, -r * .45, -r * .72, r * .1, -r * .66); q.bezierCurveTo(r * .75, -r * .6, r * 1.1, -r * .05, r, r * .32); q.closePath(); const z = q.createLinearGradient(-r, 0, r, -r * .4); z.addColorStop(0, '#1a2148'); z.addColorStop(.6, '#46507f'); z.addColorStop(1, '#a7a0c4'); q.fillStyle = z; q.fill(); q.strokeStyle = 'rgba(12,14,44,.55)'; q.lineWidth = 1; q.beginPath(); q.moveTo(-r * .3, -r * .5); q.quadraticCurveTo(-r * .1, -r * .1, -r * .35, r * .25); q.stroke(); q.restore(); };
    for (const s of [[.03, 0, 13], [.1, 5, 8], [.31, 5, 7], [.62, 5, 9], [.68, 3, 13], [.75, 5, 7], [.9, 0, 11], [.955, 2, 7]]) { const x = W > H ? mez(x0 + 20, x1 - 10, s[0]) : s[0] * W; piedra(x, abajo(x) - 2, s[2] * U / 390); }
    // farol de piedra
    const lx = W > H ? bx - U * .4 : W * .135, ly = arriba(lx) + 6, k = U / 390 * 1.08; Escena_.farol = [lx, ly - 41 * k]; q.save(); q.translate(lx, ly); q.scale(k, k);
    const pz = (p, a, b) => { const z = q.createLinearGradient(-20, 0, 22, 0); z.addColorStop(0, a); z.addColorStop(1, b); q.fillStyle = z; q.beginPath(); p.forEach((v, i) => i ? q.lineTo(...v) : q.moveTo(...v)); q.closePath(); q.fill(); };
    pz([[-13, 0], [13, 0], [10, -6], [-10, -6]], '#222a55', '#7d80a8'); pz([[-5, -6], [5, -6], [4.5, -29], [-4.5, -29]], '#262e5b', '#8a8bb0'); pz([[-12, -29], [12, -29], [10, -34], [-10, -34]], '#222a55', '#9291b6'); pz([[-9, -34], [9, -34], [9, -48], [-9, -48]], '#2b3260', '#8d8cb2');
    const vz = q.createRadialGradient(0, -41, 0, 0, -41, 5.6); vz.addColorStop(0, '#fffbe6'); vz.addColorStop(.45, '#ffe79a'); vz.addColorStop(1, '#ffb84f'); q.fillStyle = vz; q.beginPath(); q.arc(0, -41, 5.4, 0, TAU); q.fill();
    q.fillStyle = '#2a3160'; q.beginPath(); q.moveTo(-19, -46); q.quadraticCurveTo(-9, -50, -4, -59); q.lineTo(4, -59); q.quadraticCurveTo(9, -50, 19, -46); q.quadraticCurveTo(0, -50, -19, -46); q.fill(); q.strokeStyle = '#a7a3c8'; q.lineWidth = 1.3; q.beginPath(); q.moveTo(4, -59); q.quadraticCurveTo(9, -50, 19, -46); q.stroke(); q.fillStyle = '#4c5283'; q.beginPath(); q.arc(0, -61, 3.6, 0, TAU); q.fill(); q.restore();
    const fr = 62 * k, [fx, fy] = Escena_.farol; gr = q.createRadialGradient(fx, fy, 0, fx, fy, fr); for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, `rgba(255,${200 - i * 4},${120 - i * 4},${.5 * Math.pow(1 - i / 8, 2.6)})`); q.fillStyle = gr; q.beginPath(); q.arc(fx, fy, fr, 0, TAU); q.fill();
    // hierbas y lirios
    const mata = (x, y, n, h) => { for (let i = 0; i < n; i++) { const d = (R() - .5) * h * .9, hh = h * (.5 + R() * .6); q.strokeStyle = ['#2c4a6b', '#48718a', '#6d9a98', '#1c3158'][R() * 4 | 0]; q.lineWidth = 1 + R() * .7; q.beginPath(); q.moveTo(x + (R() - .5) * h * .5, y); q.quadraticCurveTo(x + d * .3, y - hh * .7, x + d, y - hh); q.stroke(); } };
    for (let i = 0; i < 34; i++) { const x = mez(Math.max(x0 + 20, 0), x1 - 20, R()); if (Math.abs(x - lx) < 18) continue; mata(x, arriba(x) + 3 + R() * 4, 6, 7 + R() * 7); }
    for (const f of W > H ? [[.02, 30], [.97, 26]] : [[-.01, 34], [.2, 17], [.93, 24]]) { const x = W > H ? mez(x0 + 20, x1 - 20, f[0]) : f[0] * W; mata(x, abajo(x) + 2, 12, f[1]); }
    const lirio = (x, y, h, d) => { q.strokeStyle = '#3f6780'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x, y - h * .6, x + d, y - h); q.stroke(); q.save(); q.translate(x + d, y - h); for (const [a, cc] of [[-1.15, '#6a63c4'], [1.15, '#7f78d6'], [0, '#a8a0ee'], [2.5, '#5a54b4'], [-2.5, '#6a63c4']]) { q.save(); q.rotate(a); q.fillStyle = cc; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(-4.5, -5, 0, -10); q.quadraticCurveTo(4.5, -5, 0, 0); q.fill(); q.restore(); } q.fillStyle = '#ffd978'; q.fillRect(-.8, -3, 1.6, 4); q.restore(); };
    if (W <= H) { lirio(W * .03, abajo(W * .03), 40, 4); lirio(W * .075, abajo(W * .07) + 1, 28, -3); lirio(W * .935, abajo(W * .93), 31, 5); }
    return c;
  }
  function pintarArbol() {
    const t = lienzo(W * dprT, H * dprT), m = lienzo(t.width, t.height), f = lienzo(t.width, t.height), mm = [U * dprT, base[0] * dprT, base[1] * dprT], A = est.tipo === 'viejo' ? arbolViejo : arbolNuevo; arb = A;
    geo = Arbol.calcular(A, est.cuenta);
    Arbol.madera(m.getContext('2d'), mm, geo);
    pos = Arbol.copa(t.getContext('2d'), f.getContext('2d'), mm, A, geo, est.cuenta, est.tipo === 'viejo' ? { denso: 1.7, gordo: 1.08, sinGrandes: false } : { dorado: i => est.dorados.has(i) });
    if (est.tipo === 'nuevo') Arbol.hojas(f.getContext('2d'), mm, geo, est.cuenta);
    return { atras: t, madera: m, flor: f };
  }
  function pintarRuido() { // R,G: nubes que se repiten; B: grano
    const n = 256, R = azar(77), out = [0, 1].map(() => { const a = new Float32Array(n * n); let amp = 1; for (let o = 4; o <= 64; o *= 2) { const v = Array.from({ length: o * o }, R); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * o, fy = y / n * o, x0 = fx | 0, y0 = fy | 0, tx = suave(fx - x0), ty = suave(fy - y0), x1 = (x0 + 1) % o, y1 = (y0 + 1) % o; a[y * n + x] += amp * mez(mez(v[y0 * o + x0], v[y0 * o + x1], tx), mez(v[y1 * o + x0], v[y1 * o + x1], tx), ty); } amp *= .55; } let mi = 9, ma = -9; for (const z of a) { if (z < mi) mi = z; if (z > ma) ma = z; } return a.map(z => (z - mi) / (ma - mi)); });
    const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = out[0][i] * 255; d[i * 4 + 1] = out[1][i] * 255; d[i * 4 + 2] = R() * 255; d[i * 4 + 3] = 255; } return d;
  }

  // ── WebGL: compone todo, mueve el viento y refleja el agua ─
  const VS = 'attribute vec2 a;varying vec2 v;uniform vec2 R;void main(){v=(a*.5+.5)*R;v.y=R.y-v.y;gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;uniform vec2 R,B;uniform float T,U,yF,yB,V,fD,mD,gr,no,pu;uniform vec4 Lz;uniform vec2 Lu;uniform vec3 O[3];uniform sampler2D tF,tA,tM,tL,tS,tN;
vec2 viento(vec2 p){float h=max(0.,(B.y-p.y)/U);float r=sin(T*.62-p.x*.006+p.y*.004);float k=h*sqrt(h);
return V*U*vec2(k*(.011*sin(T*.85+h*1.6)+.008*r+.0028*sin(T*2.3+p.x*.035+p.y*.02)),k*.004*sin(T*1.25+p.x*.022));}
vec4 sobre(vec4 a,vec4 b){return b+a*(1.-b.a);}
vec4 disuelve(vec4 c,vec2 p,float k,float g){float l=dot(c.rgb,vec3(.3,.55,.15));c.rgb=mix(c.rgb,vec3(.62,.64,.78)*l*.95,gr);if(k<=0.)return c;float n=texture2D(tN,p*.0052).r*.7+texture2D(tN,p*.021).g*.3;float s=k*1.3-.15;float q=smoothstep(s-.02,s+.13,mix(n,clamp((B.y-p.y)/U*-.8+1.,0.,1.),g));vec4 o=c*q;o.rgb+=vec3(1.,.72,.3)*c.a*q*(1.-q)*3.2;return o;}
vec4 arbol(vec2 p){vec2 w=viento(p),q=(p-w)/R;if(p.y>B.y+3.)return vec4(0.);
vec2 al=V*vec2(sin(T*3.1+p.x*.11+p.y*.07),cos(T*2.7+p.y*.12))*.55*step(.05,(B.y-p.y)/U);
vec4 a=disuelve(texture2D(tA,q),p,fD,0.),m=disuelve(texture2D(tM,q),p,mD,.65),f=disuelve(texture2D(tL,(p-w-al)/R),p+7.,fD,0.);
vec4 c=sobre(sobre(a,m),f);
float s=texture2D(tN,vec2(p.x*.0016-T*.018,p.y*.0021)).r;c.rgb*=.93+.16*s;return c;}
vec3 cielo(vec2 p){vec3 c=texture2D(tF,p/R).rgb;float b=smoothstep(yF-R.y*.17,yF-R.y*.01,p.y);
float n=texture2D(tN,vec2(p.x*.0011+T*.0045,p.y*.0052)).r*texture2D(tN,vec2(p.x*.0021-T*.003,p.y*.0075+.3)).g;
return mix(c,vec3(.86,.70,.80),b*smoothstep(.14,.52,n)*.62);}
void main(){vec2 p=v;vec3 c;float on=0.;
for(int i=0;i<3;i++){if(O[i].z>0.){vec2 d=(p-O[i].xy)*vec2(1.,2.6);float r=length(d),a=O[i].z;float e=exp(-pow((r-a*95.)/(9.+a*7.),2.))*max(0.,1.-a/2.6);on+=e*sin((r-a*95.)*.35);}}
if(p.y<yF){c=cielo(p);}
else{float d=(p.y-yF)/(R.y-yF);vec2 u=vec2(p.x*.0032/(.35+d),p.y*.021/(.35+d*.9));
float n1=texture2D(tN,u+vec2(T*.010,T*.021)).r-.5,n2=texture2D(tN,u*2.3-vec2(T*.017,-T*.013)).g-.5;float n=n1*.65+n2*.35;
vec2 q=vec2(p.x+n*(7.+34.*d)+on*11.,yF-(p.y-yF)*min(1.95,yF*.9/(R.y-yF))+n*(6.+30.*d)+on*9.);q.x=clamp(q.x,1.,R.x-1.);
c=(cielo(q)+cielo(q+vec2(8.,17.)*(.4+d))+cielo(q+vec2(-9.,-13.)*(.4+d)))/3.;c=min(c,vec3(.47,.45,.63));c=mix(c,c*vec3(.44,.52,.78),.72);
vec2 q2=vec2(p.x+n*(5.+20.*d)+on*8.,yB-(p.y-yB)*1.55+n*(4.+14.*d));
if(p.y>yB-2.){vec4 s=texture2D(tS,q2/R)*step(q2.y,yB+10.);vec4 a=sobre(arbol(q2),s);float fa=1.-smoothstep(0.,U*.95,p.y-yB)*.6;c=mix(c,a.rgb/max(a.a,.001)*vec3(.56,.58,.80),a.a*.86*fa);}
c=mix(c,vec3(.045,.075,.23),smoothstep(.2,1.,d)*.66);
c+=vec3(.62,.60,.78)*smoothstep(.17,.42,n)*.20*(1.-d*.6);c-=vec3(.05,.05,.03)*smoothstep(.1,.4,-n);
float co=exp(-pow((p.x-Lu.x)/(R.x*(.05+.17*d)),2.));c+=vec3(1.,.86,.70)*co*(smoothstep(.04,.26,n)*.62+.05)*(1.-no*.4);
c+=vec3(1.,.85,.85)*max(0.,on)*.16;
c+=vec3(.95,.72,.78)*exp(-(p.y-yF)*.22)*.32;}
vec4 s=texture2D(tS,p/R);vec4 a=arbol(p);c=c*(1.-a.a)+a.rgb;c=c*(1.-s.a)+s.rgb;
c=mix(c,c*vec3(.34,.40,.62),no);
vec2 dl=p-Lz.xy;float lz=exp(-dot(dl,dl)/(Lz.w*Lz.w));c=mix(c,c*vec3(1.12,.92,.66),lz*min(1.,Lz.z))+vec3(1.,.66,.27)*lz*Lz.z*(.34+c.b*.42);
if(p.y>yB){vec2 d2=vec2(p.x-Lz.x,(p.y-(2.*yB-Lz.y*.0-yB))*.35);c+=vec3(1.,.72,.36)*exp(-dot(d2,d2)/(Lz.w*Lz.w*.35))*Lz.z*.3;}
c*=1.+pu*.1;float gn=texture2D(tN,p*.0071).b*.6+texture2D(tN,p*.0133+.37).b*.4;c*=.955+.09*gn;
vec2 z=p/R-.5;c*=1.-dot(z,z)*.34;gl_FragColor=vec4(c,1.);}`;
  function iniciarGL() {
    gl = cgl.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'default' }); if (!gl) return false;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
    try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error('enlace'); } catch (e) { console.warn('Sin WebGL:', e.message); gl = null; return false; }
    gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['R', 'B', 'T', 'U', 'yF', 'yB', 'V', 'fD', 'mD', 'gr', 'no', 'pu', 'Lz', 'Lu', 'O', 'tF', 'tA', 'tM', 'tL', 'tS', 'tN']) un[n] = gl.getUniformLocation(pr, n);
    ['tF', 'tA', 'tM', 'tL', 'tS', 'tN'].forEach((n, i) => { gl.uniform1i(un[n], i); tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]); const rep = n === 'tN' ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.activeTexture(gl.TEXTURE5); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, pintarRuido()); return true;
  }
  function subir(n, c) { fuentes[n] = c; if (!gl) return; gl.activeTexture(gl.TEXTURE0 + ['tF', 'tA', 'tM', 'tL', 'tS'].indexOf(n)); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); c.width = c.height = 1; }
  let mascara = null; // silueta del árbol: los fuegos artificiales quedan detrás
  function rehacerArbol() { if (Math.abs(lunaY() - lunaEn) * H > 1.5) subir('tF', pintarFondo()); const a = pintarArbol(); mascara = lienzo(W * .6, H * .6); { const q = mascara.getContext('2d'); for (const c of [a.atras, a.madera, a.flor]) q.drawImage(c, 0, 0, mascara.width, mascara.height); } subir('tA', a.atras); subir('tM', a.madera); subir('tL', a.flor); }
  function rehacer() {
    medir(); c2.width = W * dpr2; c2.height = H * dpr2; cgl.width = W * (gl ? esc : dprT); cgl.height = H * (gl ? esc : dprT);
    subir('tF', pintarFondo()); subir('tS', pintarSuelo()); rehacerArbol(); const yx = base[0] + U * (W > H ? .33 : .3), k = Math.max(.92, Math.min(U / 380, 1.3)); Yuno.situar(yx, x => Escena_.arriba(x) + 10, k, [Escena_.farol[0] + 58 * k, W > H ? base[0] + U * .55 : W * .86], base[0], [W * .09, W * .91, yB + 36, Math.min(yB + 52, H - 20)], quieto); Yuno.edad(est.tipo === 'nuevo' ? est.cuenta : 0);
    Yuno.Y.salpica = (x, y, n, f, aire) => { if (!aire) aros.push({ x, y: y + 3, t: 0 }); if (n > 15) ondas.push([x, y, T]); for (let i = 0; i < n; i++) gotas.push({ x: x + (Math.random() - .5) * 26, y: y - Math.random() * 4, vx: (Math.random() - .5) * 150 * f, vy: -(50 + Math.random() * 130) * f, s: y + 6 + Math.random() * 6 + (aire ? 26 : 0), r: 1 + Math.random() * 1.7 }); };
    luc = Array.from({ length: calidad < .7 ? 12 : 22 }, () => ({ x: Math.random() * W, y: mez(H * .5, H * .84, Math.random()), f: Math.random() * TAU, v: .4 + Math.random() * .8, r: 5 + Math.random() * 7 }));
    pet = Array.from({ length: 46 }, () => nuevoPetalo(true));
  }
  function dibujarGL() {
    if (!gl) { plano = plano || cgl.getContext('2d'); if (!plano) return; const q = plano, o = (n, a) => { if (a > 0) { q.globalAlpha = a; q.drawImage(fuentes[n], 0, 0, cgl.width, cgl.height); } }; q.setTransform(1, 0, 0, 1, 0, 0); o('tF', 1); const sw = quieto ? 0 : Math.sin(T * .8) * .008; q.setTransform(1, 0, sw, 1, -sw * base[1] * dprT, 0); o('tA', 1 - est.florD); o('tM', 1 - est.madD); o('tL', 1 - est.florD); q.setTransform(1, 0, 0, 1, 0, 0); o('tS', 1); q.globalAlpha = est.noche * .5; q.fillStyle = '#0a1030'; q.fillRect(0, 0, cgl.width, cgl.height); q.globalAlpha = 1; return; }
    gl.viewport(0, 0, cgl.width, cgl.height); gl.uniform2f(un.R, W, H); gl.uniform2f(un.B, ...base); gl.uniform1f(un.T, quieto ? 3 : T % 2000); gl.uniform1f(un.U, U); gl.uniform1f(un.yF, yF); gl.uniform1f(un.yB, yB); gl.uniform1f(un.V, quieto ? 0 : 1); gl.uniform1f(un.fD, est.florD); gl.uniform1f(un.mD, est.madD); gl.uniform1f(un.gr, est.gris); gl.uniform1f(un.no, est.noche); gl.uniform1f(un.pu, est.pulso); gl.uniform4f(un.Lz, ...luz); gl.uniform2f(un.Lu, Escena_.luna[0], Escena_.luna[1]);
    const o = new Float32Array(9); ondas = ondas.filter(q => T - q[2] < 2.6).slice(-3); ondas.forEach((q, i) => { o[i * 3] = q[0]; o[i * 3 + 1] = q[1]; o[i * 3 + 2] = Math.max(.001, T - q[2]); }); gl.uniform3fv(un.O, o); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ── Capa de encima ────────────────────────────────────────
  let spPet = null, spLuz = null;
  function preparar() {
    spPet = [['#fbd3de', '#ee9dbb'], ['#ffeef1', '#f6bccd'], ['#ea9dbd', '#b9628f'], ['#ffeab0', '#e9a63c']].map(t => { const c = lienzo(40, 40), q = c.getContext('2d'); q.translate(20, 37); const z = q.createLinearGradient(0, 0, 0, -34); z.addColorStop(0, t[1]); z.addColorStop(1, t[0]); Arbol.petaloRuta(q, 34, 32); q.fillStyle = z; q.fill(); return c; });
    spLuz = lienzo(64, 64); const q = spLuz.getContext('2d'), z = q.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 'rgba(255,252,226,1)'], [.12, 'rgba(255,232,150,.95)'], [.3, 'rgba(255,190,90,.36)'], [1, 'rgba(255,160,70,0)']].forEach(s => z.addColorStop(...s)); q.fillStyle = z; q.fillRect(0, 0, 64, 64);
  }
  function nuevoPetalo(ini) { const p = { x: 0, y: 0, vx: 0, f: Math.random() * TAU, v: 15 + Math.random() * 19, s: 3.6 + Math.random() * 3.4, k: Math.random() * 3 | 0, r: Math.random() * TAU, w: .6 + Math.random(), z: 0 }; nacer(p, ini); return p; }
  function nacer(p, ini) { const q = pos.length && Math.random() < .85 ? pos[Math.random() * pos.length | 0] : null; if (q) { p.x = base[0] + q[0] * U; p.y = base[1] + q[1] * U; } else { p.x = Math.random() * W * 1.2; p.y = -10; } p.z = 0; p.agua = 0; if (ini) { const a = Math.random() * 14; p.y = Math.min(H * .84, p.y + a * p.v); p.x -= a * 7; } }
  const petalo = (x, y, s, rot, gi, k, a) => { g.globalAlpha = a; g.save(); g.translate(x, y); g.rotate(rot); g.scale(Math.cos(gi) * .8 + .001, 1); g.drawImage(spPet[k], -s, -s, s * 2, s * 2); g.restore(); };
  const brillo = (x, y, r, a) => { if (a <= .01) return; g.globalAlpha = Math.min(1, a); g.drawImage(spLuz, x - r, y - r, r * 2, r * 2); };
  function vientoJS(x, y) { if (quieto) return [0, 0]; const h = Math.max(0, (base[1] - y) / U), t = T % 2000, k = h * Math.sqrt(h), r = Math.sin(t * .62 - x * .006 + y * .004); return [U * k * (.011 * Math.sin(t * .85 + h * 1.6) + .008 * r), U * k * .004 * Math.sin(t * 1.25 + x * .022)]; }
  const enPantalla = p => { const x = base[0] + p[0] * U, y = base[1] + p[1] * U, w = vientoJS(x, y); return [x + w[0], y + w[1]]; };
  function dondeCapullo() { if (!est.capullo || est.tipo !== 'nuevo' || est.cuenta >= 365) return null; const P = Arbol.calcular(arbolNuevo, est.cuenta + 1), p = Arbol.lugar(arbolNuevo, P, est.cuenta + 1, est.cuenta); return p ? enPantalla(p) : null; }

  function ambiente(dt) {
    let foco = null; g.globalCompositeOperation = 'source-over';
    if (!quieto) for (const e of estrellas) { const a = Math.pow(.5 + .5 * Math.sin(T * e[3] + e[2]), 6); if (a > .05) { g.globalCompositeOperation = 'lighter'; brillo(e[0], e[1], 5, a * .7 * (1 - est.noche * .4)); } }
    g.globalCompositeOperation = 'source-over';
    Yuno.Y.gorro = Fiesta.dec > .3; Fiesta.pintar(X, dt);
    const vivos = quieto ? 0 : est.tipo === 'viejo' ? 46 : Math.round(mez(0, 40, Math.pow(est.cuenta / 365, .6))), llueve = est.lluvia || 0;
    for (let i = 0; i < Math.min(pet.length, vivos * (est.florD > .5 ? 0 : 1)); i++) {
      const p = pet[i]; if (p.agua) { p.z -= dt * .16; p.x -= dt * 4; if (p.z <= 0) nacer(p); else petalo(p.x, p.y + Math.sin(T + p.f) * .8, p.s * .9, p.r, 1.15, p.k, p.z * .8); continue; }
      p.z = Math.min(1, p.z + dt); p.y += p.v * dt * (1 + llueve); p.x += (Math.sin(T * p.w + p.f) * 17 - 9 - 10 * Math.sin(T * .3)) * dt; p.r += dt * .7 * p.w;
      const sue = yB + 8 + p.f / TAU * (H - yB) * .55; if (p.y > sue) { p.agua = 1; p.z = 1; if (Math.random() < .3) ondas.push([p.x, p.y, T - .9]); } if (p.x < -20) p.x = W + 15;
      petalo(p.x, p.y, p.s, p.r, T * p.w * 1.6 + p.f, Fiesta.dec > .3 && i % 3 === 0 ? 3 : p.k, p.z * .95); if (!foco && Math.abs(p.x - Yuno.Y.x) < U * .3 && p.y > H * .5) foco = [p.x, p.y];
    }
    // capullo de hoy
    const cp = dondeCapullo(); if (cp && !vuelo && !sec && !Fiesta.show) { const s = .5 + .5 * Math.sin(T * 2.2), r = Math.max(9, Arbol.tamFlor(est.cuenta) * U * 1.05); g.globalCompositeOperation = 'lighter'; brillo(cp[0], cp[1], r * (3 + s), .55 + s * .35); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; for (const a of [-.42, .42, 0]) { g.save(); g.translate(cp[0], cp[1] + r * .7); g.rotate(a); g.drawImage(spPet[a ? 0 : 1], -r * .62, -r * 1.7, r * 1.24, r * 1.75); g.restore(); } g.strokeStyle = `rgba(255,236,190,${.65 * (1 - (T * .5 % 1))})`; g.lineWidth = 1.2; g.beginPath(); g.arc(cp[0], cp[1], r * (1 + (quieto ? .5 : T * .5 % 1) * 1.9), 0, TAU); g.stroke(); }
    // Yuno
    if (sec && sec.foco) foco = sec.foco; else if (Fiesta.show) foco = Fiesta.show.foco; else if (vuelo) foco = vuelo.xy; else if (cp && Math.sin(T * .21) > .2) foco = cp;
    if (!foco && luc[0]) foco = [luc[0].x, luc[0].y]; Yuno.edad(est.tipo === 'nuevo' ? est.cuenta : 0); Yuno.paso(dt, quieto || (sec && sec.t < 26)); for (const a of aros) { a.t += dt; const f = a.t / 1.5; g.globalAlpha = Math.max(0, 1 - f) * .5; g.strokeStyle = '#dfe6ff'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(a.x, a.y, 12 + f * 42, 3 + f * 10, 0, 0, TAU); g.stroke(); } aros = aros.filter(a => a.t < 1.5).slice(-14); g.globalAlpha = 1; Yuno.pintar(g, T, foco, quieto);
    g.fillStyle = '#e6edff'; for (const d of gotas) { d.vy += 420 * dt; d.x += d.vx * dt; d.y += d.vy * dt; g.globalAlpha = .85; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * 1.35, 0, 0, TAU); g.fill(); } gotas = gotas.filter(d => d.y < d.s || d.vy < 0).slice(-90); g.globalAlpha = 1;
    for (const c of corazones) { c.t += dt; const f = c.t / 1.9; g.globalAlpha = Math.max(0, 1 - f); g.fillStyle = '#f2849f'; const s = c.s * (1 + f * .5), x = c.x + Math.sin(c.t * 3 + c.f) * 5, y = c.y - f * 44; g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.6, y - s * .2, x - s * .8, y - s * 1.3, x, y - s * .4); g.bezierCurveTo(x + s * .8, y - s * 1.3, x + s * 1.6, y - s * .2, x, y + s); g.fill(); } corazones = corazones.filter(c => c.t < 1.9);
    // farol y luciérnagas
    g.globalCompositeOperation = 'lighter'; brillo(...Escena_.farol, 30 + (quieto ? 0 : Math.sin(T * 7) * 1.5 + Math.sin(T * 11.3) * 1.2), .42);
    for (const l of luc) { if (!quieto) { l.x += Math.sin(T * .5 * l.v + l.f) * 11 * dt; l.y += Math.cos(T * .7 * l.v + l.f * 2) * 9 * dt; } l.x = (l.x + W) % W; l.y = lim(l.y, H * .42, H * .87); brillo(l.x, l.y, l.r, quieto ? .6 : Math.pow(.5 + .5 * Math.sin(T * l.v * 1.5 + l.f), 2) * .95); }
    for (const c of chispas) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 14 * dt; brillo(c.x, c.y, c.r, 1 - c.t / c.d); } chispas = chispas.filter(c => c.t < c.d);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  const estallar = (x, y, n, v, r = 5) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (.3 + Math.random() * .7); chispas.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 0, d: .7 + Math.random() * 1.1, r: r * (.5 + Math.random()) }); } };

  // ── Capullo de entrada ────────────────────────────────────
  function florGrande(cx, cy, L, o, alfa) {
    const al = mez(1.42, .12, suave(o)), ph0 = mez(.1, 1.36, suave(o * 1.05)), ps = [];
    for (let i = 0; i < 5; i++) for (const capa of [0]) { const th = i * TAU / 5 + Math.PI / 2 + capa, ph = ph0, x = Math.cos(th) * Math.sin(ph), y0 = Math.sin(th) * Math.sin(ph), z0 = Math.cos(ph); ps.push([z0 * Math.cos(al) - y0 * Math.sin(al), x, y0 * Math.cos(al) + z0 * Math.sin(al), i, th]); }
    ps.sort((a, b) => a[0] - b[0]); g.save(); g.translate(cx, cy); g.globalAlpha = alfa;
    const cal = 1 - suave(o * 1.6); // tallo y cáliz
    const ta = g.createLinearGradient(0, 0, 0, L * 2.1); ta.addColorStop(0, '#8b465e'); ta.addColorStop(.55, 'rgba(109,58,86,.8)'); ta.addColorStop(1, 'rgba(60,40,90,0)'); g.strokeStyle = ta; g.lineCap = 'round'; g.lineWidth = L * .045; g.beginPath(); g.moveTo(0, L * .04); g.bezierCurveTo(L * .03, L * .7, -L * .2, L * 1.2, L * .1, L * 2.1); g.globalAlpha = alfa * cal; g.stroke(); g.globalAlpha = alfa;
    for (const [z, x, y, i] of ps) {
      const l = Math.hypot(x, y) * L, a = Math.atan2(x, y), w = L * mez(.74, 1.02, suave(o)); g.save(); g.rotate(a); g.scale(1, Math.max(.25, l / L)); Arbol.petaloRuta(g, L, w);
      const gr = g.createLinearGradient(0, 0, 0, -L), som = lim(.5 - z * .5); gr.addColorStop(0, o < .4 ? '#b8487d' : '#d4598b'); gr.addColorStop(.35, '#ef95b5'); gr.addColorStop(.75, som > .55 ? '#f7bfd0' : '#fcd6e0'); gr.addColorStop(1, '#fff1f3'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(186,74,126,.45)'; g.lineWidth = L * .007; g.stroke(); g.strokeStyle = 'rgba(200,84,134,.20)'; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * w * .02, -L * .12); g.quadraticCurveTo(k * w * .12, -L * .5, k * w * .125, -L * (.86 - Math.abs(k) * .03)); g.stroke(); }
      const br = g.createLinearGradient(-w * .5, 0, w * .5, 0); br.addColorStop(0, 'rgba(110,40,100,.26)'); br.addColorStop(.45, 'rgba(255,255,255,0)'); br.addColorStop(1, 'rgba(255,255,255,.30)'); g.fillStyle = br; Arbol.petaloRuta(g, L, w); g.fill(); g.restore();
    }
    if (cal > .02) { g.globalAlpha = alfa * cal; for (const a of [-.85, .85, -.4, .4, 0]) { g.save(); g.translate(0, L * .09); g.rotate(a); const z = g.createLinearGradient(0, 0, 0, -L * .4); z.addColorStop(0, '#7e3a52'); z.addColorStop(1, '#b2647a'); g.fillStyle = z; g.beginPath(); g.moveTo(-L * .07, 0); g.quadraticCurveTo(-L * .1, -L * .2, 0, -L * .4); g.quadraticCurveTo(L * .1, -L * .2, L * .07, 0); g.fill(); g.restore(); } g.fillStyle = '#7e3a52'; g.beginPath(); g.ellipse(0, L * .08, L * .1, L * .075, 0, 0, TAU); g.fill(); g.globalAlpha = alfa; }
    const e = suave((o - .45) / .5); if (e > 0) { g.lineWidth = L * .012; for (let i = 0; i < 22; i++) { const a = i * 2.399, d = L * (.16 + .2 * ((i * 7 % 10) / 10)) * e; g.strokeStyle = '#d8628f'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * d * .5, Math.sin(a) * d * .5 - 3, Math.cos(a) * d, Math.sin(a) * d); g.stroke(); g.fillStyle = i % 3 ? '#ffd978' : '#fff1bf'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, L * .023, 0, TAU); g.fill(); } }
    g.restore(); g.globalAlpha = 1;
  }
  function dibujarIntro(dt) {
    const I = intro, L = Math.min(W * .34, H * .19), cx = W / 2, cy = H * .47; if (I.abre) I.t += dt;
    const t = I.t, o = suave(t / 2.7), sale = suave((t - 2.9) / 1.8), velo = 1 - suave((t - 2.6) / 2.4);
    const gr = g.createRadialGradient(cx, cy - L * .2, L * .2, cx, cy, H * .72); gr.addColorStop(0, `rgba(52,48,112,${.90 * velo})`); gr.addColorStop(.4, `rgba(20,26,76,${.95 * velo})`); gr.addColorStop(1, `rgba(6,9,34,${velo})`); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; const lat = quieto ? .5 : .5 + .5 * Math.sin(T * 1.5); brillo(cx, cy - L * .35, L * (2.1 + lat * .25 + o * 1.8), (.28 + .12 * lat + o * .4) * (1 - sale)); for (let i = 0; i < 16; i++) { const a = i * 2.4 + T * .1 * (i % 2 ? 1 : -1), d = L * (1.1 + (i * 37 % 10) / 7); brillo(cx + Math.cos(a) * d, cy - L * .3 + Math.sin(a * 1.3) * d * 1.15, 3 + i % 4, velo * (.35 + .6 * Math.pow(.5 + .5 * Math.sin(T * 1.3 + i), 3))); } g.globalCompositeOperation = 'source-over';
    if (sale < 1) { const y = mez(cy, cy - L * .35, o); if (sale <= 0) florGrande(cx, y, L * (1 + (quieto ? 0 : Math.sin(T * 1.5) * .012)) * mez(1, 1.12, o), o + (I.abre ? 0 : (quieto ? 0 : .012 * Math.sin(T * 1.5) + .012)), 1); else for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + sale * (.8 + i * .13), d = L * (.5 + sale * (3 + i % 3)), z = L * (1 + sale * 1.6); g.globalAlpha = 1 - sale; g.save(); g.translate(cx + Math.sin(a) * d, y - Math.cos(a) * d); g.rotate(a + sale * 2); g.scale(Math.cos(sale * 3 + i), 1); g.drawImage(spPet[i % 2], -z * .5, -z * .5, z, z); g.restore(); } }
    if (I.abre && !I.chis && t > .5) { I.chis = 1; estallar(cx, cy - L * .4, quieto ? 0 : 60, 190, 6); }
    if (t > 5) { const f = I.fin; intro = null; f && f(); }
  }

  // ── Renacimiento ──────────────────────────────────────────
  // 0 quietud · 2 caen los pétalos · 8.5 se vuelven luz · 11 escriben su nombre · 18 semilla · 22 cae · 23 brota · 30 fin
  function letras(texto, n) {
    const c = lienzo(W, 200), q = c.getContext('2d', { willReadFrequently: true }); let fs = 150; q.font = `${fs}px "Yuji Syuku",serif`; fs *= Math.min(W * .84, 520) / q.measureText(texto).width; q.font = `${fs}px "Yuji Syuku",serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText(texto, W / 2, 100);
    const d = q.getImageData(0, 0, c.width, 200).data, p = []; for (let y = 0; y < 200; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 140) p.push([x, y]);
    const R = azar(3); for (let i = p.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; }
    const el = [], celda = {}; let min = Math.sqrt(p.length * 4 / n) * .82; for (const k of p) { const a = k[0] / min | 0, b = k[1] / min | 0; let ok = 1; for (let i = -1; i < 2 && ok; i++) for (let j = -1; j < 2; j++) { const z = celda[(a + i) + ',' + (b + j)]; if (z && (z[0] - k[0]) ** 2 + (z[1] - k[1]) ** 2 < min * min) { ok = 0; break; } } if (ok) { celda[a + ',' + b] = k; el.push(k); if (el.length >= n) break; } }
    return el.map(k => [k[0], k[1] - 100 + H * .4]);
  }
  function renacer(op) {
    const n = calidad < .7 ? 330 : 620; est.lluvia = 0; Yuno.fijar('sentado'); Yuno.Y.x = Yuno.Y.casaX; Yuno.Y.dir = Yuno.Y.x > base[0] ? -1 : 1;
    if (quieto) { sec = { t: 0, quieto: 1, ...op, dichos: 0 }; return; }
    const pt = letras('Zoraida', n), ps = pt.map((q, i) => { const o = pos[(i * 7) % pos.length] || [0, -.6], R = Math.random; return { x: base[0] + o[0] * U + (R() - .5) * 22, y: base[1] + o[1] * U + (R() - .5) * 22, sx: base[0] + (o[0] * 1.15 + (R() - .5) * .5) * U, sy: mez(yB - 14, H * .9, Math.pow(R(), 1.2)), n: q, r0: 1.7 + R() * 5.2, d: 1.8 + R() * .9, f: R() * TAU, w: 1 + R() * 2, s: 3.4 + R() * 3.2, k: R() * 3 | 0, a: R() * TAU, h: R() }; });
    sec = { t: 0, ps, ...op, dichos: 0, foco: [base[0], base[1] - U * .7] };
  }
  const TEXTOS = [[.6, 'Es medianoche.'], [4.2, 'Este árbol se despide.'], [8.6, 'Pero nada de lo que fue bonito se pierde.'], [12.6, ''], [18.4, 'Se guarda en una semilla.'], [23.4, 'Y vuelve a empezar, contigo.'], [28.4, '']];
  function dibujarRenacer(dt) {
    const s = sec; s.t += dt; const t = s.t; while (s.dichos < TEXTOS.length && t > TEXTOS[s.dichos][0] * (s.quieto ? .62 : 1)) s.texto(TEXTOS[s.dichos++][1]);
    if (s.quieto) { est.gris = suave((t - 1.5) / 3); est.florD = suave((t - 4) / 3); est.madD = suave((t - 7) / 3); if (t > 11 && !s.sw) { s.sw = 1; Object.assign(est, { tipo: 'nuevo', cuenta: 0, gris: 0, florD: 1, madD: 1 }); rehacerArbol(); } if (s.sw) est.madD = est.florD = 1 - suave((t - 11.5) / 3); if (t > 17) { sec = null; est.florD = est.madD = 0; s.fin(); } return; }
    if (t < 23.5 && !s.sw) { est.noche = suave(t / 3) * .55 * (1 - suave((t - 20) / 4)); est.gris = suave((t - 1) / 6); est.florD = suave((t - 1.8) / 6.2); est.madD = suave((t - 7.6) / 4.6); }
    est.noche = suave(t / 4) * .58 * (1 - suave((t - 24) / 5));
    const cx = base[0], cy = H * .46, sue = base[1] - 3, sem = [cx, t < 21.6 ? cy : mez(cy, sue, Math.pow(lim((t - 21.6) / 1.1), 2))], junta = suave((t - 16.4) / 2.6), lat = Math.pow(Math.max(0, Math.sin((t - 18.6) * 3.6)), 6);
    luz = t < 9 ? [cx, H * .8, .35 * suave((t - 7) / 2), W * .6] : t < 16.4 ? [W / 2, H * .4, .55 * suave((t - 10) / 2), W * .55] : [sem[0], sem[1], (.6 + .5 * junta + lat * .5) * (1 - suave((t - 25) / 4)), W * mez(.55, .36, junta)]; s.foco = t < 9 ? [cx, H * .5] : t < 16 ? [W / 2, H * .38] : sem;
    // el gran suspiro
    for (const p of s.ps) {
      const cae = lim((t - p.r0) / p.d / 1.7), aL = suave((t - 8.3 - p.h * 1.6) / 1.1), sube = suave((t - 9.4 - p.h * 1.7) / 2.1); if (t < p.r0 - .1) continue; let x = mez(p.x, p.sx, cae) + Math.sin(t * p.w + p.f) * 15 * Math.sin(Math.PI * cae), y = mez(p.y, p.sy, Math.pow(cae, 1.5));
      if (sube > 0) { x = mez(x, p.n[0], sube) + Math.sin(sube * Math.PI) * Math.sin(p.f) * 60; y = mez(y, p.n[1], sube); } if (sube >= 1) { x += Math.sin(t * 1.7 + p.f) * .7; y += Math.cos(t * 1.4 + p.f) * .7; }
      const ju = lim((t - 15.9 - p.h * 1.2) / 2.1); if (ju > 0) { const e = ju * ju * (3 - 2 * ju), dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) * (1 - e), a = Math.atan2(dy, dx) + e * e * 5.2; x = cx + Math.cos(a) * r; y = cy + Math.sin(a) * r * mez(1, .8, Math.sin(e * Math.PI)); if (ju >= 1) continue; }
      if (aL < 1) petalo(x, y, p.s, p.a + t * p.w * .6 * (cae < 1 ? 1 : 0), cae < 1 ? t * p.w * 1.7 : 1.1, p.k, lim((t - p.r0) * 4) * (1 - aL)); if (aL > 0) { g.globalCompositeOperation = 'lighter'; const tw = .75 + .25 * Math.sin(t * 5 + p.f); brillo(x, y, mez(8, 5.4, sube) * (1 + ju * .5), aL * tw); g.globalCompositeOperation = 'source-over'; }
    }
    if (junta > 0 && t < 26) { g.globalCompositeOperation = 'lighter'; const ap = 1 - suave((t - 22.9) / 2); brillo(sem[0], sem[1], (34 + 30 * lat) * junta * (t < 22.7 ? 1 : 1.5), junta * ap); brillo(sem[0], sem[1], (95 + 55 * lat) * junta, .55 * junta * ap); g.globalCompositeOperation = 'source-over'; if (t < 22.7) { g.globalAlpha = junta; g.fillStyle = '#7a3b2c'; g.beginPath(); g.ellipse(sem[0], sem[1], 4.2 * junta, 6 * junta, .35, 0, TAU); g.fill(); g.fillStyle = '#ffdf9e'; g.beginPath(); g.ellipse(sem[0] + 1.2, sem[1] - 1.8, 1.2, 2.2, .35, 0, TAU); g.fill(); } }
    if (t > 22.7 && !s.sw) { s.sw = 1; Object.assign(est, { tipo: 'nuevo', cuenta: 0, gris: 0, florD: 1, madD: 1 }); rehacerArbol(); estallar(sem[0], sem[1], 70, 170, 6); ondas.push([cx, yB + 16, T], [cx, yB + 16, T + .45]); if (navigator.vibrate) try { navigator.vibrate(60); } catch { } }
    if (s.sw) { const b = suave((t - 23) / 6); if (b < 1) brote(b); else { est.florD = est.madD = 0; } if (t > 23 && t < 29 && Math.random() < .35) { const a = Math.random() * TAU, r = 60 * (1 - b * .5); chispas.push({ x: cx + Math.cos(a) * r * .5, y: base[1] - Math.random() * U * .4 * b, vx: 0, vy: -26, t: 0, d: 1.3, r: 4 }); } }
    if (t > 30.5) { sec = null; Object.assign(est, { florD: 0, madD: 0, noche: 0 }); luz = [0, 0, 0, 1]; Yuno.fijar('sentado', 5); s.fin(); }
  }
  let geoB = null;
  function brote(b) { // el árbol recién nacido, trazo a trazo
    geoB = geoB || Arbol.calcular(arbolNuevo, 0); const P = geoB.map(p => { if (!p) return null; const ini = p.niv ? .5 : 0, e = lim((b - ini) / (p.niv ? .5 : .85)); if (e <= 0) return null; const k = Math.max(1, e * p.n), n = Math.ceil(k), X = p.X.slice(0, n + 1), Y = p.Y.slice(0, n + 1), f = k - (n - 1); X[n] = mez(X[n - 1], X[n], f); Y[n] = mez(Y[n - 1], Y[n], f); const W_ = X.map((_, i) => p.W[i] * mez(.35, 1, b) * (1 - Math.pow(i / n, 2) * (1 - e) * .9)); return { X, Y, W: W_, n, niv: p.niv }; });
    g.save(); const m = [U * dpr2, base[0] * dpr2, base[1] * dpr2]; Arbol.madera(g, m, P); if (b > .6) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; const h = suave((b - .6) / .4); g.save(); Arbol.hojas(g, m, P, 70 * (1 - h)); g.restore(); } g.restore(); g.setTransform(dpr2, 0, 0, dpr2, 0, 0);
  }

  // ── Un pétalo vuela a su lugar ────────────────────────────
  function plantar(desde, dorado, fin) {
    const i = est.cuenta, P = Arbol.calcular(arbolNuevo, i + 1), p = Arbol.lugar(arbolNuevo, P, i + 1, i); if (dorado) est.dorados.add(i);
    const llegar = () => { est.cuenta = i + 1; rehacerArbol(); fin && fin(); }; if (quieto || !p) return llegar();
    vuelo = { t: 0, a: desde, p, k: dorado ? 3 : 1, xy: desde, llegar, lado: desde[0] < W / 2 ? 1 : -1 };
  }
  function dibujarVuelo(dt) {
    const v = vuelo; v.t += dt / 2.7; const t = lim(v.t), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, q = enPantalla(v.p), u = 1 - e, c1 = [v.a[0] + v.lado * W * .5, v.a[1] + H * .06], c3 = [q[0] - v.lado * W * .42, q[1] - H * .13];
    const x = u * u * u * v.a[0] + 3 * u * u * e * c1[0] + 3 * u * e * e * c3[0] + e * e * e * q[0], y = u * u * u * v.a[1] + 3 * u * u * e * c1[1] + 3 * u * e * e * c3[1] + e * e * e * q[1]; v.xy = [x, y];
    if (Math.random() < .8) chispas.push({ x, y, vx: (Math.random() - .5) * 16, vy: (Math.random() - .5) * 16, t: 0, d: .9, r: 4.5 }); g.globalCompositeOperation = 'lighter'; brillo(x, y, 34, .75); g.globalCompositeOperation = 'source-over'; petalo(x, y, mez(17, 8, e), t * 9, t * 11, v.k, 1);
    if (v.t >= 1) { vuelo = null; estallar(x, y, 26, 75, 5); v.llegar(); }
  }

  // ── Bucle ─────────────────────────────────────────────────
  let lentos = 0, medidos = 0, escrito = null;
  function cuadro(ms) {
    requestAnimationFrame(cuadro); const dr = (ms - ultimo) / 1000; if (quieto && dr < .06) return; ultimo = ms; const dt = Math.min(.05, dr || .016) * (Escena_.velocidad || 1); T += dt; est.pulso = quieto ? 0 : .5 + .5 * Math.sin(T * .4);
    if (!document.hidden && dr < .5 && !Escena_.sinAjuste) { medidos++; if (dr > .041) lentos++; if (medidos >= 90) { if (lentos > 45 && calidad > .5 && !sec && !vuelo && !intro && !Fiesta.show) { calidad = calidad > .9 ? .72 : .5; rehacer(); } medidos = lentos = 0; } }
    g.setTransform(dpr2, 0, 0, dpr2, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    if (!(intro && !intro.abre)) ambiente(dt); if (sec) dibujarRenacer(dt); if (vuelo) dibujarVuelo(dt); Fiesta.encima(X, dt); if (escrito) dibujarEscrito(dt); if (intro) dibujarIntro(dt);
    dibujarGL();
  }
  // Las luciérnagas escriben en el cielo (final del año)
  function escribir(texto, dur = 12) { const n = calidad < .7 ? 260 : 460; escrito = { t: 0, dur, ps: letras(texto, n).map(q => ({ q: [q[0], q[1] + H * .475], o: [Math.random() * W, mez(H * .5, H * .9, Math.random())], h: Math.random(), f: Math.random() * TAU })) }; }
  function dibujarEscrito(dt) { const s = escrito; s.t += dt; g.globalCompositeOperation = 'lighter'; for (const p of s.ps) { const e = quieto ? 1 : suave((s.t - p.h * 1.5) / 2.6), f = 1 - suave((s.t - s.dur - p.h * 1.5) / 2); brillo(mez(p.o[0], p.q[0], e) + Math.sin(T * 1.5 + p.f) * (1 + (1 - f) * 22), mez(p.o[1], p.q[1], e) + Math.cos(T * 1.2 + p.f) * .8 - (1 - f) * 30, 5.6, Math.min(e + .1, f) * (.75 + .25 * Math.sin(T * 4 + p.f))); } g.globalCompositeOperation = 'source-over'; if (s.t > s.dur + 4) escrito = null; }

  // Lo que la fiesta necesita de la escena
  const X = {
    get g() { return g; }, get W() { return W; }, get H() { return H; }, get yF() { return yF; }, get yB() { return yB; }, get T() { return T; }, get mascara() { return mascara; }, quieto, est, brillo, estallar,
    halo(x, y, r, c, a) { if (a <= .01) return; const z = g.createRadialGradient(x, y, 0, x, y, r); z.addColorStop(0, `rgba(${c},.55)`); z.addColorStop(.5, `rgba(${c},.16)`); z.addColorStop(1, `rgba(${c},0)`); g.globalAlpha = a; g.fillStyle = z; g.fillRect(x - r, y - r, r * 2, r * 2); },
    letras, calidad: () => calidad,
    luz(...a) { luz = a; }, mimar: () => Escena_.mimar(), chispa(x, y) { chispas.push({ x, y, vx: (Math.random() - .5) * 26, vy: (Math.random() - .5) * 26, t: 0, d: 1, r: 5 }); },
    sitio() { const x = W > H ? base[0] - U * .22 : mez(Escena_.farol[0], base[0], .52); return [x, Escena_.arriba(x) + 11, Yuno.Y.k0]; }
  };
  const Escena_ = {
    quieto, est,
    iniciar(a, b) {
      cgl = a; c2 = b; g = c2.getContext('2d'); medir(); preparar(); iniciarGL(); arbolViejo = Arbol.crear(23, true); arbolNuevo = Arbol.crear(11); rehacer();
      cgl.addEventListener('webglcontextlost', e => e.preventDefault()); cgl.addEventListener('webglcontextrestored', () => { iniciarGL(); rehacer(); });
      let r, aw = innerWidth, ah = innerHeight; addEventListener('resize', () => { clearTimeout(r); r = setTimeout(() => { if (Math.abs(innerWidth - aw) > 2 || Math.abs(innerHeight - ah) > 60) { aw = innerWidth; ah = innerHeight; rehacer(); } }, 250); }); requestAnimationFrame(cuadro);
    },
    poner(e) { Object.assign(est, { florD: 0, madD: 0, gris: 0, noche: 0, lluvia: 0 }, e); luz = [0, 0, 0, 1]; sec = vuelo = escrito = null; Fiesta.quitar(); rehacerArbol(); pet.forEach(p => nacer(p, true)); },
    capullo(fin) { intro = { t: 0, abre: false, fin }; }, abrirCapullo() { if (intro) intro.abre = true; }, quitarCapullo() { intro = null; },
    renacer, plantar, escribir, ocupada: () => !!(sec || vuelo || intro || Fiesta.show),
    fiesta(op) { Yuno.fijar('sentado'); Yuno.Y.x = Yuno.Y.casaX; Yuno.Y.dir = Yuno.Y.x > base[0] ? -1 : 1; Fiesta.empezar(X, op); }, soplar: () => Fiesta.soplar(X), fuego: (x, y) => Fiesta.tocarCielo(X, x, y),
    onda(x, y) { if (y > yF) { ondas.push([x, y, T]); return true; } },
    irYuno(x, y) { if (sec) return false; const l = Yuno.Y.lim; if (y > yB - 46 && y < yB + 17 && x > l[0] - 30 && x < l[1] + 34) { Yuno.ir(x); return true; } if (y > yF) Yuno.alAgua(x, y); return false; },
    mimar() { Yuno.mimar(); for (let i = 0; i < 6; i++) corazones.push({ x: Yuno.Y.x + (Math.random() - .5) * 30, y: Yuno.Y.y - 58 * Yuno.Y.k - Math.random() * 16, t: -i * .12, f: Math.random() * 6, s: 3.5 + Math.random() * 3 }); },
    // Qué hay bajo el dedo
    tocar(x, y) {
      const c = dondeCapullo(); if (c && Math.hypot(x - c[0], y - c[1]) < 30) return { tipo: 'capullo' };
      if (Yuno.toca(x, y)) return { tipo: 'yuno' }; if (Yuno.tocaBola(x, y)) return { tipo: 'pelota' }; if (Fiesta.toca(x, y)) return { tipo: est.regalo ? 'regalo' : 'pastel' }; if (est.tipo !== 'nuevo') return { tipo: 'nada' };
      let m = 26, i = -1; pos.forEach((p, k) => { if (!p) return; const q = enPantalla(p), d = Math.hypot(q[0] - x, q[1] - y); if (d < m) { m = d; i = k; } }); return i >= 0 ? { tipo: 'flor', i } : { tipo: y > yF ? 'agua' : est.fiesta ? 'cielo' : 'nada' };
    },
    donde: i => pos[i] && enPantalla(pos[i]), dondeCapullo, dondeYuno: () => [Yuno.Y.x, Yuno.Y.y - 104 * Yuno.Y.k], calidad: () => ({ calidad, gl: !!gl }),
    _t: () => sec && sec.t, _salta(t) { if (sec) sec.t = t; }
  };
  return Escena_;
})();
