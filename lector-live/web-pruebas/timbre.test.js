// La voz del servidor con cada estilo: que cambie el tono de verdad, que dure casi lo mismo y que no cueste más.
const test = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), V = path.join(__dirname, '../publicar/avisos/');
const abrir = async () => { const m = fs.readFileSync(V + 'ventana.js', 'utf8'); return import('data:text/javascript;base64,' + Buffer.from(m).toString('base64')); };
/** El tono de quien habla: la mediana de los trozos con voz. */
function tono(s, hz) {
  const l = []; for (let i = 0; i + 1600 < s.length; i += 800) { const w = s.subarray(i, i + 1600); let e = 0; for (const x of w) e += x * x; if (e / 1600 < 4e5) continue;
    let mejor = 0, de = 0; for (let d = Math.round(hz / 420); d < hz / 60; d++) { let c = 0; for (let k = 0; k + 800 < 1600; k++) c += w[k] * w[k + d] || 0; if (c > mejor * 1.08) { mejor = c; de = d; } } if (de) l.push(hz / de); }
  return l.sort((x, y) => x - y)[l.length >> 1];
}
test('la pausa entre comentarios se respeta y los regalos no esperan', async () => {
  const { Ventana } = await abrir(), bin = n => fs.readFileSync(V + 'voz/' + n), p = { voz: new WebAssembly.Module(bin('voz.wasm')), ta: bin('ta.bin'), sg: bin('sg.bin') };
  // Cuánto calla entre lo primero y lo segundo que dice, en segundos.
  const hueco = (cola, voz) => { const v = Object.create(Ventana.prototype); Object.assign(v, { p, cola, pausa: 0 }); const s = v.suena(voz, 16000 * 12); let mayor = 0, van = 0, hablo = false; for (const x of s) { if (Math.abs(x) > 300) { if (hablo) mayor = Math.max(mayor, van); hablo = true; van = 0; } else van++; } return mayor / 16000; };
  a.ok(hueco([{ dice: 'hola' }, { dice: 'adiós' }], {}) < 1); const h = hueco([{ dice: 'hola' }, { dice: 'adiós' }], { pausa: 5 }); a.ok(h > 5 && h < 6, `calló ${h} s`); a.ok(hueco([{ dice: 'hola' }, { regalo: {}, dice: 'gracias' }], { pausa: 5 }) < 1, 'el regalo esperó');
});
test('cada estilo suena distinto y dura casi lo mismo', async () => {
  const { Ventana } = await abrir(), bin = n => fs.readFileSync(V + 'voz/' + n), p = { voz: new WebAssembly.Module(bin('voz.wasm')), ta: bin('ta.bin'), sg: bin('sg.bin') };
  const decir = voz => { const v = Object.create(Ventana.prototype); Object.assign(v, { p, cola: [{ dice: 'Luna dice: hola a todos, qué bueno está el juego de hoy' }], pausa: 0 }); const s = v.suena(voz, 16000 * 14); let f = s.length; while (f && !s[f - 1]) f--; return s.subarray(0, f); };
  decir({}); const base = decir({}), t0 = tono(base, 16000);
  for (const t of [.7, .85, 1.18, 1.45]) { const x = Date.now(), s = decir({ tono: t }), r = tono(s, 16000) / t0; console.log(`tono ${t}: sale ${r.toFixed(2)}, dura ${(s.length / base.length).toFixed(2)}, ${Date.now() - x} ms`); a.ok(Math.abs(r - t) < .12, `tono ${t}: ${r}`); a.ok(Math.abs(s.length / base.length - 1) < .15, `dura ${s.length / base.length}`); }
  const suave = decir({ suavidad: .8 }), filo = s => { let d = 0, e = 0; for (let i = 2; i < s.length; i++) { d += (s[i] - 2 * s[i - 1] + s[i - 2]) ** 2; e += s[i] ** 2; } return d / e; }; a.ok(Math.abs(suave.length - base.length) < 200); console.log(`suave: queda el ${Math.round(100 * filo(suave) / filo(base))} % del filo`); a.ok(filo(suave) < filo(base) * .6, 'no suaviza');
});
