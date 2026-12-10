// Copia los recursos que pdf.js necesita (fuentes estándar, wasm, perfiles ICC) a public/pdfjs.
import { cpSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
const src = 'node_modules/pdfjs-dist';
const dst = 'public/pdfjs';
rmSync(dst, { recursive: true, force: true });
mkdirSync(dst, { recursive: true });
cpSync(`${src}/standard_fonts`, `${dst}/standard_fonts`, { recursive: true });
cpSync(`${src}/iccs`, `${dst}/iccs`, { recursive: true });
mkdirSync(`${dst}/wasm`, { recursive: true });
for (const f of readdirSync(`${src}/wasm`)) {
  if (f.startsWith('quickjs')) continue; // JavaScript de PDF: no se usa
  cpSync(`${src}/wasm/${f}`, `${dst}/wasm/${f}`);
}
console.log('Recursos de pdf.js copiados en', dst);
