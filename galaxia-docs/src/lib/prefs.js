// Preferencias guardadas en el teléfono.
const KEY = 'galaxia-prefs';
const defaults = { pageSize: 'A4', theme: 'auto', history: true, resume: true, favs: ['pdf-sign', 'convert', 'scan', 'translate', 'pdf-merge', 'pdf-annotate', 'pdf-compress'] };
export function getPref(k) {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }[k]; } catch { return defaults[k]; }
}
export function setPref(k, v) {
  try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); all[k] = v; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* sin almacenamiento */ }
}

/** Aplica el tema elegido. En «auto» manda el teléfono (o la página que contiene la app). */
const hostTheme = document.documentElement.getAttribute('data-theme');
export function applyTheme() {
  const t = getPref('theme');
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t;
  else if (hostTheme) root.dataset.theme = hostTheme;
  else root.removeAttribute('data-theme');
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = dark ? '#0e1116' : '#ffffff'; });
}

/** Última página y zoom de cada documento, para seguir leyendo donde se dejó. */
const POS = 'galaxia-pos';
const posKey = (file) => `${file.name}|${file.size}`;
export function getPosition(file) {
  if (!getPref('resume')) return null;
  try { return JSON.parse(localStorage.getItem(POS) || '{}')[typeof file === 'string' ? file : posKey(file)] || null; } catch { return null; }
}
export function setPosition(file, value) {
  if (!getPref('resume')) return;
  try {
    const all = JSON.parse(localStorage.getItem(POS) || '{}');
    all[posKey(file)] = { ...all[posKey(file)], ...value, t: Date.now() };
    const keys = Object.keys(all).sort((a, b) => all[b].t - all[a].t);
    for (const k of keys.slice(60)) delete all[k];
    localStorage.setItem(POS, JSON.stringify(all));
  } catch { /* sin almacenamiento */ }
}
export function clearPositions() { try { localStorage.removeItem(POS); } catch { /* nada */ } }
