/* Vive fuera de la página. Trae los avisos que bajan encima del juego y guarda lo justo (menos de 1 MB) para que la web abra al momento, también con mala señal. */
const GUARDA = 'doxeombl-web', PAGINAS = /^\/(lector|juegos\/)$/, FIJOS = /^\/(letra\/[\w-]+\.woff2|img\/(nombre|emblema)\.webp)$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

/** Primero la de internet, para tener siempre lo último. Si en tres segundos no llega, la guardada. */
async function pagina(pedido, ruta) {
  const c = await caches.open(GUARDA), guardada = await c.match(ruta);
  const nueva = fetch(pedido).then(async r => {
    if (r.ok && !r.redirected && /text\/html/.test(r.headers.get('content-type'))) {
      const copia = r.clone(), v = /\?v=(\w+)/.exec(await r.clone().text())?.[1];
      // Lo de versiones anteriores ya no sirve: no se queda ocupando sitio.
      if (v) { await c.put(ruta, copia); for (const k of await c.keys()) { const x = new URL(k.url).search; if (x && x !== '?v=' + v) await c.delete(k); } }
    }
    return r;
  });
  if (!guardada) return nueva; nueva.catch(() => {});
  return Promise.race([nueva.catch(() => guardada), new Promise(r => setTimeout(r, 3000, guardada))]).then(r => r.status >= 500 ? guardada : r);
}
async function fijo(pedido, seguro) {
  const c = await caches.open(GUARDA), hay = await c.match(pedido); if (hay) return hay;
  const r = await fetch(pedido); if (r.status === 200 && (!seguro || /immutable/.test(r.headers.get('cache-control')))) c.put(pedido, r.clone()).catch(() => {}); return r;
}
self.addEventListener('fetch', e => {
  const p = e.request, u = new URL(p.url); if (p.method !== 'GET' || u.origin !== self.location.origin || p.headers.has('range')) return;
  if (p.mode === 'navigate') { if (PAGINAS.test(u.pathname)) e.respondWith(pagina(p, u.pathname)); }
  else if (/^\?v=\w+$/.test(u.search)) e.respondWith(fijo(p, true)); else if (!u.search && FIJOS.test(u.pathname)) e.respondWith(fijo(p));
});

// Tocar un aviso vuelve a DoxeoMbl.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* sin texto */ }
  // Apple quita el permiso si un envío no enseña nada: siempre sale algo.
  e.waitUntil(self.registration.showNotification(String(d.titulo || 'DoxeoMbl'), { body: String(d.texto || 'Hay novedades en tu live'), icon: 'img/icono-180.png', tag: 'doxeombl-' + Date.now() + Math.random(), silent: d.callado === true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow('lector')));
});
