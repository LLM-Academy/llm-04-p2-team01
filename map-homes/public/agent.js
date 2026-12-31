// 공인중개사 로그인과 가입, 매물을 올리고 고치는 화면(agent.html). 구글로 로그인하고 사업자등록증과 중개사무소 등록증을 내면 그 계정이 중개사 계정이 됨
// 표와 권한은 supabase/agent.sql. 매물 칸은 예시 매물(data/homes.js)과 같아서 올리면 검색, 지도, 추천에 그대로 들어감
'use strict';
{
const db=supabase.createClient(SUPABASE.url,SUPABASE.key,{auth:{flowType:'pkce'}}),box=db.storage.from('photos'),docs=db.storage.from('agent-docs');
const app=document.querySelector('#app');
const el=(tag,p={},...kids)=>{const{data,...rest}=p,e=Object.assign(document.createElement(tag),rest);Object.assign(e.dataset,data);e.append(...kids.flat().filter(k=>k!==null&&k!==undefined&&k!==false&&k!==''));return e};
const button=(cls,text,fn)=>el('button',{type:'button',className:cls,textContent:text,onclick:fn});
const won=n=>Number(n).toLocaleString()+'만원',today=()=>new Date(Date.now()+324e5).toISOString().slice(0,10); // 한국 날짜
const status=()=>{const p=el('p',{className:'msg'});p.setAttribute('role','status');return p};
let me=null,mail='',agent=null,dirty=false;
addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()});
app.addEventListener('input',e=>e.target.removeAttribute('aria-invalid')); // 고친 칸의 빨간 테두리를 없앰
const page=(...k)=>{dirty=false;app.replaceChildren(...k.flat().filter(Boolean));scrollTo(0,0)};
const ask=async q=>{const{data,error}=await q;if(error)throw error;return data};
// 오류를 사람 말로
const why=e=>{const m=`${e?.code||''} ${e?.message||''}`;
  return /42501|row-level/.test(m)?'권한이 없어요. 로그인이 끊겼거나 중개사무소 승인이 아직이에요.':/23514/.test(m)?'적은 값 가운데 맞지 않는 것이 있어요. 숫자와 글자 수를 확인해 주세요.':/23505/.test(m)?'이미 등록된 등록번호예요.':/PGRST205|42P01/.test(m)?'아직 준비 중인 기능이에요. 운영자에게 알려 주세요.':'저장하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.'};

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
const num=(name,min,max,v,step=1)=>el('input',{type:'number',inputMode:step<1?'decimal':'numeric',name,min,max,step,required:true,value:v??''});
const text=(name,v,max,more={})=>el('input',{type:'text',name,maxLength:max,value:v??'',...more});
const select=(name,L,v)=>{const s=el('select',{name,required:true},el('option',{value:'',textContent:'고르세요'}),L.map(([k,n])=>el('option',{value:k,textContent:n})));s.value=v===undefined||v===null?'':String(v);return s};
const picks=(legend,name,L,on)=>el('fieldset',{className:'wide'},el('legend',{textContent:legend}),el('div',{className:'picks'},L.map(([k,n])=>el('label',{},el('input',{type:'checkbox',name,value:k,checked:on.includes(k)}),el('span',{textContent:n})))));
const tick=(name,label,on,required=false)=>el('label',{className:'tick'},el('input',{type:'checkbox',name,checked:!!on,required}),el('span',{textContent:label}));
// 빠진 칸을 알려 주고 그 자리로 감
function check(f,msg){
  const bad=[...f.elements].filter(e=>e.willValidate&&!e.checkValidity());
  [...f.elements].forEach(e=>e.removeAttribute('aria-invalid'));if(!bad.length)return true;
  bad.forEach(e=>e.setAttribute('aria-invalid',true));const n=bad[0].labels?.[0]?.textContent||'';
  msg.textContent=`${n.length>30?'확인란':`'${n}'`}을(를) 확인해 주세요.${bad.length>1?` 빠졌거나 잘못된 칸이 ${bad.length}개 있어요.`:''} ${bad[0].validity.valueMissing?'':bad[0].validationMessage}`;bad[0].focus();return false;
}

