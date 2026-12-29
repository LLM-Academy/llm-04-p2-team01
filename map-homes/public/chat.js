// 챗봇: 적은 말에서 조건을 찾아 매물을 거름. AI나 서버를 쓰지 않고 정해 둔 말(room.js)만 알아들음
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
  flags(Object.keys(YES).filter(k=>YES[k][1]==='가까운 가게'));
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
  flags(Object.keys(YES).filter(k=>YES[k][1]!=='가까운 가게'));
  // 영어 apartment는 그냥 집이라는 뜻일 때가 많아, 방 구조를 함께 적었으면(2 bedroom apartment) 아파트로 좁히지 않음
  eat(/오피스텔|(?:high-rise building )?\(?officetels?\)?|toa (?:nha )?cao tang/,()=>{r.set.set('house','officetel')})||eat(/아파트|\bapartments?(?: complex)?|\bapts?\b|(?:can ho |khu )?chung cu/,m=>{/^apartments?$/.test(m[0])&&r.forms?.size||r.set.set('house','apt')})||eat(/빌라|주택|villas?|low-rise(?: building)?|(?:toa )?nha (?:nho|thap tang)/,()=>{r.set.set('house','small')})||eat(/집\s*종류\S*\s*(?:상관\s*없|아무)\S*/,()=>{r.del.add('house')});
  // 단위까지 적은 금액만 있으면 월세로 봄
  if(r.fee===undefined)eat(/(\d[\d,]*(?:\.\d+)?)\s*(만|k\b|nghin|million|trieu)\s*(?:원|won)?\s*(이상|부터)?|(\d{2,3},?000)()\s*(?:원|won)?/,m=>{const v=toMan(m[1]||m[4],m[2]);m[3]?r.set.set('rentMin',v):r.fee=v});
  return r;
}
let talked=[]; // 방금 보여 준 매물: 'N번'으로 고름
const chat=$('#chat'),logBox=$('#log'),line=$('#say');
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function openLog(on=true){logBox.hidden=!on;if(on)logBox.lastChild.scrollTop=1e9}
function bubble(who,...kids){const b=el('div','b '+who);b.append(...kids.filter(Boolean));$('#talk').append(b);openLog();$('#talk').scrollTop=who==='bot'?b.offsetTop-60:1e9;return b}
const chip=(text,go,on)=>{const b=el('button','',text);b.type='button';if(on!==undefined)b.setAttribute('aria-pressed',on);b.onclick=go;return b};
const row=L=>{const d=el('div','chips');d.append(...L);return d};
function cards(L){
  talked=L.slice(0,3);if(!talked.length||!onMap())return; // 매물 탭에서는 바로 옆(아래) 목록에 나오므로 따로 보여 주지 않음
  const d=el('div','cards');
  talked.forEach((o,i)=>{const b=el('button'),t=tripTo(o);b.type='button';b.append(el('b','',`${i+1}. ${tr`월세 ${won(o.rent)}`} · ${tr`보증금 ${won(o.dep)}`}`),el('small','',`${titleOf(o)} · ${o.area}㎡ · ${o.floor?tr`${o.floor}층`:tr('반지하')}`+(t?` · ${tr(t[1])} ${tr`${t[0]}분`}`:'')));b.onclick=()=>seeHome(o);d.append(b)});
  return d;
}
function seeHome(o){if(small.matches)openLog(false);show(o)}
// 챗봇 조건이 바뀌면 목록과 지도를 다시 그림
function refresh(){changed();strip()}
function strip(){
  const on=[...extra].map(([id,v])=>{const b=chip(nameOfCond(id,v)+' ×',()=>{extra.delete(id);refresh()});b.className='on';b.setAttribute('aria-label',tr`${nameOfCond(id,v)} 조건 빼기`);return b});
  const tips=['외국인 계약 가능한 방','여권으로 계약 가능한 방','3개월 계약','월세+관리비 45만원 이하','학교까지 걸어서 10분','침대 있는 방'].map(s=>chip(tr(s),()=>send(tr(s))));
  $('#tips').replaceChildren(...on,chip(tr('조건 모두 보기'),menu),...tips);
}
function menu(){
  const g={};Object.entries(YES).forEach(([id,c])=>(g[c[1]]||=[]).push(id));
  const box=el('div','menu');
  const draw=()=>box.replaceChildren(...Object.entries(g).flatMap(([n,L])=>[el('b','',tr(n)),row(L.map(id=>chip(tr(YES[id][0]),()=>{extra.has(id)?extra.delete(id):extra.set(id,true);refresh();draw()},extra.has(id))))]),el('p','n',tr`맞는 매물 ${rents().length}개`));
  draw();bubble('bot',el('p','',tr('누르면 바로 걸러져요. 숫자는 적어 주세요. 예: 관리비 5만원 이하, 7평 이상, 2층 이상, 2월 입주, 6개월 계약, 베트남어 상담, 용봉동')),box);
}
function answer(o,t){
  // '얼마'만 있으면 처음에 필요한 돈. '관리비 얼마'처럼 다른 줄이 있으면 그 줄만
  let R=ROWS.filter(r=>r[1].test(t));if(R.length>1&&!/처음|초기|총|전부|수수료|복비|upfront|total|agent fee|broker|tong|moi gioi/.test(t))R=R.filter(r=>r[0]!=='처음에 필요한 돈');
  const L=[...R.map(r=>[tr(r[0]),r[2](o)]),...Object.keys(YES).filter(k=>YES[k][2].test(t)).map(k=>[tr(YES[k][0]),yes(k,o)?tr('네'):tr('아니요')])].filter(r=>r[1]);
  if(!L.length)return false;
  const d=el('dl');L.forEach(([a,b])=>d.append(el('dt','',a),el('dd','',b)));
  bubble('bot',el('p','',titleOf(o)),d);return true;
}
// 병원 질문: 고른 대학(없으면 광주 전체)에서 가까운 외국인 친화병원 3곳. 과목 이름이 있으면 그 과목만
function clinic(t){
  if(!window.HOSPITAL||!/병원|의원|의사|아프|아파|hospital|clinic|doctor|benh vien|bac si|phong kham/.test(t)||/방\b|방\s|방$|집|매물|원룸|투룸|오피스텔|아파트|빌라|\brooms?\b|\bphong\b(?! kham)/.test(t))return false;
  const u=parse(t).uni||picked,all=u?clinics({y:u.lat,x:u.lng}):HOSPITAL,want=d=>d.split(' 외 ')[0].split(', ').some(k=>t.includes(k)||lang!=='ko'&&t.includes(plain(tr(k)))),
    fit=all.filter(h=>want(h.dept)),L=(fit.length?fit:all).slice(0,3),d=el('dl');
  L.forEach(h=>d.append(el('dt','',h.name),el('dd','',[deptOf(h),timeOf(h),h.tel,h.note&&tr(h.note),u&&tr`${nick(u)}에서 직선 ${far1(gap({y:u.lat,x:u.lng},h.y,h.x))}`].filter(Boolean).join(' · '))));
  bubble('bot',el('p','',u?tr`${nick(u)}에서 가까운 외국인 친화병원이에요.`:tr('광주의 외국인 친화병원이에요. 대학교를 고르면 가까운 곳부터 보여 드려요.')),d,
    el('p','n',tr('무료 의료통역을 미리 신청할 수 있어요: 062-956-3353 (광주이주민건강센터). 진료 시간은 가기 전에 전화로 확인하세요.')),
    key&&row([chip(tr('지도에서 병원 보기'),()=>{if(small.matches)openLog(false);later('clinic');pane('map')})]));
  return true;
}
// 읽은 조건을 화면에 반영. did: 더한 조건, off: 뺀 조건
function apply(r){
  const did=[],off=[];
  if(r.reset){extra.clear();order='cheap';limit=Infinity;forms.clear();limits();kinds();slide('fee',Infinity);slide('dep',Infinity);off.push(tr('모든 조건'))}
  if(r.uni&&r.uni!==picked){pick(r.uni);did.push(nick(r.uni))}else if(r.uni)did.push(nick(r.uni));
  if(r.forms){forms.clear();r.forms.forEach(f=>forms.add(f));kinds();forms.size?FORMS.forEach(f=>forms.has(f[0])&&did.push(f[1])):off.push(tr('방 구조'))}
  [['fee','월세'],['dep','보증금']].forEach(([k,n])=>{if(r[k]===undefined)return;slide(k,r[k]);r[k]<Infinity?did.push(k==='fee'?tr`월세 ${won(r[k])} 이하`:tr`보증금 ${won(r[k])} 이하`):off.push(tr(n))});
  if(r.limit!==undefined){limit=r.limit;limits();legend();limit<Infinity?did.push(tr(limit+'분 이내')):off.push(tr('통학 시간'))}
  if(r.order){order=r.order;did.push(tr(ORDER[order][0]))}
  r.del.forEach(id=>{if(extra.has(id)){off.push(nameOfCond(id,extra.get(id)));extra.delete(id)}});
  r.set.forEach((v,id)=>{extra.set(id,v);did.push(nameOfCond(id,v))});
  return{did,off};
}
function send(text){
  text=text.trim();if(!text)return;
  bubble('me',document.createTextNode(text));line.value='';
  const t=plain(text),now=open&&rents().find(o=>o.n===open);
  const nth=t.match(/^\s*([1-3])\s*번|^\s*(?:show|open|xem)?\s*(?:number|no\.?|so|#)?\s*([1-3])\s*$/);
  if(nth&&talked[(nth[1]||nth[2])-1]){const o=talked[(nth[1]||nth[2])-1];seeHome(o);return answer(o,t.replace(nth[0],' '))}
  // 열어 둔 매물에 대한 질문
  const about=/이\s*(?:집|방|매물|곳)|여기|\bthis\b|(?:nha|phong|can) nay/.test(t),quiz=/[?？]\s*$|얼마|언제|몇|되나|돼요?\s*$|있나|있어요?\s*$|bao nhieu|khi nao/.test(t)&&!/찾|보여|추천|있는|가능한|show|find|any|\btim\b/.test(t);
  if(now&&(about||quiz)&&answer(now,t))return;
  if(about&&!now)return bubble('bot',el('p','',tr('먼저 지도나 목록에서 매물을 하나 눌러 주세요.')));
  if(/도움|뭐\S*\s*(?:물어|검색|할\s*수)|무엇|help|what can|giup/.test(t))return menu();
  if(clinic(t))return;
  const r=parse(text);
  if(!picked&&!r.uni&&(r.set.has('walk')||r.set.has('time')||r.limit<Infinity||r.order==='near')){
    if(r.reset)apply({...r,limit:undefined,order:undefined,set:new Map()});
    bubble('bot',el('p','',tr('대학까지 걸리는 시간을 보려면 먼저 대학교를 골라 주세요.')),row(U.map(u=>chip(nick(u),()=>send(`${nick(u)} ${text}`)))));return}
  const{did,off}=apply(r);
  const all=/평균|average|trung binh/.test(t),count=/몇\s*(?:개|곳)|how many|bao nhieu (?:phong|nha)|보여|찾아|추천|매물|show|find|list|\btim\b/.test(t);
  if(!did.length&&!off.length&&!all&&!count)return bubble('bot',el('p','',tr('제가 아는 조건을 찾지 못했어요. 이렇게 적어 보세요.')),row(['전남대 근처 월세 40만원 이하','외국인 계약 가능하고 침대 있는 방','보증금 200만원 이하 3개월 계약'].map(s=>chip(tr(s),()=>send(tr(s)))).concat(chip(tr('조건 모두 보기'),menu))));
  refresh();
  const L=rents(),out=[],here=inView().length;
  // 동네를 말했거나 지금 지도 안에 맞는 매물이 없으면 지도를 매물 쪽으로 옮김
  const move=L.length&&!r.uni&&(r.set.has('place')||!here);if(move)later('fit',L);
  if(did.length)out.push(el('p','',tr`찾은 조건: ${did.join(', ')}`));
  if(off.length)out.push(el('p','',tr`뺀 조건: ${off.join(', ')}`));
  out.push(el('p','n',tr`맞는 매물 ${L.length}개`+(L.length>3?' · '+(onMap()?tr`${tr(ORDER[order][0])} 3개`:tr(ORDER[order][0])):'')));
  if(r.studio){
    const n=f=>{const keep=[...forms];forms.clear();forms.add(f);const c=rents().length;forms.clear();keep.forEach(k=>forms.add(k));return c};
    out.push(el('p','',tr('studio라고 해도 주방이 따로 있는 1.5룸일 때가 많아서 둘 다 찾았어요.')),row(['1','1.5'].map(f=>chip(tr`${nameIn(FORMS,f)}만 보기 (${n(f)}개)`,()=>{forms.clear();forms.add(f);kinds();refresh();bubble('bot',el('p','n',tr`맞는 매물 ${rents().length}개`),cards(rents()))}))));
  }
  if(onMap()&&!move&&!r.uni&&here<L.length)out.push(el('p','',tr`지금 지도 안에는 ${here}개 있어요.`));
  if(all&&L.length){const m=k=>Math.round(L.reduce((s,o)=>s+o[k],0)/L.length);out.push(el('p','',tr`예시 매물 평균: 월세 ${won(m('rent'))}, 보증금 ${won(m('dep'))}, 관리비 ${won(m('fee'))}`))}
  if(L.length)out.push(cards(L));
  else{
    // 하나만 빼면 몇 개가 되는지
    const fix=[...extra].map(([id,v])=>[nameOfCond(id,v),rents(id).length,()=>extra.delete(id)]);
    if(most.fee<Infinity)fix.push([tr('월세'),rents('rent').length,()=>slide('fee',Infinity)]);
    if(most.dep<Infinity)fix.push([tr('보증금'),rents('dep').length,()=>slide('dep',Infinity)]);
    if(limit<Infinity)fix.push([tr('통학 시간'),rents('limit').length,()=>{limit=Infinity;limits();legend()}]);
    if(forms.size)fix.push([tr('방 구조'),rents('form').length,()=>{forms.clear();kinds()}]);
    const ok=fix.filter(f=>f[1]).sort((a,b)=>b[1]-a[1]).slice(0,4);
    out.push(el('p','',ok.length?tr('조건 하나를 빼면 볼 수 있어요.'):tr('조건을 여러 개 빼야 볼 수 있어요.')),row(ok.length?ok.map(([n,c,go])=>chip(tr`${n} 빼기 (${c}개)`,()=>{go();refresh();bubble('bot',el('p','n',tr`맞는 매물 ${rents().length}개`),cards(rents()))})):[chip(tr('모든 조건 빼기'),()=>send('초기화'))]));
  }
  bubble('bot',...out);
}
$('#ask2').onsubmit=e=>{e.preventDefault();send(line.value)};
const hello=()=>{if(!$('#talk').children.length)bubble('bot',el('p','',tr('어떤 방을 찾으세요? 조건을 문장으로 적으면 매물을 걸러 드려요. 매물을 누른 뒤 “관리비 얼마예요?”처럼 물어봐도 돼요.')),el('p','n',tr('지금 매물은 모두 시험용 예시예요.')))};
hello();openLog(false);line.onfocus=()=>openLog();
$('#shut').onclick=()=>openLog(false);
chat.onkeydown=e=>{if(e.key==='Escape')openLog(false)};
strip();
