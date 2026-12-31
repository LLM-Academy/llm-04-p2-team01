// 찜한 매물(fav.js)과 매물 알림(alert.js)을 두는 곳. 구글로 로그인했으면 내 계정(Supabase my_homes, supabase/push.sql), 아니면 이 브라우저(gj-fav, gj-watch)
// 로그인한 동안에는 계정에 있는 것의 사본을 이 브라우저(gj-homes-my)에 두고 바로 보여 줌. 로그아웃하거나 계정이 바뀌면 사본을 지움
// 사본: {by: 계정, favs, alarm, base: 마지막으로 계정에서 본 것, synced: 계정과 맞춘 적이 있는지}. base와 견줘 이 기기에서 바꾼 것과 다른 기기에서 바꾼 것을 가려 합침
const MY_HOMES='gj-homes-my',FAV_ALL=60,WATCH_ALL=10; // 여러 기기의 것을 합칠 때 남기는 수. api/push.js가 받는 수와 같음
let favs=[],alarm={known:[],list:[],news:[]},homeOwner=myId(),homeBase={},homeSynced=false,homeFail=false,homePulled=0,homeTimer=0,homeLine=Promise.resolve();
const DEMO=new URLSearchParams(location.search).has('demo'); // 시연에서 꾸민 것은 계정에 저장하지 않음
const peekBox=k=>{try{return JSON.parse(localStorage[k])}catch{return null}},putBox=(k,v)=>{try{localStorage[k]=JSON.stringify(v);return true}catch{return false}},dropBox=k=>{try{localStorage.removeItem(k)}catch{}};
const okFavs=L=>(Array.isArray(L)?L:[]).filter(f=>Number.isInteger(f?.id)),okAlarm=o=>['known','list','news'].every(k=>Array.isArray(o?.[k]))?o:{known:[],list:[],news:[]};
// 매물을 올린 사람들의 것(100000번부터, api/listed.js)을 이번에 읽지 못했으면, 안 보여도 내려간 것이 아님
const unsure=id=>id>=1e5&&!window.LISTED_OK;
const saveMine=()=>DEMO||putBox(MY_HOMES,{by:homeOwner,favs,alarm,base:homeBase,synced:homeSynced});
const keepFavs=()=>homeOwner?saveMine()&&(soonHomes(),true):putBox('gj-fav',favs);
const keepWatch=()=>homeOwner?saveMine()&&(soonHomes(),true):putBox('gj-watch',alarm);
function loadHomes(){
  let b=peekBox(MY_HOMES);homeBase={};homeSynced=false;
  if(b&&b.by!==homeOwner){
    // 계정과 한 번도 맞추지 못한 채 로그아웃했으면 잃지 않게 이 브라우저의 것으로 돌려놓음
    if(!homeOwner&&!b.synced){favs=okFavs(b.favs);alarm=okAlarm(b.alarm);if(keepFavs()&&keepWatch()){favs.forEach(f=>f.gone||tellSave(f.id,true));dropBox(MY_HOMES)}return}
    dropBox(MY_HOMES);b=null;
  }
  const G=okFavs(peekBox('gj-fav')),W=okAlarm(peekBox('gj-watch'));
  if(!homeOwner){favs=G;alarm=W;return}
  favs=okFavs(b?.favs);alarm=okAlarm(b?.alarm);homeBase=b?.base||{};homeSynced=!!b?.synced;
  if(DEMO||!G.length&&!W.list.length)return;
  // 로그인하기 전에 이 브라우저에서 찜하거나 지켜보던 것은 내 계정으로 옮김
  const ids=new Map();favs=[...favs,...G.filter(g=>!favs.some(f=>f.id===g.id))];
  for(const w of W.list){const same=alarm.list.find(o=>condKey(o)===condKey(w));ids.set(w.id,same?same.id:w.id);if(!same)alarm.list.push(w)}
  alarm.news.push(...W.news.filter(n=>!alarm.news.some(o=>o.home===n.home)).map(n=>({...n,w:ids.get(n.w)})));alarm.known=[...new Set([...alarm.known,...W.known])];
  if(!saveMine())return;
  dropBox('gj-fav');dropBox('gj-watch');G.forEach(f=>tellSave(f.id,false)); // 이제 계정으로 셈
}
// ---- 계정과 맞추기 ----
// 한 줄에 하나씩: fav 매물 번호, watch 조건, news 매물 번호, known 확인한 매물 번호들
const sig=v=>v===undefined?undefined:JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x); // 칸의 순서와 상관없이 견줌
function homeRows(){
  const R={};
  for(const{id,at,rent,dep,fee,name,gone,note,read}of favs)R['fav:'+id]={at,rent,dep,fee,name,gone:!!gone,note:note||null,read:read!==false};
  for(const w of alarm.list)R['watch:'+condKey(w)]={id:w.id,at:w.at,...Object.fromEntries(COND.map(k=>[k,w[k]]))};
  for(const n of alarm.news){const w=alarm.list.find(w=>w.id===n.w);if(w&&!n.demo)R['news:'+n.home]={w:condKey(w),at:n.at,read:!!n.read}}
  if(alarm.known.length)R['known:all']={ids:[...alarm.known].sort((a,b)=>a-b)};
  return R;
}
function takeRows(R){
  const of=k=>Object.entries(R).filter(([id])=>id.startsWith(k+':')).map(([id,v])=>[id.slice(k.length+1),v]),late=(a,b)=>b.at-a.at;
  favs=of('fav').map(([id,v])=>({id:+id,...v})).sort(late).slice(0,FAV_ALL);
  const list=of('watch').map(([,v])=>v).filter(w=>Array.isArray(w.forms)&&Array.isArray(w.extra)).sort(late).slice(0,WATCH_ALL);
  alarm={known:R['known:all']?.ids||[],list,news:of('news').map(([id,v])=>({home:+id,w:list.find(w=>condKey(w)===v.w)?.id,at:v.at,read:v.read})).filter(n=>n.w!==undefined).sort(late).slice(0,NEWS_MAX)};
}
// 같은 것을 두 기기에서 따로 바꿨을 때
function mergeRow(kind,l,r){
  if(kind==='known')return{ids:[...new Set([...l.ids,...r.ids])]};
  if(kind==='news')return{...r,read:l.read||r.read};
  if(kind!=='fav')return r;
  if(['rent','dep','fee','gone'].every(k=>l[k]===r[k]))return{...r,note:r.note||l.note,read:l.read||r.read}; // 같은 소식을 한쪽에서 읽었으면 읽은 것
  return(l.note?.at||0)>(r.note?.at||0)?l:r;
}
function soonHomes(){clearTimeout(homeTimer);homeTimer=setTimeout(syncHomes,800)}
function syncHomes(){
  clearTimeout(homeTimer);const by=homeOwner;if(!by||DEMO)return Promise.resolve();
  return homeLine=homeLine.then(()=>matchHomes(by)).then(()=>false,e=>{console.error(e);return true}).then(bad=>{if(by===homeOwner&&bad!==homeFail){homeFail=bad;watchPage()}});
}
async function matchHomes(by){
  const same=()=>by===homeOwner;if(!same())return;
  const w=await inTown();if(!same())return;if(!w?.homes)throw new Error('계정을 아직 읽지 못함');
  const got=await w.homes.list(by);if(!same())return;
  const R=Object.fromEntries(got.map(r=>[r.kind+':'+r.key,r.data])),L=homeRows(),out={},was=sig(L),conds=alarm.list.map(condKey).join();
  for(const id of new Set([...Object.keys(L),...Object.keys(R)])){
    const l=L[id],r=R[id],b=homeBase[id],mine=sig(l)!==b,theirs=sig(r)!==b;
    const v=!mine?r:!theirs?l:l&&r?mergeRow(id.split(':')[0],l,r):b===undefined?l||r:undefined; // 한쪽에서 지웠으면 지움
    if(v)out[id]=v;
  }
  takeRows(out);homeBase=Object.fromEntries(Object.entries(R).map(([id,v])=>[id,sig(v)]));homeSynced=true;homePulled=Date.now();
  // 다른 기기에서 받은 것도 지금 매물과 견줌. 열어 둔 지 오래된 화면의 매물 자료는 옛것일 수 있어 하지 않음
  if(performance.now()<6e4){checkFavs();checkNew()}
  saveMine();if(sig(homeRows())!==was)redrawHomes(conds!==alarm.list.map(condKey).join());
  // 올리기. known이 먼저 있어야 다른 기기가 이미 있던 매물을 새 매물로 알리지 않음
  const now=homeRows(),put=Object.keys(now).filter(id=>sig(now[id])!==homeBase[id]).sort((a,b)=>b.startsWith('known')-a.startsWith('known')),cut=id=>[id.slice(0,id.indexOf(':')),id.slice(id.indexOf(':')+1)];
  if(put.length){
    await w.homes.put(by,put.map(id=>{const[kind,key]=cut(id);return{kind,key,data:now[id]}}));if(!same())return;
    put.forEach(id=>{homeBase[id]=sig(now[id])});saveMine();
  }
  for(const id of Object.keys(homeBase))if(!(id in now)){await w.homes.remove(by,...cut(id));if(!same())return;delete homeBase[id];saveMine()}
}
function redrawHomes(conds){
  paintFavs();badge();redrawTown();watchPage();if(document.body.dataset.page==='me')mePage();if(conds&&!open)refresh();syncPush();
}
// 화면에 돌아왔을 때 1분이 지났으면 다른 기기에서 바꾼 것을 다시 가져옴
const pullHomes=()=>{if(homeOwner&&Date.now()-homePulled>6e4)syncHomes()};
// 로그인·로그아웃하거나 계정이 바뀜(search.js의 accountChanged)
function homeOwnerChanged(){
  const id=myId(),was=homeOwner,synced=homeSynced;if(id===was)return;
  homeOwner=id;homeFail=false;homePulled=0;clearTimeout(homeTimer);loadHomes();
  if(was&&(id||synced))stopPush(); // 앞 사람의 조건과 메시지로 이 기기에 알림이 오지 않게. 계정과 맞추지 못한 채 로그아웃했으면 메시지만 꺼짐(alert.js의 syncPush)
  redrawHomes(true);syncHomes();
}
// 처음 읽는 것(loadHomes)은 condKey, tellSave가 생긴 뒤인 alert.js 끝에서 함
addEventListener('storage',e=>{
  if(!e.key||e.key.startsWith('sb-'))homeOwnerChanged();
  else if(e.key===MY_HOMES&&homeOwner&&peekBox(MY_HOMES)?.by===homeOwner||!homeOwner&&['gj-fav','gj-watch'].includes(e.key)){loadHomes();paintFavs();badge();redrawTown();watchPage()} // 다른 탭에서 바꿈
});
addEventListener('pageshow',e=>{if(e.persisted)homeOwnerChanged()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pullHomes()});
addEventListener('load',()=>setTimeout(pullHomes,1600)); // seeks.js와 같은 때
