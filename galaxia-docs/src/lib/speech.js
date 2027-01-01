// Leer en voz alta con las voces del propio teléfono o navegador.
import { h, iconBtn, toast } from '../ui.js';

export const canSpeak = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';

/**
 * Barra de lectura. source: función asíncrona que entrega {text, label} por partes: next(i) → null al terminar.
 * from: parte inicial; onPart(i): aviso al empezar cada parte.
 */
export function startReading(screen, { next, from = 0, onPart }) {
  if (!canSpeak()) { toast('Este dispositivo no tiene voces para leer en voz alta.', 'err'); return null; }
  screen.reader?.stop();
  const synth = window.speechSynthesis;
  let part = from, queue = [], stopped = false, paused = false, rate = 1, started = false;
  const label = h('span', { class: 'small grow', 'aria-live': 'off' }, 'Preparando…');
  const play = iconBtn('pause', 'Pausar', () => { paused = !paused; if (paused) synth.pause(); else synth.resume(); play.replaceChildren(); play.innerHTML = iconBtn(paused ? 'play' : 'pause', '').innerHTML; play.setAttribute('aria-label', paused ? 'Seguir' : 'Pausar'); });
  const speed = h('button', { type: 'button', class: 'btn sm', 'aria-label': 'Velocidad', onclick: () => { rate = { 1: 1.25, 1.25: 1.5, 1.5: 0.8, 0.8: 1 }[rate]; speed.textContent = rate + '×'; } }, '1×');
  const bar = h('div', { class: 'footbar reader' }, play, label, speed, iconBtn('right', 'Saltar a la parte siguiente', () => { queue = []; synth.cancel(); }), iconBtn('close', 'Dejar de leer', stop));
  screen.el.append(bar);

  // Frases cortas: algunos motores de voz se cortan con textos largos
  const split = (t) => (t.replace(/\s+/g, ' ').match(/[^.!?…;:]+[.!?…;:]*\s*/g) || []).flatMap((s) => s.match(/.{1,220}(\s|$)|.{1,220}/g) || []).map((s) => s.trim()).filter(Boolean);
  const voice = () => { const v = synth.getVoices(); const l = (navigator.language || 'es').slice(0, 2); return v.find((x) => x.lang.startsWith('es') && x.localService) || v.find((x) => x.lang.startsWith('es')) || v.find((x) => x.lang.startsWith(l)) || null; };
  async function loop() {
    if (stopped) return;
    while (!queue.length) {
      const p = await next(part);
      if (stopped) return;
      if (!p) { if (!started) toast('No hay texto para leer. Puede ser un documento escaneado.'); stop(); return; }
      onPart?.(part); label.textContent = p.label; part++;
      queue = split(p.text);
    }
    started = true;
    const u = new SpeechSynthesisUtterance(queue.shift());
    const v = voice(); if (v) u.voice = v; u.lang = v?.lang || 'es-ES'; u.rate = rate;
    u.onend = loop;
    u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') loop(); else { if (!stopped) toast('La voz del dispositivo no respondió.', 'err'); stop(); } };
    synth.speak(u);
  }
  function stop() { if (stopped) return; stopped = true; synth.cancel(); bar.remove(); screen.reader = null; }
  synth.cancel(); loop();
  screen.reader = { stop };
  return screen.reader;
}
