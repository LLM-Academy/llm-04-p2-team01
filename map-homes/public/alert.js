// 새 매물 알림: 검색 결과의 조건을 적어 두고, 그 뒤에 새로 올라온 매물 가운데 맞는 것을 알려 줌(거르는 기준은 match.js)
// 두 가지: 사이트를 열 때 알림 > 전체에 보여 주기(두는 곳은 my-homes.js), 휴대폰 알림을 허용하면 사이트를 닫아 둬도 알리기(sw.js, api/push.js, api/notify.js, api/message.js)
// known: 이미 확인한 매물 번호. list: 지켜보는 조건. news: 찾은 매물 {home, w: 조건 번호, at, read, demo}
const WATCH_MAX=5,NEWS_MAX=30;
// ---- 조건 ----
// 거르는 조건만 적음. AI가 짐작한 '있으면 좋은 것'과 후기는 넣지 않음(화면에 지켜보는 조건을 그대로 보여 줌)
const condNow=()=>({u:picked?.name||'',fee:most.fee<Infinity?most.fee:null,dep:most.dep<Infinity?most.dep:null,limit:limit<Infinity?limit:null,forms:[...forms].sort(),extra:[...extra].sort((a,b)=>a[0]<b[0]?-1:1)});
const COND=['u','fee','dep','limit','forms','extra'],condKey=w=>JSON.stringify(COND.map(k=>w[k]));
const condNames=w=>[w.fee!==null&&ADD.rent[0](w.fee),w.dep!==null&&ADD.dep[0](w.dep),w.limit!==null&&VAL.time[0](w.limit),w.forms.length&&ADD.form[0](w.forms),...w.extra.filter(([k])=>YES[k]||VAL[k]).map(([k,v])=>nameOfCond(k,v))].filter(Boolean);
// ---- 새 매물 확인: 사이트를 열 때 한 번 ----
function checkNew(demo=false){
  const H=window.HOMES||[],old=new Set(alarm.known);if(!H.length||!alarm.list.length)return 0;
  const ids=[...H.map(o=>o.id),...alarm.known.filter(id=>unsure(id)&&!H.some(o=>o.id===id))],add=[];
  if(!old.size){alarm.known=ids;keepWatch();return 0} // 무엇을 확인했는지 모르면 모두 새 매물로 알리지 않음
  for(const w of alarm.list)for(const o of fitsOf(w))if(!old.has(o.id)&&![...add,...alarm.news].some(n=>n.home===o.id))add.push({home:o.id,w:w.id,at:Date.now(),read:false,...(demo&&{demo})});
  alarm.known=ids;alarm.news=[...add,...alarm.news].slice(0,NEWS_MAX);keepWatch();badge();
  return add.length;
}
const newsNow=()=>alarm.news.map(n=>({...n,o:(window.HOMES||[]).find(o=>o.id===n.home),c:alarm.list.find(w=>w.id===n.w)})).filter(n=>n.o&&n.c&&(!n.o.has.includes('women')||window.sex==='f'));
// 메뉴의 안 읽은 수는 하나만 씀(index.html의 showUnread): 새 매물 + 커뮤니티(fit.js가 알려 줌)
const drawUnread=window.showUnread,unreadHomes=()=>newsNow().filter(n=>!n.read).length;let unreadTown=0;
const badge=()=>drawUnread(unreadHomes()+unreadFavs()+unreadTown);
window.showUnread=n=>{unreadTown=n;badge()};
// ---- 휴대폰 알림 ----
// PUSH_PUBLIC: build.js가 넣는 공개키. 없으면(내 컴퓨터, 키를 넣기 전) 이 기능을 숨기고 사이트 안의 알림만 씀
const PUSH=window.PUSH_PUBLIC||'',canPush=!!PUSH&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
// 아이폰은 홈 화면에 추가해서 열어야만 알림을 받을 수 있음
const needHome=!!PUSH&&!canPush&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
// 휴대폰이 허락을 묻는 것은 한 번이지만, 알림은 종류마다 따로 켬. home 새 방, fav 찜한 매물, msg 메시지(켠 계정의 번호를 적어 두어 다른 사람이 로그인하면 꺼진 것으로 봄)
const PUSH_KINDS='gj-push-kinds';
let pushOn=false,pushBusy=false,pushSaid='',pushSaidOf='',pushKinds={home:true,fav:true}; // 종류를 나누기 전에 켠 사람은 새 방과 찜한 매물
try{pushOn=canPush&&localStorage['gj-push']==='1'&&Notification.permission==='granted'}catch{}
pushKinds=peekBox(PUSH_KINDS)||pushKinds;
const setPush=on=>{pushOn=on;try{on?localStorage['gj-push']='1':localStorage.removeItem('gj-push')}catch{}};
const kindOn=k=>k==='msg'?!!homeOwner&&pushKinds.msg===homeOwner:!!pushKinds[k],pushFor=k=>pushOn&&kindOn(k);
// 처음 열 때 등록하지 못했어도(통신 끊김) 알림을 켤 때 다시 등록함
const swAdd=()=>navigator.serviceWorker.register('sw.js');if(canPush)swAdd().catch(()=>{});
const swReady=()=>Promise.race([swAdd().then(()=>navigator.serviceWorker.ready),new Promise((_,no)=>setTimeout(()=>no(Error('sw')),8000))]);
// 메시지 알림은 로그인 증명을 함께 보냄(search.js의 askAI)
async function tellServer(body){
  const r=body.msg?await askAI('api/push',body,15000):await fetch('api/push',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error(r.status);
}
// 켠 종류에 필요한 것만 보냄. 앞의 것이 끝난 뒤 그때의 값으로 보내, 늦게 도착한 옛 값이 새 값을 덮지 않게 함
let pushLine=Promise.resolve();
const inLine=fn=>pushLine=pushLine.catch(()=>{}).then(fn);
const sendWatch=sub=>inLine(()=>tellServer({sub:sub.toJSON(),lang,sex:window.sex||null,known:alarm.known,msg:kindOn('msg'),
  list:kindOn('home')?alarm.list.map(w=>Object.fromEntries(COND.map(k=>[k,w[k]]))):[],favs:kindOn('fav')?favs.filter(f=>!f.gone).map(({id,rent,dep,fee,name})=>({id,rent,dep,fee,name})):[]}));
const mySub=async()=>(await swReady()).pushManager.getSubscription();
// k: 켤 종류. 이미 다른 종류를 켰으면 더하고, 아니면 이것만 켬
async function startPush(k){
  if(!canPush||pushBusy||k==='msg'&&!homeOwner)return;pushBusy=true;pushSaid='';pushSaidOf=k;let sub;const was=pushKinds,had=pushOn;
  pushKinds={...had?pushKinds:{},[k]:k==='msg'?homeOwner:true};
  try{
    // 권한은 단추를 누른 바로 그때만 물을 수 있어 가장 먼저 물음
    if(await Notification.requestPermission()!=='granted'){pushKinds=was;pushSaid=tr('알림이 막혀 있습니다. 브라우저 설정에서 이 사이트의 알림을 허용해 주세요.')}
    else{
      const m=(await swReady()).pushManager,key=Uint8Array.from(atob(PUSH.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      sub=await m.getSubscription();
      if(sub&&String(new Uint8Array(sub.options.applicationServerKey||0))!==String(key)){await sub.unsubscribe();sub=null} // 키를 바꾼 뒤
      sub||=await m.subscribe({userVisibleOnly:true,applicationServerKey:key});await sendWatch(sub);setPush(true);putBox(PUSH_KINDS,pushKinds);
    }
  }catch{
    pushKinds=was;pushSaid=tr('휴대폰 알림을 켜지 못했습니다. 잠시 뒤 다시 해 주세요.');
    if(!had){await sub?.unsubscribe().catch(()=>{});setPush(false)} // 이미 켠 다른 알림은 그대로 둠
  }
  pushBusy=false;redrawPush();
}
// 한 종류만 끔. 남은 것이 없으면 이 기기의 알림을 모두 지움
async function dropPush(k){
  if(pushBusy)return;const was=pushKinds;pushKinds={...pushKinds,[k]:false};pushSaidOf=k;
  if(!['home','fav','msg'].some(kindOn)){await stopPush();pushSaidOf=k;return}
  pushBusy=true;pushSaid='';
  try{const sub=await mySub();if(sub)await sendWatch(sub);else setPush(false);putBox(PUSH_KINDS,pushKinds)}
  catch{pushKinds=was;pushSaid=tr('끄지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.')} // 서버에 남아 있으면 계속 오므로 껐다고 하지 않음
  pushBusy=false;redrawPush();
}
// 서버에서 먼저 지움. 서버에 닿지 못해도 이 기기의 알림 주소를 없애므로 알림은 오지 않고, 서버는 다음에 보낼 때 없어진 것을 알고 지움
let pushStop;const stopPush=()=>pushStop=endPush();
async function endPush(){
  while(pushBusy)await new Promise(r=>setTimeout(r,200)); // 켜는 중에 로그아웃해도 빠뜨리지 않음
  pushBusy=true;pushSaid='';setPush(false);dropBox(PUSH_KINDS);
  try{const sub=await mySub();if(sub){await inLine(()=>tellServer({off:sub.endpoint})).catch(()=>{});await sub.unsubscribe()}}catch{}
  pushBusy=false;redrawPush();
}
// 조건, 언어, 성별이 바뀌었거나 사이트를 다시 열었을 때 서버의 것도 맞춤. 켠 종류가 남아 있지 않으면(메시지만 켠 채 로그아웃) 끔
async function syncPush(){
  if(!pushOn||pushBusy)return;if(!['home','fav','msg'].some(kindOn))return stopPush();
  try{const sub=await mySub();if(sub)await sendWatch(sub);else{setPush(false);redrawPush()}}catch{} // 다음에 열 때 다시 맞춤
}
const redrawPush=()=>{if(document.body.dataset.page==='rooms')watchPage();else if(open)paintFavs();else refresh();if(inq.open)inq.repaint?.();redrawTown()};
// ---- 켜고 끄는 줄. 찜한 매물 화면에는 찜만, 알림 설정에는 모두 ----
const PRIVATE='휴대폰 알림을 켜면 지켜보는 조건, 찜한 매물, 언어, 성별과 이 기기의 알림 주소를 서버에 저장하고, 끄면 지웁니다.';
const PRIVATE_MSG='메시지 알림을 켜면 내 계정과 이 기기의 알림 주소를 이어서 서버에 저장하고, 끄거나 로그아웃하면 지웁니다. 알림에는 보낸 사람의 닉네임만 나오고 내용은 나오지 않습니다.';
const PUSH_ROWS=()=>({home:[tr('새 방'),tr('지켜보는 조건에 맞는 새 방이 올라오면 알려 드립니다. 하루에 한 번 확인합니다.')],
  fav:[tr('찜한 매물'),tr('찜한 방의 가격이 바뀌거나 방이 내려가면 알려 드립니다. 하루에 한 번 확인합니다.')],
  msg:broker?['문의와 메시지','유학생의 매물 문의나 메시지가 오면 바로 알려 드립니다.']:[tr('메시지'),tr('집주인의 답장이나 메시지가 오면 바로 알려 드립니다.')]});
function pushRow(L){
  const d=el('section','push');d.append(el('h2','',tr('휴대폰 알림')));
  if(needHome){d.append(el('p','',tr('아이폰은 공유 단추에서 ‘홈 화면에 추가’를 누른 뒤, 홈 화면의 아이콘으로 열면 알림을 받을 수 있습니다.')));return d}
  const f=document.activeElement?.dataset?.push,box=el('div','kinds'),W=PUSH_ROWS();
  for(const k of L){
    const r=el('label','kind'),t=el('span'),i=el('input'),login=k==='msg'&&!homeOwner;
    i.type='checkbox';i.setAttribute('role','switch');i.dataset.push=k;i.checked=pushFor(k);i.disabled=pushBusy||login;i.onchange=()=>{i.checked?startPush(k):dropPush(k);box.querySelectorAll('input').forEach(x=>x.disabled=true)};
    t.append(el('b','',W[k][0]),el('small','',login?tr('Google로 로그인하면 켤 수 있습니다.'):W[k][1]));r.append(t,i);box.append(r);
    if(f===k)setTimeout(()=>i.isConnected&&i.focus());
  }
  const say=el('p','said',Notification.permission==='denied'?tr('알림이 막혀 있습니다. 브라우저 설정에서 이 사이트의 알림을 허용해 주세요.'):L.includes(pushSaidOf)?pushSaid:'');say.setAttribute('role','status');
  d.append(box,say);return d;
}
// ---- 메시지 알림을 권하는 곳: 문의를 보낸 뒤(inquiry.js), 알림 > 메시지 위(fit.js). '나중에'를 누르면 다시 권하지 않고 알림 설정에서만 켬 ----
const LATER='gj-push-later';
const askMsg=()=>canPush&&!!homeOwner&&!window.TRY&&!pushFor('msg')&&!peekBox(LATER);
const laterMsg=()=>{putBox(LATER,1);redrawPush()};
function msgAsk(){
  if(!askMsg())return[];
  const d=el('div','askpush'),yes=el('button','btn',tr('메시지 알림 받기')),no=el('button','later',tr('나중에')),say=el('p','said',pushSaidOf==='msg'?pushSaid:'');
  yes.type=no.type='button';yes.disabled=pushBusy;yes.onclick=()=>{yes.disabled=true;startPush('msg')};no.onclick=laterMsg;say.setAttribute('role','status');
  d.append(el('p','',tr('답장이 오면 휴대폰으로 알림을 받으시겠습니까?')),yes,no,el('small','',tr(PRIVATE_MSG)),say);return[d];
}
window.townAsk=()=>askMsg()?{text:broker?'문의가 오면 휴대폰으로 알림을 받으시겠습니까?':tr('메시지가 오면 휴대폰으로 알림을 받으시겠습니까?'),go:tr('알림 설정'),later:tr('나중에')}:null;
window.laterMsg=laterMsg;
// 대화를 열어 읽으면 그 사람의 알림을 휴대폰에서도 지움(fit.js가 부름)
window.readPush=id=>{if(pushFor('msg'))navigator.serviceWorker.getRegistration().then(r=>r?.getNotifications({tag:'talk-'+id})).then(L=>L?.forEach(n=>n.close())).catch(()=>{})};
// ---- 검색 결과의 단추(search.js의 rec이 부름) ----
let watchSaid='';
function watchBar(){
  if(broker)return[]; // 공인중개사와 집주인은 방을 찾지 않음
  const w=condNow();if(!window.HOMES||!condNames(w).length)return[];
  const d=el('div','watch'),mine=alarm.list.find(o=>condKey(o)===condKey(w)),said=watchSaid;watchSaid='';
  if(extra.has('women')&&window.sex!=='f')d.append(el('p','',tr('여성 전용 방 알림은 내 계정에서 성별을 여성으로 고르면 받을 수 있습니다.')));
  else if(mine)d.append(el('p','',pushSaidOf==='home'&&pushSaid||(pushFor('home')?tr('이 조건에 맞는 새 방이 올라오면 사이트를 닫아 둬도 알려 드립니다.'):tr('이 조건으로 새 방을 지켜보고 있습니다.'))),chip(tr('알림 설정'),()=>{location.hash='homealert'}));
  else d.append(el('p','',said||tr('이 조건에 맞는 새 방이 올라오면 알림을 받으시겠습니까?')),chip(tr('새 방 알림 받기'),()=>{
    if(alarm.list.length>=WATCH_MAX)watchSaid=tr`알림은 ${WATCH_MAX}개까지 받을 수 있습니다. 내 계정의 알림 설정에서 하나를 지워 주세요.`;
    else{
      const was=alarm;alarm={known:(window.HOMES||[]).map(o=>o.id),list:[{id:Date.now(),at:Date.now(),...w},...alarm.list],news:alarm.news};
      if(!keepWatch()){alarm=was;watchSaid=tr('이 브라우저에 저장하지 못했습니다.')}
    }
    refresh();if(alarm.list.some(o=>condKey(o)===condKey(w)))pushFor('home')?syncPush():startPush('home');
  }));
  if(!mine&&canPush&&!pushFor('home'))d.append(el('small','',tr(PRIVATE)));
  return[d];
}
// ---- 알림 > 전체: 커뮤니티 알림과 시간순으로 섞어 보여 줌. 그리는 것은 fit/fit.js, 여기서는 내용만 줌 ----
// 돌려주는 값: {key, at, fresh, demo, title, lines: [글, ...], ok 맞는 조건이나 바뀐 금액}
let noHome=false; // 휴대폰 알림을 눌렀는데 그 매물이 이미 없음
window.homeNotices=()=>[
  ...newsNow().map(({o,c,at,read,demo,home})=>atUni(c,()=>{const t=tripTo(o);return{key:'n'+home,at,fresh:!read,demo,title:tr('조건에 맞는 새 방이 올라왔습니다'),
    lines:[`${tr`월세 ${won(o.rent)}`} · ${tr`보증금 ${won(o.dep)}`}`,titleOf(o)+(t?` · ${tripOf(o).split(' · ')[0]}`:'')],ok:`${tr('맞는 조건')}: ${condNames(c).join(', ')}`}})),
  ...favs.filter(f=>f.note).map(f=>{
    const o=(window.HOMES||[]).find(o=>o.id===f.id),c=!f.gone&&o&&favDiff(f.note.was,o),at=f.note.at,base={key:'f'+f.id,at,fresh:f.read===false,demo:f.note.demo};
    return f.gone?{...base,title:tr('찜한 매물이 목록에서 내려갔습니다'),lines:[f.name,tr('계약됐거나 집주인이 내린 방입니다.')]}:c&&{...base,title:c.down?tr('찜한 매물의 가격이 내렸습니다'):tr('찜한 매물의 가격이 바뀌었습니다'),lines:[titleOf(o)],ok:c.text};
  })].filter(Boolean).sort((a,b)=>b.at-a.at);
window.homeWords=()=>({demo:tr('시연'),note:noHome?tr('그 방은 지금 목록에 없습니다. 계약됐거나 집주인이 내린 방입니다.'):''});
function openNotice(key){
  const id=+key.slice(1),f=key[0]==='f'&&favOf(id);
  if(f)f.read=true;else alarm.news.forEach(n=>{if(n.home===id)n.read=true});
  keepFavs();keepWatch();badge();redrawTown();
  f?.gone?location.hash='homes':openHome(id,'alerts');
}
window.openNotice=openNotice;
// '모두 읽음'을 누름
window.readHomes=()=>{alarm.news.forEach(n=>{n.read=true});favs.forEach(f=>{f.read=true});keepWatch();keepFavs();badge();redrawTown()};
const redrawTown=()=>{try{$('#town')?.contentWindow.redraw?.()}catch{}};
// ---- 프로필에서 여는 화면: 찜한 매물(#homes), 알림 설정(#homealert) ----
function watchPage(){
  const W=$('#watch'),on=document.body.dataset.page==='rooms',h=location.hash.slice(1);W.hidden=!on;
  if(document.body.dataset.page!=='alerts')noHome=false;
  if(!on){litFavs.clear();return}
  const at=W.scrollTop,box=el('div','wrap'),back=el('a','toMe','← '+tr('내 계정'));back.href='#me';box.append(back);
  if(h==='homes')favPage(box);else alarmPage(box);
  W.replaceChildren(box);W.scrollTop=at;
}
function alarmPage(box){
  if(canPush||needHome)box.append(pushRow(broker?['msg']:['home','fav','msg']));
  else box.append(el('p','none',tr('이 브라우저에서는 휴대폰 알림을 쓸 수 없습니다. 사이트를 열면 알림 메뉴에서 볼 수 있습니다.')));
  if(broker)return void box.append(el('p','fine',tr(PRIVATE_MSG)));
  const c=el('section');c.append(el('h2','',tr('지켜보는 조건')));
  c.append(...alarm.list.length?alarm.list.map(watchRow):[el('p','none',tr('아직 지켜보는 조건이 없습니다. 방을 찾은 뒤 결과 화면에서 ‘새 방 알림 받기’를 눌러 주세요.')),chip(tr('방 찾으러 가기'),()=>{location.hash=''})]);box.append(c);
  if(DEMO&&alarm.list.length)box.append(demoBox());
  box.append(el('p','fine',[keptText()||(canPush?'':tr('조건은 이 브라우저에만 저장됩니다. 사이트를 열 때마다 새 방을 확인합니다.')+' ')+tr('Google로 로그인하면 다른 기기에서도 볼 수 있습니다.'),canPush&&tr(PRIVATE)].filter(Boolean).join(' ')));
  if(canPush)box.append(el('p','fine',tr(PRIVATE_MSG)));
}
const condText=w=>[uniOf(w)&&nick(uniOf(w)),...condNames(w)].filter(Boolean).join(' · ');
function watchRow(w){
  const d=el('div','cond'),t=el('div'),x=chip('×',()=>{alarm.list=alarm.list.filter(o=>o.id!==w.id);alarm.news=alarm.news.filter(n=>n.w!==w.id);keepWatch();badge();redrawTown();syncPush();watchPage()});
  t.append(el('b','',condText(w)),el('small','',tr`지금 맞는 방 ${fitsOf(w).length}개`));x.className='x';x.setAttribute('aria-label',tr`${condText(w)} 알림 지우기`);d.append(t,x);return d;
}
// ---- 시연(주소에 ?demo를 붙였을 때만): 맞는 매물 두 개를 아직 못 본 것으로 돌리고 똑같이 확인함 ----
function demoBox(){
  const d=el('section','demobox'),p=el('p','fine');p.setAttribute('role','status');
  d.append(chip(tr('시연: 새 방이 올라온 상황 만들기'),()=>{
    const seen=alarm.news.map(n=>n.home),L=alarm.list.flatMap(w=>fitsOf(w).filter(o=>!seen.includes(o.id)).slice(0,2)).slice(0,2).map(o=>o.id);
    alarm.known=alarm.known.filter(id=>!L.includes(id));
    if(checkNew(true)){redrawTown();location.hash='alerts'}else p.textContent=tr('더 보여 줄 맞는 방이 없습니다.');
  }),p);return d;
}
loadHomes();checkNew();checkFavs();badge();watchPage();if(document.body.dataset.page==='me')mePage();refresh();syncPush();loadCrowd();
// 휴대폰 알림을 눌러서 열었을 때(sw.js): 그 매물을 바로 보여 줌. ?talk면 그 사람과의 대화로. ?saved면 찜한 매물으로. 지난 검색을 되살리며 예약한 다시 그리기(wait)는 상세를 닫으므로 취소함
{const q=new URLSearchParams(location.search),id=+q.get('home'),talk=q.get('talk'),go=h=>{location.hash=h;route()};
  if(talk!==null){
    q.delete('talk');history.replaceState(null,'',location.pathname+(q.size?'?'+q:''));
    if(/^[0-9a-f-]{36}$/.test(talk)){cancelAnimationFrame(wait);openTalk(talk)}
  }else if(id||q.has('saved')){
    cancelAnimationFrame(wait);q.delete('home');q.delete('saved');history.replaceState(null,'',location.pathname+(q.size?'?'+q:''));
    const o=(window.HOMES||[]).find(o=>o.id===id);if(o&&!barred(o)){openHome(id,'alerts');[...alarm.news.filter(n=>n.home===id),favOf(id)].forEach(n=>{if(n)n.read=true});keepWatch();keepFavs();badge()}
    else if(id){go('alerts');noHome=true;redrawTown()}else go('homes');
  }}
