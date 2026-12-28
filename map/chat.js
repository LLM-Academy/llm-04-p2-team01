// 동네 찾기 챗봇: 하나씩 묻고, 고른 조건에 맞는 동네를 자료에서 골라 최대 3곳 보여 줌
// 답변에 쓰는 자료: data/ 폴더의 공공자료, 커뮤니티 글, data/words.js의 단어 설명. 여기에 없으면 없다고 답함
// index.html의 자료와 함수(U, D, tr, won, COMMON, rents 등)를 함께 씀. 문구는 모두 tr을 거침
(()=>{
// 커뮤니티 글을 읽는 주소와 공개용 키. 누구나 읽을 수 있는 글만 가져옴. 비밀 키는 넣지 않음
const POSTS={url:'https://ajbhchvqyhpxpijgvtls.supabase.co',key:'sb_publishable_MaD3w5ieCXq90kpkcRfXCw_itAaHz_G'};
const MIN=10; // 추천에는 실거래가 이만큼 있는 동네만 씀

// ---------- 자료 ----------
const POOL=!window.RENT||!window.PLACE?[]:Object.keys(RENT).filter(n=>RENT[n].all&&PLACE[n]).map(n=>({n,r:RENT[n].all,p:PLACE[n],dong:n.split(' ')[1]}));
const mid=L=>{const s=[...L].sort((a,b)=>a-b),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
const tripTo=(o,u)=>window.COMMUTE?.[u?.name]?.[o.p[2]];
// 행정동 안의 편의시설 수
const counted=new Map(),stores=o=>{
  const code=o.p[2];
  if(!counted.has(code)){
    const f=D.features.find(f=>f.properties.code===code),P=f?polys(f).flatMap(p=>p[0]):[],X=P.map(q=>q[0]),Y=P.map(q=>q[1]),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Y),d=Math.max(...Y);
    counted.set(code,COMMON.reduce((s,k)=>s+k.all.filter(([y,x])=>x>=a&&x<=b&&y>=c&&y<=d&&inside(f,x,y)).length,0));
  }
  return counted.get(code);
};
const USED=POOL.filter(o=>o.r[2]>=MIN),RENT_MID=USED.length?mid(USED.map(o=>o.r[0])):0;
let shopMid=null;const SHOP_MID=()=>shopMid??=mid(USED.map(stores));

// ---------- 조건과 추천 ----------
const NONE={uni:null,fee:Infinity,dep:Infinity,time:Infinity,by:'mix'}; // time: 분, 또는 'walk'(걸어서 20분 이내)
let c={...NONE},done=new Set,step=null,shown=[],seen=new Set;
const BY={mix:tr('골고루'),cheap:tr('월세가 싼 곳'),near:tr('학교와 가까운 곳'),shop:tr('가게가 많은 곳')};
const fits=(o,c)=>{
  if(o.r[0]>c.fee||o.r[1]>c.dep)return false;
  if(!c.uni||c.time===Infinity)return true;
  const t=tripTo(o,c.uni);return !!t&&(c.time==='walk'?t[3]>0:t[0]<=c.time);
};
const SCORE={cheap:o=>o.r[0],near:(o,c)=>tripTo(o,c.uni)?.[0]??999,shop:o=>-stores(o)};
function ranked(c){
  const L=USED.filter(o=>fits(o,c)),place=k=>{const v=L.map(o=>SCORE[k](o,c));return new Map(L.map((o,i)=>[o,v.filter(x=>x<v[i]).length]))};
  // 골고루: 월세, 통학, 가게 순위를 더해 낮은 순
  const keys=c.by==='mix'?['cheap',...(c.uni&&window.COMMUTE?['near']:[]),'shop']:[c.by],R=keys.map(place),sum=o=>R.reduce((s,m)=>s+m.get(o),0);
  return L.sort((a,b)=>sum(a)-sum(b)||a.r[0]-b.r[0]||b.r[2]-a.r[2]);
}
const upTo=v=>tr`${won(v)}까지`;
const timeName=v=>v==='walk'?tr('걸어서 20분 이내'):tr`${v}분까지`;
const NAME={uni:tr('대학교'),fee:tr('월세'),dep:tr('보증금'),time:tr('통학 시간'),by:tr('중요한 점')};
const summary=()=>[c.uni&&nick(c.uni),c.fee<Infinity&&tr`월세 ${upTo(c.fee)}`,c.dep<Infinity&&tr`보증금 ${upTo(c.dep)}`,c.uni&&c.time!==Infinity&&timeName(c.time),BY[c.by]].filter(Boolean).join(' · ');

// ---------- 커뮤니티 글 ----------
let posts=null,loading=null; // null: 아직, false: 못 불러옴
function loadPosts(){
  if(loading)return loading;
  const stop=new AbortController,timer=setTimeout(()=>stop.abort(),8000);
  return loading=fetch(`${POSTS.url}/rest/v1/posts?select=id,cat,kind,body,gu,dong,area:sample->>area,demo:sample->>name,rent,deposit,good,bad,translated&cat=in.(home,life)&order=created_at.desc&limit=500`,{headers:{apikey:POSTS.key},signal:stop.signal})
    .then(r=>r.ok?r.json():Promise.reject(r.status)).then(L=>{posts=L}).catch(()=>{posts=false;loading=null}).finally(()=>clearTimeout(timer));
}
const said=(p,k)=>p.translated?.[lang]?.[k]||p[k]||'';
const words=p=>[p.body,p.good,p.bad,...Object.values(p.translated||{}).flatMap(t=>[t.body,t.good,t.bad])].filter(Boolean).join(' ');
const alone=n=>new RegExp(`(?<![가-힣])${n.replace(/[.·]/g,'.')}`);
// 이 동네 글: 후기의 동네가 같거나(후기는 행정동, 예시는 법정동 이름), 글에 동 이름이 나옴. 같은 이름의 동이 둘이면 글 내용으로는 짐작하지 않음
function about(o){
  const gu=o.n.split(' ')[0],twin=POOL.some(q=>q!==o&&q.dong===o.dong),is=p=>p.kind==='review'&&(p.area===o.n||p.gu===gu&&(p.dong===o.dong||p.dong===o.p[3]));
  const L=(posts||[]).filter(p=>is(p)||!twin&&p.kind!=='review'&&alone(o.dong).test(words(p)));
  return{all:L.sort((a,b)=>is(b)-is(a)||!!a.demo-!!b.demo),review:L.find(is)};
}

// ---------- 화면 ----------
const el=(tag,cls,...kids)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids.filter(k=>k!==null&&k!==undefined&&k!==false&&k!==''));return e};
const btn=(cls,text,go)=>{const b=el('button',cls,text);b.type='button';b.onclick=go;return b};
const ICON='<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11.5H10L5.5 20v-3.5H4z"/><path d="M8.5 10.8h.01M12 10.8h.01M15.5 10.8h.01"/></svg>',PIN='<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.5s7-6.6 7-12a7 7 0 0 0-14 0c0 5.4 7 12 7 12z"/><path d="M9 10.2 12 7.5l3 2.7v3H9z"/></svg>';
const open_=btn('','',()=>toggle(true));open_.id='botbtn';open_.innerHTML=ICON;open_.setAttribute('aria-label',tr('챗봇으로 동네 찾기'));open_.setAttribute('aria-expanded',false);open_.setAttribute('aria-controls','bot');
const log=el('div','log'),field=el('input'),form=el('form','',field),panel=el('section');
panel.id='bot';panel.hidden=true;panel.tabIndex=-1;panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','both');
log.setAttribute('role','log');log.tabIndex=0;log.setAttribute('aria-label',tr('대화 내용'));
field.placeholder=tr('메시지 쓰기');field.setAttribute('aria-label',tr('메시지 쓰기'));field.maxLength=200;field.autocomplete='off';field.enterKeyHint='send';
const send_=el('button','');send_.type='submit';send_.innerHTML='<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';send_.setAttribute('aria-label',tr('보내기'));form.append(send_);
const face=()=>{const i=el('i','who');i.innerHTML=PIN;return i};
const title=el('b','',tr('동네 찾기 도우미'));title.id='both';
const shut=btn('shut','×',()=>toggle(false));shut.setAttribute('aria-label',tr('닫기'));
panel.append(el('div','top',face(),el('div','',title,el('small','',tr('공공데이터와 커뮤니티 글로 답해요'))),shut),log,form);
document.body.append(open_,panel);

