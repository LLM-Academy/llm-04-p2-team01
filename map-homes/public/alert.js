// 새 매물 알림: 검색 결과의 조건을 적어 두고, 사이트를 열 때마다 그 뒤에 새로 올라온 매물 가운데 맞는 것을 '알림'에 보여 줌
// 서버와 AI를 쓰지 않음. 조건과 알림은 이 브라우저에만 저장(내 정보와 같음). 사이트를 닫은 동안 메일 등을 보내는 기능은 아직 없음(README '새 매물 알림')
// known: 이미 확인한 매물 번호. list: 지켜보는 조건. news: 찾은 매물 {home, w: 조건 번호, at, read, demo}
const WATCH_MAX=5,NEWS_MAX=30;
let alarm={known:[],list:[],news:[]};
try{const o=JSON.parse(localStorage['gj-watch']);if(['known','list','news'].every(k=>Array.isArray(o?.[k])))alarm=o}catch{}
const keepWatch=()=>{try{localStorage['gj-watch']=JSON.stringify(alarm);return true}catch{return false}};
// ---- 조건 ----
// 거르는 조건만 적음. AI가 짐작한 '있으면 좋은 것'과 후기는 넣지 않음(화면에 지켜보는 조건을 그대로 보여 줌)
const condNow=()=>({u:picked?.name||'',fee:most.fee<Infinity?most.fee:null,dep:most.dep<Infinity?most.dep:null,limit:limit<Infinity?limit:null,forms:[...forms].sort(),extra:[...extra].sort((a,b)=>a[0]<b[0]?-1:1)});
const COND=['u','fee','dep','limit','forms','extra'],condKey=w=>JSON.stringify(COND.map(k=>w[k]));
const uniOf=w=>U.find(u=>u.name===w.u)||null;
const condNames=w=>[w.fee!==null&&ADD.rent[0](w.fee),w.dep!==null&&ADD.dep[0](w.dep),w.limit!==null&&VAL.time[0](w.limit),w.forms.length&&ADD.form[0](w.forms),...w.extra.filter(([k])=>YES[k]||VAL[k]).map(([k,v])=>nameOfCond(k,v))].filter(Boolean);
// 통학 시간은 고른 대학(picked)으로 셈하므로, 그 조건의 대학으로 잠깐 바꿔서 봄
function atUni(w,go){const was=picked;picked=uniOf(w);try{return go()}finally{picked=was}}
// 여성 전용 매물은 내 정보에서 여성을 고른 사람에게만 알림
const suits=(w,o)=>(!o.has.includes('women')||window.sex==='f')&&(w.fee===null||o.rent<=w.fee)&&(w.dep===null||o.dep<=w.dep)&&(!w.forms.length||w.forms.includes(formOf(o)))
  &&(w.limit===null||!(tripTo(o)?.[0]>w.limit))&&w.extra.every(([k,v])=>YES[k]?yes(k,o):!VAL[k]||VAL[k][1](o,k==='move'&&v<today()?today():v));
