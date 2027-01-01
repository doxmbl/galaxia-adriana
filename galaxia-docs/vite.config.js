import { defineConfig } from 'vite';
import { readdirSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

// Genera dist/sw.js con la lista de archivos a guardar en caché (modo sin conexión).
function serviceWorkerPlugin() {
  let outDir = 'dist';
  return {
    name: 'galaxia-sw',
    apply: 'build',
    configResolved(cfg) { outDir = cfg.build.outDir; },
    closeBundle() {
      const files = [];
      const walk = (dir) => {
        for (const name of readdirSync(dir)) {
          const p = join(dir, name);
          if (statSync(p).isDirectory()) walk(p);
          else files.push(relative(outDir, p).split('\\').join('/'));
        }
      };
      walk(outDir);
      const list = files.filter((f) => f !== 'sw.js' && !f.endsWith('.map')
        && !/^traductor\/[a-z]+-[a-z]+\//.test(f)); // los idiomas del traductor se guardan al usarlos
      const hash = createHash('sha1');
      for (const f of list) hash.update(f + statSync(join(outDir, f)).size);
      const version = hash.digest('hex').slice(0, 12);
      const tpl = readFileSync('scripts/sw-template.js', 'utf8');
      const out = tpl
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(['./', ...list]));
      writeFileSync(join(outDir, 'sw.js'), out);
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  worker: { format: 'es' },
  plugins: [serviceWorkerPlugin()],
});
