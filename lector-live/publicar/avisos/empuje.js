// Manda un aviso cifrado al teléfono (Web Push: RFC 8291 y 8292). Solo a los servidores de Apple, Google, Mozilla y Microsoft.
const te = new TextEncoder(), junta = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const derivar = async (ikm, salt, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

/** La suscripción tal cual, si es de un servicio de avisos conocido; si no, null. */
export function valida(s) {
  let u; try { u = new URL(s.endpoint); } catch { return null; }
  if (u.protocol !== 'https:' || u.port || u.username || !/^(web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname)) return null;
  const { p256dh, auth } = s.keys || {}; if (!/^[\w-]{87}=?$/.test(p256dh) || !/^[\w-]{22}(==)?$/.test(auth) || u.href.length > 1000) return null;
  return { endpoint: u.href, keys: { p256dh, auth } };
}
export async function cifrar(texto, { p256dh, auth }) {
  const suya = de64(p256dh), mia = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), publica = new Uint8Array(await crypto.subtle.exportKey('raw', mia.publicKey));
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, mia.privateKey, 256));
  const ikm = await derivar(comun, de64(auth), junta(te.encode('WebPush: info\0'), suya, publica), 32), sal = crypto.getRandomValues(new Uint8Array(16));
  const clave = await derivar(ikm, sal, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await derivar(ikm, sal, te.encode('Content-Encoding: nonce\0'), 12);
  const dentro = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', clave, 'AES-GCM', false, ['encrypt']), junta(te.encode(texto), new Uint8Array([2])));
  return junta(sal, new Uint8Array([0, 0, 16, 0, 65]), publica, new Uint8Array(dentro));
}
/** [llave]: la llave privada en JWK, como texto. Devuelve el código: 201 bien, 404 y 410 ya no existe. */
export async function empujar(suscripcion, datos, llave, traer = fetch) {
  const jwk = JSON.parse(llave), aud = new URL(suscripcion.endpoint).origin, publica = b64(junta(new Uint8Array([4]), de64(jwk.x), de64(jwk.y)));
  const cuerpo = [{ typ: 'JWT', alg: 'ES256' }, { aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://doxeombl-live.pages.dev' }].map(x => b64(te.encode(JSON.stringify(x)))).join('.');
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), te.encode(cuerpo));
  const r = await traer(suscripcion.endpoint, { method: 'POST', redirect: 'manual', headers: { authorization: `vapid t=${cuerpo}.${b64(firma)}, k=${publica}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '60', urgency: 'high' }, body: await cifrar(JSON.stringify(datos), suscripcion.keys) });
  if (r.status >= 400) console.error('Aviso rechazado', aud, r.status, (await r.text()).slice(0, 200)); return r.status;
}