const fitsOf=w=>atUni(w,()=>(window.HOMES||[]).filter(o=>suits(w,o)));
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
const badge=()=>{drawUnread(unreadHomes()+unreadTown);tabCounts()};
window.showUnread=n=>{unreadTown=n;badge()};
function tabCounts(){[unreadHomes(),unreadTown].forEach((n,i)=>{const b=$('#watch .tabs')?.children[i];if(!b)return;b.querySelector('i')?.remove();if(n)b.append(el('i','',n>99?'99+':n))})}
// ---- 검색 결과의 단추(search.js의 rec이 부름) ----
let watchSaid='';
function watchBar(){
  const w=condNow();if(!window.HOMES||!condNames(w).length)return[];
  const d=el('div','watch'),mine=alarm.list.find(o=>condKey(o)===condKey(w)),said=watchSaid;watchSaid='';
  if(extra.has('women')&&window.sex!=='f')d.append(el('p','',tr('여성 전용 방 알림은 프로필에서 성별을 여성으로 고르면 받을 수 있어요.')));
  else if(mine)d.append(el('p','',tr('이 조건으로 새 방을 지켜보고 있어요.')),chip(tr('알림 보기'),()=>{tabNow='homes';location.hash='alerts'}));
  else d.append(el('p','',said||tr('이 조건에 맞는 새 방이 올라오면 알려 드릴까요?')),chip(tr('새 방 알림 받기'),()=>{
    if(alarm.list.length>=WATCH_MAX)watchSaid=tr`알림은 ${WATCH_MAX}개까지 받을 수 있어요. 알림 메뉴에서 하나를 지워 주세요.`;
    else{
      const was=alarm;alarm={known:(window.HOMES||[]).map(o=>o.id),list:[{id:Date.now(),at:Date.now(),...w},...alarm.list],news:alarm.news};
      if(!keepWatch()){alarm=was;watchSaid=tr('이 브라우저에 저장하지 못했어요.')}
    }
    refresh();
  }));
  return[d];
}
// ---- 알림 화면: 새 매물 | 커뮤니티(원래 알림) ----
let tabNow='',lit=new Set(); // lit: 이번에 처음 본 알림(이 화면을 떠날 때까지 표시)
function watchPage(){
  const W=$('#watch'),on=document.body.dataset.page==='alerts',T=$('#town');W.hidden=!on;
  if(!on){tabNow='';lit.clear();delete document.body.dataset.alerts;if(T)T.inert=false;return}
  tabNow||=unreadHomes()||alarm.list.length&&!unreadTown?'homes':'town'; // 안 읽은 새 매물이 먼저. 지켜보는 조건이 없거나 커뮤니티 알림만 있으면 전처럼 커뮤니티부터
  document.body.dataset.alerts=tabNow;if(T)T.inert=tabNow==='homes';
  const tabs=el('div','tabs');
  [['homes','새 매물'],['town','커뮤니티']].forEach(([k,n])=>tabs.append(chip(tr(n),()=>{tabNow=k;watchPage();$('#watch .tabs').children[k==='homes'?0:1].focus()},k===tabNow)));
  if(tabNow==='town'){W.replaceChildren(tabs);return tabCounts()}
  const N=newsNow(),box=el('div','wrap');N.forEach(n=>n.read||lit.add(n.home));
  if(!alarm.list.length)box.append(el('p','none',tr('아직 지켜보는 조건이 없어요. 방을 찾은 뒤 결과 화면에서 ‘새 방 알림 받기’를 눌러 주세요.')),chip(tr('방 찾으러 가기'),()=>{location.hash=''}));
  else{
    const s=el('section');s.append(el('h2','',tr('새로 올라온 방')));
    s.append(...N.length?N.map(newsCard):[el('p','none',tr('아직 새로 올라온 방이 없어요. 사이트를 열 때마다 확인해 드려요.'))]);
    const c=el('section');c.append(el('h2','',tr('지켜보는 조건')),...alarm.list.map(watchRow));box.append(s,c);
    if(DEMO)box.append(demoBox());
  }
  box.append(el('p','fine',tr('조건은 이 브라우저에만 저장돼요. 사이트를 닫은 동안에는 메일이나 문자를 보내지 않아요.')));
  W.replaceChildren(tabs,box);tabCounts();
  if(N.some(n=>!n.read)){alarm.news.forEach(n=>{n.read=true});keepWatch();badge()}
}
const condText=w=>[uniOf(w)&&nick(uniOf(w)),...condNames(w)].filter(Boolean).join(' · ');
function watchRow(w){
  const d=el('div','cond'),t=el('div'),x=chip('×',()=>{alarm.list=alarm.list.filter(o=>o.id!==w.id);alarm.news=alarm.news.filter(n=>n.w!==w.id);keepWatch();badge();watchPage()});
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
    b.append(el('small','ok',`${tr('조건 충족')}: ${condNames(c).join(', ')}`),...why.map(s=>el('small','ok',s)));
  });
  b.onclick=()=>openHome(o.id,'alerts');return b;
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
checkNew();badge();watchPage();refresh();
