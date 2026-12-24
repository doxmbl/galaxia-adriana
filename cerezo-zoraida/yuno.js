// Yuno. Mira al árbol, persigue pétalos, duerme, pasea y se deja querer.
window.Yuno = (() => {
  const { lim, suave, mez } = Arbol, TAU = Math.PI * 2;
  const PELOS = {
    // El de la foto: atigrado dorado, mancha oscura en su lado derecho, hocico blanco, ojos verdes y ropa naranja
    yuno: { a: '#cf9556', b: '#8d5526', c: '#fff6ec', o: '#6fae98', n: '#d98479', r: 1, y: 1, d: '#40302d', d2: '#6b4c3a', cl: '#f0cf9c' },
    naranja: { a: '#e8964a', b: '#c56a2c', c: '#fff1df', o: '#7fb069', n: '#d9778a', r: 1 },
    negro: { a: '#33304a', b: '#1f1c32', c: '#4a4566', o: '#f2c14e', n: '#6d5a78', r: 0 },
    blanco: { a: '#f7f1f3', b: '#d9cedd', c: '#ffffff', o: '#6fb7d6', n: '#e58fa3', r: 0 },
    gris: { a: '#9b9db8', b: '#6f7090', c: '#ecebf4', o: '#e5b94e', n: '#c98a9c', r: 1 },
    calico: { a: '#fbf4f1', b: '#dcd0d8', c: '#ffffff', o: '#8dbb6d', n: '#e58fa3', r: 0, m: ['#e0883e', '#3a2f40'] },
    siames: { a: '#ecdccb', b: '#6a4c4a', c: '#f7ede0', o: '#6db5e8', n: '#7d5a5c', r: 0, s: 1 }
  };
  let P = PELOS.yuno;
  const Y = { x: 0, y: 0, k: 1, dir: -1, pose: 'sentado', t: 0, dur: 6, mira: 0, miraY: 0, parp: 0, prox: 2, pata: 0, cariño: 0, nivel: 0, casaX: 0, destino: 0, mezcla: 1, antes: 'sentado', visible: 1 };
  function rel(g, f) { g.fillStyle = f; g.fill(); }
  function cola(g, x0, y0, pts, w, col, punta) { // trazo que se afina
    const N = 18; let px = x0, py = y0; g.lineCap = 'round';
    for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t, x = u * u * u * x0 + 3 * u * u * t * pts[0] + 3 * u * t * t * pts[2] + t * t * t * pts[4], y = u * u * u * y0 + 3 * u * u * t * pts[1] + 3 * u * t * t * pts[3] + t * t * t * pts[5]; g.strokeStyle = t > .78 ? punta : (P.r && i % 4 < (P.y ? 2 : 1) ? (P.y ? P.d2 : P.b) : col); g.lineWidth = w * (1 - .35 * t); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y; }
  }
  function cabeza(g, x, y, giro, op) {
    const { t, ojos = 1, mx = 0, my = 0 } = op; g.save(); g.translate(x, y); g.rotate(giro);
    const oi = Math.sin(t * 1.3) > .97 ? Math.sin(t * 40) * .18 : 0, orej = P.s ? P.b : P.a, lado = Y.dir === 1 ? 1 : -1; // la mancha siempre queda en el mismo lado de Yuno
    for (const s of [-1, 1]) { g.save(); g.translate(s * 10.5, -10); g.rotate(s * .22 + (s > 0 ? oi : 0)); g.beginPath(); g.moveTo(-7.5, 4); g.quadraticCurveTo(-3.5, -9, s * 1.5, -14.5); g.quadraticCurveTo(5, -8, 7.5, 4); g.closePath(); rel(g, P.y ? (s === lado ? P.d : '#c5803f') : P.m && s < 0 ? P.m[0] : orej); g.beginPath(); g.moveTo(-3.8, 3); g.quadraticCurveTo(-1.6, -5, s * .8, -9); g.quadraticCurveTo(2.6, -4, 3.8, 3); g.closePath(); rel(g, P.n); g.restore(); }
    g.beginPath(); g.moveTo(0, -15); g.bezierCurveTo(13, -16, 20, -7, 19, 2); g.bezierCurveTo(18, 11, 9, 14.5, 0, 14.5); g.bezierCurveTo(-9, 14.5, -18, 11, -19, 2); g.bezierCurveTo(-20, -7, -13, -16, 0, -15); g.closePath(); rel(g, P.a);
    g.save(); g.clip();
    if (P.m) { g.beginPath(); g.ellipse(-13, -9, 13, 10, .4, 0, TAU); rel(g, P.m[0]); g.beginPath(); g.ellipse(15, -10, 9, 9, -.3, 0, TAU); rel(g, P.m[1]); }
    if (P.y) {
      const L = lado, trazo = (c, w, l) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (const q of l) { g.beginPath(); g.moveTo(q[0] * L, q[1]); g.quadraticCurveTo(q[2] * L, q[3], q[4] * L, q[5]); g.stroke(); } };
      g.beginPath(); g.ellipse(mx * 1.1, 1, 5.4, 9, 0, 0, TAU); rel(g, '#d9a263');
      g.fillStyle = P.d; g.beginPath(); g.moveTo(22 * L, -20); g.lineTo(5.5 * L, -17); g.quadraticCurveTo(7 * L, -9, 4.6 * L, -4.5); g.quadraticCurveTo(8 * L, 3, 12 * L, 4.5); g.quadraticCurveTo(16 * L, 9, 23 * L, 9); g.closePath(); g.fill();
      trazo('#a8703d', 1.5, [[9, -14, 10, -11, 9, -8], [15, -9, 17, -7, 19, -7], [13, 2.5, 17, 4, 20, 3]]);
      trazo(P.b, 1.9, [[2.6, -16, 2.4, -12, 1.8, -8.5], [-2.2, -16, -2, -12, -1.5, -8.5], [-6.8, -15.5, -6.2, -12, -5.2, -9.4], [-11.5, -13, -10.5, -10.6, -9, -9]]);
      trazo(P.b, 1.7, [[-20, -4, -16.5, -4, -13.8, -2.4], [-20, 1, -16, .8, -13, 2.6], [-19, 6, -15.5, 5, -12.4, 6.4]]);
      for (const e of [-1, 1]) { g.beginPath(); g.ellipse(e * 7.4 + mx * 1.4, -.2 + my, 5.6, 5.5, e * .16, 0, TAU); rel(g, e === L ? '#a98258' : P.cl); }
    } else if (P.r) { g.strokeStyle = P.b; g.lineWidth = 2.1; g.lineCap = 'round'; for (const a of [-5, 0, 5]) { g.beginPath(); g.moveTo(a + mx, -16); g.lineTo(a * .8 + mx, -9 + Math.abs(a) * .2); g.stroke(); } for (const s of [-1, 1]) for (const b of [1, 5]) { g.beginPath(); g.moveTo(s * 20, b); g.lineTo(s * 14, b + .6); g.stroke(); } }
    if (P.s) { g.beginPath(); g.ellipse(mx, 3 + my, 11, 11, 0, 0, TAU); g.globalAlpha = .75; rel(g, P.b); g.globalAlpha = 1; }
    g.beginPath(); if (P.y) { const q = mx * 1.3, w = 9 + my * .6; g.moveTo(q, w - 6.4); g.bezierCurveTo(q + 5, w - 4.6, q + 11.5, w - 3, q + 11, w + 3); g.bezierCurveTo(q + 8, w + 9, q - 8, w + 9, q - 11, w + 3); g.bezierCurveTo(q - 11.5, w - 3, q - 5, w - 4.6, q, w - 6.4); } else g.ellipse(mx * 1.3, 8 + my * .6, 9.2, 6.8, 0, 0, TAU); if (!P.s) rel(g, P.c); g.restore();
    const ex = 7.4;
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * ex + mx * 1.4, -.5 + my);
      if (ojos < .25) { g.strokeStyle = '#2a1626'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.arc(0, op.feliz ? 2 : -1.4, 3.6, op.feliz ? Math.PI * 1.12 : Math.PI * .12, op.feliz ? Math.PI * 1.88 : Math.PI * .88); g.stroke(); }
      else { g.beginPath(); g.ellipse(0, 0, 4.1, 4.5 * ojos, 0, 0, TAU); rel(g, '#1f1226'); g.beginPath(); g.ellipse(0, 0, 3.4, 3.8 * ojos, 0, 0, TAU); rel(g, P.o); g.beginPath(); g.ellipse(mx * .25, my * .2, 2.1, 3.3 * ojos, 0, 0, TAU); rel(g, '#150a1c'); g.beginPath(); g.arc(1.1, -1.5 * ojos, 1, 0, TAU); rel(g, '#fff'); if (P.y) { g.strokeStyle = '#2a1a1c'; g.lineWidth = 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 4.7, -3 * ojos); g.quadraticCurveTo(s * .4, -6 * ojos, -s * 4.3, -1.7 * ojos); g.stroke(); } }
      g.restore();
    }
    const nx = mx * 1.7, ny = 5 + my; g.beginPath(); g.moveTo(nx - 1.9, ny - 1); g.quadraticCurveTo(nx, ny - 1.8, nx + 1.9, ny - 1); g.quadraticCurveTo(nx + .6, ny + 1.2, nx, ny + 1.4); g.quadraticCurveTo(nx - .6, ny + 1.2, nx - 1.9, ny - 1); rel(g, P.n);
    g.strokeStyle = '#4a2838'; g.lineWidth = .9; g.lineCap = 'round'; g.beginPath(); g.moveTo(nx, ny + 1.4); g.quadraticCurveTo(nx - .4, ny + 4, nx - 3.4, ny + 3.3); g.moveTo(nx, ny + 1.4); g.quadraticCurveTo(nx + .4, ny + 4, nx + 3.4, ny + 3.3); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.72)'; g.lineWidth = .6; for (const s of [-1, 1]) for (const a of [-.16, .06, .26]) { g.beginPath(); g.moveTo(nx + s * 6, ny + 1.4); g.quadraticCurveTo(nx + s * 14, ny + a * 14, nx + s * 23, ny + a * 26); g.stroke(); }
    const sp = Arbol.sprites();
    if (Y.nivel >= 300) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .36; g.drawImage(i % 2 ? sp.grande[3] : sp.grande[4], Math.cos(a) * 16 - 4.5, Math.sin(a) * 16 - 4, 9, 9); }
    else if (Y.nivel >= 30) g.drawImage(sp.grande[4], -6, -21, 10, 10);
    g.restore();
  }
  function collar(g, x, y, r, a) { g.save(); g.translate(x, y); g.rotate(a); if (P.y) { g.fillStyle = '#f2703a'; g.beginPath(); g.moveTo(-r - 1.5, -2.5); g.quadraticCurveTo(0, r * .62, r + 1.5, -2.5); g.quadraticCurveTo(r + 3.4, 2.4, r * .72, r * .62); g.quadraticCurveTo(r * .2, r * 1.0, -r * .16, r * 1.62); g.quadraticCurveTo(-r * .62, r * .95, -r * .95, r * .52); g.quadraticCurveTo(-r - 3, 2, -r - 1.5, -2.5); g.fill(); g.strokeStyle = '#c9502a'; g.lineWidth = 1; g.beginPath(); g.moveTo(-r - .5, .4); g.quadraticCurveTo(0, r * .82, r + .5, .4); g.stroke(); if (Y.nivel >= 100) { g.beginPath(); g.arc(-1, r * .62 + 2, 3, 0, TAU); rel(g, '#ffd35e'); g.beginPath(); g.arc(-1.8, r * .62 + 1.2, .9, 0, TAU); rel(g, '#fff7d0'); } g.restore(); return; } g.strokeStyle = '#c8373a'; g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 0, r, r * .42, 0, .25, Math.PI - .25); g.stroke(); if (Y.nivel >= 100) { g.beginPath(); g.arc(0, r * .42 + 2.4, 3, 0, TAU); rel(g, '#f2c14e'); g.beginPath(); g.arc(-.8, r * .42 + 1.6, .9, 0, TAU); rel(g, '#fff4c4'); } g.restore(); }
  function rayas(g, L) { if (!P.r) return; g.strokeStyle = P.b; g.lineWidth = 2.6; g.lineCap = 'round'; for (const l of L) { g.beginPath(); g.moveTo(l[0], l[1]); g.quadraticCurveTo(l[2], l[3], l[4], l[5]); g.stroke(); } }
  // Todas las poses miran a la izquierda; dir = 1 las voltea.
  const POSES = {
    sentado(g, o) {
      const t = o.t, br = Math.sin(t * 1.7) * .6, s = Math.sin(t * .9);
      cola(g, 27, -5, [46, 2, 52 + s * 5, -14, 40 + s * 9, -30 - s * 3], 8.6, P.s ? P.b : P.a, P.s ? P.b : P.y ? P.d : P.r ? P.c : P.m ? P.m[1] : P.a);
      g.beginPath(); g.moveTo(-17, 0); g.bezierCurveTo(-23, -18, -24 - br * .5, -34, -17, -50); g.bezierCurveTo(-8, -62, 10, -60, 15, -48); g.bezierCurveTo(24, -36, 34, -26, 33, -9); g.bezierCurveTo(33, -2, 29, 0, 24, 0); g.closePath(); rel(g, P.a);
      g.save(); g.clip(); g.beginPath(); g.ellipse(-20, -27, 11 + br, 24, .08, 0, TAU); rel(g, P.c); if (P.m) { g.beginPath(); g.ellipse(22, -34, 13, 15, .4, 0, TAU); rel(g, P.m[0]); g.beginPath(); g.ellipse(30, -8, 12, 11, 0, 0, TAU); rel(g, P.m[1]); }
      if (P.y) { for (const m of [[25, -31, 11, 9, .7], [31, -7, 9, 8, 0]]) { g.beginPath(); g.ellipse(...m, 0, TAU); rel(g, P.d); } } rayas(g, [[14, -50, 9, -44, 7, -36], [22, -40, 15, -36, 12, -27], [30, -28, 22, -26, 19, -18]]); g.restore();
      g.beginPath(); g.ellipse(17, -14, 15.5, 14.5, -.25, 0, TAU); rel(g, P.m ? P.a : P.a); g.strokeStyle = P.b; g.globalAlpha = .6; g.lineWidth = 1.2; g.beginPath(); g.arc(17, -13, 14.5, 2.6, 4.7); g.stroke(); g.globalAlpha = 1;
      rayas(g, [[25, -24, 20, -20, 19, -14], [31, -15, 25, -13, 23, -8]]);
      g.beginPath(); g.ellipse(10, -3.2, 11, 3.8, 0, 0, TAU); rel(g, P.s ? P.b : P.c);
      const col = P.s ? P.b : P.c, pata = o.pata || 0; // la pata que juega
      g.lineCap = 'round'; g.lineWidth = 8.4; g.strokeStyle = P.a; g.beginPath(); g.moveTo(-8, -26); g.lineTo(-8, -5); g.stroke(); g.beginPath(); g.ellipse(-10, -3.4, 6.2, 3.8, 0, 0, TAU); rel(g, col);
      const a = mez(0, 2.25, pata), px = -16, py = -28, hx = px - Math.sin(a) * 24, hy = py + Math.cos(a) * 23; g.strokeStyle = pata > .05 ? P.a : P.a; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px - 9 * pata, py + 13 * (1 - pata), hx, hy); g.stroke(); g.beginPath(); g.ellipse(hx - 1.5, hy + (pata > .05 ? 0 : 1.5), 6, 4.6, -a * .6, 0, TAU); rel(g, col);
      collar(g, -9, -49, 13, -.08); cabeza(g, -11 + o.mx * .3, -66 + br * .4 + o.my * .25, -.05 + o.my * -.02 + o.giro, o);
    },
    dormido(g, o) {
      const br = Math.sin(o.t * 1.15) * 1.3;
      g.beginPath(); g.moveTo(-32, 0); g.bezierCurveTo(-40, -16, -20, -31 - br, 4, -31 - br); g.bezierCurveTo(29, -31 - br, 41, -13, 34, 0); g.closePath(); rel(g, P.a);
      g.save(); g.clip(); if (P.m) { g.beginPath(); g.ellipse(17, -25, 17, 11, .2, 0, TAU); rel(g, P.m[0]); g.beginPath(); g.ellipse(-3, -30, 10, 7, 0, 0, TAU); rel(g, P.m[1]); } if (P.y) { for (const m of [[-4, -29, 9, 8, .1], [25, -20, 12, 10, .5]]) { g.beginPath(); g.ellipse(...m, 0, TAU); rel(g, P.d); } } rayas(g, [[0, -31 - br, 2, -24, 0, -17], [11, -30 - br, 13, -23, 11, -16], [22, -26 - br, 23, -20, 20, -13], [31, -18, 30, -13, 26, -9]]); g.restore();
      cola(g, 33, -4, [30, 5, 2, 5, -16, -2], 9, P.s ? P.b : P.a, P.y ? P.d : P.r ? P.c : P.a);
      g.save(); g.translate(0, br * .25); cabeza(g, -21, -13, -.14, { ...o, ojos: 0, mx: 0, my: 1.5, feliz: 0 }); g.restore();
    },
    camina(g, o) {
      const f = o.t * (Y.prisa ? 14 : 7.5), b = Math.sin(f * 2) * .9, s = Math.sin(o.t * 2.4);
      const pata = (x, fa, col) => { const a = Math.sin(f + fa) * .5, l = Math.max(0, Math.cos(f + fa)) * 4, kx = x + Math.sin(a) * -11, ky = -15; g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = 7.4; g.beginPath(); g.moveTo(x, -27); g.quadraticCurveTo(kx + 2, ky - 2, x - Math.sin(a) * 21, -3 - l); g.stroke(); g.beginPath(); g.ellipse(x - Math.sin(a) * 21 - 2, -2.6 - l, 5, 3, 0, 0, TAU); rel(g, P.s ? P.b : P.c); };
      pata(-17, 1.9, P.b); pata(21, 5.2, P.b);
      cola(g, 29, -36 + b, [44, -40, 40 + s * 5, -62, 47 + s * 8, -76], 7.6, P.s ? P.b : P.a, P.y ? P.d : P.r ? P.c : P.s ? P.b : P.a);
      g.beginPath(); g.moveTo(-27, -34 + b); g.bezierCurveTo(-27, -50 + b, 0, -47 + b, 14, -48 + b); g.bezierCurveTo(29, -49 + b, 35, -38 + b, 31, -27 + b); g.bezierCurveTo(26, -17 + b, 6, -20 + b, -8, -19 + b); g.bezierCurveTo(-20, -18 + b, -27, -23 + b, -27, -34 + b); g.closePath(); rel(g, P.a);
      g.save(); g.clip(); g.beginPath(); g.ellipse(-24, -26 + b, 11, 11, 0, 0, TAU); rel(g, P.c); if (P.m) { g.beginPath(); g.ellipse(20, -44 + b, 15, 11, 0, 0, TAU); rel(g, P.m[0]); } if (P.y) { for (const m of [[17, -45, 13, 10, .1]]) { g.beginPath(); g.ellipse(...m, 0, TAU); rel(g, P.d); } } if (P.y) { g.beginPath(); g.ellipse(0, -17 + b, 24, 7, 0, 0, TAU); rel(g, P.c); } rayas(g, [[-6, -48, -4, -42, -6, -35], [4, -49, 6, -42, 4, -35], [14, -49, 16, -42, 14, -35], [24, -47, 25, -41, 22, -35]]); g.restore();
      pata(-13, 5, P.a); pata(24, 2.1, P.a);
      collar(g, -25, -40 + b, 10, .5); cabeza(g, -33, -53 + b * 1.3, 0, o);
    },
    estira(g, o) {
      const e = o.e, s = Math.sin(o.t * 3) * 3, y = e * 17;
      cola(g, 29, -38, [42, -46, 38 + s, -64, 44 + s, -78], 7.6, P.s ? P.b : P.a, P.y ? P.d : P.r ? P.c : P.a);
      g.lineCap = 'round'; g.lineWidth = 7.8; g.strokeStyle = P.b; g.beginPath(); g.moveTo(26, -28); g.lineTo(29, -4); g.stroke(); g.strokeStyle = P.a; g.beginPath(); g.moveTo(21, -28); g.lineTo(22, -4); g.stroke();
      for (const x of [22, 29]) { g.beginPath(); g.ellipse(x - 2, -2.6, 5.4, 3, 0, 0, TAU); rel(g, P.s ? P.b : P.c); }
      g.beginPath(); g.moveTo(-28, -24 + y * .8); g.bezierCurveTo(-24, -44 + y, 2, -44 + y * .5, 16, -48); g.bezierCurveTo(31, -50, 36, -38, 31, -27); g.bezierCurveTo(24, -18, 4, -16 + y * .4, -10, -13 + y * .5); g.bezierCurveTo(-24, -10 + y * .4, -30, -14 + y * .6, -28, -24 + y * .8); g.closePath(); rel(g, P.a);
      g.save(); g.clip(); if (P.m) { g.beginPath(); g.ellipse(20, -44, 15, 11, 0, 0, TAU); rel(g, P.m[0]); } if (P.y) { for (const m of [[19, -45, 12, 9, 0]]) { g.beginPath(); g.ellipse(...m, 0, TAU); rel(g, P.d); } } rayas(g, [[2, -44, 5, -37, 3, -30], [13, -48, 15, -41, 13, -34], [24, -48, 25, -41, 22, -35]]); g.restore();
      g.strokeStyle = P.a; for (const d of [0, 5]) { g.beginPath(); g.moveTo(-18 + d, -20 + y * .7); g.quadraticCurveTo(-26 - e * 8 + d, -10 + y * .3, -20 - e * 24 + d, -4); g.stroke(); g.beginPath(); g.ellipse(-23 - e * 24 + d, -3, 5.6, 3.4, 0, 0, TAU); rel(g, P.s ? P.b : P.c); }
      cabeza(g, -31 - e * 3, -38 + y, .1 * e, { ...o, ojos: 0, feliz: 1 });
    }
  };
  // Rodar: hecho bolita, y luego panza arriba con las patas al aire
  POSES.rueda = (g, o) => {
    const e = suave(o.f), a = -TAU * e; g.save(); g.translate(0, -25 - Math.sin(e * Math.PI) * 4); g.rotate(a);
    cola(g, 20, 12, [34, 4, 26, -26, 2, -27], 8.6, P.s ? P.b : P.a, P.y ? P.d : P.r ? P.c : P.a);
    g.beginPath(); g.ellipse(2, 0, 27, 25, 0, 0, TAU); rel(g, P.a); g.save(); g.clip();
    if (P.y) for (const m of [[20, -10, 11, 9, .7], [6, 22, 12, 7, 0]]) { g.beginPath(); g.ellipse(...m, 0, TAU); rel(g, P.d); } if (P.m) { g.beginPath(); g.ellipse(18, -10, 13, 11, .4, 0, TAU); rel(g, P.m[0]); }
    rayas(g, [[8, -25, 9, -18, 5, -11], [27, 2, 20, 3, 15, 7], [20, 18, 15, 14, 12, 16]]); g.beginPath(); g.ellipse(-8, 9, 14, 12, .5, 0, TAU); rel(g, P.c); g.restore();
    g.lineCap = 'round'; g.lineWidth = 8; for (const q of [[-2, 16, -13, 15], [8, 12, -4, 7]]) { g.strokeStyle = P.a; g.beginPath(); g.moveTo(q[0] + 6, q[1]); g.lineTo(q[2], q[3]); g.stroke(); g.beginPath(); g.ellipse(q[2] - 2, q[3], 5.4, 4.4, 0, 0, TAU); rel(g, P.s ? P.b : P.c); }
    cabeza(g, -14, -8, -.25, { ...o, ojos: 0, feliz: 1, mx: 0, my: 0 }); g.restore();
  };
  POSES.panza = (g, o) => {
    const v = Math.sin(o.t * 4.2), u = Math.sin(o.t * 4.2 + 1.4), m = Math.sin(o.t * 2.1) * .07; g.save(); g.rotate(m * .5);
    cola(g, 32, -7, [46, 2, 56, -4 + v * 3, 60, -14 + v * 6], 8.4, P.s ? P.b : P.a, P.y ? P.d : P.r ? P.c : P.a);
    const pata = (x, y, a, l, atras) => { const X = x + Math.sin(a) * l, Y1 = y - Math.cos(a) * l; g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = atras ? P.b : P.a; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y1); g.stroke(); g.beginPath(); g.ellipse(X + Math.sin(a) * 2, Y1 - 1, 5, 5.6, a, 0, TAU); rel(g, P.s ? P.b : P.c); };
    pata(-3, -22, .1 + u * .22, 17, 1); pata(27, -20, .35 - u * .2, 18, 1);
    g.beginPath(); g.moveTo(-26, -10); g.bezierCurveTo(-24, -31, 6, -31, 24, -28); g.bezierCurveTo(39, -26, 42, -6, 32, -1); g.bezierCurveTo(16, 2, -14, 2, -22, -1); g.quadraticCurveTo(-27, -4, -26, -10); g.closePath(); rel(g, P.a);
    g.save(); g.clip(); if (P.y) for (const q of [[30, -6, 11, 8, 0], [2, -1, 12, 6, 0]]) { g.beginPath(); g.ellipse(...q, 0, TAU); rel(g, P.d); } rayas(g, [[-12, 1, -13, -5, -11, -10], [17, 1, 18, -5, 16, -10]]); g.beginPath(); g.ellipse(3, -26, 25, 11, .03, 0, TAU); rel(g, P.c); g.restore();
    pata(-12, -23, -.35 + v * .25, 17); pata(18, -22, .05 - v * .22, 18);
    cabeza(g, -31, -15 + v * .5, -.95 + m, { ...o, ojos: 0, feliz: 1, mx: 0, my: 0 }); g.restore();
  };
  function rodar() { const h = Y.lim || [Y.x, Y.x], paso = 62 * Y.k, der = h[1] - Y.x, izq = Y.x - h[0]; Y.dir = Y.dir < 0 ? (izq > paso * .8 ? -1 : 1) : (der > paso * .8 ? 1 : -1); Y.desde = Y.x; Y.destino = lim(Y.x + Y.dir * paso, h[0], h[1]); cambiar('rueda', 1.5); }
  function caminar(x) { Y.destino = lim(x, ...Y.lim); if (Math.abs(Y.destino - Y.x) < 8) return false; Y.dir = Y.destino > Y.x ? 1 : -1; cambiar('camina', 99); return true; }
  function cambiar(p, d) { if (Y.pose !== p) { Y.antes = Y.pose; Y.mezcla = 0; Y.pose = p; } Y.t = 0; Y.dur = d; }
  function decidir() {
    const r = Math.random();
    if (Y.pose === 'dormido') return cambiar('estira', 2.6);
    if (Y.pose === 'estira') return cambiar('sentado', 7 + r * 6);
    if (Y.pose === 'rueda') return cambiar('panza', 2.6 + r * 2.5);
    if (Y.pose === 'panza') return Math.random() < .3 ? rodar() : cambiar('estira', 2.4);
    if (r < .16) return cambiar('dormido', 12 + Math.random() * 10);
    if (r < .5 && caminar(mez(Y.lim[0], Y.lim[1], Math.random()))) return;
    if (r < .76) return rodar();
    if (r < .84) return cambiar('estira', 2.6);
    cambiar('sentado', 4 + Math.random() * 6); Y.jugar = Math.random() < .6 ? 1.2 : 0; if (Math.random() < .4) Y.dir = Y.x > Y.arbolX ? -1 : 1;
  }
  return {
    Y,
    color(c) { P = PELOS[c] || PELOS.yuno; },
    situar(x, suelo, k, lim_, arbolX) { Object.assign(Y, { x, y: suelo(x), suelo, k, casaX: x, lim: lim_, arbolX }); Y.dir = x > arbolX ? -1 : 1; },
    fijar(p, d = 9999) { cambiar(p, d); },
    ir(x) { Y.prisa = 1; if (!caminar(x)) Y.prisa = 0; },
    mimar() { Y.cariño = 3.2; if (Y.pose === 'dormido') cambiar('estira', 2.4); else if (Y.pose !== 'rueda') rodar(); },
    toca(x, y) { return Y.visible > .5 && Math.abs(x - Y.x) < 46 * Y.k && y < Y.y + 14 && y > Y.y - 96 * Y.k; },
    paso(dt, quieto) {
      Y.t += dt; Y.mezcla = Math.min(1, Y.mezcla + dt * 4.5); Y.cariño = Math.max(0, Y.cariño - dt); if (quieto) return;
      if (Y.pose === 'camina') { const v = (Y.prisa ? 78 : 34) * Y.k * dt; if (Math.abs(Y.destino - Y.x) <= v) { Y.x = Y.destino; Y.prisa = 0; cambiar('sentado', 5 + Math.random() * 6); Y.dir = Y.x > Y.arbolX ? -1 : 1; } else Y.x += Math.sign(Y.destino - Y.x) * v; }
      else if (Y.pose === 'rueda') { Y.x = mez(Y.desde, Y.destino, suave(Y.t / Y.dur)); if (Y.t >= Y.dur) decidir(); }
      else if (Y.t > Y.dur) decidir();
      if (Y.suelo) Y.y = Y.suelo(Y.x);
      Y.prox -= dt; if (Y.prox < 0) { Y.parp = .22; Y.prox = 2 + Math.random() * 4; } Y.parp = Math.max(0, Y.parp - dt);
    },
    // foco: punto que le interesa (un pétalo, una luciérnaga, la semilla)
    pintar(g, t, foco, quieto) {
      if (Y.visible <= 0) return; let mx = 0, my = 0;
      if (foco && Y.pose !== 'dormido') { const a = Math.atan2(foco[1] - (Y.y - 66 * Y.k), (foco[0] - Y.x) * -Y.dir); my = Math.sin(a) * 2.6; mx = ((foco[0] - Y.x) * -Y.dir > 0 ? -1 : 1) * Math.abs(Math.cos(a)) * 3; }
      Y.mira = mez(Y.mira, mx, .06); Y.miraY = mez(Y.miraY, my, .06);
      const ojos = Y.cariño > 0 ? 0 : Y.parp > 0 ? Math.abs(Y.parp - .11) / .11 : 1;
      let pata = 0; if (Y.pose === 'sentado' && Y.jugar && Y.t > 1.5 && Y.t < 4.2 && !quieto) pata = suave((Y.t - 1.5) / .4) * (1 - suave((Y.t - 3.7) / .5)) * (.8 + .2 * Math.sin(Y.t * 13));
      const o = { f: lim(Y.t / Y.dur), t: quieto ? 1 : t, ojos, feliz: Y.cariño > 0, mx: Y.mira, my: Y.miraY, giro: Y.cariño > 0 ? Math.sin(t * 5) * .06 : 0, pata, e: Y.pose === 'estira' ? Math.sin(Math.PI * lim(Y.t / 2.4)) : 0, luz: -Y.dir };
      // sombra
      g.save(); g.globalAlpha = .4 * Y.visible; g.fillStyle = '#0b0a22'; g.beginPath(); g.ellipse(Y.x, Y.y + 1, 40 * Y.k, 5 * Y.k, 0, 0, TAU); g.fill(); g.restore();
      const uno = (p, a) => { if (a <= 0) return; g.save(); g.globalAlpha = a * Y.visible; g.translate(Y.x, Y.y); g.scale(-Y.dir * Y.k, Y.k); POSES[p](g, o); g.restore(); };
      if (Y.mezcla < 1) uno(Y.antes, 1 - Y.mezcla); uno(Y.pose, Y.mezcla < 1 ? Math.min(1, Y.mezcla * 1.6) : 1);
      if (Y.pose === 'dormido' && !quieto) { g.fillStyle = '#e8ddf4'; g.textAlign = 'center'; for (let i = 0; i < 2; i++) { const f = (t * .32 + i * .5) % 1; g.globalAlpha = Math.sin(f * Math.PI) * .75; g.font = `${(9 + f * 7) * Y.k * 1.3}px "Yuji Syuku",serif`; g.fillText('z', Y.x + Y.dir * (26 + f * 14) * Y.k, Y.y - (32 + f * 34) * Y.k); } g.globalAlpha = 1; }
    }
  };
})();
