// 시연판: 홈을 챗봇으로 바꾼 화면. 주소에 ?chat을 붙일 때만 켜짐
// 문장은 chat.js의 parse가 정해 둔 말로 읽음(AI 아님). 조건은 추천·지도 화면과 같은 것을 씀
{
const FACEPIN='<svg viewBox="0 0 38 46" aria-hidden="true"><path fill="#0b66a8" d="M19 0a19 19 0 0 0-19 19c0 12 11 18 19 27 8-9 19-15 19-27A19 19 0 0 0 19 0z"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M13 14v2M25 14v2M11.5 23c4 5 11 5 15 0"/></g></svg>';
const P=el('section','page');P.id='askp';
P.innerHTML=`<div class="first"><div class="hi">${FACEPIN}<div><b>${tr('동네 찾기 챗봇')}</b><small>${tr('실거래 월세와 통학 시간으로 골라요')}</small></div></div><h2>${tr('어떤 동네를 찾고 있어요?')}</h2></div>
<div id="alog" role="log"></div>
<form id="aform"><textarea maxlength="300" enterkeyhint="send" aria-label="${tr('찾는 동네를 적어 주세요')}" placeholder="${tr('학교, 월세, 통학 시간을 편하게 적어 주세요.')}"></textarea><button aria-label="${tr('보내기')}"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>
<div class="first pickone"><b>${tr('쓰기 어려우면 학교부터 골라 주세요')}</b></div>
<div class="first eg"></div>`;
$('#hero').after(P);
const hand=el('button','',tr('직접 고르기'));hand.id='hand';$('header').append(hand);
const side=on=>{document.body.classList.toggle('byask',on);hand.textContent=tr(on?'직접 고르기':'챗봇으로 찾기')};
hand.onclick=()=>side(!document.body.classList.contains('byask'));side(true);

const log=P.querySelector('#alog'),box=P.querySelector('textarea'),done=new Set(); // done: 이미 답했거나 넘어간 질문
VAL.flat=[()=>tr('갈아타지 않는 곳'),o=>!picked||!(tripTo(o)?.[2]>0)];

// 큰 대학 6곳은 바로, 나머지는 펼쳐서 고름
const unis=go=>{const b=L=>L.map(u=>chip(nick(u),()=>go(u))),d=row(b(U.slice(0,6)));d.append(chip(tr`다른 대학교 ${U.length-6}곳`,e=>e.currentTarget.replaceWith(...b(U.slice(6)))));return d};
P.querySelector('.pickone').append(unis(u=>tap(nick(u),()=>uni(u))));
P.querySelector('.eg').append(...[['한국어','ko','전남대 다녀요. 월세 40만원까지, 30분 안에 가고 싶어요.'],['Tiếng Việt','vi','Mình học Chonnam, tiền thuê dưới 400.000 won.'],['English','en','Cheap area near Honam University, please.']].map(([n,l,s])=>{const b=el('button');b.type='button';b.append(el('small','',n),el('span','',s));b.lang=l;b.onclick=()=>hear(s);return b}));

const uni=u=>{if(u!==picked)pick(u);done.add('uni')};
const add=(...k)=>{log.append(...k);P.classList.add('on');box.placeholder=tr('더 물어보세요');requestAnimationFrame(()=>log.scrollTop=k[0].offsetTop-log.offsetTop-12)};
const turn=(lines,...rest)=>{const d=el('div','turn'),s=el('div','say');d.innerHTML=FACEPIN;s.append(...[lines].flat().filter(Boolean).map(t=>el('p','',t)));d.append(s,...rest.filter(Boolean));add(d);return d};
let put=null; // 카드에서 매물을 보러 갈 때 잠깐 더한 동네. 다시 대화하면 뺌
const freeze=()=>{if(put&&extra.get('place')===put){extra.delete('place');refresh()}put=null;log.querySelectorAll('.chips button').forEach(b=>b.disabled=true)}; // 지난 질문은 다시 누르지 못하게
// 정해진 답을 누름
function tap(text,go){freeze();add(el('div','said tap',text));go();next()}

// 알아들은 부분을 원래 문장에서 찾아 색칠. 성조 부호와 대소문자를 뺀 글자 위치를 원래 글자 위치로 되돌림
const NAME={uni:'대학교',fee:'월세',dep:'보증금',limit:'통학',order:'순서',forms:'방 구조'};
const SET={walk:'통학',time:'통학',flat:'통학',place:'동네',house:'건물',talk:'상담 언어',move:'입주',stay:'계약 기간',total:'월세+관리비',fee:'관리비',rentMin:'월세',depMin:'보증금',areaMin:'면적',areaMax:'면적',floorMin:'층',floorMax:'층',age:'지은 해'};
function paint(text,hits){
  const src=text.normalize('NFC'),at=[];let p='';[...src].forEach((c,i,a)=>{const q=plain(c);p+=q;for(let k=0;k<q.length;k++)at.push(i)});
  const cs=[...src],took=Array(p.length).fill(null);
  hits.forEach(([m,k,id])=>{
    let i=-1;const find=s=>{for(let j=p.indexOf(s);j>=0;j=p.indexOf(s,j+1))if(!took[j]&&!took[j+s.length-1])return j;return -1};
    let s=m;i=find(s);if(i<0){s=m.replace(/,(?=\d{3})/g,'.');i=find(s)}if(i<0&&/학교/.test(m)){s=m.replace(/\s*학교\s*/,' ').trim();i=s?find(s):-1}if(i<0)return;
    const tail=p.slice(i+s.length).match(/^\s?(?:곳|순|만\s?원|원|won\b|까지|이하|이내|안에|안|미만|보다 싼)+/);
    const e=i+s.length+(tail&&!took[i+s.length]?tail[0].length:0),h={k:tr(NAME[k]||SET[id]||'조건')};for(let j=i;j<e;j++)took[j]=h;
  });
  const d=el('div','said');let j=0;
  while(j<p.length){const h=took[j];let e=j;while(e<p.length&&took[e]===h)e++;const t=cs.slice(at[j],e<p.length?at[e]:cs.length).join('');if(h){const m=el('mark','',t);m.append(el('small','',h.k));d.append(m)}else d.append(t);j=e}
  return d;
}
// 자료가 없어 못 찾는 말. 못 알아들은 척하지 않고 알려 줌
const MISS=[['조용한 곳',/조용|시끄|소음|quiet|noise|noisy|yen tinh|\bon ao/],['안전한 곳',/안전|치안|위험|safe\w*|crime|an toan|an ninh khu/],['공원이나 놀 곳',/공원|산책|카페|술집|놀\s*곳|\bparks?\b|\bcafes?\b|cong vien/],['같은 나라 친구',/(?:베트남|중국|우즈벡\S*|네팔|몽골|외국)\S*\s*(?:친구|사람)\S*\s*많|people from my country|nguoi viet/],['아르바이트',/알바|아르바이트|일자리|part[- ]?time|lam them/]];
// 문장을 읽음
function hear(text){
  text=text.trim();if(!text)return;box.value='';freeze();
  const r=parse(text),t=plain(text),miss=MISS.filter(m=>m[1].test(t)).map(m=>tr(m[0]));
  const m=t.match(/(?:안|않고)?\s*(?:갈아타지\s*않\S*|환승\s*(?:없\S*|안\s*\S*)|안\s*갈아\S*)|(?:no|without) (?:a )?transfers?|direct bus|khong (?:phai )?(?:chuyen|doi) (?:xe|tuyen)/);
  if(m){r.set.set('flat',true);r.hits.push([m[0].trim(),'set','flat'])}
  if(/동네\s*(?:상관\s*없|아무)/.test(t))extra.delete('place');
  if(r.reset){done.clear();add(el('div','said tap',text));apply(r);picked=null;$('#uni').value='';next();return}
  if(clinicAsk(t))return;
  // 학교 없이 통학부터 말하면 조건은 받아 두고 학교를 물음
  apply(r);
  if(r.uni)done.add('uni');if(r.fee!==undefined||r.set.has('total'))done.add('fee');if(r.limit!==undefined||['walk','time','flat'].some(k=>r.set.has(k))||r.order==='near')done.add('limit');if(r.forms)done.add('form');
  refresh();add(paint(text,r.hits));
  const n=r.hits.length,off=r.del.size;
  if(!n&&!off)return turn([miss.length?tr`${miss.join(', ')}: 아직 자료가 없어서 찾을 수 없어요.`:tr('이 말은 아직 못 알아들었어요.'),tr('아래에서 골라 주셔도 돼요.')]),next(true);
  next(false,[tr`${n}가지를 알아들었어요.`,miss.length&&tr`${miss.join(', ')}: 아직 자료가 없어서 빼고 찾았어요.`]);
}
const clinicAsk=t=>{
  if(!window.HOSPITAL||!/병원|의사|아파|hospital|doctor|benh vien|bac si/.test(t))return false;
  add(el('div','said',t));turn(tr('병원은 추천 화면의 챗봇에서 찾아 드려요.'),row([chip(tr('추천 화면으로 가기'),()=>leave())]));return true};

// 빠진 것만 하나씩 물음. 다 있으면 결과
function next(quiet,said){
  const free=tr('상관없음'),ask=(id,q,L)=>turn([...(said||[]),q],row(L.map(([t,go])=>chip(t,()=>tap(t,()=>{go();done.add(id);refresh()})))));
  if(!done.has('uni')&&!picked)return turn([...(said||[]),tr('어느 대학교에 다녀요?')],(()=>{const d=unis(u=>tap(nick(u),()=>uni(u)));d.append(chip(tr('아직 몰라요'),()=>tap(tr('아직 몰라요'),()=>{done.add('uni').add('limit')})));return d})());
  if(!done.has('fee')&&most.fee===Infinity)return ask('fee',tr('월세는 얼마까지 괜찮아요?'),[30,40,50].map(v=>[tr`${won(v)} 이하`,()=>slide('fee',v)]).concat([[free,()=>slide('fee',Infinity)]]));
  if(picked&&window.COMMUTE&&!done.has('limit')&&limit===Infinity)return ask('limit',tr('학교까지 얼마나 걸려도 괜찮아요?'),[30,45].map(v=>[tr(v+'분 이내'),()=>{limit=v;limits();legend()}]).concat([[tr('걸어서 20분'),()=>extra.set('walk',20)],[free,()=>{}]]));
  result(said);
}
// 동네(법정동)로 묶음. 월세는 실거래 가운데 값, 통학은 맞는 매물의 가운데 값
function towns(){
  const g=new Map();rents().forEach(o=>(g.get(o.town)||g.set(o.town,[]).get(o.town)).push(o));
  const mid=L=>L[Math.floor((L.length-1)/2)];
  // 실거래 자료는 40㎡ 이하 원룸 크기라 투룸 이상을 고르면 쓰지 않음
  const big=forms.size&&![...forms].some(f=>f[0]==='1')||extra.get('house')==='apt';
  return[...g].map(([town,L])=>{const R=!big&&window.RENT?.[town]?.all,t=picked&&mid(L.map(tripTo).filter(Boolean).sort((a,b)=>a[0]-b[0]));return{town,L,real:R,rent:R?R[0]:mid(L.map(o=>o.rent).sort((a,b)=>a-b)),trip:t||null}})
    .sort((a,b)=>order==='near'&&picked?(a.trip?.[0]??999)-(b.trip?.[0]??999)||a.rent-b.rent:a.rent-b.rent||(a.trip?.[0]??999)-(b.trip?.[0]??999));
}
const leave=(place,o)=>{asked=true;if(place&&!extra.has('place'))extra.set('place',put=place);refresh();location.hash='list';if(o)setTimeout(()=>show(o))};
function card(T,i){
  const a=el('article'),good=[],bad=[],cap=most.fee,ul=el('ul');
  a.append(el('h3','',`${i+1}. ${T.town}`),el('span','dim',T.real?tr`월세 보통 ${won(T.rent)} (실거래)`:tr`예시 매물 월세 ${won(T.rent)}`));
  if(T.trip)a.append(el('span','dim',T.trip[3]?tr`학교까지 걸어서 약 ${T.trip[0]}분`:tr`학교까지 약 ${T.trip[0]}분`));
  if(T.real&&cap<Infinity&&cap-T.rent>=3)good.push(tr`월세가 예산보다 ${won(cap-T.rent)} 낮아요`);
  if(T.real&&cap<Infinity&&T.rent>cap)bad.push(tr`보통 월세는 예산보다 ${won(T.rent-cap)} 높아요`);
  if(T.trip)T.trip[3]?good.push(tr('걸어서 갈 수 있어요')):T.trip[2]?bad.push(tr`학교까지 ${T.trip[2]}번 갈아타요`):good.push(tr('학교까지 갈아타지 않아요'));
  if(T.real&&T.real[2]<30)bad.push(tr`실거래가 ${T.real[2]}건뿐이에요`);
  good.forEach(t=>ul.append(el('li','',t)));bad.forEach(t=>ul.append(el('li','no',t)));a.append(ul);
  T.L.slice(0,2).forEach(o=>{const b=chip('',()=>leave(T.town.split(' ')[1],o));b.append(el('b','',tr`월세 ${won(o.rent)}`),` · ${typeOf(o)} · ${o.area}㎡`);a.append(b)});
  const all=chip(tr`매물 ${T.L.length}개 보기`,()=>leave(T.town.split(' ')[1]));all.className='all';a.append(all);return a;
}
function result(said){
  const T=towns(),n=rents().length;
  if(!T.length){
    const fix=[...extra].map(([id,v])=>[nameOfCond(id,v),rents(id).length,()=>extra.delete(id)]);
    if(most.fee<Infinity)fix.push([tr('월세'),rents('rent').length,()=>slide('fee',Infinity)]);
    if(most.dep<Infinity)fix.push([tr('보증금'),rents('dep').length,()=>slide('dep',Infinity)]);
    if(limit<Infinity)fix.push([tr('통학 시간'),rents('limit').length,()=>{limit=Infinity;limits();legend()}]);
    if(forms.size)fix.push([tr('방 구조'),rents('form').length,()=>{forms.clear();kinds()}]);
    const ok=fix.filter(f=>f[1]).sort((a,b)=>b[1]-a[1]).slice(0,4);
    return turn([...(said||[]),tr('조건에 모두 맞는 동네가 없어요.'),ok.length?tr('조건 하나를 빼면 볼 수 있어요.'):tr('조건을 여러 개 빼야 볼 수 있어요.')],row([...ok.map(([m,c,go])=>{const t=tr`${m} 빼기 (${c}개)`;return chip(t,()=>tap(t,()=>{go();refresh()}))}),chip(tr('처음부터'),()=>hear('초기화'))]));
  }
  const top=T.slice(0,3),by=order==='near'&&picked?tr('학교에서 가까운'):tr('월세가 싼');
  const g=el('div','towns');g.append(...top.map(card));
  turn([...(said||[]),T.length>3?tr`맞는 동네 ${T.length}곳 중 ${by} ${top.length}곳이에요.`:tr`맞는 동네는 ${T.length}곳이에요.`,tr('매물은 모두 시험용 예시예요.')],g);
  more(T,n);
}
// 결과 뒤에 좁힐 만한 것 하나만 더 물음
function more(T,n){
  const see=chip(tr`맞는 매물 ${n}개 모두 보기`,()=>leave()),yesno=(id,q,L)=>turn(q,row([...L.map(([t,go])=>chip(t,()=>tap(t,()=>{go();done.add(id);refresh()}))),chip(tr('괜찮아요'),()=>{done.add(id);freeze();add(el('div','said tap',tr('괜찮아요')));more(T,n)}),see]));
  if(picked&&!done.has('flat')&&!extra.has('flat')&&T.slice(0,3).some(t=>t.trip?.[2]>0)&&T.some(t=>t.trip&&!t.trip[2]))yesno('flat',tr`${T.slice(0,3).flatMap((t,i)=>t.trip?.[2]>0?i+1:[]).join(', ')}번 동네는 갈아타야 해요. 갈아타지 않는 곳만 볼까요?`,[[tr('갈아타지 않는 곳만'),()=>extra.set('flat',true)]]);
  else if(!done.has('form')&&!forms.size)yesno('form',tr('방 구조도 고를까요?'),FORMS.map(([k,t])=>[t,()=>{forms.add(k);kinds()}]));
  else if(!done.has('foreign')&&!extra.has('foreign')&&!extra.has('passport'))yesno('foreign',tr('외국인 계약이 되는 매물만 볼까요?'),[[tr('외국인 계약 가능'),()=>extra.set('foreign',true)],[tr('여권으로 계약 가능'),()=>extra.set('passport',true)]]);
  else turn(tr('더 필요한 조건은 아래에 적어 주세요.'),row([see,chip(tr('처음부터'),()=>hear('초기화'))]));
  // 새 결과의 처음이 보이게
  const R=[...log.querySelectorAll('.towns')].at(-1)?.parentNode;requestAnimationFrame(()=>requestAnimationFrame(()=>{const said=R?.previousElementSibling||R;if(said)log.scrollTop=said.offsetTop-log.offsetTop-12}));
}
P.querySelector('form').onsubmit=e=>{e.preventDefault();hear(box.value)};
box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();hear(box.value)}};
}
