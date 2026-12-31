// 공인중개사와 집주인의 로그인과 가입, 매물을 올리고 고치는 화면(agent.html). 중개사는 사업자등록증과 중개사무소 등록증, 집주인은 등기 서류를 냄
// 둘은 같은 표(agents)를 쓰고 role(agent, owner)로 나눔. 집주인은 확인받은 주소의 방만 올림
// 표와 권한은 supabase/agent.sql, supabase/owner.sql. 매물 칸은 예시 매물(data/homes.js)과 같아서 올리면 검색, 지도, 추천에 그대로 들어감
'use strict';
{
const db=supabase.createClient(SUPABASE.url,SUPABASE.key,{auth:{flowType:'pkce'}}),box=db.storage.from('photos'),docs=db.storage.from('agent-docs');
const app=document.querySelector('#app');
const el=(tag,p={},...kids)=>{const{data,...rest}=p,e=Object.assign(document.createElement(tag),rest);Object.assign(e.dataset,data);e.append(...kids.flat().filter(k=>k!==null&&k!==undefined&&k!==false&&k!==''));return e};
const button=(cls,text,fn)=>el('button',{type:'button',className:cls,textContent:text,onclick:fn});
const won=n=>Number(n).toLocaleString()+'만원',today=()=>new Date(Date.now()+324e5).toISOString().slice(0,10); // 한국 날짜
const status=()=>{const p=el('p',{className:'msg'});p.setAttribute('role','status');return p};
let me=null,mail='',user=null,agent=null,dirty=false;
// 가입할 역할. 로그인하고 돌아와도 남게 적어 둠
const goNew=location.hash==='#new'; // 프로필의 '매물 등록'으로 옴
let as='';try{if(/^#(agent|owner)$/.test(location.hash))sessionStorage['gj-as']=location.hash.slice(1);as=sessionStorage['gj-as']||''}catch{}
const setAs=v=>{as=v;try{sessionStorage['gj-as']=v}catch{}};
const mineOwn=()=>agent?.role==='owner';
addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()});
app.addEventListener('input',e=>e.target.removeAttribute('aria-invalid')); // 고친 칸의 빨간 테두리를 없앰
const page=(...k)=>{dirty=false;app.replaceChildren(...k.flat().filter(Boolean));scrollTo(0,0)};
// 내 매물에서 연 화면(매물 올리기, 엑셀, 정보 고치기). 브라우저의 뒤로 가기와 맨 위 단추로 내 매물로 돌아감. inner: 열려 있으면 나갈 때 묻는 말
const nav=document.querySelector('header a');let inner='';
const topTo=()=>{nav.href=agent?'./#me':'./';nav.textContent=inner?'‹ 내 매물':agent?'‹ 내 계정':'‹ 처음으로'};
const enter=(say='적은 내용을 버리고 나가시겠습니까?')=>{if(!inner)history.pushState({inner:1},'');inner=say;topTo()};
const leaveAs=say=>{if(app.hasAttribute('data-busy')||dirty&&!confirm(say))return false;dirty=false;home().catch(()=>location.reload());return true};
const leave=()=>leaveAs(inner);
nav.addEventListener('click',e=>{if(inner){e.preventDefault();leave()}});
addEventListener('popstate',()=>{if(!inner)return;const say=inner;inner='';if(!leaveAs(say)){history.pushState({inner:1},'');inner=say}});
const ask=async q=>{const{data,error}=await q;if(error)throw error;return data};
// 오류를 사람 말로
const why=e=>{const m=`${e?.code||''} ${e?.message||''}`;
  return /other home/.test(m)?'확인받은 집 주소의 방만 올릴 수 있습니다.':/42501|row-level/.test(m)?'권한이 없습니다. 로그인이 끊겼거나 승인이 아직입니다.':/23514/.test(m)?'적은 값 가운데 맞지 않는 것이 있습니다. 숫자와 글자 수를 확인해 주세요.':/23505/.test(m)?'이미 등록된 등록번호입니다.':/PGRST205|42P01/.test(m)?'아직 준비 중인 기능입니다. 운영자에게 알려 주세요.':'저장하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.'};

// ---- 고르는 값 ----
const KIND=[['house','단독·다가구 (원룸 건물)'],['villa','빌라 (연립·다세대)'],['officetel','오피스텔'],['apt','아파트']];
const FACE=[['S','남향'],['SE','남동향'],['SW','남서향'],['E','동향'],['W','서향'],['NE','북동향'],['NW','북서향'],['N','북향']];
const HEAT=[['gas','개별난방 (가스)'],['central','중앙난방'],['elec','전기난방']],BILL=[['water','수도'],['net','인터넷'],['gas','가스'],['elec','전기']];
const STAY=[1,2,3,6,12,24].map(n=>[String(n),`${n}개월`]);
const GOODS=[['bed','침대'],['desk','책상'],['closet','옷장'],['fridge','냉장고'],['washer','세탁기'],['aircon','에어컨'],['induction','인덕션'],['microwave','전자레인지']];
const HOUSE=[['elev','엘리베이터'],['cctv','CCTV'],['lock','공동현관 잠금'],['loft','복층'],['parking','세입자 주차 가능']],DEAL=[['two','2인 거주 가능'],['pet','반려동물 가능'],['women','여성 전용'],['nego','금액 조정 가능']];

// ---- 입력 칸 ----
// f: [이름, 칸, 도움말, 넓게]. 이름표와 도움말을 칸에 이어 줌
let no=0;
const field=(label,input,help,wide,unit)=>{const id='f'+ ++no;input.id=id;const l=el('label',{htmlFor:id,textContent:label});const h=help&&el('small',{id:id+'h',textContent:help});if(h)input.setAttribute('aria-describedby',id+'h');
  return el('div',{className:'f'+(wide?' wide':'')},el('span',{},l),unit?el('span',{className:'unit'},input,el('i',{textContent:unit})):input,h)};
const num=(name,min,max,v,step=1,required=true)=>el('input',{type:'number',inputMode:step<1?'decimal':'numeric',name,min,max,step,required,value:v??''});
const text=(name,v,max,more={})=>el('input',{type:'text',name,maxLength:max,value:v??'',...more});
const select=(name,L,v,required=true)=>{const s=el('select',{name,required},el('option',{value:'',textContent:required?'고르세요':'고르지 않음'}),L.map(([k,n])=>el('option',{value:k,textContent:n})));s.value=v===undefined||v===null?'':String(v);return s};
const picks=(legend,name,L,on)=>el('fieldset',{className:'wide'},el('legend',{textContent:legend}),el('div',{className:'picks'},L.map(([k,n])=>el('label',{},el('input',{type:'checkbox',name,value:k,checked:on.includes(k)}),el('span',{textContent:n})))));
const tick=(name,label,on,required=false)=>el('label',{className:'tick'},el('input',{type:'checkbox',name,checked:!!on,required}),el('span',{textContent:label}));
const OLD='지난 날짜는 입력할 수 없습니다. 오늘이나 그 뒤 날짜를 골라 주세요.';
// 빠진 칸을 알려 주고 그 자리로 감
function check(f,msg){
  const bad=[...f.elements].filter(e=>e.willValidate&&!e.checkValidity());
  [...f.elements].forEach(e=>e.removeAttribute('aria-invalid'));if(!bad.length)return true;
  bad.forEach(e=>e.setAttribute('aria-invalid',true));const n=bad[0].labels?.[0]?.textContent||'';
  msg.textContent=`${n.length>30?'확인란':`'${n}'`}을(를) 확인해 주세요.${bad.length>1?` 빠졌거나 잘못된 칸이 ${bad.length}개 있습니다.`:''} ${bad[0].validity.valueMissing?'':bad[0].type==='date'&&bad[0].validity.rangeUnderflow&&bad[0].name==='move'?OLD:bad[0].validationMessage}`;bad[0].focus();return false;
}

// ---- 1. 로그인 ----
function login(){
  const msg=status(),b=button('cta line','로그인하기',async()=>{
    try{['gj-as','gj-agreed','gj-agreed-as'].forEach(k=>sessionStorage.removeItem(k))}catch{}b.disabled=true;sessionStorage.townBack='agent'; // 로그인한 뒤 community/ 주소를 거쳐 이 화면으로 돌아옴(fit/fit.js)
    const{error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('community/',location.href).href,queryParams:{prompt:'select_account'}}});
    if(error){b.disabled=false;msg.textContent='로그인 창을 열지 못했습니다. 잠시 뒤 다시 해 주세요.'}
  });
  page(el('h2',{textContent:'외국인 유학생에게 매물을 보여 주세요'}),el('p',{textContent:'공인중개사와 집주인이 가입할 수 있습니다. 처음이면 회원 가입을 눌러 주세요. 공인중개사는 사업자등록증과 중개사무소 등록증, 집주인은 등기 서류를 내 주세요. 확인하고 나서 매물 올리기를 열어 드립니다. 돈은 받지 않습니다.'}),button('cta','회원 가입하기',()=>{try{sessionStorage['gj-join']=1}catch{}location.href='./'}),b,msg);
}

