// 챗봇: 적은 말에서 조건을 찾아 매물을 거름. 정해 둔 말(room.js)로 먼저 읽고, 못 읽은 말과 바람은 story.js가 커뮤니티 글에서 찾음. 다른 언어는 번역해 읽음
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').normalize('NFC');
const MONEY='(\\d[\\d,]*(?:\\.\\d+)?)(?![\\d,]*\\d|\\s*(?:개월|개|평|층|분|년|월|일|인|번|min|month|m2|㎡|phut|thang|year|people|nguoi))\\s*(만|k\\b|nghin|million|trieu)?\\s*(?:원|won)?';
const toMan=(n,u)=>{n=+n.replace(/,/g,'');return u==='만'?n:u==='k'||u==='nghin'?n/10:u?n*100:n>=10000?n/10000:n};
const OVER=/이상|부터|초과|넘는|over|at least|more than|or more|tren|tro len/;
const MONTH=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
// 대학 이름: 긴 이름부터
const UNI=U.flatMap(u=>{const e=plain(u.en),w=e.replace(/ (?:national )?university.*$/,'');return[u.name,short(u.name),e,...(w!==e&&w!=='gwangju'?[w]:[]),...({광주과학기술원:['지스트','광주과기원'],전남대학교:['전대'],광주교육대학교:['교대']}[u.name]||[])].map(n=>[plain(n),u])}).sort((a,b)=>b[0].length-a[0].length);
const PLACES=[...new Set([...D.features.flatMap(f=>[f.properties.name,f.properties.gu]),...[...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)].map(t=>t.split(' ')[1])])].sort((a,b)=>b.length-a.length);
const GU={'dong-gu':'동구','seo-gu':'서구','nam-gu':'남구','buk-gu':'북구','gwangsan-gu':'광산구',상무지구:'치평동'};
// 말 → {set: 더할 조건, del: 뺄 조건, uni, fee, dep, limit, order, reset}
function parse(text){
  let t=' '+plain(text).replace(/\d{1,3}(?:\.\d{3})+(?![\d.])/g,n=>n.replace(/\./g,',')).replace(/(\d+)?\s*천\s*만/g,(_,n)=>(n||1)*1000+'만').replace(/(\d+)?\s*백\s*만/g,(_,n)=>(n||1)*100+'만').replace(/₩\s*/g,'')+' ';
  const r={set:new Map(),del:new Set(),hits:[]}; // hits: 알아들은 말 [글자, 종류]. 홈 챗봇이 색으로 보여 줌
  const now=()=>[r.uni,r.fee,r.dep,r.limit,r.order,r.forms,r.set.size?[...r.set].join('|'):'',[...r.del].join()];
  const eat=(re,go)=>{const m=t.match(re);if(!m)return false;const a=t.slice(0,m.index),b=t.slice(m.index+m[0].length);const was=now();if(go(m,a,b)===false)return false;const k=now().findIndex((v,i)=>v!==was[i]);if(k>=0)r.hits.push([m[0].trim(),['uni','fee','dep','limit','order','forms','set','del'][k],k===6?[...r.set.keys()].at(-1):k===7?[...r.del].at(-1):'']);t=a+(m.fill||' ')+b;return true};
  const drop=(a,b)=>/^[^,.\d]{0,8}?(?:필요\s*없|상관\s*없|빼|제외|취소|없어도|안\s*해도|doesn't matter|khong quan trong)/.test(b)||/(?:no need (?:for|of)|don'?t need|remove|without|\bbo|khong can)\s*(?:an? |the |my )?$/.test(a);
  if(/초기화|처음부터|다시\s*시작|조건\s*(?:다|모두|전부)\s*(?:지|빼|없)|reset|clear all|start over|xoa (?:het|tat ca)|lam lai/.test(t))r.reset=true;
  for(const [n,u] of UNI)if(eat(new RegExp(/^[a-z]/.test(n)?`\\b${n}\\b`:n.replace(/[()]/g,'.')+'(?:학교)?'),m=>{m.fill=' 학교 ';r.uni=u}))break;
  for(const p of PLACES)if(eat(new RegExp(`(?<![가-힣])${p.replace(/[.·]/g,'.')}(?![·향])`),()=>{r.set.set('place',p)}))break;
  for(const k in GU)eat(new RegExp(k),()=>{r.set.set('place',GU[k])});
  // 방 구조: 돈으로 잘못 읽지 않게 숫자보다 먼저. studio는 1.5룸을 부를 때도 많아 둘 다 찾음
  const form=(re,...L)=>{while(eat(re,(m,a,b)=>drop(a,b)?false:void(r.forms=new Set([...(r.forms||[]),...L]))));};
  if(eat(/(?:방\s*구조|구조)\S*\s*(?:상관\s*없|아무)\S*/,()=>{}))r.forms=new Set;
  form(/(?:투\s*룸|2\s*룸|방\s*(?:이)?\s*(?:2|두)\s*개)\s*이상|(?:2\+|2 or more|at least (?:2|two)) (?:bed)?rooms?/,'2','3');
  form(/1\.5\s*룸|일점오\s*룸|(?:studio|1 phong|one room) (?:\+|with (?:an? )?|co )?\s*(?:separate kitchen|bep rieng)|(?:one|1)[- ]?bed(?:room)?s?\b/,'1.5');
  form(/쓰리\s*룸|3\s*룸|방\s*(?:이)?\s*(?:3|세)\s*개|\b(?:three|3)[- ]?(?:bed)?rooms?\b|\b3 phong(?: ngu)?\b/,'3');
  form(/투\s*룸|2\s*룸|방\s*(?:이)?\s*(?:2|두)\s*개|\b(?:two|2)[- ]?(?:bed)?rooms?\b|\b2 phong(?: ngu)?\b/,'2');
  form(/원\s*룸|\b1\s*룸|\bone[- ]?rooms?\b|phong don/,'1');
  form(/방\s*(?:이)?\s*(?:1|한)\s*개/,'1','1.5');
  form(/스튜디오|(?:can ho )?\bstudios?\b(?: (?:apartment|flat|room)s?)?/,'1','1.5');
  r.studio=/스튜디오|\bstudios?\b/.test(plain(text))&&r.forms?.size===2&&r.forms.has('1')&&r.forms.has('1.5');
  // 순서
  [['near',/(?:학교\S*\s*)?(?:제일|가장)\s*가까운|(?:학교\S*\s*)?가까운\s*(?:순|곳부터|집부터)\S*|(?:nearest|closest)(?: first)?|gan nhat/],['cheap',/(?:제일|가장)?\s*(?:싼|저렴한|저렴하\S*)|(?:월세\s*)?낮은\s*순|cheap\w*(?: first)?|re nhat/],['area',/(?:제일|가장)?\s*(?:넓은|큰)\s*(?:순|방|집|곳)?|largest|biggest|spacious|rong (?:nhat|rai)/],['fresh',/새\s*건물\s*순|최신\s*순|newest|moi nhat/]].forEach(([k,re])=>eat(re,()=>{r.order=k}));
  // 돈: '보증금 300에 40', '300/40'
  eat(/(\d{2,4})\s*만?\s*(?:\/|에)\s*(\d{2,3})(?!\d|\s*(?:분|층|평|개월))\s*(?:만\s*)?원?/,m=>{if(+m[1]<50)return false;r.dep=+m[1];r.fee=+m[2]});
  const cash=(words,go,free)=>{
    if(eat(new RegExp(`(?:${words})([^\\d,.]{0,18}?)${MONEY}\\s*(이상|부터|초과|넘는|or more|tro len)?`),m=>{go(toMan(m[2],m[3]),OVER.test(m[1]+(m[4]||'')))}))return;
    if(free)eat(new RegExp(`(?:${words})(?:은|는|이|가)?\\s*(?:상관\\s*없\\S*|아무\\S*|doesn't matter|khong quan trong)`),()=>free())};
  cash('관리비\\s*(?:까지|를)?\\s*(?:포함|합)|월세\\s*\\+\\s*관리비|총(?:액)?|다\\s*합|전부|(?:rent )?(?:including|with|\\+) (?:maintenance )?fees?|total|tong tien thue va phi|tong(?: cong)?|bao gom phi',v=>{r.set.set('total',v)});
  eat(/관리비\s*(?:가|는)?\s*(?:없\S*|무료)|no (?:maintenance|management) fee|khong (?:co |mat )?phi quan ly/,()=>{r.set.set('fee',0)});
  cash('관리비|maintenance(?: fee)?|management(?: fee)?|phi quan ly',v=>{r.set.set('fee',v)});
  cash('보증금|deposit|tien (?:dat )?coc|\\bcoc',(v,min)=>{min?r.set.set('depMin',v):r.dep=v},()=>{r.dep=Infinity});
  cash('월세|\\brent|tien thue|gia thue',(v,min)=>{min?r.set.set('rentMin',v):r.fee=v},()=>{r.fee=Infinity});
  eat(/통학(?:\s*시간)?(?:은|는|이)?\s*(?:상관\s*없|아무)\S*/,()=>{r.limit=Infinity;r.del.add('time').add('walk')});
  // 가게는 시간(5분)까지 함께, 대학까지 시간보다 먼저
  const flags=L=>L.forEach(id=>eat(YES[id][2],(m,a,b)=>{id!=='nobase'&&drop(a,b)?r.del.add(id):r.set.set(id,true)}));
  flags(Object.keys(YES).filter(k=>YES[k][1]==='가까운 편의시설'));
  // 시간과 거리
  const mins='\\s*-?\\s*(?:분|min\\w*|phut)',foot='걸어서|걸어|도보|walk\\w*|di bo',walk=v=>{r.set.set('walk',v)},ride=v=>{v===30||v===45?r.limit=v:r.set.set('time',v)};
  eat(new RegExp(`(?:학교\\S*\\s*)?(?:${foot})[^\\d,.]{0,14}(\\d+)${mins}`),m=>walk(+m[1]))||eat(new RegExp(`(\\d+)${mins}[^,.\\d]{0,14}(?:${foot})`),m=>walk(+m[1]))||eat(new RegExp(`(\\d+)${mins}`),m=>ride(+m[1]))
    ||eat(new RegExp(`도보권|(?:학교|대학교?|캠퍼스|campus|school)\\S*\\s*(?:근처|앞|주변|옆|가까\\S*)|(?:near|close to|around|gan)\\s*(?:the |my )?(?:학교|campus|school|university|truong)|${foot}`),()=>walk(20));
  // 층, 면적, 방, 기간, 입주
  eat(/1\s*층\s*(?:은|는)?\s*(?:말고|빼고|제외|싫\S*|아닌)|not (?:the )?(?:first|1st|ground) floor/,()=>{r.set.set('floorMin',2)});
  eat(/고층|high floor|tang cao/,()=>{r.set.set('floorMin',5)});
  eat(/(\d+)\s*층(?!간)\s*(이하|까지|아래)?/,m=>{r.set.set(m[2]?'floorMax':'floorMin',+m[1])})||eat(/(\d+)(?:st|nd|rd|th) floor|(?:floor|tang) (\d+)/,m=>{r.set.set('floorMin',+(m[1]||m[2]))});
  eat(/(\d+(?:\.\d+)?)\s*(평|㎡|m2|m²|sqm|제곱\S*)\s*(이하|까지|or less|tro xuong)?/,m=>{r.set.set(m[3]?'areaMax':'areaMin',m[2]==='평'?Math.round(m[1]*3.3058):+m[1])});
  eat(/신축|새\s*(?:건물|집)|new(?:ly built)? building|(?:nha )?moi xay/,()=>{r.set.set('age',5)})||eat(/(?:지은\s*지|건물|연식|built|xay)[^\d,.]{0,14}(\d+)\s*(?:년|years?|nam)/,m=>{r.set.set('age',+m[1])});
  eat(/(\d+)\s*(?:개월|달|-?\s*months?|thang)/,m=>{r.set.set('stay',+m[1])})||eat(/(\d+)\s*(?:년|year|nam)\s*(?:계약|lease|contract)/,m=>{r.set.set('stay',m[1]*12)})||eat(/한\s*학기|단기|semester|short[- ]term|hoc ky|ngan han/,()=>{r.set.set('stay',6)});
  const until=(m,d)=>{const n=new Date,y=n.getFullYear()+(m<n.getMonth()+1?1:0),z=x=>String(x).padStart(2,'0');r.set.set('move',`${y}-${z(m)}-${z(d||new Date(y,m,0).getDate())}`)};
  eat(/즉시(?:\s*입주)?|바로\s*(?:입주|들어)\S*|당장|(?:move in|available) (?:right )?now|immediately|right away|(?:vao )?o ngay/,()=>{r.set.set('move',today())})
    ||eat(/(?<!\d)(1[0-2]|[1-9])\s*월(?!\s*세)(?:\s*(\d{1,2})\s*일)?|\bthang (1[0-2]|[1-9])\b/,m=>until(+(m[1]||m[3]),+m[2]))||eat(new RegExp(`\\b(?:in|by|from|before|until|since) (${MONTH.join('|')})[a-z]*(?: (\\d{1,2})\\b)?`),m=>until(MONTH.indexOf(m[1])+1,+m[2]));
  for(const k in TALK)if(k!=='ko')eat(TALK[k][1],(m,a,b)=>{drop(a,b)?r.del.add('talk'):r.set.set('talk',k)});
  flags(Object.keys(YES).filter(k=>YES[k][1]!=='가까운 편의시설'));
  // 영어 apartment는 그냥 집이라는 뜻일 때가 많아, 방 구조를 함께 적었으면(2 bedroom apartment) 아파트로 좁히지 않음
  eat(/오피스텔|(?:high-rise building )?\(?officetels?\)?|toa (?:nha )?cao tang/,()=>{r.set.set('house','officetel')})||eat(/아파트|\bapartments?(?: complex)?|\bapts?\b|(?:can ho |khu )?chung cu/,m=>{/^apartments?$/.test(m[0])&&r.forms?.size||r.set.set('house','apt')})||eat(/빌라|주택|villas?|low-rise(?: building)?|(?:toa )?nha (?:nho|thap tang)/,()=>{r.set.set('house','small')})||eat(/집\s*종류\S*\s*(?:상관\s*없|아무)\S*/,()=>{r.del.add('house')});
  // 단위까지 적은 금액만 있으면 월세로 봄
  if(r.fee===undefined)eat(/(\d[\d,]*(?:\.\d+)?)\s*(만|k\b|nghin|million|trieu)\s*(?:원|won)?\s*(이상|부터)?|(\d{2,3},?000)()\s*(?:원|won)?/,m=>{const v=toMan(m[1]||m[4],m[2]);m[3]?r.set.set('rentMin',v):r.fee=v});
  return r;
}
// 챗봇은 하나. 홈, 추천, 지도, 커뮤니티 어디로 가도 같은 칸(#chat)이 자리만 옮기고 대화는 그대로 이어짐
let talked=[],put=null,pend=''; // talked: 방금 보여 준 매물('N번'으로 고름). put: 동네를 보러 갈 때 잠깐 더한 조건. pend: 아직 답하지 않은 질문
const done=new Set(); // 이미 답했거나 넘어간 질문
const chat=$('#chat'),logBox=$('#log'),line=$('#say'),talk=$('#talk');
const FACEPIN='<svg viewBox="0 0 38 46" aria-hidden="true"><path fill="#0b66a8" d="M19 0a19 19 0 0 0-19 19c0 12 11 18 19 27 8-9 19-15 19-27A19 19 0 0 0 19 0z"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M13 14v2M25 14v2M11.5 23c4 5 11 5 15 0"/></g></svg>';
VAL.flat=[()=>tr('갈아타지 않는 곳'),o=>!picked||!(tripTo(o)?.[2]>0)];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const chip=(text,go,on)=>{const b=el('button','',text);b.type='button';if(on!==undefined)b.setAttribute('aria-pressed',on);b.onclick=go;return b};
const row=L=>{const d=el('div','chips');d.append(...L);return d};
// 지금 화면: start 홈, list 추천, map 지도, community 커뮤니티
const here=()=>{const p=document.body.dataset.page;return p==='map'?(onMap()?'map':'list'):p};
function openLog(on=true){logBox.hidden=!on;$('#who').setAttribute('aria-expanded',on);if(on)talk.scrollTop=1e9}
function add(e){talk.append(e);chat.classList.add('on');seat();openLog();requestAnimationFrame(()=>{const top=e.previousElementSibling?.matches('.said')?e.previousElementSibling:e;talk.scrollTop=top.offsetTop-12});save();return e}
// 챗봇 말: 글과 표는 말풍선에, 버튼과 카드는 그 아래에
function bot(...kids){const d=el('div','turn'),s=el('div','say');d.innerHTML=FACEPIN;kids=kids.flat().filter(Boolean).map(k=>typeof k==='string'?el('p','',k):k);s.append(...kids.filter(k=>/^(P|DL)$/.test(k.tagName)));if(s.children.length)d.append(s);d.append(...kids.filter(k=>k.parentNode!==s));return add(d)}
const mine=(text,hits)=>add(hits?.length?paint(text,hits):el('div','said',text));
// 지난 질문은 다시 누르지 못하게 하고, 동네를 보러 갈 때 더한 조건은 뺌
function freeze(){pend='';if(put&&extra.get('place')===put){extra.delete('place');refresh()}put=null;talk.querySelectorAll('.chips button').forEach(b=>b.disabled=true)}
// 정해진 답을 누름
function tap(text,go){freeze();add(el('div','said tap',text));go();next()}
// 매물, 동네, 글 버튼은 번호만 적어 두고 여기서 한꺼번에 처리(새로 고친 뒤에도 눌리게)
talk.addEventListener('click',e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.post)return openPost(d.post);if(d.posts)return morePosts(d);if(d.town||d.home)leave(d.town,(window.HOMES||[]).find(o=>o.id===+d.home))});
function leave(place,o){
  if(here()==='list'||here()==='map'){if(place){extra.set('place',put=place);refresh()}if(small.matches)openLog(false);if(o)show(o);return save()}
  asked=true;if(place&&!extra.has('place'))extra.set('place',put=place);refresh();save();location.hash='list';if(o)setTimeout(()=>show(o));
}
function homeBtn(o,head,town){const b=el('button'),t=tripTo(o);b.type='button';b.dataset.home=o.id;if(town)b.dataset.town=town;b.append(el('b','',head),...(town?[` · ${typeOf(o)} · ${o.area}㎡`]:[el('small','',`${titleOf(o)} · ${o.area}㎡ · ${o.floor?tr`${o.floor}층`:tr('반지하')}`+(t?` · ${tr(t[1])} ${tr`${t[0]}분`}`:''))]));return b}
function cards(L){
  talked=L.slice(0,3);if(!talked.length||here()==='list')return; // 추천 화면에서는 바로 옆(아래) 목록에 나오므로 따로 보여 주지 않음
  const d=el('div','cards');d.append(...talked.map((o,i)=>homeBtn(o,`${i+1}. ${tr`월세 ${won(o.rent)}`} · ${tr`보증금 ${won(o.dep)}`}`)));return d;
}
// 챗봇 조건이 바뀌면 목록과 지도를 다시 그림
function refresh(){changed();strip()}
function strip(){
  const on=[...extra].map(([id,v])=>{const b=chip(nameOfCond(id,v)+' ×',()=>{extra.delete(id);refresh()});b.className='on';b.setAttribute('aria-label',tr`${nameOfCond(id,v)} 조건 빼기`);return b});
  const tips=['여권으로 계약 가능한 방','3개월 계약','월세+관리비 45만원 이하','학교까지 걸어서 10분','공원과 헬스장 가까운 방','침대 있는 방'].map(s=>chip(tr(s),()=>hear(tr(s))));
  $('#tips').replaceChildren(...on,chip(tr('조건 모두 보기'),menu),...tips);
}
function menu(){
  const g={};Object.entries(YES).forEach(([id,c])=>(g[c[1]]||=[]).push(id));
  const box=el('div','menu');
  const draw=()=>box.replaceChildren(...Object.entries(g).flatMap(([n,L])=>[el('b','',tr(n)),row(L.map(id=>chip(tr(YES[id][0]),()=>{extra.has(id)?extra.delete(id):extra.set(id,true);refresh();draw()},extra.has(id))))]),el('p','n',tr`맞는 매물 ${rents().length}개`),...(here()==='list'?[]:[row([seeAll()])]));
  draw();bot(tr('누르면 바로 걸러져요. 숫자는 적어 주세요. 예: 관리비 5만원 이하, 7평 이상, 2층 이상, 2월 입주, 6개월 계약, 베트남어 상담, 용봉동'),box);
}
const seeAll=()=>chip(tr`맞는 매물 ${rents().length}개 모두 보기`,()=>leave());
// first: 답하기 바로 전에 할 일(적은 말을 대화에 올리기)
function answer(o,t,first){
  // '얼마'만 있으면 처음에 필요한 돈. '관리비 얼마'처럼 다른 줄이 있으면 그 줄만
  let R=ROWS.filter(r=>r[1].test(t));if(R.length>1&&!/처음|초기|총|전부|수수료|복비|upfront|total|agent fee|broker|tong|moi gioi/.test(t))R=R.filter(r=>r[0]!=='처음에 필요한 돈');
  const L=[...R.map(r=>[tr(r[0]),r[2](o)]),...Object.keys(YES).filter(k=>YES[k][2].test(t)).map(k=>[tr(YES[k][0]),yes(k,o)?tr('네'):tr('아니요')])].filter(r=>r[1]);
  if(!L.length)return false;
  const d=el('dl');L.forEach(([a,b])=>d.append(el('dt','',a),el('dd','',b)));
  first?.();bot(el('p','',titleOf(o)),d);return true;
}
// 병원 질문: 고른 대학(없으면 광주 전체)에서 가까운 외국인 친화병원 3곳. 과목 이름이 있으면 그 과목만
function clinic(t,first){
  if(!window.HOSPITAL||!/병원|의원|의사|아프|아파|hospital|clinic|doctor|benh vien|bac si|phong kham/.test(t)||/방\b|방\s|방$|집|매물|원룸|투룸|오피스텔|아파트|빌라|\brooms?\b|\bphong\b(?! kham)/.test(t))return false;
  const u=parse(t).uni||picked,all=u?clinics({y:u.lat,x:u.lng}):HOSPITAL,want=d=>d.split(' 외 ')[0].split(', ').some(k=>t.includes(k)||lang!=='ko'&&t.includes(plain(tr(k)))),
    fit=all.filter(h=>want(h.dept)),L=(fit.length?fit:all).slice(0,3),d=el('dl');
  L.forEach(h=>d.append(el('dt','',h.name),el('dd','',[deptOf(h),timeOf(h),h.tel,h.note&&tr(h.note),u&&tr`${nick(u)}에서 직선 ${far1(gap({y:u.lat,x:u.lng},h.y,h.x))}`].filter(Boolean).join(' · '))));
  first?.();bot(el('p','',u?tr`${nick(u)}에서 가까운 외국인 친화병원이에요.`:tr('광주의 외국인 친화병원이에요. 대학교를 고르면 가까운 곳부터 보여 드려요.')),d,
    el('p','n',tr('무료 의료통역을 미리 신청할 수 있어요: 062-956-3353 (광주이주민건강센터). 진료 시간은 가기 전에 전화로 확인하세요.')),
    key&&row([chip(tr('지도에서 병원 보기'),()=>{asked=true;later('clinic');location.hash='map'})]));
  return true;
}
// 같은 나라 사람이 많은 동네(data/nation.js). 참고로 알려 줄 뿐, 추천 순서나 매물 거르기에는 쓰지 않음
const FROM={VN:['베트남','베트남|vietnam(?:ese)?|viet(?: nam)?'],CN:['중국','중국|chin(?:a|ese)|trung quoc'],UZ:['우즈베키스탄','우즈벡\\S*|우즈베키스탄|uzbek(?:istan|s)?'],NP:['네팔','네팔|nepal(?:i|ese)?'],MN:['몽골','몽골|mongolia(?:n)?|mong co'],KH:['캄보디아','캄보디아|cambodia(?:n)?|campuchia'],KZ:['카자흐스탄','카자흐(?:스탄)?|kazakh(?:stan)?'],PH:['필리핀','필리핀|filipinos?|philippines?'],ID:['인도네시아','인도네시아|indonesia(?:n)?']};
const FOLK=n=>new RegExp(`(?:${n})\\s*(?:인(?!데|도)|사람|유학생|친구(?!랑|와|하고))(?!\\s*(?:인데|이에요|예요|입니다|이고|이라|이야))(?:들)?(?:이|가)?(?:\\s*(?:많\\S*|사는|모여\\s*\\S*))*(?:\\s*(?:곳|동네|데))?|(?:many |more )?(?:${n}) (?:people|friends|students|community|neighbou?rs)|(?:people|friends|students) from (?:${n})|(?<!\\bla )(?:nhieu )?nguoi (?:${n})\\b(?: (?:song|o))?`);
const FOLKS=Object.entries(FROM).map(([id,[,n]])=>[id,FOLK(n)]),SAME=/(?:같은|우리)\s*나라\s*(?:사람|친구|유학생)?\S*(?:\s*많\S*)?(?:\s*(?:곳|동네))?|외국인\s*(?:사람|친구|유학생)?(?:들)?(?:이|가)?\s*(?:많\S*|모여\s*\S*)(?:\s*(?:곳|동네|데))?|(?:people|friends|students|others|someone) from (?:my|the same) (?:home ?)?country|many foreigners|(?:nhieu )?(?:nguoi )?(?:cung nuoc|dong huong)|nhieu nguoi nuoc ngoai/;
// 말에서 찾으면 {id: 나라(모르면 비움), rest: 그 말을 뺀 나머지}
function folkIn(t){
  if(!window.NATION)return null;
  for(const[id,re]of FOLKS)if(re.test(t))return{id,rest:t.replace(re,' ')};
  return SAME.test(t)?{id:NATION[nation?.id]?nation.id:null,rest:t.replace(SAME,' ')}:null}
