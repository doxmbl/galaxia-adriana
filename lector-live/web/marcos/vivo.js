/* Lo que abre LIVE Studio. Nunca enseña errores: todo lo que se vea aquí lo ve la gente. */
const sitio = document.querySelector('#live'); let fallos = 0;
Marcos.poner({ movimiento: 'donar', pc: true }); MarcoPC.montar(sitio); MarcoPC.poner(sitio, MarcoPC.FABRICA);
(function conectar() {
  const w = new WebSocket(`${location.origin.replace(/^http/, 'ws')}${location.pathname}/vivo`); let ya = false;
  w.onmessage = m => { const d = JSON.parse(m.data); fallos = 0; if (d.nuevo) Marcos.olvidar(); if (d.o) MarcoPC.poner(sitio, { ...MarcoPC.FABRICA, ...d.o }); if (d.ultimos) Marcos.recordar(d.ultimos); if (d.e) Marcos.evento(d.e); };
  w.onclose = w.onerror = () => { if (ya) return; ya = true; setTimeout(conectar, Math.min(60000, 2000 * 2 ** fallos++)); };
})();