// ---- 2. 중개사 가입과 중개사무소 정보 ----
// 사업자등록번호의 마지막 숫자가 앞 숫자들과 맞는지(agent.sql의 biz_ok와 같음)
const bizOK=n=>/^\d{10}$/.test(n)&&(10-([...'137137135'].reduce((s,w,i)=>s+w*n[i],0)+Math.floor(n[8]*5/10))%10)%10===+n[9];
// 이 기기의 휴대폰 알림을 끔(alert.js의 endPush와 같음). 로그아웃한 뒤 앞 사람의 메시지로 알림이 오지 않게
const pushOff=async()=>{
  try{['gj-push','gj-push-kinds'].forEach(k=>localStorage.removeItem(k))}catch{}
  try{const s=await(await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();if(!s)return;
    await fetch('api/push',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({off:s.endpoint}),signal:AbortSignal.timeout(5000)}).catch(()=>{});await s.unsubscribe()}catch{}
};
// 문의 알림이 꺼져 있으면 내 매물 위에서 알려 줌. 켜는 곳은 사이트의 알림 설정(alert.js). 키를 넣기 전(PUSH_PUBLIC)이나 체험에서는 나오지 않음
const pushCard=()=>{
  if(!window.PUSH_PUBLIC||window.TRY)return null;
  try{if(localStorage['gj-push']==='1'&&Notification.permission==='granted'&&JSON.parse(localStorage['gj-push-kinds']).msg===me)return null}catch{}
  return el('div',{className:'card'},el('b',{textContent:'문의 알림이 꺼져 있습니다'}),el('p',{className:'dim',textContent:'켜 두면 유학생의 문의가 왔을 때 휴대폰으로 바로 알려 드립니다. 켜지 않으면 사이트를 열어야 문의를 볼 수 있습니다.'}),el('div',{className:'row'},button('btn','문의 알림 켜기',()=>{location.href='./#homealert'})));
};
const logout=async()=>{if(!window.TRY)await pushOff();await db.auth.signOut({scope:'local'});dirty=false;agent=me=null;login()};
// 가입 서류 칸(key: 표의 칸 이름). 사진은 줄이고 PDF는 그대로 올림. was: 전에 올린 파일, blob: 새로 고른 파일
function paper(name,key,help='사진이나 PDF.'){
  const was=agent?.[key],o={key,was,blob:null},msg=status(),pick=el('input',{type:'file',accept:'image/*,application/pdf'}),now=el('p',{className:'dim',textContent:was?'올린 파일이 있습니다. 바꿀 때만 다시 골라 주세요.':''});
  pick.setAttribute('aria-label',name+' 고르기');
  pick.onchange=async()=>{
    const f=pick.files[0];pick.value='';if(!f)return;msg.textContent='';
    const pdf=f.type==='application/pdf';if(pdf&&f.size>5242880)return void(msg.textContent='PDF는 5MB까지 올릴 수 있습니다.');
    try{o.blob=pdf?f:await shrink(f,[[2400,.85],[2000,.75],[1600,.7]]);dirty=true;now.textContent=`고른 파일: ${f.name}`}catch{msg.textContent='파일을 열지 못했습니다. JPG, PNG, PDF로 올려 주세요.'}
  };
  o.need=()=>{msg.textContent=name+'을 올려 주세요.';pick.focus()};
  o.node=el('div',{className:'f wide'},el('span',{textContent:name}),el('span',{className:'file'},el('span',{className:'btn',textContent:'파일 고르기'}),pick),now,el('small',{textContent:help+' 가입을 확인하는 데만 쓰고 사이트에 공개하지 않습니다.'}),msg);return o;
}
const joinRow=other=>el('div',{className:'row'},agent?button('btn','취소',leave):[button('btn',other==='owner'?'집주인으로 가입하기':'공인중개사로 가입하기',()=>{setAs(other);join()}),button('btn','로그아웃',logout)]);
// 서류를 올리고 가입 정보를 적음
async function register(row,papers,role){
  const sent=[];let saved=false;papers.forEach(p=>{row[p.key]=p.was});
  try{
    for(const p of papers)if(p.blob){const path=`${me}/${crypto.randomUUID()}.${p.blob.type==='application/pdf'?'pdf':'jpg'}`;await ask(docs.upload(path,p.blob,{contentType:p.blob.type}));sent.push(path);row[p.key]=path}
    if(!agent)await agreed(db,role);
    await ask(agent?db.from('agents').update(row).eq('id',me):db.from('agents').insert(role==='owner'?{...row,role}:row));saved=true;
    const old=papers.filter(p=>p.blob&&p.was).map(p=>p.was);if(old.length)await docs.remove(old).catch(()=>{});
  }catch(x){if(sent.length&&!saved)await docs.remove(sent).catch(()=>{});throw x}
  await load();
}
// 아직 가입하지 않은 사람: 고른 역할의 신청서. 고르지 않았으면 먼저 물음
function join(){
  if((agent?.role||as)==='owner')return owner();if(agent||as==='agent')return office();
  page(el('h2',{textContent:'어떻게 가입하십니까?'}),mail?el('p',{className:'dim',textContent:`가입할 구글 계정: ${mail}`}):null,button('cta','공인중개사로 가입하기',()=>{setAs('agent');join()}),button('cta line','집주인으로 가입하기',()=>{setAs('owner');join()}),el('div',{className:'row'},button('btn','로그아웃',logout)));
}
// 집주인 가입과 정보 고치기. 이름, 전화번호, 서류는 사이트에 나오지 않음
function owner(){
  const a=agent||{},msg=status(),P=place(agent&&{addr:a.addr}),papers=[paper('등기사항증명서 (등기부등본)','reg_doc','사진이나 PDF. 인터넷등기소에서 최근에 뗀 것으로, 주민등록번호 뒷자리는 가려 주세요.')],go=el('button',{className:'cta',textContent:agent?'저장':'집주인으로 가입 신청'});
  const f=el('form',{noValidate:true},el('section',{className:'grid'},
    field('소유자 이름',text('boss',a.boss,40,{required:true,minLength:2,autocomplete:'name'}),'등기에 적힌 이름 그대로',1),
    field('전화번호',text('tel',a.tel,14,{required:true,type:'tel',autocomplete:'tel',pattern:'0[0-9]{1,3}-?[0-9]{3,4}-?[0-9]{4}',placeholder:'예: 010-1234-5678'}),'본인인지 확인할 때만 씁니다.',1),
    P.node,papers[0].node),
    el('p',{className:'dim',textContent:'이름과 전화번호는 사이트에 공개하지 않습니다. 유학생의 문의는 메시지로 옵니다. 이 주소의 방만 올릴 수 있습니다.'+(agent?.approved?' 전화번호가 아닌 것을 바꾸면 다시 확인받는 동안 매물이 사이트에서 빠집니다.':'')}),
    agent||agreedAs()==='owner'?null:el('div',{className:'card'},...agreeText('owner'),tick('agreed','[필수] 개인정보 수집·이용에 동의합니다.',false,true)),agent?null:tick('sure','이 집의 소유자이고, 적은 정보가 등기와 같습니다.',false,true),go,joinRow('agent'),msg);
  f.oninput=()=>{dirty=true};
  f.onsubmit=async e=>{
    e.preventDefault();f.querySelectorAll('input[type=text],input[type=tel]').forEach(i=>i.value=i.value.trim());msg.textContent='';if(!check(f,msg))return;if(!P.spot)return P.need();const lack=papers.find(p=>!p.blob&&!p.was);if(lack)return lack.need();
    go.disabled=true;try{await register({boss:f.elements.boss.value,tel:f.elements.tel.value,addr:P.spot.addr},papers,'owner')}catch(x){msg.textContent=why(x);go.disabled=false}
  };
  page(el('h2',{textContent:agent?'집주인 정보':'집주인 가입'}),agent||!mail?null:el('p',{className:'dim',textContent:`가입할 구글 계정: ${mail}`}),f);
}
function office(){
  const a=agent||{},msg=status(),papers=[paper('사업자등록증','biz_doc'),paper('중개사무소 등록증','reg_doc')],biz=text('biz_no',a.biz_no?.replace(/(...)(..)(.....)/,'$1-$2-$3'),14,{required:true,inputMode:'numeric',placeholder:'예: 123-45-67890'}),go=el('button',{className:'cta',textContent:agent?'저장':'중개사로 가입 신청'});
  const f=el('form',{noValidate:true},el('section',{className:'grid'},
    field('사업자등록번호',biz,'숫자 10자리. 사이트에 공개하지 않습니다.',1),papers[0].node,papers[1].node,
    field('중개사무소 이름',text('office',a.office,40,{required:true,minLength:2}),'등록증에 적힌 이름 그대로',1),
    field('대표 공인중개사 이름',text('boss',a.boss,40,{required:true,minLength:2,autocomplete:'name'})),
    field('중개사무소 등록번호',text('reg_no',a.reg_no,30,{required:true,pattern:'[0-9가-힣\\-]{5,30}',placeholder:'예: 29170-2026-00001'})),
    field('사무소 주소',text('addr',a.addr,100,{required:true,minLength:5}),'',1),
    field('사무소 전화번호',text('tel',a.tel,14,{required:true,type:'tel',autocomplete:'tel',pattern:'0[0-9]{1,3}-?[0-9]{3,4}-?[0-9]{4}',placeholder:'예: 062-123-4567'}),'구청에 신고한 번호. 유학생이 이 번호로 연락합니다.',1)),
    el('p',{className:'dim',textContent:'중개사무소 이름, 대표 이름, 등록번호, 주소, 전화번호는 매물 화면에 공개됩니다.'+(agent?.approved?' 전화번호가 아닌 것을 바꾸면 다시 확인받는 동안 매물이 사이트에서 빠집니다.':'')}),
    agent||agreedAs()==='agent'?null:el('div',{className:'card'},...agreeText('agent'),tick('agreed','[필수] 개인정보 수집·이용에 동의합니다.',false,true)),agent?null:tick('sure','개업공인중개사이고, 적은 정보가 등록증과 같습니다.',false,true),go,joinRow('owner'),msg);
  // 숫자가 모자라거나 틀린 번호면 알려 줌
  const seeBiz=()=>biz.setCustomValidity(!biz.value.trim()||bizOK(biz.value.replace(/[\s-]/g,''))?'':'번호를 다시 확인해 주세요.');
  f.oninput=()=>{dirty=true;seeBiz()};seeBiz();
  f.onsubmit=async e=>{
    e.preventDefault();f.querySelectorAll('input[type=text],input[type=tel]').forEach(i=>i.value=i.value.trim());seeBiz();if(!check(f,msg))return;msg.textContent='';const lack=papers.find(p=>!p.blob&&!p.was);if(lack)return lack.need();
    const row=Object.fromEntries(['office','boss','reg_no','addr','tel'].map(k=>[k,f.elements[k].value]));row.biz_no=biz.value.replace(/[\s-]/g,'');go.disabled=true;
    try{await register(row,papers,'agent')}catch(x){msg.textContent=why(x);go.disabled=false}
  };
  page(el('h2',{textContent:agent?'중개사무소 정보':'공인중개사 가입'}),agent||!mail?null:el('p',{className:'dim',textContent:`가입할 구글 계정: ${mail}`}),f);
}

