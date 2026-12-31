// 최근 검색을 두는 곳. 구글로 로그인했으면 내 계정(Supabase search_sessions, supabase/search.sql), 아니면 이 브라우저(gj-seeks)
// 로그인한 동안에는 계정에 있는 것의 사본을 이 브라우저(gj-seeks-my)에 두고 바로 보여 줌. 로그아웃하거나 계정이 바뀌면 사본을 지움
const SEEKS='gj-seeks',SEEKS_MY='gj-seeks-my',SEEKS_MAX=8;
let seekOwner=myId(),seekFail=false,seekLine=Promise.resolve(),seekTimer=0,seekPulled=0; // seekFail: 계정에 저장하지 못함
const peekSeeks=k=>{try{return JSON.parse(localStorage[k])}catch{return null}},putSeeks=(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch{}};
const tidySeeks=L=>(Array.isArray(L)?L:[]).map(s=>typeof s==='string'?{q:s}:s).filter(s=>typeof s?.q==='string'); // 예전에 문장만 적어 둔 것도 읽음
// 사본 {by: 계정, L: 최근 검색, up: 아직 계정에 올리지 않은 것(q), del: 아직 계정에서 지우지 않은 것(q)}
const myBoxOf=()=>{const b=peekSeeks(SEEKS_MY);return b?.by===seekOwner?{by:b.by,L:tidySeeks(b.L),up:b.up||[],del:b.del||[]}:{by:seekOwner,L:[],up:[],del:[]}};
const wipeSeeks=()=>{try{localStorage.removeItem(SEEKS_MY)}catch{}};
if(peekSeeks(SEEKS_MY)&&peekSeeks(SEEKS_MY).by!==seekOwner)wipeSeeks();
const past=()=>seekOwner?myBoxOf().L:tidySeeks(peekSeeks(SEEKS));
function keepPast(L){
  L=L.slice(0,SEEKS_MAX);if(!seekOwner)return putSeeks(SEEKS,L);
  const b=myBoxOf(),was=new Map(b.L.map(s=>[s.q,JSON.stringify(s)])),now=L.filter(s=>was.get(s.q)!==JSON.stringify(s)).map(s=>s.q);
  b.up=[...new Set([...b.up,...now])].filter(q=>L.some(s=>s.q===q));b.del=b.del.filter(q=>!now.includes(q));b.L=L;putSeeks(SEEKS_MY,b);soonSeeks();
}
function dropPast(q){
  if(!seekOwner)return putSeeks(SEEKS,past().filter(s=>s.q!==q));
  const b=myBoxOf();b.L=b.L.filter(s=>s.q!==q);b.up=b.up.filter(x=>x!==q);b.del=[...new Set([...b.del,q])];putSeeks(SEEKS_MY,b);soonSeeks();
}
function soonSeeks(){clearTimeout(seekTimer);seekTimer=setTimeout(()=>syncSeeks(),800)}
// 계정과 맞춤. 한 번에 하나씩. pull: 계정에 있는 것(다른 기기에서 검색한 것)도 가져옴. 실패하면 up, del에 남아 다음에 다시 함
function syncSeeks(pull=false){
  clearTimeout(seekTimer);const by=seekOwner;
  return seekLine=seekLine.then(()=>matchSeeks(by,pull)).then(()=>false,e=>{console.error(e);return true}).then(bad=>{if(by===seekOwner&&by&&bad!==seekFail){seekFail=bad;recent()}});
}
async function matchSeeks(by,pull){
  const same=()=>by&&by===seekOwner,edit=f=>{const b=myBoxOf();f(b);putSeeks(SEEKS_MY,b)};
  if(!same())return;
  const b=myBoxOf();if(!pull&&!b.up.length&&!b.del.length)return;
  const w=await inTown();if(!same())return;if(!w?.seeks)throw new Error('계정을 아직 읽지 못함');
  const send=async()=>{
    for(const q of myBoxOf().del){await w.seeks.remove(by,q);if(!same())return;edit(b=>b.del=b.del.filter(x=>x!==q))}
    // 계정은 저장한 순서로 8개를 남기므로 오래된 것부터 올림
    for(const s of myBoxOf().L.reverse()){
      if(!myBoxOf().up.includes(s.q))continue;
      const t=JSON.stringify(s);if(t.length<20000){await w.seeks.put(by,s.q,s);if(!same())return}
      edit(b=>{if(JSON.stringify(b.L.find(x=>x.q===s.q))===t)b.up=b.up.filter(x=>x!==s.q)}); // 올리는 동안 또 바뀌었으면 남겨 둠
    }
  };
  await send();if(!pull||!same())return;
  const R=await w.seeks.list(by);if(!same())return;
  const G=tidySeeks(peekSeeks(SEEKS)),old=JSON.stringify(past());
  edit(b=>{
    const wait=b.L.filter(s=>b.up.includes(s.q)),L=[...wait];
    for(const s of tidySeeks(R.map(r=>({...r.data,q:r.q}))))if(!b.del.includes(s.q)&&!L.some(x=>x.q===s.q))L.push(s);
    // 로그인하기 전에 이 브라우저에서 검색한 것은 내 계정으로 옮김
    for(const s of G)if(!L.some(x=>x.q===s.q)){L.push(s);b.up.push(s.q)}
    b.L=L.sort((x,y)=>(y.at||0)-(x.at||0)).slice(0,SEEKS_MAX);b.up=b.up.filter(q=>b.L.some(s=>s.q===q));
  });
  if(G.length){try{localStorage.removeItem(SEEKS)}catch{}await send()}
  seekPulled=Date.now();if(same()&&old!==JSON.stringify(past()))recent();
}
// 첫 화면에 올 때 1분이 지났으면 다른 기기에서 검색한 것을 다시 가져옴
const pullSeeks=()=>{if(seekOwner&&Date.now()-seekPulled>6e4)syncSeeks(true)};
// 로그인·로그아웃하거나 계정이 바뀜. 앞 사람의 기록과 보던 결과를 치움
function seekOwnerChanged(){
  const id=myId(),was=seekOwner;if(id===was)return;
  seekOwner=id;seekFail=false;seekPulled=0;clearTimeout(seekTimer);
  if(was){wipeSeeks();forgetSeek()}
  recent();pullSeeks();
}
addEventListener('storage',e=>{if(!e.key||e.key.startsWith('sb-'))seekOwnerChanged()});
addEventListener('pageshow',e=>{if(e.persisted)seekOwnerChanged()});
addEventListener('load',()=>setTimeout(pullSeeks,1600)); // 커뮤니티 화면을 미리 불러오는 때(index.html)에 맞춤
