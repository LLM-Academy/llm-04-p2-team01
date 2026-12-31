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
  passport:['여권으로 계약 가능','유학생',/여권(?:만)?(?:으로)?|(?:외국인\s*)?등록증\s*(?:이|은)?\s*(?:없|전|안|나오기)|(?:no|without|(?:don'?t|do not) have|not have|waiting for|chua co)\s*(?:an?|my|the)?\s*(?:arc\b|alien registration)(?: card)?(?: yet)?|passport|ho chieu/],
  foreign:['외국인 계약 가능','유학생',/외국인|foreigners?|nguoi nuoc ngoai/],
  report:['전입신고·체류지 신고 가능','유학생',/(?:전입|체류지)(?:\s*신고)?(?:·체류지 신고)?|주소\s*(?:신고|등록)|(?:residence|address) regist\w*|register\w* (?:my |the |an )?(?:address|residence)|dang ky (?:dia chi|cu tru|tam tru)/],
  two:['2인 거주 가능','유학생',/룸메\S*|(?:2|두|둘)\s*(?:인|명|이서|이)(?!\s*용)|친구랑|roommates?|(?:two|2) people|hai nguoi|2 nguoi|o ghep/],
  women:['여성 전용','유학생',/여성(?:\s*전용)?|여자만|wom[ae]n\S*|female\S*|\bnu\b/],
  split:['보증금 나눠 내기 가능','유학생',/(?:보증금\s*)?(?:분납|나눠\s*내\S*|나누어\s*내\S*)|installments?|tra gop|chia nho/],
  insure:['보증금 보증보험 가능','유학생',/(?:보증금\s*)?보증\s*보험|insurance|bao hiem/],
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
  sunny:['남향 (남동·남서 포함)','건물',/남향|햇빛|햇볕|채광|south[- ]?facing|sunny|sunlight|huong nam|nhieu nang/,o=>o.face[0]==='S'],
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
const yes=(id,o)=>(YES[id][3]||(id in {net:1,water:1,gas:1,elec:1}?bill(id):has(id)))(o);
const TALK={ko:['한국어',/한국어/],en:['영어',/영어|english|tieng anh/],vi:['베트남어',/베트남어|vietnamese|tieng viet/],zh:['중국어',/중국어|chinese|mandarin|tieng trung/],uz:['우즈베크어',/우즈베?크?어|우즈벡어|uzbek\w*|tieng uzbek/],ne:['네팔어',/네팔어|nepali|tieng nepal/],mn:['몽골어',/몽골어|mongolian|tieng mong co/]};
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
  age:[v=>tr`지은 지 ${v}년 이내`,(o,v)=>new Date().getFullYear()-o.year<=v],
  stay:[v=>tr`${v}개월 계약 가능`,(o,v)=>o.stay<=v],
  move:[v=>v<=today()?tr('바로 입주 가능'):tr`${v}까지 입주 가능`,(o,v)=>o.from<=v],
  walk:[v=>tr`대학까지 걸어서 ${v}분 이내`,(o,v)=>!picked||onFoot(o)<=v],
  time:[v=>tr`통학 ${v}분 이내`,(o,v)=>!picked||(tripTo(o)?.[0]??999)<=v],
  talk:[v=>tr`${tr(TALK[v][0])} 상담 가능`,(o,v)=>o.talk.includes(v)],
  house:[v=>nameIn(KINDS,v),(o,v)=>kindOf(o)===v],
  place:[v=>v,(o,v)=>[o.town.split(' ')[0],o.town.split(' ')[1],o.p[3]].includes(v)]
};
const today=()=>{const d=new Date;return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
// 챗봇으로 더한 조건. id → 값(있다/없다 조건은 true)
const extra=new Map();
const nameOfCond=(id,v)=>YES[id]?tr(YES[id][0]):VAL[id][0](v);
// 남성에게는 여성 전용 매물을 보여 주지 않음(내 정보의 성별)
const meets=(o,skip)=>!(window.male&&o.has.includes('women'))&&[...extra].every(([id,v])=>id===skip||(YES[id]?yes(id,o):VAL[id][1](o,v)));
// 있으면 좋은 것(검색에서 AI가 읽음). 매물을 거르지 않고 잘 맞는 순서에만 씀
const wants=new Set();
// 잘 맞는 정도(0~100). 있으면 좋은 것 50, 통학 30, 매달 내는 돈 20으로 나누고, 모르는 항목은 빼고 셈
// 통학은 5분이면 만점, 60분이면 0점. 돈은 한도(없으면 80만원)보다 쌀수록 높음. 고른 나라 말로 상담되면 3점을 더함
function score(o){
  const P=[],t=tripTo(o),cost=o.rent+o.fee,cap=extra.get('total')||(most.fee<Infinity?most.fee+10:80),in01=v=>Math.max(0,Math.min(1,v));
  if(wants.size)P.push([50,[...wants].filter(id=>yes(id,o)).length/wants.size]);
  if(t)P.push([30,in01(1-(t[0]-5)/55)]);
  P.push([20,in01((1-cost/cap)*2)]);
  return P.reduce((s,[w,v])=>s+w*v,0)/P.reduce((s,[w])=>s+w,0)*100+(speaks(o)?3:0);
}
const speaks=o=>!!nation&&nation.id!=='ALL'&&o.talk.includes(({VN:'vi',CN:'zh',UZ:'uz',NP:'ne',MN:'mn'})[nation.id]||'en');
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
// 대학까지. 걷는 시간은 직선거리에 1.3배, 1분 67m로 어림. 20분 넘으면 그 동 행정복지센터 기준 대중교통 시간
const onFoot=o=>picked?Math.max(1,Math.ceil(Math.hypot((o.y-picked.lat)*111000,(o.x-picked.lng)*90750)*1.3/67)):0;
const tripTo=o=>{if(!picked)return;const w=onFoot(o),t=window.COMMUTE?.[picked.name]?.[o.code];return w<=20?[w,'도보',0,w]:t&&[t[0],t[1],t[2],0]};
// 중개수수료 상한(만원). 주택 월세: 거래금액 = 보증금 + 월세×100 (5천만원 미만이면 ×70), 5천만원 미만 0.5%(최대 20만), 1억 미만 0.4%(최대 30만), 그 위 0.3%. 주거용 오피스텔 0.4%
const agentFee=o=>{if(o.by==='owner')return 0;let v=o.dep+o.rent*100;if(v<5000)v=o.dep+o.rent*70;return o.kind==='officetel'?v*.004:v<5000?Math.min(20,v*.005):v<10000?Math.min(30,v*.004):v*.003};
// studio라고 광고해도 실제로는 1.5룸이나 투룸일 때가 많아, 광고 이름이 아니라 방 개수와 주방이 따로 있는지로 나눔
const kindOf=o=>o.kind==='officetel'||o.kind==='apt'?o.kind:'small',formOf=o=>o.rooms>1?String(o.rooms):o.has.includes('kitchen')?'1.5':'1';
const nameIn=(L,k)=>L.find(q=>q[0]===k)[1];
const FACE={S:'남향',SE:'남동향',SW:'남서향',E:'동향',W:'서향',NW:'북서향',N:'북향'},HEAT={gas:'개별난방 (가스)',central:'중앙난방',elec:'전기난방'};
const typeOf=o=>nameIn(FORMS,formOf(o))+(o.kind==='apt'?` · ${nameIn(KINDS,'apt')}`:'');
const titleOf=o=>`${o.town} ${typeOf(o)}`;
const floorOf=o=>o.floor?tr`${o.floor}층 / 전체 ${o.top}층`:tr('반지하');
const months=v=>tr`${v}개월`;
// 매물 카드의 줄: [이름, 챗봇이 알아듣는 말, 값]. 챗봇도 이 줄로 대답함
const BILL={water:'수도',elec:'전기',gas:'가스',net:'인터넷'};
const ROWS=[
  ['보증금',/보증금|deposit|tien coc|\bcoc\b/,o=>won(o.dep)],
  ['월세',/월세|\brent\b|tien thue|gia thue/,o=>won(o.rent)],
  ['관리비',/관리비|maintenance|management|phi quan ly/,o=>(o.fee?won(o.fee):tr('없음'))],
  // 공과금은 관리비와 다른 돈. 월세와 관리비만 내면 되는 것과 쓴 만큼 따로 내는 것을 나눠 적음
  ['공과금·인터넷',/공과금|전기|수도|가스|인터넷|와이파이|wi-?fi|internet|utilit|\bbills?\b|electric|dien nuoc|tien (?:dien|nuoc|ga)/,o=>{const n=L=>L.map(b=>tr(BILL[b])).join(', '),out=Object.keys(BILL).filter(b=>!o.bills.includes(b));return !out.length?tr('모두 포함 (따로 안 냄)'):[o.bills.length&&tr`포함: ${n(o.bills)}`,tr`따로 냄: ${n(out)}`].filter(Boolean).join(' / ')}],
  ['매달 내는 돈',/매달|한\s*달|per month|monthly|moi thang|hang thang/,o=>o.bills.length>3?tr`약 ${won(o.rent+o.fee)} (월세+관리비)`:tr`약 ${won(o.rent+o.fee)} (월세+관리비, 공과금은 따로)`],
  ['처음에 필요한 돈',/처음|초기|총|전부|얼마|수수료|복비|upfront|total|how much|agent fee|broker|tong|bao nhieu|moi gioi/,o=>{const a=Math.ceil(agentFee(o));return tr`약 ${won(o.dep+o.rent+o.fee+a)}`+` (${a?tr`보증금+첫 달+중개수수료 최대 ${won(a)}`:tr('보증금+첫 달, 중개수수료 없음')})`}],
  ['면적',/면적|평수|몇\s*평|넓|크기|size|area|how big|dien tich/,o=>`${o.area}㎡`+(lang==='ko'?` (${(o.area/3.3058).toFixed(1)}평)`:'')],
  ['방 구조',/방\s*(?:몇|개수|구조)|구조|주방|욕실|화장실|bathroom|kitchen|layout|how many rooms|phong tam|\bbep\b|may phong/,o=>[tr`방 ${o.rooms}개`,tr(o.has.includes('kitchen')?'주방이 따로 있음':o.rooms>1?'주방이 거실이나 방과 이어짐':'주방이 방 안에 있음'),tr`욕실 ${o.bath||1}개`].join(', ')],
  ['건물',/오피스텔|빌라|아파트|건물|집\s*종류|building|officetel|toa nha|loai nha/,o=>nameIn(KINDS,kindOf(o))],
  ['층',/몇\s*층|층수|\bfloor\b|tang may/,floorOf],
  ['지은 해',/언제\s*지|연식|몇\s*년|how old|built|xay nam/,o=>tr`${o.year}년`],
  ['방향',/방향|무슨\s*향|facing|direction|huong/,o=>tr(FACE[o.face])],
  ['난방',/난방|heating|suoi/,o=>tr(HEAT[o.heat])],
  ['입주',/입주|언제\s*들어|move[- ]?in|available|vao o/,o=>o.from<=today()?tr('바로 입주 가능'):tr`${o.from}부터`],
  ['최소 계약 기간',/계약\s*기간|최소|몇\s*개월|단기|contract|lease|how long|hop dong/,o=>months(o.stay)],
  ['상담 언어',/언어|상담|language|speak|ngon ngu|tieng/,o=>o.talk.map(l=>tr(TALK[l][0])).join(', ')],
  ['거래 방식',/중개|직거래|집주인|agent|owner|chu nha/,o=>tr(o.by==='owner'?'집주인과 직접 계약':'공인중개사를 통해 계약')],
  ['대학까지',/대학|학교|통학|거리|멀|가까|campus|university|school|commute|how far|truong|bao xa/,o=>{const t=tripTo(o);return t?tr`${nick(picked)}까지 ${tr(t[1])} 약 ${t[0]}분`:picked?'':tr('대학교를 고르면 나와요')}],
  ['걸어서 5분 안 편의시설',/가게|편의\s*시설|주변|공원|헬스|도서관|스터디\s*카페|shops?|stores?|nearby|\bparks?\b|\bgyms?\b|librar|cua hang|xung quanh|cong vien|thu vien/,o=>window.SHOP?[['편의점'],['마트'],['빨래방'],['약국'],['은행'],...PLAY.map(k=>[k])].map(([k])=>[tr(k),nearby(o,k)]).filter(q=>q[1]).map(([k,n])=>tr`${k} ${n}곳`).join(', '):''],
  ['가까운 외국인 친화병원',/병원|의원|의사|진료|아프|아파|hospital|clinic|doctor|benh vien|bac si|phong kham/,o=>clinics(o).slice(0,1).map(h=>`${h.name} (${deptOf(h)}), ${tr`직선 ${far1(gap(o,h.y,h.x))}`}`).join('')],
  ['이 동네 실거래 월세',/시세|실거래|평균|비싼|market|average|gia thi truong/,o=>{if(o.kind==='apt')return tr('아파트 실거래 자료가 없어요. 이 예시 월세는 동네 원룸 월세의 2~3배로 잡았어요.');const r=window.RENT?.[o.town]?.[o.kind]||window.RENT?.[o.town]?.all;return r?tr`${o.town} 가운데 값 ${won(r[0])} (40㎡ 이하, 최근 1년 ${r[2]}건)`:''}]
];
// 예시 데이터 재생성 시 다른 집에 진월동 이미지가 붙지 않도록 조건 확인
function plan(o){
  if(o.id===49 && o.code==='1227070500' && o.area===23.9 && o.rooms===1 &&
    ['kitchen','bed','desk','closet','aircon','washer','fridge'].every(k=>o.has.includes(k))){
    const src='data/plan-49.png';
    return `<a href="${src}" target="_blank" rel="noopener"><img class="plan" style="height:auto" src="${src}" alt="${tr('방 구조 예시 그림')} · AI · 23.9㎡"></a>`;
  }
  const has=k=>o.has.includes(k);
  const photo=['bed','desk','closet','aircon'].reduce((a,k)=>a*2+Number(has(k)),0);
  const caption=lang==='vi'?'AI · Hình minh họa':lang==='en'?'AI preview':'AI 생성 예상 이미지';
  const type=formOf(o), area=lang==='ko'?((o.area/3.3058).toFixed(1)+'평 '+type+'룸'):type+' R';
  return `<button type="button" class="plan room-preview" aria-label="${tr('방 구조 예시 그림')} · ${caption}" style="border:0;padding:0;cursor:zoom-in;background:#faf7f1;overflow:hidden;border-radius:8px">
    <span style="display:flex;align-items:center;position:relative;width:100%;color:#27241f">
    <span style="width:34%;display:block;container-type:inline-size;text-align:center">
      <span style="display:block;font:bold 10cqw/1.35 sans-serif">${area}</span>
      <span style="display:block;font:bold 8cqw/1.5 sans-serif;margin-bottom:4%">${o.area}㎡${has('loft')?' · '+tr('복층'):''}</span>
      ${furnishedPlan(o,has,photo)}
    </span>
    <img src="data/rooms/${photo}.jpg" style="width:66%;height:auto;display:block" alt="${caption}">
    <span style="position:absolute;right:2%;bottom:3%;font:500 clamp(10px,1.2vw,15px) sans-serif;color:white;background:#201e1bbf;padding:4px 8px;border-radius:20px">${caption}</span>
    </span></button>`;
}

// 실측 도면이 없는 예시 매물. 위쪽 침실과 아래쪽 현관 구역을 옵션에 맞게 조합한다.
function furnishedPlan(o,has,photo){
  const lower=o.rooms===3 ? (o.bath===2?15:14)
    : o.rooms===2 ? (has('kitchen')?13:12)
    : 8+2*Number(has('loft'))+Number(has('kitchen'));
  const open=o.rooms===1&&!has('kitchen');
  const topHeight=o.rooms>1?46:Math.round(52+Math.min(o.area,35)/5);
  const tile=(index,height,crop)=>`<span style="display:block;overflow:hidden;height:${height}%"><img src="data/plans/${index}.jpg" alt="" style="display:block;width:100%;height:${crop?107:100}%;object-fit:fill;max-height:none"></span>`;
  return `<span style="position:relative;display:block;width:84%;aspect-ratio:1/1.83;margin:auto">
    ${tile(photo>>1,topHeight,open)}${tile(lower,100-topHeight,false)}
    <span style="position:absolute;left:26%;width:48%;height:19%;bottom:${100-topHeight}%;clip-path:polygon(0 0,100% 0,50% 100%);background:linear-gradient(transparent,#287bf4a8)"></span>
    <span style="position:absolute;left:50%;top:${topHeight}%;transform:translate(-50%,-50%);width:6%;aspect-ratio:1;border-radius:50%;background:#176dea"></span>
  </span>`;
}

document.addEventListener('click',event=>{
  const button=event.target.closest('.room-preview');
  if(!button) return;
  const modal=document.createElement('dialog');
  modal.style.cssText='width:min(94vw,130vh,960px);max-width:96vw;padding:0;border:none;border-radius:12px;background:#faf7f1;cursor:zoom-out';
  modal.setAttribute('aria-label',button.getAttribute('aria-label'));
  modal.append(button.firstElementChild.cloneNode(true));
  modal.addEventListener('click',()=>modal.close());
  modal.addEventListener('close',()=>modal.remove(),{once:true});
  document.body.append(modal);
  modal.showModal();
});
const CHECK=Object.keys(YES).filter(k=>YES[k][1]==='유학생'),GOODS=Object.keys(YES).filter(k=>['가구·가전','건물'].includes(YES[k][1])&&!['full','sunny','heat','nobase'].includes(k));
// 해당하는 것만 적음. 해당하지 않는 것을 흐리게 적어 두면 되는 것으로 헷갈림
const tags=(n,L,o)=>(L=L.filter(k=>yes(k,o))).length?`<h3>${tr(n)}</h3><p class="goods">${L.map(k=>`<span>${tr(YES[k][0])}</span>`).join('')}</p>`:'';
const sheetHTML=o=>`<span class="fake">${tr('예시 매물')}</span><h2>${titleOf(o)}</h2><strong>${tr`월세 ${won(o.rent)}`}</strong>${plan(o)}
<dl>${ROWS.filter(r=>r[0]!=='월세').map(([n,,f])=>[n,f(o)]).filter(r=>r[1]).map(([n,v])=>`<dt>${tr(n)}</dt><dd>${v}</dd>`).join('')}</dl>
${tags('계약 조건',CHECK,o)}${tags('있는 것',GOODS,o)}
<p class="fakes">${tr('시험용으로 만든 가짜 매물이라 문의하거나 계약할 수 없어요. 걷는 시간과 가게 거리는 직선거리로 어림한 값이에요.')}</p><button aria-label="${tr('닫기')}">×</button>`;
