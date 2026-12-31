// 커뮤니티에 쓴 내 글을 검색에 반영함. 글에서 생활 모습(밤늦게 귀가, 요리, 시험 공부 등)을 읽어 어울리는 매물을 먼저 고름
// 매물을 거르지는 않음. 적은 검색어의 조건이 먼저이고, 그 안에서 고르는 순서에만 씀(room.js의 AIMS 바로 살기, score)
// 내 글은 커뮤니티 화면이 이 브라우저에 적어 둠(fit/fit.js, gj-mine). 첫 화면에서 반영할 글을 고름. 후기는 뺌
// 상황만 적은 글에서 짐작하는 것: [알아듣는 말, 밤길을 볼지, 있으면 좋은 것]. AI를 쓸 수 없을 때도 읽게 하려고 따로 둠
const HABIT=[
  [/(?:밤|새벽|늦게|야간|막차)[^.!?\n]{0,24}(?:귀가|퇴근|끝나|마치|집에\s*(?:가|와|오|들어)|들어[가와오]|걸어)|(?:귀가|퇴근|알바|아르바이트|근무)[^.!?\n]{0,20}(?:밤|새벽|늦)|야간\s*(?:알바|아르바이트|근무)|(?:home|finish\w*|work\w*|shift)[^.!?\n]{0,24}(?:late|midnight|at night)|night ?shift|(?:ve|tan|lam)[^.!?\n]{0,20}(?:khuya|muon|dem)|ca dem/,true,[]],
  [/요리|밥\s*(?:을\s*)?해\s*먹|해\s*먹|장\s*(?:을\s*)?(?:보|봐)|\bcook|grocer|nau an|di cho/,false,['mart','kitchen','fridge']],
  [/운동|헬스|러닝|조깅|산책|work ?out|exercise|jogging|\bgym\b|tap (?:gym|the duc)|chay bo/,false,['gym','park']],
  [/시험\s*(?:공부|기간|준비)|공부\s*할\s*(?:곳|데)|과제가?\s*많|topik|토픽|(?:place|somewhere) to study|on thi|cho hoc/,false,['library','study']],
  [/빨래|세탁/,false,['washer','laundry']]
];
// 밤에 시끄럽다는 글은 늦게 다닌다는 글이 아님
const LOUD=/(?:밤|새벽)[^.!?\n]{0,16}(?:시끄|소음|떠들|쿵쿵)/;
// 물건을 팔거나 나누는 글은 처음에 골라 두지 않음
const SELL=/팔아요|팝니다|판매|나눔|무료로\s*드|for sale|selling|giving away|ban lai|thanh ly/;
const myPosts=()=>{try{return JSON.parse(localStorage['gj-mine']||'[]').filter(p=>Number.isInteger(p?.id)&&typeof p.text==='string'&&p.text.trim())}catch{return[]}};
// 고른 글: 직접 고르거나 뺀 것(gj-mine-pick, 글 번호 → true/false)을 따르고, 손대지 않은 글은 최근 3개만 고른 것으로 봄. 많아야 5개
const MOST=5,choices=()=>{try{return JSON.parse(localStorage['gj-mine-pick']||'{}')||{}}catch{return{}}};
function chosen(){
  const C=choices(),L=myPosts(),near=L.filter(p=>!SELL.test(plain(p.text))).slice(0,3),mine=L.filter(p=>C[p.id]===true);
  return[...mine,...near.filter(p=>C[p.id]===undefined)].slice(0,MOST);
}
let postOff=false;try{postOff=localStorage['gj-mine-off']==='1'}catch{}
// posted: 지금 검색에 반영한 것 {want: 있으면 좋은 것, feel: 바란 후기, night: 밤길을 볼지}. 반영하지 않았으면 null
let posted=null;
// AI로 읽은 글은 이 브라우저에 적어 두고 다시 묻지 않음(Gemini 무료 한도를 검색과 같이 씀): 글 번호 → {t: 읽은 글, r: 읽은 결과}
const DONE=()=>{try{return JSON.parse(localStorage['gj-mine-read']||'{}')||{}}catch{return{}}};
function keepRead(id,t,r){const C=DONE(),now=new Set(myPosts().map(p=>String(p.id)));C[id]={t,r};try{localStorage['gj-mine-read']=JSON.stringify(Object.fromEntries(Object.entries(C).filter(([k])=>now.has(k))))}catch{}}
// 글 하나를 읽음. 돈, 기간, 동네는 예전 사정일 수 있어 쓰지 않음. quick: 기다리지 않게 AI를 부르지 않고 낱말로 읽음
async function readPost(p,quick){
  const text=p.text.trim().slice(0,300),was=DONE()[p.id];if(was?.t===text&&Array.isArray(was.r?.want)&&Array.isArray(was.r.feel))return was.r;
  const t=plain(text),r=await understand(text,quick),want=new Set([...r.wants,...[...r.set.keys()].filter(k=>k!=='passport')].filter(k=>YES[k])),feel=new Set(r.feels);
  if(r.set.has('safe'))SECURE.forEach(k=>want.add(k));
  let night=feel.delete('night');
  if(!LOUD.test(t))for(const[re,late,W]of HABIT)if(re.test(t)){if(late)night=true;W.forEach(w=>want.add(w))}
  if(night){want.add('cctv');want.add('lock')}
  r.del.forEach(k=>want.delete(k));
  const out={want:[...want],feel:[...feel],night};if(r.ai)keepRead(p.id,text,out);return out;
}
// 반영할 글이 없으면 undefined. 읽기에 실패해도 검색은 그대로 나오게 함
window.readPosts=quick=>{
  const L=postOff?[]:chosen();if(!L.length)return;
  return Promise.all(L.map(p=>readPost(p,quick))).then(R=>({want:[...new Set(R.flatMap(r=>r.want))],feel:[...new Set(R.flatMap(r=>r.feel))],night:R.some(r=>r.night)})).catch(e=>{console.error(e);return null});
};
// no: 검색어에서 필요 없다고 한 것, only: 검색어 없이 내 글로만 찾음
window.putPosts=(p,no,only=p?.only)=>{
  if(postOff||!p||!Array.isArray(p.want)||!Array.isArray(p.feel)){posted=null;return}
  posted={want:p.want.filter(k=>YES[k]&&!no?.has(k)),feel:p.feel.filter(k=>VOICES[k]),night:!!p.night&&!!window.NIGHT,only:!!only};
};
window.postsNow=()=>posted||undefined;
window.onlyPosts=()=>!!posted?.only&&useful();
const useful=()=>!!posted&&(posted.night||posted.want.length+posted.feel.length>0);
// 밤길 시설이 많은 정도(0~1): 보안등·가로등과 CCTV가 매물 231개 가운데 몇 번째로 많은지 반씩. 걸어서 5분 안에 비상벨이 있으면 0.1을 더함(가중치는 우리가 정한 값)
const RANK=[0,1].map(i=>Object.values(window.NIGHT||{}).map(v=>v[i]).sort((a,b)=>a-b)),BRIGHT=new Map();
const bright=o=>{
  if(BRIGHT.has(o.id))return BRIGHT.get(o.id);
  const v=window.NIGHT?.[o.id],at=i=>v[i]?RANK[i].filter(x=>x<=v[i]).length/RANK[i].length:0,s=v?Math.min(1,at(0)*.5+at(1)*.5+(v[2]?.1:0)):0;
  BRIGHT.set(o.id,s);return s;
};
// 내 글에 어울리는 정도(0~1). 밤늦게 다니면 밤길 시설이 많은 곳(0.7 이상)인지를 다른 것 3개만큼 크게 봄
window.postFit=o=>{
  if(!useful())return 0;
  const n=posted.want.length+posted.feel.length,w=posted.night?Math.max(3,n):0;
  return(posted.want.filter(k=>yes(k,o)).length+posted.feel.filter(k=>heard(o,k)>0).length+(w&&bright(o)>=.7?w:0))/(n+w);
};
// 매물 카드에 적을 까닭 한 줄. 밤늦게 다니면 밤길 시설 수, 아니면 맞는 것 두 개까지
window.postWhy=o=>{
  if(!useful())return'';
  const n=posted.night&&window.NIGHT[o.id],L=n?[n[0]&&tr`보안등·가로등 ${n[0]}개`,n[1]&&tr`CCTV ${n[1]}곳`]:[...posted.want.filter(k=>!wants.has(k)&&!extra.has(k)&&yes(k,o)).map(k=>tr(YES[k][0])),...posted.feel.filter(k=>!feels.has(k)&&heard(o,k)>0).map(k=>`${tr(VOICES[k][0])} (${tr('예시')})`)];
  const s=L.filter(Boolean).slice(0,2).join(', ');
  return s?`<small class="mine">${n?tr`걸어서 5분: ${s}`:s}</small>`:'';
};
// 내 글을 반영할지는 첫 화면에서만 고름. 보던 결과가 있으면 그것도 고친 대로 다시 고름
function switchPosts(on){
  postOff=!on;try{localStorage['gj-mine-off']=on?'0':'1'}catch{}
  window.postBox();if(!window.sought)return;
  if(!on){posted=null;return refresh()}
  const id=turn,only=posted?.only;window.readPosts()?.then(p=>{if(id===turn){window.putPosts(p,null,only);refresh()}});
}
// 결과 위쪽 한 줄: 무엇을 반영했는지
window.postNote=()=>{
  if(postOff||!chosen().length)return;
  if(!useful())return posted?.only?el('p','bypost',tr('내 글에서 방을 고를 내용을 찾지 못했습니다.')):undefined;
  const N=[posted.night&&tr('밤늦게 다님'),...posted.feel.map(k=>tr(VOICES[k][0])),...posted.want.filter(k=>!(posted.night&&['cctv','lock','nobase'].includes(k))).map(k=>tr(YES[k][0]))].filter(Boolean).slice(0,2);
  return el('p','bypost',tr`내 글 반영: ${N.join(', ')||tr('보안이 좋은 집')}`);
};
// 첫 화면: 내 글을 반영할지 고르는 칸. '글 고르기'를 누르면 내 글 목록이 펼쳐짐
let picking=false;
window.postBox=()=>{
  if(broker)return window.valueHome?.(); // 이 자리에 내 매물을 보여 줌(value.js)
  const B=$('#bypost'),was=B.contains(document.activeElement)?document.activeElement.id:'',at=B.querySelector('ul')?.scrollTop||0,L=myPosts();B.replaceChildren();if(noUni()||!L.length)return;
  const check=(id,on,go)=>{const w=el('label'),i=el('input');i.type='checkbox';i.id=id;i.checked=on;i.onchange=()=>go(i.checked);w.append(i);return w},top=check('postOn',!postOff,on=>{picking=on;switchPosts(on)});
  top.append(tr('커뮤니티에 쓴 내 글 반영'));B.append(top);
  if(!postOff){
    const now=chosen(),ids=new Set(now.map(p=>p.id)),b=chip(picking?tr('접기'):tr`글 고르기 (${now.length}개)`,()=>{picking=!picking;window.postBox()});b.id='postPick';b.setAttribute('aria-expanded',picking);B.append(b);
    if(picking){
      const u=el('ul');u.append(...L.map(p=>{const li=el('li'),w=check('post'+p.id,ids.has(p.id),on=>{
        // 지금 골라 둔 것을 모두 적어 둠. 그래야 하나를 빼도 다른 글이 저절로 들어오지 않음
        const C={};myPosts().forEach(q=>{C[q.id]=q.id===p.id?on:ids.has(q.id)});try{localStorage['gj-mine-pick']=JSON.stringify(C)}catch{}window.postBox()});
        w.firstChild.disabled=!ids.has(p.id)&&ids.size>=MOST;w.append(el('span','',p.text));li.append(w);return li}));
      const go=chip(tr('고른 글로만 찾기'),()=>seek('',false,true));go.id='postGo';go.disabled=!now.length;B.append(u,go);u.scrollTop=at;
    }
  }
  if(was)document.getElementById(was)?.focus({preventScroll:true});
};
