// 휴대폰 알림 시험: node test-push.js. 진짜 Supabase나 알림 서버에는 아무것도 보내지 않음(fetch를 가짜로 바꿈)
const assert = require('assert'), C = require('crypto'), fs = require('fs');
const b64 = (b) => Buffer.from(b).toString('base64url'), un = (s) => Buffer.from(s, 'base64url');
const server = C.createECDH('prime256v1'); server.generateKeys();
Object.assign(process.env, { PUSH_KEY: b64(Buffer.from(server.getPrivateKey('hex').padStart(64, '0'), 'hex')), SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'test', CRON_SECRET: 'pass', SITE_URL: 'https://site.test' });
const P = require('./api/_push.js'), push = require('./api/push.js'), notify = require('./api/notify.js'), saves = require('./api/saves.js'), message = require('./api/message.js');

// 1. RFC 8291 부록 A의 예제와 같은 값이 나오는지
{
  const as = C.createECDH('prime256v1'); as.setPrivateKey(un('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'));
  assert.equal(b64(P.seal('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', un('DGv6ra1nlYgDCS1FRnbzlw'), as)),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
}
for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://127.0.0.1/x', '', null]) assert(!P.okEndpoint(bad), `${bad}`);
for (const good of ['https://fcm.googleapis.com/fcm/send/a', 'https://web.push.apple.com/a', 'https://updates.push.services.mozilla.com/a', 'https://wns2-pn1p.notify.windows.com/a']) assert(P.okEndpoint(good), good);

// 2. 가짜 휴대폰, 표, 사이트
const phone = (name) => { const e = C.createECDH('prime256v1'); e.generateKeys(); const auth = C.randomBytes(16); return { e, auth, sub: { endpoint: `https://fcm.googleapis.com/${name}`, keys: { p256dh: b64(e.getPublicKey()), auth: b64(auth) } } }; };
const phones = {}, rows = new Map(), hearts = new Set(), got = [], status = {};
const hm = (k, ...L) => C.createHmac('sha256', k).update(Buffer.concat(L)).digest();
function open(ph, b) { // 휴대폰 쪽 풀기
  const salt = b.subarray(0, 16), them = b.subarray(21, 86), one = Buffer.from([1]), ikm = hm(hm(ph.auth, ph.e.computeSecret(them)), Buffer.from('WebPush: info\0'), ph.e.getPublicKey(), them, one), prk = hm(salt, ikm);
  const d = C.createDecipheriv('aes-128-gcm', hm(prk, Buffer.from('Content-Encoding: aes128gcm\0'), one).subarray(0, 16), hm(prk, Buffer.from('Content-Encoding: nonce\0'), one).subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(b.subarray(86, -16)), d.final()]).subarray(0, -1));
}
const reply = (s, b = '') => new Response(s === 204 ? null : b, { status: s });
const users = { 'a.b.c': { id: 'u1', app_metadata: { provider: 'google' } }, 'a.b.d': { id: 'u2', is_anonymous: true, app_metadata: {} } };
let mails = {}; // 메시지 번호 → 보낸 사람 등(message-push.sql의 message_phones가 돌려주는 것)
let posted = []; // 중개사와 집주인이 올린 매물. null이면 읽지 못함
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (u.host === 'site.test' && u.pathname === '/api/listed') return posted === null ? reply(500) : reply(200, `window.LISTED=${JSON.stringify(posted)};window.LISTED_OK=true;`);
  if (u.host === 'site.test') { const f = `${__dirname}/public${u.pathname}`; return fs.existsSync(f) ? reply(200, fs.readFileSync(f, 'utf8')) : u.pathname.endsWith('commute.js') ? reply(200, 'window.COMMUTE={}') : reply(404); }
  if (u.host === 'db.test' && u.pathname === '/auth/v1/user') { const who = users[o.headers.authorization.slice(7)]; return who ? reply(200, JSON.stringify(who)) : reply(401); }
  if (u.host === 'db.test') {
    assert.equal(o.headers.apikey, 'test');
    if (u.pathname.endsWith('/rpc/message_phones')) { const m = mails[JSON.parse(o.body).message]; return reply(200, JSON.stringify(m ? [...rows.values()].filter((r) => r.member === m.to).map((r) => ({ ...m, endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth, lang: r.lang })) : [])); }
    if (u.pathname.endsWith('/rpc/home_counts')) { // push.sql의 home_counts와 같은 셈
      const n = {}, add = (h, i) => ((n[h] ||= [0, 0])[i]++);
      hearts.forEach((k) => add(k.split(' ')[1], 0)); rows.forEach((r) => r.favs.forEach((f) => add(f.id, 1)));
      return reply(200, JSON.stringify(Object.entries(n).map(([h, [a, b]]) => ({ home: +h, saves: a, alerts: b }))));
    }
    if (u.pathname.endsWith('/home_saves')) { const b = o.body && JSON.parse(o.body), k = (q) => u.searchParams.get(q).slice(3); o.method === 'POST' ? hearts.add(`${b.who} ${b.home}`) : hearts.delete(`${k('who')} ${k('home')}`); return reply(204); }
    const id = u.searchParams.get('endpoint')?.replace(/^(eq|gt)\./, ''), b = o.body && JSON.parse(o.body);
    if (o.method === 'POST') rows.set(b.endpoint, b); else if (o.method === 'DELETE') rows.delete(id); else if (o.method === 'PATCH') Object.assign(rows.get(id), b);
    return o.method === 'GET' ? reply(200, JSON.stringify([...rows.values()])) : reply(204);
  }
  const name = u.pathname.slice(1), [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(o.headers.authorization), [h, c, s] = t.split('.'), claim = JSON.parse(un(c)), pub = un(k);
  assert.equal(k, P.publicKey()); assert.equal(claim.aud, u.origin); assert(claim.exp > Date.now() / 1000 && claim.exp < Date.now() / 1000 + 86400);
  assert(C.verify('sha256', Buffer.from(`${h}.${c}`), { key: C.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)) } }), dsaEncoding: 'ieee-p1363' }, un(s)), '서명');
  if (status[name]) return reply(status[name]);
  got.push([name, open(phones[name], Buffer.from(o.body))]); return reply(201);
};
const call = async (fn, req) => { let r = {}; const res = { setHeader() {}, status(s) { r.status = s; return this; }, json(b) { r.body = b; return this; } }; await fn({ method: 'POST', query: {}, ...req }, res); return r; };
let ip = 0;
const post = (body, origin = 'https://site.test') => call(push, { headers: { origin, host: 'site.test', 'x-real-ip': `${ip++}` }, body }), run = (q = {}, pass = 'pass') => call(notify, { method: 'GET', query: q, headers: { authorization: `Bearer ${pass}` } });
const cond = (o) => ({ u: '전남대학교', fee: null, dep: null, limit: null, forms: [], extra: [], ...o });