// ---- 3. 내 매물 ----
const urlOf=p=>box.getPublicUrl(p).data.publicUrl;
async function home(){
  const L=agent.approved?await ask(db.from('listings').select().order('id',{ascending:false})):[];
  const info=el('div',{className:'card'},el('span',{className:'tag'+(agent.approved?'':' wait'),textContent:agent.approved?'승인됨':'확인 중'}),el('b',{textContent:mineOwn()?`집주인 ${agent.boss}`:agent.office}),el('p',{className:'dim',textContent:mineOwn()?`${agent.addr} · ${agent.tel}`:`대표 ${agent.boss} · 등록번호 ${agent.reg_no} · ${agent.tel}`}),
    agent.approved?null:el('p',{textContent:`운영자가 ${mineOwn()?'등기 서류':'사업자등록증과 중개사무소 등록증'}를 확인하고 있습니다. 승인되면 이 화면에서 매물을 올릴 수 있습니다.`.replace('등록증를','등록증을')}),el('div',{className:'row'},button('btn','정보 고치기',()=>{enter();join()}),button('btn','로그아웃',logout)));
  if(inner){inner='';history.back()}topTo();
  if(!agent.approved)return page(info);
  page(info,pushCard(),button('cta','매물 올리기',()=>form()),mineOwn()?null:button('cta line','엑셀로 여러 매물 한 번에 올리기',()=>bulk(L)),button('cta line','받은 문의 보기',()=>{try{sessionStorage['gj-inbox']=1}catch{}location.href='./#alerts'}),el('h2',{textContent:`내 매물 ${L.length}개`,style:'margin-top:30px'}),L.length?el('p',{className:'dim',textContent:'올리거나 고친 내용은 1~2분 뒤 사이트에 나옵니다. 거래가 끝나면 바로 내려 주세요.'}):el('p',{className:'dim',textContent:'아직 올린 매물이 없습니다.'}),L.map(item));
}
function item(h){
  const open=h.status==='open',msg=status(),run=async(b,work)=>{b.disabled=true;try{await work();await home()}catch(e){msg.textContent=why(e);b.disabled=false}};
  const flip=button('btn',open?'거래 완료 (내리기)':'다시 올리기',()=>run(flip,()=>ask(db.from('listings').update({status:open?'done':'open'}).eq('id',h.id))));
  const del=button('btn del','지우기',()=>{if(confirm(`${h.addr} 월세 ${won(h.rent)} 매물을 지우시겠습니까? 사진도 지워지고 되돌릴 수 없습니다.`))run(del,async()=>{await ask(db.from('listings').delete().eq('id',h.id));if(h.photos.length)await box.remove(h.photos).catch(()=>{})})});
  return el('div',{className:'card item'},h.photos.length?el('img',{src:urlOf(h.photos[0]),alt:'',loading:'lazy'}):el('div',{className:'nopic'}),
    el('div',{},el('span',{className:'tag'+(h.held?' wait':open?'':' off'),textContent:h.held?'운영자가 숨김':open?'올라가 있음':'거래 완료'}),el('br'),el('b',{textContent:`월세 ${won(h.rent)}`}),el('p',{className:'dim',textContent:`보증금 ${won(h.dep)} · 관리비 ${h.fee>0?won(h.fee):'없음'}`}),el('p',{className:'dim',textContent:`${h.addr} · ${h.area}㎡ · ${h.floor?h.floor+'층':'반지하'}`}),hides(h.kind)?el('p',{className:'dim',textContent:`사이트에는 ${h.town}까지만 나옵니다`}):null),
    el('div',{className:'row'},button('btn','고치기',()=>form(h)),flip,del,msg));
}

