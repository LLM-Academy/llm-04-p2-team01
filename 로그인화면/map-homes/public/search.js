// 검색(첫 화면과 결과)과 내 정보. 적은 말은 AI(api/find.js, Gemini)가 조건으로 바꾸고, 동네와 매물은 우리 자료(data/homes.js)에서만 고름
// AI를 쓸 수 없으면 챗봇의 낱말 읽기(parse)로 대신함
// ---- 내 정보: 한 번만 넣으면 검색할 때마다 저절로 들어감. 이 브라우저에만 저장(로그인 계정에는 아직 저장할 곳이 없음) ----
// 가입할 때 묻는 것은 대학교, 성별, 나라 세 가지뿐(나라는 index.html의 nation). 돈과 통학 시간은 검색할 때마다 조건으로 받음
let my={};try{const o=JSON.parse(localStorage['gj-me'])||{};for(const k of ['uni','gender'])if(o[k])my[k]=o[k]}catch{}
// my: uni 대학교, gender 성별(f, m, x는 밝히지 않음). 남성이면 여성 전용 매물을 뺌(room.js의 meets)
const MINE={
  uni:v=>choose(U.find(u=>u.name===v)||null),
  gender:v=>{window.male=v==='m'}
};
function setMine(k,v){my[k]=v;try{localStorage['gj-me']=JSON.stringify(my)}catch{}MINE[k](v);refresh();myBox()}
// 모든 조건을 비우고 내 정보만 넣음
function baseline(){extra.clear();wants.clear();forms.clear();order='fit';slide('fee',Infinity);slide('dep',Infinity);limit=Infinity;limits();for(const k in MINE)MINE[k](my[k]);kinds()}
// ---- 적은 말 읽기 ----
const read=new Map(); // 같은 말을 다시 찾으면 AI를 또 부르지 않음
const past=()=>{try{return JSON.parse(localStorage['gj-seeks'])||[]}catch{return[]}},keepPast=L=>{try{localStorage['gj-seeks']=JSON.stringify(L.slice(0,8))}catch{}};
// AI 검색은 로그인한 사람만 쓸 수 있어 로그인 증명을 같이 보냄. 브라우저에 적힌 것이 1분 안에 끝나면 커뮤니티 화면에서 새로 받음
// 로그인에 쓸 커뮤니티 화면. 글 목록(inTown)은 기다리지 않음
async function inAuth(){
  if(!$('#town'))town(true);
  for(let i=0;i<150;i++){const w=$('#town').contentWindow;if(w?.authReady?.())return w;await new Promise(r=>setTimeout(r,100))}
}
async function bearer(fresh){
  if(!fresh)try{const s=JSON.parse(localStorage[Object.keys(localStorage).find(k=>/^sb-.+-auth-token$/.test(k))]);if(s.expires_at*1000>Date.now()+6e4)return s.access_token}catch{}
  return Promise.race([inAuth().then(w=>w?.token(fresh)).catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);
}
// 돌려주는 값: parse와 같은 모양 + ai(AI가 읽었는지), wants(있으면 좋은 것), unknown(자료가 없는 말), skip, lang
async function understand(text){
  let g=read.get(text),out=false; // out: 로그인이 끊김
  const ask=async fresh=>fetch('api/find',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+await bearer(fresh)},body:JSON.stringify({q:text,today:today()}),signal:AbortSignal.timeout(15000)});
  if(!g)try{let r=await ask();if(r.status===401)r=await ask(true);out=r.status===401;if(r.ok)read.set(text,g=await r.json())}catch{}
  const t=plain(text),p=parse(text);
  if(!g){direct(t,p);return Object.assign(p,{ai:false,out,wants:[],unknown:MISS.filter(m=>m[1].test(t)).map(m=>tr(m[0])),skip:[]})}
  const r={set:new Map(),del:new Set(g.no),hits:[],ai:true,wants:g.want,unknown:[...g.unknown],skip:g.skip,lang:g.lang};
  const S=(k,v)=>v!==undefined&&r.set.set(k,v);
  if(g.uni)r.uni=U.find(u=>u.name===g.uni);
  // 금액이 적은 글과 맞지 않아 버렸으면 낱말 읽기로 찾은 금액을 씀
  if(g.lost){g={...g};if(g.rent===undefined&&p.fee<Infinity)g.rent=p.fee;if(g.dep===undefined&&p.dep<Infinity)g.dep=p.dep;if(g.rent===undefined&&g.dep===undefined&&g.total===undefined)r.unknown.push(tr('금액(숫자로 다시 적어 주세요)'))}
  if(g.rent!==undefined)r.fee=g.rent;if(g.dep!==undefined)r.dep=g.dep;
  S('total',g.total);S('fee',g.fee);S('rentMin',g.rentMin);S('depMin',g.depMin);S('stay',g.stay);S('move',g.move);S('walk',g.walk);S('areaMin',g.area);S('floorMin',g.floor);S('age',g.age);S('house',g.house);S('talk',g.talk);S('flat',g.flat);
  // AI가 빠뜨린 것은 낱말 읽기로 채움. 확실하지 않으므로 여권 말고는 '있으면 좋음'으로만 넣음
  if(!r.uni&&p.uni&&!g.skip.includes('uni'))r.uni=p.uni;
  if(g.rent===undefined&&g.total===undefined&&g.rentMin===undefined){if(p.set.has('total'))S('total',p.set.get('total'));else if(p.fee<Infinity&&p.fee!==g.dep)r.fee=p.fee}
  if(g.dep===undefined&&g.depMin===undefined&&p.dep<Infinity)r.dep=p.dep;
  ['stay','move','fee'].forEach(k=>g[k]===undefined&&S(k,p.set.get(k)));
  const extraWant=[...p.set.keys()].filter(k=>YES[k]&&![...g.must,...g.want,...g.no].includes(k));
  if(extraWant.includes('passport'))S('passport',true);r.wants=[...g.want,...extraWant.filter(k=>k!=='passport')];
  if(g.ride)g.ride===30||g.ride===45?r.limit=g.ride:S('time',g.ride);
  if(g.place){const w=GU[g.place]||g.place;PLACES.includes(w)?S('place',w):r.unknown.push(g.place)}
  g.must.forEach(k=>YES[k]&&S(k,true));
  if(g.forms.length)r.forms=new Set(g.forms);
  if(g.order)r.order=g.order;
  return r;
}
// ---- 검색하기 ----
let query='',missed=[],byAI=true,skipped=new Set(),told='',turn=0; // skipped: 이번 검색에서 묻지 않을 질문. told: 결과를 번역해 줄 언어
const want=$('#want');
async function seek(text){
  text=text.trim();const eg=examples().find(e=>e.text===text);
  if(text&&!eg&&!signedIn())return askLogin(text); // 예문과 조건 고르기는 AI를 쓰지 않으므로 로그인하지 않아도 됨
  const id=++turn;want.value=query=text;window.wide=false;asked=window.sought=true;skipped=new Set();missed=[];told='';byAI=true;
  open=null;baseline();$('#picks').className='busy';let out=false;
  if(location.hash!=='#list')location.hash='list';
  if(text){
    // 예문은 조건을 이미 알고 있으므로 AI를 부르지 않고 바로 보여 줌
    let r=eg?.r;
    if(!r){$('#picks').replaceChildren(el('p','reading',tr('AI가 읽는 중이에요…')));reading=true;r=await understand(text);if(id!==turn)return}
    reading=false;
    // 상관없다고 적은 것은 다시 묻지 않음
    [['uni','uni'],['money','total'],['money','dep'],['time','limit']].forEach(([a,b])=>r.skip.includes(a)&&skipped.add(b));
    if(r.skip.includes('uni')&&!r.uni)choose(null);
    apply(r);r.wants.forEach(w=>{if(!extra.has(w)&&YES[w])wants.add(w)});
    missed=r.unknown;byAI=r.ai;out=r.out;told=r.lang&&r.lang!=='other'&&r.lang!==lang?r.lang:'';
    keepPast([text,...past().filter(q=>q!==text)]);
  }
  $('#picks').className='';stale=true;refresh();top0();recent();
  if(out)askLogin(text);
}
let reading=false;
$('#seek').onsubmit=e=>{e.preventDefault();want.blur();seek(want.value)};
want.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#seek').requestSubmit()}};
// ---- 결과 위쪽: 읽은 조건, 더 물을 것 하나, 추천 동네 ----
// 지금 걸린 조건 [이름, 빼기, 내 정보에서 왔는지]
function conds(){
  const L=[],same=(k,v)=>my[k]&&my[k]===v;
  if(picked)L.push([nick(picked),()=>{limit=Infinity;limits();['walk','time','flat'].forEach(k=>extra.delete(k));choose(null)},same('uni',picked.name)]);
  if(limit<Infinity)L.push([tr(limit+'분 이내'),()=>{limit=Infinity;limits()}]);
  if(most.fee<Infinity)L.push([tr`월세 ${won(most.fee)} 이하`,()=>slide('fee',Infinity)]);
  if(most.dep<Infinity)L.push([tr`보증금 ${won(most.dep)} 이하`,()=>slide('dep',Infinity)]);
  FORMS.filter(f=>forms.has(f[0])).forEach(f=>L.push([f[1],()=>{forms.delete(f[0]);kinds()}]));
  for(const[id,v]of extra)L.push([nameOfCond(id,v),()=>extra.delete(id)]);
  return L;
}
// 정확도를 높이는 질문. 앞에 있을수록 매물을 많이 좁힘(README 표). 한 번에 하나만 묻고, 이미 아는 것은 건너뜀
// [이름, 알고 있는지, 질문, [[보기, 할 일]], 내 정보에 저장하는지]
function questions(){
  const set=(k,v)=>()=>extra.set(k,v);
  return[
    ['uni',my.uni!==undefined||picked,tr('어느 대학교에 다녀요?'),[...U.slice(0,6).map(u=>[nick(u),()=>setMine('uni',u.name)])],1],
    ['total',most.fee<Infinity||extra.has('total'),tr('매달 얼마까지 낼 수 있어요? (월세+관리비)'),[35,45,55].map(v=>[tr`${won(v)} 이하`,set('total',v)])],
    ['limit',!picked||!window.COMMUTE||limit<Infinity||extra.has('walk')||extra.has('time'),tr('학교까지 얼마나 걸려도 괜찮아요?'),[[tr('걸어서 20분'),set('walk',20)],...[30,45].map(v=>[tr(v+'분 이내'),()=>{limit=v;limits()}])]],
    ['dep',most.dep<Infinity,tr('보증금은 얼마까지 낼 수 있어요?'),[200,300,500].map(v=>[tr`${won(v)} 이하`,()=>slide('dep',v)])],
    ['move',extra.has('move'),tr('언제까지 들어가야 해요?'),[[tr('지금 바로'),set('move',today())],...[0,1,2].map(n=>[tr`${monthName(n)} 안에`,set('move',monthEnd(n))])]],
    ['stay',extra.has('stay'),tr('몇 달 계약하고 싶어요?'),[3,6,12].map(v=>[tr`${v}개월`,set('stay',v)])],
    ['goods',['full','bed','desk'].some(k=>extra.has(k)||wants.has(k)),tr('가구가 필요해요?'),[[tr('침대만'),()=>wants.add('bed')],[tr('침대와 책상'),()=>{wants.add('bed');wants.add('desk')}],[tr('다 있는 방'),set('full',true)]]],
    ['form',forms.size,tr('방 구조도 고를까요?'),FORMS.map(([k,n])=>[n,()=>{forms.add(k);kinds()}])]
  ].filter(q=>!q[1]&&!skipped.has(q[0]));
}
// 동네 카드: 실거래 월세, 통학 시간, 좋은 점과 아쉬운 점, 대표 매물
function card(T,i){
  const a=el('article'),good=[],bad=[],cap=most.fee,ul=el('ul'),name=T.town.split(' ')[1];
  a.append(el('h3','',`${i+1}. ${T.town}`),el('span','dim',T.real?tr`월세 보통 ${won(T.rent)} (실거래)`:tr`예시 매물 월세 ${won(T.rent)}`));
  if(T.trip)a.append(el('span','dim',T.trip[3]?tr`학교까지 걸어서 약 ${T.trip[0]}분`:tr`학교까지 약 ${T.trip[0]}분`));
  if(T.real&&cap<Infinity&&cap-T.rent>=3)good.push(tr`월세가 예산보다 ${won(cap-T.rent)} 낮아요`);
  if(T.real&&cap<Infinity&&T.rent>cap)bad.push(tr`보통 월세는 예산보다 ${won(T.rent-cap)} 높아요`);
  if(T.trip)T.trip[3]?good.push(tr('걸어서 갈 수 있어요')):T.trip[2]?bad.push(tr`학교까지 ${T.trip[2]}번 갈아타요`):good.push(tr('학교까지 갈아타지 않아요'));
  if(wants.size){const best=[...wants].map(id=>[id,T.L.filter(o=>yes(id,o)).length]).filter(w=>w[1]).sort((a,b)=>b[1]-a[1]).slice(0,2);best.forEach(([id,n])=>good.push(T.L.length>1?tr`${tr(YES[id][0])}: 매물 ${T.L.length}개 중 ${n}개`:tr(YES[id][0])))}
  if(T.real&&T.real[2]<30)bad.push(tr`실거래가 ${T.real[2]}건뿐이에요`);
  good.forEach(t=>ul.append(el('li','',t)));bad.forEach(t=>ul.append(el('li','no',t)));
  const all=el('button','all',tr`매물 ${T.L.length}개 보기`);all.type='button';all.onclick=()=>{extra.set('place',name);refresh()};a.append(ul,all);return a;
}
// 조건 창(#bar) 아래쪽: 있다/없다 조건
function fillMore(){$('#more').replaceChildren(picker(draw=>{refresh();draw()}))}
let sayWait=0;
function rec(){
  const R=$('#picks'),N=$('#near');if(reading)return N.replaceChildren();
  const out=[],low=[],L=conds(),T=towns(),gone=f=>()=>{f();refresh()};
  if(query&&!byAI)out.push(el('p','note',tr('지금은 AI 검색을 쓸 수 없어서 아는 낱말로만 찾았어요.')));
  const chips=row([...L.map(([n,off,mine])=>{const b=chip(n+' ×',gone(off));b.className=mine?'mine':'on';b.setAttribute('aria-label',tr`${n} 조건 빼기`);if(mine)b.title=tr('내 정보에서 가져왔어요');return b}),
    ...[...wants].map(id=>{const b=chip(tr`${tr(YES[id][0])} (있으면 좋음)`+' ×',gone(()=>wants.delete(id)));b.className='wish';return b}),Object.assign(chip(tr('+ 조건 더 고르기'),openBar),{className:'add'})]);
  out.push(el('b','head',tr(L.length||wants.size?'이렇게 읽었어요':'광주 전체에서 찾았어요')),chips);
  if(missed.length)out.push(el('p','note',tr`${missed.join(', ')}: 자료가 없어서 반영하지 못했어요.`));
  const askOne=()=>{const Q=questions()[0];if(!Q)return;const d=el('div','askone');d.append(el('small','',tr('알려 주면 더 정확해져요')),el('b','',Q[2]),row([...Q[3].map(([n,go])=>chip(n,()=>{skipped.add(Q[0]);go();refresh()})),chip(tr(Q[4]?'나중에':'상관없음'),()=>{skipped.add(Q[0]);refresh()})]));if(Q[4])d.append(el('small','dim',tr('답하면 내 정보에 저장되고 다시 묻지 않아요.')));low.push(d)};
  if(!T.length)out.push(el('p','none',tr('조건에 모두 맞는 매물이 없어요.')),...fixes((t,go)=>go()));
  else{
    askOne();
    if(!extra.has('place')||T.length>1){const g=el('div','towns');g.append(...T.slice(0,3).map(card));low.push(el('b','head',tr('추천 동네')),el('small','dim',tr`맞는 동네 ${T.length}곳 중 ${tr(ORDER[order][0])}`),g)}
  }
  R.replaceChildren(...out);N.replaceChildren(...low);
  // 화면 번역이 없는 말로 물었으면 결과 위쪽도 그 말로 바꿔 보여 줌
  clearTimeout(sayWait);R.lang=N.lang='';if(told&&!trOff)sayWait=setTimeout(()=>{R.lang=N.lang=told;speak([R,N],told)},150);
}
// ---- 첫 화면: 로그인 알림, 예시, 최근 검색 ----
const pickOne=(id,label,L,now,go)=>{const w=el('label','line'),s=el('select');w.append(el('b','',label),s);s.id=id;L.forEach(([v,n])=>{const o=el('option','',n);o.value=v;s.append(o)});s.value=now??'';s.onchange=()=>go(s.value);return w};
const uniOne=id=>pickOne(id,tr('대학교'),[['',tr('고르기')],...U.map(u=>[u.name,full(u)])],my.uni||'',v=>setMine('uni',v||undefined));
const GENDER=[['f','여성'],['m','남성'],['x','밝히지 않을래요']];
const genderOne=id=>pickOne(id,tr('성별'),[['',tr('고르기')],...GENDER.map(([v,n])=>[v,tr(n)])],my.gender,v=>setMine('gender',v||undefined));
function natOne(){const b=el('button','line'),v=el('span',nation?'set':'',nation?nation.own:tr('고르기'));b.type='button';b.append(el('b','','나라 · Country'),v);if(nation?.lang)v.lang=nation.lang;b.setAttribute('aria-haspopup','dialog');b.onclick=()=>$('#start').showModal();return b}
function myBox(){guestBox();drawEg();if(!$('#me').hidden)mePage()}
// 로그인하지 않았으면(닉네임만 정한 사람 포함) AI 검색은 로그인해야 한다고 알림
function guestBox(){
  const M=$('#mine'),on=signedIn();if(on===!M.children.length)return;
  M.className=on?'':'guest';if(on)return M.replaceChildren();
  const b=el('button','',tr('로그인하기'));b.type='button';b.onclick=()=>askLogin('');M.replaceChildren(el('p','',tr('둘러보는 중이에요. AI로 찾기는 로그인하면 쓸 수 있어요.')),b);
}
// 예문: 매물을 잘 좁히는 네 가지(매달 내는 돈, 보증금, 통학 시간, 그 밖의 조건 하나)를 모두 적은 보기. 누르거나 그대로 적으면 바로 매물 3개가 나옴
// [월세+관리비, 보증금, 통학, 더할 조건, 문장]. 고른 대학과 성별에 맞는 매물이 3개가 안 되면 금액이나 시간을 조금씩 늘려 적음
const monthEnd=n=>{const d=new Date,e=new Date(d.getFullYear(),d.getMonth()+n+1,0);return new Date(e-e.getTimezoneOffset()*6e4).toISOString().slice(0,10)},monthName=n=>new Date(new Date().getFullYear(),new Date().getMonth()+n,1).toLocaleDateString(lang,{month:'long'}).replace('Tháng','tháng');
const EG=[
  [45,300,30,()=>[['bed',true]],(a,b,c)=>tr`월세+관리비 ${a} 이하, 보증금 ${b} 이하, 학교까지 ${c}분 이내, 침대 있는 방`],
  [50,500,30,()=>[['stay',6],['move',monthEnd(2)]],(a,b,c)=>tr`월세+관리비 ${a} 이하, 보증금 ${b} 이하, 학교까지 ${c}분 이내, ${monthName(2)} 안에 입주해서 6개월 계약할 방`],
  [50,500,30,()=>[['kitchen',true]],(a,b,c)=>tr`월세+관리비 ${a} 이하, 보증금 ${b} 이하, 학교까지 ${c}분 이내, 분리형 주방이 있는 방`]
];
function examples(){
  const was=picked;picked=U.find(u=>u.name===my.uni)||null;
  try{return EG.map(([t0,d0,l0,more,say])=>{
    const C=more(),L=(window.HOMES||[]).filter(o=>!(window.male&&o.has.includes('women'))&&C.every(([k,v])=>YES[k]?yes(k,o):VAL[k][1](o,v))),G=[];
    [0,5,10,15,20,30].forEach((t,i)=>[30,45].filter(l=>l>=l0).forEach((l,j)=>[300,500,1000].filter(d=>d>=d0).forEach((d,k)=>G.push([i+j+k,t0+t,d,l]))));
    const [,t,d,l]=G.sort((a,b)=>a[0]-b[0]).find(([,t,d,l])=>L.filter(o=>o.rent+o.fee<=t&&o.dep<=d&&!(tripTo(o)?.[0]>l)).length>=3)||[0,t0,d0,l0];
    return{text:say(won(t),won(d),l),r:{ai:true,set:new Map([['total',t],...C]),del:new Set,hits:[],dep:d,limit:l,wants:[],unknown:[],skip:[]}};
  })}finally{picked=was}
}
function drawEg(){$('#eg').replaceChildren(el('b','',tr('이렇게 적어 보세요')),el('p','dim',tr('누르면 맞는 매물 3개를 바로 보여 드려요.')),...examples().map(e=>chip(e.text,()=>seek(e.text))))}
function recent(){
  const L=past(),R=$('#recent');R.replaceChildren();if(!L.length)return;
  R.append(el('b','',tr('최근 검색')),...L.slice(0,5).map(q=>{const d=el('div','one'),x=chip('×',()=>{keepPast(past().filter(p=>p!==q));recent()});x.className='x';x.setAttribute('aria-label',tr`${q} 검색 기록 지우기`);d.append(chip(q,()=>seek(q)),x);return d}));
}
// ---- 프로필 화면(설정 포함) ----
// 로그인은 커뮤니티 화면(#town)의 것을 씀(fit.js의 account)
const G='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285f4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8.1z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.2 1.1-3.8 1.1-2.9 0-5.3-1.9-6.2-4.5H2.2V17A11 11 0 0 0 12 23z"/><path fill="#fbbc05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7H2.2a11 11 0 0 0 0 9.9z"/><path fill="#ea4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.2 7l3.6 2.9C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';
let accountJob=0,accountSaid='';
async function account(){
  const id=++accountJob,B=$('#account');if(!B)return;
  if(!B.children.length)B.append(el('p','dim',tr('로그인 상태를 확인하는 중이에요…')));
  const w=await inTown().catch(()=>{}),a=await w?.account?.().catch(()=>{});
  if(id!==accountJob||!B.isConnected||B.contains(document.activeElement)&&document.activeElement.matches('input'))return;
  if(!a||a.error)return B.replaceChildren(el('p','dim',tr('로그인 상태를 확인하지 못했어요. 아래 정보는 그대로 쓸 수 있어요.')));
  const msg=el('p','fine',accountSaid);msg.setAttribute('role','status');
  const L=[];
  if(a.on){
    const f=el('form','name'),i=el('input'),b=el('button','btn',tr('저장'));i.id='nick';i.value=a.name;i.maxLength=20;i.required=true;i.autocomplete='off';const lb=el('label','',tr('닉네임'));lb.htmlFor='nick';f.append(lb,i,b);
    f.onsubmit=async e=>{e.preventDefault();b.disabled=true;const r=await w.rename(i.value.trim()).catch(()=>'fail');b.disabled=false;msg.textContent=accountSaid=tr({ok:'닉네임을 바꿨어요.',taken:'다른 사람이 쓰는 닉네임이에요.',bad:'쓸 수 없는 닉네임이에요.'}[r]||'저장하지 못했어요. 잠시 뒤 다시 해 주세요.');account()};
    if(a.mail)L.push(el('p','',a.mail));L.push(f);
    if(a.guest)L.push(el('p','dim',tr('로그인하지 않고 닉네임만 정한 상태예요.')));
  }
  if(!a.on||a.guest){const b=el('button','google');b.type='button';b.innerHTML=G;b.append(tr('Google로 로그인'));b.onclick=async()=>{b.disabled=true;if(!await w.login().catch(()=>false)){b.disabled=false;msg.textContent=tr('로그인 창을 열지 못했어요. 잠시 뒤 다시 해 주세요.')}};if(!a.on)L.push(el('p','dim',tr('로그인하지 않아도 닉네임만 정하면 글을 쓸 수 있어요. 로그인하면 다른 기기에서도 내 글과 저장한 글을 볼 수 있어요.')));L.push(b)}
  else{const b=el('button','btn',tr('로그아웃'));b.type='button';b.onclick=async()=>{b.disabled=true;await w.logout().catch(()=>{});account()};L.push(b)}
  if(a.hidden){const b=el('button','btn',tr`숨긴 글 ${a.hidden}개 다시 보기`);b.type='button';b.onclick=async()=>{b.disabled=true;accountSaid=await w.unhide().then(()=>'',()=>tr('저장하지 못했어요. 잠시 뒤 다시 해 주세요.'));account()};L.push(b)}
  B.replaceChildren(...L,msg,el('p','fine',a.note));
}
window.accountChanged=()=>{door();guestBox();window.ownerChanged?.();if(!$('#me').hidden)account()};
addEventListener('storage',e=>{if(!e.key||e.key.startsWith('sb-'))guestBox()});
function mePage(){
  const M=$('#me'),old=$('#account'),box=el('div','wrap'),sec=(t,d,...k)=>{const s=el('section');s.append(el('h2','',t));if(d)s.append(el('p','dim',d));const l=el('div','lines');l.append(...k);s.append(l);return s};
  const acc=el('section');acc.append(el('h2','',tr('내 계정')));const A=old||el('div');A.id='account';acc.append(A);
  const at=M.scrollTop,f=document.activeElement?.id;
  const list=(h,n)=>{const a=el('a','line');a.href='#'+h;a.append(el('b','',tr(n)),el('span','','›'));return a};
  box.append(acc,
    sec(tr('커뮤니티 글'),'',list('saved','저장한 글'),list('liked','좋아요한 글'),list('mine','내가 쓴 글'),list('follows','팔로우한 사람')),
    sec(tr('내 정보'),tr('한 번만 정하면 검색할 때마다 저절로 들어가요.'),uniOne('uni'),genderOne('gender')),
    sec(tr('설정'),tr('나라를 바꾸면 화면 언어도 그 나라에 맞게 바뀌어요.'),natOne()),
    el('p','fine',tr('내 정보는 이 브라우저에만 저장돼요. 검색할 때 적은 말만 번역과 조건 읽기를 위해 Google Gemini로 보내요.')));
  if(lang!=='ko')box.append(el('p','fine',tr('AI가 번역한 화면이에요. 계약하기 전에는 한국어 원문을 확인하세요.')));
  M.replaceChildren(box);M.scrollTop=at;if(f)document.getElementById(f)?.focus();
  account();
}
// ---- 시작 ----
const hintBox=()=>{const on=document.body.dataset.page==='start';want.placeholder=tr(on?'예: 전남대 근처, 월세 40만원 이하, 침대 있는 방':'다시 검색하기')};
window.seekState=()=>({query,missed,byAI,told,wants:[...wants],sought:!!window.sought,skipped:[...skipped]});
addEventListener('hashchange',()=>{hintBox();accountSaid='';if(document.body.dataset.page==='start'){want.value='';myBox();recent()}else if(document.body.dataset.page==='map')want.value=query});
MINE.gender(my.gender);
if(kept?.seek){const k=kept.seek;query=k.query;missed=k.missed;byAI=k.byAI;told=k.told;k.wants.forEach(w=>YES[w]&&wants.add(w));k.skipped.forEach(s=>skipped.add(s));window.sought=k.sought;want.value=onMap()||asked?query:''}
else baseline();
myBox();recent();hintBox();refresh();dock();
if(document.body.dataset.page==='me')mePage();