(async () => {
  const at = require('./api/_homes.js')('https://site.test'), H = await at('ko'), all = H.ids, bed = cond({ fee: 40, extra: [['bed', true]] });
  const fits = [...H.fits('x', [bed]).keys()], women = [...H.fits('f', [cond({ extra: [['women', true]] })]).keys()];
  assert(fits.length > 5 && women.length > 0); assert.equal(H.fits('x', [cond({ extra: [['women', true]] })]).size, 0);
  console.log('월세 40 이하, 침대:', fits.length, '여성 전용:', women.length);
  const on = async (name, extra) => { phones[name] = phone(name); const r = await post({ sub: phones[name].sub, lang: 'ko', sex: 'x', known: all, list: [bed], ...extra }); assert.equal(r.status, 200, name); };
  // 켜기와 잘못된 요청
  await on('new', { known: all.filter((i) => i !== fits[0]) }); await on('vi', { lang: 'vi', known: all.filter((i) => !fits.slice(0, 2).includes(i)) }); await on('same'); await on('gone', { known: [] }); await on('down', { known: [] });
  await on('man', { list: [cond({})], known: all.filter((i) => i !== women[0]) });
  const ok = { sub: phones.new.sub, lang: 'ko', known: all, list: [bed] };
  assert.equal((await post(ok, 'https://evil.com')).status, 403);
  for (const bad of [{ list: Array(11).fill(bed) }, { list: [{ ...bed, fee: 'x' }] }, { list: [{ ...bed, extra: [['bed', { a: 1 }]] }] }, { known: ['1'] }, { sub: { ...ok.sub, endpoint: 'https://evil.com/a' } }, { sub: {} }]) assert.equal((await post({ ...ok, ...bad })).status, 400, JSON.stringify(bad));
  // 보내기
  assert.equal((await run({}, 'wrong')).status, 401); assert.equal(got.length, 0);
  status.gone = 410; status.down = 500;
  assert.deepEqual((await run()).body, { ok: 2, gone: 1, fail: 1, none: 2 });
  const by = Object.fromEntries(got); console.log(by);
  assert.deepEqual(Object.keys(by).sort(), ['new', 'vi']); assert.equal(by.new.home, fits[0]); assert.match(by.vi.title, /2 phòng/);
  assert(!rows.has(phones.gone.sub.endpoint)); assert.equal(rows.get(phones.down.sub.endpoint).known.length, 0);
  // 다시 불러도 같은 방을 또 알리지 않고, 실패한 휴대폰은 다시 보냄
  got.length = 0; delete status.down; await run(); assert.deepEqual(got.map((g) => g[0]), ['down']);
  got.length = 0; await run(); assert.equal(got.length, 0);
  // 시연: 조건이 맞는 휴대폰에만, 여러 번 가능
  await run({ test: String(fits[3]) }); await run({ test: String(fits[3]) }); assert.equal(got.filter((g) => g[0] === 'new' && g[1].home === fits[3]).length, 2);
  assert.equal((await run({ test: '99999' })).status, 400);
  // 찜한 매물: 내림, 오름, 내려감, 여러 개, 그대로. 새 방과 함께 있으면 둘 다
  const box = {}; require('vm').runInNewContext(fs.readFileSync(`${__dirname}/public/data/homes.js`, 'utf8'), { window: box });
  const saved = (i, d = {}) => { const h = box.HOMES[i], f = { id: h.id, rent: h.rent, dep: h.dep, fee: h.fee, name: `${h.town} 방` }; Object.entries(d).forEach(([k, v]) => { f[k] = k === 'id' ? v : f[k] + v; }); return f; };
  rows.clear(); got.length = 0; status.gone = 0;
  const F = { list: [], favs: [saved(0, { rent: 3 })] };
  await on('f-down', F); await on('f-up', { ...F, lang: 'en', favs: [saved(1, { dep: -100 })] }); await on('f-gone', { ...F, lang: 'vi', favs: [saved(2, { id: 9999 })] });
  await on('f-many', { ...F, favs: [saved(3, { fee: 2 }), saved(4, { id: 9998 }), saved(5)] }); await on('f-same', { ...F, favs: [saved(6)] }); await on('f-both', { ...F, list: [bed], known: all.filter((i) => i !== fits[0]) });
  status['f-down'] = 500;
  assert.deepEqual((await run()).body, { ok: 5, gone: 0, fail: 1, none: 1 });
  console.log(Object.fromEntries(got.filter((g) => g[1].saved)));
  const say = (n) => got.filter((g) => g[0] === n).map((g) => g[1]);
  assert.match(say('f-up')[0].title, /price changed/); assert.match(say('f-gone')[0].title, /gỡ/); assert.equal(say('f-gone')[0].home, 0); assert.match(say('f-many')[0].title, /2개/); assert.equal(say('f-both').length, 2);
  assert.equal(rows.get(phones['f-many'].sub.endpoint).favs.length, 2); assert.equal(rows.get(phones['f-gone'].sub.endpoint).favs.length, 0);
  got.length = 0; status['f-down'] = 0; await run(); assert.deepEqual(got.map((g) => g[0]), ['f-down']); assert.match(got[0][1].title, /내렸습니다/); assert.equal(got[0][1].home, box.HOMES[0].id);
  got.length = 0; await run(); assert.equal(got.length, 0);
  const id = box.HOMES[6].id;
  await run({ test: String(id), kind: 'price' }); await run({ test: String(id), kind: 'gone' }); assert.deepEqual(got.map((g) => [g[0], /내렸습니다|내려갔습니다/.exec(g[1].title)[0]]), [['f-same', '내렸습니다'], ['f-same', '내려갔습니다']]);
  got.length = 0; await run(); assert.equal(got.length, 0); assert.equal((await run({ kind: 'gone' })).status, 400);
  for (const bad of [{ favs: [{ id: 1 }] }, { favs: Array(61).fill(saved(0)) }, { favs: [{ ...saved(0), name: 'x'.repeat(81) }] }]) assert.equal((await post({ ...ok, ...bad })).status, 400, JSON.stringify(bad).slice(0, 80));
  // 올린 매물(100000번부터): 새로 올라오면 알리고, 읽지 못한 날에는 내려갔다고 하지 않고, 정말 내려가면 알림
  const put = { ...box.HOMES.find((h) => h.id === fits[0]), id: 100007, real: { by: 'agent' } };
  rows.clear(); got.length = 0; posted = [put]; await on('p-new'); await on('p-fav', { ...F, favs: [{ ...saved(0), id: 100007, rent: put.rent, dep: put.dep, fee: put.fee }], known: [...all, 100007] });
  await run(); assert.deepEqual(got.map((g) => [g[0], g[1].home]), [['p-new', 100007]]);
  got.length = 0; posted = null; await run(); assert.equal(got.length, 0); assert(rows.get(phones['p-new'].sub.endpoint).known.includes(100007)); assert.equal(rows.get(phones['p-fav'].sub.endpoint).favs.length, 1);
  posted = [put]; await run(); assert.equal(got.length, 0);
  posted = []; await run(); assert.deepEqual(got.map((g) => [g[0], /내려갔습니다/.test(g[1].title)]), [['p-fav', true]]);
  rows.clear(); got.length = 0; await on('f-same', { ...F, favs: [saved(6)] });
  // 찜한 사람 수
  const like = (body, origin = 'https://site.test') => call(saves, { headers: { origin, host: 'site.test', 'x-real-ip': 'like' }, body }), A = C.randomUUID(), B = C.randomUUID();
  await like({ who: A, home: id, on: true }); await like({ who: A, home: id, on: true }); await like({ who: B, home: id, on: true });
  const counts = async () => (await call(saves, { method: 'GET', headers: {} })).body.list.find((r) => r[0] === id);
  assert.deepEqual(await counts(), [id, 2, 1]); await like({ who: B, home: id, on: false }); assert.deepEqual(await counts(), [id, 1, 1]);
  for (const bad of [{ who: 'x', home: 1, on: true }, { who: A, home: '1', on: true }, { who: A, home: 1 }]) assert.equal((await like(bad)).status, 400);
  assert.equal((await like({ who: A, home: 1, on: true }, 'https://evil.com')).status, 403);
  await on('new');
  // 메시지: 로그인한 사람만 켜고, 계정 번호는 로그인 증명에서 앎. 조건과 찜이 없어도 켜짐
  const S = 'c0c0c0c0-1111-2222-3333-444444444444', hook = (body, pass = 'pass') => call(message, { headers: { authorization: `Bearer ${pass}` }, body });
  const ins = (id) => ({ type: 'INSERT', table: 'direct_messages', schema: 'public', record: { id, body: '비밀 내용' }, old_record: null });
  const msgOn = (name, token, extra) => { phones[name] ||= phone(name); return call(push, { headers: { origin: 'https://site.test', host: 'site.test', 'x-real-ip': name, ...(token && { authorization: `Bearer ${token}` }) }, body: { sub: phones[name].sub, lang: 'ko', known: [], list: [], favs: [], msg: true, ...extra } }); };
  rows.clear(); got.length = 0;
  assert.equal((await msgOn('m1')).status, 401); assert.equal((await msgOn('m1', 'a.b.d')).status, 401); assert.equal((await msgOn('m1', 'x.y.z')).status, 401); assert.equal(rows.size, 0);
  assert.equal((await msgOn('m1', 'a.b.c', { member: 'u9' })).status, 200); assert.equal((await msgOn('m2', 'a.b.c', { lang: 'vi' })).status, 200); await on('other');
  assert.equal(rows.get(phones.m1.sub.endpoint).member, 'u1'); assert.equal(rows.get(phones.other.sub.endpoint).member, null);
  mails = { 7: { to: 'u1', sender: S, name: '민지', ask: false, unread: 1, loud: true }, 8: { to: 'u1', sender: S, name: '민지', ask: true, unread: 3, loud: false } };
  assert.equal((await hook(ins(7), 'wrong')).status, 401); assert.equal(got.length, 0);
  assert.deepEqual((await hook(ins(7))).body, { ok: 2, gone: 0, fail: 0 });
  const m = Object.fromEntries(got); console.log(m); assert.deepEqual(Object.keys(m).sort(), ['m1', 'm2']);
  assert.deepEqual(m.m1, { talk: S, lang: 'ko', loud: true, title: '민지님이 메시지를 보냈습니다', body: '' }); assert.match(m.m2.title, /đã gửi/); assert(!JSON.stringify(got).includes('비밀'));
  got.length = 0; await hook(ins(8)); assert.deepEqual(got[0][1], { talk: S, lang: 'ko', loud: false, title: '새 매물 문의가 왔습니다', body: '보낸 사람: 민지 · 안 읽은 메시지 3개' });
  got.length = 0; assert.deepEqual((await hook(ins(99))).body, { ok: 0, gone: 0, fail: 0 }); // 이미 읽었거나 지운 메시지
  for (const bad of [{}, { ...ins(7), type: 'DELETE' }, { ...ins(7), table: 'posts' }, ins('x'), ins(-1), undefined]) assert.equal((await hook(bad)).status, 400);
  status.m2 = 410; await hook(ins(7)); assert(!rows.has(phones.m2.sub.endpoint)); assert(rows.has(phones.m1.sub.endpoint));
  await msgOn('m1', '', { msg: false }); assert.equal(rows.get(phones.m1.sub.endpoint).member, null); got.length = 0; await hook(ins(7)); assert.equal(got.length, 0); // 메시지만 끔
  await run(); assert.equal(got.filter((g) => g[0] === 'm1').length, 0); // 조건도 찜도 없는 휴대폰에는 아무것도 보내지 않음
  await on('new');
  // 끄기
  assert.equal((await post({ off: phones.new.sub.endpoint })).status, 200); assert(!rows.has(phones.new.sub.endpoint));
  // 키를 넣기 전
  delete process.env.PUSH_KEY; assert.equal(P.publicKey(), ''); assert.equal((await post(ok)).status, 503); assert.equal((await run()).status, 503); assert.equal((await hook(ins(7))).status, 503); assert.equal((await call(saves, { method: 'GET', headers: {} })).status, 503);
  console.log('모두 통과');
})().catch((e) => { console.error(e); process.exit(1); });