// ---- 1. 로그인 ----
function login(){
  const msg=status(),b=button('cta','Google로 로그인',async()=>{
    b.disabled=true;sessionStorage.townBack='agent'; // 로그인한 뒤 community/ 주소를 거쳐 이 화면으로 돌아옴(fit/fit.js)
    const{error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('community/',location.href).href,queryParams:{prompt:'select_account'}}});
    if(error){b.disabled=false;msg.textContent='로그인 창을 열지 못했어요. 잠시 뒤 다시 해 주세요.'}
  });
  page(el('h2',{textContent:'외국인 유학생에게 매물을 보여 주세요'}),el('p',{textContent:'개업공인중개사만 가입할 수 있어요. 처음이면 로그인한 뒤 사업자등록증, 중개사무소 등록증, 중개사무소 정보를 내 주세요. 확인하고 나서 매물 올리기를 열어 드려요. 돈은 받지 않아요.'}),b,msg);
}

// ---- 2. 중개사 가입과 중개사무소 정보 ----
// 사업자등록번호의 마지막 숫자가 앞 숫자들과 맞는지(agent.sql의 biz_ok와 같음)
const bizOK=n=>/^\d{10}$/.test(n)&&(10-([...'137137135'].reduce((s,w,i)=>s+w*n[i],0)+Math.floor(n[8]*5/10))%10)%10===+n[9];
const logout=async()=>{await db.auth.signOut({scope:'local'});dirty=false;agent=me=null;login()};
// 가입 서류 칸(key: 표의 칸 이름). 사진은 줄이고 PDF는 그대로 올림. was: 전에 올린 파일, blob: 새로 고른 파일
function paper(name,key){
  const was=agent?.[key],o={key,was,blob:null},msg=status(),pick=el('input',{type:'file',accept:'image/*,application/pdf'}),now=el('p',{className:'dim',textContent:was?'올린 파일이 있어요. 바꿀 때만 다시 골라 주세요.':''});
  pick.setAttribute('aria-label',name+' 고르기');
  pick.onchange=async()=>{
    const f=pick.files[0];pick.value='';if(!f)return;msg.textContent='';
    const pdf=f.type==='application/pdf';if(pdf&&f.size>5242880)return void(msg.textContent='PDF는 5MB까지 올릴 수 있어요.');
    try{o.blob=pdf?f:await shrink(f,[[2400,.85],[2000,.75],[1600,.7]]);dirty=true;now.textContent=`고른 파일: ${f.name}`}catch{msg.textContent='파일을 열지 못했어요. JPG, PNG, PDF로 올려 주세요.'}
  };
  o.need=()=>{msg.textContent=name+'을 올려 주세요.';pick.focus()};
  o.node=el('div',{className:'f wide'},el('span',{textContent:name}),el('span',{className:'file'},el('span',{className:'btn',textContent:'파일 고르기'}),pick),now,el('small',{textContent:'사진이나 PDF. 가입을 확인하는 데만 쓰고 사이트에 공개하지 않아요.'}),msg);return o;
}
function office(){
  const a=agent||{},msg=status(),papers=[paper('사업자등록증','biz_doc'),paper('중개사무소 등록증','reg_doc')],biz=text('biz_no',a.biz_no?.replace(/(...)(..)(.....)/,'$1-$2-$3'),14,{required:true,inputMode:'numeric',placeholder:'예: 123-45-67890'}),go=el('button',{className:'cta',textContent:agent?'저장':'중개사로 가입 신청'});
  const f=el('form',{noValidate:true},el('section',{className:'grid'},
    field('사업자등록번호',biz,'숫자 10자리. 사이트에 공개하지 않아요.',1),papers[0].node,papers[1].node,
    field('중개사무소 이름',text('office',a.office,40,{required:true,minLength:2}),'등록증에 적힌 이름 그대로',1),
    field('대표 공인중개사 이름',text('boss',a.boss,40,{required:true,minLength:2,autocomplete:'name'})),
    field('중개사무소 등록번호',text('reg_no',a.reg_no,30,{required:true,pattern:'[0-9가-힣\\-]{5,30}',placeholder:'예: 29170-2026-00001'})),
    field('사무소 주소',text('addr',a.addr,100,{required:true,minLength:5}),'',1),
    field('사무소 전화번호',text('tel',a.tel,14,{required:true,type:'tel',autocomplete:'tel',pattern:'0[0-9]{1,3}-?[0-9]{3,4}-?[0-9]{4}',placeholder:'예: 062-123-4567'}),'구청에 신고한 번호. 유학생이 이 번호로 연락해요.',1)),
    el('p',{className:'dim',textContent:'중개사무소 이름, 대표 이름, 등록번호, 주소, 전화번호는 매물 화면에 공개돼요.'+(agent?.approved?' 전화번호가 아닌 것을 바꾸면 다시 확인받는 동안 매물이 사이트에서 빠져요.':'')}),
    agent?null:tick('sure','개업공인중개사이고, 적은 정보가 등록증과 같아요.',false,true),go,el('div',{className:'row'},agent?button('btn','취소',home):button('btn','로그아웃',logout)),msg);
  // 숫자가 모자라거나 틀린 번호면 알려 줌
  const seeBiz=()=>biz.setCustomValidity(!biz.value.trim()||bizOK(biz.value.replace(/[\s-]/g,''))?'':'번호를 다시 확인해 주세요.');
  f.oninput=()=>{dirty=true;seeBiz()};seeBiz();
  f.onsubmit=async e=>{
    e.preventDefault();f.querySelectorAll('input[type=text],input[type=tel]').forEach(i=>i.value=i.value.trim());seeBiz();if(!check(f,msg))return;msg.textContent='';const lack=papers.find(p=>!p.blob&&!p.was);if(lack)return lack.need();
    const row=Object.fromEntries(['office','boss','reg_no','addr','tel'].map(k=>[k,f.elements[k].value]));row.biz_no=biz.value.replace(/[\s-]/g,'');papers.forEach(p=>{row[p.key]=p.was});go.disabled=true;
    const sent=[];let saved=false;
    try{
      for(const p of papers)if(p.blob){const path=`${me}/${crypto.randomUUID()}.${p.blob.type==='application/pdf'?'pdf':'jpg'}`;await ask(docs.upload(path,p.blob,{contentType:p.blob.type}));sent.push(path);row[p.key]=path}
      await ask(agent?db.from('agents').update(row).eq('id',me):db.from('agents').insert(row));saved=true;
      const old=papers.filter(p=>p.blob&&p.was).map(p=>p.was);if(old.length)await docs.remove(old).catch(()=>{});
      await load();
    }catch(x){if(sent.length&&!saved)await docs.remove(sent).catch(()=>{});msg.textContent=why(x);go.disabled=false}
  };
  page(el('h2',{textContent:agent?'중개사무소 정보':'공인중개사 가입'}),agent||!mail?null:el('p',{className:'dim',textContent:`가입할 구글 계정: ${mail}`}),f);
}

