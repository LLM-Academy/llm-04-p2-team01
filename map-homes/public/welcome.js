// 처음 시작: 로그인 화면 → 유학생인지 공인중개사인지 집주인인지(구글로 로그인했을 때만) → 대학교 고르기 → 홈 안내 세 장. 그리고 로그인하지 않고 AI 검색을 할 때 뜨는 로그인 창
// 어디까지 했는지는 이 브라우저에만 적음(gj-start): 없음=로그인 화면, who=유학생·공인중개사·집주인, uni=대학교, guide=안내, done=끝
{
const KEY='gj-start';
let step='';try{step=localStorage[KEY]||''}catch{}
const go=s=>{step=s;try{localStorage[KEY]=s}catch{}draw()};
const button=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const line=(d)=>`<svg class="ln" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const W=el('dialog');W.id='welcome';document.body.append(W);
// 로그인과 대학교 화면은 Esc로 닫히지 않음. 안내에서 Esc는 건너뛰기
let closing=false;
W.oncancel=e=>{e.preventDefault();if(step==='guide')go('done')};
W.onclose=()=>{if(!closing&&step!=='done')step==='guide'?go('done'):W.showModal()};
// 휴대폰의 뒤로 가기로도 로그인과 대학교 화면은 닫히지 않음(사이트를 나감)
const shut=()=>{closing=true;W.close();closing=false};

// 구글 로그인. 로그인하는 코드는 커뮤니티 화면(fit.js)에 있음. 돌아올 화면은 지금 보던 화면
function google(msg){
  const b=button('cta google2','',async()=>{
    b.disabled=true;msg.textContent=tr('로그인 창을 여는 중이에요…');
    const w=await inAuth().catch(()=>{});
    const r=await w?.login?.(location.hash.slice(1)).catch(()=>false);if(r===true)return;
    b.disabled=false;msg.textContent=r==='no'?'':tr('로그인 창을 열지 못했어요. 잠시 뒤 다시 해 주세요.');
  });
  b.innerHTML=`<i>${G}</i>`;b.append(tr('Google로 로그인'));
  // 구글 화면에서 뒤로 가기로 돌아왔을 때
  addEventListener('pageshow',e=>{if(e.persisted){b.disabled=false;msg.textContent=''}});
  return b;
}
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
  const g=google(msg),look=button('cta line2',tr('로그인 없이 둘러보기'),()=>go(my.uni?'guide':'uni'));
  // 매물을 올리는 공인중개사와 집주인은 로그인과 가입을 agent.html에서 따로 함
  const deal=el('a','agentin',tr('공인중개사·집주인 로그인·가입'));deal.href='agent.html';
  box.append(el('h2','',tr('광주에서 살 방, 내 말로 찾으세요')),el('p','dim',tr('유학생을 위한 동네 추천, 지도, 커뮤니티')),g,or,look,deal,msg);
  W.replaceChildren(langMenu(),box);
  return{g,look,msg};
}
// ---- 2. 유학생인지 공인중개사인지 집주인인지. 이미 중개사나 집주인으로 가입한 계정에는 묻지 않음 ----
function role(){
  const box=el('div','in'),h=el('h2','',tr('어떻게 이용하세요?'));h.id='wh';
  const pick=(name,text,fn)=>{const b=button('pick','',fn);b.append(el('b','',tr(name)),el('span','dim',tr(text)));return b};
  // 가입을 마치지 않고 돌아오면 다시 물음
  box.append(h,pick('유학생이에요','방을 찾고 커뮤니티를 이용해요.',()=>go('uni')),pick('공인중개사예요','사업자등록증으로 가입하고 매물을 올려요.',()=>{location.href='agent.html#agent'}),pick('집주인이에요','등기 서류로 가입하고 내 방을 직접 올려요.',()=>{location.href='agent.html#owner'}));
  W.replaceChildren(box);
}
// ---- 3. 대학교 ----
function uni(){
  const f=el('form','in unis'),L=el('div','list'),foot=el('div','foot'),next=el('button','cta',tr('다음'));let v='';
  L.setAttribute('role','radiogroup');L.setAttribute('aria-labelledby','wh');
  L.append(...U.map(u=>{const l=el('label'),r=el('input');r.type='radio';r.name='uni';r.value=u.name;r.onchange=()=>{v=u.name;next.disabled=false};l.append(r,el('span','',full(u)));return l}));
  next.disabled=true;foot.append(button('later',tr('나중에'),()=>go('guide')),next);
  f.onsubmit=e=>{e.preventDefault();if(v){setMine('uni',v);go('guide')}};
  const h=el('h2','',tr('어느 대학교에 다녀요?'));h.id='wh';
  f.append(h,el('p','dim',tr('학교까지 걸리는 시간으로 방을 찾아 드려요. 이 브라우저에만 저장되고, 나중에 바꿀 수 있어요.')),L,foot);
  W.replaceChildren(f);
}
// ---- 4. 안내: 홈의 실제 버튼을 하나씩 가리킴 ----
const TIPS=[
  [()=>$('#want'),()=>tr(noUni()?'여기를 눌러 대학교부터 정하세요':signedIn()?'여기에 문장으로 적으세요':'로그인하면 여기에 문장으로 적어서 찾아요'),tr('원하는 조건을 문장으로 적으면 AI가 읽고 맞는 매물을 보여 드려요.')],
  [()=>$('#dock').children[1],()=>tr('지도는 여기 있어요'),tr('학교까지 걸리는 시간과 고향 음식점, 식료품점을 확인할 수 있어요.')],
  [()=>$('#dock').children[2],()=>tr('커뮤니티는 여기 있어요'),tr('다른 언어로 쓴 글도 번역해서 보여 드려요.')]
];
let at=0;
function guide(){
  const [,head,text]=TIPS[at],tip=el('div','tip');let next0;const h=el('h2','',head()),last=at===TIPS.length-1,foot=el('div','foot'),r=el('div');h.id='wh';next0=el('p','dim',text);next0.id='wp';
  const next=button('cta',tr(last?'알겠어요':'다음'),()=>{if(last)return go('done');at++;guide()});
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

function draw(){
  document.documentElement.classList.remove('wait');
  if(step==='done')return W.open&&shut();
  W.className=step||'login';W.removeAttribute('aria-label');W.setAttribute('aria-labelledby','wh');
  let now;
  W.setAttribute('closedby',step==='guide'?'closerequest':'none');
  if(!W.open)W.showModal();
  if(step==='who')role();else if(step==='uni')uni();else if(step==='guide'){at=0;guide()}else{now=login();W.querySelector('h2').id='wh'}
  // 창을 열 때 맨 앞 버튼에 테두리가 생기지 않게
  if(step!=='guide'){W.tabIndex=-1;W.focus({preventScroll:true})}
  return now;
}
// 로그인한 다음 화면. 이미 가입한 공인중개사에게는 묻지 않게, 어떤 계정인지 먼저 확인함(오래 걸리면 4초까지만)
let asking=false;
async function onward(){
  if(my.uni)return go('guide');
  if(asking)return;asking=true;
  const now=draw();now.g.disabled=now.look.disabled=true;now.msg.textContent=tr('로그인하는 중이에요…');
  await Promise.race([inTown().then(w=>w?.account()).catch(()=>{}),new Promise(r=>setTimeout(r,4000))]);
  asking=false;if(!sameRole()||step)return;
  signedIn()?go('who'):draw();
}
// 구글 로그인에서 돌아왔으면 커뮤니티 화면을 뒤에서 열어 로그인을 마침
const back=()=>{try{return /[?&#](code|error)=/.test(sessionStorage.town||'')}catch{return false}};
async function finish(tried){
  const now=step?null:draw();
  if(now){now.g.disabled=now.look.disabled=true;now.msg.textContent=tr('로그인하는 중이에요…')}
  // 글 목록이 늦거나 못 와도 로그인만 되면 넘어감. 로그인하지 않은 것이 확실하거나 20초가 지나면 실패
  let a;const seen=inTown().then(w=>w?.account()).then(v=>{a=v},()=>{});
  for(let i=0;i<200&&!signedIn()&&!(a&&!a.error);i++)await new Promise(r=>setTimeout(r,100));
  // 공인중개사 계정이면 대학교를 묻지 않게, 어떤 계정인지 조금 기다렸다가 넘어감
  if(signedIn())await Promise.race([seen,new Promise(r=>setTimeout(r,4000))]);
  window.accountChanged?.();if(!sameRole())return;
  if(signedIn())entered();
  else if(tried!==null)askLogin(tried,tr('로그인하지 못했어요. 다시 해 주세요.'));
  else if(now&&!step){now.g.disabled=now.look.disabled=false;now.msg.textContent=tr('로그인하지 못했어요. 다시 해 주세요.')}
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
  const msg=status(),h=el('h2','',title||tr('AI로 찾으려면 로그인하세요')),g=google(msg),x=button('x','×',()=>A.close());h.id='ah';x.setAttribute('aria-label',tr('닫기'));msg.textContent=said;
  // 적던 말은 로그인하고 돌아왔을 때 다시 채움
  g.addEventListener('click',()=>{try{sessionStorage['gj-typed']=text}catch{}});
  if(title)A.replaceChildren(x,h,g,msg);
  else A.replaceChildren(x,h,el('p','dim',tr('로그인하지 않아도 조건을 직접 골라서 찾을 수 있어요.')),g,button('cta line2',tr('조건 골라서 찾기'),()=>{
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
if(step==='who'&&!signedIn())step=''; // 고르기 전에 로그아웃했으면 로그인부터
if(back())finish(tried);
else if(home&&!step&&signedIn())onward();
else if(home&&step!=='done')draw();
document.documentElement.classList.remove('wait');
}
