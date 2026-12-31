// 새 매물 알림: 검색 결과의 조건을 적어 두고, 그 뒤에 새로 올라온 매물 가운데 맞는 것을 알려 줌(거르는 기준은 match.js)
// 두 가지: 사이트를 열 때 '알림' 메뉴에 보여 주기(이 브라우저에만 저장), 휴대폰 알림을 허용하면 사이트를 닫아 둬도 알리기(sw.js, api/push.js, api/notify.js)
// known: 이미 확인한 매물 번호. list: 지켜보는 조건. news: 찾은 매물 {home, w: 조건 번호, at, read, demo}
const WATCH_MAX=5,NEWS_MAX=30;
let alarm={known:[],list:[],news:[]};
try{const o=JSON.parse(localStorage['gj-watch']);if(['known','list','news'].every(k=>Array.isArray(o?.[k])))alarm=o}catch{}
const keepWatch=()=>{try{localStorage['gj-watch']=JSON.stringify(alarm);return true}catch{return false}};
// ---- 조건 ----
// 거르는 조건만 적음. AI가 짐작한 '있으면 좋은 것'과 후기는 넣지 않음(화면에 지켜보는 조건을 그대로 보여 줌)
const condNow=()=>({u:picked?.name||'',fee:most.fee<Infinity?most.fee:null,dep:most.dep<Infinity?most.dep:null,limit:limit<Infinity?limit:null,forms:[...forms].sort(),extra:[...extra].sort((a,b)=>a[0]<b[0]?-1:1)});
const COND=['u','fee','dep','limit','forms','extra'],condKey=w=>JSON.stringify(COND.map(k=>w[k]));
const condNames=w=>[w.fee!==null&&ADD.rent[0](w.fee),w.dep!==null&&ADD.dep[0](w.dep),w.limit!==null&&VAL.time[0](w.limit),w.forms.length&&ADD.form[0](w.forms),...w.extra.filter(([k])=>YES[k]||VAL[k]).map(([k,v])=>nameOfCond(k,v))].filter(Boolean);
// ---- 새 매물 확인: 사이트를 열 때 한 번 ----
function checkNew(demo=false){
  const H=window.HOMES||[],old=new Set(alarm.known);if(!H.length||!alarm.list.length)return 0;
  const add=[];
  for(const w of alarm.list)for(const o of fitsOf(w))if(!old.has(o.id)&&![...add,...alarm.news].some(n=>n.home===o.id))add.push({home:o.id,w:w.id,at:Date.now(),read:false,...(demo&&{demo})});
  alarm.known=H.map(o=>o.id);alarm.news=[...add,...alarm.news].slice(0,NEWS_MAX);keepWatch();badge();
  return add.length;
}
const newsNow=()=>alarm.news.map(n=>({...n,o:(window.HOMES||[]).find(o=>o.id===n.home),c:alarm.list.find(w=>w.id===n.w)})).filter(n=>n.o&&n.c&&(!n.o.has.includes('women')||window.sex==='f'));
// 메뉴의 안 읽은 수는 하나만 씀(index.html의 showUnread): 새 매물 + 커뮤니티(fit.js가 알려 줌)
const drawUnread=window.showUnread,unreadHomes=()=>newsNow().filter(n=>!n.read).length;let unreadTown=0;
const badge=()=>{drawUnread(unreadHomes()+unreadFavs()+unreadTown);tabCounts()};
window.showUnread=n=>{unreadTown=n;badge()};
function tabCounts(){[unreadHomes(),unreadFavs(),unreadTown].forEach((n,i)=>{const b=$('#watch .tabs')?.children[i];if(!b)return;b.querySelector('i')?.remove();if(n)b.append(el('i','',n>99?'99+':n))})}
// ---- 휴대폰 알림 ----
// PUSH_PUBLIC: build.js가 넣는 공개키. 없으면(내 컴퓨터, 키를 넣기 전) 이 기능을 숨기고 사이트 안의 알림만 씀
const PUSH=window.PUSH_PUBLIC||'',canPush=!!PUSH&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
// 아이폰은 홈 화면에 추가해서 열어야만 알림을 받을 수 있음
const needHome=!!PUSH&&!canPush&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
let pushOn=false,pushBusy=false,pushSaid='';try{pushOn=canPush&&localStorage['gj-push']==='1'&&Notification.permission==='granted'}catch{}
const setPush=on=>{pushOn=on;try{on?localStorage['gj-push']='1':localStorage.removeItem('gj-push')}catch{}};
// 처음 열 때 등록하지 못했어도(통신 끊김) 알림을 켤 때 다시 등록함
const swAdd=()=>navigator.serviceWorker.register('sw.js');if(canPush)swAdd().catch(()=>{});
const swReady=()=>Promise.race([swAdd().then(()=>navigator.serviceWorker.ready),new Promise((_,no)=>setTimeout(()=>no(Error('sw')),8000))]);
async function tellServer(body){const r=await fetch('api/push',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status)}
const sendWatch=sub=>tellServer({sub:sub.toJSON(),lang,sex:window.sex||null,known:alarm.known,list:alarm.list.map(w=>Object.fromEntries(COND.map(k=>[k,w[k]]))),favs:favs.filter(f=>!f.gone).map(({id,rent,dep,fee,name})=>({id,rent,dep,fee,name}))});
async function startPush(){
  if(!canPush||pushBusy)return;pushBusy=true;pushSaid='';let sub;
  try{
    // 권한은 단추를 누른 바로 그때만 물을 수 있어 가장 먼저 물음
    if(await Notification.requestPermission()!=='granted')pushSaid=tr('알림이 막혀 있어요. 브라우저 설정에서 이 사이트의 알림을 허용해 주세요.');
    else{
      const m=(await swReady()).pushManager,key=Uint8Array.from(atob(PUSH.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      sub=await m.getSubscription();
      if(sub&&String(new Uint8Array(sub.options.applicationServerKey||0))!==String(key)){await sub.unsubscribe();sub=null} // 키를 바꾼 뒤
      sub||=await m.subscribe({userVisibleOnly:true,applicationServerKey:key});await sendWatch(sub);setPush(true);
    }
  }catch{await sub?.unsubscribe().catch(()=>{});setPush(false);pushSaid=tr('휴대폰 알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요.')}
  pushBusy=false;redrawPush();
}
// 서버에서 먼저 지움. 서버에 닿지 못해도 이 기기의 알림 주소를 없애므로 알림은 오지 않고, 서버는 다음에 보낼 때 없어진 것을 알고 지움
async function stopPush(){
  if(pushBusy)return;pushBusy=true;pushSaid='';setPush(false);
  try{const sub=await(await swReady()).pushManager.getSubscription();if(sub){await tellServer({off:sub.endpoint}).catch(()=>{});await sub.unsubscribe()}}catch{}
  pushBusy=false;redrawPush();
}
// 조건, 언어, 성별이 바뀌었거나 사이트를 다시 열었을 때 서버의 것도 맞춤. 지켜보는 조건도 찜한 방도 없으면 끔
async function syncPush(){
  if(!pushOn||pushBusy)return;if(!alarm.list.length&&!favs.some(f=>!f.gone))return stopPush();
  try{const sub=await(await swReady()).pushManager.getSubscription();if(sub)await sendWatch(sub);else{setPush(false);redrawPush()}}catch{} // 다음에 열 때 다시 맞춤
}
const redrawPush=()=>{if(document.body.dataset.page==='alerts')watchPage();else if(open)paintFavs();else refresh()};
function pushRow(){
  const d=el('section','push');d.append(el('h2','',tr('휴대폰 알림')));
  if(needHome)d.append(el('p','',tr('아이폰은 공유 단추에서 ‘홈 화면에 추가’를 누른 뒤, 홈 화면의 아이콘으로 열면 알림을 받을 수 있어요.')));
  else{
    d.append(el('p','',pushSaid||(pushOn?tr('켜져 있어요. 사이트를 닫아 둬도 새 방과 찜한 방 소식을 알려 드려요.'):tr('켜면 사이트를 닫아 둬도 새 방과 찜한 방 소식을 알려 드려요.'))),chip(pushOn?tr('휴대폰 알림 끄기'):tr('휴대폰 알림 켜기'),()=>pushOn?stopPush():startPush()));
    d.querySelector('p').setAttribute('role','status');
  }
  return d;
}
const PRIVATE='휴대폰 알림을 켜면 지켜보는 조건, 찜한 방, 언어, 성별과 이 기기의 알림 주소를 서버에 저장하고, 끄면 지워요.';
// ---- 검색 결과의 단추(search.js의 rec이 부름) ----
let watchSaid='';
function watchBar(){
  const w=condNow();if(!window.HOMES||!condNames(w).length)return[];
  const d=el('div','watch'),mine=alarm.list.find(o=>condKey(o)===condKey(w)),said=watchSaid;watchSaid='';
  if(extra.has('women')&&window.sex!=='f')d.append(el('p','',tr('여성 전용 방 알림은 프로필에서 성별을 여성으로 고르면 받을 수 있어요.')));
  else if(mine)d.append(el('p','',pushSaid||(pushOn?tr('이 조건에 맞는 새 방이 올라오면 사이트를 닫아 둬도 알려 드려요.'):tr('이 조건으로 새 방을 지켜보고 있어요.'))),chip(tr('알림 보기'),()=>{tabNow='homes';location.hash='alerts'}));
  else d.append(el('p','',said||tr('이 조건에 맞는 새 방이 올라오면 알려 드릴까요?')),chip(tr('새 방 알림 받기'),()=>{
    if(alarm.list.length>=WATCH_MAX)watchSaid=tr`알림은 ${WATCH_MAX}개까지 받을 수 있어요. 알림 메뉴에서 하나를 지워 주세요.`;
    else{
      const was=alarm;alarm={known:(window.HOMES||[]).map(o=>o.id),list:[{id:Date.now(),at:Date.now(),...w},...alarm.list],news:alarm.news};
      if(!keepWatch()){alarm=was;watchSaid=tr('이 브라우저에 저장하지 못했어요.')}
    }
    refresh();if(alarm.list.some(o=>condKey(o)===condKey(w)))pushOn?syncPush():startPush();
  }));
  if(!mine&&canPush&&!pushOn)d.append(el('small','',tr(PRIVATE)));
  return[d];
}
// ---- 알림 화면: 새 매물 | 찜한 방(fav.js) | 커뮤니티(원래 알림) ----
let tabNow='',noHome=false,lit=new Set(); // lit: 이번에 처음 본 알림(이 화면을 떠날 때까지 표시)
function watchPage(){
  const W=$('#watch'),on=document.body.dataset.page==='alerts',T=$('#town');W.hidden=!on;
  if(!on){tabNow='';noHome=false;lit.clear();litFavs.clear();delete document.body.dataset.alerts;if(T)T.inert=false;return}
  tabNow||=unreadHomes()?'homes':unreadFavs()?'saved':unreadTown?'town':alarm.list.length?'homes':favs.length?'saved':'town'; // 안 읽은 새 매물이 먼저. 지켜보는 조건이 없거나 커뮤니티 알림만 있으면 전처럼 커뮤니티부터
  document.body.dataset.alerts=tabNow;if(T)T.inert=tabNow!=='town';
  const tabs=el('div','tabs');
  [['homes','새 매물'],['saved','찜한 방'],['town','커뮤니티']].forEach(([k,n],i)=>tabs.append(chip(tr(n),()=>{tabNow=k;watchPage();$('#watch .tabs').children[i].focus()},k===tabNow)));
  if(tabNow==='town'){W.replaceChildren(tabs);return tabCounts()}
  const box=el('div','wrap');if(noHome)box.append(el('p','none',tr('그 방은 지금 목록에 없어요. 계약됐거나 집주인이 내린 방이에요.')));
  if(tabNow==='saved'){favPage(box);W.replaceChildren(tabs,box);return tabCounts()}
  const N=newsNow();N.forEach(n=>n.read||lit.add(n.home));
  if(!alarm.list.length)box.append(el('p','none',tr('아직 지켜보는 조건이 없어요. 방을 찾은 뒤 결과 화면에서 ‘새 방 알림 받기’를 눌러 주세요.')),chip(tr('방 찾으러 가기'),()=>{location.hash=''}));
  else{
    const s=el('section');s.append(el('h2','',tr('새로 올라온 방')));
    s.append(...N.length?N.map(newsCard):[el('p','none',tr('아직 새로 올라온 방이 없어요. 사이트를 열 때마다 확인해 드려요.'))]);
    const c=el('section');c.append(el('h2','',tr('지켜보는 조건')),...alarm.list.map(watchRow));box.append(s,c);if(canPush||needHome)box.append(pushRow());
    if(DEMO)box.append(demoBox());
  }
  box.append(el('p','fine',tr(canPush?PRIVATE:'조건은 이 브라우저에만 저장돼요. 사이트를 열 때마다 새 방을 확인해요.')));
  W.replaceChildren(tabs,box);tabCounts();
  if(N.some(n=>!n.read)){alarm.news.forEach(n=>{n.read=true});keepWatch();badge()}
}
const condText=w=>[uniOf(w)&&nick(uniOf(w)),...condNames(w)].filter(Boolean).join(' · ');
function watchRow(w){
  const d=el('div','cond'),t=el('div'),x=chip('×',()=>{alarm.list=alarm.list.filter(o=>o.id!==w.id);alarm.news=alarm.news.filter(n=>n.w!==w.id);keepWatch();badge();syncPush();watchPage()});
  t.append(el('b','',condText(w)),el('small','',tr`지금 맞는 방 ${fitsOf(w).length}개`));x.className='x';x.setAttribute('aria-label',tr`${condText(w)} 알림 지우기`);d.append(t,x);return d;
}
// 왜 알렸는지: 맞은 조건과, 지금 맞는 방들 가운데 가장 싸거나 가까운지
function newsCard({o,c,at,demo}){
  const b=el('button','news'+(lit.has(o.id)?' lit':'')),top=el('span','when',dayOf(at));b.type='button';
  if(demo)top.append(' ',el('i','demo',tr('시연')));
  atUni(c,()=>{
    const L=fitsOf(c).filter(x=>x!==o),t=tripTo(o),why=[];
    if(L.length&&L.every(x=>cost(x)>cost(o)))why.push(tr('조건에 맞는 방 가운데 월세+관리비가 가장 싸요.'));
    if(t&&L.length&&L.every(x=>(tripTo(x)?.[0]??999)>t[0]))why.push(tr('조건에 맞는 방 가운데 학교에서 가장 가까워요.'));
    b.append(top,el('b','',tr`월세 ${won(o.rent)}`),el('span','',`${tr`보증금 ${won(o.dep)}`} · ${o.fee?tr`관리비 ${won(o.fee)}`:tr('관리비 없음')}`),el('small','',`${titleOf(o)} · ${o.area}㎡`));
    if(t)b.append(el('small','',tripOf(o)));
    b.append(el('small','ok',`${tr('맞는 조건')}: ${condNames(c).join(', ')}`),...why.map(s=>el('small','ok',s)));
  });
  b.onclick=()=>openHome(o.id,'alerts');const d=el('div','newsbox');d.append(b,heart(o));return d;
}
// ---- 시연(주소에 ?demo를 붙였을 때만): 맞는 매물 두 개를 아직 못 본 것으로 돌리고 똑같이 확인함 ----
const DEMO=new URLSearchParams(location.search).has('demo');
function demoBox(){
  const d=el('section','demobox'),p=el('p','fine');p.setAttribute('role','status');
  d.append(chip(tr('시연: 새 방이 올라온 상황 만들기'),()=>{
    const seen=alarm.news.map(n=>n.home),L=alarm.list.flatMap(w=>fitsOf(w).filter(o=>!seen.includes(o.id)).slice(0,2)).slice(0,2).map(o=>o.id);
    alarm.known=alarm.known.filter(id=>!L.includes(id));
    if(checkNew(true))watchPage();else p.textContent=tr('더 보여 줄 맞는 방이 없어요.');
  }),p);return d;
}
checkNew();checkFavs();badge();watchPage();refresh();syncPush();loadCrowd();
// 휴대폰 알림을 눌러서 열었을 때(sw.js): 그 매물을 바로 보여 줌. ?saved면 찜한 방으로. 지난 검색을 되살리며 예약한 다시 그리기(wait)는 상세를 닫으므로 취소함
{const q=new URLSearchParams(location.search),id=+q.get('home'),go=k=>{location.hash='alerts';route();tabNow=k;watchPage()};
  if(id||q.has('saved')){
    cancelAnimationFrame(wait);q.delete('home');q.delete('saved');history.replaceState(null,'',location.pathname+(q.size?'?'+q:''));
    const o=(window.HOMES||[]).find(o=>o.id===id);if(o&&!barred(o))openHome(id,'alerts');else{noHome=!!id;go(id?'homes':'saved')}
  }}
