// 우리 자료와 준비한 후기(room.js의 VOICES)로 못 찾는 바람을 커뮤니티 글에서 찾음. 구글로 로그인한 사람만 서버(Supabase의 ai 기능)를 씀
const load1=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.append(s)});
// 커뮤니티와 같은 로그인을 함께 씀. 처음 쓸 때 한 번만 불러옴
let server=null;
const connect=()=>server||=(async()=>{
  await load1('community/vendor/supabase.js');
  await load1('community/config.js');
  return window.supabase.createClient(SUPABASE.url,SUPABASE.key,{auth:{detectSessionInUrl:false}});
})().catch(e=>{server=null;throw e});
// 구글로 로그인했는지. 로그인하지 않은 사람에게는 위의 파일을 내려받지 않음
const member=()=>{try{return Object.keys(localStorage).some(k=>{if(!/^sb-.+-auth-token$/.test(k))return false;const u=JSON.parse(localStorage[k])?.user;return!!u&&!u.is_anonymous})}catch{return false}};
const DONGS=[...new Set([...D.features.map(f=>f.properties.name),...[...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)].map(t=>t.split(' ')[1])])];
// {state: ok | login | limit | fail, posts}
async function story(wish,ms){
  if(!member())return{state:'login'};
  const ask=async()=>{
    const db=await connect(),{data:{session}}=await db.auth.getSession();
    if(!session||session.user.is_anonymous)return{state:'login'};
    const {data,error}=await db.functions.invoke('ai',{body:{wish:wish.slice(0,500),lang,unis:U.map(u=>u.name),dongs:DONGS},signal:AbortSignal.timeout(ms)});
    if(error)return{state:{401:'login',429:'limit'}[error.context?.status]||'fail'};
    return{state:'ok',posts:(Array.isArray(data?.posts)?data.posts:[]).filter(p=>p&&typeof p.place==='string'&&typeof p.why==='string')};
  };
  try{return await Promise.race([ask(),new Promise(r=>setTimeout(r,ms,{state:'fail'}))])}catch(e){console.error(e);return{state:'fail'}}
}
// 글이 말하는 동네와 매물의 동네를 맞춤. 구가 없는 이름은 광주에 하나뿐일 때만. 매물에 없는 이름(첨단1동 등)은 그 안에 있는 매물로 맞춤
const GU_OF=new Map();
[...D.features.map(f=>[f.properties.name,f.properties.gu]),...[...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)].map(t=>t.split(' ').reverse())].forEach(([n,g])=>(GU_OF.get(n)||GU_OF.set(n,new Set).get(n)).add(g));
const TOWNS=new Set([...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)]);
const DONG_OF=new Map(D.features.map(f=>[f.properties.code,`${f.properties.gu} ${f.properties.name}`]));
function postsAt(o){
  const full=p=>p.includes(' ')?p:GU_OF.get(p)?.size===1?`${[...GU_OF.get(p)][0]} ${p}`:null;
  return(tale?.posts||[]).filter(p=>{const a=full(p.place);return a&&(a===o.town||!TOWNS.has(a)&&DONG_OF.get(o.code)===a)});
}
// 1: 그 동네에 바람과 맞는 글이 많음, -1: 맞지 않는 글이 많음. 추천 순서에 씀(room.js의 felt)
const taleAt=o=>tale?Math.sign(postsAt(o).reduce((n,p)=>n+(p.fit?1:-1),0)):0;
// 근거 글 한 줄. 누르면 커뮤니티의 그 글로 감
function clue(p){
  const b=el('button','clue'+(p.fit?'':' no'));b.type='button';b.dataset.post=p.id;
  b.append(el('small','',`${tr(p.sample?'커뮤니티 예시 글':'커뮤니티 글')} · ${p.place.split(' ').at(-1)}`),el('span','',p.why));return b;
}
// 지도 챗봇이 못 읽은 바람(miss)을 글에서 찾아 답함
async function dream(text,miss){
  const id=job,at=who,d=bot(tr('커뮤니티 글을 읽는 중입니다…')),s=await story(text,60000);
  d.remove();if(id!==job||at!==who)return save(at); // 그사이 다른 말을 함
  const what=miss.length?miss.join(', ')+': ':'';
  if(s.state!=='ok')return bot(what+tr({login:'로그인하면 커뮤니티 글을 읽고 찾아 드립니다.',limit:'오늘 쓸 수 있는 AI 추천을 모두 썼습니다.'}[s.state]||'지금은 커뮤니티 글을 읽지 못했습니다.'));
  if(!s.posts.length)return bot(what+tr('관련된 커뮤니티 글이 아직 없어서 빼고 찾았습니다.'));
  tale={posts:s.posts};refresh();
  const L=[...rents()].sort((a,b)=>taleAt(b)-taleAt(a)),c=el('div','cards');c.append(...s.posts.slice(0,3).map(clue));
  bot(tr('커뮤니티 글에서 찾았습니다.'),c,L.some(o=>taleAt(o)>0)?null:el('p','n',tr('관련 글은 있지만, 지금 조건에 맞는 매물이 있는 동네의 글은 아닙니다.')),cards(L));
}
