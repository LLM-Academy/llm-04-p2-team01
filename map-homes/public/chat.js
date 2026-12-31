// 챗봇 두 개(지도, 커뮤니티). 정해 둔 말(room.js)은 여기서 바로 읽고, 지도에서 못 읽은 말은 AI(search.js의 understand)에, 매물 자료에 없는 바람은 커뮤니티 글(story.js)에 물어봄. 맨 아래에 자동 번역
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').normalize('NFC');
const MONEY='(\\d[\\d,]*(?:\\.\\d+)?)(?![\\d,]*\\d|\\s*(?:개월|개|평|층|분|년|월|일|인|번|min|month|m2|m²|㎡|phut|thang|year|people|nguoi)|(?<=\\d{3})\\s*m\\b)\\s*(만|k\\b|m\\b|nghin|million|trieu)?\\s*(?:원|won)?';
const toMan=(n,u)=>{n=+n.replace(/,/g,'');return u==='만'?n:u==='k'||u==='nghin'?n/10:u?n*100:n>=10000?n/10000:n};
const OVER=/이상|부터|초과|넘는|over|at least|more than|or more|tren|tro len/;
const MONTH=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
// 대학 이름: 긴 이름부터
const UNI=U.flatMap(u=>{const e=plain(u.en),w=e.replace(/ (?:national )?university.*$/,'');return[u.name,short(u.name),e,...(w!==e&&w!=='gwangju'?[w]:[]),...({광주과학기술원:['지스트','광주과기원'],전남대학교:['전대'],광주교육대학교:['교대']}[u.name]||[])].map(n=>[plain(n),u])}).sort((a,b)=>b[0].length-a[0].length);
const PLACES=[...new Set([...D.features.flatMap(f=>[f.properties.name,f.properties.gu]),...[...Object.keys(window.RENT||{}),...(window.HOMES||[]).map(h=>h.town)].map(t=>t.split(' ')[1])])].sort((a,b)=>b.length-a.length);
const GU={'dong-gu':'동구','seo-gu':'서구','nam-gu':'남구','buk-gu':'북구','gwangsan-gu':'광산구',상무지구:'치평동'};
// 말 → {set: 더할 조건, del: 뺄 조건, uni, fee, dep, limit, order, reset}
function parse(text){
  let t=' '+plain(text).replace(/\d{1,3}(?:\.\d{3})+(?![\d.]|\s*[km]\b)/g,n=>n.replace(/\./g,',')).replace(/(\d+)?\s*천\s*만/g,(_,n)=>(n||1)*1000+'만').replace(/(\d+)?\s*백\s*만/g,(_,n)=>(n||1)*100+'만').replace(/₩\s*/g,'')+' ';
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
  // '30만원대'는 30~39만원, '100만원대'는 100~199만원. band: AI가 잘못 읽어도 이 값을 씀(search.js)
  eat(/(보증금|관리비)?([^\d,.]{0,6})(\d{1,4})\s*만\s*원?\s*대(?![가-힣])\s*(이하|까지|미만)?/,m=>{
    const lo=+m[3],hi=lo+10**m[3].match(/0*$/)[0].length-1,k=m[1]==='보증금'?'dep':m[1]&&!/포함|합|\+/.test(m[2])?'':'rent';if(!lo||!k)return false;
    r[k==='dep'?'dep':'fee']=hi;if(!m[4])r.set.set(k+'Min',lo);r.band=k});
  eat(/보증금\s*(?:이|은|도)?\s*(?:없\S*|0\s*원)|무\s*보증금?(?!\s*보험)|(?:no|without(?: an?)?|zero) (?:security )?deposit|deposit[- ]free|khong (?:can |mat |phai )?(?:dat )?(?:tien )?(?:dat )?coc/,()=>{r.dep=0});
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
  // 지은 해. 숫자를 말했으면 그 숫자, 신축이라고만 하면 5년, 오래된 집만 아니면 되면 10년
  const old=v=>{r.set.set('age',Math.max(0,v))},yr=new Date().getFullYear();
  // 연도는 올해까지만 봄. "2027년 3월 이후 입주"는 지은 해가 아님
  const Y=`(${Array.from({length:yr-1969},(_,i)=>1970+i).join('|')})`,made='(?:지은|지어진|준공|완공|신축|건축)';
  eat(new RegExp(`${Y}\\s*년?\\s*(?:이후|부터)(?:에|로)?\\s*${made}\\S*|${Y}\\s*년?\\s*이후(?!\\S*\\s*(?:입주|이사|들어|살|계약|가능))|(?:built|constructed) (?:after|since|in or after) ${Y}|xay (?:sau|tu)(?: nam)? ${Y}`),m=>old(yr-(m[1]||m[2]||m[3]||m[4])))
    ||eat(/(?:신축|지은\s*지|건물|연식|준공|완공|built|xay)[^\d,.]{0,14}(\d+)\s*(?:년|years?|nam)(?!\s*계약)(?:\s*(?:이내|이하|안\S*|미만))?/,m=>old(+m[1]))||eat(/(\d+)\s*년\s*(?:이내|이하|미만|안)\S*\s*(?:신축|준공|완공|건물|지은|지어진)\S*/,m=>old(+m[1]))
    ||eat(/(?:오래된|낡은|옛날)\s*(?:건물|집|방|곳)?\S*\s*(?:말고|빼고|제외\S*|싫\S*|아닌|아니\S*)|(?:건물|집)\S*\s*(?:오래되지|낡지)\s*않\S*|(?:오래되지|낡지)\s*않은\s*(?:건물|집|방|곳)?|not (?:an? )?old (?:building|house)|khong (?:qua )?cu\b/,()=>old(10))
    ||eat(/신축\S*|새로\s*(?:지은|지어진)|(?:지은|지어진)\s*지\s*얼마\s*안\s*\S+|새\s*(?:건물|집)|new(?:ly built)? (?:building|house|home)|newly built|(?:nha )?moi xay/,()=>old(5));
  eat(/(\d+)\s*(?:개월|달|-?\s*months?|thang)/,m=>{r.set.set('stay',+m[1])})||eat(/(한|두|세|석)\s*달\s*(?:만(?!에)|동안|정도|짜리|간|계약|살)\S*|(?:only|just) (?:a|one) month|one[- ]month (?:lease|contract|stay|rental)|(?:chi|trong) mot thang/,m=>{r.set.set('stay',{두:2,세:3,석:3}[m[1]]||1)})||eat(/(\d+)\s*(?:년|year|nam)\s*(?:계약|lease|contract)/,m=>{r.set.set('stay',m[1]*12)})||eat(/한\s*학기|단기|semester|short[- ]term|hoc ky|ngan han/,()=>{r.set.set('stay',6)});
  const until=(m,d)=>{const n=new Date,y=n.getFullYear()+(m<n.getMonth()+1?1:0),z=x=>String(x).padStart(2,'0');r.set.set('move',`${y}-${z(m)}-${z(d||new Date(y,m,0).getDate())}`)};
  eat(/즉시(?:\s*입주)?|바로\s*(?:입주|들어)\S*|당장|(?:move in|available) (?:right )?now|immediately|right away|(?:vao )?o ngay/,()=>{r.set.set('move',today())})
    ||eat(/(?<!\d)(1[0-2]|[1-9])\s*월(?!\s*세)(?:\s*(\d{1,2})\s*일)?|\bthang (1[0-2]|[1-9])\b/,m=>until(+(m[1]||m[3]),+m[2]))||eat(new RegExp(`\\b(?:in|by|from|before|until|since) (${MONTH.join('|')})[a-z]*(?: (\\d{1,2})\\b)?`),m=>until(MONTH.indexOf(m[1])+1,+m[2]));
  flags(Object.keys(YES).filter(k=>YES[k][1]!=='가까운 편의시설'));
  // 영어 apartment는 그냥 집이라는 뜻일 때가 많아, 방 구조를 함께 적었으면(2 bedroom apartment) 아파트로 좁히지 않음
  eat(/오피스텔|(?:high-rise building )?\(?officetels?\)?|toa (?:nha )?cao tang/,()=>{r.set.set('house','officetel')})||eat(/아파트|\bapartments?(?: complex)?|\bapts?\b|(?:can ho |khu )?chung cu/,m=>{/^apartments?$/.test(m[0])&&r.forms?.size||r.set.set('house','apt')})||eat(/빌라|주택|villas?|low-rise(?: building)?|(?:toa )?nha (?:nho|thap tang)/,()=>{r.set.set('house','small')})||eat(/집\s*종류\S*\s*(?:상관\s*없|아무)\S*/,()=>{r.del.add('house')});
  // 단위까지 적은 금액만 있으면 월세로 봄
  if(r.fee===undefined)eat(/(\d[\d,]*(?:\.\d+)?)\s*(만|k\b|(?<!\d{3})m\b(?!²)|nghin|million|trieu)\s*(?:원|won)?\s*(이상|부터)?|(\d{2,3},?000)()\s*(?:원|won)?/,m=>{const v=toMan(m[1]||m[4],m[2]);m[3]?r.set.set('rentMin',v):r.fee=v});
  return r;
}
// 지도 챗봇(map)은 지도의 매물을 거르고, 커뮤니티의 게시글 검색(town)은 글을 찾음. 칸(#chat)은 같이 쓰지만 대화와 기록은 따로
let talked=[],put=null; // talked: 방금 보여 준 매물('N번'으로 고름). put: 동네를 보러 갈 때 잠깐 더한 조건
const chat=$('#chat'),logBox=$('#log'),line=$('#say');
const TALKS={map:$('#talkMap'),town:$('#talkTown')};
let who='map',talk=TALKS.map;
const FACEPIN='<svg viewBox="0 0 38 46" aria-hidden="true"><path fill="#0b66a8" d="M19 0a19 19 0 0 0-19 19c0 12 11 18 19 27 8-9 19-15 19-27A19 19 0 0 0 19 0z"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M13 14v2M25 14v2M11.5 23c4 5 11 5 15 0"/></g></svg>';
VAL.flat=[()=>tr('갈아타지 않는 곳'),o=>!picked||!(tripTo(o)?.[2]>0)];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const chip=(text,go,on)=>{const b=el('button','',text);b.type='button';if(on!==undefined)b.setAttribute('aria-pressed',on);b.onclick=go;return b};
const row=L=>{const d=el('div','chips');d.append(...L);return d};
// 지금 화면: map 지도, community 커뮤니티 (그 밖에서는 챗봇이 없음)
const here=()=>{const p=document.body.dataset.page;return p==='map'?(onMap()?'map':'list'):p};
function openLog(on=true){if(chat.dataset.at==='side')on=true;logBox.hidden=!on;$('#who').setAttribute('aria-expanded',on);if(on){look(false);talk.scrollTop=1e9}}
// 질문 하나와 그 답을 한 묶음(.qa)으로. 새로 물으면 앞의 답은 접고 질문만 한 줄로 남김
const fold=(q,on)=>{q.classList.toggle('fold',on);const b=q.querySelector('.foldb');if(b){b.setAttribute('aria-expanded',!on);b.textContent=tr(on?'답 보기':'접기')}};
function add(e){
  let q=talk.lastElementChild;
  if(e.matches('.said')||!q){
    talk.querySelectorAll('.qa').forEach(x=>x.querySelector('.turn')&&x.querySelector('.said')&&fold(x,true));
    q=el('section','qa');talk.append(q);
    if(e.matches('.said')){const b=el('button','foldb',tr('접기'));b.type='button';q.append(b)}
  }
  const b=q.querySelector(':scope>.foldb');e.matches('.said')&&b?b.before(e):q.append(e);
  chat.classList.add('on');openLog();requestAnimationFrame(()=>{talk.scrollTop=q.offsetTop-12});save();return e;
}
// 챗봇 말: 글과 표는 말풍선에, 버튼과 카드는 그 아래에
function bot(...kids){const d=el('div','turn'),s=el('div','say');d.innerHTML=FACEPIN;kids=kids.flat().filter(Boolean).map(k=>typeof k==='string'?el('p','',k):k);s.append(...kids.filter(k=>/^(P|DL)$/.test(k.tagName)));if(s.children.length)d.append(s);d.append(...kids.filter(k=>k.parentNode!==s));return add(d)}
const mine=(text,hits)=>add(hits?.length?paint(text,hits):el('div','said',text));
// 지난 질문은 다시 누르지 못하게 하고, 동네를 보러 갈 때 더한 조건은 뺌
function freeze(){if(put&&extra.get('place')===put){extra.delete('place');refresh()}put=null;talk.querySelectorAll('.chips button').forEach(b=>b.disabled=true)}
// 매물, 동네, 글 버튼은 번호만 적어 두고 여기서 한꺼번에 처리(새로 고친 뒤에도 눌리게)
for(const k in TALKS)TALKS[k].addEventListener('click',e=>{const b=e.target.closest('button'),d=b?.dataset;if(!d)return;if(b.matches('.foldb')){fold(b.parentNode,!b.parentNode.matches('.fold'));return save()}if(d.post)return openPost(d.post);if(d.town||d.home)leave(d.town,(window.HOMES||[]).find(o=>o.id===+d.home))});
function leave(place,o){
  if(here()==='map'){if(place){extra.set('place',put=place);refresh()}if(small.matches)openLog(false);if(o)show(o);return save()}
  asked=true;if(place&&!extra.has('place'))extra.set('place',put=place);window.sought=true;refresh();save();location.hash='list';if(o)setTimeout(()=>show(o));
}
function homeBtn(o,head){const b=el('button'),t=tripTo(o);b.type='button';b.dataset.home=o.id;b.append(el('b','',head),el('small','',`${titleOf(o)} · ${o.area}㎡ · ${o.floor?tr`${o.floor}층`:tr('반지하')}`+(t?` · ${tr(t[1])} ${tr`${t[0]}분`}`:'')));return b}
// 지난 대화에 남은 매물 버튼 가운데 남성에게 보여 주면 안 되는 것(여성 전용)을 감춤
function veil(){for(const k in TALKS)TALKS[k].querySelectorAll('[data-home]').forEach(b=>{const o=(window.HOMES||[]).find(o=>o.id===+b.dataset.home);b.hidden=!!o&&window.sex==='m'&&o.has.includes('women')})}
function cards(L){
  talked=L.slice(0,3);if(!talked.length)return;
  const d=el('div','cards');d.append(...talked.map((o,i)=>homeBtn(o,`${i+1}. ${tr`월세 ${won(o.rent)}`} · ${tr`보증금 ${won(o.dep)}`}`)));return d;
}
// 챗봇 조건이 바뀌면 목록과 지도를 다시 그림
const refresh=()=>changed();
// 예문: 지도 챗봇에서는 버튼 모양이 아니라 글로만 보임(chat.css). 누르면 그대로 물어봄
const samples=(L,go=hear)=>row(L.map(s=>chip(tr(s),()=>go(tr(s)))));
// 있다/없다 조건을 모두 눌러서 고르는 칸. 검색 화면의 '조건 더 고르기'에서 씀
function picker(after){ // 모든 매물이 맞는 조건(외국인 계약, 반지하 아님)은 고르는 목록에 넣지 않음
  const g={};Object.entries(YES).forEach(([id,c])=>id!=='foreign'&&id!=='nobase'&&(g[c[1]]||=[]).push(id));
  const box=el('div','menu'),draw=()=>box.replaceChildren(...Object.entries(g).flatMap(([n,L])=>[el('b','',tr(n)),row(L.map(id=>chip(tr(YES[id][0]),()=>{wants.delete(id);extra.has(id)?extra.delete(id):extra.set(id,true);after(draw)},extra.has(id))))]),el('p','n',tr`맞는 매물 ${rents().length}개`));
  draw();return box;
}
const help=()=>bot(tr('이렇게 적어 보세요'),samples(['월세+관리비 45만원 이하','학교까지 걸어서 10분','공원과 헬스장 가까운 방','침대 있는 방','3개월 계약']));
const seeAll=()=>chip(tr`맞는 매물 ${rents().length}개 모두 보기`,()=>leave());
// first: 답하기 바로 전에 할 일(적은 말을 대화에 올리기)
function answer(o,t,first){
  // '얼마'만 있으면 처음에 필요한 돈. '관리비 얼마'처럼 다른 줄이 있으면 그 줄만
  let R=ROWS.filter(r=>r[1].test(t));if(R.length>1&&!/처음|초기|총|전부|수수료|복비|upfront|total|agent fee|broker|tong|moi gioi/.test(t))R=R.filter(r=>r[0]!=='처음에 필요한 돈');
  const L=[...R.map(r=>[tr(r[0]),r[2](o)]),...Object.keys(YES).filter(k=>YES[k][2].test(t)).map(k=>[tr(YES[k][0]),yes(k,o)?tr('네'):tr(blankOf(k,o)?'확인 필요':'아니요')])].filter(r=>r[1]);
  const gone=NODATA.filter(m=>m[1].test(t)),pass=gone.some(m=>isPass(m[0]));gone.filter(m=>!isPass(m[0])).reverse().forEach(m=>L.unshift([tr(m[0]),tr('자료 없음')]));
  if(!L.length&&!pass)return false;
  const d=el('dl');L.forEach(([a,b])=>d.append(el('dt','',a),el('dd','',b)));
  first?.();bot(el('p','',titleOf(o)),pass?tr(PASS):null,L.length?d:null);return true;
}
// 병원 질문: 고른 대학(없으면 광주 전체)에서 가까운 외국인 친화병원 3곳. 과목 이름이 있으면 그 과목만
function clinic(t,first){
  if(!window.HOSPITAL||!/병원|의원|의사|아프|아파|hospital|clinic|doctor|benh vien|bac si|phong kham/.test(t)||/방\b|방\s|방$|집|매물|원룸|투룸|오피스텔|아파트|빌라|\brooms?\b|\bphong\b(?! kham)/.test(t))return false;
  const u=parse(t).uni||picked,all=u?clinics({y:u.lat,x:u.lng}):HOSPITAL,want=d=>d.split(' 외 ')[0].split(', ').some(k=>t.includes(k)||lang!=='ko'&&t.includes(plain(tr(k)))),
    fit=all.filter(h=>want(h.dept)),L=(fit.length?fit:all).slice(0,3),d=el('dl');
  L.forEach(h=>d.append(el('dt','',h.name),el('dd','',[deptOf(h),timeOf(h),h.tel,h.note&&tr(h.note),u&&tr`${nick(u)}에서 직선 ${far1(gap({y:u.lat,x:u.lng},h.y,h.x))}`].filter(Boolean).join(' · '))));
  first?.();bot(el('p','',u?tr`${nick(u)}에서 가까운 외국인 친화병원입니다.`:tr('광주의 외국인 친화병원입니다. 대학교를 고르면 가까운 곳부터 보여 드립니다.')),d,
    el('p','n',tr('무료 의료통역을 미리 신청할 수 있습니다: 062-956-3353 (광주이주민건강센터). 진료 시간은 가기 전에 전화로 확인하세요.')),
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
  if(!id)return{lines:[tr('어느 나라 사람이 많은 동네가 궁금하십니까?')],chips:row(Object.entries(FROM).map(([k,[n]])=>chip(tr(n),()=>go(k,tr(n)))))};
  const{dong,gu}=NATION[id],n=tr(FROM[id][0]),list=L=>L.map(([d,c])=>tr`${d} ${c.toLocaleString()}명`).join(', '),top=dong.slice(0,3),
    L=top.map(([d])=>[d,(window.HOMES||[]).filter(o=>o.p[3]===d&&!barred(o)).length]).filter(d=>d[1]);
  return{lines:[tr`${n} 사람이 많은 구: ${list(gu.slice(0,3))}`,tr`광산구 안에서는: ${list(top)}`,tr('동별 자료는 광산구만 공개돼 있습니다. 유학생만이 아니라 등록외국인 전체이고, 추천 순서에는 쓰지 않습니다.')],chips:L.length?row(L.map(([d])=>chip(tr`${d} 매물 보기`,()=>see(d)))):null}}
function folkSay(id){const f=folk(id,(k,n)=>{freeze();add(el('div','said tap',n));folkSay(k)},d=>{freeze();leave(d)});bot(...f.lines.map((s,i)=>i===2?el('p','n',s):s),f.chips);if(who==='town')keepTurn(talk.lastElementChild)}
// 읽은 조건을 화면에 반영. did: 더한 조건, off: 뺀 조건
function apply(r){
  const did=[],off=[];
  // 새로 말한 한도가 전에 말한 '이상'보다 낮으면 앞의 것은 뺌
  [['fee','rentMin'],['dep','depMin']].forEach(([k,min])=>{if(r[k]!==undefined&&!r.set.has(min)&&extra.get(min)>r[k])extra.delete(min)});
  if(r.reset){session='';extra.clear();wants.clear();feels.clear();adds.clear();tale=null;order='fit';limit=Infinity;forms.clear();limits();kinds();slide('fee',Infinity);slide('dep',Infinity);off.push(tr('모든 조건'))}
  if(r.uni&&r.uni!==picked){pick(r.uni);did.push(nick(r.uni))}else if(r.uni)did.push(nick(r.uni));
  if(r.forms){forms.clear();r.forms.forEach(f=>forms.add(f));kinds();forms.size?FORMS.forEach(f=>forms.has(f[0])&&did.push(f[1])):off.push(tr('방 구조'))}
  [['fee','월세'],['dep','보증금']].forEach(([k,n])=>{if(r[k]===undefined)return;slide(k,r[k]);r[k]<Infinity?did.push(k==='fee'?tr`월세 ${won(r[k])} 이하`:r[k]?tr`보증금 ${won(r[k])} 이하`:tr('보증금 없음')):off.push(tr(n))});
  // 통학 시간은 하나만 둠: 새로 말한 것이 앞의 것을 대신함
  if(r.set.has('time'))limit=Infinity,limits();else if(r.limit!==undefined)extra.delete('time');
  if(r.limit!==undefined){limit=r.limit;limits();limit<Infinity?did.push(tr(limit+'분 이내')):off.push(tr('통학 시간'))}
  if(r.order){order=r.order;did.push(tr(ORDER[order][0]))}
  r.del.forEach(id=>{if(extra.has(id)){off.push(nameOfCond(id,extra.get(id)));extra.delete(id)}});
  r.set.forEach((v,id)=>{wants.delete(id);extra.set(id,v);did.push(nameOfCond(id,v))});
  return{did,off};
}
// 알아들은 부분을 원래 문장에서 찾아 색칠. 성조 부호와 대소문자를 뺀 글자 위치를 원래 글자 위치로 되돌림
const NAME={uni:'대학교',fee:'월세',dep:'보증금',limit:'통학',order:'순서',forms:'방 구조'};
const SET={walk:'통학',time:'통학',flat:'통학',place:'동네',house:'건물',move:'입주',stay:'계약 기간',total:'월세+관리비',fee:'관리비',rentMin:'월세',depMin:'보증금',areaMin:'면적',areaMax:'면적',floorMin:'층',floorMax:'층',age:'지은 해'};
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
  return[ok.length?tr('조건 하나를 빼면 볼 수 있습니다.'):tr('조건을 여러 개 빼야 볼 수 있습니다.'),row([...ok.map(([n,c,off])=>{const t=tr`${n} 빼기 (${c}개)`;return chip(t,()=>go(t,()=>{off();refresh()}))}),...(here()==='map'?[chip(tr('처음부터'),()=>hear('초기화'))]:[])])];
}
// 동네(법정동)로 묶음. 월세는 실거래 가운데 값, 통학은 맞는 매물의 가운데 값
function towns(){
  const g=new Map();rents().forEach(o=>(g.get(o.town)||g.set(o.town,[]).get(o.town)).push(o));
  const mid=L=>L[Math.floor((L.length-1)/2)];
  // 실거래 자료는 40㎡ 이하 원룸 크기라 투룸 이상을 고르면 쓰지 않음
  const big=forms.size&&![...forms].some(f=>f[0]==='1')||extra.get('house')==='apt';
  return[...g].map(([town,L])=>{const R=!big&&window.RENT?.[town]?.all,t=picked&&mid(L.map(tripTo).filter(Boolean).sort((a,b)=>a[0]-b[0]));return{town,L,fit:order==='fit'?L.slice(0,3).reduce((s,o)=>s+score(o),0)/Math.min(3,L.length)+Math.min(3,L.length)*2:0,real:R,rent:R?R[0]:mid(L.map(o=>o.rent).sort((a,b)=>a-b)),trip:t||null}})
    .sort((a,b)=>b.fit-a.fit||(order==='near'&&picked?(a.trip?.[0]??999)-(b.trip?.[0]??999)||a.rent-b.rent:a.rent-b.rent||(a.trip?.[0]??999)-(b.trip?.[0]??999)));
}
// ---- 지도: 지도와 목록이 바로 바뀌므로 바뀐 조건과 개수만 답함 ----
function reply(r,{did,off},{all,miss}){
  const L=rents(),out=[],near=inView().length,at=here(),n=k=>el('p','n',k);
  // 동네를 말하면 그 동네로. 지금 지도 안에 맞는 매물이 없으면 고른 대학교의 도보권으로(대학교가 없으면 매물이 모두 보이게)
  const move=!showing()&&!r.uni&&(L.length&&r.set.has('place')||!near);if(move)picked&&!(L.length&&r.set.has('place'))?later('select',picked):L.length&&later('fit',L);
  if(did.length)out.push(tr`찾은 조건: ${did.join(', ')}`);
  if(off.length)out.push(tr`뺀 조건: ${off.join(', ')}`);
  out.push(...lacks(miss,n=>tr`${n}: 아직 자료가 없어서 빼고 찾았습니다.`));
  out.push(n(tr`맞는 매물 ${L.length}개`+(L.length>3?' · '+tr`${tr(ORDER[order][0])} 3개`:'')));
  if(r.studio){
    const c=f=>{const keep=[...forms];forms.clear();forms.add(f);const c=rents().length;forms.clear();keep.forEach(k=>forms.add(k));return c};
    out.push(tr('studio라고 해도 주방이 따로 있는 1.5룸일 때가 많아서 둘 다 찾았습니다.'),row(['1','1.5'].map(f=>chip(tr`${nameIn(FORMS,f)}만 보기 (${c(f)}개)`,()=>{forms.clear();forms.add(f);kinds();refresh();bot(n(tr`맞는 매물 ${rents().length}개`),cards(rents()))}))));
  }
  if(at==='map'&&!showing()&&!move&&!r.uni&&near<L.length)out.push(tr`지금 지도 안에는 ${near}개 있습니다.`);
  if(all&&L.length){const m=k=>Math.round(L.reduce((s,o)=>s+o[k],0)/L.length);out.push(tr`매물 평균: 월세 ${won(m('rent'))}, 보증금 ${won(m('dep'))}, 관리비 ${won(m('fee'))}`)}
  if(L.length)out.push(cards(L));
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
// file: 함께 읽을 사진이나 PDF
async function posts(text,file){
  const id=++job,d=bot(tr(file?'사진·파일을 읽고 글을 찾는 중입니다…':'커뮤니티 글에서 찾는 중입니다…')),mineTalk=who,qa=d.closest('.qa'),by=chatOwner,at=townRoom,w=await inTown().catch(()=>{});
  const A=w&&await w.askTown(text,true,file&&{type:file.type,data:file.data}).catch(()=>{});
  if(id!==job||!d.isConnected){d.remove();keepTurn(qa,by,at);return save()} // 그사이 다른 말을 했거나 처음부터 다시 시작함
  const s=d.querySelector('.say');s.replaceChildren(...(A?[...A.notes]:[tr('커뮤니티 글을 불러오지 못했습니다. 잠시 뒤 다시 물어봐 주세요.')]).filter(Boolean).map(t=>el('p','',t)));
  if(A?.posts.length){const c=el('div','cards');c.append(...A.posts.map(p=>{const b=el('button');b.type='button';b.dataset.post=p.id;b.append(el('b','',p.by),el('span','cut',p.text));return b}));d.append(c)}
  save(mineTalk);if(mineTalk==='town')keepTurn(qa,by,at);
}
async function openPost(id){location.hash='community';if(small.matches)openLog(false);const w=await inTown().catch(()=>{});
  // 커뮤니티 화면이 아직 숨어 있으면 글의 자리를 잴 수 없어 엉뚱한 글이 보임. 화면이 나온 다음에 염
  for(let i=0;i<20&&$('#town')?.hidden;i++)await new Promise(r=>setTimeout(r,20));
  await new Promise(r=>setTimeout(r,20));w?.openTown(id)}
// 자료가 없어 못 찾는 말. 못 알아들은 척하지 않고 알려 줌
const SPOKEN=/(?:영|베트남|중국|우즈베?크?|우즈벡|네팔|몽골|외국|모국)어(?!\s*(?:학원|수업|공부|과외))|통역|(?:(?<!\bi (?:can )?)speaks?|speaking|\bin) (?:my language|english|vietnamese|chinese|mandarin|uzbek|nepali|mongolian)|(?:english|vietnamese|chinese|mandarin|uzbek|nepali|mongolian)[- ](?:speak\w*|spoken|ok\b)|interpreter|tieng (?:anh|viet|trung|uzbek|nepal|mong co)|phien dich/;
// 실제 매물 글에 거의 적혀 있지 않아 자료에 넣지 않은 것: [이름, 알아듣는 말, AI가 이미 알렸는지 볼 말]
const NODATA=[['외국어 상담',SPOKEN,/언어|외국어|language|ngon ngu|speak|speaker|noi tieng/],
  ['보증금 나눠 내기',/분납|보증금\S*\s*(?:을\s*)?(?:나눠|나누어|쪼개)|(?:deposit|bond)\b.{0,20}\binstall?ments?|installments?.{0,20}\bdeposit|(?:coc|dat coc).{0,20}(?:tra gop|chia nho)|(?:tra gop|chia nho).{0,20}\bcoc/,/분납|나눠|instal|gop|chia nho/],
  ['보증금 보증보험',/보증\s*보험|deposit (?:guarantee|insurance)|bao hiem (?:tien )?(?:dat )?coc/,/보증\s*보험|insurance|guarantee|bao hiem/],
  ['여권만으로 계약',/여권(?:만|으로)|등록증\s*(?:이|은)?\s*(?:아직\s*)?(?:없|전|안|나오기)|(?:only|just|with) (?:have |got )?(?:a |my )?passport|(?:no|without|(?:don'?t|do not) have|not have|waiting for|chua co)\s*(?:an?|my|the)?\s*(?:arc\b|alien registration)|(?:chi (?:co )?|bang )ho chieu/,/여권|등록증|passport|\barc\b|alien reg|ho chieu|护照|登录证|登陆证|pasport|паспорт/]];
// 여권만 있다는 말에는 '자료가 없다' 대신 계약할 수 있다고 알려 줌. 방을 못 구한다는 뜻으로 읽히지 않게 함
const PASS='여권만 있어도 계약할 수 있습니다. 다만 집주인마다 다르니 먼저 물어보세요. 외국인등록 전에는 보증금이 적은 집이 안전합니다.',isPass=u=>NODATA.at(-1)[2].test(plain(u)),noPass=L=>L.filter(u=>!isPass(u));
// 반영하지 못한 말(L)을 알리는 줄. say: 여권 말고 남은 것을 적을 문장
const lacks=(L,say)=>[...(noPass(L).length?[say(noPass(L).join(', '))]:[]),...(L.some(isPass)?[tr(PASS)]:[])];
const MISS=[['조용한 곳',/조용|시끄|소음|quiet|noise|noisy|yen tinh|\bon ao/],['안전한 곳',/안전|치안|위험|safe\w*|crime|an toan|an ninh khu/],['카페나 놀 곳',/(?<!스터디\s*)카페|술집|놀\s*곳|(?<!study )\bcafes?\b/],['아르바이트',/알바|아르바이트|일자리|part[- ]?time|lam them/],...NODATA];
// 적은 말을 읽고 답함
// shown: 다른 언어로 적어 번역한 말이면 화면에 보여 줄 원문
function hear(text,shown){
  text=text.trim();if(!text)return;line.value='';job++;
  const town=who==='town',t=plain(text),now=!town&&opened(),say=hits=>{if(told)return;told=1;if(!Array.isArray(hits))hits=0;freeze();shown?said(shown,text):mine(text,hits)};let told=0; // 적은 말은 한 번만 올림
  if(!town){
    // 보여 준 매물을 번호로
    const nth=t.match(/^\s*([1-3])\s*번|^\s*(?:show|open|xem)?\s*(?:number|no\.?|so|#)?\s*([1-3])\s*$/);
    if(nth&&talked[(nth[1]||nth[2])-1]&&!barred(talked[(nth[1]||nth[2])-1])){const o=talked[(nth[1]||nth[2])-1];say();leave(null,o);return answer(o,t.replace(nth[0],' '))}
    // 열어 둔 매물에 대한 질문
    const about=/이\s*(?:집|방|매물|곳)|여기|\bthis\b|(?:nha|phong|can) nay/.test(t),quiz=/[?？]\s*$|얼마|언제|몇|되나|돼요?\s*$|있나|있어요?\s*$|bao nhieu|khi nao/.test(t)&&!/찾|보여|추천|있는|가능한|show|find|any|\btim\b/.test(t);
    if(now&&(about||quiz)&&answer(now,t,say))return;
    if(about&&!now){say();return bot(tr('먼저 지도나 목록에서 매물을 하나 눌러 주세요.'))}
    if(/도움|뭐\S*\s*(?:물어|검색|할\s*수)|무엇|help|what can|giup/.test(t)){say();return help()}
  }
  const f=folkIn(t),r=parse(f?f.rest:text),safe=wantSafe(t),miss=MISS.filter(m=>m[1].test(t)&&!(safe&&m[0]==='안전한 곳')).map(m=>tr(m[0]));direct(t,r);
  if(/동네\s*(?:상관\s*없|아무)/.test(t)&&extra.has('place'))r.del.add('place');
  const room=r.reset||[r.fee,r.dep,r.forms,r.limit].some(v=>v!==undefined)||/매물|(?:방|집|동네)\S*\s*(?:찾|추천|보여|구해|구하)|(?:find|show|looking for)\b.*\b(?:rooms?|homes?|places?|areas?)|tim (?:phong|nha|khu)/.test(t);
  const wantsPost=/커뮤니티|게시\s*[글물]|후기|(?<![가-힣])글\S?\s*(?:찾|보여|있)|\bposts?\b|\breviews?\b|community|bai viet|danh gia|cong dong/.test(f?f.rest:t);
  // 게시글 검색은 글만 찾음. 방을 찾는 말이면 검색으로 이어 줌
  if(town){
    if(!wantsPost&&f){say(r.hits);return folkSay(f.id)}
    if(room&&!wantsPost){say();return bot(tr('방은 홈에서 찾아 드립니다. 적은 말 그대로 검색하시겠습니까?'),row([chip(tr('이 말로 검색하기'),()=>window.seek(shown||text))])),keepTurn(talk.lastElementChild)}
    say();return void posts(text);
  }
  if(wantsPost){say();return bot(tr('글은 커뮤니티의 게시글 검색에서 찾아 드립니다.'),row([chip(tr('커뮤니티에서 찾기'),()=>{location.hash='community';setTimeout(()=>listen(shown||text))})]))}
  if(clinic(t,say))return;
  if(f){say(r.hits);folkSay(f.id);if(!r.hits.length&&!miss.length&&!r.reset)return}
  if(!picked&&!r.uni&&(r.set.has('walk')||r.set.has('time')||r.limit<Infinity||r.order==='near')){
    say(r.hits);if(r.reset)apply({...r,limit:undefined,order:undefined,set:new Map()});
    return bot(tr('대학까지 걸리는 시간을 보려면 먼저 대학교를 골라 주세요.'),row(U.map(u=>chip(nick(u),()=>hear(`${nick(u)} ${text}`)))))}
  say(r.hits);
  if(safe)safer(r,t);
  const what=apply(r),all=/평균|average|trung binh/.test(t),count=/몇\s*(?:개|곳)|how many|bao nhieu (?:phong|nha)|보여|찾아|추천|매물|show|find|list|\btim\b/.test(t);
  if(what.did.length||what.off.length||!miss.length&&(all||count)){refresh();const m=noPass(miss).length&&member();reply(r,what,{all,miss:m?miss.filter(isPass):miss});return m?void dream(shown||text,noPass(miss)):undefined}
  guess(shown||text,miss);
}
// 정해 둔 말로 못 읽은 말은 AI에 물어봄. 그래도 조건이 없으면 예시를 보여 줌
async function guess(text,miss){
  const id=job,d=bot(tr('AI가 읽는 중입니다…')),at=who,g=await window.understand?.(text);
  d.remove();if(id!==job||at!==who)return save(at);
  const what=g?.ai?apply(g):{did:[],off:[]};g?.wants.forEach(w=>{if(!extra.has(w)){wants.add(w);what.did.push(tr`${tr(YES[w][0])} (있으면 좋음)`)}});
  if(what.did.length||what.off.length){refresh();const m=noPass(g.unknown).length&&member();reply(g,what,{miss:m?g.unknown.filter(isPass):g.unknown});return m?void dream(text,noPass(g.unknown)):undefined}
  const lost=[...new Set([...miss,...(g?.unknown||[])])];
  if(noPass(lost).length&&member()&&!g?.out){if(lost.some(isPass))bot(tr(PASS));return void dream(text,noPass(lost))}
  bot(...lost.length?lacks(lost,n=>tr`${n}: 아직 자료가 없어서 찾을 수 없습니다.`):[tr('제가 아는 조건을 찾지 못했습니다. 이렇게 적어 보세요.')],samples(['전남대 근처 월세 40만원 이하','학교까지 30분 이내, 침대 있는 방','보증금 200만원 이하 3개월 계약']),...(signedIn()&&!g?.out?[]:[el('p','n',tr(g?.out?'로그인하지 못했습니다. 다시 해 주세요.':'둘러보는 중입니다. AI로 찾기는 로그인하면 쓸 수 있습니다.')),row([chip(tr('로그인하기'),()=>askLogin(''))])]));
}
// '갈아타지 않는 곳'은 parse 뒤에 따로 읽음
function direct(t,r){const m=t.match(/(?:안|않고)?\s*(?:갈아타지\s*않\S*|환승\s*(?:없\S*|안\s*\S*)|안\s*갈아\S*)|(?:no|without) (?:a )?transfers?|direct bus|khong (?:phai )?(?:chuyen|doi) (?:xe|tuyen)/);if(m){r.set.set('flat',true);r.hits.push([m[0].trim(),'set','flat'])}}
// ---- 화면마다 챗봇 자리 ----
// float: 지도 위에 뜨는 창(닫으면 동그란 버튼), side: 커뮤니티 오른쪽 칸, bar: 휴대폰 커뮤니티의 한 줄, none: 없음
const BOT={
  map:['지도 챗봇','예: 침대 있고 40만원 이하',['월세+관리비 45만원 이하','학교까지 걸어서 10분','가까운 병원 어디예요?']],
  town:['게시글 검색','예: 보증금을 못 돌려받으면?',[],'커뮤니티에 올라온 글을 찾아 드립니다. 궁금한 것을 적어 주세요.']
};
function seat(){
  const at=here(),spot=at==='map'?'float':at==='community'?small.matches?'bar':'side':'none',w=at==='community'?'town':'map',was=chat.dataset.at;
  document.body.dataset.chat=chat.dataset.at=spot;
  if(w!==who||!was){save();who=w;talk=TALKS[w];for(const k in TALKS)TALKS[k].hidden=k!==w;line.value='';talked=[];put=null;look(false);chat.classList.toggle('on',!!talk.children.length);carry()}
  $('#plus').hidden=w!=='town';if(w==='town'&&recallId)recall();
  const[name,hint,L,hello]=BOT[w];
  chat.setAttribute('aria-label',tr(name));$('#who b').textContent=$('#log .top b').textContent=tr(name);line.placeholder=tr(hint);
  $('#hello').replaceChildren(hello?el('p','',tr(hello)):el('b','',tr('이렇게 적어 보세요')),...(L.length?[samples(L,w==='map'?tapped:listen)]:[]));
  if(spot!==was)openLog(spot==='side');
}
small.addEventListener('change',()=>seat());
// 게시글 검색 칸 크기. 끌거나 화살표 키로 바꾸고, 두 번 누르면 처음 크기로. 이 브라우저에 적어 둠
{
  const grip=$('#pull'),most=()=>Math.min(innerWidth*.6,innerWidth-424),set=(w,keepIt)=>{
    if(w)w=Math.round(Math.max(Math.min(w,most()),280));
    w?document.body.style.setProperty('--chatw',w+'px'):document.body.style.removeProperty('--chatw');
    if(keepIt)try{w?localStorage.chatw=w:localStorage.removeItem('chatw')}catch{}
  mark()},now=()=>chat.getBoundingClientRect().width;
  function mark(){grip.setAttribute('aria-valuemin',280);grip.setAttribute('aria-valuemax',Math.round(Math.max(most(),280)));grip.setAttribute('aria-valuenow',Math.round(now()))}
  grip.onfocus=mark;
  let from=null;
  try{if(+localStorage.chatw)document.body.style.setProperty('--chatw',+localStorage.chatw+'px')}catch{}
  grip.onpointerdown=e=>{if(e.button)return;e.preventDefault();grip.focus({preventScroll:true});grip.setPointerCapture(e.pointerId);from={x:e.clientX,w:now(),did:false};grip.classList.add('on');document.body.classList.add('pulling')};
  grip.onpointermove=e=>{if(from&&(from.did||Math.abs(e.clientX-from.x)>2)){from.did=true;set(from.w+from.x-e.clientX)}};
  grip.onlostpointercapture=()=>{if(from?.did)set(now(),true);from=null;grip.classList.remove('on');document.body.classList.remove('pulling')};
  grip.ondblclick=()=>set(0,true);
  grip.onkeydown=e=>{const d={ArrowLeft:20,ArrowRight:-20}[e.key];if(d){e.preventDefault();set(now()+d,true)}};
}
// ---- 자동 번역(api/translate.js, Gemini): 다른 언어로 적은 말은 한국어로 바꿔 읽고, 답은 그 언어로 바꿔 보여 줌. 안 되면 번역 없이 그대로 ----
// tongue: 챗봇이 답할 언어. 비어 있으면 화면 언어 그대로. 한국어, 영어, 베트남어만 씀(answerIn)
let tongue=nation&&SPEAK[nation.id]!==lang?SPEAK[nation.id]:'',trOff=false,turnOf=Promise.resolve();
const said2={}; // 이미 번역한 답
async function ai(body,ms){
  if(trOff)return;
  try{const r=await fetch('api/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(ms)});if(r.status===503||r.status===404)trOff=true;return r.ok?await r.json():undefined}catch{}
}
function said(shown,ko){const d=el('div','said',shown);d.append(el('small','ko',tr`Gemini 번역: ${ko}`));return add(d)}
// 적은 말을 순서대로 처리. 한글이 있거나 글자가 없으면(번호, 금액) 바로 읽음
function listen(text){
  text=text.trim();if(!text)return;line.value='';look(false);const at=who,by=chatOwner;
  turnOf=turnOf.then(async()=>{
    if(at==='town'&&by!==chatOwner)return; // 기다리는 동안 계정이 바뀌면 버림
    if(/[가-힣]/.test(text)){tongue=lang==='ko'?'':'ko';return hear(text)}
    if(trOff||!/\p{L}{2}/u.test(text))return hear(text);
    const a=add(el('div','said',text)),b=add(el('div','turn wait'));b.innerHTML=FACEPIN;b.append(el('div','say',tr('번역하는 중입니다…')));
    const r=await ai({say:text},13000);b.remove();if(at==='town'&&by!==chatOwner)return;if(at!==who)return save(at); // 기다리는 동안 다른 챗봇으로 옮기면 질문만 남김
    a.closest('.qa')?.remove();
    if(!r)return hear(text);
    if(r.lang==='ko')return hear(text);
    if(r.lang!=='other')tongue=answerIn(r.lang);
    // 번역한 말에서 조건을 덜 찾으면 원문 그대로 읽음
    parse(r.ko).hits.length<parse(text).hits.length?hear(text):hear(r.ko,text);
  }).catch(e=>console.error(e));
}
// 지도 챗봇의 첫 예문: 화면 언어로 적혀 있고 room.js가 아는 말이라 번역 없이 바로 읽음
function tapped(s){look(false);turnOf=turnOf.then(()=>{tongue='';hear(s)}).catch(e=>console.error(e))}
// 새로 나온 챗봇 말과 버튼을 tongue로 바꿈. 이름만 있는 칸과 숫자는 그대로
let watching=false;
function watch(){
  if(watching)return;watching=true;
  const O=new MutationObserver(M=>{const N=new Set;for(const m of M)for(const n of m.addedNodes){const e=n.nodeType===3?n.parentElement:n,t=e?.closest?.('.turn:not(.wait),.said.tap');if(t&&t.isConnected)N.add(e)}if(tongue&&!trOff&&N.size)speak([...N],tongue)});for(const k in TALKS)O.observe(TALKS[k],{childList:true,subtree:true});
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
// ---- 지난 세션 ----
// 지도 챗봇: 이 브라우저에 30개까지. 게시글 검색: 로그인했으면 내 계정(Supabase chat_sessions, 7일, 고정하면 계속), 아니면 사이트를 나갈 때까지만
// 새 탭에서는 새 세션으로 시작
const SHELF='gj-chats',MANY=30,now2={map:'',town:''}; // now2: 지금 이어 가는 대화의 번호
const boxed=(box,k)=>{try{return JSON.parse(box()[SHELF])[k]||[]}catch{return[]}};
const shelf=()=>({map:boxed(()=>localStorage,'map'),town:boxed(()=>sessionStorage,'town')});
function store(s){for(const[box,k]of[[()=>localStorage,'map'],[()=>sessionStorage,'town']])for(;;){try{box()[SHELF]=JSON.stringify({[k]:s[k]});break}catch{if(!s[k].length)break;s[k].pop()}}} // 자리가 모자라면 오래된 것부터 지움
// 로그인한 계정의 번호. 로그인하지 않았거나 닉네임만 정했으면 ''
const myId=()=>{try{const k=Object.keys(localStorage).find(k=>/^sb-.+-auth-token$/.test(k)),u=k&&JSON.parse(localStorage[k]).user;return u&&!u.is_anonymous&&u.id||''}catch{return''}};
let chatOwner=myId(),townRoom={id:null},turnsKept=Promise.resolve(),recallId='';const wiped=new Set(); // townRoom: 지금 세션(id는 처음 저장할 때 정해짐). recallId: 새로 고친 뒤 다시 열 세션. wiped: 지운 세션(늦게 온 답을 저장하지 않음)
const remember=()=>{try{sessionStorage.chats=JSON.stringify({...now2,owner:chatOwner,room:townRoom.id||recallId})}catch{}};
// 질문 하나와 답(.qa)을 내 계정에 저장. by, at: 질문할 때의 계정과 세션. 넣은 파일은 이름도 저장하지 않음
function keepTurn(qa,by=chatOwner,at=townRoom){
  const q=qa?.querySelector('.said');if(!by||by!==chatOwner||!q)return;
  const c=q.cloneNode(true);c.querySelectorAll('small').forEach(x=>x.remove());
  const turn={q:c.textContent.trim().slice(0,500),a:[...qa.querySelectorAll('.turn .say>*')].map(e=>e.textContent.slice(0,1500)).slice(0,12),p:[...qa.querySelectorAll('[data-post]')].map(b=>+b.dataset.post).slice(0,10)};
  if(q.querySelector('[data-file]'))turn.f=true;
  turnsKept=turnsKept.then(async()=>{const w=await inTown();if(by!==chatOwner||wiped.has(at.id))return;at.id=await w.chats.add(by,at.id,turn);if(at===townRoom)remember()})
    .catch(e=>{console.error(e);if(by===chatOwner&&qa.isConnected&&!qa.querySelector('.unkept'))qa.append(el('p','fine unkept',tr('이 대화는 내 계정에 저장하지 못했습니다.')))});
}
// 내 계정에 저장한 세션을 다시 그림
function redraw(c,w){
  const T=TALKS.town;townRoom={id:c.id};
  T.replaceChildren(...c.turns.map(t=>{
    const s=el('section','qa'),q=el('div','said',String(t.q)),b=el('button','foldb',tr('접기')),d=el('div','turn'),say=el('div','say');b.type='button';
    if(t.f)q.prepend(el('small','ko',tr('사진·파일을 넣은 질문')));
    s.append(q,b);d.innerHTML=FACEPIN;say.append(...(t.a||[]).map(x=>el('p','',String(x))));if(t.a?.length)d.append(say);
    if(t.p?.length){const L=el('div','cards');L.append(...w.postCards(t.p).map(p=>{const b=el('button');b.type='button';if(p){b.dataset.post=p.id;b.append(el('b','',p.by),el('span','cut',p.text))}else{b.disabled=true;b.append(el('span','cut',tr('지금은 볼 수 없는 글입니다.')))}return b}));d.append(L)}
    if(d.children.length>1)s.append(d);return s}));
  const Q=[...T.children];Q.slice(0,-1).forEach(x=>x.querySelector('.turn')&&fold(x,true));
  if(who==='town'){tongue=home0();talked=[];chat.classList.add('on');T.scrollTop=1e9}
  remember();
}
async function recall(){
  const id=recallId,by=chatOwner;recallId='';
  try{const w=await inTown(),c=(await w.chats.list(by)).find(c=>c.id===id);if(c&&by===chatOwner&&!TALKS.town.children.length)redraw(c,w)}catch(e){console.error(e)}
}
// 로그인·로그아웃하면 앞 사람의 대화와 넣어 둔 파일을 화면에서 치움. 다른 탭에서 바뀐 것도 봄
function ownerChanged(){
  const id=myId();if(id===chatOwner)return;
  chatOwner=id;job++;recallId='';townRoom={id:null};now2.town='';TALKS.town.replaceChildren();store({...shelf(),town:[]});carry();
  if(who==='town'){line.value='';talked=[];tongue=home0();chat.classList.remove('on');look(false)}
  remember();
}
addEventListener('storage',e=>{if(!e.key||e.key.startsWith('sb-'))ownerChanged()});
const asks=t=>[...t.querySelectorAll('.said:not(.tap)')].map(e=>{const c=e.cloneNode(true);c.querySelectorAll('small').forEach(x=>x.remove());return c.textContent});
function save(k=who){
  const t=TALKS[k],Q=asks(t);if(!Q.length||k==='town'&&chatOwner)return;
  const s=shelf(),id=now2[k]||=String(Date.now()),html=t.innerHTML,had=s[k].find(c=>c.id===id);
  if(had?.html===html)return;
  s[k]=[{id,at:Date.now(),title:Q[0].slice(0,80),n:Q.length,find:Q.join(' ').slice(0,600),html,tongue,talked:k===who?talked.map(o=>o.id):had?.talked||[]},...s[k].filter(c=>c.id!==id)].slice(0,MANY);
  store(s);remember()
}
// 적어 둔 대화를 다시 엶
function resume(k,id){
  const c=shelf()[k].find(c=>c.id===id);if(!c)return;
  const t=TALKS[k];t.innerHTML=c.html;now2[k]=id;t.querySelectorAll('.turn.wait').forEach(e=>e.remove());t.querySelectorAll('.chips button').forEach(b=>b.disabled=true);veil();
  if(k===who){tongue=answerIn(c.tongue);talked=c.talked.map(i=>HOMES.find(o=>o.id===i)).filter(Boolean);chat.classList.add('on')}
  remember()
}
function fresh(){job++;carry();talk.replaceChildren();now2[who]='';if(who==='town'){townRoom={id:null};recallId=''}talked=[];tongue=home0();chat.classList.remove('on');look(false);remember();line.focus()}
const dayOf=at=>{const d=(new Date().setHours(0,0,0,0)-new Date(at).setHours(0,0,0,0))/864e5;return d<1?tr('오늘'):d<2?tr('어제'):d<8?tr('지난 7일'):tr('더 전')};
// 지난 세션 목록을 열고 닫음. 고정은 내 계정에 저장한 게시글 검색 세션만
let lookJob=0;
async function look(on){
  const P=$('#past'),id=++lookJob,by=who==='town'?chatOwner:'';P.hidden=!on;$('#old').setAttribute('aria-pressed',on);chat.classList.toggle('past',on);if(!on)return;
  let w,all;
  const load=async()=>all=by?(await w.chats.list(by)).map(c=>({...c,at:Date.parse(c.asked_at),n:c.turns.length,find:c.turns.map(t=>t.q).join(' ')})):shelf()[who];
  if(by){
    P.replaceChildren(el('p','none',tr('불러오는 중입니다…')));
    try{await turnsKept;w=await inTown();await load()}catch(e){console.error(e);all=null}
    if(id!==lookJob)return;
    if(!all)return P.replaceChildren(el('p','none',tr('지난 세션을 불러오지 못했습니다.')),row([chip(tr('다시 시도'),()=>look(true))]));
  }else await load();
  const box=el('div'),q=el('input'),msg=el('p','fine');msg.setAttribute('role','status');q.type='search';q.placeholder=tr('지난 세션에서 찾기');q.setAttribute('aria-label',tr('지난 세션에서 찾기'));
  const now=()=>by?townRoom.id:now2[who];
  // 저장된 것을 바꾸고 목록을 다시 그림
  const change=async(work,then)=>{try{const r=await work();if(id!==lookJob)return;msg.textContent=r==='full'?tr('고정은 20개까지 할 수 있습니다. 다른 세션의 고정을 먼저 풀어 주세요.'):'';await load()}catch(e){console.error(e);if(id===lookJob)msg.textContent=tr('저장하지 못했습니다. 잠시 뒤 다시 해 주세요.')}if(id===lookJob){draw();then?.()}};
  const draw=()=>{
    const f=plain(q.value.trim()),L=all.filter(c=>!f||plain(c.find+' '+c.title).includes(f));let day='';box.replaceChildren();
    [...L.filter(c=>c.pinned),...L.filter(c=>!c.pinned)].forEach(c=>{
      const today=dayOf(c.at),d=c.pinned?tr('고정됨'):today;if(d!==day)box.append(el('h3','',day=d));
      const r=el('div','one'),b=el('button'),x=el('button','x','×'),when=new Date(c.at);b.type=x.type='button';
      b.append(el('b','',c.title),el('small','',`${today===tr('오늘')||today===tr('어제')?when.toLocaleTimeString(lang,{hour:'numeric',minute:'2-digit'}):when.toLocaleDateString(lang,{month:'short',day:'numeric'})} · ${tr`질문 ${c.n}개`}`));
      if(c.id===now())b.setAttribute('aria-current','true');
      b.onclick=()=>{job++;save();by?redraw(c,w):resume(who,c.id);look(false);talk.scrollTop=1e9};
      x.setAttribute('aria-label',tr`${c.title} 세션 지우기`);x.onclick=()=>{
        if(!by){const s=shelf();s[who]=s[who].filter(o=>o.id!==c.id);store(s);if(c.id===now2[who]){fresh();look(true)}else{all=s[who];draw()}return}
        if(c.pinned&&!confirm(tr('고정한 세션입니다. 지우시겠습니까?')))return;
        change(async()=>{wiped.add(c.id);try{await turnsKept;await w.chats.remove(by,c.id)}catch(e){wiped.delete(c.id);throw e}},()=>{if(c.id===townRoom.id){fresh();look(true)}});
      };
      r.append(b);
      if(by){const k=el('button','x pinit');k.type='button';k.innerHTML='<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 4 4v2H6v-2l4-4zM12 15v6"/></svg>';k.dataset.id=c.id;k.setAttribute('aria-pressed',c.pinned);k.setAttribute('aria-label',tr`${c.title} 고정`);k.title=tr(c.pinned?'고정 풀기':'고정');k.onclick=()=>change(()=>w.chats.pin(by,c.id,!c.pinned),()=>box.querySelector(`[data-id="${c.id}"]`)?.focus());r.append(k)}
      r.append(x);box.append(r)});
    if(!L.length)box.append(el('p','none',tr(f?'맞는 세션이 없습니다.':'아직 지난 세션이 없습니다.')));
  };
  q.oninput=draw;draw();
  P.replaceChildren(...(all.length>3?[q]:[]),msg,box,el('p','fine',tr(by?'내 계정에 저장됩니다. 마지막 질문에서 7일이 지나면 지워지고, 고정한 세션은 계속 남습니다.':who==='town'?'로그인하지 않으면 사이트를 나갈 때 지난 세션이 지워집니다. 로그인하면 7일 동안 다시 볼 수 있고, 고정하면 계속 남습니다.':'지난 세션은 이 브라우저에만 저장됩니다.')));
}
addEventListener('pagehide',()=>{save();try{sessionStorage.keep||keep('')}catch{}});
const home0=()=>nation&&SPEAK[nation.id]!==lang?SPEAK[nation.id]||'':'';
watch();
// 새로 고쳤을 때만 게시글 검색의 대화를 이어 감. 사이트를 나갔다 오면 로그인하지 않은 사람의 지난 세션은 지움
const leftSite=()=>{store({...shelf(),town:[]});now2.town=''};
if(performance.getEntriesByType('navigation')[0]?.type!=='reload')leftSite();
addEventListener('pageshow',e=>{if(e.persisted)ownerChanged();if(e.persisted&&!chatOwner){leftSite();TALKS.town.replaceChildren();if(who==='town'){chat.classList.remove('on');look(false)}remember()}});
try{const k=JSON.parse(sessionStorage.chats||'null')||{};if(chatOwner&&k.owner===chatOwner)recallId=k.room||'';if(k.map)resume('map',k.map);if(!chatOwner&&k.town&&!k.owner)resume('town',k.town)}catch(e){console.error(e)}
// ---- 게시글 검색에 사진·PDF 넣기. 로그인한 사람만. 저장하지 않고 질문할 때 한 번 보냄 ----
let carried=null,carryJob=0; // carried: 넣어 둔 것 {name,type,data,wait}. carryJob: 읽는 중에 빼거나 바꾸면 번호가 바뀌어 늦게 온 것을 버림
const FILEMAX=4; // PDF 크기 한도(MB)
function carry(f=null,problem){
  carried=f;if(!f)carryJob++;const box=$('#carried');box.hidden=!f&&!problem;box.replaceChildren();if(box.hidden)return;
  const r=el('div','one'),x=el('button','x','×');x.type='button';x.setAttribute('aria-label',tr(f?'넣은 파일 빼기':'닫기'));x.onclick=()=>{carry();line.focus()};
  if(f?.type==='image/jpeg'){const i=el('img');i.src=`data:image/jpeg;base64,${f.data}`;i.alt='';r.append(i)}
  r.append(el('b','',f?f.name:problem),x);box.append(r);
  if(f)box.append(el('p','fine',f.wait?tr('파일을 여는 중입니다…'):tr('AI가 읽도록 외부 AI 회사로 보냅니다. 이름, 등록번호, 계좌번호는 가리고 넣어 주세요.')));
}
const dataOf=b=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=no;r.readAsDataURL(b)});
// 사진은 글자가 읽힐 만큼만 줄임. 다시 그리므로 찍은 위치 같은 정보도 빠짐
async function shrunk(file){
  const i=await createImageBitmap(file,{imageOrientation:'from-image'}),k=Math.min(1,1600/Math.max(i.width,i.height)),c=el('canvas'),g=c.getContext('2d');
  if(Math.max(i.width/i.height,i.height/i.width)>3.2){i.close();throw Error('long')} // 줄이면 글자를 읽을 수 없음
  c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);i.close();
  return dataOf(await new Promise(ok=>c.toBlob(ok,'image/jpeg',.85)));
}
$('#plus').onclick=()=>{
  if(signedIn())return $('#pickFile').click();
  look(false);bot(tr('사진과 파일은 로그인하면 넣을 수 있습니다.'),row([chip(tr('로그인'),()=>{location.hash='me'})]));
};
$('#pickFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const pdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name),id=++carryJob;
  if(!pdf&&!file.type.startsWith('image/'))return carry(null,tr('사진이나 PDF만 넣을 수 있습니다.'));
  if(pdf&&file.size>FILEMAX*1048576)return carry(null,tr`PDF는 ${FILEMAX}MB까지 넣을 수 있습니다.`);
  carry({name:file.name,wait:true});let long=false;
  const data=await(pdf?dataOf(file):shrunk(file)).catch(e=>{long=e?.message==='long'});if(id!==carryJob)return;
  data?carry({name:file.name,type:pdf?'application/pdf':'image/jpeg',data}):carry(null,tr(long?'사진이 너무 길어 글자를 읽을 수 없습니다. 필요한 부분만 잘라서 넣어 주세요.':'이 파일은 열 수 없습니다. JPG, PNG 사진이나 PDF로 넣어 주세요.'));
  line.focus();
};
function send(){
  if(!carried)return listen(line.value);
  if(carried.wait)return;
  const by=chatOwner,f=carried,text=line.value.trim()||tr('이 내용과 관련된 글을 찾아 주세요.');line.value='';carry();look(false);
  turnOf=turnOf.then(()=>{const q=el('div','said',text);const a=el('small','ko',tr`첨부: ${f.name}`);a.dataset.file=1;q.prepend(a);if(by!==chatOwner)return;if(who!=='town'){const s=el('section','qa');s.append(q);TALKS.town.append(s);keepTurn(s);return save('town')}freeze();add(q);posts(text,f)}).catch(e=>console.error(e));
}
$('#ask2').onsubmit=e=>{e.preventDefault();send()};
line.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
line.onfocus=()=>{if(logBox.hidden)openLog()};
$('#shut').onclick=()=>{openLog(false);$('#who').focus()};$('#who').onclick=()=>{openLog(logBox.hidden);if(!logBox.hidden&&!small.matches)line.focus()};
$('#old').onclick=()=>look($('#past').hidden);$('#fresh').onclick=fresh;
chat.onkeydown=e=>{if(e.key==='Escape'&&chat.dataset.at!=='side'){openLog(false);$('#who').focus()}};
seat();
