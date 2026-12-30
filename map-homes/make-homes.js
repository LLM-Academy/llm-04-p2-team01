// 예시 매물(가짜 데이터)을 만듦: node make-homes.js → public/data/homes.js
// 실제 매물, 실제 건물, 실제 중개사무소가 아님. 자리와 종류는 home-spots.js에 정해 두고 나머지 값을 여기서 채움
//
// 1. 실거래 자료에서 가져온 값(../data/전월세_실거래_202512-202611.csv)
//    보증금, 월세, 면적, 층, 지은 해: 같은 동네·같은 종류의 월세 신규 계약 한 건을 뽑아 값 묶음을 그대로 씀(따로 뽑으면 신축인데 싼 방처럼 어긋난 집이 나옴)
//    거래가 5건보다 적으면 광주 전체의 같은 종류에서 뽑음. 방 개수가 자료에 없어 40㎡ 미만을 방 1개, 40~59㎡를 방 2개로 어림함
// 2. 실제 매물 글과 기사를 보고 정한 비율: 관리비, 가구·가전, 요금 포함, 엘리베이터, 반려동물, 계약 기간. 표본이 적어 정확한 통계는 아님
//    - 광주 매물 글(웹 검색에 보인 당근부동산, 전남대·조선대 주거정보, 자리톡 글과 당근 매물 화면 1건): 관리비 없음~9만원, 오피스텔 10만원 안팎, 수도·인터넷은 관리비에 포함하고 전기·가스는 따로
//    - 다방 서울 원룸 조사(2021): 풀옵션(세탁기·냉장고·에어컨·조리기구) 85.4%, 반려동물 37.7%, 6개월 미만 계약 7.8%. 광주 자료는 찾지 못함
//    - 실거래 자료의 계약 기간: 12개월이 80% 안팎, 3개월 이하는 1% 미만
//    - 반지하는 거의 수도권에만 있어(2020 인구주택총조사 96%) 넣지 않음
// 3. (상상) 근거를 찾지 못해 어림한 값: 침대·책상·옷장·전자레인지·CCTV·공동현관 잠금·주차 비율, 2인 거주, 여성 전용, 금액 조정, 직거래, 입주 날짜, 방향, 난방, 전입신고, 아파트의 월세와 보증금
// 실제 매물 글에서 볼 수 없던 '상담 언어', '보증금 나눠 내기', '보증보험 가능', '여권으로 계약 가능'은 넣지 않음
const fs=require('fs'),win={};
for(const f of ['rent','foreign'])new Function('window',fs.readFileSync(`${__dirname}/public/data/${f}.js`,'utf8'))(win);
const {RENT,FOREIGN}=win;
let seed=20261230;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=L=>L[Math.floor(rnd()*L.length)],int=(a,b)=>a+Math.floor(rnd()*(b-a+1)),yes=p=>rnd()<p;

