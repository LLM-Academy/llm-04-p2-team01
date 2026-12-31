// Gemini를 부르는 공통 코드. 번역(translate.js)과 검색(find.js) 등이 같이 씀. photo: 같이 보낼 사진이나 PDF {mimeType, data} 또는 그 목록(contract.js). 파일 이름이 _로 시작해 주소가 생기지 않음
// 키는 Vercel 환경 변수 GEMINI_API_KEY에만 있음
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

class Stop extends Error { constructor(status, why) { super(why); this.status = status; } }
async function gemini(system, data, schema, ms, again = true, photo) {
  const start = Date.now(), res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(ms),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [...[].concat(photo || []).map((inlineData) => ({ inlineData })), { text: JSON.stringify(data) }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
    }),
  });
  if (!res.ok) {
    // 구글 쪽이 잠깐 붐빌 때는 한 번만 다시
    if (res.status === 503 && again && ms - (Date.now() - start) > 4000) {
      await new Promise((ok) => setTimeout(ok, 700));
      return gemini(system, data, schema, ms - (Date.now() - start), false, photo);
    }
    console.error('Gemini', res.status, (await res.text()).slice(0, 500)); // 사용자가 적은 글은 기록하지 않음
    throw new Stop(res.status === 429 ? 429 : 502, res.status === 429 ? 'limit' : 'gemini');
  }
  const out = await res.json(), c = out.candidates?.[0];
  if (c?.finishReason !== 'STOP') throw new Stop(502, 'unfinished');
  try { return JSON.parse(c.content.parts.filter((p) => !p.thought).map((p) => p.text || '').join('')); } catch { throw new Stop(502, 'shape'); }
}
const S = { type: 'STRING' }, list = (properties, required) => ({ type: 'ARRAY', items: { type: 'OBJECT', properties, required } });

// 한 사람이 몰아 쓰지 못하게: 1분에 30번(서버 한 대 기준의 대략적인 제한)
const used = new Map();
function limit(ip) {
  const now = Date.now(), L = (used.get(ip) || []).filter((t) => now - t < 60000);
  if (L.length >= 30) throw new Stop(429, 'busy');
  if (used.size > 5000) used.clear();
  used.set(ip, [...L, now]);
}
// POST로 온 요청을 읽음. 우리 화면에서 온 것만 받고, 몰아 쓰면 막음
function body(req) {
  let from = '';
  try { from = new URL(req.headers.origin).host; } catch {}
  if (!from || from !== (req.headers['x-forwarded-host'] || req.headers.host)) throw new Stop(403, 'origin');
  limit(String(req.headers['x-real-ip'] || ''));
  if (typeof req.body !== 'string') return req.body || {};
  try { return JSON.parse(req.body) || {}; } catch { return {}; }
}
// 키가 있는지 보고 go를 부름. 잘못되면 상태 번호로 알려 줌
const serve = (go) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!process.env.GEMINI_API_KEY?.trim()) throw new Stop(503, 'nokey');
    return res.status(200).json(await go(req, res));
  } catch (e) {
    if (!(e instanceof Stop)) console.error(e.name, e.message);
    return res.status(e instanceof Stop ? e.status : 502).json({ error: e instanceof Stop ? e.message : 'failed' });
  }
};
module.exports = { Stop, gemini, S, list, body, serve };