// ---- 4. 위치 ----
let sdk;
const maps=()=>sdk??=new Promise((ok,no)=>{
  if(window.kakao?.maps?.services)return ok(kakao.maps);
  const key=(window.KAKAO_JS_KEY||'').trim();if(!key)return no(Error('no key'));
  const s=el('script',{src:`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`});
  s.onload=()=>kakao.maps.load(()=>ok(kakao.maps));s.onerror=no;document.head.append(s);
}).catch(e=>{sdk=null;throw e});
// 좌표가 어느 행정동 안인지
const inside=([x,y],R)=>{let on=false;for(let i=0,j=R.length-1;i<R.length;j=i++){const[a,b]=R[i],[c,d]=R[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)on=!on}return on};
const dongAt=(x,y)=>DONG.features.find(({geometry:g})=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).some(P=>inside([x,y],P[0])&&!P.slice(1).some(H=>inside([x,y],H))));
// 사이트에 동까지만 보여 줄 매물(supabase/address.sql의 hide_addr와 같음). 정확한 주소는 그대로 저장하고, 가리는 일은 데이터베이스가 함
const hides=k=>mineOwn()||!k||k==='house'||k==='officetel';
// 광주 주소 하나를 찾아 {x, y, code, town, addr, dong}으로. 쓸 수 없는 주소면 say에 까닭을 담아 던짐
const no1=t=>Object.assign(Error(t),{say:t});
// 같은 동 이름이 여러 구에 있어(용봉동: 북구, 광산구) 구까지 적게 함. loose: 확인받은 집주인 주소는 고칠 수 없으므로 구가 없어도 찾음
const FAR=/^\s*(?:서울|부산|대구|인천|대전|울산|세종|경기|강원|제주|충청?[남북]|경상?[남북]|전북|전라[남북]도|전남(?!\s*광주))(?:특별|광역|[시도]|\s|$)/,GU5=/(?:^|[\s시주])((?:동|서|남|북|광산)구)/;
async function findSpot(t,loose){
  if(FAR.test(t))throw no1('광주 주소만 입력할 수 있습니다.');
  const gu=t.match(GU5)?.[1];if(!gu&&!loose)throw no1('구까지 적어 주세요. 광주 주소만 입력할 수 있습니다. 예: 북구 용봉동 300');
  const K=await maps(),r=await new Promise((ok,no)=>new K.services.Geocoder().addressSearch(/광주/.test(t)?t:'광주 '+t,(L,s)=>s===K.services.Status.OK?ok(L):s===K.services.Status.ZERO_RESULT?ok([]):no(Error(s))));
  const near=r.filter(d=>dongAt(+d.x,+d.y)),hit=near.find(d=>d.address?.main_address_no&&(!gu||d.address.region_2depth_name.endsWith(gu)));
  if(!hit)throw no1(r.length&&!near.length?'광주 주소만 입력할 수 있습니다.':near.some(d=>d.address?.main_address_no)?`${gu}에서 찾지 못했습니다. 구가 맞는지 확인해 주세요.`:r.length?'번지까지 적어 주세요. 예: 북구 용봉동 300':'주소를 찾지 못했습니다. 광주 주소만 입력할 수 있습니다. 구와 도로명, 번지를 다시 확인해 주세요.');
  const a=hit.address,f=dongAt(+hit.x,+hit.y).properties,town=`${a.region_2depth_name} ${a.region_3depth_name}`;
  return{x:+(+hit.x).toFixed(5),y:+(+hit.y).toFixed(5),code:f.code,town,addr:`${town} ${a.main_address_no}${a.sub_address_no?'-'+a.sub_address_no:''}`,dong:f.name};
}
// fixed: 집주인은 확인받은 주소만 쓸 수 있어 고칠 수 없게 채워 둠
function place(h,fixed){
  // spot: 찾은 자리 {x, y, code, town, addr}. 고치는 매물은 주소를 다시 찾지 않으면 그대로 둠
  const o={spot:h?{x:h.x,y:h.y,code:h.code,town:h.town,addr:h.addr,kept:true}:null},msg=status(),map=el('div',{id:'pinmap',hidden:true});
  const q=text('q',h?.addr,100,{placeholder:'예: 북구 용봉로 77 또는 북구 용봉동 300'}),b=button('btn','주소 찾기',()=>look());let pin,view;
  const say=(t,ok)=>{msg.textContent=t;msg.classList.toggle('ok',!!ok)};
  const draw=async()=>{const K=await maps(),at=new K.LatLng(o.spot.y,o.spot.x);map.hidden=false;if(!view){view=new K.Map(map,{center:at,level:3});pin=new K.Marker({map:view})}view.relayout?.();view.setCenter(at);pin.setPosition(at)};
  async function look(){
    const t=q.value.trim();if(!t)return say('주소를 적어 주세요.');b.disabled=true;say('찾는 중입니다…',1);
    try{
      o.spot=await findSpot(t,!!fixed);dirty=true;say(`찾았습니다: ${o.spot.addr} (${o.spot.dong})`,1);await draw();
    }catch(e){if(e.say){o.spot=null;map.hidden=true}say(e.say||'주소 찾기를 열지 못했습니다. 잠시 뒤 다시 해 주세요.')}finally{b.disabled=false}
  }
  if(fixed){q.readOnly=true;if(!h){q.value=fixed;look()}}
  q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();look()}};
  q.oninput=()=>{if(o.spot){o.spot=null;map.hidden=true;say('주소를 바꿨으면 "주소 찾기"를 눌러 주세요.')}};
  const F=field('주소',q,'광주 주소만 입력할 수 있습니다. 구부터 번지까지 적어 주세요. 지도에서 자리를 확인할 수 있습니다.',1),w=el('div',{className:'find'});q.replaceWith(w);w.append(q,b);
  o.node=el('div',{className:'wide'},F,msg,map);o.need=()=>{if(fixed){q.value=fixed;look()}say('"주소 찾기"를 눌러 주소를 확인해 주세요.');q.focus()};return o;
}

// ---- 5. 사진 ----
// 긴 쪽 1600px JPEG로 줄임. 다시 그리므로 사진에 든 촬영 위치도 지워짐
async function shrink(file,sizes=[[1600,.85],[1280,.75],[1000,.6]]){
  const img=await createImageBitmap(file);
  for(const[side,q]of sizes){
    const k=Math.min(1,side/Math.max(img.width,img.height)),c=el('canvas',{width:Math.round(img.width*k),height:Math.round(img.height*k)}),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(b&&b.size<=2e6)return b;
  }
  throw Error('big');
}
function photos(h){
  const o={L:(h?.photos||[]).map(path=>({path,url:urlOf(path)}))},grid=el('div',{className:'pics'}),msg=status(),pick=el('input',{type:'file',accept:'image/*',multiple:true});pick.setAttribute('aria-label','사진 고르기');
  const draw=()=>{o.on?.();grid.replaceChildren(...o.L.map((p,i)=>el('figure',{},el('img',{src:p.url,alt:`사진 ${i+1}`}),i?null:el('figcaption',{textContent:'대표'}),el('div',{},i?button('','대표로',()=>{o.L.splice(i,1);o.L.unshift(p);dirty=true;draw()}):null,button('','빼기',()=>{o.L.splice(i,1);dirty=true;draw()})))))};
  // tick: 한 장을 줄일 때마다 부름. on: 사진이 바뀌면 부름
  o.add=async(F,tick)=>{
    msg.textContent='';const lost=[];
    for(const f of F){if(o.L.length>=10){msg.textContent='사진은 10장까지 올릴 수 있습니다.';break}try{const blob=await shrink(f);o.L.push({blob,url:URL.createObjectURL(blob),from:f.from});dirty=true}catch{lost.push(f.from||f.name)}tick?.()}
    if(lost.length)msg.textContent=`사진 ${lost.length}장을 열지 못했습니다. JPG나 PNG로 바꿔 주세요.`;o.lost=lost;draw();return lost;
  };
  pick.onchange=()=>{const F=[...pick.files];pick.value='';return o.add(F)};
  draw();
  o.node=el('div',{},el('p',{className:'dim',textContent:'실제 그 방의 사진만 10장까지 올려 주세요. 첫 사진이 대표 사진입니다.'}),el('span',{className:'file'},el('span',{className:'btn',textContent:'사진 고르기'}),pick),grid,msg);return o;
}

