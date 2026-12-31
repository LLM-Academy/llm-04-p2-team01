// 회원 가입: 역할 고르기 → 동의서(privacy.js) → 구글 계정 연결 → 정보 입력(유학생은 여기, 공인중개사와 집주인은 agent.html). 로그인은 묻지 않고 바로 구글로 감
// 처음 시작: 첫 화면(회원 가입, 로그인, 둘러보기) → 홈 안내 세 장. 정보 입력은 회원 가입을 마친 바로 뒤에만 나옴. 그리고 로그인하지 않고 AI 검색을 할 때 뜨는 창
// 어디까지 했는지는 이 브라우저에만 적음(gj-start): 없음=첫 화면, guide=안내, done=끝
{
const KEY='gj-start';
let step='';try{step=localStorage[KEY]||''}catch{}
if(step==='who'||step==='uni')step=''; // 예전에 적어 둔 역할 고르기와 정보 입력 단계. 다시 들어왔을 때 첫 화면이 되지 않게 함
let joining=null; // 역할을 고르는 화면이 열려 있으면 {done: 고른 역할을 받을 곳(이미 구글로 로그인했을 때만)}
const go=s=>{step=s;try{localStorage[KEY]=s==='uni'?'':s}catch{}draw()};
const button=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const line=(d)=>`<svg class="ln" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const W=el('dialog');W.id='welcome';document.body.append(W);
// 로그인과 대학교 화면은 Esc로 닫히지 않음. 안내에서 Esc는 건너뛰기
let closing=false;
W.oncancel=e=>{e.preventDefault();if(joining)leaveJoin();else if(step==='guide')go('done')};
W.onclose=()=>{if(closing){closing=false;return}if(joining)leaveJoin();else if(step!=='done')step==='guide'?go('done'):W.showModal()};
// 휴대폰의 뒤로 가기로도 로그인과 대학교 화면은 닫히지 않음(사이트를 나감)
const shut=()=>{closing=true;W.close()};

// 가입하려는 역할(user, agent, owner). 비우면 가입이 아니라 로그인. 구글에 다녀와도 남게 적어 둠
const role=()=>{try{return sessionStorage['gj-as']||''}catch{return''}};
window.joinAs=v=>{try{if(v)sessionStorage['gj-as']=v;else['gj-as','gj-agreed','gj-agreed-as'].forEach(k=>sessionStorage.removeItem(k))}catch{}};
// 구글 창을 엶. 로그인하는 코드는 커뮤니티 화면(fit.js)에 있음. back: 돌아올 화면(agent=매물 화면)
async function google(b,msg,back=location.hash.slice(1)){
  b.disabled=true;msg.textContent=tr('로그인 창을 여는 중입니다…');
  // 구글 화면에서 뒤로 가기로 돌아왔을 때
  addEventListener('pageshow',e=>{if(e.persisted){b.disabled=false;msg.textContent=''}});
  const w=await inAuth().catch(()=>{});if(await w?.login?.(back).catch(()=>false)===true)return;
  b.disabled=false;msg.textContent=tr('로그인 창을 열지 못했습니다. 잠시 뒤 다시 해 주세요.');
}
window.goLogin=(b,msg)=>{joinAs('');return google(b,msg)};
const status=()=>{const p=el('p','say2');p.setAttribute('role','status');return p};

// ---- 1. 로그인 화면 ----
function langMenu(){
  const box=el('div','langs'),b=button('','',()=>open(m.hidden)),m=el('div');
  b.innerHTML=line('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>')+'<span lang="en">Language</span>'+line('<path d="m7 10 5 5 5-5"/>');
  b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded',false);b.setAttribute('aria-controls','langs');
  m.id='langs';m.hidden=true;m.setAttribute('role','menu');m.setAttribute('aria-label','Language');
  m.append(...[['ko','한국어'],...(window.LANGS||[])].map(([k,n])=>{
    const o=button('',n,()=>{if(k===lang)return open(false);try{localStorage['gj-lang']=k}catch{}reopen()});
    o.lang=k;o.setAttribute('role','menuitemradio');o.setAttribute('aria-checked',k===lang);if(k===lang)o.insertAdjacentHTML('beforeend',line('<path d="m5 12.5 4.5 4.5L19 7.5"/>'));return o}));
  const open=on=>{if(m.hidden===!on)return;m.hidden=!on;b.setAttribute('aria-expanded',on);(on?m.querySelector('[aria-checked=true]')||m.firstChild:b).focus({preventScroll:true})};
  box.onkeydown=e=>{
    if(m.hidden)return;
    if(e.key==='Escape'||e.key==='Tab'){if(e.key==='Escape')e.preventDefault();return open(false)}
    const L=[...m.children],i=L.indexOf(document.activeElement),n={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:L.length-1}[e.key];
    if(n!==undefined){e.preventDefault();L[(n+L.length)%L.length].focus()}
  };
  W.onclick=e=>{if(!m.hidden&&!box.contains(e.target))open(false)};
  box.append(b,m);return box;
}
function login(){
  const msg=status(),box=el('div','in'),or=el('div','or',tr('또는'));
  const look=button('later look',tr('로그인 없이 둘러보기'),()=>go('guide')),two=authRow(msg);
  box.append(el('h2','',tr('광주에서 살 방, 내 말로 찾으세요')),el('p','dim',tr('유학생을 위한 동네 추천, 지도, 커뮤니티')),...two,look,msg);
  W.replaceChildren(langMenu(),box);
  return{busy:(on,text='')=>{[...two,look].forEach(b=>{b.disabled=on});msg.textContent=text}};
}
// ---- 2. 회원 가입: 역할을 고르면 동의서를 보여 주고, 동의하면 구글 계정을 연결함 ----
function roles(){
  const box=el('div','in'),h=el('h2','',tr('누구로 가입하십니까?')),msg=status();h.id='wh';
  const pick=(name,text,kind)=>{
    const b=button('pick','',async()=>{
      if(!await agree(kind))return;
      joinAs(kind);
      if(joining?.done){const{done}=joining;joining=null;draw();return done(true)}
      // 가입한 계정이라는 것은 돌아온 뒤 arrive가 이어 받음
      google(b,msg,kind==='user'?undefined:'agent');
    });
    b.append(el('b','',tr(name)),el('span','dim',tr(text)));return b};
  const said=joining.done&&el('p','dim',tr('아직 가입하지 않은 계정입니다. 가입을 먼저 해 주세요.'));
  box.append(button('later back',tr('‹ 뒤로'),leaveJoin),h,...said?[said]:[],pick('유학생','방을 찾고 커뮤니티를 이용합니다.','user'),pick('공인중개사','사업자등록증으로 가입하고 매물을 올립니다.','agent'),pick('집주인','등기 서류로 가입하고 내 방을 직접 올립니다.','owner'),msg);
  W.replaceChildren(box);
}
function leaveJoin(){const d=joining?.done;joining=null;draw();d?.(false)}
window.openJoin=()=>{joining={};draw()};
// 가입하지 않고 로그인한 사람(privacy.js의 keepAgree가 부름). 이미 구글로 로그인했으므로 역할과 동의만 받음
window.newcomer=()=>new Promise(done=>{joining={done};draw()});
// 가입하고 구글에서 돌아왔을 때 정보 입력으로 이어 감. 이어 갔으면 true
window.arrive=()=>{
  const r=role();if(!r||broker)return false;
  if(r!=='user'){location.href='agent.html';return true}
  joinAs('');skip=step==='done'||!onHome();go('uni');return true;
};
// ---- 3. 정보 입력: 대학교, 성별, 나라. 프로필에서 바꿀 수 있음 ----
const onHome=()=>document.body.dataset.page==='start',onto=()=>{skip=!onHome();go(skip?'done':'guide')};
let skip=false; // 안내를 이미 봤거나 홈이 아니면 보여 주지 않음
function uni(){
  const f=el('form','in info'),L=el('div','lines'),foot=el('div','foot'),next=el('button','cta',tr('다음')),now={uni:my.uni||'',gender:my.gender||'',nation:nation?.id||''},after=()=>go(skip?'done':'guide');
  const one=(k,label,O)=>{const w=pickOne('w'+k,label,[['',tr('고르기')],...O],now[k],v=>{now[k]=v;next.disabled=!now.uni});return w};
  const N=one('nation','나라 · Country',NATIONS.map(n=>[n.id,n.own]));NATIONS.forEach((n,i)=>{const o=N.querySelector('select').options[i+1];o.disabled=!usable(n.lang);if(o.disabled)o.textContent+=` (${tr('준비 중')})`});
  L.append(one('uni',tr('대학교'),U.map(u=>[u.name,full(u)])),one('gender',tr('성별'),GENDER.map(([v,n])=>[v,tr(n)])),N);
  next.disabled=!now.uni;foot.append(button('later',tr('나중에'),after),next);
  f.onsubmit=e=>{
    e.preventDefault();if(!now.uni)return;setMine('uni',now.uni);setMine('gender',now.gender||undefined);
    const n=NATIONS.find(n=>n.id===now.nation);after();if(n&&n!==nation)setNation(n,true); // 언어가 달라지면 화면을 다시 엶
  };
  const h=el('h2','',tr('내 정보를 입력해 주세요'));h.id='wh';
  f.append(h,el('p','dim',tr('학교까지 걸리는 시간으로 방을 찾아 드립니다. 이 브라우저에만 저장되고, 나중에 바꿀 수 있습니다.')),L,foot);
  W.replaceChildren(f);
}
// ---- 4. 안내: 홈의 실제 버튼을 하나씩 가리킴 ----
const TIPS=[
  [()=>$('#want'),()=>tr(noUni()?'여기를 눌러 대학교부터 정하세요':signedIn()?'여기에 문장으로 적으세요':'로그인하면 여기에 문장으로 적어서 찾습니다'),tr('원하는 조건을 문장으로 적으면 AI가 읽고 맞는 매물을 보여 드립니다.')],
  [()=>$('#dock').children[1],()=>tr('지도는 여기 있습니다'),tr('학교까지 걸리는 시간과 고향 음식점, 식료품점을 확인할 수 있습니다.')],
  [()=>$('#dock').children[2],()=>tr('커뮤니티는 여기 있습니다'),tr('다른 언어로 쓴 글도 번역해서 보여 드립니다.')]
];
let at=0;
function guide(){
  const [,head,text]=TIPS[at],tip=el('div','tip');let next0;const h=el('h2','',head()),last=at===TIPS.length-1,foot=el('div','foot'),r=el('div');h.id='wh';next0=el('p','dim',text);next0.id='wp';
  const next=button('cta',tr(last?'알겠습니다':'다음'),()=>{if(last)return go('done');at++;guide()});
  if(!last)r.append(button('later',tr('건너뛰기'),()=>go('done')));r.append(next);
  foot.append(el('span','dim',`${at+1} / ${TIPS.length}`),r);next.setAttribute('aria-describedby','wh wp');tip.append(h,next0,foot);
  W.replaceChildren(W.querySelector('.hole')||el('div','hole'),tip);place();next.focus({preventScroll:true});
}
// 밝은 구멍과 설명 상자를 가리키는 곳에 맞춤
function place(){
  if(step!=='guide'||!W.open)return;
  $('#find').scrollTop=0;
  const r=TIPS[at][0]().getBoundingClientRect(),g=at?-2:4,o=W.querySelector('.hole').style,t=W.querySelector('.tip').style,px=n=>n+'px';
  Object.assign(o,{left:px(r.left-g),top:px(r.top-g),width:px(r.width+2*g),height:px(r.height+2*g),borderRadius:px(at?14:26)});
  // 화면이 낮으면 설명 상자를 위로 당겨 버튼이 잘리지 않게 함
  const T=W.querySelector('.tip'),low=y=>Math.max(8,Math.min(y,innerHeight-T.offsetHeight-12));
  t.cssText=`width:${at?360:Math.min(r.width,400)}px`;
  t.cssText=!at?`left:${r.left}px;top:${low(r.bottom+16)}px;width:${Math.min(r.width,400)}px`
    :small.matches?`left:16px;right:16px;bottom:${innerHeight-r.top+10}px`
    :`left:${r.right+14}px;top:${low(r.top)}px;width:360px`;
}
addEventListener('resize',place);document.fonts?.ready.then(place);

// wait: 로그인을 마치는 동안. 이때가 아니면 첫 화면은 홈에서만 띄움
function draw(wait){
  document.documentElement.classList.remove('wait');
  if(!joining&&(step==='done'||!step&&!wait&&!onHome())){if(W.open)shut();return}
  W.className=joining?'who':step||'login';W.removeAttribute('aria-label');W.setAttribute('aria-labelledby','wh');
  let now;
  W.setAttribute('closedby',joining||step==='guide'?'closerequest':'none');
  if(!W.open)W.showModal();
  if(joining)roles();else if(step==='uni')uni();else if(step==='guide'){at=0;guide()}else{now=login();W.querySelector('h2').id='wh'}
  // 창을 열 때 맨 앞 버튼에 테두리가 생기지 않게
  if(joining||step!=='guide'){W.tabIndex=-1;W.focus({preventScroll:true})}
  return now;
}
// 어떤 계정인지, 동의했는지 확인이 끝날 때까지 기다림. 공인중개사에게 대학교를 묻지 않게 함(오래 걸리면 4초까지만). 동의하지 않아 로그아웃됐으면 false
const known=async()=>{
  await Promise.race([inTown().then(w=>w?.account()).catch(()=>{}),new Promise(r=>setTimeout(r,4000))]);
  return await inAuth().then(w=>w?.settled?.()).catch(()=>true)!==false;
};
// 로그인한 다음 화면
let asking=false;
async function onward(){
  if(asking||joining)return;asking=true;
  draw(true)?.busy(true,tr('로그인하는 중입니다…'));
  const ok=await known();asking=false;if(!sameRole())return;
  if(!ok||!signedIn())return stay('');
  if(!arrive()&&!step)onto();
}
// 구글 로그인에서 돌아왔으면 커뮤니티 화면을 뒤에서 열어 로그인을 마침
const back=()=>{try{return /[?&#](code|error)=/.test(sessionStorage.town||'')}catch{return false}};
async function finish(tried){
  asking=true;const now=step?null:draw(true);now?.busy(true,tr('로그인하는 중입니다…'));
  // 글 목록이 늦거나 못 와도 로그인만 되면 넘어감. 로그인하지 않은 것이 확실하거나 20초가 지나면 실패
  let a;inTown().then(w=>w?.account()).then(v=>{a=v},()=>{});
  for(let i=0;i<200&&!signedIn()&&!(a&&!a.error);i++)await new Promise(r=>setTimeout(r,100));
  const on=signedIn(),ok=on&&await known();asking=false;
  window.accountChanged?.();if(!sameRole())return;
  if(ok&&signedIn()){if(!arrive()&&!step)onto();return}
  const said=on?'':tr('로그인하지 못했습니다. 다시 해 주세요.'); // 동의하지 않아 로그아웃된 것은 잘못이 아님
  if(tried!==null&&said)askLogin(tried,said);else stay(said);
}
// 로그인하지 못했을 때: 홈이면 첫 화면으로, 다른 화면이면 보던 화면으로
function stay(said){
  if(!step)draw()?.busy(false,said);
  if(said&&!onHome())askLogin('',said,tr('로그인하기'));
}

// 로그인이 늦게 끝나거나 다른 탭에서 로그인해도 로그인 화면에서 넘어감
const entered=()=>{if(!step&&W.open&&signedIn())onward()};
const changed=window.accountChanged;window.accountChanged=()=>{changed();entered()};
addEventListener('storage',e=>{if(!e.key||e.key.startsWith('sb-'))entered()});

// ---- 로그인하지 않고 AI 검색을 하면 뜨는 창 ----
const A=el('dialog');A.id='askLogin';document.body.append(A);A.setAttribute('aria-labelledby','ah');
A.onclick=e=>{if(e.target===A)A.close()};
// title: AI 검색이 아닌 일(실제 매물에 문의)로 로그인할 때의 제목. 이때는 조건 고르기를 권하지 않음
window.askLogin=(text,said='',title='')=>{
  const msg=status(),h=el('h2','',title||tr('AI로 찾으려면 로그인하세요')),two=authRow(msg),x=button('x','×',()=>A.close());h.id='ah';x.setAttribute('aria-label',tr('닫기'));msg.textContent=said;
  // 적던 말은 로그인하고 돌아왔을 때 다시 채움
  two.forEach((b,i)=>b.addEventListener('click',()=>{try{sessionStorage['gj-typed']=text}catch{}if(!i)A.close()}));
  if(title)A.replaceChildren(x,h,...two,msg);
  else A.replaceChildren(x,h,el('p','dim',tr('로그인하지 않아도 조건을 직접 골라서 찾을 수 있습니다.')),...two,button('later pickown',tr('조건 골라서 찾기'),()=>{
    A.close();if(noUni())return toMe(); // 대학교를 먼저 정해야 매물을 고를 수 있음
    if(onResults())return openBar(); // 보던 결과의 조건은 그대로 두고 더 고름
    // 화면이 바뀌면 조건 창이 닫히므로 바뀐 뒤에 엶
    if(location.hash!=='#list')addEventListener('hashchange',openBar,{once:true});
    seek('');if(location.hash==='#list'&&document.body.dataset.page==='map')openBar();
  }),msg);
  if(!A.open)A.showModal();
};

if(broker&&step!=='done'){step='done';try{localStorage[KEY]=step}catch{}}
let tried=null; // 로그인 창에서 구글로 갔다가 돌아왔으면 그때 적던 말
try{tried=sessionStorage.getItem('gj-typed');sessionStorage.removeItem('gj-typed');if(tried)want.value=tried}catch{}
const home=document.body.dataset.page==='start';
let wantJoin=false;try{wantJoin=!!sessionStorage.getItem('gj-join');sessionStorage.removeItem('gj-join')}catch{} // 매물 화면(agent.html)에서 회원 가입을 누르고 옴
if(role()!=='user'&&!back())joinAs(''); // 매물 화면에서 가입을 마치지 않고 돌아왔으면 다시 보내지 않음
if(back())finish(tried);
else if(signedIn()&&role()==='user')onward(); // 가입하고 돌아왔는데 정보 입력이 남음
else if(wantJoin&&!signedIn())openJoin();
else if(home&&!step&&signedIn())onward();
else if(home&&step!=='done')draw();
document.documentElement.classList.remove('wait');
}