let chips=null,wait=null; // wait: 곧 나올 답 [타이머, 그리는 함수]
const flush=()=>{if(wait){clearTimeout(wait[0]);const go=wait[1];wait=null;go()}};
const clearChips=()=>{chips?.remove();chips=null};
function me(text){flush();clearChips();log.append(el('div','me',text));log.scrollTop=log.scrollHeight}
const typing=()=>{const d=el('div','turn',face(),el('div','says',el('div','say dots',el('span'),el('span'),el('span'))));d.setAttribute('aria-hidden','true');log.append(d);log.scrollTop=log.scrollHeight;return d};
// 답 하나: 말풍선 여러 개 + 고를 버튼. 잠깐 입력 중 표시를 보여 준 뒤 나옴
function bot(parts,options=[]){
  flush();clearChips();
  const dots=typing();
  const go=()=>{
    wait=null;
    const turn=el('div','turn',face(),el('div','says',...parts.map(p=>typeof p==='string'?el('div','say',p):p)));dots.replaceWith(turn);
    // 누르던 버튼이 사라져 초점을 잃었으면 대화창으로 돌려놓음
    if(options.length){chips=el('div','picks',...options.map(([t,f])=>btn('',t,f)));log.append(chips)}
    if(!panel.hidden&&(document.activeElement===document.body||!document.activeElement))log.focus({preventScroll:true});
    // 답이 길면 답의 첫머리부터 보이게
    log.scrollTop=Math.min(log.scrollHeight,turn.offsetTop-56);
  };
  wait=[setTimeout(go,matchMedia('(prefers-reduced-motion:reduce)').matches?0:450),go];
}