// ---- 3. 내 매물 ----
const urlOf=p=>box.getPublicUrl(p).data.publicUrl;
async function home(){
  const L=agent.approved?await ask(db.from('listings').select().order('id',{ascending:false})):[];
  const info=el('div',{className:'card'},el('span',{className:'tag'+(agent.approved?'':' wait'),textContent:agent.approved?'승인됨':'확인 중'}),el('b',{textContent:agent.office}),el('p',{className:'dim',textContent:`대표 ${agent.boss} · 등록번호 ${agent.reg_no} · ${agent.tel}`}),
    agent.approved?null:el('p',{textContent:'운영자가 사업자등록증과 중개사무소 등록증을 확인하고 있어요. 승인되면 이 화면에서 매물을 올릴 수 있어요.'}),el('div',{className:'row'},button('btn','정보 고치기',office),button('btn','로그아웃',logout)));
  if(!agent.approved)return page(info);
  page(info,button('cta','매물 올리기',()=>form()),el('h2',{textContent:`내 매물 ${L.length}개`,style:'margin-top:30px'}),L.length?el('p',{className:'dim',textContent:'올리거나 고친 내용은 1~2분 뒤 사이트에 나와요. 거래가 끝나면 바로 내려 주세요.'}):el('p',{className:'dim',textContent:'아직 올린 매물이 없어요.'}),L.map(item));
}
function item(h){
  const open=h.status==='open',msg=status(),run=async(b,work)=>{b.disabled=true;try{await work();await home()}catch(e){msg.textContent=why(e);b.disabled=false}};
  const flip=button('btn',open?'거래 완료 (내리기)':'다시 올리기',()=>run(flip,()=>ask(db.from('listings').update({status:open?'done':'open'}).eq('id',h.id))));
  const del=button('btn del','지우기',()=>{if(confirm(`${h.addr} 월세 ${won(h.rent)} 매물을 지울까요? 사진도 지워지고 되돌릴 수 없어요.`))run(del,async()=>{await ask(db.from('listings').delete().eq('id',h.id));await box.remove(h.photos).catch(()=>{})})});
  return el('div',{className:'card item'},el('img',{src:urlOf(h.photos[0]),alt:'',loading:'lazy'}),
    el('div',{},el('span',{className:'tag'+(h.held?' wait':open?'':' off'),textContent:h.held?'운영자가 숨김':open?'올라가 있음':'거래 완료'}),el('br'),el('b',{textContent:`월세 ${won(h.rent)}`}),el('p',{className:'dim',textContent:`보증금 ${won(h.dep)} · 관리비 ${h.fee>0?won(h.fee):'없음'}`}),el('p',{className:'dim',textContent:`${h.addr} · ${h.area}㎡ · ${h.floor?h.floor+'층':'반지하'}`})),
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
// 외국인 비율이 1% 미만인 동의 매물은 사이트에 나오지 않음(listed.js와 같은 기준)
const rare=code=>{const f=window.FOREIGN?.[code];return!!f&&f[0]/(f[0]+f[1])<.01};
// 지번을 숨기면 지도 위치를 60~120m 옮겨 적음. 원래 자리는 저장하지 않음
const shift=p=>{for(let i=0;i<40;i++){const a=Math.random()*2*Math.PI,d=60+60*Math.random(),y=+(p.y+d*Math.sin(a)/111000).toFixed(5),x=+(p.x+d*Math.cos(a)/90750).toFixed(5);if(dongAt(x,y)?.properties.code===p.code)return{...p,x,y}}return p};
function place(h){
  // spot: 찾은 자리 {x, y, code, town, addr}. 고치는 매물은 주소를 다시 찾지 않으면 그대로 둠
  const o={spot:h?{x:h.x,y:h.y,code:h.code,town:h.town,addr:h.addr,kept:true}:null},msg=status(),map=el('div',{id:'pinmap',hidden:true});
  const q=text('q',h?.addr,100,{placeholder:'예: 북구 용봉로 77 또는 용봉동 300'}),b=button('btn','주소 찾기',()=>look());let pin,view;
  const say=(t,ok)=>{msg.textContent=t;msg.classList.toggle('ok',!!ok)};
  const draw=async()=>{const K=await maps(),at=new K.LatLng(o.spot.y,o.spot.x);map.hidden=false;if(!view){view=new K.Map(map,{center:at,level:3});pin=new K.Marker({map:view})}view.relayout?.();view.setCenter(at);pin.setPosition(at)};
  async function look(){
    const t=q.value.trim();if(!t)return say('주소를 적어 주세요.');b.disabled=true;say('찾는 중이에요…',1);
    try{
      const K=await maps(),r=await new Promise((ok,no)=>new K.services.Geocoder().addressSearch(/광주/.test(t)?t:'광주 '+t,(L,s)=>s===K.services.Status.OK?ok(L):s===K.services.Status.ZERO_RESULT?ok([]):no(Error(s))));
      const hit=r.find(d=>d.address?.main_address_no&&dongAt(+d.x,+d.y));
      if(!hit){o.spot=null;map.hidden=true;return say(r.length?'번지까지 적은 광주 주소만 쓸 수 있어요.':'주소를 찾지 못했어요. 도로명이나 지번을 다시 확인해 주세요.')}
      const a=hit.address,f=dongAt(+hit.x,+hit.y),town=`${a.region_2depth_name} ${a.region_3depth_name}`;
      if(rare(f.properties.code)){o.spot=null;map.hidden=true;return say(`${f.properties.name}은(는) 외국인 주민이 1%가 안 되어 이 사이트에서 다루지 않는 동네예요.`)}
      o.spot={x:+(+hit.x).toFixed(5),y:+(+hit.y).toFixed(5),code:f.properties.code,town,addr:`${town} ${a.main_address_no}${a.sub_address_no?'-'+a.sub_address_no:''}`};
      dirty=true;say(`찾았어요: ${o.spot.addr} (${f.properties.name})`,1);await draw();
    }catch{say('주소 찾기를 열지 못했어요. 잠시 뒤 다시 해 주세요.')}finally{b.disabled=false}
  }
  q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();look()}};
  q.oninput=()=>{if(o.spot){o.spot=null;map.hidden=true;say('주소를 바꿨으면 "주소 찾기"를 눌러 주세요.')}};
  const F=field('주소',q,'번지까지만 적어 주세요. 지도에서 자리를 확인할 수 있어요.',1),w=el('div',{className:'find'});q.replaceWith(w);w.append(q,b);
  o.node=el('div',{className:'wide'},F,msg,map);o.need=()=>{say('"주소 찾기"를 눌러 주소를 확인해 주세요.');q.focus()};return o;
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
  const draw=()=>grid.replaceChildren(...o.L.map((p,i)=>el('figure',{},el('img',{src:p.url,alt:`사진 ${i+1}`}),i?null:el('figcaption',{textContent:'대표'}),el('div',{},i?button('','대표로',()=>{o.L.splice(i,1);o.L.unshift(p);dirty=true;draw()}):null,button('','빼기',()=>{o.L.splice(i,1);dirty=true;draw()})))));
  pick.onchange=async()=>{
    const F=[...pick.files];pick.value='';msg.textContent='';let bad=0;
    for(const f of F){if(o.L.length>=10){msg.textContent='사진은 10장까지 올릴 수 있어요.';break}try{const blob=await shrink(f);o.L.push({blob,url:URL.createObjectURL(blob)});dirty=true}catch{bad++}}
    if(bad)msg.textContent=`사진 ${bad}장을 열지 못했어요. JPG나 PNG로 바꿔 주세요.`;draw();
  };
  draw();o.need=()=>{msg.textContent='사진을 한 장 이상 올려 주세요.';pick.focus()};
  o.node=el('div',{},el('p',{className:'dim',textContent:'실제 그 방의 사진만 올려 주세요. 1~10장, 첫 사진이 대표 사진이에요.'}),el('span',{className:'file'},el('span',{className:'btn',textContent:'사진 고르기'}),pick),grid,msg);return o;
}