// 실거래: 신규 월세 계약만. 보증금이 1,000만원을 넘는 계약은 반전세에 가까워 뺌
const KIND={단독다가구:'house',연립다세대:'villa',오피스텔:'officetel'},DEAL={},num=s=>+s.replace(/,/g,'')||0;
fs.readFileSync(`${__dirname}/../data/전월세_실거래_202512-202611.csv`,'utf8').split(/\r?\n/).slice(1).forEach(l=>{
  const c=(l.match(/("[^"]*"|[^,]*)(,|$)/g)||[]).map(s=>s.replace(/,$/,'').replace(/"/g,'')),k=KIND[c[0]];if(!k||c[13]!=='신규')return;
  const d={area:+num(c[5]).toFixed(1),dep:num(c[8]),rent:num(c[9]),floor:num(c[10]),year:num(c[11])};
  if(!d.rent||d.dep<50||d.dep>1000||d.area<14||d.area>=60||!d.year||d.floor<0||k!=='house'&&!d.floor)return;
  const rooms=d.area<40?1:2;[`${c[1]} ${c[2]} ${k} ${rooms}`,`${k} ${rooms}`].forEach(q=>(DEAL[q]||=[]).push(d));
});
// 월세가 아주 싸거나 비싼 거래는 뺌: 방 1개는 하위 5%~상위 5%, 방 2개는 하위 25%~상위 10%(좁은 집이 섞여 원룸보다 싸지지 않게)
const range=(L,a,b)=>{const S=L.map(d=>d.rent).sort((x,y)=>x-y),at=p=>S[Math.round((S.length-1)*p)];return L.filter(d=>d.rent>=at(a)&&d.rent<=at(b))};
Object.keys(DEAL).forEach(q=>{DEAL[q]=range(DEAL[q],...(q.endsWith('2')?[.25,.9]:[.05,.95]))});
const used=new Set(),same=new Set();
let seed2=7;const again=()=>(seed2=seed2*16807%2147483647)/2147483647;
function deal(town,kind,rooms){
  const near=DEAL[`${town} ${kind} ${rooms}`],L=near?.length>=5?near:DEAL[`${kind} ${rooms}`],mine=(kind==='officetel'?[kind]:['house','villa']).flatMap(k=>DEAL[`${town} ${k} 1`]||[]),ones=mine.length?mine:DEAL[`${kind} 1`],
    low=rooms>1?ones.map(d=>d.rent).sort((a,b)=>a-b)[ones.length>>1]*1.15:0, // 투룸은 그 동네 원룸 가운데 값보다 15% 넘게 비싼 거래에서만
    left=L.filter(d=>!used.has(d)&&d.rent>=low),d=pick(left.length?left:DEAL[`${kind} ${rooms}`].filter(d=>d.rent>=low));used.add(d);
  // 같은 종류 가운데 값의 1.6배가 넘는 값과, 이미 쓴 값(보증금·월세·면적이 모두 같음)은 다시 뽑음. 다른 집의 값이 바뀌지 않게 난수를 따로 씀
  const all=DEAL[`${kind} ${rooms}`],mid=all.map(d=>d.rent).sort((a,b)=>a-b)[all.length>>1],key=d=>[town,d.dep,d.rent,d.area].join(),ok=d=>d.rent<=mid*1.6&&d.rent>=low&&!same.has(key(d));
  let e=d;if(!ok(d)){const P=[left,all].map(L=>L.filter(d=>ok(d)&&!used.has(d))).find(L=>L.length);e=P[Math.floor(again()*P.length)];used.add(e)}
  same.add(key(e));return e;
}

