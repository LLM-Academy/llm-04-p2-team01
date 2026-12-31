// 휴대폰 알림을 켜고 끔. 켜면 이 휴대폰의 알림 주소와 지켜보는 조건, 찜한 매물을 Supabase에 적고, 끄면 지움. 이름, 메일, 계정은 적지 않음
//   POST {sub, lang, sex, known, list, favs}  켜기, 조건이나 찜이 바뀌었을 때 고치기
//   POST {off: 알림 주소}         끄기
const { Stop, body } = require('./_gemini.js'), { okEndpoint, table, ready } = require('./_push.js');
const num = (v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 1e5), word = (v, n = 40) => typeof v === 'string' && v.length <= n;
const val = (v) => v === true || (typeof v === 'number' && num(v)) || word(v);
// 아는 모양의 조건만 골라 담음
function clean(L) {
  if (!Array.isArray(L) || L.length > 10) throw new Stop(400, 'list');
  return L.map((w) => {
    if (!w || !word(w.u) || ![w.fee, w.dep, w.limit].every(num) || !Array.isArray(w.forms) || w.forms.length > 4 || !w.forms.every((f) => word(f, 5))
      || !Array.isArray(w.extra) || w.extra.length > 60 || !w.extra.every((x) => Array.isArray(x) && x.length === 2 && word(x[0], 20) && val(x[1]))) throw new Stop(400, 'list');
    return { u: w.u, fee: w.fee, dep: w.dep, limit: w.limit, forms: w.forms, extra: w.extra };
  });
}
function saved(L = []) {
  if (!Array.isArray(L) || L.length > 60 || !L.every((f) => f && Number.isInteger(f.id) && [f.rent, f.dep, f.fee].every((v) => v !== null && num(v)) && word(f.name, 80))) throw new Stop(400, 'favs');
  return L.map(({ id, rent, dep, fee, name }) => ({ id, rent, dep, fee, name }));
}
async function go(req) {
  if (req.method !== 'POST') throw new Stop(405, 'method');
  const b = body(req);
  if (!ready()) throw new Stop(503, 'nokey');
  if (b.off !== undefined) {
    if (!okEndpoint(b.off)) throw new Stop(400, 'sub');
    await table('DELETE', `?endpoint=eq.${encodeURIComponent(b.off)}`);
    return { ok: true };
  }
  const { endpoint, keys } = b.sub || {};
  if (!word(endpoint, 1000) || !okEndpoint(endpoint) || !/^B[\w-]{86}$/.test(keys?.p256dh) || !/^[\w-]{22}$/.test(keys?.auth)) throw new Stop(400, 'sub');
  if (!Array.isArray(b.known) || b.known.length > 5000 || !b.known.every(Number.isInteger)) throw new Stop(400, 'known');
  const list = clean(b.list), favs = saved(b.favs);
  if (!list.length && !favs.length) throw new Stop(400, 'list');
  // known: 이 화면에서 이미 확인한 매물. 여기에 없는 것이 생기면 알림
  await table('POST', '?on_conflict=endpoint', { endpoint, p256dh: keys.p256dh, auth: keys.auth, lang: ['ko', 'en', 'vi'].includes(b.lang) ? b.lang : b.lang === 'zh-Hans' ? 'en' : 'ko', sex: ['f', 'm', 'x'].includes(b.sex) ? b.sex : null, list, favs, known: b.known, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
  return { ok: true };
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try { return res.status(200).json(await go(req)); } catch (e) {
    if (!(e instanceof Stop)) console.error(e.name, e.message);
    return res.status(e instanceof Stop ? e.status : 502).json({ error: e instanceof Stop ? e.message : 'failed' });
  }
};