// ---- 6. 매물 올리기·고치기 ----
// 사진을 올리고 표에 적음. L: 사진 칸의 목록, h: 고치는 매물, tell: 어디까지 했는지 알림
async function save(row,L,h,tell){
  const sent=[];let saved=false;
  try{
    row.photos=[];
    for(const p of L){
      if(!p.path){tell(`사진 올리는 중입니다… (${row.photos.length+1}/${L.length})`);const path=`${me}/${crypto.randomUUID()}.jpg`;await ask(box.upload(path,p.blob,{contentType:'image/jpeg'}));sent.push(path);row.photos.push(path)}else row.photos.push(p.path);
    }
    tell('저장하는 중입니다…');
    if(h){const R=await ask(db.from('listings').update(row).eq('id',h.id).select('id'));if(!R.length)throw{code:'42501'};saved=true;const gone=h.photos.filter(p=>!row.photos.includes(p));if(gone.length)await box.remove(gone).catch(()=>{})}
    else{await ask(db.from('listings').insert(row));saved=true}
  }catch(x){if(sent.length&&!saved)await box.remove(sent).catch(()=>{});throw x} // 저장하지 못했으면 올린 사진을 치움
}
function form(h){
  const v=h||{},has=v.has||[],msg=status(),P=place(h,mineOwn()&&agent.addr),pic=photos(h),go=el('button',{className:'cta',textContent:h?'고친 내용 저장':'매물 올리기'});
  const kind=select('kind',KIND,v.kind,false),fee=num('fee',0,200,v.fee,.1),note=el('textarea',{name:'fee_note',maxLength:200,value:v.fee_note||'',placeholder:'예: 일반관리비 7만원, 수도 1만원, 인터넷 2만원'}),noteF=field('관리비 내역',note,'10만원 이상이면 꼭 적어야 합니다.',1);
  const move=el('input',{type:'date',name:'move',value:v.move&&v.move>today()?v.move:'',min:today()}),shown=el('p',{className:'dim'}),rooms=num('rooms',1,6,v.rooms??1),kit=tick('kitchen','주방이 방과 따로 나뉘어 있습니다',has.includes('kitchen')),top=num('top',1,60,v.top),floor=num('floor',0,60,v.floor);
  const bldg=text('bldg',v.bldg?.replace(/동$/,''),8,{pattern:'[0-9A-Za-z가-힣]{1,8}',placeholder:'예: 101'}),bldgF=field('건물 동',bldg,'여러 동이면 꼭 적어 주세요. 한 동뿐이면 비워 두세요. 호수는 적지 마세요.',1,'동');
  const sec=(t,...k)=>el('section',{},el('h3',{textContent:t}),el('div',{className:'grid'},k));
  const f=el('form',{noValidate:true},
    sec('위치',P.node,field('건물 종류 (선택)',kind,'',1),bldgF,el('div',{className:'wide'},shown)),
    sec('돈',field('월세',num('rent',1,1000,v.rent),'',0,'만원'),field('보증금',num('dep',0,100000,v.dep),'',0,'만원'),field('관리비',fee,'없으면 0',0,'만원'),picks('관리비에 들어 있는 것','bills',BILL,v.bills||[]),noteF),
    sec('방',field('전용면적',num('area',5,500,v.area,.1),'',0,'㎡'),field('방 개수',rooms,'',0,'개'),field('욕실 개수',num('bath',1,5,v.bath??1),'',0,'개'),el('div',{className:'wide'},kit),field('방향 (선택)',select('face',FACE,v.face,false)),field('방향을 잰 곳 (선택)',select('face_by',[['main','안방 (원룸은 방)'],['living','거실']],v.face_by,false)),field('난방 (선택)',select('heat',HEAT,v.heat,false),'',1),picks('가구·가전','has',GOODS,has)),
    sec('건물',field('이 방의 층',floor,'반지하는 0',0,'층'),field('건물 전체 층',top,'',0,'층'),field('사용승인일 (선택)',el('input',{type:'date',name:'built',min:'1950-01-01',max:today(),value:v.built||''}),'건축물대장에 적힌 날짜'),field('총 주차대수 (선택)',num('cars',0,9999,v.cars,1,false),'건물 전체. 없으면 0',0,'대'),picks('건물에 있는 것','has',HOUSE,has),el('div',{className:'wide'},tick('illegal','건축물대장에 위반건축물로 적혀 있습니다',v.illegal))),
    sec('계약',field('입주 가능한 날',move,'오늘이나 그 뒤 날짜. 비우면 바로 입주'),field('최소 계약 기간 (선택)',select('stay',STAY,h?v.stay:12,false),'비우면 협의'),picks('조건','has',DEAL,has),
      el('div',{className:'wide'},tick('foreign','외국인이 계약할 수 있습니다',has.includes('foreign')),tick('report','외국인이 이 주소로 전입신고·체류지 신고를 할 수 있습니다',has.includes('report')),el('p',{className:'dim',textContent:'선택 칸을 비우거나 표시하지 않으면 유학생에게 "확인 필요"로 나옵니다.'}))),
    el('section',{},el('h3',{textContent:'사진 (선택)'}),pic.node),
    go,el('div',{className:'row'},button('btn','취소',leave)),msg);
  const sync=()=>{note.required=+fee.value>=10;floor.max=top.value||60;kit.hidden=+rooms.value>1};
  f.oninput=()=>{dirty=true;sync()};sync();
  // 공인중개사는 빌라와 아파트 광고에 지번을 적어야 함. 종류를 고르지 않았으면 가림
  const hideOK=()=>{const on=kind.value==='house';bldgF.hidden=on;if(on)bldg.value='';
    shown.textContent=hides(kind.value)?'유학생에게는 동까지만 보이고, 지도에도 대략적인 위치만 나옵니다. 정확한 주소는 매물을 올린 분의 관리 화면에만 나옵니다. 방을 보기로 약속할 때 알려 주세요.':'공인중개사가 올리는 빌라와 아파트는 광고 규정에 따라 지번과 건물 동이 사이트에 나옵니다.'};kind.onchange=hideOK;hideOK();
  f.onsubmit=async e=>{
    e.preventDefault();msg.textContent='';sync();
    if(!P.spot)return P.need();if(!check(f,msg))return;
    const E=f.elements,n=k=>+E[k].value,on=k=>E[k].checked,all=k=>[...f.querySelectorAll(`[name=${k}]:checked`)].map(i=>i.value);
    // 예전에 지번 없이 저장한 매물은 주소를 다시 찾아야 함
    if(P.spot.kept&&h.approx){P.spot=null;return P.need()}
    const s=P.spot;
    const row={y:s.y,x:s.x,code:s.code,town:s.town,addr:s.addr,bldg:bldg.value.trim()?bldg.value.trim().replace(/동$/,'')+'동':null,approx:false,kind:kind.value||null,rent:n('rent'),dep:n('dep'),fee:n('fee'),fee_note:note.value.trim()||null,bills:all('bills'),area:n('area'),rooms:n('rooms'),bath:n('bath'),floor:n('floor'),top:n('top'),built:E.built.value||null,cars:E.cars.value===''?null:n('cars'),move:move.value||null,face:E.face.value||null,face_by:E.face.value&&E.face_by.value||null,stay:n('stay')||null,heat:E.heat.value||null,illegal:on('illegal'),
      has:[...['foreign','report'].filter(on),...all('has'),...(n('rooms')>1||on('kitchen')?['kitchen']:[])]};
    go.disabled=true;msg.classList.add('ok');
    try{await save(row,pic.L,h,t=>{msg.textContent=t});await home()}
    catch(x){msg.classList.remove('ok');msg.textContent=why(x);go.disabled=false}
  };
  enter();page(el('h2',{textContent:h?'매물 고치기':'매물 올리기'}),f);
}