const homes=require('./home-spots.js').map(([id,y,x,code,town,kind,rooms])=>{
  const office=kind==='officetel',flat=kind==='apt',has=['foreign'],put=(k,p)=>{if(yes(p))has.push(k)};let d;
  if(flat){ // 아파트는 실거래 자료가 없음. 월세는 동네 원룸 가운데 값의 2~2.5배(방 2개), 2.4~3배(방 3개)
    const top=yes(.25)?5:int(12,20);
    d={rent:Math.round(RENT[town].all[0]*(rooms>2?2.4+.6*rnd():2+.5*rnd())),dep:pick([1000,1000,1500,2000,rooms>2?3000:2000]),area:+(rooms>2?int(60,83)+rnd():int(40,58)+rnd()).toFixed(1),top,floor:int(1,top),year:top>5?int(1998,2022):int(1985,1997)};
  }else{
    d={...deal(town,kind,rooms)};
    d.top=office?Math.max(d.floor,int(9,18)):Math.max(d.floor,int(3,5));d.floor||=int(1,d.top); // 단독·다가구 거래에는 층이 없음
  }
  const {rent,dep,area,floor,top,year}=d,fresh=year>=2012;
  put('report',office?.85:.98);put('two',rooms>1?.95:area>=25?.4:area>=20?.12:0);if(!flat)put('women',.04);
  const fee=flat?int(12,rooms>2?25:18):office?pick([7,8,8,9,10,10,10,11,12,13]):pick([0,0,0,3,3,4,5,5,5,5,6,7,7,8,8,9]);
  // 풀옵션 여부를 먼저 정해 네 가지가 같이 있거나 없게 함. 조리기구는 가스레인지인 집도 있어 새 건물일수록 인덕션
  const set=yes(flat?.15:rooms>1?.6:.85);['washer','fridge','aircon'].forEach(k=>put(k,set?1:flat?.3:.45));put('induction',(set?1:.5)*(fresh||office?.85:.45));
  const bed=yes(flat?.05:rooms>1?.2:.45);if(bed)has.push('bed');put('desk',flat?.05:bed?.75:.15);put('closet',set?.8:.4);put('microwave',set&&!flat?.2:.05);
  put('elev',office||flat&&top>5?1:top>4?.6:top>3&&fresh?.35:.05);put('parking',office||flat?.97:fresh?.75:.45);put('cctv',office||flat?.97:fresh?.8:.5);put('lock',office?1:fresh?.85:.4);
  put('pet',.25);if(!flat&&rooms<2)put('loft',office?.12:.02);if(rooms>1)has.push('kitchen');else put('kitchen',area>=22?.45:.1);put('nego',.25);
  // 수도와 인터넷은 관리비에 넣는 집이 많고, 전기와 가스는 쓴 만큼 따로 냄
  const bills=flat?[]:['water','net'].filter(()=>yes(office?.5:fee?.85:.6));if(!flat&&!office&&fee&&yes(.03))bills.splice(0,2,'water','net','gas','elec');
  return {id,y,x,code,town,kind,rent,dep,fee,bills,area,rooms,...(flat&&{bath:area>70?2:1}),floor,top,year,
    from:yes(.55)?'':`2027-0${int(1,3)}-${pick(['05','15','25'])}`,face:pick(['S','S','SE','SW','E','W','NW','N']),stay:pick([...Array(41).fill(12),6,6,6,6,6,3,3,1,1]),
    heat:office?pick(['gas','gas','elec','central']):yes(.95)?'gas':'elec',by:yes(flat?.15:.3)?'owner':'agent',has};
});
// 외국인 비율이 1% 미만인 행정동에는 매물을 두지 않음(화면의 '외국인 비율'과 같은 계산)
homes.forEach(h=>{const[n,k]=FOREIGN[h.code];if(n/(k+n)<.01)throw Error(`매물 ${h.id}: 외국인 비율 1% 미만인 동`)});
// 커뮤니티 예시 후기와 짝지은 매물은 후기에 적힌 집과 같게 고침(review-links.js). 고친 뒤 node make-reviews.js로 확인
require('./review-links.js').forEach(([post,id,{add=[],del=[],...set}])=>{
  const h=homes.find(h=>h.id===id);if(!h)throw Error(`매물 ${id}이 없음(후기 ${post})`);
  Object.assign(h,set);h.top=Math.max(h.top,h.floor);h.has=[...new Set(h.has.filter(k=>!del.includes(k)).concat(add))];
});
// 1개월 계약은 방 1개인 집에만 둠: 방이 2개 이상인 집의 1개월은 가까운 원룸(후기와 짝지은 집은 빼고)과 계약 기간을 바꿈. 개수는 그대로
const paired=new Set(require('./review-links.js').map(l=>l[1]));
homes.filter(h=>h.rooms>1&&h.stay===1).forEach(h=>{const o=homes.filter(o=>o.rooms===1&&o.stay===12&&!paired.has(o.id)).sort((a,b)=>Math.hypot(a.y-h.y,a.x-h.x)-Math.hypot(b.y-h.y,b.x-h.x))[0];[h.stay,o.stay]=[o.stay,h.stay]});
fs.writeFileSync(`${__dirname}/public/data/homes.js`,`// 예시 매물 ${homes.length}개. 모두 make-homes.js가 만든 가짜 데이터이며 실제로 계약할 수 있는 집이 아님
// rent 월세, dep 보증금, fee 관리비(만원). from 입주 가능일(빈칸은 바로). stay 최소 계약 개월.
// kind: house 단독·다가구, villa 빌라, officetel 오피스텔, apt 아파트(월세는 실거래가가 아니라 동네 가운데 값의 2~3배). bath 욕실 수(없으면 1). rooms가 1이고 has에 kitchen이 있으면 1.5룸
window.HOMES=[\n${homes.map(h=>JSON.stringify(h)).join(',\n')}\n];\n`);
console.log(`${homes.length}개`);
