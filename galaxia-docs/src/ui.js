// Utilidades de interfaz: creación de elementos, diálogos, avisos y barra de progreso.
import { icon } from './icons.js';

/** Crea un elemento: h('div', {class:'x', onclick}, 'texto', otroNodo). El texto siempre es seguro. */
export function h(tag, attrs = {}, ...children) {
  const svg = tag === 'svg';
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k === 'html') el.innerHTML = v; // solo para SVG/markup propio
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);

export function iconBtn(name, label, onclick, extra = {}) {
  return h('button', { class: 'icon-btn', type: 'button', title: label, 'aria-label': label, onclick, ...extra, html: icon(name) });
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

export function formatDate(ts) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return 'Hoy, ' + d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export function baseName(name) {
  return String(name || 'documento').replace(/\.[^.]+$/, '') || 'documento';
}

/* ---------- Avisos ---------- */
let toastHost;
export function toast(msg, type = '') {
  if (!toastHost) { toastHost = h('div', { class: 'toast-host', role: 'status', 'aria-live': 'polite' }); document.body.append(toastHost); }
  clearToasts();
  const t = h('div', { class: 'toast ' + type }, msg);
  toastHost.append(t);
  setTimeout(() => t.remove(), type === 'err' ? 5200 : 3200);
}
/** Quita los avisos normales (los errores se quedan hasta que pasen). */
const clearToasts = () => toastHost?.querySelectorAll('.toast:not(.err)').forEach((t) => t.remove());
export function toastError(err, prefix = 'No se pudo completar') {
  console.error(err);
  const m = err && err.userMessage ? err.userMessage : `${prefix}. ${err?.message ? '(' + err.message + ')' : ''}`;
  toast(m, 'err');
}
export class UserError extends Error {
  constructor(msg) { super(msg); this.userMessage = msg; }
}

/* ---------- Diálogos ---------- */
const openModals = [];
export function modal({ title, body, actions = [], onOpen, dismissable = true, noFocus = false, cls = '' }) {
  return new Promise((resolve) => {
    const content = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '' });
    if (title) content.append(h('h2', {}, title));
    if (body) content.append(typeof body === 'string' ? h('p', { class: 'muted', style: { margin: 0 } }, body) : body);
    // Si aparece durante un progreso (p. ej. pide una contraseña), va por encima
    const back = h('div', { class: 'modal-back', style: document.querySelector('.progress-card') ? { zIndex: 160 } : null }, content);
    const close = (val) => {
      back.remove();
      const i = openModals.indexOf(entry); if (i >= 0) openModals.splice(i, 1);
      resolve(val);
    };
    const entry = { close, dismissable };
    if (actions.length) {
      const bar = h('div', { class: 'actions' });
      for (const a of actions) {
        bar.append(h('button', {
          class: 'btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : ''), type: 'button',
          onclick: async () => {
            if (a.validate && !(await a.validate())) return;
            close(typeof a.value === 'function' ? a.value() : a.value);
          },
        }, a.label));
      }
      content.append(bar);
    }
    back.addEventListener('click', (e) => { if (e.target === back && dismissable) close(undefined); });
    clearToasts();
    document.body.append(back);
    openModals.push(entry);
    onOpen?.(content, close);
    const first = noFocus ? null : content.querySelector('input:not([type=range]):not([type=checkbox]), select, textarea');
    if (first) setTimeout(() => first.focus(), 60);
    else { content.tabIndex = -1; content.focus({ preventScroll: true }); }
  });
}
/** Cierra el diálogo superior (botón Atrás de Android). Devuelve true si cerró alguno. */
export function closeTopModal() {
  const m = openModals[openModals.length - 1];
  if (m && m.dismissable) { m.close(undefined); return true; }
  return !!m;
}
export function hasOpenModal() { return openModals.length > 0; }

export function confirmDialog(message, { title = '¿Seguro?', ok = 'Aceptar', danger = false } = {}) {
  return modal({ title, body: message, actions: [{ label: 'Cancelar', value: false }, { label: ok, value: true, primary: !danger, danger }] });
}

export function promptDialog({ title, label, value = '', type = 'text', placeholder = '', ok = 'Aceptar', multiline = false }) {
  const input = multiline
    ? h('textarea', { class: 'input', placeholder }, value)
    : h('input', { class: 'input', type, value, placeholder });
  const body = h('label', { class: 'field' }, label ? h('span', {}, label) : null, input);
  return modal({
    title, body,
    actions: [{ label: 'Cancelar', value: null }, { label: ok, primary: true, value: () => input.value }],
    onOpen: (_, close) => {
      if (!multiline) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); close(input.value); } });
      if (type === 'text') setTimeout(() => input.select(), 80);
    },
  });
}

