// Ilustraciones de las pantallas vacías (una por función, con el color de su línea).
import { h } from '../ui.js';
import firma from '../assets/firma.webp';
import escaner from '../assets/escaner.webp';
import convertir from '../assets/convertir.webp';
import traducir from '../assets/traducir.webp';
import recientes from '../assets/recientes.webp';

const IMG = { firma, escaner, convertir, traducir, recientes };

const picture = (name) => h('img', { src: IMG[name], alt: '', width: 960, height: 540, decoding: 'async' });

/** Tarjeta con dibujo, título y una frase. Con onclick es un botón. */
export function illo(name, title, text, onclick) {
  const body = [picture(name), h('span', { class: 'illo-text' }, h('b', {}, title), text ? h('span', {}, text) : null)];
  return onclick ? h('button', { type: 'button', class: 'illo', onclick }, ...body) : h('div', { class: 'illo' }, ...body);
}

/** Solo el dibujo, como franja baja. */
export const banner = (name) => h('div', { class: 'illo banner' }, picture(name));
