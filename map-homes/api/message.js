// 새 메시지를 받는 사람의 휴대폰에 바로 알림. Supabase의 Database Webhooks가 direct_messages에 줄이 생길 때마다 부름(supabase/message-push.sql)
//   POST {type: 'INSERT', table: 'direct_messages', record: {id}}   머리말에 Authorization: Bearer CRON_SECRET
// 웹훅이 보낸 것 가운데 메시지 번호만 씀. 받는 휴대폰과 이름은 데이터베이스에 다시 물음. 잠금 화면에 보이므로 메시지 내용은 넣지 않음
const { send, db, table, ready, pass } = require('./_push.js');
const SAY = {
  ko: { ask: '새 매물 문의가 왔습니다', from: (n) => `${n}님이 메시지를 보냈습니다`, by: (n) => `보낸 사람: ${n}`, more: (n) => `안 읽은 메시지 ${n}개` },
  en: { ask: 'New question about your room', from: (n) => `New message from ${n}`, by: (n) => `From: ${n}`, more: (n) => `${n} unread messages` },
  vi: { ask: 'Có câu hỏi mới về phòng của bạn', from: (n) => `${n} đã gửi tin nhắn`, by: (n) => `Người gửi: ${n}`, more: (n) => `${n} tin nhắn chưa đọc` },
};
function say({ lang, sender, name, ask, unread, loud }) {
  const l = SAY[lang] ? lang : 'ko', T = SAY[l];
  return { talk: sender, lang: l, loud, title: ask ? T.ask : T.from(name), body: [ask && T.by(name), unread > 1 && T.more(unread)].filter(Boolean).join(' · ') };
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!pass(req)) return res.status(401).json({ error: 'pass' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!ready()) return res.status(503).json({ error: 'nokey' });
  const { type, table: from, record } = req.body || {}, id = Number(record?.id), count = { ok: 0, gone: 0, fail: 0 };
  if (type !== 'INSERT' || from !== 'direct_messages' || !Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'message' });
  const site = process.env.SITE_URL || `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  try {
    await Promise.all((await db('POST', 'rpc/message_phones', { message: id })).map(async (row) => {
      const r = await send(row, say(row), site);
      count[r]++;
      if (r === 'gone') await table('DELETE', `?endpoint=eq.${encodeURIComponent(row.endpoint)}`);
    }));
    return res.status(200).json(count);
  } catch (e) { console.error(e.name, e.message); return res.status(502).json({ error: 'failed', ...count }); }
};