// ---- 7. 엑셀로 여러 매물 올리기 ----
// 양식(listing-form.xlsx, make-form.py가 만듦)의 한 줄이 매물 하나. 사진은 매물번호로 짝지음
// 칸 이름은 빈칸, 괄호, *를 빼고 견줌. 차례는 바뀌어도 됨
const COL={no:'매물번호',q:'주소',bldg:'건물 동',approx:'지번 숨기기',kind:'건물 종류',rent:'월세',dep:'보증금',fee:'관리비',bills:'관리비에 포함',fee_note:'관리비 내역',area:'전용면적',rooms:'방 개수',bath:'욕실 개수',kitchen:'주방 분리',face:'방향',face_by:'방향 기준',heat:'난방',floor:'층',top:'전체 층',built:'사용승인일',cars:'총 주차대수',illegal:'위반건축물',goods:'가구·가전',house:'건물 시설',move:'입주 가능일',stay:'최소 계약',deal:'계약 조건',ok:'외국인 계약·체류지 신고'};
const MUST=['no','q','rent','dep','fee','area','rooms','bath','floor','top']; // 비울 수 없는 칸(make-form.py의 필수와 같음). 관리비 내역은 10만원 이상일 때만
const bare=t=>String(t).replace(/\([^)]*\)|[\s*·]/g,'').toLowerCase();
// 엑셀에 다르게 적을 만한 말
const ALSO={house:['단독','다가구'],villa:['빌라','연립','다세대'],officetel:['오피스텔'],apt:['아파트'],gas:['개별난방','가스난방','도시가스','개별'],central:['중앙난방','중앙'],elec:['전기난방','전기'],main:['안방','방'],living:['거실'],
  S:['남향','남'],SE:['남동향','동남향','남동','동남'],SW:['남서향','서남향','남서','서남'],E:['동향','동'],W:['서향','서'],NE:['북동향','동북향','북동','동북'],NW:['북서향','서북향','북서','서북'],N:['북향','북']};
