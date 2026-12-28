// Sirve la página y la app desde R2. Cada publicación va en su propia carpeta: el cambio es de golpe.
const VERSION = '__VERSION__', APP = '__APP__';
const APKS = { '/descargar': `${APP}.apk`, '/descargar-32': `${APP}-32.apk` }; // la segunda, para teléfonos de 32 bits
const TIPOS = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json',
  webmanifest: 'application/manifest+json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', woff2: 'font/woff2', ttf: 'font/ttf', txt: 'text/plain; charset=utf-8',
};
const SUELTAS = new Set(['lector']);
// En el lector hay sesiones y el panel del administrador: solo corre código propio y solo habla con estos servidores.
const SOLO_LO_MIO = "default-src 'self'; frame-src 'self' https://www.youtube-nocookie.com; connect-src 'self' https://mqkhkywzedvcnlgbdlou.supabase.co wss://ws.eulerstream.com; img-src 'self' data: blob:; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";

export default {
  async fetch(pedido, env) {
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    const { pathname, search } = new URL(pedido.url);
    const app = Object.hasOwn(APKS, pathname) && APKS[pathname];
    // Direcciones limpias: /lector y /juegos/, nunca con .html. Las antiguas siguen llevando a su sitio.
    if (pathname.endsWith('.html')) return Response.redirect(new URL(pathname.replace(/(index)?\.html$/, '') + search, pedido.url).href, 301);
    let ruta; try { ruta = decodeURIComponent(pathname).slice(1); } catch { return new Response('No encontrado', { status: 404 }); }
    if (ruta.endsWith('/') || !ruta) ruta += 'index.html';
    else if (SUELTAS.has(ruta)) ruta += '.html';
    else if (!app && !ruta.split('/').pop().includes('.')) return Response.redirect(new URL(pathname + '/' + search, pedido.url).href, 302);

    const clave = app ? `apk/${app}` : `web/${VERSION}/${ruta}`, tipo = ruta.split('.').pop().toLowerCase();
    const solo = pedido.method === 'HEAD', rango = !solo && pedido.headers.has('range');
    let o;
    try { o = solo ? await env.APPS.head(clave) : await env.APPS.get(clave, { onlyIf: pedido.headers, ...(rango && { range: pedido.headers }) }); }
    catch { return new Response(null, { status: 416 }); }
    if (!o) return new Response('No encontrado', { status: 404, headers: { 'content-type': TIPOS.txt } });

    const h = new Headers({
      'content-type': app ? 'application/vnd.android.package-archive' : TIPOS[tipo] || 'application/octet-stream',
      'cache-control': app || /^(html|js|css|webmanifest)$/.test(tipo) ? 'no-cache' : 'public, max-age=86400',
      etag: o.httpEtag, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN',
      'referrer-policy': 'strict-origin-when-cross-origin',
    });
    if (ruta === 'lector.html') h.set('content-security-policy', SOLO_LO_MIO);
    if (app) h.set('content-disposition', `attachment; filename="${app}"`);
    if (!solo && !o.body) return new Response(null, { status: 304, headers: h });
    if (rango && o.range) {
      const desde = o.range.offset ?? 0, largo = o.range.length ?? o.size - desde;
      h.set('content-range', `bytes ${desde}-${desde + largo - 1}/${o.size}`); h.set('content-length', String(largo));
      return new Response(o.body, { status: 206, headers: h });
    }
    h.set('content-length', String(o.size));
    return new Response(solo ? null : o.body, { headers: h });
  },
};
