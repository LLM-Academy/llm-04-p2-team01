// 후기와 짝지은 매물에 보여 줄 후기 글을 커뮤니티(Supabase, 누구나 읽는 글)에서 받아 만듦: node make-reviews.js → public/data/review.js
// 동네, 방 개수, 월세, 보증금이 매물과 다르면 멈춤. 번역이 없는 글은 fit/samples.js의 것을 씀
const fs = require('fs'), box = {};
const run = (f, name) => new Function('window', fs.readFileSync(`${__dirname}/${f}`, 'utf8') + (name ? `;window.${name}=${name}` : ''))(box);
run('public/data/homes.js'); run('fit/samples.js'); run('../community/config.js', 'SUPABASE');
const LINKS = require('./review-links.js').filter((l) => l[0]), TAGS = require('./review-tags.js'), IDS = [...new Set([...LINKS.map((l) => l[0]), ...Object.keys(TAGS).map(Number)])];
(async () => {
  const res = await fetch(`${box.SUPABASE.url}/rest/v1/posts?kind=eq.review&sample=not.is.null&id=in.(${IDS})&select=id,sample,body,good,bad,home_type,rent,deposit,lived_year,lang,translated`, { headers: { apikey: box.SUPABASE.key } });
  if (!res.ok) throw new Error(`후기를 못 받음: ${res.status}`);
  const posts = await res.json(), out = {}, bad = [], voice = [];
  const textOf = (p) => {
    const T = { ...box.SAMPLES[p.body], ...p.translated, [p.lang]: { body: p.body, good: p.good, bad: p.bad } };
    for (const l of ['ko', 'en', 'vi']) if (!T[l]?.body || !T[l].good || !T[l].bad) bad.push(`후기 ${p.id}의 ${l} 글이 빠짐`);
    return { post: p.id, name: p.sample.name, year: p.lived_year, ...Object.fromEntries(['ko', 'en', 'vi'].map((l) => [l, [T[l]?.body, T[l]?.good, T[l]?.bad]])) };
  };
  for (const [id, home] of LINKS) {
    const p = posts.find((p) => p.id === id), h = box.HOMES.find((h) => h.id === home);
    if (!p || !h) { bad.push(`후기 ${id} 또는 매물 ${home}이 없음`); continue; }
    if (out[home]) bad.push(`매물 ${home}에 후기가 둘`);
    if (p.sample.area !== h.town || p.rent !== h.rent || p.deposit !== h.dep || (p.home_type === 'one') !== (h.rooms === 1)) bad.push(`후기 ${id}와 매물 ${home}이 다름`);
    out[home] = textOf(p);
  }
  // 분위기를 말한 후기(review-tags.js). 매물과 이어진 후기는 글을 다시 넣지 않고 매물 번호만 적음
  for (const [id, tags] of Object.entries(TAGS)) {
    const p = posts.find((p) => p.id === +id), home = LINKS.find((l) => l[0] === +id)?.[1];
    if (!p) { bad.push(`후기 ${id}가 없음`); continue; }
    if (!box.HOMES.some((h) => h.town === p.sample.area)) { bad.push(`후기 ${id}의 동네(${p.sample.area})에 매물이 없음`); continue; }
    voice.push({ town: p.sample.area, tags, ...(home ? { home } : { text: textOf(p) }) });
  }
  if (bad.length) throw new Error(bad.join('\n'));
  fs.writeFileSync(`${__dirname}/public/data/review.js`, `// 매물 번호마다 그 집에 살았던 사람의 후기. make-reviews.js가 만듦. 매물도 후기도 모두 지어낸 예시임\n// {post: 커뮤니티 글 번호, name, year, 언어: [후기, 좋은 점, 아쉬운 점]}\nwindow.REVIEW={\n${Object.entries(out).map(([k, v]) => `${k}:${JSON.stringify(v)}`).join(',\n')}\n};\n// 동네 분위기를 말한 후기: 동네, 무엇을 어떻게(review-tags.js), home(글은 위의 그 매물 후기) 또는 text(매물과 이어지지 않은 후기)\nwindow.VOICE=[\n${voice.map((v) => JSON.stringify(v)).join(',\n')}\n];\n`);
  console.log(`후기 ${Object.keys(out).length}개, 분위기 후기 ${voice.length}개`);
})().catch((e) => { console.error(e.message); process.exit(1); });
