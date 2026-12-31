// 공인중개사 체험(/try/). 가입하지 않은 중개사에게 보여 주려고, 이 탭에서만 승인된 중개사로 로그인한 것처럼 엶
// 진짜 계정이 아님. 올리고 고친 매물은 이 탭(sessionStorage)에만 있고 서버로 아무것도 보내지 않음. 탭을 닫거나 '체험 끝내기'를 누르면 사라짐
// 화면은 실제 것(index.html, agent.html)을 그대로 쓰고, 데이터베이스 연결만 아래의 가짜로 바꿈
'use strict';
(()=>{
let on=false;try{on=sessionStorage.getItem('gj-try')==='agent'}catch{}
if(!on)return;
const KEY='gj-try-db',own=/agent\.html$/.test(location.pathname);
// ---- 예시 자료 ----
const pic=(wall,floor)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><path fill="${wall}" d="M0 0h400v210H0z"/><path fill="${floor}" d="M0 210h400v90H0z"/><path fill="#fff" stroke="#9fb3bf" stroke-width="6" d="M230 45h120v90H230zM290 45v90"/><rect x="35" y="165" width="180" height="70" rx="10" fill="#fff"/><rect x="35" y="185" width="180" height="55" rx="8" fill="#7ea6bf"/><rect x="45" y="150" width="60" height="32" rx="8" fill="#f4f7f8"/><path fill="#b98d62" d="M255 175h110v12H255zM262 187h8v55h-8zM350 187h8v55h-8z"/><text x="200" y="284" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#0f1419">예시 사진</text></svg>`);
const seed=()=>({n:900003,
  agent:{id:'try',role:'agent',approved:true,office:'체험공인중개사사무소',boss:'김체험',reg_no:'체험-0000-00000',biz_no:'0000000000',biz_doc:'x',reg_doc:'x',addr:'광주광역시 북구 (체험용 주소)',tel:'062-000-0000'},
  listings:[
    {id:900003,status:'open',held:false,y:35.18085,x:126.90114,code:'1230059000',town:'북구 용봉동',addr:'북구 용봉동',bldg:null,approx:true,kind:'house',rent:38,dep:300,fee:5,fee_note:null,bills:['water','net'],area:23.5,rooms:1,bath:1,floor:2,top:4,built:'2016-03-02',cars:6,move:null,face:'S',face_by:'main',stay:6,heat:'gas',illegal:false,has:['foreign','report','bed','desk','closet','fridge','washer','aircon','induction','cctv','lock'],photos:[pic('#e8eef1','#d9c3a5')]},
    {id:900002,status:'open',held:false,y:35.14376,x:126.92489,code:'1221065500',town:'동구 서석동',addr:'동구 서석동',bldg:null,approx:true,kind:'house',rent:45,dep:500,fee:7,fee_note:null,bills:['net'],area:19.8,rooms:1,bath:1,floor:3,top:5,built:'2021-08-20',cars:8,move:null,face:'SE',face_by:'main',stay:12,heat:'gas',illegal:false,has:['foreign','report','bed','fridge','washer','aircon','elev','lock'],photos:[pic('#f3ece4','#c9ae8c')]},
    {id:900001,status:'done',held:false,y:35.18085,x:126.90114,code:'1230059000',town:'북구 용봉동',addr:'북구 용봉동',bldg:null,approx:true,kind:'house',rent:55,dep:1000,fee:5,fee_note:null,bills:['water'],area:42,rooms:2,bath:1,floor:1,top:3,built:'2012-05-11',cars:4,move:null,face:'S',face_by:'living',stay:12,heat:'gas',illegal:false,has:['foreign','report','closet','fridge','aircon','kitchen','parking','two'],photos:[pic('#e6efe6','#cdb491')]}],
  pics:{}});
let D;try{D=JSON.parse(sessionStorage.getItem(KEY))}catch{}D||=seed();
// 사진이 많아 자리가 모자라면 이 화면에만 두고, 다른 화면으로 옮겨 가면 예시 사진으로 보임
const keep=()=>{try{sessionStorage.setItem(KEY,JSON.stringify(D))}catch{try{sessionStorage.setItem(KEY,JSON.stringify({...D,pics:{}}))}catch{}}};
const urlOf=p=>/^data:/.test(p)?p:D.pics[p]||pic('#e8eef1','#d9c3a5');
// ---- 끝내기 ----
function end(){
  try{
    const old=JSON.parse(sessionStorage.getItem('gj-try-old')||'{}');for(const k in old)old[k]===null?localStorage.removeItem(k):localStorage.setItem(k,old[k]);
    ['gj-try','gj-try-old','gj-try-seen',KEY,'keep'].forEach(k=>sessionStorage.removeItem(k));
  }catch{}
  location.href='./';
}
// ---- 가짜 데이터베이스: agent.js가 쓰는 것만 ----
const copy=v=>JSON.parse(JSON.stringify(v));
function from(name){
  let op='select',row,id;
  const run=()=>{
    if(name==='agents'){if(op==='update'){Object.assign(D.agent,row,{approved:true});keep()}return[copy(D.agent)]}
    if(name!=='listings')return[];
    if(op==='select')return copy(D.listings).sort((a,b)=>b.id-a.id);
    if(op==='insert')D.listings.push({...copy(row),id:++D.n,status:'open',held:false});
    if(op==='update')D.listings.filter(l=>l.id===id).forEach(l=>Object.assign(l,copy(row)));
    if(op==='delete')D.listings=D.listings.filter(l=>l.id!==id);
    keep();return[{id}];
  };
  const q={select:()=>q,order:()=>q,eq:(k,v)=>{id=v;return q},insert:r=>{op='insert';row=r;return q},update:r=>{op='update';row=r;return q},upsert:()=>{op='none';return q},delete:()=>{op='delete';return q},
    then:(ok,no)=>Promise.resolve().then(()=>({data:run(),error:null})).then(ok,no)};
  return q;
}
const small=async blob=>{const i=await createImageBitmap(blob),k=Math.min(1,560/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.7)};
const store=name=>({
  // 가입 서류는 어디에도 두지 않음
  upload:async(path,blob)=>{if(name==='photos'){D.pics[path]=await small(blob);keep()}return{data:{path},error:null}},
  remove:async L=>{L.forEach(p=>delete D.pics[p]);keep();return{data:[],error:null}},
  getPublicUrl:p=>({data:{publicUrl:urlOf(p)}})});
const client={from,storage:{from:store},auth:{getSession:async()=>({data:{session:{user:{id:'try',email:'',app_metadata:{providers:['google']}}}}}),signOut:async()=>{end();return new Promise(()=>{})}}};
// ---- 사이트가 부르는 것 ----
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const act=(text,fn,cls)=>{const b=make('button',text,cls);b.type='button';b.onclick=fn;return b};
window.TRY={user:{id:'try'},end,
  // 거래 중인 내 매물(value.js)
  knows:()=>true,myListings:async()=>copy(D.listings.filter(l=>l.status==='open')),
  // 유학생이 보는 지도와 목록에 붙일 모양(listed.js). supabase/owner.sql의 listed와 같음
  listed:()=>D.listings.filter(l=>l.status==='open').map(l=>({id:1e5+l.id,y:l.y,x:l.x,code:l.code,town:l.town,kind:l.kind,rent:+l.rent,dep:+l.dep,fee:+l.fee,bills:l.bills,area:+l.area,rooms:l.rooms,bath:l.bath,floor:l.floor,top:l.top,year:+l.built.slice(0,4),from:l.move||'',face:l.face,stay:l.stay,heat:l.heat,by:'agent',has:l.has,
    real:{addr:[l.addr,l.bldg].filter(Boolean).join(' '),approx:l.approx,built:l.built,cars:l.cars,feeNote:l.fee_note,faceBy:l.face_by,illegal:l.illegal,photos:l.photos.map(urlOf),office:D.agent.office,boss:D.agent.boss,reg:D.agent.reg_no,at:D.agent.addr,tel:D.agent.tel}})),
  // 프로필의 '내 계정'(search.js)
  account:B=>B.replaceChildren(make('p',`${D.agent.office} (체험용 계정)`),make('p','실제 계정이 아닙니다. 체험에서 바꾼 것은 저장되지 않습니다.','dim'),act('체험 끝내기',end,'btn'))};
// ---- 위쪽 띠와 안내 ----
const css=make('style',`#trybar{position:fixed;z-index:9999;inset:0 0 auto;display:flex;align-items:center;justify-content:center;gap:12px;height:44px;padding:0 12px;background:#0f1419;color:#fff;font:700 13px/1.3 'Noto Sans KR',sans-serif;word-break:keep-all}
#trybar button{flex:none;min-height:36px;padding:4px 16px;border:1px solid #fff;border-radius:999px;background:none;color:#fff;font:inherit;cursor:pointer}
html{padding-top:44px}
.tryask{width:min(92vw,440px);max-height:calc(100dvh - 60px);overflow:auto;padding:24px;border:0;border-radius:16px;box-shadow:0 4px 18px #0f141922;color:#0f1419;font:500 15px/1.6 'Noto Sans KR',sans-serif;word-break:keep-all}
.tryask::backdrop{background:#0008}.tryask h2{margin:0 0 8px;font-size:20px;line-height:1.4}.tryask p{margin:8px 0}.tryask ul{margin:8px 0;padding-left:20px;list-style:disc}.tryask li{padding:0;border:0}
.tryask blockquote{margin:12px 0;padding:12px;border-radius:12px;background:#f1f4f5}.tryask small{color:#536471}
.tryask button{display:block;width:100%;min-height:44px;margin-top:12px;padding:8px 20px;border:1px solid #7c8a96;border-radius:999px;background:#fff;color:#0f1419;font:700 16px/1.4 'Noto Sans KR',sans-serif;cursor:pointer}.tryask button.main{border-color:#0f1419;background:#0f1419;color:#fff}
${own?'body>header{top:44px}':'body{height:calc(100dvh - 44px)!important}#dock a:nth-child(3),#dock a:nth-child(4){display:none!important}'}`);
document.head.append(css);
function ask(title,body,buttons){
  const d=make('dialog','','tryask'),h=make('h2',title);h.id='tryask';d.setAttribute('aria-labelledby','tryask');d.append(h,...body,...buttons.map(([t,fn],i)=>act(t,()=>{d.close();fn?.()},i?'':'main')));
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
const list=L=>{const u=make('ul');u.append(...L.map(t=>make('li',t)));return u};
const letter=()=>{const q=make('blockquote','안녕하세요. 이 방을 이번 주 토요일에 볼 수 있을까요? 외국인등록증은 있어요.');q.append(document.createElement('br'),make('small','예시 문의'));
  ask('문의는 이렇게 옵니다',[make('p','유학생이 매물 화면에서 베트남어나 영어로 적으면 한국어로 바뀌어 메시지로 옵니다.'),q,make('p','한국어로 답장하면 유학생은 자기 언어로 번역해서 읽을 수 있습니다.')],[['닫기']])};
document.addEventListener('DOMContentLoaded',()=>{
  const bar=make('div');bar.id='trybar';bar.setAttribute('role','region');bar.setAttribute('aria-label','체험 안내');bar.append(make('span','체험 중 · 올린 매물은 이 화면에서만 보입니다'),act('끝내기',end));document.body.prepend(bar);
  if(own)return;
  // 서버와 커뮤니티로 가는 길을 막음. AI를 쓰는 곳은 '지금은 쓸 수 없습니다'로, 검색은 늘 시세 비교로
  const none=async()=>undefined;window.inTown=none;window.inAuth=none;window.askAI=async()=>new Response('{}',{status:503});
  const see=window.valueSeek;if(see)window.valueSeek=t=>see(t,true);
  let seen;try{seen=sessionStorage.getItem('gj-try-seen');sessionStorage.setItem('gj-try-seen','1')}catch{}
  if(!seen)ask('광주 외국인 유학생에게 매물을 보여 주는 사이트입니다',[make('p','공인중개사로 로그인한 화면을 가입 없이 둘러볼 수 있습니다.'),list(['매물을 하나씩, 또는 엑셀로 한 번에 올립니다.','내 매물 월세를 주변 실거래와 견줘 봅니다.','유학생은 베트남어나 영어로 매물을 봅니다.']),make('p','체험용이라 실제로 올라가지 않으니 편하게 눌러 보세요.')],
    [['매물 올리기·관리 보기',()=>{location.href='agent.html'}],['시세 비교 먼저 보기']]);
});
if(own){
  window.supabase={createClient:()=>client};window.keepAgree=async()=>true;
  // 받은 문의는 실제 메시지라 체험에서는 예시를 보여 줌
  document.addEventListener('click',e=>{if(e.target.closest?.('button')?.textContent==='받은 문의 보기'){e.preventDefault();e.stopImmediatePropagation();letter()}},true);
}
})();
