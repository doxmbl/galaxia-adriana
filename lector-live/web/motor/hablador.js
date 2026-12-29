/* La voz de la app y sus estilos. La usan la página, dentro de obrero.js, y el servidor de la pantalla flotante. */
const Hablador = (() => {
  'use strict';
  const MAXIMO = 16000 * 20, HZ = 16000, tope = x => Math.max(-32768, Math.min(32767, x));
  function despierta(modulo) {
    const imp = {}; for (const i of WebAssembly.Module.imports(modulo)) (imp[i.module] ??= {})[i.name] = () => 8;
    const x = new WebAssembly.Instance(modulo, imp).exports; x._initialize?.(); return x;
  }
  /** La voz es de España: con «s» en lugar de «z» suena latina. Y nada de lo escrito puede darle órdenes. */
  const latina = t => t.replace(/[<>&]/g, ' ').replace(/c(?=[eiéí])/g, 's').replace(/C(?=[eiéíEIÉÍ])/g, 'S').replace(/z/g, 's').replace(/Z/g, 'S').replace(/ss(?=[eiéí])/g, 'cs');
  /** Un filtro de segundo orden: [alto] deja pasar lo agudo y, si no, lo grave. */
  function filtrar(s, corte, hz, alto) {
    const w = 2 * Math.PI * Math.min(corte, .45 * hz) / hz, al = Math.sin(w) / Math.SQRT2, n = 1 + al, c = Math.cos(w), b = (alto ? 1 + c : 1 - c) / 2 / n, m = alto ? -2 : 2, a1 = -2 * c / n, a2 = (1 - al) / n, d = new Int16Array(s.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < s.length; i++) { const x = s[i], y = b * (x + m * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = tope(y); } return d;
  }
  /** Lo que ya sonó vuelve [cada] segundos, más bajo. [cola]: segundos de más al final. */
  function volver(s, hz, cada, fuerza, cola) { const k = Math.round(hz * cada), y = new Float32Array(s.length + Math.round(hz * cola)); for (let i = 0; i < y.length; i++) y[i] = (s[i] || 0) + (i >= k ? fuerza * y[i - k] : 0); return y; }
  const onda = (f, hz, i) => Math.sin(2 * Math.PI * f * i / hz), dura = x => Math.tanh(x) * 32767;
  const EFECTOS = {
    robot: (s, hz) => { const y = volver(s, hz, .0085, .6, .03); return Int16Array.from(y, (x, i) => tope(x * .62 * (.72 + .28 * Math.sign(onda(58, hz, i))))); },
    monstruo: (s, hz) => Int16Array.from(s, (x, i) => .8 * dura(2.4 * x / 32768 * (.62 + .55 * onda(36, hz, i)))),
    radio: (s, hz) => Int16Array.from(filtrar(filtrar(filtrar(s, 650, hz, true), 650, hz, true), 2600, hz), x => .75 * dura(7 * x / 32768)),
    eco: (s, hz) => Int16Array.from(volver(s, hz, .19, .5, .8), x => tope(x * .8)),
  };
  /** Voz más gruesa, más aguda, más suave o con efecto. Lo mismo que hace Timbre.kt en Android. */
  function moldear(s, hz, { tono = 1, suavidad = 0, efecto = '' } = {}) {
    if (tono > 1.01) s = filtrar(s, .45 * hz / tono, hz); // lo que ya no cabe al subir el tono silbaría
    if (tono !== 1) { const l = s, d = new Int16Array(l.length / tono); for (let i = 0; i < d.length; i++) { const x = i * tono, k = x | 0, t = x - k, b = l[k], a = l[k - 1] ?? b, c = l[k + 1] ?? b, e = l[k + 2] ?? c; d[i] = tope(b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)))); } s = d; }
    if (suavidad > 0) s = filtrar(s, 6000 * (1700 / 6000) ** suavidad, hz);
    return Object.hasOwn(EFECTOS, efecto) && s.length ? EFECTOS[efecto](s, hz) : s;
  }
  /** Listo para hablar a 16 000 muestras por segundo. */
  function crear(modulo, ta, sg) {
    const x = despierta(modulo), mem = () => new Uint8Array(x.memory.buffer), mete = b => { const l = new Uint8Array(b), q = x.pedir(l.length); mem().set(l, q); return [q, l.length]; };
    const r = x.voz_abrir(...mete(ta), ...mete(sg)); if (r) throw new Error('voz ' + r); const sale = x.pedir(MAXIMO * 2);
    return (texto, velocidad = 1, timbre = {}) => {
      // Cambiar el tono estira el audio: se pide más rápido o más lento para que dure lo mismo.
      const t = new TextEncoder().encode(`<speed level="${Math.round(Math.max(33, Math.min(330, Math.max(50, Math.min(200, 100 * velocidad)) / (timbre.tono || 1))))}">${latina(texto)}</speed>\0`), q = x.pedir(t.length);
      mem().set(t, q); const n = x.voz_decir(q, sale, MAXIMO); x.soltar(q); return moldear(new Int16Array(x.memory.buffer, sale, n).slice(), HZ, timbre);
    };
  }
  return { HZ, EFECTOS: Object.keys(EFECTOS), despierta, latina, moldear, crear };
})();
if (typeof module !== 'undefined') module.exports = Hablador;
