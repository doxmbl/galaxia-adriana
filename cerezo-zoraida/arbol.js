// El cerezo: un esqueleto dibujado a mano que crece con cada pétalo.
window.Arbol = (() => {
  const TAU = Math.PI * 2, DIAS = 365;
  const azar = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const suave = x => { x = lim(x); return x * x * (3 - 2 * x); };
  const mez = (a, b, t) => a + (b - a) * t;

  // Curva suave por puntos -> n tramos de igual longitud (ángulo de cada tramo)
  function trazar(p, n) {
    const d = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        d.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3)));
      }
    }
    d.push(p[p.length - 1]);
    const L = [0]; for (let i = 1; i < d.length; i++) L.push(L[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    const tot = L[L.length - 1], r = []; let j = 0;
    for (let i = 0; i <= n; i++) { const o = tot * i / n; while (j < L.length - 2 && L[j + 1] < o) j++; const f = (o - L[j]) / (L[j + 1] - L[j] || 1); r.push([mez(d[j][0], d[j + 1][0], f), mez(d[j][1], d[j + 1][1], f)]); }
    const dirs = []; for (let i = 0; i < n; i++) dirs.push(Math.atan2(r[i + 1][0] - r[i][0], -(r[i + 1][1] - r[i][1])));
    return { dirs, len: tot, pts: r };
  }

  function crear(semilla, espejo) {
    const R = azar(semilla), s = espejo ? -1 : 1, ramas = [];
    const T = [[0, 0], [.03, -.09], [-.012, -.2], [-.045, -.32], [.02, -.46], [.045, -.6], [-.005, -.76], [.02, -.93], [-.02, -1.08]].map(q => [q[0] * s, q[1]]);
    const tr = trazar(T, 30);
    ramas.push({ p: -1, u: 0, dirs: tr.dirs, len: tr.len, w: .088, niv: 0, nac: -999, orden: 0 });
    const brazos = [
      [.33, [[-.15, -.445], [-.28, -.47], [-.44, -.585]], 3, .046], [.4, [[.13, -.5], [.27, -.52], [.45, -.63]], 2, .046],
      [.48, [[-.09, -.61], [-.24, -.67], [-.42, -.8]], 0, .04], [.56, [[.15, -.68], [.27, -.74], [.42, -.87]], 0, .036],
      [.63, [[-.06, -.78], [-.18, -.86], [-.29, -1.0]], 1, .03], [.72, [[.11, -.85], [.18, -.94], [.28, -1.05]], 1, .026]];
    for (const [u, pts, ord, w] of brazos) {
      const i = Math.round(u * 30), a = tr.pts[i], c = trazar([a, ...pts.map(q => [q[0] * s, q[1]])], 16);
      for (let k = 1; k < 16; k++) c.dirs[k] += (R() - .5) * .34;
      ramas.push({ p: 0, u: i / 30, dirs: c.dirs, len: c.len, w, niv: 1, nac: 999, orden: ord });
    }
    const hija = (p, u, ang, len, n, w, niv) => {
      const giro = (R() - .5) * .9, d = []; let a = ang;
      for (let k = 0; k < n; k++) { a += giro / n + (R() - .5) * .3; a -= a * .035; d.push(a); }
      ramas.push({ p, u, dirs: d, len, w, niv, nac: 999, orden: ramas[p].orden }); return ramas.length - 1;
    };
    for (let b = 0; b <= 6; b++) {
      const m = ramas[b], n = b ? 9 : 8; let lado = R() < .5 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const u = b ? mez(.24, 1, (k + R() * .6) / n) : mez(.6, 1, (k + R() * .5) / n), dir = m.dirs[Math.min(m.dirs.length - 1, u * m.dirs.length | 0)];
        lado = -lado; let ang = dir + lado * mez(.45, 1.15, R()); ang *= .86;
        const h = hija(b, u, ang, mez(.11, .2, R()) * (1.12 - .35 * u), 8, .013, 2); let l2 = lado;
        for (let q = 0; q < 4; q++) { l2 = -l2; const u2 = mez(.3, 1, (q + R() * .7) / 4), d2 = ramas[h].dirs[Math.min(7, u2 * 8 | 0)]; hija(h, u2, d2 + l2 * mez(.4, 1, R()), mez(.045, .09, R()), 4, .006, 3); }
      }
    }
    const A = { ramas, flores: [] };
    // 365 lugares bien repartidos en la copa
    const pos = calcular(A, DIAS, true), cand = [];
    ramas.forEach((r, i) => { if (r.niv >= 2 || (r.niv === 1)) for (let k = 0; k < (r.niv === 1 ? 10 : 7); k++) { const u = r.niv === 1 ? mez(.45, 1, R()) : mez(.15, 1, R()), off = [(R() - .5) * .05, (R() - .5) * .05], q = punto(pos[i], u); cand.push({ r: i, u, off, x: q[0] + off[0], y: q[1] + off[1], k: R() }); } });
    cand.sort((a, b) => a.k - b.k);
    let el = [];
    for (let d = .052; d > .01; d -= .0015) { el = []; for (const c of cand) { if (Math.abs(c.x) > .485) continue; if (el.every(e => (e.x - c.x) ** 2 + (e.y - c.y) ** 2 > d * d)) el.push(c); if (el.length > DIAS + 25) break; } if (el.length >= DIAS) break; }
    el = el.slice(0, DIAS);
    el.forEach(e => e.key = R() * .72 + ramas[e.r].orden * .12);
    el.sort((a, b) => a.key - b.key);
    el.forEach((e, i) => { let r = e.r; while (r > 0) { ramas[r].nac = Math.min(ramas[r].nac, i); r = ramas[r].p; } });
    ramas.forEach(r => { if (r.niv === 1 && r.orden === 0) r.nac = -60; });
    A.flores = el.map(e => {
      const fr = []; for (let k = 0; k < 17; k++) { const a = R() * TAU, d = Math.sqrt(-2 * Math.log(1 - R() * .92)) * .6; fr.push([Math.cos(a) * d, Math.sin(a) * d * .82, R(), R(), R()]); }
      return { r: e.r, u: e.u, off: e.off, x1: e.x, y1: e.y, rot: R() * TAU, t: R(), fr };
    });
    return A;
  }

  const escala = c => .43 + .57 * Math.pow(lim(c / DIAS), .72);
  // Geometría del árbol con c pétalos (unidades: 1 = ancho de copa)
  function calcular(A, c, todo) {
    const S = escala(c), G = lim(c / DIAS), out = [];
    A.ramas.forEach((r, i) => {
      if (!todo && r.nac > c) { out.push(null); return; }
      let e = 1;
      if (!todo && r.niv) { const span = Math.min(r.niv === 1 ? 170 : 70, Math.max(1, (DIAS - r.nac) * .92)); e = mez(.42, 1, suave((c - r.nac) / span)); }
      let x = 0, y = 0, wb = r.w * mez(.6, 1, G);
      if (r.p >= 0) { const P = out[r.p]; if (!P) { out.push(null); return; } const q = punto(P, r.u); x = q[0]; y = q[1]; wb = Math.min(wb * mez(.75, 1, e), q[2] * .86); } else wb *= S;
      if (r.p >= 0) wb = Math.min(wb, r.w * S * mez(.8, 1, G));
      const n = r.dirs.length, L = r.len * S * e / n, X = [x], Y = [y], W = [wb];
      for (let k = 0; k < n; k++) { x += Math.sin(r.dirs[k]) * L; y -= Math.cos(r.dirs[k]) * L; X.push(x); Y.push(y); const u = (k + 1) / n; W.push(wb * (r.niv ? Math.pow(1 - u, .75) * .88 + .12 : Math.pow(1 - u, .82) * .93 + .07)); }
      out.push({ X, Y, W, n, niv: r.niv });
    });
    return out;
  }
  function punto(P, u) { const f = lim(u) * P.n, i = Math.min(P.n - 1, f | 0), t = f - i; return [mez(P.X[i], P.X[i + 1], t), mez(P.Y[i], P.Y[i + 1], t), mez(P.W[i], P.W[i + 1], t)]; }

  // ── Flores ────────────────────────────────────────────────
  const TONOS = [['#4a2a5e', '#6d3d78', '#2f1c47'], ['#a5588f', '#c97ba8', '#7a3a72'], ['#e48fb2', '#f3b2c8', '#c4608f'], ['#f8c3d3', '#fde0e6', '#e27fa6'], ['#ffeef0', '#ffffff', '#f2a3bd']];
  const ORO = ['#f3bf55', '#fff0b8', '#b8731f'];
  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
  function petaloRuta(g, L, w) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w * .55, -L * .2, -w * .72, -L * .78, -w * .2, -L * .99); g.quadraticCurveTo(-w * .06, -L * .98, 0, -L * .86); g.quadraticCurveTo(w * .06, -L * .98, w * .2, -L * .99); g.bezierCurveTo(w * .72, -L * .78, w * .55, -L * .2, 0, 0); g.closePath(); }
  function flor(px, tono, det) {
    const c = lienzo(px, px), g = c.getContext('2d'), L = px * .47; g.translate(px / 2, px / 2);
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate(i * TAU / 5); petaloRuta(g, L, L * .98);
      const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, tono[2]); gr.addColorStop(.38, tono[0]); gr.addColorStop(1, tono[1]); g.fillStyle = gr; g.fill();
      if (det) { g.strokeStyle = tono[2]; g.globalAlpha = .55; g.lineWidth = px * .012; g.stroke(); g.globalAlpha = .3; g.beginPath(); g.moveTo(0, -L * .2); g.lineTo(0, -L * .75); g.moveTo(0, -L * .25); g.quadraticCurveTo(-L * .12, -L * .5, -L * .2, -L * .74); g.moveTo(0, -L * .25); g.quadraticCurveTo(L * .12, -L * .5, L * .2, -L * .74); g.stroke(); }
      g.restore();
    }
    if (det) { g.lineWidth = px * .012; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, d = L * (.26 + .12 * (i % 3) / 2); g.strokeStyle = tono[2]; g.globalAlpha = .8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#ffd978'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, px * .022, 0, TAU); g.fill(); } }
    else { g.fillStyle = tono[2]; g.beginPath(); g.arc(0, 0, px * .07, 0, TAU); g.fill(); }
    return c;
  }
  let SP = null;
  function sprites() { if (SP) return SP; SP = { chica: TONOS.map(t => flor(30, t)), grande: TONOS.map(t => flor(72, t, 1)), oro: flor(80, ORO, 1), oroChica: flor(30, ORO) }; return SP; }
  function sello(g, im, x, y, r, rot, ap = 1) { const c = Math.cos(rot) * r, s = Math.sin(rot) * r; g.transform(c, s, -s * ap, c * ap, x, y); g.drawImage(im, -1, -1, 2, 2); }
  function poner(g, M, im, x, y, r, rot, ap = 1) { const c = Math.cos(rot) * r * M[0], s = Math.sin(rot) * r * M[0]; g.setTransform(c, s, -s * ap, c * ap, M[1] + x * M[0], M[2] + y * M[0]); g.drawImage(im, -1, -1, 2, 2); }

  // ── Madera ────────────────────────────────────────────────
  function madera(g, M, P, semilla) {
    const R = azar(semilla || 5); g.setTransform(M[0], 0, 0, M[0], M[1], M[2]); g.lineCap = 'round'; g.lineJoin = 'round';
    const ord = P.map((p, i) => p && [i, p.niv]).filter(Boolean).sort((a, b) => b[1] - a[1]);
    for (const [i] of ord) {
      const p = P[i];
      if (p.niv >= 2) { g.strokeStyle = p.niv === 2 ? '#3a2340' : '#53304f'; for (let k = 0; k < p.n; k++) { g.lineWidth = Math.max(.0016, (p.W[k] + p.W[k + 1]) / 2); g.beginPath(); g.moveTo(p.X[k], p.Y[k]); g.lineTo(p.X[k + 1], p.Y[k + 1]); g.stroke(); } continue; }
      const I = [], D = [];
      for (let k = 0; k <= p.n; k++) {
        const a = Math.max(0, k - 1), b = Math.min(p.n, k + 1), dx = (p.X[b] - p.X[a]) * (p.niv ? 1 : Math.min(1, k / 4)), dy = p.Y[b] - p.Y[a], l = Math.hypot(dx, dy) || 1; let w = p.W[k] / 2;
        if (!p.niv) { const u = k / p.n; w *= 1 + .95 * Math.exp(-u * 17) + .06 * Math.sin(k * 1.9); } else w *= 1 + .7 * Math.exp(-k * 1.3) + .06 * Math.sin(k * 2.3 + i);
        I.push([p.X[k] - -dy / l * w, p.Y[k] - dx / l * w]); D.push([p.X[k] + -dy / l * w, p.Y[k] + dx / l * w]);
      }
      const cont = () => { g.beginPath(); g.moveTo(I[0][0], I[0][1]); for (let k = 1; k <= p.n; k++) { const m = [(I[k - 1][0] + I[k][0]) / 2, (I[k - 1][1] + I[k][1]) / 2]; g.quadraticCurveTo(I[k - 1][0], I[k - 1][1], m[0], m[1]); } g.lineTo(p.X[p.n], p.Y[p.n]); for (let k = p.n; k > 0; k--) { const m = [(D[k - 1][0] + D[k][0]) / 2, (D[k - 1][1] + D[k][1]) / 2]; g.quadraticCurveTo(D[k][0], D[k][1], m[0], m[1]); } g.lineTo(D[0][0], D[0][1]); g.closePath(); };
      const wb = p.W[0]; g.save(); cont(); g.fillStyle = '#34203f'; g.fill(); g.clip();
      // vetas y luz de luna (viene de la derecha)
      const lineas = p.niv ? 7 : 20;
      for (let q = 0; q < lineas; q++) {
        const f = (q + .5) / lineas, lz = Math.pow(f, 2.2); g.strokeStyle = lz > .55 ? '#b98aa8' : lz > .25 ? '#7b5678' : '#150c20'; g.globalAlpha = lz > .55 ? .5 : lz > .25 ? .4 : .5; g.lineWidth = wb * (p.niv ? .07 : .028) * (1 + R());
        g.beginPath(); for (let k = 0; k <= p.n; k++) { const h = f + Math.sin(k * .9 + q * 2.1) * .05, x = mez(D[k][0], I[k][0], h), y = mez(D[k][1], I[k][1], h); const cual = D[0][0] < I[0][0] ? [x, y] : [mez(I[k][0], D[k][0], h), mez(I[k][1], D[k][1], h)]; k ? g.lineTo(cual[0], cual[1]) : g.moveTo(cual[0], cual[1]); if (R() < .12) g.moveTo(cual[0], cual[1]); } g.stroke();
      }
      if (wb > .02) for (let q = 0; q < (p.niv ? 16 : 70); q++) { // lenticelas, la marca del cerezo
        const k = R() * p.n | 0, f = R(), a = [mez(D[k][0], I[k][0], f), mez(D[k][1], I[k][1], f)], an = Math.atan2(I[k][1] - D[k][1], I[k][0] - D[k][0]), l = p.W[k] * mez(.07, .24, R());
        g.globalAlpha = .55; g.strokeStyle = R() < .5 ? '#160d22' : '#a47a9b'; g.lineWidth = wb * .024; g.beginPath(); g.moveTo(a[0] - Math.cos(an) * l, a[1] - Math.sin(an) * l); g.lineTo(a[0] + Math.cos(an) * l, a[1] + Math.sin(an) * l); g.stroke();
      }
      g.restore(); g.globalAlpha = 1;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function lugar(A, P, c, i) { const f = A.flores[i], p = P[f.r]; if (!p) return null; const q = punto(p, f.u), S = escala(c); return [q[0] + f.off[0] * S, q[1] + f.off[1] * S]; }
  const tamFlor = c => mez(.034, .0185, Math.pow(lim(c / DIAS), .55));

  // Capas: atrás (sombra), flor (luz). dorado(i) dice si la flor i es de oro.
  function copa(gA, gF, M, A, P, c, op = {}) {
    const sp = sprites(), S = escala(c), n = Math.min(DIAS, Math.floor(c)), tf = tamFlor(c), dens = op.denso || 1, tc = mez(.0125, .0112, c / DIAS) * (op.gordo || 1), sig = mez(.042, .036, c / DIAS), L = [];
    let y0 = 9, y1 = -9; for (let i = 0; i < n; i++) { const q = lugar(A, P, c, i); L.push(q); if (q) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } }
    const luz = (x, y) => .42 + (x * .5 / S) + ((y1 - y) / (y1 - y0 || 1) - .5) * .36 - .05 + .27 * Math.sin(x / S * 19 + 1.3) * Math.cos(y / S * 16 + x / S * 6);
    for (let i = 0; i < n; i++) { const q = L[i], f = A.flores[i]; if (!q) continue; for (let k = 0; k < 6; k++) { const e = f.fr[k]; gA.globalAlpha = .92; poner(gA, M, sp.chica[k % 3 ? 0 : 1], q[0] + e[0] * sig * 1.15 - .006, q[1] + e[1] * sig * 1.15 + .012, tc * 1.55, e[2] * 6); } }
    const todo = [];
    for (let i = 0; i < n; i++) { const q = L[i], f = A.flores[i]; if (!q) continue; const lg = luz(q[0], q[1]);
      for (let k = 0; k < f.fr.length * dens; k++) { const e = f.fr[k % f.fr.length], z = k >= f.fr.length ? 1.45 : 1, dx = e[0] * z * (z > 1 ? -1 : 1), dy = e[1] * z; const v = lg * .62 + .3 + dx * .16 - dy * .3 + (e[3] - .5) * .34; todo.push([v, q[0] + dx * sig, q[1] + dy * sig, tc * mez(.78, 1.3, e[4]), e[2] * 6, op.dorado && op.dorado(i) && k < 7]); } }
    todo.sort((a, b) => a[0] - b[0]);
    for (const o of todo) { const t = lim(Math.floor(o[0] * 4.1), 1, 4); poner(gF, M, o[5] ? sp.oroChica : sp.chica[t], o[1], o[2], o[3], o[4], .86); }
    if (!op.sinGrandes) for (let i = 0; i < n; i++) { const q = L[i], f = A.flores[i]; if (!q) continue; const or = op.dorado && op.dorado(i), lz = luz(q[0], q[1]) + f.t * .3, t = lz > .74 ? 4 : lz > .36 ? 3 : 2;
      if (or) { gF.setTransform(1, 0, 0, 1, 0, 0); const X = M[1] + q[0] * M[0], Y = M[2] + q[1] * M[0], r = tf * 3.4 * M[0], gr = gF.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, 'rgba(255,205,95,.62)'); gr.addColorStop(1, 'rgba(255,190,80,0)'); gF.fillStyle = gr; gF.fillRect(X - r, Y - r, r * 2, r * 2); }
      gF.globalAlpha = .35; poner(gF, M, sp.grande[0], q[0] - .002, q[1] + .0035, tf * 1.05, f.rot, .92); gF.globalAlpha = 1; poner(gF, M, or ? sp.oro : sp.grande[t], q[0], q[1], tf * (or ? 1.22 : 1), f.rot, .94); }
    gF.setTransform(1, 0, 0, 1, 0, 0); gA.setTransform(1, 0, 0, 1, 0, 0); gA.globalAlpha = 1;
    return L;
  }
  // Hojitas del árbol recién nacido; se despiden cuando llegan las flores
  function hojas(g, M, P, c) {
    const a = 1 - suave(c / 70); if (a <= 0) return; const R = azar(9);
    for (const p of P) { if (!p || !p.niv) { continue; } for (let k = 1; k <= p.n; k += p.niv === 1 ? 2 : 2) { if (p.niv === 1 && k < p.n * .35) { R(); continue; } const x = p.X[k], y = p.Y[k], l = .017 * mez(.7, 1.3, R()), r = (R() - .5) * 3.4; g.setTransform(M[0], 0, 0, M[0], M[1] + x * M[0], M[2] + y * M[0]); g.rotate(r); g.globalAlpha = a; const v = R(); g.fillStyle = v < .4 ? '#d99a86' : v < .75 ? '#a9bf8b' : '#c8d9a4'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-l * .5, -l * .8, 0, -l * 1.7); g.quadraticCurveTo(l * .5, -l * .8, 0, 0); g.fill(); } }
    g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
  }
  return { crear, calcular, punto, lugar, madera, copa, hojas, sprites, petaloRuta, escala, tamFlor, flor, azar, lim, suave, mez, lienzo, TONOS, ORO, DIAS };
})();
