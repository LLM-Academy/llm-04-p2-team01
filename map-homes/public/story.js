// 숫자로 거를 수 없는 바람(조용한 곳 등)을 커뮤니티 글에서 찾아 동네 추천의 근거로 씀. 로그인한 사람만 서버(supabase의 ai 기능)를 씀
let tale=null; // 지금 추천에 쓰는 글 {answer, posts:[{id, place, fit, why, sample}]}
const load1=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.append(s)});
// 커뮤니티와 같은 로그인을 함께 씀. 처음 쓸 때 한 번만 불러옴
let server=null;
const connect=()=>server||=(async()=>{
  await load1('community/vendor/supabase.js');
  await load1('community/config.js');
  return window.supabase.createClient(SUPABASE.url,SUPABASE.key,{auth:{detectSessionInUrl:false}});
})().catch(e=>{server=null;throw e});
const DONGS=[...new Set([...D.features.map(f=>f.properties.name),...[...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)].map(t=>t.split(' ')[1])])];
// {state: ok | login | limit | fail, uni, rent, deposit, minutes, asked, answer, posts:[{id, place, fit, why, sample}]}
async function story(wish){
  try{
    const db=await connect(),{data:{session}}=await db.auth.getSession();
    if(!session||session.user.is_anonymous)return{state:'login'};
    const {data,error}=await db.functions.invoke('ai',{body:{wish:wish.slice(0,500),lang,unis:U.map(u=>u.name),dongs:DONGS},signal:AbortSignal.timeout(110000)});
    if(error)return{state:{401:'login',429:'limit'}[error.context?.status]||'fail'};
    return{...data,state:'ok',wish};
  }catch(e){console.error(e);return{state:'fail'}}
}
// 정해 둔 말로 못 읽은 조건만 AI가 읽은 값으로 채움
function fill(r,s){
  const m={set:new Map(),del:new Set()},near=r.limit!==undefined||r.set.has('time')||r.set.has('walk');
  const u=!r.uni&&U.find(u=>u.name===s.uni);if(u)m.uni=u;
  if(r.fee===undefined&&!r.set.has('total')&&!r.set.has('rentMin')&&s.rent>=10&&s.rent<=300)m.fee=s.rent;
  if(r.dep===undefined&&!r.set.has('depMin')&&s.deposit>=10&&s.deposit<=10000)m.dep=s.deposit;
  if(!near&&(u||r.uni||picked)&&s.minutes>=5&&s.minutes<=120)s.minutes===30||s.minutes===45?m.limit=s.minutes:m.set.set('time',s.minutes);
  return m;
}
// 글이 말하는 동네와 매물의 동네를 맞춤. 구가 없는 이름은 광주에 하나뿐일 때만. 매물에 없는 이름(첨단1동 등)은 그 안에 있는 매물로 맞춤
const GU_OF=new Map();
[...D.features.map(f=>[f.properties.name,f.properties.gu]),...[...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)].map(t=>t.split(' ').reverse())].forEach(([n,g])=>(GU_OF.get(n)||GU_OF.set(n,new Set).get(n)).add(g));
const TOWNS=new Set([...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)]);
const DONG_OF=new Map(D.features.map(f=>[f.properties.code,`${f.properties.gu} ${f.properties.name}`]));
function postsAt(s,town,homes){
  const full=p=>p.includes(' ')?p:GU_OF.get(p)?.size===1?`${[...GU_OF.get(p)][0]} ${p}`:null;
  return(s?.posts||[]).filter(p=>{const a=full(p.place);return a&&(a===town||!TOWNS.has(a)&&homes.some(o=>DONG_OF.get(o.code)===a))});
}
const allSample=T=>{const P=T.flatMap(t=>t.P);return P.length>0&&P.every(p=>p.sample)};
const weigh=L=>L.reduce((n,p)=>n+(p.fit?1:-1),0);
// 근거 글 한 줄. 누르면 chat.js가 커뮤니티의 그 글로 보냄
function clue(p){
  const b=el('button','clue'+(p.fit?'':' no'));b.type='button';b.dataset.post=p.id;
  b.append(el('small','',`${tr(p.sample?'커뮤니티 예시 글':'커뮤니티 글')} · ${p.place.split(' ').at(-1)}`),el('span','',p.why));return b;
}
function moreBtn(s=tale){
  if(!s)return null;
  const d=el('div','rest'),b=el('button','',tr('커뮤니티에서 관련 글 더 보기'));b.type='button';b.dataset.posts=s.posts.map(p=>p.id).join();b.dataset.answer=s.answer;d.append(b);return d;
}
// 커뮤니티로 가고, 이어지는 대화에 찾은 글을 보여 줌
function morePosts(d){location.hash='community';setTimeout(()=>posts('','',null,{answer:d.answer,posts:d.posts.split(',').map(Number)}))}
const taleNote=(top,T)=>!tale?[]:!T.some(t=>t.P.length)?[tr('관련 글은 있지만, 지금 조건에 맞는 매물이 있는 동네의 글은 아니에요.')]:allSample(top)?[tr('근거로 쓴 커뮤니티 글도 예시예요.')]:[];
// miss: 글에서 찾을 바람, n: 이미 알아들은 조건 수(하나도 없어 other가 글을 찾을 때는 null), shown: 번역하기 전의 말, other: 글을 쓰지 못할 때 이어서 할 일
async function dream(text,r,miss,n,other,shown){
  const id=++job,d=bot(tr('커뮤니티 글을 읽는 중이에요…'));
  d.classList.add('reading');if(here()==='start')pend='next';save(); // 기다리다 새로 고치면 이 말풍선을 지우고 다음 질문으로
  const s=await story(text),gone=id!==job||!d.isConnected,what=miss.length?miss.join(', ')+': ':'';
  d.remove();if(gone)return save(); // 그사이 다른 말을 함
  pend='';
  if(s.state!=='ok'){
    if(miss.length)tale=null;
    bot(what+tr({login:'로그인하면 커뮤니티 글을 읽고 찾아 드려요.',limit:'오늘 쓸 수 있는 AI 추천을 모두 썼어요.'}[s.state]||'지금은 커뮤니티 글을 읽지 못했어요.'),
      row([...(s.state==='login'?[chip(tr('로그인하기'),()=>logIn(shown||text))]:[]),...(n!==null?[chip(tr('커뮤니티에서 직접 찾기'),()=>{location.hash='community';setTimeout(()=>posts(text))})]:[])]));
    return other();
  }
  const m=fill(r,s),{did}=apply(m),at=here();
  if(m.uni)done.add('uni');if(m.fee!==undefined)done.add('fee');if(m.limit!==undefined||m.set.has('time'))done.add('limit');
  if(!s.asked&&!miss.length&&!did.length)return other();
  tale=s.posts.length?{answer:s.answer,posts:s.posts}:s.asked||miss.length?null:tale;
  refresh();
  const said=[s.posts.length?tr`커뮤니티 글 ${s.posts.length}개도 함께 볼게요.`:(s.asked||miss.length)&&what+tr('관련된 커뮤니티 글이 아직 없어서 빼고 찾았어요.')];
  if(at==='start')return next([n+did.length&&tr`${n+did.length}가지를 알아들었어요.`,...said]);
  if(did.length)said.unshift(tr`찾은 조건: ${did.join(', ')}`,tr`맞는 매물 ${rents().length}개`);
  if(!s.posts.length)return bot(...said);
  const T=towns(),top=T.filter(t=>weigh(t.P)>0).slice(0,3),g=el('div','towns');g.append(...top.map(card));
  bot(...said,...(top.length?[tr('커뮤니티 글에서 찾은 동네예요.')]:[]),...taleNote(top,T),top.length&&g,moreBtn());
}
async function logIn(text){
  try{sessionStorage.wish=text}catch{}
  location.hash='community';const w=await inTown().catch(()=>{});w?.loginTown();
}
