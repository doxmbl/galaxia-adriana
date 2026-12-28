// El cifrado de los avisos, abierto como lo haría el teléfono (RFC 8291). node --test
const test = require('node:test'), a = require('node:assert/strict'), c = require('node:crypto');
const de64 = s => Buffer.from(s, 'base64url'), hkdf = (i, s, n, l) => Buffer.from(c.hkdfSync('sha256', i, s, n, l));
const telefono = () => { const e = c.createECDH('prime256v1'); e.generateKeys(); const auth = c.randomBytes(16); return { e, auth, s: { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } } }; };
const abrir = (t, b) => {
  const sal = b.subarray(0, 16), suya = b.subarray(21, 86), ikm = hkdf(t.e.computeSecret(suya), t.auth, Buffer.concat([Buffer.from('WebPush: info\0'), t.e.getPublicKey(), suya]), 32);
  const d = c.createDecipheriv('aes-128-gcm', hkdf(ikm, sal, 'Content-Encoding: aes128gcm\0', 16), hkdf(ikm, sal, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(b.subarray(-16));
  const p = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]); a.equal(p.at(-1), 2); return p.subarray(0, -1).toString();
};
module.exports = { telefono, abrir };
test('el teléfono puede abrir el aviso y Apple comprobar la firma', async () => {
  const { empujar } = await import('../publicar/avisos/empuje.js'), t = telefono(), k = c.generateKeyPairSync('ec', { namedCurve: 'P-256' }), j = k.privateKey.export({ format: 'jwk' }); let q;
  a.equal(await empujar(t.s, { titulo: 'Luna', texto: 'te regaló 5 rosas 🌹' }, JSON.stringify(j), async (u, x) => { q = [u, x]; return { status: 201 }; }), 201);
  a.equal(q[0], t.s.endpoint); a.deepEqual(JSON.parse(abrir(t, Buffer.from(q[1].body))), { titulo: 'Luna', texto: 'te regaló 5 rosas 🌹' });
  const [, jwt, pub] = /^vapid t=(\S+), k=(\S+)$/.exec(q[1].headers.authorization), [x, y, z] = jwt.split('.'); a.equal(JSON.parse(de64(y)).aud, 'https://web.push.apple.com');
  a.ok(c.verify('sha256', Buffer.from(`${x}.${y}`), { key: k.publicKey, dsaEncoding: 'ieee-p1363' }, de64(z))); a.equal(de64(pub).length, 65);
});
test('solo manda a servicios de avisos', async () => {
  const { valida } = await import('../publicar/avisos/empuje.js'), { s } = telefono(); a.deepEqual(valida(s), s);
  for (const endpoint of ['http://web.push.apple.com/a', 'https://web.push.apple.com.malo.com/a', 'https://127.0.0.1/a', 'https://web.push.apple.com:8443/a', 'https://x@web.push.apple.com/a', '']) a.equal(valida({ ...s, endpoint }), null, endpoint);
  a.equal(valida({ endpoint: s.endpoint }), null); a.equal(valida({}), null);
});