// ---------- 묻기 ----------
const pickU=u=>[nick(u),()=>put('uni',u,nick(u))];
const ASK={
  uni:()=>[tr('어느 대학교에 다녀요?'),[...[...U].sort((a,b)=>b.students-a.students).slice(0,6).map(pickU),[tr('다른 대학교'),()=>{me(tr('다른 대학교'));step='uni';bot([tr('아래에서 골라 주세요.')],[...[...U].sort((a,b)=>b.students-a.students).slice(6).map(pickU),noUni])}],noUni]],
  fee:()=>[tr('월세는 얼마까지 괜찮아요? 관리비는 뺀 금액이에요.'),[35,40,50].map(v=>[upTo(v),()=>put('fee',v,upTo(v))]).concat([any('fee')])],
  dep:()=>[tr('보증금은 얼마까지 낼 수 있어요? 나갈 때 돌려받는 돈이에요.'),[200,300,500].map(v=>[upTo(v),()=>put('dep',v,upTo(v))]).concat([any('dep')])],
  time:()=>[tr('학교까지 얼마나 걸려도 괜찮아요?'),['walk',30,45].map(v=>[timeName(v),()=>put('time',v,timeName(v))]).concat([any('time')])],
  by:()=>[tr('무엇이 가장 중요해요?'),Object.keys(BY).filter(k=>k!=='near'||c.uni&&window.COMMUTE).map(k=>[BY[k],()=>put('by',k,BY[k])])]
};
const noUni=[tr('대학교 없이 찾기'),()=>put('uni',null,tr('대학교 없이 찾기'))],any=k=>[tr('상관없어요'),()=>put(k,Infinity,tr('상관없어요'))];
function put(k,v,text){me(text);set(k,v);next()}
function set(k,v){c[k]=v;done.add(k);if(k==='uni'&&!v){c.time=Infinity;done.add('time');if(c.by==='near'){c.by='mix';done.delete('by')}}}
function next(before=[]){
  if(!c.uni&&done.has('uni')||!window.COMMUTE)done.add('time');
  step=['uni','fee','dep','time','by'].find(k=>!done.has(k))||null;
  if(!step)return result(); // 추천에는 조건 요약이 함께 나옴
  const[q,o]=ASK[step]();bot([...before,q],o);
}
function begin(){
  c={...NONE};done=new Set;shown=[];seen=new Set;
  if(!USED.length)return bot([tr('월세 자료를 불러오지 못해 지금은 추천할 수 없어요.')]);
  next([tr('안녕하세요! 몇 가지만 고르면 살 만한 광주 동네를 찾아 드려요.')]);
}

