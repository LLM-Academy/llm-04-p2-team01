// 검색창에 매물이 아니라 궁금한 것을 적었을 때. 가게와 병원 위치는 우리 자료에서 찾고, 나머지는 AI(api/ask.js)가 확인해 둔 내용으로 답함
// ans: 지금 보여 주는 답 {q, kind, points, topics, places, at}. 매물 검색을 하면 비움
let ans=null;
const onlyAns=()=>!!ans&&!window.sought; // 매물 결과 없이 답만 보는 중. 매물 결과에서 물었으면 답을 그 위에 보여 줌
window.asking=onlyAns;
// 공식 안내. api/_facts.js의 id와 같은 이름
const LAW='https://easylaw.go.kr/CSP/CnpClsMain.laf?popMenu=ov&csmSeq=',LINKS={
  move:['체류지 변경 신고 (정부24)','https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=12700000026'],
  safe:['보증금 보호 (생활법령)',LAW+'2853&ccfNo=3&cciNo=1&cnpClsNo=1'],
  back:['주택임대차분쟁조정위원회','https://www.hldcc.or.kr'],
  sign:['계약 전 확인 사항 (생활법령)',LAW+'629&ccfNo=2&cciNo=1&cnpClsNo=1'],
  arc:['외국인등록 (생활법령)',LAW+'2853&ccfNo=2&cciNo=3&cnpClsNo=1'],
  job:['유학생 아르바이트 (스터디인코리아)','https://www.studyinkorea.go.kr/en/life/residenceAndStayInfo.do?tab=part-time-job'],
  nhis:['외국인 건강보험 (국민건강보험공단)','https://www.nhis.or.kr/english/index.do'],
  help:['외국인종합안내센터 1345','https://www.immigration.go.kr/immigration/1530/subview.do'],
  bus:['광주 버스정보','https://bus.gwangju.go.kr/guide/trafficfare/trafficFare'],
  trash:['재활용품 버리는 방법 (광주시)','https://www.gwangju.go.kr/envi/contentsView.do?pageId=envi246'],
  bank:['은행 이용 (생활법령)',LAW+'2853&ccfNo=3&cciNo=2&cnpClsNo=1'],
  phone:['휴대폰 가입 (생활법령)',LAW+'2853&ccfNo=3&cciNo=4&cnpClsNo=1'],
  fix:['집수리 책임 (생활법령)',LAW+'629&ccfNo=4&cciNo=2&cnpClsNo=2']
};
// 지도 편의시설의 아이콘 이름 → [이름, data/shop.js의 이름, 알아듣는 말]. 식당과 식료품점은 카카오맵에서만 찾음
const PLACES4={
  heal:['외국인 친화병원','',/병원|의원(?![가-힣])|치과|안과|hospitals?|clinics?|dentists?|benh vien|phong kham|医院/],
  cart:['마트','마트',/(?<!스)마트|슈퍼|supermarkets?|sieu thi|超市/],store:['편의점','편의점',/편의점|convenience stores?|cua hang tien loi|便利店/],
  wash:['빨래방','빨래방',/빨래방|laundromats?|laundry|tiem giat|giat ui|洗衣/],pill:['약국','약국',/약국|pharmac\w*|(?:hieu|nha) thuoc|药店/],
  bank:['은행','은행',/은행|\bbanks?\b|ngan hang|银行/],tree:['공원','공원',/공원|\bparks?\b|cong vien|公园/],gym:['헬스장','헬스장',/헬스장|\bgyms?\b|phong (?:tap|gym)|健身/],
  book:['도서관','도서관',/도서관|\blibrar(?:y|ies)\b|thu vien|图书馆/],study:['스터디카페','스터디카페',/스터디\s*카페|독서실|study cafes?/],
  asia:['나라별 식료품점','',/식료품|식재료|할랄|halal|asian? (?:marts?|grocer\w*|food stores?)|thuc pham/],food:['나라별 식당','',/식당|맛집|restaurants?|nha hang|quan an|餐厅|饭店/]
};
const ROOMY=/(?<![가-힣])(?:방|집)(?![문안])|매물|원룸|투룸|오피스텔|아파트|월세|보증금|\brooms?\b|\bhous(?:e|ing)\b|\bhomes?\b|apartments?|studios?|\brent\b|\bphong\b(?! (?:gym|tap|kham))|\bnha\b(?! (?:thuoc|hang))|can ho|房/;
const WHERE=/어디|위치|찾아\s*(?:줘|주)|알려|가까운|근처|주변|where|near(?:est|by)|closest|\bfind\b|o dau|gan (?:nhat|day|toi)|哪|附近/,QUIZ=/[?？]|어떻게|어떡|뭐|뭘|무엇|왜|언제|얼마|방법|절차|알려|해야|되나|돼요|되요|하나요|인가요|있나요|\b(?:how|what|why|when|where|which|who|can i|do i|should i|must i|is it|tell me|explain)\b|the nao|lam sao|lam gi|khi nao|bao nhieu|tai sao|co (?:can|phai|duoc)|怎么|什么|如何|多少|为什么|吗/;
const LIFE=/못\s*(?:돌려\s*)?받|안\s*(?:돌려|줘|주)|돌려\s*(?:받|주)|계약서|등기|확정\s*일자|전입|체류|비자|외국인\s*등록|여권|연장|쓰레기|분리\s*수거|재활용|종량제|버스|지하철|교통|환승|택시|보험|알바|아르바이트|통장|계좌|송금|유심|휴대폰|핸드폰|사기|고장|수리|곰팡이|층간|분쟁|상담|통역|관리비|공과금|전세|visa|immigration|trash|garbage|waste|recycl|\bbus\b|subway|metro|transfer|insurance|part[- ]?time|bank account|\bsim\b|phone|scam|contract|regist|deposit back|return\w* (?:my )?deposit|get my deposit|maintenance fee|broken|repair|interpret|jeonse|the cu tru|gia han|dang ky|\brac\b|xe buyt|tau dien|bao hiem|lam them|tai khoan|dien thoai|lua dao|hop dong|tra (?:lai )?(?:tien )?coc|签证|垃圾|公交|地铁|保险|兼职|合同|退.{0,4}押金/;
const HUNT=/(?:방|집|매물|룸)\S*\s*(?:있|없|찾|추천|구)|추천|이하|이내|\b(?:find|show|recommend|looking for|any)\b.*\b(?:rooms?|homes?|places?|apartments?|studios?)\b|tim (?:phong|nha)|找房/;
// 가게나 병원 위치를 묻는 말이면 그 아이콘 이름
function whereIs(text){
  const t=plain(text);if(ROOMY.test(t)||!WHERE.test(t)||/계좌|통장|account|tai khoan/.test(t))return null;
  const k=Object.keys(PLACES4).filter(k=>PLACES4[k][2].test(t)).slice(0,2);return k.length&&k.every(canShow)?k:null;
}
const canShow=k=>k==='heal'?!!window.HOSPITAL:k==='food'||k==='asia'?!!key:!!window.SHOP?.[PLACES4[k][1]];
// 물어보는 말이 분명하면 조건 읽기를 거치지 않고 바로 답함. 애매하면 조건을 읽는 AI(api/find.js의 ask)가 가림
const isAsk=text=>{const t=plain(text);return QUIZ.test(t)&&LIFE.test(t)&&!HUNT.test(t)};
const answers=new Map(); // 같은 질문을 다시 하면 AI를 또 부르지 않음
// 돌려주는 값: 답, 또는 null(매물을 찾는 말이었음)
async function solve(text){
  const w=whereIs(text);if(w)return{kind:'place',places:w,points:[],topics:[]};
  let r=answers.get(text),why=0;
  if(!r)try{const a=await askAI('api/ask',{q:text,today:today()},21000);why=a.status;if(a.ok)answers.set(text,r=await a.json())}catch{}
  if(r?.kind==='room')return null;
  if(r?.kind==='place'){const places=r.places.filter(canShow);return places.length?{...r,places}:{kind:'fail',points:[],topics:['help'],places:[]}}
  return r||{out:why===401,kind:why===429?'busy':'fail',points:[],topics:['help'],places:[]};
}
// 답을 그림. 결과 위쪽(#picks)에 넣음
function ansBox(a){
  if(a.kind==='value')return window.valueBox?.(a)||el('article','ans'); // 집주인·공인중개사의 시세 비교(value.js)
  const B=el('article','ans');B.append(el('h2','',a.q));
  if(a.kind==='place')a.places.forEach(k=>B.append(...placeBox(k,a)));
  else if(a.points.length){const L=el('div','told');L.append(...a.points.map(s=>el('p','',s)));B.append(L)}
  else B.append(el('p','',tr({out:'집 구하기와 광주 생활에 대한 질문에만 답할 수 있습니다.',busy:'지금 질문이 많아서 답을 만들지 못했습니다. 1분 뒤에 다시 물어봐 주세요.'}[a.kind]||'지금은 답을 만들지 못했습니다. 급하면 외국인종합안내센터 1345에 물어보세요.')));
  const links=a.topics.filter(k=>LINKS[k]);if(a.points.length&&!links.length)links.push('help');
  if(links.length){const d=el('div','chips');d.append(...links.map(k=>{const l=el('a','chip',tr(LINKS[k][0])+' ↗');l.href=LINKS[k][1];l.target='_blank';l.rel='noopener noreferrer';return l}));B.append(d)}
  if(a.points.length)B.append(el('p','dim',tr(a.kind==='facts'?'AI가 공식 안내를 바탕으로 정리한 답입니다. 바뀔 수 있으니 중요한 일은 공식 안내에서 확인하세요.':'공식 자료로 확인하지 못한 일반적인 답입니다. 중요한 일은 1345에 물어보세요.')));
  return B;
}
// 대학교에서 가까운 순으로 5곳. 거리는 직선
function placeBox(k,a){
  const[name,shop]=PLACES4[k],u=parse(a.q).uni||picked,at={y:u?.lat,x:u?.lng},out=[];
  if(u&&k!=='food'&&k!=='asia'){
    const L=k==='heal'?clinics(at).map(h=>[h.name,gap(at,h.y,h.x),[deptOf(h),timeOf(h),h.tel].join(' · ')]):SHOP[shop].map(p=>[p[2]||tr(name),reach(at,p)]).sort((x,y)=>x[1]-y[1]),d=el('ul');
    out.push(el('p','',tr`${nick(u)}에서 가까운 ${tr(name)}입니다.`));
    L.slice(0,k==='heal'?3:5).forEach(([n,m,more])=>{const l=el('li');l.append(el('b','',n),el('span','dim',tr`직선 ${far1(m)}`));if(more)l.append(el('small','',more));d.append(l)});out.push(d);
  }else out.push(el('p','',tr`${tr(name)}: 지도에서 찾아 드립니다.`));
  if(key){const c=el('div','chips');c.append(chip(tr`지도에서 ${tr(name)} 보기`,()=>{asked=true;later('shop',k==='asia'?'bag':k);location.hash='map'}));out.push(c)}
  return out;
}
