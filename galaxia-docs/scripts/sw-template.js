// Service worker generado al compilar: guarda la app para usarla sin conexión.
const VERSION = '__VERSION__';
const CACHE = 'galaxia-docs-' + VERSION;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('galaxia-docs-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // «Compartir → Docs Propio» desde otras apps: se guarda el archivo y se abre la app
  if (req.method === 'POST' && new URL(req.url).searchParams.has('compartir')) {
    event.respondWith((async () => {
      try {
        const form = await req.formData();
        const cache = await caches.open('galaxia-compartido');
        for (const [i, f] of form.getAll('archivos').entries()) {
          await cache.put(`./compartido/${Date.now()}-${i}`, new Response(f, { headers: { 'x-nombre': encodeURIComponent(f.name || 'documento'), 'content-type': f.type || 'application/octet-stream' } }));
        }
      } catch (e) { /* se abre la app igualmente */ }
      return Response.redirect('./?compartido=1', 303);
    })());
    return;
  }
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => {
        if (req.mode === 'navigate') return caches.match('./');
        throw new Error('Sin conexión');
      });
    })
  );
});
