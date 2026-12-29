// 후기와 짝지은 매물에 보여 줄 후기 글을 커뮤니티(Supabase, 누구나 읽는 글)에서 받아 만듦: node make-reviews.js → public/data/review.js
// 동네, 방 개수, 월세, 보증금이 매물과 다르면 멈춤. 번역이 없는 글은 fit/samples.js의 것을 씀
const fs = require('fs'), box = {};
const run = (f, name) => new Function('window', fs.readFileSync(`${__dirname}/${f}`, 'utf8') + (name ? `;window.${name}=${name}` : ''))(box);
run('public/data/homes.js'); run('fit/samples.js'); run('../community/config.js', 'SUPABASE');
const LINKS = require('./review-links.js');
(async () => {
  const res = await fetch(`${box.SUPABASE.url}/rest/v1/posts?kind=eq.review&sample=not.is.null&id=in.(${LINKS.map((l) => l[0])})&select=id,sample,body,good,bad,home_type,rent,deposit,lived_year,lang,translated`, { headers: { apikey: box.SUPABASE.key } });
  if (!res.ok) throw new Error(`후기를 못 받음: ${res.status}`);
  const posts = await res.json(), out = {}, bad = [];
  for (const [id, home] of LINKS) {
    const p = posts.find((p) => p.id === id), h = box.HOMES.find((h) => h.id === home);
    if (!p || !h) { bad.push(`후기 ${id} 또는 매물 ${home}이 없음`); continue; }
    if (out[home]) bad.push(`매물 ${home}에 후기가 둘`);
    if (p.sample.area !== h.town || p.rent !== h.rent || p.deposit !== h.dep || (p.home_type === 'one') !== (h.rooms === 1)) bad.push(`후기 ${id}와 매물 ${home}이 다름`);
    const T = { ...box.SAMPLES[p.body], ...p.translated, [p.lang]: { body: p.body, good: p.good, bad: p.bad } };
    for (const l of ['ko', 'en', 'vi']) if (!T[l]?.body || !T[l].good || !T[l].bad) bad.push(`후기 ${id}의 ${l} 글이 빠짐`);
    out[home] = { post: id, name: p.sample.name, year: p.lived_year, ...Object.fromEntries(['ko', 'en', 'vi'].map((l) => [l, [T[l]?.body, T[l]?.good, T[l]?.bad]])) };
  }
  if (bad.length) throw new Error(bad.join('\n'));
  fs.writeFileSync(`${__dirname}/public/data/review.js`, `// 매물 번호마다 그 집에 살았던 사람의 후기. make-reviews.js가 만듦. 매물도 후기도 모두 지어낸 예시임\n// {post: 커뮤니티 글 번호, name, year, 언어: [후기, 좋은 점, 아쉬운 점]}\nwindow.REVIEW={\n${Object.entries(out).map(([k, v]) => `${k}:${JSON.stringify(v)}`).join(',\n')}\n};\n`);
  console.log(`후기 ${Object.keys(out).length}개`);
})().catch((e) => { console.error(e.message); process.exit(1); });
