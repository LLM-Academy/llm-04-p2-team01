// 예시 매물(가짜 데이터)을 만듦: node make-homes.js → public/data/homes.js
// 실제 매물, 실제 건물, 실제 중개사무소가 아님. 월세와 보증금은 그 동네 실거래가(data/rent.js) 범위 안에서 무작위로 고르고,
// 투룸은 팀 자료의 40~59㎡ 실거래가 범위(맨 아래 설명). 아파트는 실거래가 자료가 없어 그 동네 40㎡ 이하 월세 가운데 값의 2~3배로 정함. 위치는 사람이 사는 곳에 놓이도록 공공자료의 가게(data/shop.js) 둘레 30~120m로 흩뜨림. 나머지 값은 모두 무작위
const fs=require('fs'),win={};
for(const f of ['dong','universities','rent','place','shop','foreign'])new Function('window',fs.readFileSync(`${__dirname}/public/data/${f}.js`,'utf8'))(win);
const {DONG:D,UNIVERSITIES:U,RENT,PLACE,SHOP,FOREIGN}=win;
let seed=20261228;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=L=>L[Math.floor(rnd()*L.length)],int=(a,b)=>a+Math.floor(rnd()*(b-a+1)),yes=p=>rnd()<p;
const far=(a,b)=>Math.hypot((a[0]-b[0])*111000,(a[1]-b[1])*90750);
const polys=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
const inside=(f,x,y)=>polys(f).some(p=>p.reduce((c,r)=>{for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[d,e]=r[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c},false));
const spots=['편의점','빨래방','마트'].flatMap(k=>SHOP[k]),towns=Object.keys(RENT).filter(n=>PLACE[n]);
const TALK=[['en',.45],['vi',.3],['zh',.25],['uz',.08],['ne',.05],['mn',.05]];
const homes=[];
function add(near,min,max){
  const L=spots.filter(s=>{const d=far(s,near);return d>=min&&d<=max});if(!L.length)return;
  const s=pick(L),a=rnd()*6.283,r=int(30,120),y=+(s[0]+Math.sin(a)*r/111000).toFixed(5),x=+(s[1]+Math.cos(a)*r/90750).toFixed(5);
  const dong=D.features.find(f=>inside(f,x,y));if(!dong)return;
  const town=towns.reduce((a,b)=>far(PLACE[a],[y,x])<far(PLACE[b],[y,x])?a:b);
  const kinds=['house','house','house','villa','officetel','officetel'].filter(k=>RENT[town][k]),kind=pick(kinds.length?kinds:['house']),v=RENT[town][kind]||RENT[town].all;
  const office=kind==='officetel',rent=Math.round(v[3]+(v[4]-v[3])*rnd())+int(-2,2),dep=Math.min(1000,Math.max(50,Math.round(v[1]*pick([.5,1,1,1.5])/50)*50));
  const top=office?int(9,18):int(3,5),floor=!office&&yes(.06)?0:int(office?3:1,top),rooms=yes(office?.08:.18)?2:1;
  const has=[],put=(id,p)=>{if(yes(p))has.push(id)};
  put('foreign',.72);if(has.includes('foreign')){put('passport',.45)}put('report',.88);put('two',rooms>1?.85:.3);put('women',.07);put('split',.18);put('insure',office?.6:.4);
  put('washer',.88);put('fridge',.92);put('aircon',.95);put('induction',.7);put('microwave',.4);put('bed',.5);put('desk',.45);put('closet',.65);
  put('elev',office?1:.3);put('parking',office?.95:.5);put('cctv',office?.95:.6);put('lock',office?1:.65);put('pet',.2);put('loft',office?.25:.04);put('kitchen',rooms>1?.8:.3);put('nego',.3);
  const bills=['water','net','gas','elec'].filter((_,i)=>yes([office?.4:.75,.55,.12,.08][i]));
  if(yes(.08))bills.splice(0,9,'water','net','gas','elec');
  const talk=['ko',...TALK.filter(([,p])=>has.includes('foreign')&&yes(p)).map(t=>t[0])];
  homes.push({id:homes.length+1,y,x,code:dong.properties.code,town,kind,rent,dep,fee:office?int(7,15):yes(.2)?0:int(2,8),bills,area:+(rooms>1?int(30,40)+rnd():int(17,office?31:27)+rnd()).toFixed(1),rooms,floor,top,year:office?int(2004,2024):int(1995,2023),
    from:yes(.45)?'':`2027-0${int(1,3)}-${pick(['05','15','25'])}`,face:pick(['S','S','SE','SW','E','W','NW','N']),stay:pick([1,3,6,6,12,12,12]),heat:office?pick(['gas','central','elec']):pick(['gas','gas','gas','elec']),by:yes(.3)?'owner':'agent',talk,has});
}
U.forEach(u=>{for(let i=0;i<14;i++)add([u.lat,u.lng],100,1100)});
towns.forEach(n=>{for(let i=0;i<2;i++)add(PLACE[n],0,600)});
// 아파트: 앞의 매물이 바뀌지 않도록 맨 뒤에 만듦. 방 2개(40~59㎡)나 3개(60~84㎡). 월세 매물이 드물어 대학마다 1개만, 월세는 동네 가운데 값의 2~2.5배(방 2개), 2.4~3배(방 3개)
function flat(near,min,max){
  const L=spots.filter(s=>{const d=far(s,near);return d>=min&&d<=max});if(!L.length)return;
  const s=pick(L),a=rnd()*6.283,r=int(60,150),y=+(s[0]+Math.sin(a)*r/111000).toFixed(5),x=+(s[1]+Math.cos(a)*r/90750).toFixed(5);
  const dong=D.features.find(f=>inside(f,x,y));if(!dong)return;
  const town=towns.reduce((a,b)=>far(PLACE[a],[y,x])<far(PLACE[b],[y,x])?a:b),rooms=yes(.35)?2:3,area=+(rooms>2?int(60,83)+rnd():int(40,58)+rnd()).toFixed(1);
  const has=['kitchen'],put=(id,p)=>{if(yes(p))has.push(id)};
  put('foreign',.6);if(has.includes('foreign'))put('passport',.35);put('report',.95);put('two',.95);put('split',.1);put('insure',.6);
  put('washer',.35);put('fridge',.35);put('aircon',.65);put('induction',.5);put('microwave',.15);put('bed',.2);put('desk',.15);put('closet',.6);
  const top=yes(.25)?5:int(12,20);put('elev',top>5?1:.2);put('parking',.98);put('cctv',.98);put('lock',.8);put('pet',.25);put('nego',.3);
  const talk=['ko',...TALK.filter(([,p])=>has.includes('foreign')&&yes(p)).map(t=>t[0])];
  homes.push({id:homes.length+1,y,x,code:dong.properties.code,town,kind:'apt',rent:Math.round(RENT[town].all[0]*(rooms>2?2.4+.6*rnd():2+.5*rnd())),dep:pick([1000,1000,1500,2000,rooms>2?3000:2000]),fee:int(12,rooms>2?25:18),bills:yes(.3)?['water']:[],area,rooms,bath:area>70?2:1,floor:int(1,top),top,year:top>5?int(1998,2022):int(1985,1997),
    from:yes(.45)?'':`2027-0${int(1,3)}-${pick(['05','15','25'])}`,face:pick(['S','S','S','SE','SW','E']),stay:pick([6,12,12,12]),heat:pick(['gas','gas','central']),by:yes(.2)?'owner':'agent',talk,has});
}
U.forEach(u=>flat([u.lat,u.lng],200,1500));
// 아파트가 아닌 투룸: 40㎡ 이하 자료로는 원룸보다 싸게 나와, 40~59㎡ 월세 실거래(보증금 1,000만원 이하)로 면적과 월세를 다시 정함
// 같은 동네·같은 종류의 하위 25%~상위 25% 범위. 거래가 5건보다 적으면 광주 전체의 같은 종류. 실거래 자료에 방 개수가 없어 면적으로 어림함
const DEAL={},num=s=>+s.replace(/,/g,'')||0;
fs.readFileSync(`${__dirname}/../data/전월세_실거래_202512-202611.csv`,'utf8').split(/\r?\n/).slice(1).forEach(l=>{
  const c=(l.match(/("[^"]*"|[^,]*)(,|$)/g)||[]).map(s=>s.replace(/,$/,'').replace(/"/g,'')),k={단독다가구:'house',연립다세대:'villa',오피스텔:'officetel'}[c[0]];
  if(k&&num(c[5])>=40&&num(c[5])<60&&num(c[9])>0&&num(c[8])<=1000)[`${c[1]} ${c[2]} ${k}`,k].forEach(q=>(DEAL[q]||=[]).push(num(c[9])));
});
homes.filter(h=>h.rooms===2&&h.kind!=='apt').forEach(h=>{
  const near=DEAL[`${h.town} ${h.kind}`],L=(near?.length>=5?near:DEAL[h.kind]).sort((a,b)=>a-b),at=p=>L[Math.round((L.length-1)*p)];
  h.area=+(int(40,58)+rnd()).toFixed(1);h.rent=Math.round(at(.25)+(at(.75)-at(.25))*rnd());
});
// 등록외국인 비율이 1% 미만인 행정동의 매물은 수요가 없는 것으로 보고 뺌. 비율은 화면의 '외국인 비율'과 같은 계산(data/foreign.js). 번호(id)는 다시 매기지 않음
const all=homes.length;
homes.splice(0,all,...homes.filter(h=>{const[n,k]=FOREIGN[h.code];return n/(k+n)>=.01}));
// 이 서비스는 외국인이 계약할 수 있는 매물만 올리므로 남은 매물은 모두 '외국인 계약 가능'. 앞의 무작위 값이 바뀌지 않게 끝에서 붙임
homes.forEach(h=>{if(!h.has.includes('foreign'))h.has.unshift('foreign')});
// 커뮤니티 예시 후기와 짝지은 매물은 후기에 적힌 집과 같게 고침(review-links.js). 고친 뒤 node make-reviews.js로 확인
require('./review-links.js').forEach(([post,id,{add=[],del=[],...set}])=>{
  const h=homes.find(h=>h.id===id);if(!h)throw Error(`매물 ${id}이 없음(후기 ${post})`);
  Object.assign(h,set);h.has=h.has.filter(k=>!del.includes(k)).concat(add);
  const dong=D.features.find(f=>inside(f,h.x,h.y));if(dong?.properties.code!==h.code)throw Error(`매물 ${id}을 옮긴 곳이 다른 동임`);
});
fs.writeFileSync(`${__dirname}/public/data/homes.js`,`// 예시 매물 ${homes.length}개. 모두 make-homes.js가 만든 가짜 데이터이며 실제로 계약할 수 있는 집이 아님
// rent 월세, dep 보증금, fee 관리비(만원). floor 0은 반지하. from 입주 가능일(빈칸은 바로). stay 최소 계약 개월. talk 상담 언어
// kind: house 단독·다가구, villa 빌라, officetel 오피스텔, apt 아파트(월세는 실거래가가 아니라 동네 가운데 값의 2~3배). bath 욕실 수(없으면 1). rooms가 1이고 has에 kitchen이 있으면 1.5룸
window.HOMES=[\n${homes.map(h=>JSON.stringify(h)).join(',\n')}\n];\n`);
console.log(`${homes.length}개 (비율 1% 미만인 동 ${all-homes.length}개 뺌)`);
