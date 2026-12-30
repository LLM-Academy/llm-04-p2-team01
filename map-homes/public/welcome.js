// 처음 시작: 로그인 화면 → 내 정보(언어, 대학교, 성별) 고르기 → 홈 안내 세 장. 로그인하지 않아도 똑같이 거침
// 어디까지 했는지는 이 브라우저에만 적음(gj-start): 없음=로그인 화면, uni=내 정보, guide=안내, done=끝
{
const KEY='gj-start';
let step='';try{step=localStorage[KEY]||''}catch{}
const go=s=>{step=s;try{localStorage[KEY]=s}catch{}draw()};
const button=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const line=(d)=>`<svg class="ln" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const W=el('dialog');W.id='welcome';document.body.append(W);
// 로그인과 내 정보 화면은 Esc로 닫히지 않음. 안내에서 Esc는 건너뛰기
let closing=false;
W.oncancel=e=>{e.preventDefault();if(step==='guide')go('done')};
W.onclose=()=>{if(!closing&&step!=='done')step==='guide'?go('done'):W.showModal()};
// 휴대폰의 뒤로 가기로도 로그인과 내 정보 화면은 닫히지 않음(사이트를 나감)
const shut=()=>{closing=true;W.close();closing=false};

// 구글 로그인. 로그인하는 코드는 커뮤니티 화면(fit.js)에 있음. 돌아올 화면은 지금 보던 화면
function google(msg){
  const b=button('cta google2','',async()=>{
    b.disabled=true;msg.textContent=tr('로그인 창을 여는 중이에요…');
    const w=await inAuth().catch(()=>{});
    if(await w?.login?.(location.hash.slice(1)).catch(()=>false))return;
    b.disabled=false;msg.textContent=tr('로그인 창을 열지 못했어요. 잠시 뒤 다시 해 주세요.');
  });
  b.innerHTML=`<i>${G}</i>`;b.append(tr('Google로 로그인'));
  // 구글 화면에서 뒤로 가기로 돌아왔을 때
  addEventListener('pageshow',e=>{if(e.persisted){b.disabled=false;msg.textContent=''}});
  return b;
}
// 내 정보를 이미 골라 두었으면 바로 안내로
const after=()=>my.uni&&my.gender?'guide':'uni';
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
  const g=google(msg),look=button('cta line2',tr('로그인 없이 둘러보기'),()=>go(after()));
  box.append(el('h2','',tr('광주에서 살 방, 내 말로 찾으세요')),el('p','dim',tr('유학생을 위한 동네 추천, 지도, 커뮤니티')),g,or,look,msg);
  W.replaceChildren(langMenu(),box);
  return{g,look,msg};
}
// ---- 2. 내 정보: 언어, 대학교, 성별 ----
function uni(){
  const f=el('form','in unis'),foot=el('div','foot'),next=el('button','cta',tr('다음')),ready=()=>{next.disabled=!(my.uni&&my.gender)};
  // 하나만 고르는 칸. 고르는 대로 적어 두므로 언어를 바꿔 화면을 새로 불러와도 남음
  const pick=(id,cls,title,L,now,go)=>{
    const box=el('div',cls),h=el('h3','',title);h.id='w-'+id;box.setAttribute('role','radiogroup');box.setAttribute('aria-labelledby',h.id);
    box.append(...L.map(([v,n,code])=>{const l=el('label'),r=el('input');r.type='radio';r.name=id;r.value=v;r.checked=v===now;r.onchange=()=>go(v);if(code)l.lang=code;l.append(r,el('span','',n));return l}));
    return[h,box];
  };
  const tongues=pick('lang','seg','Language',[['ko','한국어','ko'],...(window.LANGS||[]).map(([k,n])=>[k,n,k])],lang,v=>{try{localStorage['gj-lang']=v}catch{}reopen()});
  // 언어는 고르면 화면을 새로 불러오므로, 화살표로는 옮겨 가기만 하고 스페이스로 고름
  tongues[1].onkeydown=e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();const L=[...tongues[1].querySelectorAll('input')];L[(L.indexOf(e.target)+d+L.length)%L.length].focus()};
  const h=el('h2','',tr('내 정보를 골라 주세요'));h.id='wh';
  foot.append(button('later',tr('나중에'),()=>go('guide')),next);
  f.onsubmit=e=>{e.preventDefault();if(!next.disabled)go('guide')};
  f.append(h,el('p','dim',tr('학교와 성별에 맞는 방을 찾아 드려요. 이 브라우저에만 저장되고, 나중에 바꿀 수 있어요.')),
    ...tongues,
    ...pick('uni','list',tr('대학교'),U.map(u=>[u.name,full(u)]),my.uni,v=>{setMine('uni',v);ready()}),
    ...pick('gender','seg',tr('성별'),GENDER.map(([v,n])=>[v,tr(n)]),my.gender,v=>{setMine('gender',v);ready()}),foot);
  ready();W.replaceChildren(f);f.querySelector('.list :checked')?.scrollIntoView({block:'nearest'});
}
// ---- 3. 안내: 홈의 실제 버튼을 하나씩 가리킴 ----
const TIPS=[
  [()=>$('#want'),()=>tr(noUni()?'여기를 눌러 대학교부터 정하세요':'여기에 문장으로 적으세요'),tr('원하는 조건을 문장으로 적으면 AI가 읽고 맞는 매물을 보여 드려요.')],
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
  if(step==='uni')uni();else if(step==='guide'){at=0;guide()}else{now=login();W.querySelector('h2').id='wh'}
  // 창을 열 때 맨 앞 버튼에 테두리가 생기지 않게
  if(step!=='guide'){W.tabIndex=-1;W.focus({preventScroll:true})}
  return now;
}
// 구글 로그인에서 돌아왔으면 커뮤니티 화면을 뒤에서 열어 로그인을 마침
const back=()=>{try{return /[?&#](code|error)=/.test(sessionStorage.town||'')}catch{return false}};
async function finish(){
  const now=step?null:draw();
  if(now){now.g.disabled=now.look.disabled=true;now.msg.textContent=tr('로그인하는 중이에요…')}
  // 글 목록이 늦거나 못 와도 로그인만 되면 넘어감. 로그인하지 않은 것이 확실하거나 20초가 지나면 실패
  let a;inTown().then(w=>w?.account()).then(v=>{a=v},()=>{});
  for(let i=0;i<200&&!signedIn()&&!(a&&!a.error);i++)await new Promise(r=>setTimeout(r,100));
  window.accountChanged?.();
  if(signedIn())entered();
  else if(now&&!step){now.g.disabled=now.look.disabled=false;now.msg.textContent=tr('로그인하지 못했어요. 다시 해 주세요.')}
}

// 로그인이 늦게 끝나거나 다른 탭에서 로그인해도 로그인 화면에서 넘어감
const entered=()=>{if(!step&&W.open&&signedIn())go(after())};
const changed=window.accountChanged;window.accountChanged=()=>{changed();entered()};
addEventListener('storage',e=>{if(!e.key||e.key.startsWith('sb-'))entered()});

const home=document.body.dataset.page==='start';
if(back())finish();
else if(home&&!step&&signedIn())go(after());
else if(home&&step!=='done')draw();
document.documentElement.classList.remove('wait');
}