// ---------- 결과 ----------
function reasons(o,c){
  const[rent,,n,,high]=o.r,t=tripTo(o,c.uni),s=stores(o),good=[],bad=[];
  if(t?.[3])good.push(tr`걸어서 다닐 수 있어요 (약 ${t[3]}분)`);
  if(c.fee<Infinity&&rent<c.fee)good.push(tr`월세가 예산보다 ${won(c.fee-rent)} 낮아요`);
  else if(rent<RENT_MID)good.push(tr`광주 동네들의 가운데 값보다 월세가 ${won(RENT_MID-rent)} 낮아요`);
  if(s>=SHOP_MID())good.push(tr`마트, 편의점 같은 가게가 ${s.toLocaleString()}곳 있어요`);
  if(t?.[0]>45)bad.push(tr('통학이 45분 넘게 걸려요'));
  if(t?.[1]==='대중교통'&&t[2])bad.push(tr`학교까지 ${t[2]}번 갈아타요`);
  if(c.fee<Infinity&&high>c.fee)bad.push(tr`4건 중 1건은 월세 ${won(high)} 이상이라 예산을 넘을 수 있어요`);
  else if(rent>RENT_MID)bad.push(tr`광주 동네들의 가운데 값보다 월세가 ${won(rent-RENT_MID)} 높아요`);
  if(s<SHOP_MID())bad.push(tr`가게가 적은 편이에요 (${s.toLocaleString()}곳)`);
  if(n<30)bad.unshift(tr`실거래가 ${n}건뿐이라 실제 월세와 다를 수 있어요`);
  return[good.slice(0,2),bad.slice(0,2)];
}
const demo=()=>el('em','',tr('예시'));
function card(o,i){
  const at={...c},t=tripTo(o,at.uni),[good,bad]=reasons(o,at),{all,review}=about(o),list=(cls,name,L)=>L.length>0&&el('div',cls,el('b','',name),el('ul','',...L.map(x=>el('li','',x)))),opinion=review&&[said(review,'good'),said(review,'bad')].filter(Boolean).join(' / ');
  const link=el('a','',tr('다방에서 방 보기'));link.href=`https://www.dabangapp.com/map/onetwo?m_lat=${o.p[0]}&m_lng=${o.p[1]}&m_zoom=15`;link.target='_blank';link.rel='noopener noreferrer';
  return el('article','say town',el('h3','',(i===undefined?'':i+1+'. ')+o.n),el('p','cost',tr`월세 ${won(o.r[0])}`+' · '+tr`보증금 ${won(o.r[1])}`),
    t&&el('p','',tr`${nick(at.uni)}까지 ${tr(t[1])} 약 ${t[0]}분`),
    list('good',tr('좋은 점'),good),list('bad',tr('아쉬운 점'),bad),
    opinion?el('p','talk',review.demo?demo():null,tr`살아 본 후기: ${opinion}`):posts&&el('p','talk',tr('아직 이 동네 후기가 없어요.')),
    el('div','act',btn('',tr('지도에서 보기'),()=>toMap(o,at)),link,all.length>0&&btn('',tr`커뮤니티 글 ${all.length}개`,()=>{me(tr`${o.n} 커뮤니티 글`);bot([tr`${o.n} 이야기가 나온 글이에요.`,...all.slice(0,3).map(note)],again())})));
}
function note(p){
  const text=[said(p,'body'),said(p,'good')&&tr`좋은 점: ${said(p,'good')}`,said(p,'bad')&&tr`아쉬운 점: ${said(p,'bad')}`].filter(Boolean).join('\n'),L=[...text];
  return el('article','say note',el('p','sort',p.demo?demo():null,p.kind==='review'?tr('후기'):p.kind==='ask'?tr('질문'):tr('생활 정보')),el('p','',L.length>180?L.slice(0,180).join('')+'…':text));
}
const SOURCE=()=>el('p','src',tr('추천은 실거래가 10건 이상인 동네에서만 골라요.')+' '+tr('월세와 보증금은 국토교통부 실거래 신고(40㎡ 이하, 2025.12~2026.12)의 가운데 값이고 관리비는 없어요. 통학 시간은 동 행정복지센터 기준(2026.12 조회), 가게는 행정동 기준(2026.9)이에요.')+(!posts?' '+tr('커뮤니티 글은 지금 불러오지 못했어요.'):''));
function present(L,before){
  shown=L.slice(0,3);shown.forEach(o=>seen.add(o));
  bot([...before,...shown.map(card),SOURCE(),tr('마음에 드는 곳이 있어요? 방의 실제 가격과 상태는 직접 확인해 주세요.')],follow());
}
function result(){
  step=null;seen=new Set;
  const L=ranked(c);
  if(L.length)return present(L,[tr`${summary()} 조건으로 찾은 ${L.length}곳 중 ${Math.min(3,L.length)}곳이에요.`]);
  // 하나만 빼면 몇 곳이 되는지
  shown=[];
  const fix=['fee','dep','time'].filter(k=>c[k]!==Infinity).map(k=>[k,ranked({...c,[k]:Infinity}).length]).filter(f=>f[1]);
  bot([tr`${summary()} 조건에 맞는 동네가 없어요.`,fix.length?tr('조건 하나를 빼면 찾을 수 있어요.'):tr('조건을 여러 개 바꿔야 찾을 수 있어요.')],
    [...fix.map(([k,n])=>[tr`${NAME[k]} 빼기 (${n}곳)`,()=>put(k,Infinity,tr`${NAME[k]} 빼기`)]),[tr('조건 바꾸기'),change],[tr('처음부터'),restart]]);
}
const restart=()=>{me(tr('처음부터'));begin()};
const change=()=>{me(tr('조건 바꾸기'));bot([tr('무엇을 바꿀까요?')],['uni','fee','dep',...(c.uni&&window.COMMUTE?['time']:[]),'by'].map(k=>[NAME[k],()=>{me(NAME[k]);done.delete(k);if(k==='uni'&&!c.uni)done.delete('time');next()}]))};
const follow=()=>[[tr('더 싼 곳'),()=>better('cheap',tr('더 싼 곳'))],...(c.uni&&window.COMMUTE?[[tr('더 가까운 곳'),()=>better('near',tr('더 가까운 곳'))]]:[]),[tr('가게 더 많은 곳'),()=>better('shop',tr('가게 더 많은 곳'))],
  ...(ranked(c).some(o=>!seen.has(o))?[[tr('다른 동네'),()=>{me(tr('다른 동네'));other()}]]:[]),[tr('조건 바꾸기'),change],[tr('처음부터'),restart]];
