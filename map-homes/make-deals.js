// 집주인·공인중개사의 시세 비교(public/value.js)에 쓰는 실거래 월세를 public/data/deals.js로 만듦: node make-deals.js
// 갱신 계약은 새로 구하는 방의 시세가 아니라서 뺌. 원자료에 주소와 이름이 없고, 화면에는 묶은 값(가운데 값, 건수)만 나옴
const fs=require('fs'),SRC='전월세_실거래_202512-202611.csv',KIND={단독다가구:'house',연립다세대:'villa',오피스텔:'officetel'};
const [head,...L]=fs.readFileSync(`${__dirname}/../data/${SRC}`,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(l=>l.split(','));
const at=n=>{const i=head.indexOf(n);if(i<0)throw new Error(n+' 칸이 없음');return i},C=['주택종류','구','법정동','전월세구분','면적(㎡)','보증금(만원)','월세(만원)','건축년도','계약구분'].map(at),out={};let n=0;
for(const l of L){
  if(l.length!==head.length)throw new Error('칸 수가 다름: '+l);
  const [kind,gu,dong,how,area,dep,rent,year,type]=C.map(i=>l[i]);
  if(how!=='월세'||type==='갱신')continue;
  if(!KIND[kind]||!(+area>0)||!(+rent>0)||!(+dep>=0))throw new Error('값이 이상함: '+l);
  (out[`${gu} ${dong}`]??=[]).push([KIND[kind],Math.round(area*10)/10,+dep,+rent,+year||0]);n++;
}
// 행정동(첨단1동) → 그 동에 드는 법정동. 이름이 같은 법정동이 있으면 화면이 법정동을 먼저 봄
const dong={};for(const l of fs.readFileSync(`${__dirname}/../data/행정동_법정동_연결_20261111.csv`,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1)){const[,,gu,hj,,bj,,gone]=l.split(','),t=`${gu} ${bj}`;if(hj&&!gone&&out[t]&&!dong[hj]?.includes(t))(dong[hj]??=[]).push(t)}
fs.writeFileSync(__dirname+'/public/data/deals.js',`// 광주 월세 실거래 ${n}건(갱신 계약 제외). make-deals.js가 data/${SRC}로 만듦\n// 출처: 국토교통부 실거래가 공개시스템, 2025-12-01~2026-11-30 계약. 법정동: [[종류, 면적㎡(house는 계약면적, 나머지는 전용면적), 보증금, 월세(만원), 지은 해(모르면 0)]]\nwindow.DEALS={\n${Object.keys(out).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(out[k])).join(',\n')}\n};\n// 행정동 → 법정동: 행정안전부(2026-11-11)\nwindow.DEAL_DONG=${JSON.stringify(dong)};\n`);
console.log(`${n}건, ${Object.keys(out).length}개 동`);