// go(id): 나라를 고름, see(동): 그 동 매물을 봄
function folk(id,go,see){
  if(!id)return{lines:[tr('어느 나라 사람이 많은 동네가 궁금하세요?')],chips:row(Object.entries(FROM).map(([k,[n]])=>chip(tr(n),()=>go(k,tr(n)))))};
  const{dong,gu}=NATION[id],n=tr(FROM[id][0]),list=L=>L.map(([d,c])=>tr`${d} ${c.toLocaleString()}명`).join(', '),top=dong.slice(0,3),
    L=top.map(([d])=>[d,(window.HOMES||[]).filter(o=>o.p[3]===d).length]).filter(d=>d[1]);
  return{lines:[tr`${n} 사람이 많은 구: ${list(gu.slice(0,3))}`,tr`광산구 안에서는: ${list(top)}`,tr('동별 자료는 광산구만 공개돼 있어요. 유학생만이 아니라 등록외국인 전체이고, 추천 순서에는 쓰지 않아요.')],chips:L.length?row(L.map(([d])=>chip(tr`${d} 매물 보기`,()=>see(d)))):null}}
function folkSay(id){const f=folk(id,(k,n)=>{freeze();add(el('div','said tap',n));folkSay(k);if(here()==='start')next()},d=>{freeze();leave(d)});bot(...f.lines.map((s,i)=>i===2?el('p','n',s):s),f.chips)}
// 읽은 조건을 화면에 반영. did: 더한 조건, off: 뺀 조건
function apply(r){
  const did=[],off=[];
  if(r.reset){extra.clear();order='cheap';limit=Infinity;forms.clear();limits();kinds();slide('fee',Infinity);slide('dep',Infinity);off.push(tr('모든 조건'))}
  if(r.uni&&r.uni!==picked){pick(r.uni);did.push(nick(r.uni))}else if(r.uni)did.push(nick(r.uni));
  if(r.forms){forms.clear();r.forms.forEach(f=>forms.add(f));kinds();forms.size?FORMS.forEach(f=>forms.has(f[0])&&did.push(f[1])):off.push(tr('방 구조'))}
  [['fee','월세'],['dep','보증금']].forEach(([k,n])=>{if(r[k]===undefined)return;slide(k,r[k]);r[k]<Infinity?did.push(k==='fee'?tr`월세 ${won(r[k])} 이하`:tr`보증금 ${won(r[k])} 이하`):off.push(tr(n))});
  if(r.limit!==undefined){limit=r.limit;limits();limit<Infinity?did.push(tr(limit+'분 이내')):off.push(tr('통학 시간'))}
  if(r.order){order=r.order;did.push(tr(ORDER[order][0]))}
  r.del.forEach(id=>{if(extra.has(id)){off.push(nameOfCond(id,extra.get(id)));extra.delete(id)}});
  r.set.forEach((v,id)=>{extra.set(id,v);did.push(nameOfCond(id,v))});
  return{did,off};
}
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
// 조건에 맞는 매물이 없을 때 빼면 되는 조건. go: 뺀 뒤 할 일
function fixes(go){
  const fix=[...extra].map(([id,v])=>[nameOfCond(id,v),rents(id).length,()=>extra.delete(id)]);
  if(most.fee<Infinity)fix.push([tr('월세'),rents('rent').length,()=>slide('fee',Infinity)]);
  if(most.dep<Infinity)fix.push([tr('보증금'),rents('dep').length,()=>slide('dep',Infinity)]);
  if(limit<Infinity)fix.push([tr('통학 시간'),rents('limit').length,()=>{limit=Infinity;limits()}]);
  if(forms.size)fix.push([tr('방 구조'),rents('form').length,()=>{forms.clear();kinds()}]);
  const ok=fix.filter(f=>f[1]).sort((a,b)=>b[1]-a[1]).slice(0,4);
  return[ok.length?tr('조건 하나를 빼면 볼 수 있어요.'):tr('조건을 여러 개 빼야 볼 수 있어요.'),row([...ok.map(([n,c,off])=>{const t=tr`${n} 빼기 (${c}개)`;return chip(t,()=>go(t,()=>{off();refresh()}))}),chip(tr('처음부터'),()=>hear('초기화'))])];
}
// ---- 홈: 빠진 것만 하나씩 묻고 동네를 추천 ----
const uni=u=>{if(u!==picked)pick(u);done.add('uni')};
// 큰 대학 6곳은 바로, 나머지는 펼쳐서 고름
const unis=go=>{const b=L=>L.map(u=>chip(nick(u),()=>go(u))),d=row(b(U.slice(0,6)));d.append(chip(tr`다른 대학교 ${U.length-6}곳`,e=>e.currentTarget.replaceWith(...b(U.slice(6)))));return d};
function next(said){
  const free=tr('상관없음'),wait=(...k)=>{bot(...k);pend='next';save()},ask=(id,q,L)=>wait(said,q,row(L.map(([t,go])=>chip(t,()=>tap(t,()=>{go();done.add(id);refresh()})))));
  if(!done.has('uni')&&!picked){const d=unis(u=>tap(nick(u),()=>uni(u)));d.append(chip(tr('아직 몰라요'),()=>tap(tr('아직 몰라요'),()=>{done.add('uni').add('limit')})));return wait(said,tr('어느 대학교에 다녀요?'),d)}
  if(!done.has('fee')&&most.fee===Infinity)return ask('fee',tr('월세는 얼마까지 괜찮아요?'),[30,40,50].map(v=>[tr`${won(v)} 이하`,()=>slide('fee',v)]).concat([[free,()=>slide('fee',Infinity)]]));
  if(picked&&window.COMMUTE&&!done.has('limit')&&limit===Infinity)return ask('limit',tr('학교까지 얼마나 걸려도 괜찮아요?'),[30,45].map(v=>[tr(v+'분 이내'),()=>{limit=v;limits()}]).concat([[tr('걸어서 20분'),()=>extra.set('walk',20)],[free,()=>{}]]));
  suggest(said);
}
// 동네(법정동)로 묶음. 월세는 실거래 가운데 값, 통학은 맞는 매물의 가운데 값
function towns(){
  const g=new Map();rents().forEach(o=>(g.get(o.town)||g.set(o.town,[]).get(o.town)).push(o));
  const mid=L=>L[Math.floor((L.length-1)/2)];
  // 실거래 자료는 40㎡ 이하 원룸 크기라 투룸 이상을 고르면 쓰지 않음
  const big=forms.size&&![...forms].some(f=>f[0]==='1')||extra.get('house')==='apt';
  return[...g].map(([town,L])=>{const R=!big&&window.RENT?.[town]?.all,t=picked&&mid(L.map(tripTo).filter(Boolean).sort((a,b)=>a[0]-b[0]));return{town,L,P:postsAt(tale,town,L),real:R,rent:R?R[0]:mid(L.map(o=>o.rent).sort((a,b)=>a-b)),trip:t||null}})
    .sort((a,b)=>weigh(b.P)-weigh(a.P)||(order==='near'&&picked?(a.trip?.[0]??999)-(b.trip?.[0]??999)||a.rent-b.rent:a.rent-b.rent||(a.trip?.[0]??999)-(b.trip?.[0]??999)));
}
function card(T,i){
  const a=el('article'),good=[],bad=[],cap=most.fee,ul=el('ul');
  a.append(el('h3','',`${i+1}. ${T.town}`),el('span','dim',T.real?tr`월세 보통 ${won(T.rent)} (실거래)`:tr`예시 매물 월세 ${won(T.rent)}`));
  if(T.trip)a.append(el('span','dim',T.trip[3]?tr`학교까지 걸어서 약 ${T.trip[0]}분`:tr`학교까지 약 ${T.trip[0]}분`));
  if(T.real&&cap<Infinity&&cap-T.rent>=3)good.push(tr`월세가 예산보다 ${won(cap-T.rent)} 낮아요`);
  if(T.real&&cap<Infinity&&T.rent>cap)bad.push(tr`보통 월세는 예산보다 ${won(T.rent-cap)} 높아요`);
  if(T.trip)T.trip[3]?good.push(tr('걸어서 갈 수 있어요')):T.trip[2]?bad.push(tr`학교까지 ${T.trip[2]}번 갈아타요`):good.push(tr('학교까지 갈아타지 않아요'));
  if(T.real&&T.real[2]<30)bad.push(tr`실거래가 ${T.real[2]}건뿐이에요`);
  good.forEach(t=>ul.append(el('li','',t)));bad.forEach(t=>ul.append(el('li','no',t)));a.append(ul,...(T.P.length?T.P.slice(0,3).map(clue):tale?[el('small','dim',tr('이 바람에 관한 글은 아직 없어요'))]:[]),...T.L.slice(0,2).map(o=>homeBtn(o,tr`월세 ${won(o.rent)}`,T.town)));
  const all=el('button','all',tr`매물 ${T.L.length}개 보기`);all.type='button';all.dataset.town=T.town;a.append(all);return a;
}
function suggest(said){
  const T=towns();
  if(!T.length)return bot(said,tr('조건에 모두 맞는 동네가 없어요.'),...fixes(tap));
  const top=T.slice(0,3),by=top.some(t=>weigh(t.P)>0)?tr('커뮤니티 글과 조건에 맞는'):order==='near'&&picked?tr('학교에서 가까운'):tr('월세가 싼'),g=el('div','towns');g.append(...top.map(card));
  bot(said,T.length>3?tr`맞는 동네 ${T.length}곳 중 ${by} ${top.length}곳이에요.`:tr`맞는 동네는 ${T.length}곳이에요.`,tr('매물은 모두 시험용 예시예요.'),...taleNote(top,T),g,moreBtn());
  more(T);
}
// 결과 뒤에 좁힐 만한 것 하나만 더 물음
function more(T){
  const yesno=(id,q,L)=>bot(q,row([...L.map(([t,go])=>chip(t,()=>tap(t,()=>{go();done.add(id);refresh()}))),chip(tr('괜찮아요'),()=>{done.add(id);freeze();add(el('div','said tap',tr('괜찮아요')));more(T)}),seeAll()]));
  if(picked&&!done.has('flat')&&!extra.has('flat')&&T.slice(0,3).some(t=>t.trip?.[2]>0)&&T.some(t=>t.trip&&!t.trip[2]))yesno('flat',tr`${T.slice(0,3).flatMap((t,i)=>t.trip?.[2]>0?i+1:[]).join(', ')}번 동네는 갈아타야 해요. 갈아타지 않는 곳만 볼까요?`,[[tr('갈아타지 않는 곳만'),()=>extra.set('flat',true)]]);
  else if(!done.has('form')&&!forms.size)yesno('form',tr('방 구조도 고를까요?'),FORMS.map(([k,t])=>[t,()=>{forms.add(k);kinds()}]));
  // 매물은 모두 외국인 계약이 되므로 여권만으로 되는지만 물음
  else if(!done.has('passport')&&!extra.has('passport'))yesno('passport',tr('모두 외국인이 계약할 수 있는 매물이에요. 여권으로 계약되는 곳만 볼까요?'),[[tr('여권으로 계약 가능'),()=>extra.set('passport',true)]]);
  else bot(tr('더 필요한 조건은 아래에 적어 주세요.'),row([seeAll(),chip(tr('처음부터'),()=>hear('초기화'))]));
  pend='more';save();
  // 새 결과의 처음이 보이게
  const R=[...talk.querySelectorAll('.towns')].at(-1)?.parentNode;requestAnimationFrame(()=>requestAnimationFrame(()=>{const s=R?.previousElementSibling||R;if(s)talk.scrollTop=s.offsetTop-12}));
}
// ---- 추천, 지도, 커뮤니티: 목록이 바로 바뀌므로 바뀐 조건과 개수만 답함 ----
function reply(r,{did,off},{all}){
  const L=rents(),out=[],near=inView().length,at=here(),n=k=>el('p','n',k);
  // 동네를 말하면 그 동네로. 지금 지도 안에 맞는 매물이 없으면 고른 대학교의 도보권으로(대학교가 없으면 매물이 모두 보이게)
  const move=!r.uni&&(L.length&&r.set.has('place')||!near);if(move)picked&&!(L.length&&r.set.has('place'))?later('select',picked):L.length&&later('fit',L);
  if(did.length)out.push(tr`찾은 조건: ${did.join(', ')}`);
  if(off.length)out.push(tr`뺀 조건: ${off.join(', ')}`);
  out.push(n(tr`맞는 매물 ${L.length}개`+(L.length>3?' · '+(at==='list'?tr(ORDER[order][0]):tr`${tr(ORDER[order][0])} 3개`):'')));
  if(r.studio){
    const c=f=>{const keep=[...forms];forms.clear();forms.add(f);const c=rents().length;forms.clear();keep.forEach(k=>forms.add(k));return c};
    out.push(tr('studio라고 해도 주방이 따로 있는 1.5룸일 때가 많아서 둘 다 찾았어요.'),row(['1','1.5'].map(f=>chip(tr`${nameIn(FORMS,f)}만 보기 (${c(f)}개)`,()=>{forms.clear();forms.add(f);kinds();refresh();bot(n(tr`맞는 매물 ${rents().length}개`),cards(rents()))}))));
  }
  if(at==='map'&&!move&&!r.uni&&near<L.length)out.push(tr`지금 지도 안에는 ${near}개 있어요.`);
  if(all&&L.length){const m=k=>Math.round(L.reduce((s,o)=>s+o[k],0)/L.length);out.push(tr`예시 매물 평균: 월세 ${won(m('rent'))}, 보증금 ${won(m('dep'))}, 관리비 ${won(m('fee'))}`)}
  if(L.length)out.push(cards(L),at==='community'&&row([seeAll()]));
  else out.push(...fixes((t,go)=>{freeze();add(el('div','said tap',t));go();bot(n(tr`맞는 매물 ${rents().length}개`),cards(rents()))}));
  bot(...out);
}
// ---- 커뮤니티 글 찾기: 커뮤니티 화면(#town)의 찾기를 그대로 씀(fit.js의 askTown, openTown) ----
let job=0;
async function inTown(){
  if(!$('#town'))town(true);
  for(let i=0;i<100;i++){const w=$('#town').contentWindow;if(w?.askTown&&w.townReady())return w;await new Promise(r=>setTimeout(r,100))}
}
// lead: 앞에 붙일 말. none: 글이 없을 때 대신 할 일
async function posts(text,lead,none,given){
  const id=++job,d=bot(tr('커뮤니티 글에서 찾는 중이에요…')),w=await inTown().catch(()=>{});
  const A=w&&await w.askTown(text,here()==='community',given).catch(()=>{});
  if(id!==job||!d.isConnected){d.remove();return save()} // 그사이 다른 말을 했거나 처음부터 다시 시작함
  // 못 알아들은 말로 찾았을 때는 두 글자 이상인 낱말이 글에 정말 있는 것만
  if(A&&none){const W=(plain(text).match(/[가-힣]{2,}|[a-z]{4,}/g)||[]).map(w=>/[가-힣]/.test(w)&&w.length>2?w.slice(0,-1):w);A.posts=A.posts.filter(p=>W.some(w=>plain(p.text).includes(w)))}
  if(!A?.posts.length&&none){d.remove();return none()}
  const s=d.querySelector('.say');s.replaceChildren(...(A?[...(A.posts.length?[lead].flat():[]),...A.notes]:[tr('커뮤니티 글을 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.')]).filter(Boolean).map(t=>el('p','',t)));
  if(A?.posts.length){const c=el('div','cards');c.append(...A.posts.map(p=>{const b=el('button');b.type='button';b.dataset.post=p.id;b.append(el('b','',p.by),el('span','cut',p.text));return b}));d.append(c)}
  if(given)talk.scrollTop=d.offsetTop-12;
  save();
}
async function openPost(id){location.hash='community';if(small.matches)openLog(false);const w=await inTown().catch(()=>{});w?.openTown(id)}
// 숫자로 못 거르는 바람. 커뮤니티 글에서 찾음(story.js)
const MISS=[['조용한 곳',/조용|시끄|소음|quiet|noise|noisy|yen tinh|\bon ao/],['안전한 곳',/안전|치안|위험|safe\w*|crime|an toan|an ninh khu/],['카페나 놀 곳',/(?<!스터디\s*)카페|술집|놀\s*곳|(?<!study )\bcafes?\b/],['아르바이트',/알바|아르바이트|일자리|part[- ]?time|lam them/]];
// 적은 말을 읽고 답함
// shown: 다른 언어로 적어 번역한 말이면 화면에 보여 줄 원문
function hear(text,shown){
  text=text.trim();if(!text)return;line.value='';job++;
  const at=here(),t=plain(text),now=(at==='list'||at==='map')&&open&&rents().find(o=>o.n===open),say=hits=>{if(told)return;told=1;if(!Array.isArray(hits))hits=0;freeze();shown?said(shown,text):mine(text,hits)};let told=0; // 적은 말은 한 번만 올림
  // 보여 준 매물을 번호로
  const nth=t.match(/^\s*([1-3])\s*번|^\s*(?:show|open|xem)?\s*(?:number|no\.?|so|#)?\s*([1-3])\s*$/);
  if(nth&&talked[(nth[1]||nth[2])-1]){const o=talked[(nth[1]||nth[2])-1];say();leave(null,o);return answer(o,t.replace(nth[0],' '))}
  // 열어 둔 매물에 대한 질문
  const about=/이\s*(?:집|방|매물|곳)|여기|\bthis\b|(?:nha|phong|can) nay/.test(t),quiz=/[?？]\s*$|얼마|언제|몇|되나|돼요?\s*$|있나|있어요?\s*$|bao nhieu|khi nao/.test(t)&&!/찾|보여|추천|있는|가능한|show|find|any|\btim\b/.test(t);
  if(now&&(about||quiz)&&answer(now,t,say))return;
  if(about&&!now&&(at==='list'||at==='map')){say();return bot(tr('먼저 지도나 목록에서 매물을 하나 눌러 주세요.'))}
  if(/도움|뭐\S*\s*(?:물어|검색|할\s*수)|무엇|help|what can|giup/.test(t)&&at!=='community'){say();return menu()}
  const f=folkIn(t),r=parse(f?f.rest:text),miss=MISS.filter(m=>m[1].test(t)).map(m=>tr(m[0]));
  const m=t.match(/(?:안|않고)?\s*(?:갈아타지\s*않\S*|환승\s*(?:없\S*|안\s*\S*)|안\s*갈아\S*)|(?:no|without) (?:a )?transfers?|direct bus|khong (?:phai )?(?:chuyen|doi) (?:xe|tuyen)/);
  if(m){r.set.set('flat',true);r.hits.push([m[0].trim(),'set','flat'])}
  if(/동네\s*(?:상관\s*없|아무)/.test(t)&&extra.has('place'))r.del.add('place');
  if(r.reset)tale=null;
  if(r.reset&&at==='start'){freeze();done.clear();shown?said(shown,text):add(el('div','said tap',text));apply(r);picked=null;$('#uni').value='';return next()}
  // 커뮤니티에서는 글부터, 다른 화면에서는 '후기, 게시글'처럼 글을 찾는 말일 때만 글을 찾음. 방을 찾는 말이면 어디서든 매물
  const room=r.reset||[r.fee,r.dep,r.forms,r.limit].some(v=>v!==undefined)||/매물|(?:방|집|동네)\S*\s*(?:찾|추천|보여|구해|구하)|(?:find|show|looking for)\b.*\b(?:rooms?|homes?|places?|areas?)|tim (?:phong|nha|khu)/.test(t);
  const wantsPost=/커뮤니티|게시\s*[글물]|후기|(?<![가-힣])글\S?\s*(?:찾|보여|있)|\bposts?\b|\breviews?\b|community|bai viet|danh gia|cong dong/.test(f?f.rest:t);
  if(wantsPost||at==='community'&&!room&&!f){say();return void posts(text)}
  if(clinic(t,say))return;
  if(f){say(r.hits);folkSay(f.id);if(!r.hits.length&&!miss.length&&!r.reset)return void(f.id&&at==='start'&&next())}
  if(at!=='start'&&!picked&&!r.uni&&(r.set.has('walk')||r.set.has('time')||r.limit<Infinity||r.order==='near')){
    say(r.hits);if(r.reset)apply({...r,limit:undefined,order:undefined,set:new Map()});
    return bot(tr('대학까지 걸리는 시간을 보려면 먼저 대학교를 골라 주세요.'),row(U.map(u=>chip(nick(u),()=>hear(`${nick(u)} ${text}`)))))}
  say(r.hits);
  const what=apply(r);
  if(r.uni)done.add('uni');if(r.fee!==undefined||r.set.has('total'))done.add('fee');if(r.limit!==undefined||['walk','time','flat'].some(k=>r.set.has(k))||r.order==='near')done.add('limit');if(r.forms)done.add('form');
  const all=/평균|average|trung binh/.test(t),count=/몇\s*(?:개|곳)|how many|bao nhieu (?:phong|nha)|보여|찾아|추천|매물|show|find|list|\btim\b/.test(t),got=what.did.length||what.off.length;
  if(!got&&!(at!=='start'&&(all||count))){
    // 조건으로는 못 읽은 말: 커뮤니티 글에 답이 있는지 먼저 찾아봄
    return void dream(text,r,miss,null,()=>posts(text,tr('대신 커뮤니티에서 비슷한 글을 찾았어요.'),()=>here()==='start'?next([!miss.length&&tr('이 말은 아직 못 알아들었어요.'),tr('아래에서 골라 주셔도 돼요.')]):bot(tr('제가 아는 조건을 찾지 못했어요. 이렇게 적어 보세요.'),row(['전남대 근처 월세 40만원 이하','여권으로 계약 가능하고 침대 있는 방','보증금 200만원 이하 3개월 계약'].map(s=>chip(tr(s),()=>hear(tr(s)))).concat(chip(tr('조건 모두 보기'),menu))))),shown);
  }
  refresh();
  const n=r.hits.length,heard=()=>here()==='start'&&next([tr`${n}가지를 알아들었어요.`]);
  if(at!=='start')reply(r,what,{all});
  if(miss.length)void dream(text,r,miss,n,at==='start'?heard:()=>{},shown);else if(at==='start')heard();
}
// ---- 화면마다 챗봇 자리 ----
// home: 홈 가운데, side: 목록이나 커뮤니티 옆(휴대폰 추천은 목록 위), bar: 한 줄로 두고 대화는 펼침
let spot='';
function seat(){
  const at=here(),to=at==='start'?'home':at==='map'||at==='community'&&small.matches?'bar':'side';
  document.body.dataset.chat=to;
  line.placeholder=tr(at==='start'?(talk.children.length?'더 물어보세요':'학교, 월세, 통학 시간을 편하게 적어 주세요.'):at==='community'?'글이나 방을 찾아보세요':'예: 여권으로 계약 가능하고 침대 있는 방');
  if(spot!==at){spot=at;openLog(to==='home'||to==='side'&&!small.matches)}
}
small.addEventListener('change',()=>{spot='';seat()});
// ---- 자동 번역(api/translate.js, Gemini): 다른 언어로 적은 말은 한국어로 바꿔 읽고, 답은 그 언어로 바꿔 보여 줌. 안 되면 번역 없이 그대로 ----
// tongue: 답할 언어. 비어 있으면 화면 언어 그대로. 화면 번역이 없는 나라(중국, 우즈베키스탄, 네팔, 몽골)를 골랐으면 처음부터 그 나라 말
let tongue=nation&&SPEAK[nation.id]!==lang?SPEAK[nation.id]:'',trOff=false,turnOf=Promise.resolve();
const said2={}; // 이미 번역한 답
async function ai(body,ms){
  if(trOff)return;
  try{const r=await fetch('api/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(ms)});if(r.status===503||r.status===404)trOff=true;return r.ok?await r.json():undefined}catch{}
}
function said(shown,ko){const d=el('div','said',shown);d.append(el('small','ko',tr`Gemini 번역: ${ko}`));return add(d)}
// 적은 말을 순서대로 처리. 한글이 있거나 글자가 없으면(번호, 금액) 바로 읽음
function listen(text){
  text=text.trim();if(!text)return;line.value='';
  turnOf=turnOf.then(async()=>{
    if(/[가-힣]/.test(text)){tongue=lang==='ko'?'':'ko';return hear(text)}
    if(trOff||!/\p{L}{2}/u.test(text))return hear(text);
    const a=add(el('div','said',text)),b=add(el('div','turn wait'));b.innerHTML=FACEPIN;b.append(el('div','say',tr('번역하는 중이에요…')));
    const r=await ai({say:text},13000);a.remove();b.remove();
    if(!r)return hear(text);
    if(r.lang==='ko')return hear(text);
    if(r.lang!=='other')tongue=r.lang===lang?'':r.lang;
    // 번역한 말에서 조건을 덜 찾으면 원문 그대로 읽음
    parse(r.ko).hits.length<parse(text).hits.length?hear(text):hear(r.ko,text);
  }).catch(e=>console.error(e));
}
// 새로 나온 챗봇 말과 버튼을 tongue로 바꿈. 이름만 있는 칸과 숫자는 그대로
let watching=false;
function watch(){
  if(watching)return;watching=true;
  new MutationObserver(M=>{const N=new Set;for(const m of M)for(const n of m.addedNodes){const e=n.nodeType===3?n.parentElement:n,t=e?.closest?.('.turn:not(.wait),.said.tap');if(t&&t.isConnected)N.add(e)}if(tongue&&!trOff&&N.size)speak([...N],tongue)}).observe(talk,{childList:true,subtree:true});
}
async function speak(N,to){
  const T=new Set;
  for(const n of N){const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);while(w.nextNode())if(/\p{L}{2}/u.test(w.currentNode.data))T.add(w.currentNode)}
  const L=[...T].filter(n=>n.isConnected),src=new Map(L.map(n=>[n,n.data.trim()])),old=said2[to]||={},need=[...new Set(src.values())].filter(s=>!(s in old)&&s.length<=1500).slice(0,60);
  for(let sum=0,i=0;i<need.length;i++)if((sum+=need[i].length)>6000)need.length=i;
  if(need.length){const r=await ai({list:need,to},22000);r?.list.forEach((s,i)=>{if(s)old[need[i]]=s})}
  let did=false;
  src.forEach((s,n)=>{if(old[s]&&n.isConnected&&n.data.trim()===s){n.data=n.data.replace(s,()=>old[s]);did=true}});
  if(did){N.forEach(n=>{const t=n.closest('.turn,.said');if(t)t.lang=to});save()}
}
// ---- 새로 고침, 언어 바꾸기, 구글 로그인을 다녀와도 이어지게 이 탭에만 적어 둠 ----
function save(){try{sessionStorage.chat=JSON.stringify({html:talk.innerHTML,tale,done:[...done],put,pend,tongue,talked:talked.map(o=>o.id)})}catch{}}
addEventListener('pagehide',()=>{if(!talk.children.length)return;save();try{sessionStorage.keep||keep('',false)}catch{}});
try{
  const k=JSON.parse(sessionStorage.chat||'null');
  if(k?.html){
    talk.innerHTML=k.html;chat.classList.add('on');k.done.forEach(d=>done.add(d));put=k.put;tale=k.tale||null;if(k.tongue!==undefined)tongue=k.tongue===lang?'':k.tongue;talked=k.talked.map(i=>HOMES.find(o=>o.id===i)).filter(Boolean);
    talk.querySelectorAll('.chips button').forEach(b=>b.disabled=true);
    watch();
    if(!k.pend)talk.querySelectorAll('.reading').forEach(d=>d.remove());
    // 답을 기다리던 질문은 버튼이 다시 눌리게 새로 물음
    if(k.pend){talk.lastChild.remove();const T=towns();k.pend==='more'&&T.length?more(T):next()}
  }
}catch(e){console.error(e)}
watch();
$('#unis').append(unis(u=>tap(nick(u),()=>uni(u))));
$('.eg').append(...[['한국어','ko','전남대 다녀요. 월세 40만원까지, 30분 안에 가고 싶어요.'],['Tiếng Việt','vi','Mình học Chonnam, tiền thuê dưới 400.000 won.'],['English','en','Cheap area near Honam University, please.']].map(([n,l,s])=>{const b=el('button');b.type='button';b.append(el('small','',n),el('span','',s));b.lang=l;b.onclick=()=>listen(s);return b}));
$('#ask2').onsubmit=e=>{e.preventDefault();listen(line.value)};
line.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();listen(line.value)}};
line.onfocus=()=>openLog();
$('#shut').onclick=()=>openLog(false);$('#who').onclick=()=>openLog(logBox.hidden);
chat.onkeydown=e=>{if(e.key==='Escape')openLog(false)};
// 예전 홈(직접 고르기)과 챗봇 홈을 오감
const hand=$('#hand'),byHand=on=>{document.body.classList.toggle('byhand',on);hand.textContent=tr(on?'챗봇으로 찾기':'직접 고르기')};
hand.onclick=()=>byHand(!document.body.classList.contains('byhand'));byHand(false);
strip();seat();
try{line.value=sessionStorage.wish||'';sessionStorage.removeItem('wish')}catch{} // 로그인하러 가기 전에 적은 말