function other(){const L=ranked(c).filter(o=>!seen.has(o));L.length?present(L,[tr('같은 조건의 다른 동네예요.')]):bot([tr('같은 조건의 동네는 모두 보여 드렸어요.')+' '+tr('조건을 바꾸면 더 찾을 수 있어요.')],follow())}
// 방금 보여 준 곳보다 정말로 더 싼(가까운, 가게 많은) 곳만
function better(k,text){
  if(text)me(text);
  const best=Math.min(...shown.map(o=>SCORE[k](o,c))),L=ranked({...c,by:k}).filter(o=>SCORE[k](o,c)<best);
  if(L.length)return present(L,[{cheap:tr('월세가 더 싼 곳이에요.'),near:tr('학교와 더 가까운 곳이에요.'),shop:tr('가게가 더 많은 곳이에요.')}[k]]);
  bot([{cheap:tr('지금 조건에서는 방금 보여 드린 곳이 가장 싸요.'),near:tr('지금 조건에서는 방금 보여 드린 곳이 가장 가까워요.'),shop:tr('지금 조건에서는 방금 보여 드린 곳에 가게가 가장 많아요.')}[k]+' '+tr('조건을 바꾸면 더 찾을 수 있어요.')],follow());
}
// 말하던 데로 돌아가기: 묻던 중이면 그 질문의 버튼, 추천한 뒤면 다음 버튼
const again=()=>step?ASK[step]()[1]:shown.length?follow():[[tr('조건 바꾸기'),change],[tr('처음부터'),restart]];

// 챗봇 조건을 지도에도 넣고 그 동네를 엶
function toMap(o,at){
  house='all';mode='rent';limit=at.time==='walk'?30:at.time;kinds();modes();limits();
  const money=(id,v)=>{const i=$(`#${id} input`);i.value=Math.min(v,+i.max);slide(id);if(v<Infinity&&most[id]!==v){most[id]=v;$(`#${id} output`).textContent=tr`${won(v)} 이하`}};
  money('fee',at.fee);money('dep',at.dep);choose(at.uni);
  if(!rents().some(q=>q.n===o.n)){limit=Infinity;limits();money('fee',Infinity);money('dep',Infinity);cheap()} // 동네 이름으로 물어본 곳은 조건 밖일 수 있음
  const leave=innerWidth<1100;if(leave)toggle(false);
  stale=asked=true;if(location.hash!=='#map')history.pushState(null,'','#map');route();
  show(rents().find(q=>q.n===o.n),true);
  if(leave)$('#sheet button')?.focus();
}

