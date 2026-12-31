// 서버에서 매물을 화면과 똑같은 기준으로 거름: 배포된 사이트의 자료와 room.js, match.js를 그대로 읽어 씀
// 통학 시간(commute.js)은 저장소에 없고 배포할 때 생기므로 파일이 아니라 사이트 주소에서 받음
const vm = require('vm');
const FILES = ['data/dong.js', 'data/universities.js', 'data/commute.js', 'data/shop.js', 'data/foreign.js', 'data/homes.js', 'api/listed', 'listed.js', 'room.js', 'match.js'], DATA = FILES.indexOf('room.js');
// index.html에 있는 것 가운데 room.js가 쓰는 것. tr, won, short를 고치면 여기도 고침
const HEAD = `const U=window.UNIVERSITIES,D=window.DONG,short=n=>n==='광주과학기술원'?'GIST':n.replace('여자대학교','여대').replace('교육대학교','교대').replace('대학교','대');let picked=null,limit=Infinity;const most={fee:Infinity,dep:Infinity},forms=new Set();
const tr=(s,...v)=>{const k=typeof s==='string'?s:s.reduce((a,x,i)=>a+(i?'{'+(i-1)+'}':'')+x,''),o=window.TEXT?.[k]||k;return v.length?o.replace(/\\{(\\d)\\}/g,(_,i)=>v[i]):o};
const won=x=>lang==='ko'?x.toLocaleString()+'만원':'₩'+(x>=100?+(x/100).toFixed(4)+'M':x?+(x*10).toFixed(2)+'K':0);
const KINDS=[['small',tr('빌라·주택')],['officetel',tr('오피스텔')],['apt',tr('아파트')]],FORMS=[['1',tr('원룸')],['1.5',tr('1.5룸')],['2',tr('투룸')],['3',tr('쓰리룸')]];
window.HOMES.forEach(o=>{o.p=[o.y,o.x,o.code,D.features.find(f=>f.properties.code===o.code)?.properties.name]});`;
// ok: 올린 매물(100000번부터)까지 읽었는지. 못 읽었으면 그 매물은 내려간 것으로 보지 않음
const TAIL = `;({ids:HOMES.map(o=>o.id),ok:!!window.LISTED_OK,
fits:(sex,list)=>{window.sex=sex;const m=new Map();list.forEach(w=>fitsOf(w).forEach(o=>m.has(o.id)||m.set(o.id,w)));return m},
say:(id,w,n)=>atUni(w,()=>{const o=HOMES.find(o=>o.id===id),t=tripTo(o);return{home:id,lang,title:n>1?tr\`조건에 맞는 새 방이 \${n}개 올라왔습니다\`:tr('조건에 맞는 새 방이 올라왔습니다'),
body:tr\`월세 \${won(o.rent)}\`+' · '+tr\`보증금 \${won(o.dep)}\`+'\\n'+titleOf(o)+(t?' · '+tr\`\${tr(short(picked.name))}까지 \${tr(t[1])} 약 \${t[0]}분\`:'')}}),
// 찜한 매물: 바뀐 것(say)과 다음에 견줄 금액(now). fake: 시연(price 월세가 3만원 내린 것처럼, gone 내려간 것처럼)
favs:(list,fake)=>{
  const now=[],ev=[];
  for(const f of list){
    const o=fake==='gone'?null:HOMES.find(o=>o.id===f.id);if(!o){if(!fake&&f.id>=1e5&&!window.LISTED_OK)now.push(f);else ev.push({name:f.name});continue}
    now.push({...f,rent:o.rent,dep:o.dep,fee:o.fee});const d=favDiff(fake==='price'?{...f,rent:o.rent+3,dep:o.dep,fee:o.fee}:f,o);if(d)ev.push({...d,id:o.id,name:titleOf(o)});
  }
  const e=ev[0],n=ev.length;
  return{now,say:!n?null:n>1?{saved:1,home:0,lang,title:tr\`찜한 매물 \${n}개에 변동이 있습니다\`,body:ev.slice(0,3).map(e=>e.name).join('\\n')}
    :e.id?{saved:1,home:e.id,lang,title:e.down?tr('찜한 매물의 가격이 내렸습니다'):tr('찜한 매물의 가격이 바뀌었습니다'),body:e.text+'\\n'+e.name}
    :{saved:1,home:0,lang,title:tr('찜한 매물이 목록에서 내려갔습니다'),body:e.name+'\\n'+tr('계약됐거나 집주인이 내린 방입니다.')}};
}})`;
// 돌려주는 값: async (언어) => {ids, fits, say}. 언어마다 한 번만 만듦
function homes(site) {
  const got = {}, made = {};
  const read = (f) => got[f] ||= fetch(`${site}/${f}`, { signal: AbortSignal.timeout(15000) }).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.text(); });
  return (lang) => made[lang] ||= (async () => {
    const L = ['vi', 'en'].includes(lang) ? lang : 'ko', [text, ...src] = await Promise.all([L === 'ko' ? '' : read(`lang/${L}.js`), ...FILES.map((f) => f === 'api/listed' ? read(f).catch(() => '') : read(f))]), box = vm.createContext({ console });
    vm.runInContext(`var window=globalThis;const lang='${L}';`, box);
    const run = (s) => vm.runInContext(s, box, { timeout: 10000 });
    run(text); src.slice(0, DATA).forEach(run); run(HEAD); src.slice(DATA).forEach(run);
    return run(TAIL);
  })();
}
module.exports = homes;
