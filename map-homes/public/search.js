// 검색(첫 화면과 결과)과 내 정보. 적은 말은 AI(api/find.js, Gemini)가 조건으로 바꾸고, 동네와 매물은 우리 자료(data/homes.js)에서만 고름
// AI를 쓸 수 없으면 챗봇의 낱말 읽기(parse)로 대신함
// ---- 내 정보: 한 번만 넣으면 검색할 때마다 저절로 들어감. 이 브라우저에만 저장(로그인 계정에는 아직 저장할 곳이 없음) ----
// 가입할 때 묻는 것은 대학교, 성별, 화면 언어 세 가지뿐. 돈과 통학 시간은 검색할 때마다 조건으로 받음
let my={};try{const o=JSON.parse(localStorage['gj-me'])||{};for(const k of ['uni','gender'])if(o[k]&&!broker)my[k]=o[k]}catch{}
// my: uni 대학교, gender 성별(f, m, x는 밝히지 않음). 여성이 아니면 여성 전용 매물을 뺌(room.js의 barred). 공인중개사는 둘 다 없이 모든 매물을 봄
const MINE={
  uni:v=>choose(U.find(u=>u.name===v)||null),
  gender:v=>{window.sex=broker?'f':v;veil();try{$('#town')?.contentWindow.redraw?.()}catch{}}
};
function setMine(k,v){my[k]=v;try{localStorage['gj-me']=JSON.stringify(my)}catch{}MINE[k](v);if(k==='uni'&&!v)window.sought=false;refresh();myBox();window.syncPush?.()}
// 모든 조건을 비우고 내 정보만 넣음
function baseline(){window.putPosts?.(null);extra.clear();wants.clear();feels.clear();adds.clear();tale=null;forms.clear();order='fit';slide('fee',Infinity);slide('dep',Infinity);limit=Infinity;limits();for(const k in MINE)MINE[k](my[k]);kinds()}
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
// 조건을 콕 집어 말하지 않고 상황만 적었을 때 짐작하는 것: [알아듣는 말, 후기로 볼 것, 있으면 좋은 것]
const GUESS=[
  [/야간\s*(?:알바|아르바이트|근무|실습|일)|(?:밤|새벽)\s*(?:늦게|에|까지)?\s*(?:끝|퇴근|일해|일하|들어[가오와])|늦게\s*(?:끝|퇴근|들어)|night ?shifts?|(?:work|come home|get home|finish)\w* (?:very |too )?(?:late|at night)|ca dem|lam (?:viec )?(?:ban )?dem|ve (?:nha )?(?:muon|khuya)/,['night'],['cctv','lock']],
  [/한국\S*\s*(?:생활\S*\s*)?처음|first time (?:in|living in|coming to) korea|new (?:to|in) korea|lan dau (?:den|o|toi|sang|qua|song o) han/,['same'],['full']],
  [/(?:집|방)에서\s*(?:조용히\s*)?(?:공부|논문|온라인\s*수업)|논문\s*(?:을\s*)?(?:쓰|써)|study(?:ing)? at home|(?:write|writing) (?:my |a )?thesis|hoc (?:bai )?o nha|viet luan van/,['quiet'],['desk']]
];
const LATE=/밤|야간|늦|새벽|어두|가로등|골목길|night|\blate\b|dark|evening|street ?light|\bdem\b|khuya|夜|晚/;
// r.feels, r.lack(후기로도 알 수 없는 말)을 더함. r.unknown은 매물 자료에 없는 말 모두(지도 챗봇이 씀)
function moods(r,t,ai=[]){
  r.feels=new Set(ai.filter(k=>VOICES[k]));
  // 안전하다는 말만 있고 밤 이야기가 없으면 밤길 후기는 찾지 않음(AI가 가끔 넓게 읽음)
  if((SAFE.test(t)||/安全/.test(t))&&!LATE.test(t))r.feels.delete('night');
  for(const k in FEEL){const[on,off]=FEEL[k];if(off?.test(t))r.feels.delete(k);else if(on.test(t))r.feels.add(k)}
  for(const[on,F,W]of GUESS)if(on.test(t)){F.forEach(k=>r.feels.add(k));W.forEach(w=>r.wants.includes(w)||r.set.has(w)||r.del.has(w)||r.wants.push(w))}
  r.lack=r.unknown.filter(u=>!Object.values(FEEL).some(([on])=>on.test(plain(u)))&&!MOODY.some(m=>tr(m)===u));
  ai.forEach(k=>MISSED[k]&&!r.unknown.some(u=>FEEL[k][0].test(plain(u)))&&r.unknown.push(tr(MISSED[k])));
  return r;
}
const MISSED={quiet:'조용한 곳',job:'아르바이트',fun:'카페나 놀 곳'},MOODY=Object.values(MISSED);
const read=new Map(); // 같은 말을 다시 찾으면 AI를 또 부르지 않음
// 최근 검색: 문장(q)과 그때의 조건, 더 바라는 점, 바꾼 매물(snap). 두는 곳(past, keepPast, dropPast)은 seeks.js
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
// AI 서버에 물어봄. 로그인 증명이 끝났으면 새로 받아 한 번 더 물어봄. 그래도 401이면 로그인이 끊긴 것
async function askAI(path,body,ms){
  const go=async fresh=>fetch(path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+await bearer(fresh)},body:JSON.stringify(body),signal:AbortSignal.timeout(ms)});
  const r=await go();return r.status===401?go(true):r;
}
// 돌려주는 값: parse와 같은 모양 + ai(AI가 읽었는지), wants(있으면 좋은 것), unknown(자료가 없는 말), skip, lang
async function understand(text,quick){ // quick: AI를 부르지 않고 낱말로만 읽음
  let g=read.get(text),out=false; // out: 로그인이 끊김
  if(!g&&!quick&&signedIn())try{const r=await askAI('api/find',{q:text,today:today()},18000);out=r.status===401;if(r.ok)read.set(text,g=await r.json())}catch{}
  const t=plain(text),p=parse(text);
  if(!g){direct(t,p);const safe=wantSafe(t),R=moods(Object.assign(p,{ai:false,out,wants:[],unknown:MISS.filter(m=>m[1].test(t)&&!(safe&&m[0]==='안전한 곳')).map(m=>tr(m[0])),skip:[]}),t);return safe?safer(R,t):R}
  const r={set:new Map(),del:new Set(g.no),hits:[],ai:true,wants:g.want,unknown:[...g.unknown],skip:g.skip,lang:g.lang,ask:g.ask};
  const S=(k,v)=>v!==undefined&&r.set.set(k,v);
  if(g.uni)r.uni=U.find(u=>u.name===g.uni);
  // 금액이 적은 글과 맞지 않아 버렸으면 낱말 읽기로 찾은 금액을 씀
  if(g.lost){g={...g};if(g.rent===undefined&&p.fee<Infinity)g.rent=p.fee;if(g.dep===undefined&&p.dep<Infinity)g.dep=p.dep;if(g.rent===undefined&&g.dep===undefined&&g.total===undefined)r.unknown.push(tr('금액(숫자로 다시 적어 주세요)'))}
  if(g.rent!==undefined)r.fee=g.rent;if(g.dep!==undefined)r.dep=g.dep;
  S('total',g.total);S('fee',g.fee);S('rentMin',g.rentMin);S('depMin',g.depMin);S('stay',g.stay);S('move',g.move);S('walk',g.walk);S('areaMin',g.area);S('floorMin',g.floor);S('age',g.age);S('house',g.house);S('flat',g.flat);
  // AI가 빠뜨린 것은 낱말 읽기로 채움. 확실하지 않으므로 '있으면 좋음'으로만 넣음
  if(!r.uni&&p.uni&&!g.skip.includes('uni'))r.uni=p.uni;
  if(g.rent===undefined&&g.total===undefined&&g.rentMin===undefined){if(p.set.has('total'))S('total',p.set.get('total'));else if(p.fee<Infinity&&p.fee!==g.dep)r.fee=p.fee}
  if(g.dep===undefined&&g.depMin===undefined&&p.dep<Infinity)r.dep=p.dep;
  ['stay','move','fee'].forEach(k=>g[k]===undefined&&S(k,p.set.get(k)));
  const extraWant=[...p.set.keys()].filter(k=>YES[k]&&![...g.must,...g.want,...g.no].includes(k));
  r.wants=[...g.want,...extraWant];
  if(g.ride)g.ride===30||g.ride===45?r.limit=g.ride:S('time',g.ride);
  if(g.place){const w=GU[g.place]||g.place;PLACES.includes(w)?S('place',w):r.unknown.push(g.place)}
  g.must.forEach(k=>YES[k]&&S(k,true));
  if(g.forms.length)r.forms=new Set(g.forms);
  if(g.order)r.order=g.order;
  if(p.band){const k=p.band==='dep'?'dep':'fee',min=p.band+'Min';r[k]=p[k];p.set.has(min)?S(min,p.set.get(min)):r.set.delete(min)}
  NODATA.forEach(([n,re,said])=>re.test(t)&&!r.unknown.some(u=>said.test(plain(u))||re.test(plain(u)))&&r.unknown.push(tr(n)));
  moods(r,t,g.feel);return wantSafe(t)?safer(r,t):r;
}
// ---- 검색하기 ----
let query='',missed=[],byAI=true,told='',turn=0,session='',note='',turns=[]; // told: 결과를 번역해 줄 언어, session: 지금 이어서 적어 두는 최근 검색(q), note: 더한 조건에 대해 알릴 말, turns: 이 검색에서 이어서 적은 말 [{q, ans}](ans가 있으면 질문)
const want=$('#want');
// 대학교는 내 정보에서만 정함. 아직 없으면 결과 대신 내 정보로 보냄(검색창에도 그렇게 적혀 있음, hintBox)
const noUni=()=>!my.uni&&!broker,toMe=()=>{if(onStart())held=want.value;location.hash='me'};let held=''; // held: 대학교를 정하러 간 사이 홈에서 적던 글을 맡아 둠
// AI 검색과 질문은 로그인한 사람만. 가게와 병원 위치, 검색창이 권하는 말(TIPS)은 우리 자료와 낱말 읽기로 답하므로 누구나
const needLogin=text=>!signedIn()&&!whereIs(text)&&!TIPS.some(([id,t])=>tr(t)===text&&(id!=='safe'||onResults())); // 치안은 결과 화면에서만 낱말로 읽음(refine)
// room: 매물을 찾는 말이 분명함(질문인지 다시 보지 않음)
async function seek(text,room,only=false){ // only: 커뮤니티에 쓴 내 글로만 찾음
  if(noUni())return toMe();
  text=text.trim();const eg=examples().find(e=>e.text===text);
  if(text&&!eg&&needLogin(text))return askLogin(text); // 예문과 조건 고르기는 AI를 쓰지 않으므로 로그인하지 않아도 됨
  if(text&&!room&&(whereIs(text)||isAsk(text)))return inquire(text,false);
  ans=null;const id=++turn;query=text;want.value=note='';window.wide=false;asked=window.sought=true;missed=[];told='';byAI=true;session='';turns=[];
  open=null;baseline();$('#picks').className='busy';let out=false;
  if(location.hash!=='#list')location.hash='list';
  // 커뮤니티에 쓴 내 글이 있으면 함께 읽음(my-posts.js). 예문은 기다리지 않게 AI 없이 읽음
  const mine=window.readPosts?.(!!eg);
  if(!text&&mine){$('#picks').replaceChildren(el('p','reading',tr('AI가 읽는 중이에요…')));reading=true;const p=await mine;if(id!==turn)return;reading=false;window.putPosts(p,null,only)}
  if(text){
    // 예문은 조건을 이미 알고 있으므로 AI를 부르지 않고 바로 보여 줌
    let r=eg?.r;
    if(!r){$('#picks').replaceChildren(el('p','reading',tr('AI가 읽는 중이에요…')));reading=true;r=await understand(text);if(id!==turn)return;if(r.ask&&!room){reading=false;return inquire(text,false)}}
    const[found,p]=await Promise.all([lookUp(text,r),mine]);if(id!==turn)return;reading=false;window.putPosts?.(p,r.del);
    if(r.skip.includes('uni')&&!r.uni)choose(null);
    apply(r);r.wants.forEach(w=>{if(!extra.has(w)&&YES[w])wants.add(w)});
    r.feels?.forEach(k=>feels.add(k));missed=useTale(found,r);byAI=r.ai||!signedIn();out=r.out;told=r.lang==='other'?'':answerIn(r.lang);
    keepPast(past().filter(s=>s.q!==text));session=text; // 아래 refresh가 맨 위에 새로 적음(saveSeek)
  }
  $('#picks').className='';stale=true;refresh();top0();recent();
  if(out)askLogin(text);
}
let reading=false;
// 궁금한 것을 물었으면 매물 대신 답을 보여 줌(ask.js). 매물 결과에서 물었으면(onResults) 결과는 그대로 두고 그 위에 답함
async function inquire(text,over=onResults()){
  const id=++turn;want.value=note='';open=null;ans=null;
  if(!over){query=session=told=dropped='';missed=[];turns=[];window.wide=window.sought=false;asked=true;baseline()}
  $('#picks').className='busy';$('#picks').replaceChildren(el('p','reading',tr('답을 찾는 중이에요…')));reading=true;if(location.hash!=='#list')location.hash='list';
  const a=await solve(text);if(id!==turn)return;reading=false;
  if(!a)return over?refine(text,true):seek(text,true); // 매물을 찾는 말이었음
  if(a.out){showAns({q:text,kind:'fail',points:[],topics:['help'],places:[]});recent();return askLogin(text)}
  const ok=a.kind!=='fail'&&a.kind!=='busy',mine=over&&session&&session===query; // 검색 결과에서 물었으면 그 검색에 함께 적음
  if(ok&&mine)addTalk({q:text,ans:a});
  showAns({q:text,...a});
  if(ok&&!mine)keepPast([{q:text,ans:a,at:Date.now()},...past().filter(s=>s.q!==text)]);recent();
}
// 이어서 적은 말을 더함. 같은 말은 마지막 것만 남김
function addTalk(t){turns=[...turns.filter(x=>x.q!==t.q),t].slice(-12)}
function showAns(a){ans=a;$('#picks').className='';stale=true;refresh();top0()}
// ---- 검색을 통째로 적어 두고 다시 엶. 결과를 다시 그릴 때마다(rec) 지금 상태로 고쳐 적음 ----
const meKey=()=>`${my.uni||''}/${my.gender||''}`;
// u: 문장에서 말한 대학교. 내 정보의 대학교를 썼으면 적지 않음(다시 열 때의 내 정보를 따름)
const snap=()=>({q:query,missed,byAI,told,wants:[...wants],feels:[...feels],adds:added(),tale,lang,extra:[...extra],forms:[...forms],order,limit:limit<Infinity?limit:0,most:[most.fee,most.dep],u:(picked?.name||'')===(my.uni||'')?undefined:picked?.name||'',mine:meKey(),post:window.postsNow?.(),turns,asking:ans?.q,homes:(picks.L||[]).slice(0,3).map(o=>o.id)});
function saveSeek(){
  // 챗봇이 잠깐 걸어 둔 동네(put)로 보는 동안은 적지 않음
  if(!session||session!==query||noUni()||put&&extra.get('place')===put)return;
  const L=past(),s=snap(),{at,...was}=L.find(o=>o.q===session)||{};
  if(JSON.stringify(was)!==JSON.stringify(s))keepPast([{...s,at:Date.now()},...L.filter(o=>o.q!==session)]);
}
// AI를 부르지 않고 마지막으로 보던 결과를, 이어서 적은 말과 답까지 엶. 대학교와 성별은 지금 내 정보로 다시 고름
function openSeek(s){
  if(noUni())return toMe();
  if(s.ans){turn++;query=session=told=note=dropped='';missed=[];turns=[];reading=window.wide=window.sought=false;asked=true;baseline();if(location.hash!=='#list')location.hash='list';return showAns({q:s.q,...s.ans})}
  ans=null;
  if(!s.homes)return seek(s.q); // 문장만 적어 둔 예전 기록
  // 입주 날짜가 지났으면 오늘로 고침
  const now=L=>L.map(([k,v])=>[k,k==='move'&&v<today()?today():v]),X=new Map(now(s.extra));s={...s,adds:now(s.adds)};
  turn++;session=note='';reading=false;window.wide=false;asked=window.sought=true;open=null;want.value='';query=s.q;baseline();
  if(s.u!==undefined)choose(U.find(u=>u.name===s.u)||null);
  X.forEach((v,k)=>(YES[k]||VAL[k])&&extra.set(k,v));s.forms.forEach(f=>forms.add(f));kinds();order=s.order;limit=s.limit||Infinity;limits();['fee','dep'].forEach((k,i)=>slide(k,s.most[i]??Infinity));
  // 예전 기록의 더 바라는 점은 거르는 조건이 아니었으므로 지금 방식으로 바꿔 넣음
  if(s.swap)s.adds.forEach(([k,v])=>k==='rent'?slide('fee',Math.min(most.fee,v)):k==='dep'?slide('dep',Math.min(most.dep,v)):k==='form'?(forms.clear(),v.forEach(f=>forms.add(f)),kinds()):VOICES[k]?s.feels=[...new Set([...s.feels||[],k])]:(YES[k]||VAL[k])&&extra.set(k,v));
  const{swap,plusText,plusNote,...rest}=s;s=rest;unpack(s);told=s.lang===lang?s.told:answerIn(s.told);
  turns=s.turns||[];const last=s.asking&&turns.find(t=>t.ans&&t.q===s.asking);if(last)ans={q:last.q,...last.ans}; // 답을 보다가 나갔으면 그 답도 함께
  keepPast([{...s,at:Date.now()},...past().filter(o=>o.q!==s.q)]);session=s.q;
  $('#picks').className='';if(location.hash!=='#list')location.hash='list';stale=true;refresh();top0();
}
// 첫 화면에서 지도로 갈 때 지난 검색을 비움. 그 뒤 결과로 돌아오면(뒤로 가기) 적어 둔 것으로 다시 엶
let dropped='';
function dropSeek(){
  if(!window.sought)return;
  dropped=session;turn++;query=session=told=note='';missed=[];turns=[];reading=window.wide=window.sought=false;baseline();stale=true;
}
// 로그아웃하거나 계정이 바뀌면(seeks.js) 앞 사람이 보던 결과와 답을 치움
function forgetSeek(){
  dropSeek();turn++;dropped=query=session='';turns=[];ans=null;reading=false;$('#picks').className='';want.value='';refresh();if(location.hash==='#list')location.hash='';
}
function bringSeek(){const s=!window.sought&&dropped&&past().find(s=>s.q===dropped);dropped='';if(s?.homes)openSeek(s)}
function unpack(k){window.putPosts?.(k.post);missed=k.missed;byAI=k.byAI;wants.clear();k.wants.forEach(w=>YES[w]&&wants.add(w));feels.clear();(k.feels||[]).forEach(f=>VOICES[f]&&feels.add(f));adds.clear();(k.adds||[]).forEach(([id])=>(ADD[id]||YES[id]||VAL[id])&&adds.add(id));tale=k.tale||null}
want.onclick=()=>want.readOnly&&toMe();
$('#seek').onsubmit=e=>{e.preventDefault();if(e.submitter&&$('#seek').classList.contains('fill'))return take(tip());want.blur();onResults()?refine(want.value):seek(want.value)};
want.onkeydown=e=>{if(tabKey(e))return;if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#seek').requestSubmit()}};
// ---- 추천 문구 채우기: 빈 칸이면 안내에 적힌 예문을, 적는 중이면 이어질 말을 흐리게 보여 줌 ----
// 컴퓨터는 Tab, 휴대폰은 빈 칸일 때 검색 단추(화살표로 바뀜), 적는 중일 때 흐린 글자를 누르면 채워짐. AI를 부르지 않음
// [조건, 문장]. 앞에 있는 것부터 권함. 문장은 AI가 없을 때의 낱말 읽기(parse, FEEL)로도 읽혀야 함
const TIPS=[['safe','치안이 좋은 집'],['conv','편의점이 가까운 집'],['full','풀옵션 방'],['sunny','햇빛이 잘 드는 방'],['quiet','조용한 동네'],['kitchen','분리형 주방이 있는 방'],['mart','마트가 가까운 집'],['move','바로 입주할 수 있는 방'],['bed','침대 있는 방'],['elev','엘리베이터 있는 건물'],['report','전입신고 가능한 집'],['net','인터넷 포함된 방'],['bills','공과금 포함된 방'],['washer','세탁기 있는 방'],['desk','책상 있는 방'],['park','공원이 가까운 집'],['pill','약국이 가까운 집'],['laundry','빨래방이 가까운 집'],['library','도서관이 가까운 집'],['gym','헬스장이 가까운 집'],['study','스터디카페가 가까운 집'],['two','친구랑 둘이 살 수 있는 집'],['pet','반려동물 키울 수 있는 집'],['women','여성 전용 건물']];
const onStart=()=>document.body.dataset.page==='start',tipsNow=()=>TIPS.filter(([id])=>nowOf(id)===undefined&&(id!=='women'||window.sex==='f'));
// 빈 칸에 권할 문장. 결과에서는 아직 넣지 않았고, 더해도 매물이 3개 이상 남고, 결과가 달라질 수 있는 조건
function tip(){
  if(noUni()||!onStart()&&onlyAns())return'';if(onStart())return examples()[0].text;
  const L=rents(),T=tipsNow().map(([id,s])=>[s,L.filter(o=>addOK(o,id,id==='move'?today():true)).length]),f=n=>T.find(([,c])=>c>=n&&c<L.length);
  return tr((f(3)||f(1)||T[0]||TIPS[0].slice(1))[0]);
}
const pen=el('canvas').getContext('2d'),fits=s=>{const c=getComputedStyle(want);pen.font=c.font;return want.clientWidth&&pen.measureText(s).width>want.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)?'':s};
// 한글은 받침을 적기 전에도 이어지게 자모로 풀어서 견줌
const JAMO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',loose=s=>plain(s).replace(/[ㄱ-ㅎ]$/,c=>JAMO.includes(c)?String.fromCharCode(0x1100+JAMO.indexOf(c)):c).normalize('NFD');
let hush=false,took=0; // hush: Esc로 추천을 끔(다시 적으면 켜짐)
// 돌려주는 값: [채운 뒤의 글 모두, 뒤에 흐리게 보여 줄 글자]
function foresee(){
  const v=want.value;if(hush||noUni())return null;if(!v.trim())return tip()?[tip(),'']:null;
  if(want.selectionStart!==v.length||want.selectionEnd!==v.length)return null;
  const eg=onStart()?examples().map(e=>e.text):[],T=tipsNow().map(t=>tr(t[1])),from=v.search(/[^,，、\n]*$/),last=v.slice(from).trimStart(),at=v.length-last.length;
  const f=(head,L)=>{const h=loose(head);return head&&L.find(s=>s.length>head.length&&loose(s).startsWith(h))};
  const whole=f(v,eg);if(whole)return[whole,whole.slice(v.length)];
  const s=f(last,[...T,...eg]);return s?[v.slice(0,at)+s,s.slice(last.length)]:null;
}
const touch=matchMedia('(hover:none),(pointer:coarse)');
function ghost(){
  const G=$('#ghost'),g=foresee(),empty=!want.value.trim(),fill=touch.matches&&empty&&!onStart()&&!!tip(),B=$('#seek button');
  $('#seek').classList.toggle('fill',fill);B.setAttribute('aria-label',tr(fill?'예문 넣기':'찾기'));
  G.replaceChildren();if(!g||empty&&(touch.matches||want.value))return;
  const rest=el('span','rest',g[1]);if(g[1]){rest.onpointerdown=e=>e.preventDefault();rest.onclick=()=>take(g[0])}
  G.append(empty?want.placeholder:want.value,rest);
  if(G.scrollHeight>G.clientHeight+2)return G.replaceChildren(); // 칸에 다 들어가지 않으면 보여 주지 않음
  (g[1]?rest:G).append(el('kbd','',touch.matches?'→':'Tab'));
}
function take(s){took=Date.now();want.value=s;want.setSelectionRange(s.length,s.length);ghost()}
function tabKey(e){
  if(e.key==='Escape'&&!e.isComposing&&$('#ghost').childNodes.length){hush=true;ghost();return true}
  if(e.key!=='Tab'&&e.code!=='Tab'||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return false;
  if(Date.now()-took<80){e.preventDefault();return true} // 한글을 적는 중이면 Tab이 두 번 올 수 있음
  const g=foresee();if(!g||want.value.trim()&&!$('#ghost').childNodes.length)return false;
  e.preventDefault();took=Date.now();
  if(e.isComposing)setTimeout(()=>{want.blur();want.focus();take(g[0])});else take(g[0]); // 적던 글자를 먼저 끝냄
  return true;
}
want.addEventListener('input',()=>{hush=false;ghost()});want.addEventListener('focus',()=>{hush=false;ghost()});
document.addEventListener('selectionchange',()=>document.activeElement===want&&ghost());
addEventListener('resize',()=>hintBox());touch.onchange=()=>ghost();
// ---- 결과 위쪽: 알릴 것이 있을 때만 적음(읽은 조건, 질문, 추천 동네는 보여 주지 않음) ----
// 조건 창(#bar) 아래쪽: 있다/없다 조건
function fillMore(){$('#more').replaceChildren(picker(draw=>{refresh();draw()}))}
let sayWait=0;
// 이 검색에서 적은 말 모두: 처음 문장, 더한 조건, 질문(누르면 답). 이어서 적은 말이 있을 때만. 지금 보여 주는 답은 아래에 따로 나옴
function talkBox(){
  const L=turns.filter(t=>t.q!==ans?.q);if(!query||!L.length)return;
  const d=el('section','turns');d.append(el('b','',tr('이 검색에서 적은 말')),el('p','',query));
  L.forEach(t=>{if(!t.ans)return d.append(el('p','','+ '+t.q));const x=el('details'),b=ansBox({q:t.q,...t.ans});b.querySelector('h2').remove();x.append(el('summary','',t.q),b);d.append(x)});
  return d;
}
// 적은 말이 세 줄을 넘으면(긴 문장이 줄바꿈된 것도 셈) 처음 문장과 최근 두 개만 한 줄씩 보이고, 나머지는 펼치기로 봄. 화면에 넣은 뒤에 부름
let wideTalk=''; // 펼쳐 둔 검색(q)
function foldTalk(d){
  const K=[...d.children].slice(1),lines=K.reduce((n,k)=>{const e=k.querySelector('summary')||k;return n+Math.max(1,Math.round((e.clientHeight-parseFloat(getComputedStyle(e).paddingTop)*2)/parseFloat(getComputedStyle(e).lineHeight))||1)},0);
  if(lines<=3)return;
  const more=Math.max(0,K.length-3),b=el('button','fold'),draw=()=>{
    const on=wideTalk===query;d.classList.toggle('shut',!on);K.forEach((k,i)=>{k.hidden=!on&&i>0&&i<K.length-2;if(!on)k.open=false});
    b.textContent=on?tr('접기'):more?tr`펼치기 (${more}개 더)`:tr('펼치기');b.setAttribute('aria-expanded',on)};
  b.type='button';b.onclick=()=>{wideTalk=wideTalk===query?'':query;draw()};d.append(b);draw();
}
function rec(){
  const R=$('#picks'),N=$('#near');if(reading)return N.replaceChildren();
  R.classList.toggle('busy',onlyAns());R.classList.toggle('alone',onlyAns());
  if(onlyAns()){R.lang='';R.replaceChildren(ansBox(ans));N.replaceChildren();return hintBox()}
  const out=[talkBox(),ans&&ansBox(ans)].filter(Boolean),n=rents().length;
  const post=!ans&&!onMap()&&window.postNote?.();if(post)out.push(post);
  if(query&&!byAI)out.push(el('p','note',tr('지금은 AI 검색을 쓸 수 없어서 아는 낱말로만 찾았어요.')));
  lacks(missed,n=>tr`${n}: 자료가 없어서 반영하지 못했어요.`).forEach(s=>out.push(el('p','note',s)));
  if(note)out.push(el('p','note',note));
  // 맞는 매물이 3개가 안 되면 무엇을 바꾸면 되는지 적음. 대안 매물은 목록(cheap)에 나옴
  if(picks.off&&!onMap()){
    const p=el('p','tip');p.append(el('b','',n?tr`조건에 모두 맞는 매물은 ${n}개뿐이에요.`:tr('조건에 모두 맞는 매물이 없어요.')),' '+picks.tip);out.push(p);
    if(picks.go)out.push(row([chip(tr('이 조건으로 바꾸기'),()=>{picks.go();refresh()})]));
  }
  out.push(...window.watchBar?.()||[]); // 새 매물 알림(alert.js)
  R.replaceChildren(...out);const log=R.querySelector('.turns');if(log)foldTalk(log);N.replaceChildren(...(picks.offers?.length&&!onMap()?[offerBox(picks.offers)]:[]));
  // 화면 번역이 없는 말로 물었으면 결과 위쪽도 그 말로 바꿔 보여 줌
  clearTimeout(sayWait);R.lang=N.lang='';if(told&&!trOff)sayWait=setTimeout(()=>{R.lang=N.lang=told;speak([R,N],told)},150);
  saveSeek();hintBox();
}
// ---- 결과 화면의 검색창: 적은 말을 지금 조건에 더해 매물을 다시 거름. 앞의 검색은 그대로 둠. 새로 찾으려면 '새 검색'으로 첫 화면에 감 ----
// adds: 결과에서 더한 조건의 이름. 값은 지금 조건에서 읽음(nowOf). 카드의 '조건 충족'과 최근 검색의 '추가 조건'에 씀
const adds=new Set(),onResults=()=>!!window.sought&&document.body.dataset.page==='map';
const nowOf=id=>{const n=v=>v<Infinity?v:undefined;return id==='rent'?n(most.fee):id==='dep'?n(most.dep):id==='time'?n(Math.min(limit,extra.get('time')??Infinity)):id==='form'?forms.size?[...forms]:undefined:VOICES[id]?feels.has(id)||undefined:extra.get(id)??(wants.has(id)||undefined)};
const added=()=>[...adds].map(id=>[id,nowOf(id)]).filter(a=>a[1]!==undefined);
async function refine(text,room){
  text=text.trim();if(noUni())return toMe();if(!text)return;if(needLogin(text))return askLogin(text);if(!room&&(whereIs(text)||isAsk(text)))return inquire(text);
  ans=null;const id=++turn;want.value=note='';open=null;window.wide=false;$('#picks').className='busy';$('#picks').replaceChildren(el('p','reading',tr('AI가 읽는 중이에요…')));reading=true;
  const r=await understand(text);if(id!==turn)return;if(r.ask&&!room){reading=false;return inquire(text)}
  const found=await lookUp(text,r);if(id!==turn)return;
  const t=plain(text),told0=parse(text).set,any=r.skip.length||r.reset;
  // 콕 집어 말한 것은 거르는 조건으로, AI가 짐작한 것은 있으면 좋은 것으로
  r.wants=r.wants.filter(k=>told0.has(k)?(r.set.set(k,true),false):YES[k]&&!extra.has(k)&&!r.set.has(k));
  if(r.skip.includes('money')&&r.fee===undefined){r.fee=Infinity;r.del.add('total')}
  if(r.skip.includes('time')&&r.limit===undefined){r.limit=Infinity;r.del.add('time');r.del.add('walk')}
  if(r.skip.includes('uni')&&!r.uni)choose(null);
  r.del.forEach(k=>{adds.delete(k);wants.delete(k);if(SECURE.includes(k))extra.delete('safe')});
  window.putPosts?.(window.postsNow?.(),r.del);
  const what=apply(r);
  r.wants.forEach(k=>wants.add(k));r.feels.forEach(k=>feels.add(k));
  if(r.fee<Infinity)adds.add('rent');if(r.dep<Infinity)adds.add('dep');if(r.limit<Infinity)adds.add('time');if(r.forms?.size)adds.add('form');
  [...r.set.keys(),...r.wants,...r.feels].forEach(k=>adds.add(k));
  if(!picked&&['time','walk','flat'].some(k=>r.set.has(k))||!picked&&r.limit<Infinity)note=broker?'통학 시간은 대학교 이름도 함께 적어야 확인할 수 있어요. 예: 전남대까지 30분 이내':tr('통학 시간은 대학교를 먼저 골라야 확인할 수 있어요.');
  missed=useTale(found,r);byAI=r.ai||!signedIn();if(r.lang&&r.lang!=='other')told=answerIn(r.lang);
  if(!any&&!what.did.length&&!what.off.length&&!r.wants.length&&!r.feels.size&&!r.lack.length)note=tr('확인할 수 있는 조건을 찾지 못했어요. 다르게 적어 주세요.');
  if(!note||what.did.length||r.wants.length||r.feels.size)addTalk({q:text});
  reading=false;$('#picks').className='';stale=true;refresh();top0();recent();
  if(r.out)askLogin(text);
}
// 매물 자료에도 준비한 후기에도 없는 바람은, 로그인했으면 커뮤니티 글에서 찾음(story.js). 늦으면 빼고 보여 줌
const lookUp=async(text,r)=>noPass(r.lack||[]).length&&member()?story(text,15000):null;
// 찾은 글이 지금 조건에 맞는 매물의 동네 이야기면 추천에 씀. 돌려주는 값: 그래도 반영하지 못한 말
function useTale(s,r){
  const lack=r.lack||r.unknown;if(!s?.posts?.length)return lack;
  const was=tale;tale={posts:s.posts};if(rents().some(o=>taleAt(o)>0))return lack.filter(isPass);
  tale=was;return lack;
}
// YES, VAL에 없는 조건: [이름, 맞는지]. 보안은 공동현관 잠금이나 CCTV 가운데 하나만 있어도 맞음
const SAFE=/치안|안전|보안|방범|\bsaf(?:e|er|ety)\b|secur|an toan|an ninh/,wantSafe=t=>(SAFE.test(t)||/安全/.test(t))&&!/(?:치안|안전|보안)\S*\s*(?:상관\s*없|안\s*중요)/.test(t);
// 안전을 말하면 보안(공동현관 잠금이나 CCTV) 조건 하나로 묶음. CCTV나 공동현관을 콕 집어 말했으면 그것도 따로 봄
function safer(r,t){
  r.set.set('safe',true);
  for(const[k,w]of[['cctv',/cctv|씨씨티비|camera/],['lock',/현관|door|entrance|khoa cua/],['nobase',YES.nobase[2]]])if(!w.test(t)){r.set.delete(k);if(r.wants)r.wants=r.wants.filter(x=>x!==k)}
  if(r.lack)r.lack=r.lack.filter(u=>!SAFE.test(plain(u)));
  return r;
}
const ADD={rent:[v=>tr`월세 ${won(v)} 이하`,(o,v)=>o.rent<=v],dep:[v=>v?tr`보증금 ${won(v)} 이하`:tr('보증금 없음'),(o,v)=>o.dep<=v],...Object.fromEntries(Object.keys(VOICES).map(k=>[k,[()=>tr(VOICES[k][0]),o=>heard(o,k)>0]])),form:[v=>v.map(f=>nameIn(FORMS,f)).join(', '),(o,v)=>v.includes(formOf(o))]};
const addName=(id,v)=>ADD[id]?ADD[id][0](v):nameOfCond(id,v),addOK=(o,id,v)=>ADD[id]?ADD[id][1](o,v):YES[id]?yes(id,o):VAL[id][1](o,v);
// ---- 조건에 맞아도 더 잘 맞는 매물: 세 매물을 견주어 카드에 '더 추천해요'로 적음(README '더 추천하는 까닭') ----
// 가게까지 걷는 시간(분). 조건은 5분 안이면 모두 맞음
const SHOPS={conv:'편의점',laundry:'빨래방',mart:'마트',pill:'약국',bank:'은행',park:'공원',gym:'헬스장',library:'도서관',study:'스터디카페'},walkTo=(o,id)=>Math.max(1,Math.round(nearest(o,SHOPS[id])*1.3/67));
const under=(n,val,step)=>[(o,v)=>val(o),step,(o,v)=>v-val(o)>=step&&tr`${tr(n)}: 한도보다 ${won(v-val(o))} 낮아요.`],MORE=['closet','microwave'],moreOf=o=>MORE.filter(k=>yes(k,o));
// 조건 → [값(낮을수록 잘 맞음), 이만큼은 차이가 나야 적음, 적을 말(그 집에 해당하지 않으면 빈 값)]
const GRADE={
  safe:[o=>-count(SECURE,o),1,o=>count(SECURE,o)>1&&tr('공동현관 잠금과 CCTV가 모두 있어서 보안이 더 좋아요.')],
  ...Object.fromEntries(Object.keys(SHOPS).map(id=>[id,[o=>walkTo(o,id),2,o=>tr`${tr(SHOPS[id])}까지 걸어서 약 ${walkTo(o,id)}분이라 더 가까워요.`]])),
  full:[o=>-moreOf(o).length,1,o=>moreOf(o).length>0&&tr`풀옵션에 ${moreOf(o).map(k=>tr(YES[k][0])).join(', ')}까지 있어요.`],
  sunny:[o=>o.face==='S'?0:1,1,o=>o.face==='S'&&tr('남동향이나 남서향이 아니라 정남향이에요.')],
  rent:under('월세',o=>o.rent,3),total:under('월세+관리비',cost,3),fee:under('관리비',o=>o.fee,2),dep:under('보증금',o=>o.dep,100),
  time:[o=>tripTo(o)?.[0]??999,5,(o,v)=>v-tripTo(o)[0]>=5&&tr`학교까지 걸리는 시간이 한도보다 ${v-tripTo(o)[0]}분 짧아요.`],
  walk:[o=>onFoot(o),5,(o,v)=>v-onFoot(o)>=5&&tr`학교까지 걸어서 가는 시간이 한도보다 ${v-onFoot(o)}분 짧아요.`],
  areaMin:[o=>-o.area,3,o=>tr`${o.area}㎡라 더 넓어요.`],floorMin:[o=>-o.floor,2,o=>tr`${o.floor}층이라 더 높아요.`],age:[o=>-o.year,3,o=>tr`${o.year}년에 지어서 더 새 건물이에요.`],
  stay:[o=>o.stay,2,(o,v)=>o.stay<v&&tr`${o.stay}개월만 계약할 수도 있어요.`],move:[o=>nowIn(o)?0:1,1,(o,v)=>v>today()&&nowIn(o)&&tr('기다리지 않고 바로 입주할 수 있어요.')]
};
// 견줄 조건 모두: 결과에서 더한 조건, 검색 조건, 있으면 좋은 것
function asked3(){
  const L=new Map(added()),put=(k,v)=>L.has(k)||L.set(k,v);
  extra.forEach((v,k)=>put(k,v));wants.forEach(k=>put(k,true));
  if(SECURE.every(k=>L.has(k)))put('safe',true);
  if(most.fee<Infinity)put('rent',most.fee);if(most.dep<Infinity)put('dep',most.dep);if(picked&&limit<Infinity)put('time',limit);
  return[...L].filter(([k])=>GRADE[k]);
}
// 매물 → 적을 말(많아야 3개). 조건에 맞고, 세 매물 가운데 가장 앞서며, 뒤진 매물과 차이가 뚜렷할 때만
function praise(L,C=asked3()){
  const m=new Map(L.map(o=>[o,[]]));
  if(L.length>1)for(const[id,v]of C){
    const[val,step,say]=GRADE[id],V=L.map(o=>addOK(o,id,v)?val(o,v):Infinity),top=Math.min(...V);
    if(top<Infinity&&Math.max(...V)-top>=step)L.forEach((o,i)=>{const t=V[i]===top&&m.get(o).length<3&&say(o,v);if(t)m.get(o).push(t)});
  }
  return m;
}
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
    if(T.L.includes(h)||barred(h))continue;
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
// 검색 결과(trio)의 세 매물에 '더 추천해요'와 제안을 붙임
// 더한 조건 가운데 이 집이 맞는 것의 수(room.js의 trio도 씀)
function metOf(o){return added().filter(([id,v])=>addOK(o,id,v)).length}
// 결과에서 조건을 더했으면 세 매물을 잘 맞는 순서로 놓음: 모두 맞는 집, 더한 조건을 많이 맞춘 집, 다른 점이 적은 집, 더한 조건에 더 잘 맞는 집. 같으면 원래 순서(가격, 거리, 바로 살기)
function line3(T){
  const A=added();if(!A.length)return;
  const L=T.L.slice(0,FEW),P=praise(L,A.filter(([id])=>GRADE[id])),K=new Map(L.map(o=>[o,[T.off?.has(o)?1:0,-metOf(o),T.off?.get(o)?.length||0,-P.get(o).length]]));
  T.L=[...L.sort((a,b)=>{const x=K.get(a),y=K.get(b),i=x.findIndex((v,i)=>v!==y[i]);return i<0?0:x[i]-y[i]}),...T.L.slice(FEW)];
}
function tailor(T){line3(T);T.best=praise(T.L.slice(0,FEW));T.offers=offers(T);T.offers.forEach(x=>T.diff.set(x.h,x.off))}
// 카드에 적을 후기: 바란 분위기마다 하나. 그 집에 살았던 사람의 글이 먼저이고, 없으면 같은 동네 후기
const told3=v=>{const r=v.home?REVIEW[v.home]:v.text;return r[lang]||r.ko},postOf=v=>v.home?REVIEW[v.home]:v.text;
function voiceBox(o){
  const K=[...new Set([...feels,...[...adds].filter(k=>VOICES[k])])],C=postsAt(o).slice(0,2);if(!K.length&&!C.length)return;
  const d=el('div','voice'),seen=new Map(),none=[];d.append(el('b','head',tr('살아 본 사람의 후기')),Object.assign(el('span','fake',tr('예시'))));
  for(const k of K){const L=voices(o,k),s=heard(o,k),v=L.find(v=>v.home===o.id)||L.find(v=>v.tags[k]===(s||1));if(!v){none.push(tr(VOICES[k][0]));continue}
    const x=seen.get(v)||seen.set(v,{names:[],other:0}).get(v);x.names.push([tr(VOICES[k][v.tags[k]>0?0:1]),v.tags[k]]);x.other+=L.filter(q=>q.tags[k]!==v.tags[k]).length}
  for(const[v,x]of seen){
    const p=el('p','who'),r=postOf(v),[body,,sad]=told3(v),b=chip(tr('커뮤니티에서 후기 보기')+' ›',()=>openPost(r.post));
    x.names.forEach(([n,s])=>p.append(el('b',s>0?'up':'down',n),' '));p.append(el('small','',v.home===o.id?tr('이 집에 살았던 사람'):tr`${o.town}에 살았던 사람`));
    d.append(p,el('q','',body),el('p','dim',tr`아쉬운 점: ${sad}`));if(x.other)d.append(el('p','dim',tr`다르게 말한 후기도 ${x.other}개 있어요.`));d.append(b);
  }
  d.append(...C.map(p=>{const b=clue(p);b.onclick=()=>openPost(p.id);return b}));
  if(none.length)d.append(el('p','dim',tr`${none.join(', ')}: 이 동네에는 아직 없어요.`));
  return d;
}
// 카드 아래쪽: 결과에서 더한 조건 가운데 이 집이 맞는 것. 안 맞는 것은 카드 위의 '다른 점'에 나옴
function checkCard(li,o,T){
  const best=T.best.get(o);if(best?.length){const b=el('div','best');b.append(el('b','',tr('더 추천해요')),...best.map(t=>el('p','',t)));li.append(b)}
  if(!T.best.has(o))return;
  const v=voiceBox(o);if(v)li.append(v);
  const good=added().filter(([id,v])=>!VOICES[id]&&!wants.has(id)&&addOK(o,id,v));if(!good.length)return;
  const d=el('div','check'),p=el('p','yes');p.append(el('b','',tr('조건 충족')),' '+good.map(([id,v])=>addName(id,v)+(id==='safe'?` (${SECURE.filter(k=>yes(k,o)).map(k=>tr(YES[k][0])).join(', ')})`:SHOPS[id]?` (${tr`약 ${walkTo(o,id)}분`})`:'')).join(', '));
  d.append(p);li.append(d);
}
// ---- 첫 화면: 로그인 알림, 최근 검색. 내 정보를 묻는 칸은 내 정보 화면에만 있음 ----
const pickOne=(id,label,L,now,go)=>{const w=el('label','line'),s=el('select');w.append(el('b','',label),s);s.id=id;L.forEach(([v,n])=>{const o=el('option','',n);o.value=v;s.append(o)});s.value=now??'';const done=()=>w.classList.toggle('set',!!s.value);done();s.onchange=()=>{done();go(s.value)};return w}; // set: 고른 칸. 이름표 없이 고른 값만 보임
const uniOne=id=>pickOne(id,tr('대학교'),[['',tr('고르기')],...U.map(u=>[u.name,full(u)])],my.uni||'',v=>setMine('uni',v||undefined));
const GENDER=[['f','여성'],['m','남성'],['x','밝히지 않을래요']];
const genderOne=id=>pickOne(id,tr('성별'),[['',tr('고르기')],...GENDER.map(([v,n])=>[v,tr(n)])],my.gender,v=>setMine('gender',v||undefined));
// 화면 언어. 번역(lang/언어.js)이 없는 말은 흐리게 보이고 고를 수 없음. 번역을 넣고 list.js에 더하면 열림
const TONGUES=[['en','English'],['zh-Hans','中文'],['ko','한국어'],['vi','Tiếng Việt']];
const langOne=(id,go)=>{const w=pickOne(id,'언어 · Language',TONGUES.map(([l,n])=>[l,usable(l)?n:`${n} (${tr('준비 중')})`]),lang,go);[...w.querySelectorAll('option')].forEach(o=>{o.lang=o.value;o.disabled=!usable(o.value)});return w};
function myBox(){guestBox();window.postBox?.();hintBox();if(!$('#me').hidden)mePage()}
// 로그인하지 않았으면(닉네임만 정한 사람 포함) AI 검색은 로그인해야 한다고 알림
function guestBox(){
  const M=$('#mine'),on=signedIn();if(on===!M.children.length)return;
  M.className=on?'':'guest';if(on)return M.replaceChildren();
  const b=el('button','',tr('로그인'));b.type='button';b.onclick=()=>{askLogin(want.value,'',tr('로그인'));const A=$('#askLogin');A.classList.add('login1');A.addEventListener('close',()=>A.classList.remove('login1'),{once:true})};M.replaceChildren(b);
}
// 예문: 조건 두 개짜리 짧은 보기. 검색창 안에만 흐리게 보이고(tip), 그대로 적으면 바로 매물 3개가 나옴
// [숫자 조건, 처음 값, 더할 조건, 문장]. 고른 대학과 성별에 맞는 매물이 3개가 안 되면 숫자를 조금씩 늘려 적음
const EG=[
  ['fee',40,()=>['bed',true],v=>tr`월세 ${won(v)} 이하, 침대 있는 방`],
  broker?['fee',35,()=>['move',today()],v=>`월세 ${won(v)} 이하, 바로 입주할 수 있는 방`]:['limit',30,()=>['move',today()],v=>tr`학교까지 ${v}분 이내, 바로 입주할 수 있는 방`],
  ['dep',300,()=>['kitchen',true],v=>tr`보증금 ${won(v)} 이하, 분리형 주방`]
],WIDER={fee:[0,5,10,15,20,30],limit:[0,15],dep:[0,200,700]};
function examples(){
  const was=picked;picked=U.find(u=>u.name===my.uni)||null;
  try{return EG.map(([k,v0,more,say])=>{
    const[id,x]=more(),L=(window.HOMES||[]).filter(o=>(window.sex==='f'||!o.has.includes('women'))&&(YES[id]?yes(id,o):VAL[id][1](o,x))),val=o=>k==='fee'?o.rent:k==='dep'?o.dep:tripTo(o)?.[0]??0;
    const v=v0+(WIDER[k].find(d=>L.filter(o=>val(o)<=v0+d).length>=3)??0);
    return{text:say(v),r:{ai:true,set:new Map([[id,x]]),del:new Set,hits:[],[k]:v,wants:[],unknown:[],skip:[]}};
  })}finally{picked=was}
}
// 홈에 먼저 보여 줄 방 세 개. 대학교를 골랐으면 걸어서 갈 수 있는 방 가운데서 고름. 예시 매물이면 예시라고 적음
function fewRooms(){
  const B=$('#few'),A=(window.HOMES||[]).filter(o=>!barred(o)&&(window.sex==='f'||!yes('women',o))),W=A.filter(o=>tripTo(o)?.[3]),L=A.length<3?[]:trio(W.length<3?A:W).L.slice(0,3),all=L.every(o=>!o.real);
  B.hidden=!L.length;B.querySelector('h3').textContent=all&&lang==='en'?'Example listings':tr(all?'예시 매물':'추천 매물');
  B.querySelector('ul').replaceChildren(...L.map(o=>{
    const li=el('li'),b=el('button'),t=tripTo(o);b.type='button';
    b.append(el('b','',lang==='vi'?`Thuê ${won(o.rent)}`:tr`월세 ${won(o.rent)}`),el('span','',`${!all&&!o.real?tr('예시')+' · ':''}${o.town.split(' ').pop()} · ${Math.round(o.area)}㎡`),el('small','',t?`${tr(t[1])} ${tr`${t[0]}분`}`:''));
    b.onclick=()=>openHome(o.id,'');li.append(b);return li}));
}
function recent(){
  const L=past(),R=$('#recent');R.replaceChildren();if(!L.length)return;
  R.append(el('b','',tr('최근 검색')),...L.slice(0,5).map(s=>{
    const d=el('div','one'),b=el('button'),x=chip('×',()=>{dropPast(s.q);if(session===s.q)session='';recent()}),t=aboutSeek(s);
    b.type='button';b.append(el('b','',s.q));if(t)b.append(el('small','',t));b.onclick=()=>openSeek(s);
    x.className='x';x.setAttribute('aria-label',tr`${s.q} 검색 기록 지우기`);d.append(b,x);return d}));
  if(seekFail)R.append(el('p','dim',tr('지금은 계정에 저장하지 못해서 이 브라우저에만 있어요.')));
}
// 최근 검색의 둘째 줄: 추천한 동네 | 추가 조건 | 날짜. 내 정보가 달라졌으면 다시 고를 것이므로 동네는 적지 않음
function aboutSeek(s){
  if(s.ans)return[tr('질문'),new Date(s.at).toDateString()===new Date().toDateString()?tr('오늘'):new Date(s.at).toLocaleDateString(lang,{month:'short',day:'numeric'})].join(' | ');
  if(!s.homes)return'';
  const T=s.mine===meKey()?[...new Set(s.homes.map(i=>HOMES.find(o=>o.id===i)?.town.split(' ').pop()).filter(Boolean))]:[],A=(s.adds||[]).filter(([id])=>ADD[id]||YES[id]||VAL[id]).map(([id,v])=>addName(id,v)),day=dayOf(s.at);
  const n=(s.turns||[]).filter(t=>t.ans).length;
  return[T.join(' · '),A.length&&tr`추가 조건: ${A.join(', ')}`,n&&tr`질문 ${n}개`,[tr('오늘'),tr('어제')].includes(day)?day:new Date(s.at).toLocaleDateString(lang,{month:'short',day:'numeric'})].filter(Boolean).join(' | ');
}
// ---- 프로필 화면(설정 포함) ----
// 로그인은 커뮤니티 화면(#town)의 것을 씀(fit.js의 account)
// 회원 가입하기, 로그인하기 단추 두 개. 누르면 하는 일은 welcome.js
function authRow(msg){
  const join=el('button','cta',tr('회원 가입하기')),login=el('button','cta line2',tr('로그인하기'));join.type=login.type='button';
  join.onclick=()=>openJoin();login.onclick=()=>goLogin(login,msg);return[join,login];
}
let accountJob=0,accountSaid='';
async function account(){
  const id=++accountJob,B=$('#account');if(!B)return;
  if(!B.children.length)B.append(el('p','dim',tr('로그인 상태를 확인하는 중이에요…')));
  const w=await inTown().catch(()=>{}),a=await w?.account?.().catch(()=>{});
  if(id!==accountJob||!B.isConnected||B.contains(document.activeElement)&&document.activeElement.matches('input'))return;
  if(!sameRole())return;
  if(!a||a.error)return B.replaceChildren(el('p','dim',tr('로그인 상태를 확인하지 못했어요. 아래 정보는 그대로 쓸 수 있어요.')));
  const msg=el('p','fine',accountSaid);msg.setAttribute('role','status');
  const L=[];
  if(a.on){
    const f=el('form','name'),i=el('input'),b=el('button','btn',tr('저장'));i.id='nick';i.value=a.name;i.maxLength=20;i.required=true;i.autocomplete='off';const lb=el('label','',tr('닉네임'));lb.htmlFor='nick';f.append(lb,i,b);
    f.onsubmit=async e=>{e.preventDefault();b.disabled=true;const r=await w.rename(i.value.trim()).catch(()=>'fail');b.disabled=false;msg.textContent=accountSaid=tr({ok:'닉네임을 바꿨어요.',taken:'다른 사람이 쓰는 닉네임이에요.',bad:'쓸 수 없는 닉네임이에요.'}[r]||'저장하지 못했어요. 잠시 뒤 다시 해 주세요.');account()};
    if(a.mail)L.push(el('p','',a.mail));L.push(f);
  }
  if(!a.on||a.guest)L.push(...authRow(msg)); // 로그인이 끊김
  else{const b=el('button','btn',tr('로그아웃'));b.type='button';b.onclick=async()=>{b.disabled=true;await Promise.race([syncSeeks(),new Promise(r=>setTimeout(r,4000))]);await w.logout().catch(()=>{});if(sameRole())mePage()};L.push(b);
    if(!broker){const k=el('a','agentin',tr('공인중개사·집주인으로 가입하기'));k.href='agent.html';L.push(k)}}
  if(a.on&&!a.guest){const b=el('button','leave',tr('회원탈퇴'));b.type='button';b.onclick=async()=>{
    if(!confirm(tr('탈퇴할까요?')+'\n\n'+tr('내 프로필, 메시지, 최근 검색이 지워지고 되돌릴 수 없어요.')+(broker?' 올린 매물과 가입 서류도 지워져요.':'')+'\n\n'+tr("커뮤니티 글과 댓글, 글에 붙인 사진은 이름만 '탈퇴한 사용자'로 바뀌어 남아요. 탈퇴한 뒤에는 지울 수 없으니 지우고 싶은 글은 먼저 지워 주세요.")))return;
    b.disabled=true;msg.textContent=tr('탈퇴하는 중이에요. 화면을 닫지 마세요.');
    turning=true; // 로그아웃되는 순간 화면이 먼저 새로고침되지 않게(index.html의 sameRole)
    try{await w.leave()}catch(e){console.error(e);turning=false;b.disabled=false;msg.textContent=tr('탈퇴를 끝내지 못했어요. 회원탈퇴를 다시 눌러 주세요.');return}
    await Promise.race([window.forgetHomes?.(),new Promise(r=>setTimeout(r,8000))]);
    // 이 브라우저에 적어 둔 것도 언어만 두고 지운 뒤 첫 화면으로
    try{const l=localStorage['gj-lang'];localStorage.clear();sessionStorage.clear();if(l)localStorage['gj-lang']=l}catch{}
    location.replace('./');
  };L.push(b)}
  if(a.hidden){const b=el('button','btn',tr`숨긴 글 ${a.hidden}개 다시 보기`);b.type='button';b.onclick=async()=>{b.disabled=true;accountSaid=await w.unhide().then(()=>'',()=>tr('저장하지 못했어요. 잠시 뒤 다시 해 주세요.'));account()};L.push(b)}
  B.replaceChildren(...L,msg);$('#privacy').textContent=a.note;
}
window.accountChanged=()=>{if(!sameRole())return;guestBox();seekOwnerChanged();window.ownerChanged?.();if(!$('#me').hidden)!$('#account')===signedIn()?mePage():account()};
addEventListener('storage',e=>{if((!e.key||e.key.startsWith('sb-')||e.key==='gj-agent')&&sameRole())guestBox();if(!e.key||e.key==='gj-mine')window.postBox?.()});
function mePage(){
  if(!signedIn()){ // 로그인하지 않았으면 가입, 로그인과 내 정보 세 가지만
    const M=$('#me'),box=el('div','wrap'),two=el('div','auth'),L=el('div','lines'),msg=el('p','fine'),f=document.activeElement?.id;msg.setAttribute('role','status');
    two.append(...authRow(msg),msg);L.append(uniOne('uni'),genderOne('gender'),langOne('lang',setLang));box.append(L,two);M.replaceChildren(box);if(f)document.getElementById(f)?.focus();return;
  }
  const M=$('#me'),old=$('#account'),box=el('div','wrap'),sec=(t,d,...k)=>{const s=el('section');s.append(el('h2','',t));if(d)s.append(el('p','dim',d));const l=el('div','lines');l.append(...k);s.append(l);return s};
  const acc=el('section');acc.append(el('h2','',tr('내 계정')));const A=old||el('div');A.id='account';acc.append(A);const N=$('#privacy')||el('p','fine');N.id='privacy';
  const at=M.scrollTop,f=document.activeElement?.id;
  const list=(h,n)=>{const a=el('a','line');a.href='#'+h;a.append(el('b','',tr(n)),el('span','','›'));return a};
  const deal=(h,n)=>{const a=list('',n);a.href=h;return a};
  const rooms=list('homes','찜한 매물');rooms.lastChild.textContent=(window.favCount?.()||'')+' ›';
  box.append(acc,
    // 공인중개사와 집주인은 방을 찾지 않으므로 찜과 알림 대신 매물 관리
    broker?sec('매물','',deal('agent.html','내가 올린 매물 수정'),deal('agent.html#new','매물 등록')):sec(tr('매물'),'',rooms,list('homealert','매물 알림 설정')),
    sec(tr('커뮤니티'),'',list('card','내 프로필 보기·꾸미기'),list('saved','내 활동'),list('follows','팔로잉·팔로워')),
    ...(broker?[]:[sec(tr('내 정보'),'',uniOne('uni'),genderOne('gender')),
    sec(tr('설정'),'',langOne('lang',setLang))]),
    N,el('p','fine',broker?'검색할 때 적은 말과 커뮤니티에 쓴 내 글은 번역, 조건 읽기, 질문에 답하기를 위해 Google Gemini로 보내요. 자료에 없는 바람은 커뮤니티의 AI에도 보내서 글을 찾아요.':tr('내 정보는 이 브라우저에만 저장돼요. 검색할 때 적은 말과 커뮤니티에 쓴 내 글은 번역, 조건 읽기, 질문에 답하기를 위해 Google Gemini로 보내요. 로그인했으면 자료에 없는 바람은 커뮤니티의 AI에도 보내서 글을 찾아요.')),
    el('p','fine',tr('최근 검색은 로그인했으면 내 계정에 저장돼서 나만 볼 수 있고, 로그인하지 않았으면 이 브라우저에만 저장돼요.')));
  if(lang!=='ko')box.append(el('p','fine',tr('AI가 번역한 화면이에요. 계약하기 전에는 한국어 원문을 확인하세요.')));
  const law=el('a','fine',tr('개인정보처리방침'));law.href=`privacy.html?lang=${lang}`;law.target='_blank';box.append(law);
  M.replaceChildren(box);M.scrollTop=at;if(f)document.getElementById(f)?.focus();
  account();
}
// ---- 시작 ----
const hintBox=()=>{const x=tip();want.readOnly=noUni()&&!onStart();want.placeholder=noUni()?onStart()?tr`예: ${tr`월세 ${won(40)} 이하, 침대 있는 방`}`:tr('먼저 대학교를 골라 주세요'):onStart()?tr`예: ${x}`:onlyAns()?tr('방 조건이나 질문을 적어 주세요'):fits(tr`조건 더하기 (예: ${x})`)||tr`예: ${x}`;ghost()};
window.seekState=()=>({owner:seekOwner,session,query,missed,byAI,told,wants:[...wants],feels:[...feels],sought:!!window.sought,adds:added(),tale,ans,turns,post:window.postsNow?.()});
addEventListener('hashchange',()=>{hintBox();accountSaid='';if(document.body.dataset.page==='start'){want.value=held;held='';myBox();recent();fewRooms();pullSeeks()}else if(document.body.dataset.page==='map')want.value=''});
MINE.gender(my.gender);
if(kept?.seek&&(!kept.seek.owner||kept.seek.owner===seekOwner)){const k=kept.seek;query=k.query;unpack(k);told=answerIn(k.told);window.sought=k.sought;ans=k.ans||null;session=k.session||'';turns=k.turns||[];want.value=''}
else baseline();
myBox();recent();fewRooms();hintBox();refresh();dock();
if(document.body.dataset.page==='me')mePage();