// ---------- 직접 쓴 말 ----------
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').normalize('NFC');
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const UNIS=U.flatMap(u=>{const e=plain(u.en),w=e.replace(/ (?:national )?university.*$/,'');return[u.name,short(u.name),nick(u),e,...(w!==e&&w!=='gwangju'?[w]:[]),...({광주과학기술원:['지스트','광주과기원'],전남대학교:['전대'],조선대학교:['조대'],광주교육대학교:['교대']}[u.name]||[])].map(n=>[plain(n),u])}).sort((a,b)=>b[0].length-a[0].length);
const NUM='(\\d[\\d,]*(?:\\.\\d+)?)\\s*(천만|백만|만|천|k\\b|nghin|million|trieu|tr\\b)?';
const man=(n,u)=>{n=+n.replace(/,/g,'');return Math.round(u==='만'?n:u==='천만'||u==='천'?n*1000:u==='백만'?n*100:u==='k'||u==='nghin'?n/10:u?n*100:n>=10000?n/10000:n)};
const ANY=/상관\s*없|아무거나|아무\s*데나|다\s*괜찮|^\s*(?:any(?:thing|where)?(?:\s+is)?(?:\s+(?:fine|ok|okay|good))?|no limit)\s*[.!]*\s*$|doesn'?t matter|khong quan trong|bat ky|sao cung duoc/;
// 읽기 좋게 다듬기: 350.000 → 350000, '전남대 말고' 지우기, 30~40 → 40, 금액이 아닌 숫자(2명, 3월) 지우기
const tidyText=s=>plain(s).replace(/\d{1,3}(?:[.,]\d{3})+(?!\d)/g,m=>m.replace(/[.,]/g,'')).replace(/\b(?:no|not) (?:more|over)(?: than)?\b|khong qua\b/g,' ')
  .replace(/[가-힣0-9]+(?:은|는)?\s*(?:말고|빼고|제외하고|아니고)/g,' ').replace(/\b(?:not|except) (?:in |near |at )?[a-z]+(?:-dong| university)?/g,' ')
  .replace(/\d+\s*(?:만|k\b)?\s*원?\s*(?:~|-|–|에서|부터|\bto\b|\bden\b)\s*(?=\d)/g,'')
  .replace(/\d+\s*(?:명|년|월(?!세)|번|개|층|평|일|호|살|(?:people|persons?|years?|months?|rooms?|nguoi|nam|thang|phong)\b)/g,' ');
