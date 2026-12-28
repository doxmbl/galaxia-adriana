/* La ruleta: se dibuja en un lienzo y gira hasta la opción que salga. */
class Ruleta {
  static COLORES = ['#c2183f', '#c98a12', '#3a2730', '#0f7a52', '#c9531c', '#80603f', '#6b2140', '#2c5a78'];
  constructor(lienzo) { this.lienzo = lienzo; this.g = lienzo.getContext('2d'); this.giro = 0; this.opciones = []; new ResizeObserver(() => this.pintar()).observe(lienzo); }
  poner(opciones) { this.opciones = opciones; this.pintar(); }
  /** Devuelve la opción que quedó bajo la aguja. */
  girar() {
    const n = this.opciones.length; if (n < 2 || this.girando) return Promise.resolve(null);
    this.girando = true; const i = crypto.getRandomValues(new Uint32Array(1))[0] % n, paso = Math.PI * 2 / n;
    const desde = this.giro % (Math.PI * 2), fin = Math.PI * 12 - (i + .12 + Math.random() * .76) * paso, t0 = performance.now(), dura = matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 4600;
    return new Promise(listo => {
      const cuadro = t => { const v = Math.min(1, (t - t0) / dura); this.giro = desde + (fin - desde) * (1 - (1 - v) ** 3.4); this.pintar(); if (v < 1) requestAnimationFrame(cuadro); else { this.girando = false; listo(this.opciones[i]); } };
      requestAnimationFrame(cuadro);
    });
  }
  pintar() {
    const L = this.lienzo, d = Math.min(3, devicePixelRatio || 1), s = L.clientWidth * d; if (!s) return;
    if (L.width !== s) L.width = L.height = s;
    const g = this.g, c = s / 2, R = s * .47, r = s * .405, n = this.opciones.length || 1, paso = Math.PI * 2 / n; g.clearRect(0, 0, s, s);
    const aro = g.createLinearGradient(0, 0, s, s); aro.addColorStop(0, '#ffe08a'); aro.addColorStop(.5, '#a86a00'); aro.addColorStop(1, '#ffc53d');
    const disco = (x, color) => { g.beginPath(); g.arc(c, c, x, 0, 7); g.fillStyle = color; g.fill(); };
    disco(R, aro); disco(R * .975, '#7c1029'); disco(r * 1.03, aro);
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, x = (R * .975 + r * 1.03) / 2; g.beginPath(); g.arc(c + Math.cos(a) * x, c + Math.sin(a) * x, s * .0085, 0, 7); g.fillStyle = i % 2 ? '#ffe9b0' : '#ffc53d'; g.fill(); }
    // El cero está arriba, bajo la aguja, y se cuenta hacia la derecha.
    for (let i = 0; i < n; i++) {
      const a = this.giro + i * paso - Math.PI / 2; g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a, a + paso);
      let color = Ruleta.COLORES[i % 8]; if (i === n - 1 && i % 8 === 0 && n > 1) color = Ruleta.COLORES[3];
      const f = g.createRadialGradient(c, c, 0, c, c, r); f.addColorStop(0, '#0e0709'); f.addColorStop(.45, color); f.addColorStop(1, color); g.fillStyle = f; g.fill(); g.strokeStyle = '#ffd97a'; g.lineWidth = s * .005; g.stroke();
      g.save(); g.translate(c, c); g.rotate(a + paso / 2); g.textAlign = 'right'; g.textBaseline = 'middle';
      let t = this.opciones[i] || '', z = Math.min(s * .07, paso * r * .6); g.font = `${z}px Lilita, sans-serif`; const cabe = r * .66;
      if (g.measureText(t).width > cabe) { z = Math.max(s * .034, z * cabe / g.measureText(t).width); g.font = `${z}px Lilita, sans-serif`; while (t.length > 2 && g.measureText(t + '…').width > cabe) t = t.slice(0, -1); if (t !== this.opciones[i]) t += '…'; }
      g.lineWidth = z * .16; g.strokeStyle = '#0008'; g.lineJoin = 'round'; g.strokeText(t, r * .94, 0); g.fillStyle = '#fff7ea'; g.fillText(t, r * .94, 0); g.restore();
    }
    disco(s * .085, aro); disco(s * .072, '#1c0f12'); g.fillStyle = '#ffc53d'; g.font = `${s * .042}px Lilita, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Gira', c, c);
    g.beginPath(); g.moveTo(c, s * .125); g.lineTo(c - s * .035, s * .035); g.arc(c, s * .035, s * .035, Math.PI, 0); g.closePath(); g.fillStyle = '#ffd97a'; g.fill(); g.lineWidth = s * .006; g.strokeStyle = '#7a4a00'; g.stroke();
  }
}
