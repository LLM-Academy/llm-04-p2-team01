// 휴대폰 알림(웹 푸시) 보내기. 바깥 꾸러미 없이 node의 crypto만 씀. 내용 암호화는 RFC 8291, 보내는 곳 증명(VAPID)은 RFC 8292
// 비밀키는 Vercel 환경 변수 PUSH_KEY에만 있음(만들기: node make-push-key.js). 화면이 쓰는 공개키는 build.js가 여기서 계산함
const C = require('crypto');
const b64 = (b) => Buffer.from(b).toString('base64url'), un = (s) => Buffer.from(s, 'base64url');
const hmac = (key, ...L) => C.createHmac('sha256', key).update(Buffer.concat(L)).digest();
const secret = () => (process.env.PUSH_KEY || '').trim();
const curve = (d) => { const e = C.createECDH('prime256v1'); d ? e.setPrivateKey(d) : e.generateKeys(); return e; };
const publicKey = () => /^[\w-]{43}$/.test(secret()) ? b64(curve(un(secret())).getPublicKey()) : '';
// 알림 주소는 사용자가 보내온 값이라, 브라우저 회사의 알림 서버일 때만 요청을 보냄
const HOSTS = /^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*notify\.windows\.com)$/;
function okEndpoint(s) { try { const u = new URL(s); return s.length <= 1000 && u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname); } catch { return false; } }
// salt, mine은 시험할 때만 넣음
function seal(text, p256dh, auth, salt = C.randomBytes(16), mine = curve()) {
  const them = un(p256dh), me = mine.getPublicKey(), one = Buffer.from([1]);
  const ikm = hmac(hmac(un(auth), mine.computeSecret(them)), Buffer.from('WebPush: info\0'), them, me, one);
  const prk = hmac(salt, ikm), key = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0'), one).subarray(0, 16), nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0'), one).subarray(0, 12);
  const c = C.createCipheriv('aes-128-gcm', key, nonce), size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([me.length]), me, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
function vapid(endpoint, contact) {
  const pub = un(publicKey()), key = C.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: secret(), x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)) } });
  const head = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contact }].map((o) => b64(JSON.stringify(o))).join('.');
  return `vapid t=${head}.${b64(C.sign('sha256', Buffer.from(head), { key, dsaEncoding: 'ieee-p1363' }))}, k=${b64(pub)}`;
}
// 돌려주는 값: ok 보냄, gone 받는 쪽이 알림을 꺼서 없어짐, fail 잠깐 안 됨
async function send(row, data, contact) {
  if (!okEndpoint(row.endpoint)) return 'gone';
  try {
    const r = await fetch(row.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body: seal(JSON.stringify(data), row.p256dh, row.auth),
      headers: { authorization: vapid(row.endpoint, contact), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400' } });
    if (!r.ok && r.status !== 404 && r.status !== 410) console.error('push', r.status, (await r.text()).slice(0, 200));
    return r.ok ? 'ok' : r.status === 404 || r.status === 410 ? 'gone' : 'fail';
  } catch (e) { console.error('push', e.name); return 'fail'; }
}
// ---- Supabase의 표(supabase/push.sql). 서버만 읽고 쓸 수 있어 비밀키(SUPABASE_SECRET_KEY)를 씀 ----
const DB = () => process.env.SUPABASE_URL || 'https://ajbhchvqyhpxpijgvtls.supabase.co';
async function db(method, path, body, prefer = 'return=minimal') {
  const key = (process.env.SUPABASE_SECRET_KEY || '').trim();
  const r = await fetch(`${DB()}/rest/v1/${path}`, { method, signal: AbortSignal.timeout(8000), body: body && JSON.stringify(body), headers: { apikey: key, 'content-type': 'application/json', prefer } });
  if (!r.ok) throw new Error(`${path.split('?')[0]} ${method} ${r.status}`);
  return method === 'GET' || path.startsWith('rpc/') ? r.json() : null;
}
const table = (method, query = '', ...rest) => db(method, `push_alerts${query}`, ...rest);
// 정해 둔 곳(Vercel의 crons, Supabase의 웹훅)에서 부른 것인지. 머리말에 Authorization: Bearer CRON_SECRET이 있어야 함
const same = (a, b) => C.timingSafeEqual(...[a, b].map((s) => C.createHash('sha256').update(s).digest()));
const pass = (req) => { const key = (process.env.CRON_SECRET || '').trim(); return !!key && same(req.headers.authorization || '', `Bearer ${key}`); };
const ready = () => !!publicKey() && !!process.env.SUPABASE_SECRET_KEY?.trim();
module.exports = { publicKey, okEndpoint, seal, vapid, send, db, table, ready, pass };
