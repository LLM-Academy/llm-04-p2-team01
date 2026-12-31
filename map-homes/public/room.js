// 매물 하나를 거르는 조건과 보여 주는 내용. 조건은 챗봇(chat.js), 목록, 지도가 같이 씀
// 말은 소문자로 바꾸고 성조 부호를 뺀 뒤 비교하므로 베트남어는 부호 없이 적음
const has=id=>o=>o.has.includes(id),bill=id=>o=>o.bills.includes(id);
// 가게까지: 매물에서 가장 가까운 곳까지 직선거리(m). 자료는 data/shop.js
const gap=(o,y,x)=>Math.round(Math.hypot((y-o.y)*111000,(x-o.x)*90750));
const NEAR=260; // 걸어서 5분쯤 (직선 260m, 돌아가는 길 1.3배, 1분 67m)
// 큰 공원은 한가운데가 아니라 가장 가까운 가장자리까지 잼(네 번째 칸)
const reach=(o,[y,x,,edge])=>Math.min(gap(o,y,x),...(edge||[]).map(([a,b])=>gap(o,a,b)));
const nearest=(o,k)=>{const c=o.near||={};return c[k]??=Math.min(...(window.SHOP?.[k]||[]).map(p=>reach(o,p)))};
const nearby=(o,k)=>(window.SHOP?.[k]||[]).filter(p=>reach(o,p)<=NEAR).length;
// 매물 목록에 적을 시설: 어디에나 있는 편의점, 마트 등은 빼고
const PLAY=['공원','헬스장','도서관','스터디카페'],playOf=o=>PLAY.filter(k=>nearest(o,k)<=NEAR).map(k=>tr(k));
const shopBy=k=>o=>nearest(o,k)<=NEAR;
// 외국인 친화병원(data/hospital.js): o에서 가까운 순. 진료 과목과 시간은 적힌 그대로 두고 낱말만 옮김
const clinics=o=>[...(window.HOSPITAL||[])].sort((a,b)=>gap(o,a.y,a.x)-gap(o,b.y,b.x));
const far1=m=>m<1000?`${m}m`:`${(m/1000).toFixed(1)}km`;
const deptOf=h=>{const [,a,n]=h.dept.match(/^(.*?)(?: 외 (\d+)개 과목)?$/),s=a.split(', ').map(d=>tr(d)).join(', ');return n?tr`${s} 외 ${n}개 과목`:s};
const TIME=['공휴일 당직원장 진료','응급 및 야간분만 365일 24시간','소아청소년과야간진료','24시간 진료','휴게시간','응급실','휴무','월-금','월-목','월,화','목,토','수,금','금','토','일'];
const timeOf=h=>lang==='ko'?h.time:h.time.replace(new RegExp(TIME.join('|'),'g'),w=>tr(w)).replace(/\(/g,' (');
const AFTER='(?:(?!통학|학교|대학|편의점|빨래방|마트|약국|은행|공원|헬스|도서관|스터디|독서실|commute|campus|truong|park|gym|librar|study|cong vien|thu vien)[^,.]){0,14}5\\s*(?:분|min\\w*|phut)(?:\\s*(?:walk|di bo))?';
const near5=s=>new RegExp(`(?:${s})(?:${AFTER})?`);
// [이름, 묶음, 알아듣는 말, 맞는지]
const YES={
  foreign:['외국인 계약 가능','유학생',/외국인|foreigners?|nguoi nuoc ngoai/],
  report:['전입신고·체류지 신고 가능','유학생',/(?:전입|체류지)(?:\s*신고)?(?:·체류지 신고)?|주소\s*(?:신고|등록)|(?:residence|address) regist\w*|register\w* (?:my |the |an )?(?:address|residence)|dang ky (?:dia chi|cu tru|tam tru)/],
  two:['2인 거주 가능','유학생',/룸메\S*|(?:2|두|둘)\s*(?:인|명|이서|이)(?!\s*용)|친구랑|roommates?|(?:two|2) people|hai nguoi|2 nguoi|o ghep/],
  women:['여성 전용','유학생',/여성(?:\s*전용)?|여자만|wom[ae]n\S*|female\S*|\bnu\b/],
  direct:['중개수수료 없음 (직거래)','유학생',/직거래|(?:중개\s*수수료|중개비|복비)\s*(?:없\S*|무료)|no (?:agent|broker|agency)\S*(?: fee)?|khong (?:phi )?moi gioi|chinh chu/,o=>o.by==='owner'],
  nego:['금액 조정 가능','유학생',/조정|협의|네고|negotia\w*|thuong luong/],
  full:['풀옵션','가구·가전',/풀\s*옵션|가구\s*(?:가)?\s*(?:다\s*)?(?:있|포함|딸린)\S*|(?:fully )?furnished|day du noi that|noi that/,o=>['fridge','washer','aircon','induction','bed','desk'].every(k=>o.has.includes(k))],
  bed:['침대','가구·가전',/침대|\bbeds?\b|giuong/],
  desk:['책상','가구·가전',/책상|\bdesks?\b|ban hoc/],
  closet:['옷장','가구·가전',/옷장|closets?|wardrobes?|tu quan ao/],
  washer:['세탁기','가구·가전',/세탁기|washers?|washing machines?|may giat/],
  fridge:['냉장고','가구·가전',/냉장고|fridges?|refrigerators?|tu lanh/],
  aircon:['에어컨','가구·가전',/에어컨|air ?con\w*|\bac\b|dieu hoa|may lanh/],
  induction:['인덕션','가구·가전',/인덕션|induction|bep tu/],
  microwave:['전자레인지','가구·가전',/전자\s*레인지|microwaves?|lo vi song/],
  bills:['공과금 모두 포함','공과금·인터넷',/공과금(?:\s*모두)?(?:\s*포함)?|(?:all )?(?:utilities|bills)(?: included)?|(?:bao gom )?(?:tat ca )?dien nuoc/,o=>['water','net','gas','elec'].every(k=>o.bills.includes(k))],
  net:['인터넷 포함','공과금·인터넷',/인터넷|와이파이|wi-?fi|internet/,bill('net')],
  water:['수도 요금 포함','공과금·인터넷',/수도\s*(?:요금|세|비)?|water(?: bills?)?|tien nuoc/,bill('water')],
  gas:['가스 요금 포함','공과금·인터넷',/(?:도시)?가스\s*(?:요금|비)|gas(?: bills?)|tien ga/,bill('gas')],
  elec:['전기 요금 포함','공과금·인터넷',/전기\s*(?:요금|세|비)|electric\w*(?: bills?)?|tien dien/,bill('elec')],
  elev:['엘리베이터','건물',/엘리베이터|엘베|elevators?|\blift\b|thang may/],
  parking:['주차 가능','건물',/주차|parking|(?:do|dau) xe/],
  cctv:['CCTV','건물',/cctv|씨씨티비|security cameras?|camera an ninh/],
  lock:['공동현관 잠금','건물',/공동\s*현관(?:\s*잠금)?|보안|(?:shared |secure )?(?:front|main) door lock|secure entrance|security|khoa cua (?:chung|chinh)|an ninh/],
  pet:['반려동물 가능','건물',/반려\s*동물|애완\s*동물|강아지|고양이|\bpets?\b|\bcats?\b|\bdogs?\b|thu cung/],
  loft:['복층','건물',/복층|\bloft\b|gac (?:lung|xep)/],
  kitchen:['분리형 주방','건물',/(?:분리형\s*|따로\s*(?:있는\s*)?)주방|주방\s*(?:분리|따로)|separate kitchen|bep rieng/],
  sunny:['남향 (남동·남서 포함)','건물',/남향|햇빛|햇볕|채광|south[- ]?facing|sunny|sunlight|huong nam|nhieu nang/,o=>o.face?.[0]==='S'],
  heat:['개별난방 (가스)','건물',/개별\s*난방|(?:individual|own) (?:gas )?heating|suoi (?:rieng|gas)/,o=>o.heat==='gas'],
  nobase:['반지하 아님','건물',/반\s*지하(?:\s*(?:아닌|아님|말고|빼고|제외))?|(?:not? (?:a )?)?(?:semi-?)?basement|(?:khong phai )?(?:ban ham|tang ham)/,o=>o.floor>0],
  conv:['편의점 걸어서 5분','가까운 편의시설',near5('편의점|convenience stores?|cua hang tien loi'),shopBy('편의점')],
  laundry:['빨래방 걸어서 5분','가까운 편의시설',near5('빨래방|laundromats?|laundry|tiem giat(?: ui)?|giat ui'),shopBy('빨래방')],
  mart:['마트 걸어서 5분','가까운 편의시설',near5('(?<!스)마트|슈퍼|장보기|supermarkets?|grocer\\w*|sieu thi'),shopBy('마트')],
  pill:['약국 걸어서 5분','가까운 편의시설',near5('약국|pharmac\\w*|(?:hieu|nha) thuoc'),shopBy('약국')],
  bank:['은행 걸어서 5분','가까운 편의시설',near5('은행|\\bbanks?\\b|ngan hang'),shopBy('은행')],
  park:['공원 걸어서 5분','가까운 편의시설',near5('공원|산책(?:로|길|할\\s*곳)?|\\bparks?\\b|cong vien'),shopBy('공원')],
  gym:['헬스장 걸어서 5분','가까운 편의시설',near5('헬스(?:장|클럽)?|피트니스|운동\\s*(?:할\\s*곳|시설)|\\bgyms?\\b|fitness(?: cent(?:er|re)s?)?|phong (?:tap(?: gym)?|gym)'),shopBy('헬스장')],
  library:['도서관 걸어서 5분','가까운 편의시설',near5('도서관|\\blibrar(?:y|ies)\\b|thu vien'),shopBy('도서관')],
  study:['스터디카페 걸어서 5분','가까운 편의시설',near5('스터디\\s*(?:카페|룸)|독서실|study (?:cafes?|rooms?)|(?:quan )?ca ?phe hoc(?: bai)?|phong tu hoc'),shopBy('스터디카페')]
};
// 올린 사람이 적지 않아 모르는 것. 챗봇이 '아니요'가 아니라 '확인 필요'로 답함
const blankOf=(id,o)=>['foreign','report'].includes(id)?!!o.real&&!o.has.includes(id):id==='sunny'?!o.face:id==='heat'&&!o.heat;
const yes=(id,o)=>(YES[id][3]||(id in {net:1,water:1,gas:1,elec:1}?bill(id):has(id)))(o);
// 값이 있는 조건: [보여 줄 이름, 맞는지]
const VAL={
  total:[v=>tr`월세+관리비 ${won(v)} 이하`,(o,v)=>o.rent+o.fee<=v],
  fee:[v=>v?tr`관리비 ${won(v)} 이하`:tr('관리비 없음'),(o,v)=>o.fee<=v],
  rentMin:[v=>tr`월세 ${won(v)} 이상`,(o,v)=>o.rent>=v],
  depMin:[v=>tr`보증금 ${won(v)} 이상`,(o,v)=>o.dep>=v],
  areaMin:[v=>tr`${v}㎡ 이상`,(o,v)=>o.area>=v],
  areaMax:[v=>tr`${v}㎡ 이하`,(o,v)=>o.area<=v],
  floorMin:[v=>tr`${v}층 이상`,(o,v)=>o.floor>=v],
  floorMax:[v=>tr`${v}층 이하`,(o,v)=>o.floor<=v],
  age:[v=>tr`지은 지 ${v}년 이내`,(o,v)=>!!o.year&&new Date().getFullYear()-o.year<=v],
  stay:[v=>tr`${v}개월 계약 가능`,(o,v)=>!!o.stay&&o.stay<=v],
  move:[v=>v<=today()?tr('바로 입주 가능'):tr`${v}까지 입주 가능`,(o,v)=>o.from<=v],
  walk:[v=>tr`대학까지 걸어서 ${v}분 이내`,(o,v)=>!picked||onFoot(o)<=v],
  time:[v=>tr`통학 ${v}분 이내`,(o,v)=>!picked||(tripTo(o)?.[0]??999)<=v],
  house:[v=>nameIn(KINDS,v),(o,v)=>!!o.kind&&kindOf(o)===v],
  safe:[()=>tr('보안이 좋은 집'),o=>SECURE.some(k=>yes(k,o))], // 공동현관 잠금이나 CCTV 가운데 하나만 있어도 맞음
  place:[v=>v,(o,v)=>[o.town,o.town.split(' ')[0],o.town.split(' ')[1],o.p[3]].includes(v)]
};
const SECURE=['lock','cctv'];
const today=()=>{const d=new Date;return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
// 챗봇으로 더한 조건. id → 값(있다/없다 조건은 true)
const extra=new Map();
const nameOfCond=(id,v)=>YES[id]?tr(YES[id][0]):VAL[id][0](v);
// 여성 전용 매물은 내 정보에서 여성을 고른 사람에게만 나옴. 성별을 밝히지 않았거나 아직 안 골랐으면 여성 전용을 직접 찾을 때만 나오고, 남성에게는 늘 나오지 않음
function barred(o){return o.has.includes('women')&&window.sex!=='f'&&(window.sex==='m'||!(extra.has('women')||wants.has('women')))}
const meets=(o,skip)=>!barred(o)&&[...extra].every(([id,v])=>id===skip||(YES[id]?yes(id,o):VAL[id][1](o,v)));
// 있으면 좋은 것(검색에서 AI가 읽음). 매물을 거르지 않고 잘 맞는 순서에만 씀
const wants=new Set();
// 살아 본 사람의 후기(data/review.js의 VOICE)로만 알 수 있는 것: [좋게 말한 후기의 이름, 나쁘게 말한 후기의 이름]. 매물 자료에는 없음
const VOICES={quiet:['조용하다는 후기','시끄럽다는 후기'],night:['밤길이 편하다는 후기','밤길이 어둡다는 후기'],job:['아르바이트 자리가 있다는 후기'],same:['같은 나라 이웃이 있다는 후기'],view:['전망이 좋다는 후기','전망이 아쉽다는 후기'],fun:['놀 곳이 많다는 후기','놀 곳이 적다는 후기']};
// feels: 검색에서 바란 분위기. 매물을 거르지 않고, 그런 후기가 있는 집을 먼저 고름
const feels=new Set(),voices=(o,k)=>o.real?[]:( // 후기가 아직 모두 예시라 실제 매물에는 붙이지 않음
  window.VOICE||[]).filter(v=>v.tags[k]&&(v.home===o.id||v.town===o.town));
// 1: 좋은 후기, -1: 나쁜 후기, 0: 후기가 없거나 반반. 그 집에 살았던 사람의 후기가 있으면 그것만 봄
const heard=(o,k)=>{const L=voices(o,k),own=L.find(v=>v.home===o.id);return own?own.tags[k]:Math.sign(L.reduce((s,v)=>s+v.tags[k],0))};
// 커뮤니티 글에서 찾은 근거 {posts:[{id, place, fit, why, sample}]}. story.js가 채움
let tale=null;
const felt=o=>[...feels].reduce((s,k)=>s+heard(o,k),0)+(tale?taleAt(o):0); // tale: 로그인한 사람이 커뮤니티 글에서 찾은 것(story.js)
// 커뮤니티에 쓴 내 글에 어울리는 정도(0~1). 반영한 글이 없으면 0 (my-posts.js)
const lift=o=>window.postFit?.(o)||0;
// 잘 맞는 정도(0~100). 있으면 좋은 것 50, 통학 30, 매달 내는 돈 20으로 나누고, 모르는 항목은 빼고 셈. 내 글을 반영했으면 40을 더해 나눔
// 지은 해 15는 새 건물일수록 높음(올해 지었으면 만점, 25년이면 0점).
// 통학은 5분이면 만점, 60분이면 0점. 돈은 한도(없으면 80만원)보다 쌀수록 높음.
function score(o){
  const P=[],t=tripTo(o),cost=o.rent+o.fee,cap=extra.get('total')||(most.fee<Infinity?most.fee+10:80),in01=v=>Math.max(0,Math.min(1,v));
  if(wants.size+feels.size)P.push([50,([...wants].filter(id=>yes(id,o)).length+[...feels].filter(k=>heard(o,k)>0).length)/(wants.size+feels.size)]);
  if(window.postsNow?.())P.push([40,lift(o)]);
  if(t)P.push([30,in01(1-(t[0]-5)/55)]);
  P.push([20,in01((1-cost/cap)*2)]);if(o.year)P.push([15,in01(1-oldBy(o)/25)]);
  return P.reduce((s,[w,v])=>s+w*v,0)/P.reduce((s,[w])=>s+w,0)*100;
}
// 매물 카드에 적을 까닭: 있으면 좋은 것 가운데 그 집에 있는 것만. 없는 것은 적지 않음
const whyHTML=o=>{const L=[...wants].filter(id=>yes(id,o)).slice(0,6);return L.length?`<span class="why">${L.map(id=>`<i>${tr(YES[id][0])}</i>`).join('')}</span>`:''};
// 순서: 기본은 잘 맞는 순
const ORDER={
  fit:['잘 맞는 순',(a,b)=>score(b)-score(a)],
  cheap:['월세 낮은 순',(a,b)=>a.rent-b.rent||a.dep-b.dep],
  near:['대학에서 가까운 순',(a,b)=>onFoot(a)-onFoot(b)],
  area:['넓은 순',(a,b)=>b.area-a.area],
  fresh:['새 건물 순',(a,b)=>b.year-a.year]
};
let order='fit';
// 검색 결과의 첫 세 매물: 기준마다 하나씩. 앞에서 뽑힌 집은 빼고 고름. [이름, 비교, 카드에 적을 근거]
// 1 가격(월세+관리비), 2 거리(대학교를 안 골랐으면 보증금), 3 바로 살기(오늘 입주할 수 있는 집 가운데 있으면 좋은 것이 많고 풀옵션인 집. 풀옵션끼리는 가구·가전 수를 따지지 않고 점수(blend)가 낮은 집. 풀옵션이 없으면 가구·가전이 많은 집. 오늘 입주할 집이 없으면 나머지에서 고르고 입주일을 적음). 넓은 순이나 새 건물 순을 말했으면 3은 그것
const cost=o=>o.rent+o.fee,nowIn=o=>o.from<=today(),LIVE=['bed','desk','closet','fridge','washer','aircon','induction','microwave'],count=(L,o)=>L.filter(id=>yes(id,o)).length;
const kit=o=>yes('full',o)?LIVE.length:count(LIVE,o);
// 가격이 먼저, 거리는 보조인 점수(낮을수록 좋음): 월세+관리비 1만원 = 1점, 통학 4분 = 1점. 그래서 10분 가까운 것은 2만 5천원 싼 것과 같음
const blend=o=>cost(o)+(picked?(tripTo(o)?.[0]??999)/4:0);
// 바로 살기에서는 커뮤니티에 쓴 내 글에 다 어울리면 LIFT점(만원)만큼 싼 것으로 봄. 값은 우리가 정함
// 새 건물을 찾는 사람이 많아, 바로 살기에서는 두 해 오래된 것을 1만원 비싼 것으로 봄(20년까지, 많아야 10만원). 실거래에서도 5년 이내와 11~15년의 월세가 10~15만원 달라 그보다 적게 잡음(data/deals.js). 값은 우리가 정함
const LIFT=10,oldBy=o=>o.year?Math.max(0,new Date().getFullYear()-o.year):15,worn=o=>Math.min(20,oldBy(o))/2,suit=o=>blend(o)+worn(o)-LIFT*lift(o);
const AIMS=()=>[
  ['가격 우선',(a,b)=>cost(a)-cost(b)||b.bills.length-a.bills.length||a.dep-b.dep||lift(b)-lift(a)||b.year-a.year,o=>tr`월세+관리비 ${won(cost(o))}`],
  picked?['거리 우선',(a,b)=>(tripTo(a)?.[0]??999)-(tripTo(b)?.[0]??999)||onFoot(a)-onFoot(b)||cost(a)-cost(b)||lift(b)-lift(a)||b.year-a.year,o=>{const t=tripTo(o);return t?t[3]?tr`학교까지 걸어서 약 ${t[0]}분`:tr`학교까지 약 ${t[0]}분`:''}]
    :['보증금 우선',(a,b)=>a.dep-b.dep||cost(a)-cost(b),o=>tr`보증금 ${won(o.dep)}`],
  order==='area'?['넓이 우선',ORDER.area[1],o=>`${o.area}㎡`]:order==='fresh'?['새 건물 우선',ORDER.fresh[1],o=>o.year?tr`${o.year}년`:`${tr('지은 해')} ${tr('확인 필요')}`]
    :['바로 살기 우선',(a,b)=>nowIn(b)-nowIn(a)||count([...wants],b)-count([...wants],a)||kit(b)-kit(a)||suit(a)-suit(b)||cost(a)-cost(b),o=>(nowIn(o)?tr('바로 입주 가능'):`${tr('입주')} ${tr`${o.from}부터`}`)+' · '+(yes('full',o)?tr(YES.full[0]):tr`가구·가전 ${LIVE.length}가지 중 ${count(LIVE,o)}가지 있음`)]
];
// 내 글은 바로 살기에서만 고르는 데 씀. 가격과 거리는 이름 그대로 가장 싸고 가까운 집이어야 하므로. 내 글로만 찾으면(onlyPosts) 세 기준 모두 내 글에 어울리는 집 안에서 고름
// 바란 분위기의 후기가 있으면 그런 집 안에서 기준마다 고름(felt). 뽑은 세 집을 앞에 두고 나머지는 원래 순서대로. aim: 매물 → 뽑은 기준. 맞는 집이 3개가 안 되면 대안으로 채움(instead)
// 결과에서 더한 조건(metOf)을 많이 맞춘 집 안에서 먼저 고름. 있으면 좋은 것으로 읽힌 조건은 매물을 거르지 않기 때문. 놓는 순서는 search.js의 line3
function trio(L){
  if(L.length<FEW&&window.HOMES?.length)return instead(L);
  const only=window.onlyPosts?.(),aim=new Map(),met=new Map(L.map(o=>[o,window.metOf?.(o)||0]));for(const A of AIMS()){const o=L.filter(o=>!aim.has(o)).sort((a,b)=>met.get(b)-met.get(a)||felt(b)-felt(a)||(only?lift(b)-lift(a):0)||A[1](a,b)||a.id-b.id)[0];if(o)aim.set(o,A)}
  return{aim,L:[...aim.keys(),...L.filter(o=>!aim.has(o))]};
}
// ---- 맞는 매물이 3개가 안 될 때: 모자라는 만큼 조건을 조금 바꾼 대안으로 채워 늘 3개를 보여 줌(README '대안 매물') ----
// 지금 조건 하나하나. bad: 안 맞는지, off: 카드에 적을 다른 점, w: 못 맞췄을 때의 무게. 숫자 조건은 val(매물 값), cap(한도), raise(한도 바꾸기)도 있음
const HARD=['foreign','report','two','women','pet','stay']; // 사정이 있어서 거는 조건이라 웬만하면 지킴
// 한도를 이만큼까지만 넘김(보증금 300만원, 돈 절반이나 10만원, 통학 30분, 지은 해 10년). 더 넘기면 권할 만한 대안이 아님
const SLACK={dep:()=>300,money:c=>Math.max(10,c/2),time:()=>30,fee:()=>10,age:()=>10},mild=(t,o)=>t.val(o)<=t.cap+SLACK[t.g](t.cap);
function terms(){
  const L=[],num=(g,cap,val,off,raise,ask)=>L.push({g,cap,val,raise,ask,bad:o=>val(o)>cap,off:o=>off(val(o)-cap),w:o=>1+Math.floor((val(o)-cap)/Math.max(cap,10)*2)});
  const more=(n,set)=>[set,(d,v)=>tr`${lang==='ko'?n:tr(n).toLowerCase()} 한도를 ${won(d)} 올리면(${won(v)}까지)`],late=(set)=>[set,(d,v)=>tr`학교까지 ${d}분 더 걸려도 되면(${v}분까지)`];
  if(most.dep<Infinity)num('dep',most.dep,o=>o.dep,d=>tr`보증금 ${won(d)} 높음`,...more('보증금',v=>slide('dep',v)));
  if(most.fee<Infinity)num('money',most.fee,o=>o.rent,d=>tr`월세 ${won(d)} 높음`,...more('월세',v=>slide('fee',v)));
  if(extra.has('total'))num('money',extra.get('total'),cost,d=>tr`월세+관리비 ${won(d)} 높음`,...more('월세+관리비',v=>extra.set('total',v)));
  if(extra.has('fee'))num('fee',extra.get('fee'),o=>o.fee,d=>tr`관리비 ${won(d)} 높음`,...more('관리비',v=>extra.set('fee',v)));
  if(picked){
    const min=Math.min(limit,extra.get('time')??Infinity);
    if(min<Infinity)num('time',min,o=>tripTo(o)?.[0]??999,d=>tr`학교까지 ${d}분 더 걸림`,...late(v=>{limit=Infinity;limits();extra.set('time',v)}));
    if(extra.has('walk'))num('time',extra.get('walk'),onFoot,d=>tr`학교까지 걸어서 ${d}분 더 걸림`,...late(v=>extra.set('walk',v)));
  }
  if(extra.has('age'))num('age',extra.get('age'),o=>o.year?oldBy(o):99,d=>d+extra.get('age')===99?`${tr('지은 해')} ${tr('확인 필요')}`:tr`지은 지 ${d+extra.get('age')}년`,v=>extra.set('age',v),(d,v)=>tr`지은 지 ${v}년까지 넓히면`);
  if(forms.size)L.push({g:'form',bad:o=>!forms.has(formOf(o)),off:o=>tr`방 구조가 ${nameIn(FORMS,formOf(o))}`,w:()=>1});
  for(const[id,v]of extra){
    if(['total','fee','time','walk','age'].includes(id))continue;
    const bad=o=>!(YES[id]?yes(id,o):VAL[id][1](o,v));
    L.push({g:id,bad,w:()=>HARD.includes(id)?3:id==='move'?2:1,off:o=>id==='move'?`${tr('입주')} ${tr`${o.from}부터`}`:id==='stay'?o.stay?tr`최소 계약 ${months(o.stay)}`:`${tr('최소 계약 기간')} ${tr('협의')}`:id==='place'?tr('다른 동네'):tr`${nameOfCond(id,v)} 조건에 안 맞음`});
  }
  return L;
}
// exact: 조건에 모두 맞는 매물(3개 미만). 돌려주는 값은 trio와 같고 off(매물 → 다른 점), tip(무엇을 바꾸면 되는지), go(그렇게 바꾸기)가 더 있음
function instead(exact){
  const T=terms(),need=FEW-exact.length,A=AIMS(),miss=new Map();
  (window.HOMES||[]).forEach(o=>{if(!exact.includes(o)&&!barred(o))miss.set(o,T.filter(t=>t.bad(o)))});
  const all=[...miss.keys()],weight=o=>miss.get(o).reduce((s,t)=>s+t.w(o),0),only=f=>all.filter(o=>miss.get(o).every(f)),over=(o,g)=>miss.get(o).some(t=>t.g===g);
  // 기준마다 하나씩. first: 기준보다 먼저 볼 비교
  const take=(P,aims,first=()=>0)=>{const m=new Map();for(const a of aims.slice(0,need)){const o=P.filter(o=>!m.has(o)).sort((x,y)=>first(x,y)||a[1](x,y)||x.id-y.id)[0];if(o)m.set(o,a)}return m};
  const done=(m,tip='',go)=>{const ok=[tr('조건에 모두 맞음'),A[0][1],()=>''],aim=new Map([...exact.map(o=>[o,ok]),...m]);return{aim,L:[...aim.keys()],tip,go,off:new Map([...m.keys()].map(o=>[o,miss.get(o).map(t=>t.off(o))]))}};
  // 숫자 한도 하나만 올려서 채움: 모자라는 만큼 차는 가장 낮은 한도. 될 수 있으면 바로 입주할 집도 들어가게
  const raise=t=>{
    const P=only(x=>x===t).filter(o=>mild(t,o)),D=[...new Set(P.map(t.val))].sort((a,b)=>a-b),at=v=>P.filter(o=>t.val(o)<=v),fit=v=>at(v).length>=need;
    const v=D.find(v=>fit(v)&&(need<FEW||at(v).some(nowIn)))??D.find(fit);if(v===undefined)return;
    return done(take(at(v),A),tr`${t.ask(v-t.cap,v)} 맞는 매물이 ${exact.length+at(v).length}개 있습니다.`,()=>t.raise(v));
  };
  const nums=g=>T.filter(t=>t.g===g),first=L=>{for(const t of L){const r=raise(t);if(r)return r}};
  // 1 보증금만 올리면 되는 경우
  let r=first(nums('dep'));if(r)return r;
  // 2 돈과 통학 시간이 부딪히는 경우: 시간을 지키면 가장 싼 집, 시간을 넘기면 가장 싼 집, 돈을 지키고 바로 살 수 있는 가장 가까운 집
  const money=nums('money'),time=nums('time');
  if(money.length&&time.length){
    const v=Math.min(...time.map(t=>t.cap)),P=only(t=>t.g==='money'||t.g==='time'),m=new Map(),free=()=>P.filter(o=>!m.has(o)),full=o=>yes('full',o),
      best=(L,f)=>L.sort((a,b)=>f(a,b)||a.id-b.id)[0],cap=(a,b)=>over(a,'money')-over(b,'money');
    const a=best(free().filter(o=>!over(o,'time')&&miss.get(o).every(t=>mild(t,o))),A[0][1]);if(a)m.set(a,[tr`학교까지 ${v}분 안에서 가격 우선`,...A[0].slice(1)]);
    const b=best(free().filter(o=>over(o,'time')),(x,y)=>cap(x,y)||miss.get(y).every(t=>mild(t,y))-miss.get(x).every(t=>mild(t,x))||A[0][1](x,y));if(b&&m.size<need)m.set(b,[tr`${v}분 넘어도 되면 가격 우선`,...A[0].slice(1)]);
    const c=best(free(),(x,y)=>cap(x,y)||nowIn(y)-nowIn(x)||full(y)-full(x)||A[1][1](x,y));if(c&&m.size<need)m.set(c,[tr(nowIn(c)?full(c)?'바로 입주+풀옵션 중 거리 우선':'바로 입주 중 거리 우선':'거리 우선'),...A[1].slice(1)]);
    if(a&&m.size===need)return done(m,tr('돈이나 통학 시간 가운데 하나를 바꾼 매물을 골랐습니다.'));
  }
  // 3 다른 숫자 한도 하나, 4 꼭 지킬 것이 아닌 조건 하나만 빼면 되는 경우(많이 남는 것부터)
  r=first([...money,...time,...nums('fee'),...nums('age')]);if(r)return r;
  const drop=T.filter(t=>!t.val&&!HARD.includes(t.g)).map(t=>only(x=>x===t)).filter(P=>P.length>=need).sort((a,b)=>b.length-a.length)[0];
  if(drop)return done(take(drop,A),tr('조건 하나만 다른 매물을 골랐습니다.'));
  // 5 그래도 없으면 다른 점이 가장 적은 집부터
  return done(take(all,A,(a,b)=>weight(a)-weight(b)),tr('조건과 가장 비슷한 매물을 골랐습니다.'));
}
// 대학까지. 걷는 시간은 직선거리에 1.3배, 1분 67m로 어림. 20분 넘으면 그 동 행정복지센터 기준 대중교통 시간
const onFoot=o=>picked?Math.max(1,Math.ceil(Math.hypot((o.y-picked.lat)*111000,(o.x-picked.lng)*90750)*1.3/67)):0;
const tripTo=o=>{if(!picked)return;const w=onFoot(o),t=window.COMMUTE?.[picked.name]?.[o.code];return w<=20?[w,'도보',0,w]:t&&[t[0],t[1],t[2],0]};
// 중개수수료 상한(만원). 주택 월세: 거래금액 = 보증금 + 월세×100 (5천만원 미만이면 ×70), 5천만원 미만 0.5%(최대 20만), 1억 미만 0.4%(최대 30만), 그 위 0.3%. 주거용 오피스텔 0.4%
const agentFee=o=>{if(o.by==='owner')return 0;let v=o.dep+o.rent*100;if(v<5000)v=o.dep+o.rent*70;return o.kind==='officetel'?v*.004:v<5000?Math.min(20,v*.005):v<10000?Math.min(30,v*.004):v*.003};
// studio라고 광고해도 실제로는 1.5룸이나 투룸일 때가 많아, 광고 이름이 아니라 방 개수와 주방이 따로 있는지로 나눔
const kindOf=o=>o.kind==='officetel'||o.kind==='apt'?o.kind:'small',formOf=o=>o.rooms>1?String(o.rooms):o.has.includes('kitchen')?'1.5':'1';
const nameIn=(L,k)=>L.find(q=>q[0]===k)[1];
const FACE={S:'남향',SE:'남동향',SW:'남서향',E:'동향',W:'서향',NE:'북동향',NW:'북서향',N:'북향'},HEAT={gas:'개별난방 (가스)',central:'중앙난방',elec:'전기난방'};
const typeOf=o=>nameIn(FORMS,formOf(o))+(o.kind==='apt'?` · ${nameIn(KINDS,'apt')}`:'');
const titleOf=o=>`${o.town} ${typeOf(o)}`;
const floorOf=o=>o.floor?tr`${o.floor}층 / 전체 ${o.top}층`:tr('반지하');
const months=v=>tr`${v}개월`;
// 매물 카드의 줄: [이름, 챗봇이 알아듣는 말, 값]. 챗봇도 이 줄로 대답함
const BILL={water:'수도',elec:'전기',gas:'가스',net:'인터넷'};
const safeText=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const KIND2={house:'단독·다가구주택',villa:'연립·다세대주택'}; // 실제 매물은 건축물대장의 종류에 맞춰 더 자세히 적음
const ROWS=[
  ['소재지',/소재지|주소|address|dia chi/,o=>o.real?safeText(o.real.addr)+(o.real.approx?` (${tr('지도 위치는 대략이고, 정확한 주소는 방을 보기로 약속할 때 알려 드립니다')})`:''):''],
  ['보증금',/보증금|deposit|tien coc|\bcoc\b/,o=>won(o.dep)],
  ['월세',/월세|\brent\b|tien thue|gia thue/,o=>won(o.rent)],
  ['관리비',/관리비|maintenance|management|phi quan ly/,o=>(o.fee?won(o.fee):tr('없음'))],
  // 공과금은 관리비와 다른 돈. 월세와 관리비만 내면 되는 것과 쓴 만큼 따로 내는 것을 나눠 적음
  ['관리비 내역',/관리비\s*내역/,o=>o.real?.feeNote?safeText(o.real.feeNote):''],
  ['공과금·인터넷',/공과금|전기|수도|가스|인터넷|와이파이|wi-?fi|internet|utilit|\bbills?\b|electric|dien nuoc|tien (?:dien|nuoc|ga)/,o=>{const n=L=>L.map(b=>tr(BILL[b])).join(', '),out=Object.keys(BILL).filter(b=>!o.bills.includes(b));return !out.length?tr('모두 포함 (따로 안 냄)'):[o.bills.length&&tr`포함: ${n(o.bills)}`,tr`따로 냄: ${n(out)}`].filter(Boolean).join(' / ')}],
  ['매달 내는 돈',/매달|한\s*달|per month|monthly|moi thang|hang thang/,o=>o.bills.length>3?tr`약 ${won(o.rent+o.fee)} (월세+관리비)`:tr`약 ${won(o.rent+o.fee)} (월세+관리비, 공과금은 따로)`],
  ['처음에 필요한 돈',/처음|초기|총|전부|얼마|수수료|복비|upfront|total|how much|agent fee|broker|tong|bao nhieu|moi gioi/,o=>{const a=Math.ceil(agentFee(o));return tr`약 ${won(o.dep+o.rent+o.fee+a)}`+` (${a?tr`보증금+첫 달+중개수수료 최대 ${won(a)}`:tr('보증금+첫 달, 중개수수료 없음')})`}],
  ['면적',/면적|평수|몇\s*평|넓|크기|size|area|how big|dien tich/,o=>`${o.area}㎡`+(lang==='ko'?` (${(o.area/3.3058).toFixed(1)}평)`:'')],
  ['방 구조',/방\s*(?:몇|개수|구조)|구조|주방|욕실|화장실|bathroom|kitchen|layout|how many rooms|phong tam|\bbep\b|may phong/,o=>[tr`방 ${o.rooms}개`,tr(o.has.includes('kitchen')?'주방이 따로 있음':o.rooms>1?'주방이 거실이나 방과 이어짐':'주방이 방 안에 있음'),tr`욕실 ${o.bath||1}개`].join(', ')],
  ['건물',/오피스텔|빌라|아파트|건물|집\s*종류|building|officetel|toa nha|loai nha/,o=>!o.kind?tr('확인 필요'):o.real&&KIND2[o.kind]?tr(KIND2[o.kind]):nameIn(KINDS,kindOf(o))],
  ['층',/몇\s*층|층수|\bfloor\b|tang may/,floorOf],
  ['지은 해',/언제\s*지|연식|몇\s*년|how old|built|xay nam/,o=>o.real?'':tr`${o.year}년`],
  ['사용승인일',/사용\s*승인/,o=>o.real?o.real.built||tr('확인 필요'):''],
  ['총 주차대수',/주차\s*대수/,o=>o.real?o.real.cars===null?tr('확인 필요'):tr`${o.real.cars}대`:''],
  ['방향',/방향|무슨\s*향|facing|direction|huong/,o=>!o.face?tr('확인 필요'):tr(FACE[o.face])+(o.real?.faceBy?` (${tr(o.real.faceBy==='living'?'거실 기준':'안방 기준')})`:'')],
  ['난방',/난방|heating|suoi/,o=>tr(HEAT[o.heat]||'확인 필요')],
  ['입주',/입주|언제\s*들어|move[- ]?in|available|vao o/,o=>o.from<=today()?tr('바로 입주 가능'):tr`${o.from}부터`],
  ['최소 계약 기간',/계약\s*기간|최소|몇\s*개월|단기|contract|lease|how long|hop dong/,o=>o.stay?months(o.stay):tr('협의')],
  // 올린 사람이 확인하지 않은 것만. 확인한 것은 아래 '계약 조건'에 나오고, 챗봇은 YES로 답함
  ...['foreign','report'].map(k=>[YES[k][0],/(?!)/,o=>blankOf(k,o)?tr('확인 필요'):'']),
  ['거래 방식',/중개|직거래|집주인|agent|owner|chu nha/,o=>tr(o.by==='owner'?'집주인과 직접 계약':'공인중개사를 통해 계약')],
  ['대학까지',/대학|학교|통학|거리|멀|가까|campus|university|school|commute|how far|truong|bao xa/,o=>{const t=tripTo(o);return t?tr`${nick(picked)}까지 ${tr(t[1])} 약 ${t[0]}분`:picked?'':tr('대학교를 고르면 나옵니다')}],
  ['걸어서 5분 안 편의시설',/가게|편의\s*시설|주변|공원|헬스|도서관|스터디\s*카페|shops?|stores?|nearby|\bparks?\b|\bgyms?\b|librar|cua hang|xung quanh|cong vien|thu vien/,o=>window.SHOP?[['편의점'],['마트'],['빨래방'],['약국'],['은행'],...PLAY.map(k=>[k])].map(([k])=>[tr(k),nearby(o,k)]).filter(q=>q[1]).map(([k,n])=>tr`${k} ${n}곳`).join(', '):''],
  ['가까운 외국인 친화병원',/병원|의원|의사|진료|아프|아파|hospital|clinic|doctor|benh vien|bac si|phong kham/,o=>clinics(o).slice(0,1).map(h=>`${h.name} (${deptOf(h)}), ${tr`직선 ${far1(gap(o,h.y,h.x))}`}`).join('')],
  ['이 동네 실거래 월세',/시세|실거래|평균|비싼|market|average|gia thi truong/,o=>{if(o.kind==='apt')return o.real?'':tr('아파트 실거래 자료가 없습니다. 이 예시 월세는 동네 원룸 월세의 2~3배로 잡았습니다.');const r=window.RENT?.[o.town]?.[o.kind]||window.RENT?.[o.town]?.all;return r?tr`${o.town} 가운데 값 ${won(r[0])} (40㎡ 이하, 최근 1년 ${r[2]}건)`:''}]
];
// 방 구조 그림: 사진 대신 옵션에 맞춰 그림
function plan(o){
  const two=o.rooms===2,three=o.rooms>2,r=(x,y,w,h,f,t='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${f}" stroke="#9aa7b0"/>${t?`<text x="${x+w/2}" y="${y+h/2+4}" text-anchor="middle">${t}</text>`:''}`,h=k=>o.has.includes(k);
  return `<svg class="plan" viewBox="0 0 284 132" role="img" aria-label="${tr('방 구조 예시 그림')}"><rect x="2" y="2" width="280" height="128" rx="4" fill="#fbf7ef" stroke="#536471" stroke-width="3"/>`
    +r(6,6,62,54,'#dcebf3',tr('욕실'))+r(6,72,62,54,'#efe6d6',tr('주방'))+((h('kitchen')||two)&&!three?'<path d="M76 66v14M76 106v22" stroke="#536471" stroke-width="3"/>':'')+(three?`<path d="M178 4v42M178 86v42M76 66h80M178 66h104" fill="none" stroke="#536471" stroke-width="3"/><text x="127" y="102" text-anchor="middle">${tr('거실')}</text>`:'')+(two?'<path d="M178 4v84" stroke="#536471" stroke-width="3"/>':'')
    +(h('bed')?r(206,8,68,46,'#cfe0ff',tr('침대')):'')+(h('desk')?r(206,96,68,28,'#e4d3b8',tr('책상')):'')+(h('closet')?r(84,8,58,24,'#e9e1d2',tr('옷장')):'')
    +(h('loft')?`<rect x="84" y="42" width="${two?86:112}" height="42" rx="3" fill="none" stroke="#1d4ed8" stroke-dasharray="5 4"/><text x="${two?127:140}" y="67" text-anchor="middle">${tr('복층')}</text>`:'')+'<path d="M84 129h30" stroke="#fbf7ef" stroke-width="5"/></svg>';
}
const CHECK=Object.keys(YES).filter(k=>YES[k][1]==='유학생'),GOODS=Object.keys(YES).filter(k=>['가구·가전','건물'].includes(YES[k][1])&&!['full','sunny','heat','nobase'].includes(k));
// 해당하는 것만 적음. 해당하지 않는 것을 흐리게 적어 두면 되는 것으로 헷갈림
const tags=(n,L,o)=>(L=L.filter(k=>yes(k,o))).length?`<h3>${tr(n)}</h3><p class="goods">${L.map(k=>`<span>${tr(YES[k][0])}</span>`).join('')}</p>`:'';
// 이 집에 살았던 사람의 후기(data/review.js, 매물처럼 예시). 누르면 커뮤니티의 그 글로 감
const reviewHTML=o=>{const r=window.REVIEW?.[o.id];if(!r)return'';const e=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;'),[t,good,bad]=(r[lang]||r.ko).map(e);
  return `<section class="lived"><h3>${tr('이 집에 살았던 사람의 후기')} <span class="fake">${tr('예시')}</span></h3><p class="told">${t}</p><dl><dt>${tr('좋은 점')}</dt><dd>${good}</dd><dt>${tr('아쉬운 점')}</dt><dd>${bad}</dd></dl><p>${e(r.name)} · ${tr`${r.year}년 거주`}</p><button type="button" data-post="${r.post}">${tr('커뮤니티에서 후기 보기')} ›</button></section>`};
// 실제 매물: 사진, 거래 책임 안내, 공인중개사가 올렸으면 중개사무소 정보. 집주인의 이름과 전화번호는 서버가 주지 않음
const picsHTML=o=>!o.real.photos.length?`<p class="fakes">${tr('올린 사진이 없습니다.')}</p>`:`<div class="pics" tabindex="0" role="group" aria-label="${tr('방 사진')}">${o.real.photos.map((p,i)=>`<img src="${safeText(p)}" alt="${tr`방 사진 ${i+1}`}" ${i?'loading="lazy"':''}>`).join('')}</div>`;
const officeHTML=({real:r})=>`<section class="office"><h3>${safeText(r.office)}</h3><p>${tr`대표 공인중개사 ${safeText(r.boss)}`}</p><p>${tr`등록번호 ${safeText(r.reg)}`}</p><p>${safeText(r.at)}</p><a class="cta" href="tel:${safeText(r.tel)}">${tr`전화하기 ${safeText(r.tel)}`}</a></section>`;
const sheetHTML=o=>`${o.real?'':`<span class="fake">${tr('예시 매물')}</span>`}<h2>${titleOf(o)}</h2><strong>${tr`월세 ${won(o.rent)}`}</strong>${o.real?picsHTML(o)+(o.real.illegal?`<p class="fakes">${tr('건축물대장에 위반건축물로 적힌 건물입니다.')}</p>`:'')+(o.by==='agent'?officeHTML(o):''):plan(o)}<div><button type="button" class="cta askhost">${tr(hostText(o))}</button></div>${reviewHTML(o)}
<dl>${ROWS.filter(r=>r[0]!=='월세').map(([n,,f])=>[n,f(o)]).filter(r=>r[1]).map(([n,v])=>`<dt>${tr(n)}</dt><dd>${v}</dd>`).join('')}</dl>
${tags('계약 조건',CHECK,o)}${tags('있는 것',GOODS,o)}
<p class="fakes">${o.real&&o.by==='owner'?tr('이 사이트는 매물을 보여 주기만 하고 중개나 계약에 참여하지 않습니다. 매물 내용과 거래의 책임은 매물을 올린 집주인에게 있습니다. 계약하기 전에 방을 직접 보고, 등기부등본의 소유자와 계약하는 사람이 같은지 확인하세요. 걷는 시간과 가게 거리는 직선거리로 어림한 값입니다.'):o.real?tr('이 사이트는 매물을 보여 주기만 하고 중개나 계약에 참여하지 않습니다. 매물 내용과 거래의 책임은 위 공인중개사에게 있습니다. 계약하기 전에 방을 직접 보고 등기부등본을 확인하세요. 걷는 시간과 가게 거리는 직선거리로 어림한 값입니다.'):tr('시험용으로 만든 가짜 매물이라 계약할 수 없고, 문의에는 예시로 만든 답이 나옵니다. 걷는 시간과 가게 거리는 직선거리로 어림한 값입니다.')}</p><button class="x" aria-label="${tr('닫기')}">×</button>`;
