// Preferencias guardadas en el teléfono.
const KEY = 'galaxia-prefs';
const defaults = { pageSize: 'A4' };
export function getPref(k) {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }[k]; } catch { return defaults[k]; }
}
export function setPref(k, v) {
  try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); all[k] = v; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* sin almacenamiento */ }
}
