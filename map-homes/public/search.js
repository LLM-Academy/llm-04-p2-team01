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
function baseline(){extra.clear();wants.clear();feels.clear();hints=[];forms.clear();order='fit';slide('fee',Infinity);slide('dep',Infinity);limit=Infinity;limits();for(const k in MINE)MINE[k](my[k]);kinds()}
// ---- 적은 말 읽기 ----
// 후기로 찾는 것(room.js의 VOICES)을 말했는지. [알아듣는 말, 이러면 아님]
const FEEL={
  quiet:[/조용|시끄|시끌|소음|방음|잠귀|quiet|nois[ey]|light sleeper|yen tinh|on ao|安静|吵/,/(?:조용|소음|시끄)[^,.]{0,8}(?:상관\s*없|않아도|괜찮)|(?:don'?t|do not) mind (?:the |some )?nois/],
  night:[/밤길|가로등|밤에\s*(?:걷|걸어|다니|혼자)|늦은\s*밤|street ?lights?|well[- ]lit|walk\w*[^,.]{0,12} at night|(?:duong|di (?:bo|ve)) (?:ban )?dem|den duong|夜路/],
  job:[/(?:알바|아르바이트|일자리)\S*\s*(?:자리|구하|구할|찾|많|있|하고\s*싶|할\s*수)|part[- ]?time (?:jobs?|work)|(?:tim|viec|co) (?:viec )?lam them|兼职|打工/,/야간\s*(?:알바|아르바이트)|(?:알바|아르바이트)\S*\s*(?:하고\s*있|해요|하는데|가야|끝나)|(?:i|my) (?:have|work)?[^,.]{0,14}part[- ]?time/],
  same:[/같은\s*나라|고향\s*(?:친구|사람|음식)|우리\s*나라\s*사람|(?:베트남|중국|우즈벡\S*|네팔|몽골)\s*(?:사람|친구|이웃)|from my country|same (?:country|nationality)|compatriots?|dong huong|cung nuoc|nguoi viet|老乡|同乡|中国人/],
  view:[/전망|경치|탁\s*트인|뷰\s*(?:가\s*)?(?:좋|예쁜|있)|\b(?:nice|good|great) view|(?:canh|view) dep|tam nhin/],
  fun:[/(?<!스터디\s*)카페|술집|맛집|놀\s*(?:곳|거리)|번화|활기|nightlife|(?<!study )\bcafes?\b|\bbars?\b|quan (?:nhau|bar)|quan ca ?phe(?! hoc)|nhon nhip|咖啡|酒吧/,/(?:술집|카페|맛집|번화)[^,.]{0,6}(?:없|적|먼|멀|싫)|no bars|away from (?:the )?bars/]
};
// 조건을 콕 집어 말하지 않고 상황만 적었을 때 짐작하는 것: [알아듣는 말, 후기로 볼 것, 있으면 좋은 것, 까닭]
const GUESS=[
  [/야간\s*(?:알바|아르바이트|근무|실습|일)|(?:밤|새벽)\s*(?:늦게|에|까지)?\s*(?:끝|퇴근|일해|일하|들어[가오와])|늦게\s*(?:끝|퇴근|들어)|night ?shifts?|(?:work|come home|get home|finish)\w* (?:very |too )?(?:late|at night)|ca dem|lam (?:viec )?(?:ban )?dem|ve (?:nha )?(?:muon|khuya)/,['night'],['cctv','lock'],'밤에 다니는 날이 많을 것 같아서 밤길 후기와 보안을 함께 봤어요.'],
  [/한국\S*\s*(?:생활\S*\s*)?처음|first time (?:in|living in|coming to) korea|new (?:to|in) korea|lan dau (?:den|o|toi|sang|qua|song o) han/,['same'],['full'],'한국 생활이 처음이라고 해서 같은 나라 이웃 후기와 가구가 갖춰진 집을 함께 봤어요.'],
  [/(?:집|방)에서\s*(?:조용히\s*)?(?:공부|논문|온라인\s*수업)|논문\s*(?:을\s*)?(?:쓰|써)|study(?:ing)? at home|(?:write|writing) (?:my |a )?thesis|hoc (?:bai )?o nha|viet luan van/,['quiet'],['desk'],'방에서 공부할 시간이 많을 것 같아서 조용하다는 후기와 책상을 함께 봤어요.']
];
const LATE=/밤|야간|늦|새벽|어두|가로등|골목길|night|\blate\b|dark|evening|street ?light|\bdem\b|khuya|夜|晚/;
// r.feels, r.hints(짐작한 까닭), r.lack(후기로도 알 수 없는 말)을 더함. r.unknown은 매물 자료에 없는 말 모두(지도 챗봇이 씀)
function moods(r,t,ai=[]){
  r.feels=new Set(ai.filter(k=>VOICES[k]));r.hints=[];
  // 안전하다는 말만 있고 밤 이야기가 없으면 밤길 후기는 찾지 않음(AI가 가끔 넓게 읽음)
  if((SAFE.test(t)||/安全/.test(t))&&!LATE.test(t))r.feels.delete('night');
  for(const k in FEEL){const[on,off]=FEEL[k];if(off?.test(t))r.feels.delete(k);else if(on.test(t))r.feels.add(k)}
  for(const[on,F,W,why]of GUESS)if(on.test(t)){F.forEach(k=>r.feels.add(k));W.forEach(w=>r.wants.includes(w)||r.set.has(w)||r.del.has(w)||r.wants.push(w));r.hints.push(why)}
  r.lack=r.unknown.filter(u=>!Object.values(FEEL).some(([on])=>on.test(plain(u)))&&!MOODY.some(m=>tr(m)===u));
  ai.forEach(k=>MISSED[k]&&!r.unknown.some(u=>FEEL[k][0].test(plain(u)))&&r.unknown.push(tr(MISSED[k])));
  return r;
}
const MISSED={quiet:'조용한 곳',job:'아르바이트',fun:'카페나 놀 곳'},MOODY=Object.values(MISSED);
let hints=[];
const read=new Map(); // 같은 말을 다시 찾으면 AI를 또 부르지 않음
const past=()=>{try{return JSON.parse(localStorage['gj-seeks'])||[]}catch{return[]}},keepPast=L=>{try{localStorage['gj-seeks']=JSON.stringify(L.slice(0,8))}catch{}};
// 돌려주는 값: parse와 같은 모양 + ai(AI가 읽었는지), wants(있으면 좋은 것), unknown(자료가 없는 말), skip, lang
async function understand(text){
  let g=read.get(text);
  if(!g)try{const r=await fetch('api/find',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:text,today:today()}),signal:AbortSignal.timeout(15000)});if(r.ok)read.set(text,g=await r.json())}catch{}
  const t=plain(text),p=parse(text);
  if(!g){direct(t,p);return moods(Object.assign(p,{ai:false,wants:[],unknown:MISS.filter(m=>m[1].test(t)).map(m=>tr(m[0])),skip:[]}),t)}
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
  return moods(r,t,g.feel);
}
// ---- 검색하기 ----
let query='',missed=[],byAI=true,skipped=new Set(),told='',turn=0; // skipped: 이번 검색에서 묻지 않을 질문. told: 결과를 번역해 줄 언어
const want=$('#want');
async function seek(text){
  text=text.trim();const id=++turn,eg=examples().find(e=>e.text===text);want.value=query=text;window.wide=false;asked=window.sought=true;skipped=new Set();missed=[];told='';byAI=true;
  open=null;baseline();adds.clear();swap={base:'',to:{}};plusNote='';plusTurn++;$('#picks').className='busy';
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
    r.feels?.forEach(k=>feels.add(k));hints=r.hints||[];missed=r.lack||r.unknown;byAI=r.ai;told=r.lang==='other'?'':answerIn(r.lang);
    keepPast([text,...past().filter(q=>q!==text)]);
  }
  $('#picks').className='';stale=true;refresh();top0();recent();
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
  [...feels].forEach(k=>{const v=voices(T.L[0],k),n=v.reduce((s,q)=>s+q.tags[k],0),q=n&&v.find(q=>q.tags[k]===Math.sign(n));if(q)(n>0?good:bad).push(tr`후기: ${told3(q)[n>0?1:2]}`)});
  if(wants.size){const best=[...wants].map(id=>[id,T.L.filter(o=>yes(id,o)).length]).filter(w=>w[1]).sort((a,b)=>b[1]-a[1]).slice(0,2);best.forEach(([id,n])=>good.push(T.L.length>1?tr`${tr(YES[id][0])}: 매물 ${T.L.length}개 중 ${n}개`:tr(YES[id][0])))}
  if(T.real&&T.real[2]<30)bad.push(tr`실거래가 ${T.real[2]}건뿐이에요`);
  good.forEach(t=>ul.append(el('li','',t)));bad.forEach(t=>ul.append(el('li','no',t)));
  const all=el('button','all',tr`매물 ${T.L.length}개 보기`);all.type='button';all.onclick=()=>{extra.set('place',name);refresh()};a.append(ul,all);return a;
}
// 조건 창(#bar) 아래쪽: 있다/없다 조건
function fillMore(){$('#more').replaceChildren(picker(draw=>{refresh();draw()}))}
let sayWait=0;
function rec(){
  const R=$('#picks'),N=$('#near');if(reading){$('#plus').hidden=true;return N.replaceChildren()}
  const out=[],low=[],L=conds(),T=towns(),gone=f=>()=>{f();refresh()};
  if(query&&!byAI)out.push(el('p','note',tr('지금은 AI 검색을 쓸 수 없어서 아는 낱말로만 찾았어요.')));
  const chips=row([...L.map(([n,off,mine])=>{const b=chip(n+' ×',gone(off));b.className=mine?'mine':'on';b.setAttribute('aria-label',tr`${n} 조건 빼기`);if(mine)b.title=tr('내 정보에서 가져왔어요');return b}),
    ...[...wants].map(id=>{const b=chip(tr`${tr(YES[id][0])} (있으면 좋음)`+' ×',gone(()=>wants.delete(id)));b.className='wish';return b}),
    ...[...feels].map(k=>{const b=chip(tr(VOICES[k][0])+' ×',gone(()=>feels.delete(k)));b.className='wish';return b}),Object.assign(chip(tr('+ 조건 더 고르기'),openBar),{className:'add'})]);
  out.push(el('b','head',tr(L.length||wants.size||feels.size?'이렇게 읽었어요':'광주 전체에서 찾았어요')),chips);
  hints.forEach(h=>out.push(el('p','guess',tr(h))));
  if(feels.size&&!onMap()&&picks.was){const n=[...picks.was.keys()].filter(o=>felt(o)>0).length;
    out.push(el('p','note',n?tr('매물 자료에 없는 내용이라 살아 본 사람의 후기를 찾아 보고, 그런 후기가 있는 집부터 골랐어요. 후기가 없다고 나쁜 동네는 아니에요.'):tr('매물 자료에 없는 내용이라 살아 본 사람의 후기를 찾아봤지만, 이 매물들에는 바라는 후기가 없어요.')))}
  if(missed.length)out.push(el('p','note',tr`${missed.join(', ')}: 자료가 없어서 반영하지 못했어요.`));
  const askOne=()=>{const Q=questions()[0];if(!Q)return;const d=el('div','askone');d.append(el('small','',tr('알려 주면 더 정확해져요')),el('b','',Q[2]),row([...Q[3].map(([n,go])=>chip(n,()=>{skipped.add(Q[0]);go();refresh()})),chip(tr(Q[4]?'나중에':'상관없음'),()=>{skipped.add(Q[0]);refresh()})]));if(Q[4])d.append(el('small','dim',tr('답하면 내 정보에 저장되고 다시 묻지 않아요.')));low.push(d)};
  // 맞는 매물이 3개가 안 되면 무엇을 바꾸면 되는지 적음. 대안 매물은 목록(cheap)에 나옴
  const n=rents().length;
  if(picks.off&&!onMap()){
    const p=el('p','tip');p.append(el('b','',n?tr`조건에 모두 맞는 매물은 ${n}개뿐이에요.`:tr('조건에 모두 맞는 매물이 없어요.')),' '+picks.tip);out.push(p);
    if(picks.go)out.push(row([chip(tr('이 조건으로 바꾸기'),gone(picks.go))]));
  }
  if(!T.length)out.push(...fixes((t,go)=>go()).slice(picks.off&&!onMap()?1:0));
  else{
    if(picks.offers?.length&&!onMap())low.push(offerBox(picks.offers));
    askOne();
    if(!extra.has('place')||T.length>1){const g=el('div','towns');g.append(...T.slice(0,3).map(card));low.push(el('b','head',tr('추천 동네')),el('small','dim',tr`맞는 동네 ${T.length}곳 중 ${tr(ORDER[order][0])}`),g)}
  }
  R.replaceChildren(...out);N.replaceChildren(...low);plusBox();
  // 화면 번역이 없는 말로 물었으면 결과 위쪽도 그 말로 바꿔 보여 줌
  clearTimeout(sayWait);R.lang=N.lang='';if(told&&!trOff)sayWait=setTimeout(()=>{R.lang=N.lang=told;speak([R,N],told)},150);
}
// ---- 추천한 세 매물에 더 바라는 점: 매물을 거르지 않고 카드마다 맞는지 적음. 안 맞는 카드만 다른 매물로 바꿀 수 있음 ----
// adds: 조건 이름 → 값. swap: 바꾼 매물(base: 처음 추천한 세 매물, to: 몇 번째 → 매물 번호). 처음 추천이 달라지면 바꾼 것을 지움
const adds=new Map();let swap={base:'',to:{}},plusNote='',plusTurn=0;
// YES, VAL에 없는 조건: [이름, 맞는지]. 보안은 공동현관 잠금이나 CCTV 가운데 하나만 있어도 맞음
const SECURE=['lock','cctv'],SAFE=/치안|안전|보안|방범|\bsaf(?:e|er|ety)\b|secur|an toan|an ninh/;
const ADD={safe:[()=>tr('보안이 좋은 집'),o=>SECURE.some(k=>yes(k,o))],rent:[v=>tr`월세 ${won(v)} 이하`,(o,v)=>o.rent<=v],dep:[v=>tr`보증금 ${won(v)} 이하`,(o,v)=>o.dep<=v],...Object.fromEntries(Object.keys(VOICES).map(k=>[k,[()=>tr(VOICES[k][0]),o=>heard(o,k)>0]])),form:[v=>v.map(f=>nameIn(FORMS,f)).join(', '),(o,v)=>v.includes(formOf(o))]};
const addName=(id,v)=>ADD[id]?ADD[id][0](v):nameOfCond(id,v),addOK=(o,id,v)=>ADD[id]?ADD[id][1](o,v):YES[id]?yes(id,o):VAL[id][1](o,v);
const fails=o=>[...adds].filter(([id,v])=>!addOK(o,id,v));
// 안 맞는 매물 대신 보여 줄 매물: 더 바라는 점과 처음 조건에서 어긋나는 것이 가장 적은 집. 비슷하면 그 자리의 기준(가격, 거리, 바로 살기)대로
function better(o,A,shown){
  const T=terms(),n=fails(o).length,far=h=>fails(h).length+T.filter(t=>t.bad(h)).reduce((s,t)=>s+t.w(h),0);
  return HOMES.filter(h=>!shown.includes(h)&&!(window.male&&h.has.includes('women'))&&fails(h).length<n).map(h=>[far(h),fails(h).length,h]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||plainFit(a[2])-plainFit(b[2])||A[1](a[2],b[2])||a[2].id-b[2].id)[0]?.[2];
}
// ---- 조건에 맞아도 더 잘 맞는 매물: 세 매물을 견주어 카드에 '더 추천해요'로 적음(README '더 추천하는 까닭') ----
// 가게까지 걷는 시간(분). 조건은 5분 안이면 모두 맞음
const SHOPS={conv:'편의점',laundry:'빨래방',mart:'마트',pill:'약국',bank:'은행',park:'공원',gym:'헬스장',library:'도서관',study:'스터디카페'},walkTo=(o,id)=>Math.max(1,Math.round(nearest(o,SHOPS[id])*1.3/67));
const under=(n,val,step)=>[(o,v)=>val(o),step,(o,v)=>v-val(o)>=step&&tr`${tr(n)}: 한도보다 ${won(v-val(o))} 낮아요.`],MORE=['closet','microwave'],moreOf=o=>MORE.filter(k=>yes(k,o));
// 조건 → [값(낮을수록 잘 맞음), 이만큼은 차이가 나야 적음, 적을 말(그 집에 해당하지 않으면 빈 값), 남과 견주지 않아도 아주 잘 맞는지]
const GRADE={
  safe:[o=>-count(SECURE,o),1,o=>count(SECURE,o)>1&&tr('공동현관 잠금과 CCTV가 모두 있어서 보안이 더 좋아요.'),o=>count(SECURE,o)>1],
  ...Object.fromEntries(Object.keys(SHOPS).map(id=>[id,[o=>walkTo(o,id),2,o=>tr`${tr(SHOPS[id])}까지 걸어서 약 ${walkTo(o,id)}분이라 더 가까워요.`,o=>walkTo(o,id)<=2]])),
  full:[o=>-moreOf(o).length,1,o=>moreOf(o).length>0&&tr`풀옵션에 ${moreOf(o).map(k=>tr(YES[k][0])).join(', ')}까지 있어요.`,o=>moreOf(o).length===MORE.length],
  sunny:[o=>o.face==='S'?0:1,1,o=>o.face==='S'&&tr('남동향이나 남서향이 아니라 정남향이에요.'),o=>o.face==='S'],
  rent:under('월세',o=>o.rent,3),total:under('월세+관리비',cost,3),fee:under('관리비',o=>o.fee,2),dep:under('보증금',o=>o.dep,100),
  time:[o=>tripTo(o)?.[0]??999,5,(o,v)=>v-tripTo(o)[0]>=5&&tr`학교까지 걸리는 시간이 한도보다 ${v-tripTo(o)[0]}분 짧아요.`],
  walk:[o=>onFoot(o),5,(o,v)=>v-onFoot(o)>=5&&tr`학교까지 걸어서 가는 시간이 한도보다 ${v-onFoot(o)}분 짧아요.`],
  areaMin:[o=>-o.area,3,o=>tr`${o.area}㎡라 더 넓어요.`],floorMin:[o=>-o.floor,2,o=>tr`${o.floor}층이라 더 높아요.`],age:[o=>-o.year,3,o=>tr`${o.year}년에 지어서 더 새 건물이에요.`],
  stay:[o=>o.stay,2,(o,v)=>o.stay<v&&tr`${o.stay}개월만 계약할 수도 있어요.`],move:[o=>nowIn(o)?0:1,1,(o,v)=>v>today()&&nowIn(o)&&tr('기다리지 않고 바로 입주할 수 있어요.')]
};
// 견줄 조건 모두: 더 바라는 점, 검색 조건, 있으면 좋은 것
function asked3(){
  const L=new Map(adds),put=(k,v)=>L.has(k)||L.set(k,v);
  extra.forEach((v,k)=>put(k,v));wants.forEach(k=>put(k,true));
  if(SECURE.every(k=>L.has(k)))put('safe',true);
  if(most.fee<Infinity)put('rent',most.fee);if(most.dep<Infinity)put('dep',most.dep);if(picked&&limit<Infinity)put('time',limit);
  return[...L].filter(([k])=>GRADE[k]);
}
// 매물 → 적을 말(많아야 3개). 조건에 맞고, 세 매물 가운데 가장 앞서며, 뒤진 매물과 차이가 뚜렷할 때만
function praise(L){
  const m=new Map(L.map(o=>[o,[]]));
  if(L.length>1)for(const[id,v]of asked3()){
    const[val,step,say]=GRADE[id],V=L.map(o=>addOK(o,id,v)?val(o,v):Infinity),top=Math.min(...V);
    if(top<Infinity&&Math.max(...V)-top>=step)L.forEach((o,i)=>{const t=V[i]===top&&m.get(o).length<3&&say(o,v);if(t)m.get(o).push(t)});
  }
  return m;
}
// 아주 잘 맞는 정도까지는 아닌 조건의 수. 매물을 바꿀 때 같은 값이면 더 잘 맞는 집을 고름
const plainFit=o=>[...adds.keys()].filter(id=>GRADE[id]?.[3]&&!GRADE[id][3](o)).length;
// ---- 조금만 양보하면 더 좋은 집: 숫자 한도 하나를 조금 넘기면, 조건 안의 어느 매물보다도 뚜렷하게 나은 집(README '조금만 양보하면') ----
// 5만원, 10분, 보증금 200만원을 같은 크기로 봄. 양보는 그 안에서만, 얻는 것은 양보보다 크고 [적어도 이만큼]이어야 함
const GIVE={money:5,fee:3,time:10,dep:200},GAIN={
  time:[o=>tripTo(o)?.[0]??999,8,10,d=>tr`학교까지 ${d}분 덜 걸려요.`,(a,b)=>tr`지금 조건에서 가장 가까운 매물은 약 ${a}분, 이 매물은 약 ${b}분`],
  money:[cost,4,5,d=>tr`매달 ${won(d)} 덜 내요.`,(a,b)=>tr`지금 조건에서 월세+관리비가 가장 싼 매물은 ${won(a)}, 이 매물은 ${won(b)}`],
  dep:[o=>o.dep,100,200,d=>tr`보증금이 ${won(d)} 낮아져요.`,(a,b)=>tr`지금 조건에서 보증금이 가장 낮은 매물은 ${won(a)}, 이 매물은 ${won(b)}`]
};
function offers(T){
  const all=rents(),C=terms(),out=[];if(T.off||all.length<FEW)return out;
  for(const h of HOMES){
    if(T.L.includes(h)||window.male&&h.has.includes('women')||fails(h).length)continue;
    const bad=C.filter(t=>t.bad(h)),t=bad[0];if(bad.length!==1||!t.val)continue;
    const d=t.val(h)-t.cap;if(d>GIVE[t.g])continue;
    for(const g in GAIN){
      if(g===t.g||g==='money'&&t.g==='fee'||g==='time'&&!picked)continue;
      const[val,least,unit,say,than]=GAIN[g],best=Math.min(...all.map(val)),up=best-val(h),worth=up/unit-d/GIVE[t.g];
      if(up>=least&&worth>0)out.push({h,g,worth,text:`${t.ask(d,t.val(h))} ${say(up)}`,than:than(best,val(h)),off:[t.off(h)],go:()=>t.raise(t.val(h))});
    }
  }
  // 얻는 것마다 하나씩, 많아야 둘
  out.sort((a,b)=>b.worth-a.worth||cost(a.h)-cost(b.h)||a.h.id-b.h.id);const two=[];
  for(const x of out)if(two.length<2&&!two.some(y=>y.g===x.g||y.h===x.h))two.push(x);
  return two;
}
// 제안 칸. 세 매물 바로 아래에 나옴
function offerBox(L){
  const d=el('section','offer');d.append(el('b','head',tr('조금만 양보하면 더 좋은 집이 있어요')));
  L.forEach(x=>{const a=el('article'),h=x.h;a.append(el('b','',x.text),el('p','dim',x.than),el('p','',`${titleOf(h)} · ${tr`월세 ${won(h.rent)}`} · ${h.fee?tr`관리비 ${won(h.fee)}`:tr('관리비 없음')} · ${tr`보증금 ${won(h.dep)}`}`),
    row([chip(tr('이 매물 보기'),()=>show(h)),chip(tr('이 조건으로 바꾸기'),()=>{x.go();refresh();top0()})]));d.append(a)});
  return d;
}
// 검색 결과(trio)에 바꾼 매물을 넣음. was: 지금 매물 → 처음 매물
function tailor(T){
  const three=T.L.slice(0,FEW),base=three.map(o=>o.id).join();T.was=new Map();if(swap.base!==base)swap={base,to:{}};
  const now=three.map((o,i)=>HOMES.find(h=>h.id===swap.to[i])||o);
  now.forEach((h,i)=>{const o=three[i],A=T.aim.get(o);T.was.set(h,o);if(h===o)return;
    T.aim.set(h,[tr('바꾼 매물'),A[1],A[2]]);const off=terms().filter(t=>t.bad(h)).map(t=>t.off(h));if(off.length)T.diff.set(h,off)});
  T.L=[...now,...[...(T.off?[]:three),...T.L.slice(FEW)].filter(o=>!now.includes(o))];
  T.best=praise(now);T.offers=offers(T);T.offers.forEach(x=>T.diff.set(x.h,x.off));
}
// 바꾸기 전 매물과 견준 말. 같은 것은 적지 않음
function versus(h,o){
  const d=[cost,x=>x.dep,x=>tripTo(x)?.[0]??0].map(f=>f(h)-f(o)),L=[];
  if(d[0])L.push(d[0]>0?tr`월세+관리비 ${won(d[0])} 높음`:tr`월세+관리비 ${won(-d[0])} 낮음`);
  if(d[1])L.push(d[1]>0?tr`보증금 ${won(d[1])} 높음`:tr`보증금 ${won(-d[1])} 낮음`);
  if(d[2])L.push(d[2]>0?tr`학교까지 ${d[2]}분 더 걸림`:tr`학교까지 ${-d[2]}분 덜 걸림`);
  return L.join(', ');
}
// 카드에 적을 후기: 바란 분위기마다 하나. 그 집에 살았던 사람의 글이 먼저이고, 없으면 같은 동네 후기
const told3=v=>{const r=v.home?REVIEW[v.home]:v.text;return r[lang]||r.ko},postOf=v=>v.home?REVIEW[v.home]:v.text;
function voiceBox(o){
  const K=[...new Set([...feels,...[...adds.keys()].filter(k=>VOICES[k])])];if(!K.length)return;
  const d=el('div','voice'),seen=new Map(),none=[];d.append(el('b','head',tr('살아 본 사람의 후기')),Object.assign(el('span','fake',tr('예시'))));
  for(const k of K){const L=voices(o,k),s=heard(o,k),v=L.find(v=>v.home===o.id)||L.find(v=>v.tags[k]===(s||1));if(!v){none.push(tr(VOICES[k][0]));continue}
    const x=seen.get(v)||seen.set(v,{names:[],other:0}).get(v);x.names.push([tr(VOICES[k][v.tags[k]>0?0:1]),v.tags[k]]);x.other+=L.filter(q=>q.tags[k]!==v.tags[k]).length}
  for(const[v,x]of seen){
    const p=el('p','who'),r=postOf(v),[body,,sad]=told3(v),b=chip(tr('커뮤니티에서 후기 보기')+' ›',()=>openPost(r.post));
    x.names.forEach(([n,s])=>p.append(el('b',s>0?'up':'down',n),' '));p.append(el('small','',v.home===o.id?tr('이 집에 살았던 사람'):tr`${o.town}에 살았던 사람`));
    d.append(p,el('q','',body),el('p','dim',tr`아쉬운 점: ${sad}`));if(x.other)d.append(el('p','dim',tr`다르게 말한 후기도 ${x.other}개 있어요.`));d.append(b);
  }
  if(none.length)d.append(el('p','dim',tr`${none.join(', ')}: 이 동네에는 아직 없어요.`));
  return d;
}
// 카드 아래쪽: 더 바라는 점에 맞는지, 안 맞으면 이 매물만 바꿀지 물음
function checkCard(li,o,T){
  const best=T.best.get(o);if(best?.length){const b=el('div','best');b.append(el('b','',tr('더 추천해요')),...best.map(t=>el('p','',t)));li.append(b)}
  if(T.was.has(o)){const v=voiceBox(o);if(v)li.append(v)}
  const was=T.was.get(o);if(!was||!adds.size&&was===o)return;
  const d=el('div','check'),i=[...T.was.keys()].indexOf(o),bad=fails(o),good=[...adds].filter(([id,v])=>addOK(o,id,v)),go=id=>()=>{id===undefined?delete swap.to[i]:swap.to[i]=id;open=null;cheap();$('#cheap').querySelectorAll('.check')[i]?.closest('li').querySelector('button').focus({preventScroll:true})};
  const line=(cls,t,L)=>{const p=el('p',cls);p.append(el('b','',t),' '+L.join(', '));d.append(p)};
  if(good.length)line('yes',tr('조건 충족'),good.map(([id,v])=>addName(id,v)+(id==='safe'?` (${SECURE.filter(k=>yes(k,o)).map(k=>tr(YES[k][0])).join(', ')})`:SHOPS[id]?` (${tr`약 ${walkTo(o,id)}분`})`:'')));
  if(bad.length)line('no',tr('충족 안 됨'),bad.map(([id,v])=>addName(id,v)));
  if(was!==o){const t=versus(o,was);if(t)d.append(el('p','dim',tr`바꾸기 전 매물보다: ${t}`))}
  if(bad.length){const h=better(o,T.aim.get(o),[...T.was].flat());
    if(h){const a=el('div','swap');a.append(el('p','',tr('이 조건에 더 맞는 다른 매물을 추천받을까요?')),chip(tr('이 매물만 바꾸기'),go(h.id)));d.append(a)}
    else d.append(el('p','dim',tr('이 조건에 더 맞는 다른 매물은 찾지 못했어요.')))}
  if(was!==o){const b=chip(tr('원래 매물로 되돌리기'),go());b.className='undo';d.append(b)}
  li.append(d);
}
// 적은 말을 확인할 조건으로 바꿈
async function plus(text){
  text=text.trim();if(!text)return;const id=++plusTurn;plusNote=tr('AI가 추천한 매물을 하나씩 확인하는 중이에요…');plusBox();
  const r=await understand(text);if(id!==plusTurn)return;
  const t=plain(text),L=new Map([...r.set,...r.wants.map(k=>[k,true]),...[...r.feels].map(k=>[k,true])]),no=r.hints.map(h=>tr(h));
  if(r.fee<Infinity)L.set('rent',r.fee);if(r.dep<Infinity)L.set('dep',r.dep);if(r.limit<Infinity)L.set('time',r.limit);if(r.forms?.size)L.set('form',[...r.forms]);
  // 안전을 말하면 보안 하나로 묶음. CCTV나 공동현관을 콕 집어 말했으면 그것도 따로 확인
  if(SAFE.test(t)||L.has('lock')&&L.has('cctv')){L.set('safe',true);if(!/cctv|씨씨티비|camera/.test(t))L.delete('cctv');if(!/현관|door|entrance|khoa cua/.test(t))L.delete('lock');if(!YES.nobase[2].test(t))L.delete('nobase')}
  if(!picked)for(const k of ['time','walk','flat'])if(L.delete(k)&&!no.length)no.push(tr('통학 시간은 대학교를 먼저 골라야 확인할 수 있어요.'));
  const miss=r.lack.filter(u=>!SAFE.test(plain(u)));if(miss.length)no.push(tr`${miss.join(', ')}: 자료가 없어서 확인하지 못했어요.`);
  if(r.uni&&r.uni!==picked)no.push(tr('대학교를 바꾸려면 위 검색창에 다시 적어 주세요.'));
  if(!L.size&&!no.length)no.push(tr('확인할 수 있는 조건을 찾지 못했어요. 다르게 적어 주세요.'));
  L.forEach((v,k)=>adds.set(k,v));plusNote=no.join(' ');if(L.size)$('#more3').value='';open=null;cheap();
}
// 세 매물 위의 적는 칸. 적던 말이 지워지지 않게 칸은 한 번만 만듦
function plusBox(){
  const B=$('#plus');B.hidden=onMap()||!picks.L?.length;if(B.hidden)return;
  if(!B.children.length){
    const f=el('form'),i=el('input'),b=el('button','',tr('확인하기')),lb=el('label','',tr('추천 매물에 더 바라는 점이 있어요?'));i.id=lb.htmlFor='more3';i.maxLength=200;i.autocomplete='off';i.enterKeyHint='send';i.placeholder=tr('예: 치안이 안전했으면 좋겠어요');
    f.append(lb,i,b);f.onsubmit=e=>{e.preventDefault();plus(i.value)};const s=el('div','said3');s.setAttribute('role','status');B.append(f,s);
  }
  const S=B.lastChild,out=[],top=[...picks.was?.keys()||[]],n=top.filter(o=>!fails(o).length).length;
  if(adds.size)out.push(el('p','sum',n===top.length?tr`${n}개 모두 조건을 충족해요.`:tr`${top.length}개 중 ${n}개가 조건을 충족해요. 안 맞는 매물은 카드에서 바꿀 수 있어요.`));
  if(plusNote)out.push(el('p','dim',plusNote));
  const quick=[['safe',true],['move',today()],['full',true],['mart',true],['park',true],['quiet',true],['night',true]].filter(([k])=>!adds.has(k)&&!extra.has(k)&&!feels.has(k));
  out.push(row([...[...adds].map(([k,v])=>{const b=chip(addName(k,v)+' ×',()=>{adds.delete(k);plusNote='';open=null;cheap()});b.className='on';b.setAttribute('aria-label',tr`${addName(k,v)} 조건 빼기`);return b}),...quick.map(([k,v])=>chip('+ '+addName(k,v),()=>{adds.set(k,v);plusNote='';open=null;cheap()}))]));
  S.replaceChildren(...out);
}
// ---- 첫 화면: 내 정보 한 줄(없으면 처음 한 번만 물음), 예시, 최근 검색 ----
const pickOne=(id,label,L,now,go)=>{const w=el('label','line'),s=el('select');w.append(el('b','',label),s);s.id=id;L.forEach(([v,n])=>{const o=el('option','',n);o.value=v;s.append(o)});s.value=now??'';s.onchange=()=>go(s.value);return w};
const uniOne=id=>pickOne(id,tr('대학교'),[['',tr('고르기')],...U.map(u=>[u.name,full(u)])],my.uni||'',v=>setMine('uni',v||undefined));
const GENDER=[['f','여성'],['m','남성'],['x','밝히지 않을래요']];
const genderOne=id=>pickOne(id,tr('성별'),[['',tr('고르기')],...GENDER.map(([v,n])=>[v,tr(n)])],my.gender,v=>setMine('gender',v||undefined));
function natOne(){const b=el('button','line'),v=el('span',nation?'set':'',nation?nation.own:tr('고르기'));b.type='button';b.append(el('b','','나라 · Country'),v);if(nation?.lang)v.lang=nation.lang;b.setAttribute('aria-haspopup','dialog');b.onclick=()=>$('#start').showModal();return b}
function myBox(){
  const M=$('#mine'),names=[nation&&nation.id!=='ALL'&&nation.own,my.uni&&nick(U.find(u=>u.name===my.uni)),my.gender&&my.gender!=='x'&&tr(GENDER.find(g=>g[0]===my.gender)[1])].filter(Boolean);
  drawEg();
  if(!my.uni||!nation||!my.gender){const d=el('div','lines');d.append(uniOne('uni0'),genderOne('gen0'),natOne());M.className='setup';M.replaceChildren(el('b','',tr('처음 한 번만 알려 주세요')),el('p','dim',tr('다음부터는 묻지 않고 검색에 저절로 넣어요.')),d);if(my.uni)M.append(row([chip(tr('내 정보로 바로 찾기'),()=>seek(''))]))}
  else{const a=el('a','',tr('바꾸기'));a.href='#me';const p=el('p');p.append(el('b','',tr('내 정보')),' ',names.join(' · '),' ',a);M.className='';M.replaceChildren(p,row([chip(tr('내 정보로 바로 찾기'),()=>seek(''))]))}
  if(!$('#me').hidden)mePage();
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
// ---- 내 정보 화면 ----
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
  if(!a.on||a.guest){const b=el('button','google');b.type='button';b.innerHTML=G;b.append(tr('Google로 로그인'));b.onclick=async()=>{b.disabled=true;if(!await w.login().catch(()=>false)){b.disabled=false;msg.textContent=tr('로그인 창을 열지 못했어요. 잠시 뒤 다시 해 주세요.')}};if(!a.on)L.push(el('p','dim',tr('커뮤니티에 글을 쓰려면 로그인하세요. 방 찾기는 로그인하지 않아도 돼요.')));L.push(b)}
  else{const b=el('button','btn',tr('로그아웃'));b.type='button';b.onclick=async()=>{b.disabled=true;await w.logout().catch(()=>{});account()};L.push(b)}
  B.replaceChildren(...L,msg);
}
window.accountChanged=()=>{if(!$('#me').hidden)account()};
function mePage(){
  const M=$('#me'),old=$('#account'),box=el('div','wrap'),sec=(t,d,...k)=>{const s=el('section');s.append(el('h2','',t));if(d)s.append(el('p','dim',d));const l=el('div','lines');l.append(...k);s.append(l);return s};
  const acc=el('section');acc.append(el('h2','',tr('로그인')));const A=old||el('div');A.id='account';acc.append(A);
  const at=M.scrollTop,f=document.activeElement?.id;
  box.append(acc,
    sec(tr('내 정보'),tr('한 번만 정하면 검색할 때마다 저절로 들어가요.'),uniOne('uni'),genderOne('gender'),natOne()),
    el('p','fine',tr('내 정보는 이 브라우저에만 저장돼요. 검색할 때 적은 말만 번역과 조건 읽기를 위해 Google Gemini로 보내요.')));
  if(lang!=='ko')box.append(el('p','fine',tr('AI가 번역한 화면이에요. 계약하기 전에는 한국어 원문을 확인하세요.')));
  M.replaceChildren(box);M.scrollTop=at;if(f)document.getElementById(f)?.focus();
  account();
}
// ---- 시작 ----
const hintBox=()=>{const on=document.body.dataset.page==='start';want.placeholder=tr(on?'예: 전남대 근처, 월세 40만원 이하, 침대 있는 방':'다시 검색하기')};
window.seekState=()=>({query,missed,byAI,told,wants:[...wants],feels:[...feels],hints,sought:!!window.sought,skipped:[...skipped],adds:[...adds],swap});
addEventListener('hashchange',()=>{hintBox();accountSaid='';if(document.body.dataset.page==='start'){want.value='';myBox();recent()}else if(document.body.dataset.page==='map')want.value=query});
MINE.gender(my.gender);
if(kept?.seek){const k=kept.seek;query=k.query;missed=k.missed;byAI=k.byAI;told=answerIn(k.told);k.wants.forEach(w=>YES[w]&&wants.add(w));k.skipped.forEach(s=>skipped.add(s));(k.feels||[]).forEach(f=>VOICES[f]&&feels.add(f));hints=k.hints||[];(k.adds||[]).forEach(([id,v])=>ADD[id]||YES[id]||VAL[id]?adds.set(id,v):0);swap=k.swap||swap;window.sought=k.sought;want.value=onMap()||asked?query:''}
else baseline();
myBox();recent();hintBox();refresh();dock();
if(document.body.dataset.page==='me')mePage();
