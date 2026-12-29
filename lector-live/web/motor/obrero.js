/* Fabrica la voz aparte, para que el juego y el chat no se traben mientras tanto. */
importScripts('hablador.js');
let decir;
const abrir = async () => { const [voz, ta, sg] = await Promise.all(['voz.wasm', 'ta.bin', 'sg.bin'].map(async x => { const r = await fetch(x); if (!r.ok) throw new Error(x); return r.arrayBuffer(); })); return Hablador.crear(await WebAssembly.compile(voz), ta, sg); };
onmessage = async ({ data: { n, texto, velocidad, timbre } }) => {
  try { const s = (await (decir ??= abrir()))(texto, velocidad, timbre); postMessage({ n, s }, [s.buffer]); } catch (e) { decir = null; postMessage({ n, falla: String(e) }); }
};
