/* Los avisos que bajan encima del juego. Tocar uno vuelve a DoxeoMbl. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* sin texto */ }
  // Apple quita el permiso si un envío no enseña nada: siempre sale algo.
  e.waitUntil(self.registration.showNotification(String(d.titulo || 'DoxeoMbl'), { body: String(d.texto || 'Hay novedades en tu live'), icon: 'img/icono-180.png', tag: 'doxeombl-' + Date.now() + Math.random(), silent: d.callado === true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow('lector')));
});
