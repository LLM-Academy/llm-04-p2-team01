// 구글로 로그인한 사람인지 Supabase에 물어봄. 로그인하지 않았거나 닉네임만 정한 사람(익명 계정)은 막음
// 아래 두 값은 community/config.js와 같음(화면에 공개되는 값). 다른 Supabase를 쓰면 환경 변수로 바꿈
const { Stop } = require('./_gemini.js');
const URL = process.env.SUPABASE_URL || 'https://ajbhchvqyhpxpijgvtls.supabase.co', KEY = process.env.SUPABASE_KEY || 'sb_publishable_MaD3w5ieCXq90kpkcRfXCw_itAaHz_G';
const known = new Map(); // 확인한 로그인은 5분 동안 다시 묻지 않음
module.exports = async function member(req) {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) throw new Stop(401, 'login');
  if (known.get(token) > Date.now()) return;
  let res, user;
  try {
    res = await fetch(`${URL}/auth/v1/user`, { headers: { apikey: KEY, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000) });
    user = res.ok ? await res.json() : null;
  } catch { throw new Stop(503, 'auth'); }
  if (res.status === 429 || res.status >= 500) throw new Stop(503, 'auth');
  const by = user?.app_metadata || {};
  if (!user?.id || user.is_anonymous || !(by.provider === 'google' || by.providers?.includes('google'))) throw new Stop(401, 'login');
  if (known.size > 1000) known.clear();
  known.set(token, Date.now() + 300000);
};
