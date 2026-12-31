// 매물마다 찜한 사람 수와 그 방의 알림을 받는 사람 수. 지어낸 수가 아니라 실제로 센 값
//   GET                   {list: [[매물, 찜한 수, 알림 받는 수]]}
//   POST {who, home, on}  찜하기, 빼기. who는 브라우저가 만든 무작위 번호라 누구인지 알 수 없음
const { Stop, body } = require('./_gemini.js'), { db, ready } = require('./_push.js');
async function go(req, res) {
  if (!ready()) throw new Stop(503, 'nokey');
  if (req.method === 'GET') {
    const L = await db('POST', 'rpc/home_counts', {});
    res.setHeader('Vercel-CDN-Cache-Control', 'max-age=60'); // 1분에 한 번만 셈
    return { list: L.map((r) => [r.home, r.saves, r.alerts]) };
  }
  if (req.method !== 'POST') throw new Stop(405, 'method');
  const { who, home, on } = body(req);
  if (typeof who !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(who) || !Number.isInteger(home) || home < 1 || home > 1e6 || typeof on !== 'boolean') throw new Stop(400, 'shape');
  if (on) await db('POST', 'home_saves?on_conflict=who,home', { who, home }, 'resolution=ignore-duplicates,return=minimal');
  else await db('DELETE', `home_saves?who=eq.${who}&home=eq.${home}`);
  return { ok: true };
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try { return res.status(200).json(await go(req, res)); } catch (e) {
    if (!(e instanceof Stop)) console.error(e.name, e.message);
    return res.status(e instanceof Stop ? e.status : 502).json({ error: e instanceof Stop ? e.message : 'failed' });
  }
};