const MORE={엘베:'elev',승강기:'elev',공동현관:'lock',주차:'parking',주차가능:'parking',냉난방기:'aircon',가스레인지:null,'2인거주':'two',반려동물:'pet',여성전용:'women',금액조정:'nego',인터넷:'net',수도세:'water',전기세:'elec',가스비:'gas'};
const pad=n=>String(n).padStart(2,'0');
// 한 줄을 표의 칸으로. 고칠 것은 E에 모음. 주소는 나중에 찾음
function readRow(c,late){
  const E=[],o={},wrong=(k,t)=>{E.push(`${COL[k]}: ${t}`)},txt=k=>String(c[k]??'').trim(),lack=k=>{MUST.includes(k)?wrong(k,'비어 있습니다'):o[k]=null};
  const n=(k,min,max,step=1)=>{const t=txt(k).replace(/,/g,'').replace(/\s*(만원|만|㎡|m2|m²|층|개월|개|대)$/i,'');if(!t)return lack(k);const v=Math.round(+t*10)/10;if(!/^\d+(\.\d+)?$/.test(t)||v<min||v>max||step===1&&v%1)return wrong(k,`"${txt(k)}"을(를) 확인해 주세요. ${['rent','dep','fee'].includes(k)?'만원 단위로 ':''}${min}~${max.toLocaleString()} 사이 숫자입니다.`);o[k]=v};
  const one=(k,keys)=>{const t=bare(txt(k));if(!t)return lack(k);const hit=keys.filter(x=>k==='kind'?ALSO[x].some(w=>t.includes(w)):ALSO[x].includes(t));if(hit.length!==1)return wrong(k,`"${txt(k)}"은(는) 고를 수 없습니다. 양식의 목록에서 골라 주세요.`);o[k]=hit[0]};
  const yes=k=>{const t=bare(txt(k));if(/^(예|네|o|ㅇ|○|y|yes|1|v|✓|있음|가능)$/.test(t))return true;if(t&&!/^(아니요|아니오|x|n|no|0|없음|-)$/.test(t))wrong(k,`"${txt(k)}" 대신 예나 빈칸으로 적어 주세요.`);return false};
  const many=(k,L)=>txt(k).split(/[,，、/\n]+/).map(t=>t.trim()).filter(t=>t&&!/^(없음|-)$/.test(t)).flatMap(t=>{const b=bare(t),hit=L.find(([,m])=>bare(m)===b)?.[0]??(L.some(([x])=>x===MORE[b])?MORE[b]:null);if(hit)return[hit];wrong(k,`"${t}"은(는) 모르는 말입니다. ${L.map(x=>x[1]).join(', ')} 가운데에서 쉼표로 나눠 적어 주세요.`);return[]});
  const day=k=>{const v=c[k];let y,m,d;if(typeof v==='number'&&v>9999&&v<99999){const t=new Date(Date.UTC(1899,11,30)+(Math.floor(v)+(late?1462:0))*864e5);[y,m,d]=[t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()]}else{const t=/^(\d{4})(\d\d)(\d\d)$/.exec(txt(k))||/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/.exec(txt(k));if(t)[y,m,d]=t.slice(1).map(Number)}
    const t=new Date(Date.UTC(y,m-1,d));return y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?`${y}-${pad(m)}-${pad(d)}`:null};
  if(!txt('q'))lack('q');
  one('kind',['house','villa','officetel','apt']);n('rent',1,1000);n('dep',0,1e5);n('fee',0,200,.1);n('area',5,500,.1);n('rooms',1,6);n('bath',1,5);n('cars',0,9999);n('top',1,60);
  if(/^(반지하|지하|b1|지하1층)$/.test(bare(txt('floor'))))o.floor=0;else n('floor',0,60);
  if(o.floor>o.top)wrong('floor','건물 전체 층보다 높습니다');
  one('face',['S','SE','SW','E','W','NE','NW','N']);one('face_by',['main','living']);one('heat',['gas','central','elec']);
  n('stay',1,24);if(o.stay&&!STAY.some(([k])=>+k===o.stay))wrong('stay',`${STAY.map(x=>x[0]).join(', ')}개월 가운데에서 적어 주세요.`);
  o.fee_note=txt('fee_note')||null;if(o.fee>=10&&!o.fee_note)wrong('fee_note','관리비가 10만원 이상이면 내역을 적어야 합니다');if(o.fee_note?.length>200)wrong('fee_note','200자까지 적을 수 있습니다');
  if(o.face===null)o.face_by=null;
  if(!txt('built'))lack('built');else{o.built=day('built');if(!o.built||o.built<'1950-01-01'||o.built>today())wrong('built',`"${txt('built')}" 대신 2018-03-02처럼 날짜로 적어 주세요.`)}
  o.move=null;if(txt('move')&&!/^(바로|즉시|공실)/.test(txt('move'))){const d=day('move');if(!d)wrong('move','2027-03-02처럼 적거나, 바로 입주면 비워 주세요.');else if(d<today())wrong('move','지난 날짜는 입력할 수 없습니다. 바로 입주면 비워 주세요.');else if(d>today())o.move=d}
  {const on=yes('approx');o.approx=false;if(on&&(o.kind==='villa'||o.kind==='apt'))wrong('approx','빌라와 아파트는 광고 규정에 따라 지번을 숨길 수 없습니다. 비워 주세요.')}
  const b=txt('bldg').replace(/동$/,'');o.bldg=b&&o.kind!=='house'?b+'동':null;if(o.bldg&&!/^[0-9A-Za-z가-힣]{1,8}$/.test(b))wrong('bldg','101처럼 짧게 적어 주세요');
  o.illegal=yes('illegal');o.bills=[...new Set(many('bills',BILL))];const kit=yes('kitchen');
  o.has=[...new Set([...(yes('ok')?['foreign','report']:[]),...many('goods',GOODS),...many('house',HOUSE),...many('deal',DEAL),...(o.rooms>1||kit?['kitchen']:[])])];
  return{o,E};
}
// 엑셀의 줄들 → 매물 목록. 매물번호만 있는 빈 줄과 예시 줄은 건너뜀
async function readBook(file){
  const{rows,late,pictures}=await readSheet(file),top=rows.findIndex(([,L])=>['주소','월세'].every(k=>L.some(x=>bare(x)===k)));
  if(top<0)throw no1('양식의 칸 이름(주소, 월세 등)을 찾지 못했습니다. 내려받은 양식에 적어 주세요.');
  const at={},head=rows[top][1].map(bare);for(const k in COL)at[k]=head.indexOf(bare(COL[k]));
  const none=Object.keys(COL).filter(k=>at[k]<0),gone=none.filter(k=>MUST.includes(k)),skip=none.filter(k=>k!=='approx').map(k=>COL[k]);if(gone.length)throw no1(`양식에서 빠진 칸이 있습니다: ${gone.map(k=>COL[k]).join(', ')}`);
  const out=[],seen=new Set();
  for(const[line,L]of rows.slice(top+1)){
    const c=Object.fromEntries(Object.keys(COL).map(k=>[k,L[at[k]]??''])),no=String(c.no).trim();
    if(no==='예시'||Object.keys(COL).every(k=>k==='no'||c[k]===''))continue;
    const{o,E}=readRow(c,late),id=key(no);
    if(!id)E.unshift('매물번호: 비어 있습니다');
    out.push({no,id,line,row:o,E,q:String(c.q).trim(),twice:!!id&&seen.has(id)});seen.add(id);
  }
  // 번호가 겹치면 어느 방의 사진인지 알 수 없으므로 겹친 줄을 모두 막음
  for(const c of out)if(out.some(d=>d.id===c.id&&d.twice)){c.twice=true;c.E.unshift(`매물번호: ${c.no}번이 여러 줄입니다. 서로 다른 번호로 바꿔 주세요.`)}
  if(!out.length)throw no1('적은 매물이 없습니다. "매물" 시트에 한 줄에 하나씩 적어 주세요.');
  if(out.length>50)throw no1(`한 번에 50개까지 올릴 수 있습니다. 지금 ${out.length}개입니다.`);
  return{out,pictures,skip};
}
// 사진 짝짓기: 폴더 이름이 매물번호(1/거실.jpg)이거나, 파일 이름이 매물번호로 시작(1-1.jpg, 1_2.jpg, 1 (3).jpg)
const key=t=>String(t).normalize('NFC').trim().toLowerCase().replace(/^매물\s*|번$/g,'').replace(/^0+(?=\d)/,'');
function ownerOf(path,ids){
  const L=path.split('/'),name=key(L.pop().replace(/\.[^.]*$/,''));
  return L.reverse().map(key).find(d=>ids.includes(d))??ids.filter(i=>name===i||name.startsWith(i)&&/[\s_.(번-]/.test(name[i.length])).sort((a,b)=>b.length-a.length)[0];
}
const IMAGE=/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i,TYPE={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',bmp:'image/bmp'};
function bulk(mine){
  let cards=[],loose=[],busy=false;const msg=status(),pmsg=status(),sum=el('p',{className:'dim'}),list=el('div'),go=button('cta','',()=>send());
  const same=(r,m)=>[r.addr,r.bldg??'',r.floor,+r.area,r.rent,r.dep].join('|')===[m.addr,m.bldg??'',m.floor,+m.area,m.rent,m.dep].join('|');
  const ready=c=>!c.done&&!c.E.length&&!c.lost&&c.spot&&(c.pic.L.length||!c.pic.lost?.length)&&(!c.twin||c.anyway);
  const file=(text,label,more,work)=>{const i=el('input',{type:'file',...more});i.setAttribute('aria-label',label);i.onchange=async()=>{const F=[...i.files];i.value='';if(!F.length||busy)return;lock(true);try{await work(F)}finally{lock(false)}};return el('span',{className:'file'},el('span',{className:'btn',textContent:text}),i)};
  const lock=on=>{busy=on;app.toggleAttribute('data-busy',on);count()};
  function count(){
    const ok=cards.filter(ready).length,done=cards.filter(c=>c.done).length;go.hidden=!cards.length;go.disabled=busy||!ok;go.textContent=ok||!done?`${ok}개 올리기`:'모두 올렸습니다';
    sum.textContent=cards.length?`매물 ${cards.length}개${done?` · 올림 ${done}개`:''} · 올릴 수 있음 ${ok}개 · 확인할 것 ${cards.length-ok-done}개`:'';
  }
  function show(c){
    const r=c.row,n=c.pic.L.length,bad=[...c.E,...(c.lost?[`주소: ${c.lost}`]:[]),...(n||c.twice||!c.pic.lost?.length?[]:[`사진: ${c.pic.lost.slice(0,3).join(', ')}${c.pic.lost.length>3?' 등':''} 파일을 열 수 없습니다. JPG나 PNG로 바꿔 다시 골라 주세요.`]),...(c.fail?[c.fail]:[])],ok=ready(c);
    const d=el('details',{open:c.open},el('summary',{textContent:`사진 ${n}장`}),c.pic.node);d.ontoggle=()=>{c.open=d.open};
    const card=el('div',{className:'card item'},c.pic.L[0]?el('img',{src:c.pic.L[0].url,alt:''}):el('div',{className:'nopic'}),
      el('div',{},el('span',{className:'tag'+(c.done?'':ok?'':' wait'),textContent:c.done?'올렸습니다':ok?'올릴 수 있음':'확인 필요'}),el('br'),el('b',{textContent:`${c.no||'?'}번 · 월세 ${r.rent?won(r.rent):'?'}`}),
        el('p',{className:'dim',textContent:`보증금 ${r.dep===undefined?'?':won(r.dep)} · ${r.area??'?'}㎡ · ${r.floor===0?'반지하':(r.floor??'?')+'층'}`}),el('p',{className:'dim',textContent:c.spot?`${c.spot.addr} (${c.spot.dong})${r.bldg?' '+r.bldg:''}${hides(r.kind)?' · 사이트에는 동까지만':''}`:c.q||'주소 없음'})),
      bad.length&&!c.done?el('ul',{className:'wrong'},bad.map(t=>el('li',{textContent:t}))):null,
      c.twin&&!c.done?(t=>{t.firstChild.onchange=e=>{c.anyway=e.target.checked;show(c);count()};return t})(tick('anyway','이미 올린 매물과 주소·층·면적·돈이 같습니다. 다른 방이면 표시해 주세요.',c.anyway)):null,c.done?null:d);
    c.node.replaceChildren(card);
  }
  async function book(f){
    msg.classList.add('ok');msg.textContent='엑셀을 읽는 중입니다…';
    let B;try{B=await readBook(f)}catch(e){msg.classList.remove('ok');msg.textContent=e.say||'엑셀을 읽지 못했습니다. 다시 저장해서 골라 주세요.';return}
    // 고친 엑셀을 다시 골라도 이미 짝지은 사진과 올린 매물은 그대로 둠
    const was=new Map(cards.filter(c=>c.id&&!c.twice).map(c=>[c.id,c]));
    cards=B.out.map(c=>{const w=was.get(c.id);was.delete(c.id);c.node=el('div');c.pic=w?.pic||photos();c.pic.on=()=>{show(c);count()};c.done=!!w?.done&&w.sum===JSON.stringify(c.row)+c.q;if(w?.done&&!c.done)c.pic=Object.assign(photos(),{on:c.pic.on});c.sum=JSON.stringify(c.row)+c.q;return c});
    dirty=true;list.replaceChildren(...cards.map(c=>c.node));cards.forEach(show);
    const seen=new Map();let i=0;
    for(const c of cards){
      msg.textContent=`주소를 확인하는 중입니다… (${++i}/${cards.length})`;if(!c.q)continue;
      if(!seen.has(c.q))seen.set(c.q,await findSpot(c.q).catch(e=>({lost:e.say||'주소 찾기를 열지 못했습니다. 엑셀을 다시 골라 주세요.'})));
      const s=seen.get(c.q);if(s.lost)c.lost=s.lost;else{c.spot=s;c.twin=!c.done&&mine.some(m=>m.status==='open'&&same({...c.row,addr:s.addr},m))}
      show(c);
    }
    msg.textContent=`${f.name}에서 매물 ${cards.length}개를 읽었습니다.${B.skip.length?` 이 엑셀에 없는 칸은 비워 두었습니다: ${B.skip.join(', ')}.`:''}${B.pictures?' 엑셀 안에 붙인 사진은 읽지 않습니다. 아래에서 사진 파일을 골라 주세요.':''}`;
    await match();
  }
  // 사진 파일을 매물에 나눠 줌. 짝을 못 찾은 것은 남겨 두고 알림
  async function match(){
    if(!loose.length)return;if(!cards.length){pmsg.classList.add('ok');pmsg.textContent=`사진 ${loose.length}장을 받았습니다. 엑셀을 고르면 짝지어 드립니다.`;return}
    const ids=cards.filter(c=>c.id&&!c.done).map(c=>c.id),sort=new Intl.Collator('ko',{numeric:true}).compare,by=new Map(),rest=[],held=[],twice=new Set(cards.filter(c=>c.twice).map(c=>c.id)),lost=[];let again=0; // again: 같은 폴더를 다시 골라 이미 붙은 사진
    for(const p of loose.sort((a,b)=>sort(a.path,b.path))){const id=ownerOf(p.path,ids);if(twice.has(id)){held.push(p);continue}if(id!==undefined&&cards.find(c=>c.id===id).pic.L.some(q=>q.from===p.path)){again++;continue}id===undefined?rest.push(p):by.set(id,[...by.get(id)||[],p])}
    const total=loose.length-rest.length-again-held.length;let i=0,over=0;loose=rest;pmsg.classList.add('ok');
    for(const[id,F]of by){
      const c=cards.find(c=>c.id===id),room=Math.max(0,10-c.pic.L.length);over+=Math.max(0,F.length-room);const got=[];
      for(const p of F.slice(0,room)){const f=await p.get().catch(()=>new Blob());f.from=p.path;got.push(f)}
      lost.push(...await c.pic.add(got,()=>{pmsg.textContent=`사진을 준비하는 중입니다… (${++i}/${total})`}));
    }
    pmsg.classList.toggle('ok',!rest.length&&!over&&!held.length&&!lost.length);const some=(L,n)=>L.slice(0,3).join(', ')+(n>3?' 등':'');
    pmsg.textContent=[`사진 ${total-over-lost.length}장을 매물에 짝지었습니다.`,lost.length&&`열 수 없는 사진 ${lost.length}장은 뺐습니다: ${some(lost,lost.length)}. JPG나 PNG로 바꿔 다시 골라 주세요.`,held.length&&`매물번호가 겹쳐서 사진 ${held.length}장은 붙이지 않았습니다. 엑셀에서 번호를 고쳐 다시 고르면 짝지어 드립니다.`,again&&`이미 있는 사진 ${again}장은 그대로 두었습니다.`,over&&`10장이 넘는 사진 ${over}장은 뺐습니다.`,rest.length&&`매물번호를 알 수 없는 사진 ${rest.length}장이 남았습니다: ${rest.slice(0,3).map(p=>p.path).join(', ')}${rest.length>3?' 등':''}`].filter(Boolean).join(' ');
    loose=held; // 나머지는 이름을 고쳐 다시 고르면 됨
  }
  async function take(F){
    pmsg.textContent='';const add=(path,get)=>{const n=path.split('/').pop();if(n.startsWith('.')||n.startsWith('~$')||path.includes('__MACOSX'))return;if(/\.xlsx$/i.test(n))books.push([n,get]);else if(IMAGE.test(n)){loose=loose.filter(p=>p.path!==path);loose.push({path,get})}},books=[];
    for(const f of F){
      const path=(f.webkitRelativePath||f.name).normalize('NFC');
      if(!/\.zip$/i.test(f.name)){add(path,async()=>f);continue}
      try{for(const[n,get]of await readZip(f))add(n,async()=>{const b=await get();return b.slice(0,b.size,TYPE[n.split('.').pop().toLowerCase()]||'')})}catch(e){pmsg.classList.remove('ok');pmsg.textContent=`${f.name}: ${e.say||'열지 못했습니다.'}`;return}
    }
    if(books.length===1){const b=await books[0][1]().catch(()=>null);if(b)return book(new File([b],books[0][0]))}
    if(!loose.length){pmsg.classList.remove('ok');pmsg.textContent=books.length>1?'엑셀이 여러 개입니다. "채운 엑셀 고르기"에서 하나만 골라 주세요.':'사진을 찾지 못했습니다. JPG나 PNG 사진, 또는 사진이 든 ZIP을 골라 주세요.';return}
    await match();
  }
  async function send(){
    const L=cards.filter(ready),bare1=L.filter(c=>!c.pic.L.length).length;if(!L.length||busy)return;if(bare1&&!confirm(`사진이 없는 매물이 ${bare1}개 있습니다. 사진 없이 올리시겠습니까?`))return;lock(true);msg.classList.add('ok');let n=0,bad=0;
    for(const c of L){
      const r=c.row,s=c.spot,row={...r,y:s.y,x:s.x,code:s.code,town:s.town,addr:s.addr};n++;c.fail='';
      try{await save(row,c.pic.L,null,t=>{msg.textContent=`${n}/${L.length}번째 매물: ${t}`});c.done=true;mine.push({...row,status:'open'});c.pic.L.forEach(p=>URL.revokeObjectURL(p.url));c.pic.L=row.photos.slice(0,1).map(p=>({url:urlOf(p),path:p}))}
      catch(x){bad++;c.fail=why(x)}
      show(c);count();
    }
    lock(false);dirty=cards.some(c=>!c.done);msg.classList.toggle('ok',!bad);
    msg.textContent=`${L.length-bad}개를 올렸습니다. 1~2분 뒤 사이트에 나옵니다.${bad?` ${bad}개는 올리지 못했습니다. 아래에서 확인하고 다시 눌러 주세요.`:''}`;msg.scrollIntoView({block:'center'});
  }
  const form1=el('a',{className:'btn',href:'listing-form.xlsx',download:'매물_올리기_양식.xlsx',textContent:'양식 내려받기'}),folder=matchMedia('(pointer:fine)').matches&&'webkitdirectory'in HTMLInputElement.prototype;
  const step=(t,d,...k)=>el('section',{className:'step'},el('h3',{textContent:t}),el('p',{className:'dim',textContent:d}),el('div',{className:'row'},k));
  enter('아직 올리지 않은 매물이 있습니다. 나가시겠습니까?');page(el('h2',{textContent:'엑셀로 여러 매물 올리기'}),
    step('1. 양식에 적기','한 줄에 매물 하나, 한 번에 50개까지 적습니다. 같은 건물은 윗줄을 복사해서 층과 월세만 바꾸면 됩니다.',form1),
    step('2. 채운 엑셀 고르기','주소를 자동으로 찾고, 빠지거나 틀린 칸을 알려 드립니다.',file('엑셀 고르기','채운 엑셀 고르기',{accept:'.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},F=>book(F[0]))),msg,
    step('3. 사진 고르기','매물번호로 짝짓습니다. 1번 매물 사진은 "1" 폴더에 넣거나 파일 이름을 1-1.jpg, 1-2.jpg로 바꿔 주세요. 매물마다 10장까지이고 첫 사진이 대표입니다. 사진이 없는 매물도 올릴 수 있습니다.',folder?file('폴더 고르기','사진 폴더 고르기',{webkitdirectory:true},take):null,file(folder?'파일·ZIP 고르기':'사진·ZIP 고르기','사진이나 ZIP 고르기',{multiple:true,accept:'image/*,.zip'},take)),pmsg,
    sum,list,go,el('div',{className:'row'},button('btn','내 매물로 돌아가기',leave)));
  count();
}

// ---- 시작 ----
let opened=0;
async function load(){
  if(!await keepAgree(db,user))return logout();
  agent=(await ask(db.from('agents').select().eq('id',me)))[0]||null;
  // 이 브라우저에서 매물을 올리는 계정(중개사, 집주인)임을 적어 둠. 사이트가 한국어로 열리고 대학교를 묻지 않음(index.html의 broker). 권한은 데이터베이스가 따로 봄
  try{if(window.TRY);else if(agent){localStorage['gj-agent']=me;localStorage['gj-start']='done'}else localStorage.removeItem('gj-agent')}catch{}
  topTo();
  return agent?goNew&&agent.approved&&!opened++?form():home():join();
}
(async()=>{
  try{
    const{data}=await db.auth.getSession(),u=data.session?.user;
    if(location.search||location.hash)history.replaceState(null,'','agent.html');
    if(!u||u.is_anonymous||!u.app_metadata?.providers?.includes('google'))return login();
    user=u;me=u.id;mail=u.email||'';await load();
  }catch(e){page(el('p',{textContent:/PGRST205|42P01/.test(e?.code)?why(e):'불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'}),button('btn','다시 열기',()=>location.reload()))}
})();
}