function read(t){
  const r={};
  for(const[n,u]of UNIS){const m=t.match(new RegExp(/^[a-z]/.test(n)?`\\b${esc(n)}\\b`:`(?<![가-힣])${esc(n)}`));if(m){r.uni=u;t=t.replace(m[0],' ');break}}
  const over=/이상|초과|넘는|at least|more than|tro len/.test(t); // 한도만 다룸. '이상'은 반대 뜻이라 읽지 않음
  const eat=(re,go)=>{const m=t.match(re);if(m){go(m);t=t.replace(m[0],' ')}};
  if(!over){
    eat(/(\d{2,4})\s*만?\s*(?:\/|에)\s*(\d{2,3})(?!\d|\s*분)/,m=>{r.dep=+m[1];r.fee=+m[2]});
    eat(/(\d+)\s*(?:시간|hours?\b|tieng|gio\b)(?:\s*(\d+)\s*(?:분|min\w*|phut)|\s*(반))?/,m=>{r.time=m[1]*60+(m[2]?+m[2]:m[3]?30:0)});
    eat(/(\d+)\s*-?\s*(?:분|min\w*|phut)/,m=>{r.time=+m[1]});
    if(/걸어|도보|\bwalk|\bdi bo/.test(t)&&(r.time===undefined||r.time<=20))r.time='walk';
    // 금액: 바로 앞의 '월세'나 '보증금'에 잇고, 앞에 없으면 바로 뒤의 말에 이음 (월세 40, 350k rent)
    const T=[...t.matchAll(new RegExp(`(보증금|deposit|\\bcoc)|(월세|\\brent|tien thue|gia thue|tien nha)|${NUM}`,'g'))].map(m=>({k:m[1]?'dep':m[2]?'fee':null,v:m[3]&&man(m[3],m[4]),unit:!!m[4]||+String(m[3]).replace(/,/g,'')>=10000,a:m.index,b:m.index+m[0].length}));
    let free=null;
    T.forEach((x,i)=>{
      if(x.k)return;
      const p=T[i-1],q=T[i+1],near=p?.k&&!p.used&&x.a-p.b<=14&&!/없/.test(t.slice(p.b,x.a))?p:q?.k&&!q.used&&q.a-x.b<=8?q:null;
      if(near){near.used=true;r[near.k]=x.v}else free??=x;
    });
    if((step==='fee'||step==='dep'||step==='time')&&r[step]===undefined){
      if(ANY.test(t))r[step]=Infinity;
      else if(free){r[step]=free.v;free=null}
    }else if(free?.unit&&r.fee===undefined&&!step)r.fee=free.v; // 단위까지 적은 금액만 있으면 월세로 봄
  }
  const by=/(?<!비)(?:싼|싸)|저렴|\bcheap|\bre\b/.test(t)?'cheap':/가까운|가까이|\bnear|\bclos/.test(t)?'near':/가게|마트|편의점|\bshops?\b|\bstores?\b|cua hang/.test(t)?'shop':ANY.test(t)||/골고루/.test(t)?'mix':null;
  if(by&&step==='by')r.by=by;
  return[r,by,over];
}
// 동 이름의 로마자 (용봉동 → yongbong). 한글을 쓰기 어려운 사람도 동네 이름으로 물을 수 있게 함
const roman=s=>{
  const A='g kk n d tt r m b pp s ss  j jj ch k t p h'.split(' '),V='a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' '),Z=' k k k n n n t l k m l l l p l m p p t t ng t t k t p t'.split(' ');
  const S=[...s].map(c=>{const x=c.charCodeAt(0)-0xac00;return x<0||x>11171?[c,'','']:[A[x/588|0],V[(x%588)/28|0],Z[x%28]]});
  return S.map(([a,v,z],i)=>{const n=S[i+1]?.[0],p=S[i-1]?.[2];
    if(p==='l'&&(a==='r'||a==='n')||p==='n'&&a==='r')a='l';else if(a==='r'&&(p==='ng'||p==='m'||p==='k'||p==='p'))a='n';
    if(z==='n'&&n==='r')z='l';else if(n==='n'||n==='m'||n==='r')z={k:'ng',t:'n',p:'m'}[z]||z;else if(n==='')z={k:'g',t:'s',p:'b',l:'r'}[z]||z;
    return a+v+z}).join('');
};
const bare=n=>n.replace(/\d+(?=동$)/,''),latin=new Map(POOL.map(o=>[o,roman(bare(o.dong).replace(/동$/,''))]));
function townsIn(t){
  const has=n=>new RegExp(`(?<![가-힣])${esc(n)}`).test(t),gu=L=>{const G=L.filter(o=>t.includes(o.n.split(' ')[0]));return G.length?G:L};
  const same=gu(POOL.filter(o=>has(o.dong)));if(same.length)return same;
  const admin=gu(POOL.filter(o=>has(o.p[3])));if(admin.length)return admin;
  // 운암1동처럼 번호가 붙은 행정동은 번호를 뺀 법정동으로
  const F=D.features.map(f=>f.properties).filter(p=>has(p.name)),by=POOL.filter(o=>F.some(p=>bare(p.name)===o.dong&&o.n.startsWith(p.gu)));if(by.length)return by;
  return POOL.filter(o=>/^[a-z]+$/.test(latin.get(o))&&new RegExp(`\\b${latin.get(o)}(?:\\s*\\d)?[- ]?dong\\b`).test(t));
}
const HANGUL_END=/(?:에서는|에서|에게|한테|으로|이나|까지|부터|은|는|이|가|을|를|에|도|로|와|과|의|요|나요|어요|해요|인가요|있나요|있어요)$/;
const STOP=new Set('많이 나와 나오 있는 있나 있어 없어 어디 어떻 어때 어떤 무엇 뭐예 얼마 추천 알려 주세 해주 좋은 하고 싶어 그리 근처 동네 광주 저는 제가 혹시 정말 the and for are you can how what where which with near there this that have does any please gwangju area room toi minh cho nao cua gan khong duoc nhu the co la o'.split(' '));
function search(text){
  if(!posts)return[];
  const T=[...new Set(plain(text).split(/[^0-9a-z가-힣]+/).map(w=>/[가-힣]/.test(w)?w.replace(HANGUL_END,''):w).filter(w=>w.length>=(/[가-힣]/.test(w)?2:4)&&!STOP.has(w)&&![...STOP].some(s=>/[가-힣]/.test(s)&&w.startsWith(s))))];
  return posts.map(p=>{const b=plain(words(p));return[p,T.filter(w=>/[가-힣]/.test(w)?b.includes(w):new RegExp(`\\b${esc(w)}`).test(b)).length]}).filter((x,_,A)=>x[1]&&x[1]===Math.max(...A.map(y=>y[1]))).sort((a,b)=>!!a[0].demo-!!b[0].demo).slice(0,3).map(x=>x[0]);
}
// 앞말의 답이 끝난 뒤 다음 말을 다룸
let turn=Promise.resolve();
const send=text=>turn=turn.then(()=>reply(text)).catch(()=>bot([tr('문제가 생겼어요. 다시 말해 주세요.')],again()));
async function reply(text){
  text=text.trim();if(!text)return;
  me(text);
  if(!USED.length)return begin();
  const t=tidyText(text);
  if(/처음부터|다시\s*시작|초기화|start over|restart|reset|lam lai|tu dau/.test(t))return begin();
  // 단어 뜻
  const word=(window.WORDS||[]).find(w=>[w.word,...(w.also||[])].some(n=>t.includes(plain(n)))),asksWord=/뜻|뭐예|뭐야|뭔가|뭔데|무엇|무슨\s*말|이란|what (?:is|are|does)|mean|la gi|nghia/.test(t);
  if(asksWord&&word)return bot([`${word.word}: ${word[lang]||word.ko}`],again());
  if(/뜻|(?:이|가|은|는|란|게)\s*(?:뭐예|뭐야|뭔가|뭔데|무엇)|무슨\s*말|\bmean|la gi|nghia/.test(t))return bot([tr('이 단어는 아직 설명 자료가 없어요.')],again());
  // 동네 이름
  const L=townsIn(t).slice(0,3);
  if(L.length){await waitPosts();return bot([...L.map(o=>card(o)),SOURCE()],again())}
  if(D.features.some(f=>new RegExp(`(?<![가-힣])${esc(f.properties.name)}`).test(t)))return bot([tr('이 동네는 월세 실거래가 적어서 알려 드릴 자료가 없어요.')],again());
  // 조건
  const[r,by,over]=read(t),keys=Object.keys(r);
  if(keys.length){
    if(by&&!r.by)r.by=by;if(r.by==='near'&&!(r.uni||c.uni))delete r.by;
    if(r.time!==undefined&&!(r.uni||c.uni)){c.time=r.time;done.add('time');done.delete('uni');delete r.time}
    Object.entries(r).forEach(([k,v])=>set(k,v));
    // 잘못 알아들었으면 바로 알 수 있게 되짚어 줌
    const got=[r.uni&&nick(r.uni),r.fee!==undefined&&(r.fee<Infinity?tr`월세 ${upTo(r.fee)}`:tr('상관없어요')),r.dep!==undefined&&(r.dep<Infinity?tr`보증금 ${upTo(r.dep)}`:tr('상관없어요')),r.time!==undefined&&(r.time===Infinity?tr('상관없어요'):timeName(r.time)),r.by&&BY[r.by]].filter(Boolean);
    return next(got.length?[tr`알겠어요: ${got.join(' · ')}`]:[]);
  }
  if(over&&/\d/.test(t))return bot([tr('저는 "얼마까지"만 찾을 수 있어요. 가장 많이 낼 수 있는 금액을 알려 주세요.')],again());
  if(shown.length&&/다른\s*(?:동네|곳|데)|other (?:area|place)|khu vuc khac/.test(t))return other();
  if(shown.length&&by&&by!=='mix'&&/더|곳|동네|추천|place|area|more|er\b|khu|hon/.test(t)&&(by!=='near'||c.uni))return better(by);
  // 커뮤니티 글
  await waitPosts();
  const found=search(text);
  if(found.length)return bot([tr('커뮤니티에서 비슷한 글을 찾았어요. 이용자가 쓴 글이라 사실과 다를 수 있어요.'),...found.map(note),...(step?[ASK[step]()[0]]:[])],again());
  bot([!posts?tr('커뮤니티 글을 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.'):tr('제가 가진 자료에 없는 내용이에요. 동네 이름, 월세, 통학 시간을 물어봐 주세요.'),...(step?[ASK[step]()[0]]:[])],again());
}
async function waitPosts(){if(posts)return;const d=typing();await Promise.race([loadPosts(),new Promise(r=>setTimeout(r,3000))]);d.remove()}
form.onsubmit=e=>{e.preventDefault();const v=field.value;field.value='';send(v)};

// ---------- 열고 닫기 ----------
// 좁은 화면에서는 챗봇이 화면을 다 덮으므로, 가려진 곳으로 키보드가 가지 않게 함
let covered=[];
function cover(on){covered.forEach(e=>e.inert=false);covered=on?[...document.body.children].filter(e=>e!==panel&&!e.inert&&!/^(?:SCRIPT|DIALOG)$/.test(e.tagName)):[];covered.forEach(e=>e.inert=true);on?panel.setAttribute('aria-modal','true'):panel.removeAttribute('aria-modal')}
small.addEventListener('change',()=>cover(!panel.hidden&&small.matches));
function toggle(on){
  panel.hidden=!on;cover(on&&small.matches);open_.hidden=on;open_.setAttribute('aria-expanded',on);
  if(!on)return open_.focus();
  loadPosts();if(!log.children.length)begin();panel.focus({preventScroll:true});
}
panel.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.stopPropagation();toggle(false)}};
})();
