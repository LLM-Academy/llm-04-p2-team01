// 공인중개사와 집주인이 올린 매물(Supabase의 listed 함수)을 매물 자료(data/homes.js)와 같은 모양의 스크립트로 줌. 못 읽으면 빈 목록이라 사이트는 예시 매물로 그대로 열림
// 주소와 키는 community/config.js와 같음(화면에 공개되는 값)
const URL = process.env.SUPABASE_URL || 'https://ajbhchvqyhpxpijgvtls.supabase.co', KEY = process.env.SUPABASE_KEY || 'sb_publishable_MaD3w5ieCXq90kpkcRfXCw_itAaHz_G';
module.exports = async (req, res) => {
  let list = [], ok = false;
  try {
    const r = await fetch(`${URL}/rest/v1/rpc/listed`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(2500) });
    if (r.ok) { list = await r.json(); ok = Array.isArray(list); }
  } catch {}
  if (!ok) list = [];
  // address.sql을 아직 실행하지 않았거나 되돌아갔어도 정확한 주소가 나가지 않게 한 번 더 가림(hide_addr와 같은 기준)
  for (const o of list) if (!o.real.approx && (o.by === 'owner' || !o.kind || o.kind === 'house' || o.kind === 'officetel')) {
    o.y = +(Math.round(o.y / 0.002) * 0.002).toFixed(4); o.x = +(Math.round(o.x / 0.0025) * 0.0025).toFixed(4);
    o.real.addr = o.town; o.real.approx = true;
  }
  for (const o of list) o.real.photos = o.real.photos.map((p) => `${URL}/storage/v1/object/public/photos/${p}`);
  res.setHeader('content-type', 'text/javascript; charset=utf-8');
  // 1분 동안은 Vercel이 적어 둔 것을 바로 줌. 그 뒤 10분까지는 옛것을 주면서 새로 읽음
  res.setHeader('Vercel-CDN-Cache-Control', ok ? 'max-age=60, stale-while-revalidate=600' : 'max-age=10');
  res.status(200).end(`window.LISTED=${JSON.stringify(list)};window.LISTED_OK=${ok};\n`); // LISTED_OK: 읽었는지. 못 읽었을 때 찜한 매물이 내려간 것으로 보지 않게(my-homes.js, _homes.js)
};
