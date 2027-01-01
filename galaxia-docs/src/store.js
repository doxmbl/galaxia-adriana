// Archivos recientes guardados en el propio teléfono (IndexedDB). Nada se sube a internet.
import { getPref } from './lib/prefs.js';

const DB_NAME = 'galaxia-docs';
const STORE = 'recent';
const MAX_ITEMS = 20;
const MAX_BYTES = 40 * 1024 * 1024; // no guardar copias de archivos enormes

let dbPromise;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const s = req.result.createObjectStore(STORE, { keyPath: 'id' });
          s.createIndex('date', 'date');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    let result;
    Promise.resolve(fn(store)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function listRecent() {
  try {
    const all = await tx('readonly', (s) => reqP(s.getAll()));
    return (all || []).map(({ blob, ...meta }) => ({ ...meta, hasBlob: !!blob })).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.date - a.date);
  } catch { return []; }
}

export async function getRecent(id) {
  try { return await tx('readonly', (s) => reqP(s.get(id))); } catch { return null; }
}

export async function addRecent(file, kind) {
  try {
    const id = `${file.name}|${file.size}`;
    if (!getPref('history')) return;
    const old = await getRecent(id);
    const blob = file.size <= MAX_BYTES ? new Blob([await file.arrayBuffer()], { type: file.type }) : null;
    await tx('readwrite', (s) => s.put({ id, name: file.name, size: file.size, type: file.type, kind, date: Date.now(), blob, pin: !!old?.pin, thumb: old?.thumb || null }));
    const items = (await listRecent()).filter((x) => !x.pin);
    if (items.length > MAX_ITEMS) {
      await tx('readwrite', (s) => { for (const it of items.slice(MAX_ITEMS)) s.delete(it.id); });
    }
  } catch (e) { console.warn('No se pudo guardar en recientes', e); }
}

/** Cambia datos de un reciente (fijado, miniatura…) sin tocar la copia del archivo. */
export async function updateRecent(id, patch) {
  try {
    await tx('readwrite', async (s) => { const rec = await reqP(s.get(id)); if (rec) s.put({ ...rec, ...patch }); });
  } catch { /* sin almacenamiento */ }
}
export const recentId = (file) => `${file.name}|${file.size}`;

export async function removeRecent(id) {
  try { await tx('readwrite', (s) => s.delete(id)); } catch { /* sin almacenamiento */ }
}

export async function clearRecent() {
  try { await tx('readwrite', (s) => s.clear()); } catch { /* sin almacenamiento */ }
}

/* Borradores locales (editor de Word / Excel) */
export function saveDraft(key, value) {
  try { localStorage.setItem('galaxia-draft-' + key, JSON.stringify({ value, date: Date.now() })); return true; } catch { return false; }
}
export function loadDraft(key) {
  try { return JSON.parse(localStorage.getItem('galaxia-draft-' + key) || 'null'); } catch { return null; }
}
export function clearDraft(key) {
  try { localStorage.removeItem('galaxia-draft-' + key); } catch { /* nada */ }
}
