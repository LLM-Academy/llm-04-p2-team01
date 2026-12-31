// 매물 찜: 카드와 상세의 하트, 프로필 > 찜한 매물. 바뀐 소식은 알림 > 전체에도 나옴. 사이트를 열 때 찜한 매물의 가격이 바뀌었거나 목록에서 내려갔는지 봄(가격 비교는 match.js의 favDiff)
// 두는 곳(favs, keepFavs)은 my-homes.js. {id, at, rent, dep, fee, name, gone, note: {was, at, demo}, read}. 금액은 마지막으로 본 값
const FAV_MAX=30;
const favOf=id=>favs.find(f=>f.id===id),priceOf=o=>({rent:o.rent,dep:o.dep,fee:o.fee}),unreadFavs=()=>favs.filter(f=>f.read===false).length;
window.favCount=()=>favs.length;
function checkFavs(){
  const H=window.HOMES||[];if(!H.length)return; // 자료를 못 읽었을 때 모두 나간 것으로 보지 않게
  for(const f of favs){
    const o=H.find(o=>o.id===f.id);
    if(!o){if(!f.gone&&!unsure(f.id)&&!(f.at>performance.timeOrigin))Object.assign(f,{gone:true,note:{at:Date.now()},read:false});continue}
    if(f.gone)Object.assign(f,{gone:false,note:null,read:true}); // 다시 올라옴
    if(favDiff(f,o))Object.assign(f,{note:{was:priceOf(f),at:Date.now()},read:false},priceOf(o));
  }
  keepFavs();
}
// ---- 찜한 사람 수: 실제로 센 수만 보여 줌(api/saves.js). 나는 빼고 셈. 서버가 없으면 나오지 않음 ----
let crowd={};
async function loadCrowd(){
  if(!window.PUSH_PUBLIC)return;
  try{
    const r=await fetch('api/saves',{signal:AbortSignal.timeout(8000)});if(!r.ok)return;
    for(const[id,saves,alerts]of(await r.json()).list){const me=favOf(id)?1:0;crowd[id]=[Math.max(0,saves-me),Math.max(0,alerts-(me&&pushFor('fav')?1:0))]}
    paintFavs();
  }catch{}
}
const crowdText=id=>{const[s=0,a=0]=crowd[id]||[];return[s&&tr`나 말고 ${s}명이 찜했습니다`,a&&tr`${a}명이 이 방 알림을 받고 있습니다`].filter(Boolean).join(' · ')};
// 로그인하지 않았으면 이름 대신 이 브라우저에서 만든 무작위 번호로 셈. 로그인했으면 계정에 저장한 것으로 셈(push.sql의 home_counts)
function tellSave(id,on){
  if(!window.PUSH_PUBLIC)return;let who;
  try{who=localStorage['gj-who']||=crypto.randomUUID()}catch{return}
  fetch('api/saves',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({who,home:id,on}),keepalive:true}).catch(()=>{});
}
// 회원탈퇴할 때 이 기기의 휴대폰 알림과, 로그인하지 않고 한 찜을 서버에서도 지움(search.js가 부름). 계정에 저장한 찜은 계정과 함께 지워짐
async function forgetHomes(){
  if(!window.PUSH_PUBLIC)return;
  let who;try{who=localStorage['gj-who']}catch{}
  await Promise.allSettled([pushOn?stopPush():pushStop,...(who&&!homeOwner?favs:[]).map(f=>fetch('api/saves',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({who,home:f.id,on:false}),keepalive:true}))]);
}
// ---- 하트 ----
let favSaid='';
function toggleFav(o){
  const was=favs;favSaid='';
  if(favOf(o.id))favs=favs.filter(f=>f.id!==o.id);
  else if(favs.length>=FAV_MAX)favSaid=tr`찜은 ${FAV_MAX}개까지 할 수 있습니다.`;
  else favs=[{id:o.id,at:Date.now(),...priceOf(o),name:titleOf(o),gone:false,note:null,read:true},...favs];
  if(favs!==was&&!keepFavs()){favs=was;favSaid=tr('이 브라우저에 저장하지 못했습니다.')}
  if(favs!==was){if(!homeOwner)tellSave(o.id,!!favOf(o.id));syncPush()}
  paintFavs();badge();redrawTown();
}
const HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z"/></svg>';
function heart(o){
  const b=el('button','heart');b.type='button';b.dataset.heart=o.id;b.innerHTML=HEART;b.onclick=e=>{e.stopPropagation();toggleFav(o);watchPage()};paintHeart(b);return b;
}
function paintHeart(b){const on=!!favOf(+b.dataset.heart);b.classList.toggle('on',on);b.setAttribute('aria-label',on?tr('찜 빼기'):tr('찜하기'));b.title=b.getAttribute('aria-label')}
const paintFavs=()=>{document.querySelectorAll('[data-heart]').forEach(paintHeart);document.querySelectorAll('.favbox').forEach(fillBox)};
// index.html의 목록 카드와 상세(sheet)가 부름
window.favMark=(li,o)=>{if(broker)return;li.append(heart(o));const t=crowdText(o.id);if(t)li.querySelector('.more')?.before(el('small','crowd',t))};
window.favBox=(S,o)=>{const d=el('div','favbox');d.home=o;S.querySelector('strong').after(d);fillBox(d)};
function fillBox(d){
  const o=d.home,on=!!favOf(o.id),b=el('button',on?'keep on':'keep'),t=crowdText(o.id),f=document.activeElement?.closest?.('.favbox')===d;
  b.type='button';b.innerHTML=HEART;b.append(on?tr('찜했습니다'):tr('찜하기'));b.setAttribute('aria-pressed',on);b.onclick=()=>toggleFav(o);
  d.replaceChildren(b);if(t)d.append(el('p','crowd',t));
  const say=favSaid||on&&(pushSaidOf==='fav'&&pushSaid||(pushFor('fav')?tr('가격이 바뀌거나 방이 내려가면 휴대폰으로 알려 드립니다.'):tr('가격이 바뀌거나 방이 내려가면 알림 메뉴에서 알려 드립니다.')));
  if(say){const p=el('p','',say);p.setAttribute('role','status');d.append(p)}
  if(on&&canPush&&!pushFor('fav'))d.append(chip(tr('휴대폰 알림 켜기'),()=>startPush('fav')),el('p','',tr(PRIVATE)));
  if(f)b.focus();
}
const keptText=()=>homeOwner&&(homeFail?tr('지금은 계정에 저장하지 못해서 이 브라우저에만 있습니다.'):tr('내 계정에 저장돼서 같은 계정으로 로그인한 다른 기기에서도 볼 수 있습니다.'));
// ---- 프로필 > 찜한 매물 ----
function favPage(box){
  if(!favs.length)box.append(el('p','none',tr('아직 찜한 매물이 없습니다. 마음에 드는 방의 하트를 눌러 두면 가격이 바뀌거나 방이 내려갈 때 알려 드립니다.')),chip(tr('방 찾으러 가기'),()=>{location.hash=''}));
  else{
    const s=el('section'),n=f=>f.note?.at||0;s.append(el('h2','',tr`찜한 매물 ${favs.length}개`),...[...favs].sort((a,b)=>n(b)-n(a)||b.at-a.at).map(favCard));box.append(s);
    if(canPush||needHome)box.append(pushRow(['fav']));if(DEMO)box.append(favDemo());
  }
  box.append(el('p','fine',keptText()||tr(window.PUSH_PUBLIC?'찜한 매물은 이 브라우저에 저장됩니다. 찜한 사람 수를 세려고 방 번호와 무작위 번호를 서버에도 저장하고, 찜을 빼면 지웁니다.':'찜한 매물은 이 브라우저에만 저장됩니다.')+' '+tr('Google로 로그인하면 다른 기기에서도 볼 수 있습니다.')));
  if(unreadFavs()){favs.forEach(f=>{if(f.read===false){f.read=true;litFavs.add(f.id)}});keepFavs();badge();redrawTown()}
}
const litFavs=new Set();
function favCard(f){
  const d=el('div','newsbox'),o=(window.HOMES||[]).find(o=>o.id===f.id),b=el(f.gone||!o?'div':'button','news'+(f.read===false||litFavs.has(f.id)?' lit':'')+(f.gone?' gone':''));
  if(f.note){const w=el('span','when',dayOf(f.note.at));if(f.note.demo)w.append(' ',el('i','demo',tr('시연')));b.append(w)}
  if(f.gone){
    b.append(el('b','',tr('목록에서 내려간 방입니다')),el('span','',f.name),el('small','',tr('계약됐거나 집주인이 내린 방입니다.')));
    const x=chip(tr('지우기'),()=>{toggleFav({id:f.id});watchPage()});x.className='drop';d.append(b,x);return d;
  }
  const c=f.note?.was&&favDiff(f.note.was,o),t=tripOf(o),say=crowdText(o.id);b.type='button';
  if(c)b.append(el('small',c.down?'ok':'change',`${c.down?tr('가격이 내렸습니다'):tr('가격이 바뀌었습니다')}: ${c.text}`));
  b.append(el('b','',tr`월세 ${won(o.rent)}`),el('span','',`${tr`보증금 ${won(o.dep)}`} · ${o.fee?tr`관리비 ${won(o.fee)}`:tr('관리비 없음')}`),el('small','',`${titleOf(o)} · ${o.area}㎡`));
  if(t)b.append(el('small','',t));if(say)b.append(el('small','crowd',say));
  b.onclick=()=>openHome(o.id,'homes');d.append(b,heart(o));return d;
}
// 시연(주소에 ?demo): 첫 번째 찜한 매물의 월세가 내리거나 방이 내려간 것처럼 보여 줌. 자료는 바꾸지 않음
function favDemo(){
  const d=el('section','demobox'),go=fn=>()=>{const f=favs.find(f=>!f.gone&&!f.note?.demo);if(f){fn(f);f.read=false;keepFavs();badge();redrawTown();watchPage()}};
  d.append(chip(tr('시연: 찜한 매물의 월세가 내린 상황 만들기'),go(f=>{f.note={was:{...priceOf(f),rent:f.rent+3},at:Date.now(),demo:true}})),chip(tr('시연: 찜한 매물이 내려간 상황 만들기'),go(f=>{f.gone=true;f.note={at:Date.now(),demo:true}})));return d;
}