// ---- 6. 매물 올리기·고치기 ----
function form(h){
  const v=h||{},has=v.has||[],msg=status(),P=place(h),pic=photos(h),go=el('button',{className:'cta',textContent:h?'고친 내용 저장':'매물 올리기'});
  const kind=select('kind',KIND,v.kind),fee=num('fee',0,200,v.fee,.1),note=el('textarea',{name:'fee_note',maxLength:200,value:v.fee_note||'',placeholder:'예: 일반관리비 7만원, 수도 1만원, 인터넷 2만원'}),noteF=field('관리비 내역',note,'10만원 이상이면 꼭 적어야 해요.',1);
  const move=el('input',{type:'date',name:'move',value:v.move&&v.move>today()?v.move:'',min:today()}),hide=tick('approx','지번을 숨기고 동 이름만 보여 주기 (집주인이 원하지 않을 때)',v.approx),rooms=num('rooms',1,6,v.rooms??1),kit=tick('kitchen','주방이 방과 따로 나뉘어 있어요',has.includes('kitchen')),top=num('top',1,60,v.top),floor=num('floor',0,60,v.floor);
  const bldg=text('bldg',v.bldg?.replace(/동$/,''),8,{pattern:'[0-9A-Za-z가-힣]{1,8}',placeholder:'예: 101'}),bldgF=field('건물 동',bldg,'여러 동이면 꼭 적어 주세요. 한 동뿐이면 비워 두세요. 호수는 적지 마세요.',1,'동');
  const sec=(t,...k)=>el('section',{},el('h3',{textContent:t}),el('div',{className:'grid'},k));
  const f=el('form',{noValidate:true},
    sec('위치',P.node,field('건물 종류',kind,'',1),bldgF,el('div',{className:'wide'},hide)),
    sec('돈',field('월세',num('rent',1,1000,v.rent),'',0,'만원'),field('보증금',num('dep',0,100000,v.dep),'',0,'만원'),field('관리비',fee,'없으면 0',0,'만원'),picks('관리비에 들어 있는 것','bills',BILL,v.bills||[]),noteF),
    sec('방',field('전용면적',num('area',5,500,v.area,.1),'',0,'㎡'),field('방 개수',rooms,'',0,'개'),field('욕실 개수',num('bath',1,5,v.bath??1),'',0,'개'),el('div',{className:'wide'},kit),field('방향',select('face',FACE,v.face)),field('방향을 잰 곳',select('face_by',[['main','안방 (원룸은 방)'],['living','거실']],v.face_by)),field('난방',select('heat',HEAT,v.heat),'',1),picks('가구·가전','has',GOODS,has)),
    sec('건물',field('이 방의 층',floor,'반지하는 0',0,'층'),field('건물 전체 층',top,'',0,'층'),field('사용승인일',el('input',{type:'date',name:'built',required:true,min:'1950-01-01',max:today(),value:v.built||''}),'건축물대장에 적힌 날짜'),field('총 주차대수',num('cars',0,9999,v.cars),'건물 전체. 없으면 0',0,'대'),picks('건물에 있는 것','has',HOUSE,has),el('div',{className:'wide'},tick('illegal','건축물대장에 위반건축물로 적혀 있어요',v.illegal))),
    sec('계약',field('입주 가능한 날',move,'비우면 바로 입주'),field('최소 계약 기간',select('stay',STAY,v.stay??12)),picks('조건','has',DEAL,has),
      el('div',{className:'wide'},tick('foreign','외국인이 계약할 수 있어요 (필수)',h,true),tick('report','외국인이 이 주소로 전입신고·체류지 신고를 할 수 있어요 (필수)',h,true))),
    el('section',{},el('h3',{textContent:'사진'}),pic.node),
    go,el('div',{className:'row'},button('btn','취소',()=>{if(!dirty||confirm('적은 내용을 버리고 나갈까요?'))home()})),msg);
  const sync=()=>{note.required=+fee.value>=10;floor.max=top.value||60;kit.hidden=+rooms.value>1};
  f.oninput=()=>{dirty=true;sync()};sync();
  // 빌라, 아파트, 오피스텔은 광고에 지번을 적어야 해서 단독·다가구만 숨길 수 있음
  const hideOK=()=>{const on=kind.value==='house';hide.hidden=!on;bldgF.hidden=on;if(on)bldg.value='';else f.elements.approx.checked=false};kind.onchange=hideOK;hideOK();
  f.onsubmit=async e=>{
    e.preventDefault();msg.textContent='';sync();
    if(!P.spot)return P.need();if(!check(f,msg))return;if(!pic.L.length)return pic.need();
    const E=f.elements,n=k=>+E[k].value,on=k=>E[k].checked,all=k=>[...f.querySelectorAll(`[name=${k}]:checked`)].map(i=>i.value),approx=on('approx');
    // 지번을 숨겼던 매물을 다시 드러내려면 진짜 주소가 필요함
    if(P.spot.kept&&h.approx&&!approx){P.spot=null;return P.need()}
    const s=approx&&!(P.spot.kept&&h.approx)?shift(P.spot):P.spot;
    const row={y:s.y,x:s.x,code:s.code,town:s.town,addr:approx?s.town:s.addr,bldg:bldg.value.trim()?bldg.value.trim().replace(/동$/,'')+'동':null,approx,kind:kind.value,rent:n('rent'),dep:n('dep'),fee:n('fee'),fee_note:note.value.trim()||null,bills:all('bills'),area:n('area'),rooms:n('rooms'),bath:n('bath'),floor:n('floor'),top:n('top'),built:E.built.value,cars:n('cars'),move:move.value||null,face:E.face.value,face_by:E.face_by.value,stay:n('stay'),heat:E.heat.value,illegal:on('illegal'),
      has:['foreign','report',...all('has'),...(n('rooms')>1||on('kitchen')?['kitchen']:[])]};
    const sent=[];let saved=false;go.disabled=true;msg.classList.add('ok');
    try{
      row.photos=[];
      for(const p of pic.L){
        if(!p.path){msg.textContent=`사진 올리는 중이에요… (${row.photos.length+1}/${pic.L.length})`;const path=`${me}/${crypto.randomUUID()}.jpg`;await ask(box.upload(path,p.blob,{contentType:'image/jpeg'}));sent.push(path);row.photos.push(path)}else row.photos.push(p.path);
      }
      msg.textContent='저장하는 중이에요…';
      if(h){const L=await ask(db.from('listings').update(row).eq('id',h.id).select('id'));if(!L.length)throw{code:'42501'};saved=true;const gone=h.photos.filter(p=>!row.photos.includes(p));if(gone.length)await box.remove(gone).catch(()=>{})}
      else{await ask(db.from('listings').insert(row));saved=true}
      await home();
    }catch(x){
      if(sent.length&&!saved)await box.remove(sent).catch(()=>{}); // 저장하지 못했으면 올린 사진을 치움
      msg.classList.remove('ok');msg.textContent=why(x);go.disabled=false;
    }
  };
  page(el('h2',{textContent:h?'매물 고치기':'매물 올리기'}),f);
}

// ---- 시작 ----
async function load(){
  agent=(await ask(db.from('agents').select().eq('id',me)))[0]||null;
  // 이 브라우저에서 중개사 계정임을 적어 둠. 사이트가 한국어로 열리고 대학교를 묻지 않음(index.html의 broker). 권한은 데이터베이스가 따로 봄
  try{if(agent){localStorage['gj-agent']=me;localStorage['gj-start']='done'}else localStorage.removeItem('gj-agent')}catch{}
  const back=document.querySelector('header a');back.href=agent?'./#me':'./';back.textContent=agent?'‹ 프로필':'‹ 처음으로';
  return agent?home():office();
}
(async()=>{
  try{
    const{data}=await db.auth.getSession(),u=data.session?.user;
    if(location.search||location.hash)history.replaceState(null,'','agent.html');
    if(!u||u.is_anonymous||!u.app_metadata?.providers?.includes('google'))return login();
    me=u.id;mail=u.email||'';await load();
  }catch(e){page(el('p',{textContent:/PGRST205|42P01/.test(e?.code)?why(e):'불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'}),button('btn','다시 열기',()=>location.reload()))}
})();
}