/** Formulario genérico: fields = [{key,label,type,value,options,min,max,step}] → objeto con valores o null. */
export function formDialog({ title, fields, ok = 'Aceptar', intro }) {
  const inputs = {};
  const body = h('div', {}, intro ? h('p', { class: 'muted', style: { marginTop: 0 } }, intro) : null);
  for (const f of fields) {
    let input;
    if (f.type === 'select') {
      input = h('select', { class: 'input' }, f.options.map((o) => h('option', { value: o.value, selected: o.value === f.value }, o.label)));
    } else if (f.type === 'seg') {
      let cur = f.value;
      input = h('div', { class: 'seg', role: 'group' });
      for (const o of f.options) {
        const b = h('button', { type: 'button', 'aria-pressed': String(o.value === cur), onclick: () => {
          cur = o.value; for (const x of input.children) x.setAttribute('aria-pressed', String(x === b));
        } }, o.label);
        input.append(b);
      }
      Object.defineProperty(input, 'value', { get: () => cur });
    } else if (f.type === 'checkbox') {
      input = h('input', { type: 'checkbox', checked: !!f.value });
      body.append(h('label', { class: 'check' }, input, f.label));
      inputs[f.key] = input; continue;
    } else if (f.type === 'textarea') {
      input = h('textarea', { class: 'input', placeholder: f.placeholder || '' }, f.value || '');
    } else if (f.type === 'range') {
      const out = h('b', {}, String(f.value));
      input = h('input', { type: 'range', min: f.min, max: f.max, step: f.step || 1, value: f.value, oninput: () => { out.textContent = input.value + (f.unit || ''); } });
      out.textContent = f.value + (f.unit || '');
      body.append(h('label', { class: 'field' }, h('span', { class: 'row' }, f.label, h('span', { class: 'grow' }), out), input));
      inputs[f.key] = input; continue;
    } else {
      input = h('input', { class: 'input', type: f.type || 'text', value: f.value ?? '', placeholder: f.placeholder || '', min: f.min, max: f.max, step: f.step });
    }
    body.append(h('label', { class: 'field' }, h('span', {}, f.label), input, f.hint ? h('span', { class: 'small' }, f.hint) : null));
    inputs[f.key] = input;
  }
  return modal({
    title, body,
    actions: [{ label: 'Cancelar', value: null }, {
      label: ok, primary: true, value: () => {
        const out = {};
        for (const f of fields) {
          const el = inputs[f.key];
          out[f.key] = f.type === 'checkbox' ? el.checked : (f.type === 'number' || f.type === 'range') ? Number(el.value) : el.value;
        }
        return out;
      },
    }],
  });
}

/** Menú de opciones como hoja inferior. items = [{label, icon, value, danger}] */
export function menuDialog(title, items) {
  const list = h('div', { class: 'list' });
  return modal({
    title, body: list,
    actions: [{ label: 'Cerrar', value: null }],
    onOpen: (_, close) => {
      for (const it of items) {
        if (!it) continue;
        list.append(h('button', { class: 'item', type: 'button', style: it.danger ? { color: 'var(--danger)' } : null, onclick: () => close(it.value) },
          it.icon ? h('span', { html: icon(it.icon) }) : null,
          h('span', { class: 'meta' }, h('span', { class: 'name' }, it.label), it.sub ? h('span', { class: 'sub', style: { display: 'block' } }, it.sub) : null)));
      }
    },
  });
}

/* ---------- Progreso ---------- */
export function progress(title, text = 'Preparando…', { onCancel } = {}) {
  const fill = h('div', { class: 'bar-fill indet' });
  const label = h('div', { class: 'small' }, text);
  const content = h('div', { class: 'modal progress-card', role: 'alertdialog', 'aria-busy': 'true' }, h('h2', {}, title), h('div', { class: 'bar-track' }, fill), label,
    onCancel ? h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: onCancel }, 'Cancelar')) : null);
  const back = h('div', { class: 'modal-back', style: { zIndex: 150 } }, content);
  document.body.append(back);
  return {
    set(frac, msg) {
      if (frac == null) fill.classList.add('indet');
      else { fill.classList.remove('indet'); fill.style.width = Math.max(2, Math.min(100, frac * 100)) + '%'; }
      if (msg) label.textContent = msg;
    },
    close() { back.remove(); },
  };
}

/** Espera un fotograma para que la interfaz se actualice durante tareas largas. */
export const tick = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/* ---------- Selección de archivos ---------- */
export async function pickFiles({ accept = '', multiple = false, capture = null, prompt = 'Elige el archivo que quieres usar.' } = {}) {
  // El navegador solo abre el selector tras un toque: si se llega desde un atajo de la app, se pide aquí.
  if (navigator.userActivation && !navigator.userActivation.isActive) {
    const go = await modal({ title: 'Elegir archivo', body: prompt, actions: [{ label: 'Cancelar', value: false }, { label: 'Elegir', value: true, primary: true }] });
    if (!go) return [];
  }
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, multiple, capture, style: { position: 'fixed', left: '-1000px', top: '0' } });
    let done = false;
    const finish = (files) => { if (done) return; done = true; input.remove(); resolve(files); };
    input.addEventListener('change', () => finish([...(input.files || [])]));
    input.addEventListener('cancel', () => finish([]));
    document.body.append(input);
    input.click();
  });
}

export function readAsArrayBuffer(blob) { return blob.arrayBuffer(); }
export async function readAsText(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  // UTF-8 con o sin BOM; si falla, Windows-1252 (habitual en CSV de Excel en español)
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, ''); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}
export function blobToDataURL(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
}
export function dataURLToBytes(url) {
  const [head, data] = url.split(',');
  const bin = head.includes('base64') ? atob(data) : decodeURIComponent(data);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function loadImage(src) {
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('Imagen no válida')); img.src = src; });
}
export function canvasToBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen'))), type, quality));
}
