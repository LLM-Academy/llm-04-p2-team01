// 새로 올라온 매물을 조건에 맞는 휴대폰에 알림. Vercel이 날마다 한 번 부르고(vercel.json의 crons), 매물을 바꿔 배포한 뒤 직접 불러도 됨
// 부르려면 머리말에 Authorization: Bearer CRON_SECRET이 있어야 함. 한 사람에게 한 번에 하나만 보냄
//   GET             새 매물 알리기
//   GET ?test=번호  시연: 이미 있는 그 매물이 방금 올라온 것처럼, 조건이 맞는 휴대폰에만 알림(기록은 바꾸지 않음)
const C = require('crypto'), { send, table, ready } = require('./_push.js'), homes = require('./_homes.js');
const same = (a, b) => C.timingSafeEqual(...[a, b].map((s) => C.createHash('sha256').update(s).digest()));
const PAGE = 500, AT_ONCE = 20;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const pass = (process.env.CRON_SECRET || '').trim();
  if (!pass || !same(req.headers.authorization || '', `Bearer ${pass}`)) return res.status(401).json({ error: 'pass' });
  if (!ready()) return res.status(503).json({ error: 'nokey' });
  const site = process.env.SITE_URL || `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`, test = Number(req.query?.test) || 0, count = { ok: 0, gone: 0, fail: 0, none: 0 };
  try {
    const at = homes(site), here = await at('ko');
    if (test && !here.ids.includes(test)) return res.status(400).json({ error: 'home' });
    const one = async (row) => {
      const H = await at(row.lang), known = new Set(row.known), key = `?endpoint=eq.${encodeURIComponent(row.endpoint)}`;
      const L = [...H.fits(row.sex, row.list)].filter(([id]) => test ? id === test : !known.has(id));
      let r = 'none';
      if (L.length) r = await send(row, H.say(L[0][0], L[0][1], L.length), site);
      count[r]++;
      if (r === 'gone') await table('DELETE', key);
      // 못 보냈으면(fail) 적지 않고 다음에 다시 보냄
      else if (!test && r !== 'fail' && H.ids.some((id) => !known.has(id))) await table('PATCH', key, { known: H.ids });
    };
    for (let last = ''; ;) {
      const rows = await table('GET', `?select=endpoint,p256dh,auth,lang,sex,list,known&order=endpoint.asc&limit=${PAGE}${last && `&endpoint=gt.${encodeURIComponent(last)}`}`);
      for (let i = 0; i < rows.length; i += AT_ONCE) await Promise.all(rows.slice(i, i + AT_ONCE).map((r) => one(r).catch((e) => { count.fail++; console.error(e.message); })));
      if (rows.length < PAGE) break;
      last = rows.at(-1).endpoint;
    }
    return res.status(200).json(count);
  } catch (e) { console.error(e.name, e.message); return res.status(502).json({ error: 'failed', ...count }); }
};
