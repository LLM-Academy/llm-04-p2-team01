// 편의시설과 나라별 외국인 수 자료를 만듦: node make-places.js → public/data/shop.js(공원, 헬스장, 도서관, 스터디카페만 바꿈), public/data/nation.js, public/data/office.js
const fs=require('fs'),dir=__dirname+'/../data/',out=__dirname+'/public/data/',win={};
const read=f=>{const[h,...L]=fs.readFileSync(dir+f,'utf8').replace(/^\ufeff/,'').trim().split(/\r?\n/).map(l=>[...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m=>m[1].replace(/^"|"$/g,'').replace(/""/g,'"')));return L.map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
for(const f of ['shop','dong'])new Function('window',fs.readFileSync(`${out}${f}.js`,'utf8'))(win);
const at=(r,n)=>[+(+r['위도']).toFixed(5),+(+r['경도']).toFixed(5),n],uniq=L=>[...new Map(L.map(p=>[p.slice(0,3).join(),p])).values()];
const store=read('생활업종_상가_202609.csv'),kind=n=>uniq(store.filter(r=>r['업종']===n).map(r=>at(r,r['상호'])));
const edge='가장자리(위도 경도; OpenStreetMap)';
// 공원 이름에 '공원'이 없으면 붙임(예: 쌍암 → 쌍암공원). 가장자리가 있으면 네 번째 칸에 넣어 가장 가까운 끝까지 잼
Object.assign(win.SHOP,{
  공원:uniq(read('도시공원_202608.csv').map(r=>{const p=at(r,/공원|쉼터|광장|놀이터/.test(r['이름'])?r['이름']:r['이름']+'공원');if(r[edge])p.push(r[edge].split(';').map(e=>e.split(' ').map(Number)));return p})),
  헬스장:kind('헬스장'),
  도서관:uniq(read('공공도서관_202611.csv').map(r=>at(r,r['이름']))),
  스터디카페:kind('독서실/스터디 카페')
});
const head=`// 광주 전체 편의시설 [위도, 경도, 이름, 가장자리(큰 공원만)]. data/ 폴더의 공공자료에서 뽑음
// 마트, 편의점, 빨래방, 약국, 헬스장, 스터디카페(독서실 포함): 소상공인시장진흥공단 상가 정보(2026년 9월, https://www.data.go.kr/data/15083033/fileData.do)
// 공원: 전국도시공원정보표준데이터(https://www.data.go.kr/data/15012890/standard.do), 가장자리와 은행: © OpenStreetMap 기여자(ODbL, https://www.openstreetmap.org/copyright)
// 도서관: 전국도서관표준데이터의 공공도서관(https://www.data.go.kr/data/15013109/standard.do)
`;
fs.writeFileSync(out+'shop.js',head+'window.SHOP={\n'+Object.entries(win.SHOP).map(([k,L])=>`${JSON.stringify(k)}:${JSON.stringify(L)}`).join(',\n')+'\n};\n');
// 나라별 등록외국인. 중국은 한국계중국인을 뺀 수. 동별 자료는 광산구에만 있음. 10명보다 적은 동은 넣지 않음
const NAT={VN:'베트남',CN:'중국',UZ:'우즈베키스탄',NP:'네팔',MN:'몽골',KH:'캄보디아',KZ:'카자흐스탄',PH:'필리핀',ID:'인도네시아'};
const rows=read('등록외국인_광산구_동별_국적별_20260722.csv'),gus=read('등록외국인_구별_국적별_202609.csv').filter(r=>r['성별']==='총계'&&/구$/.test(r['시군구']));
const N=Object.fromEntries(Object.entries(NAT).map(([id,n])=>[id,{dong:rows.map(r=>[r['행정동'],+r[n]||0]).filter(d=>d[1]>=10).sort((a,b)=>b[1]-a[1]),gu:gus.map(r=>[r['시군구'],+r[n]||0]).sort((a,b)=>b[1]-a[1])}]));
fs.writeFileSync(out+'nation.js',`// 나라별 등록외국인 수. 유학생만이 아니라 전체. 중국에는 한국계중국인이 들어 있지 않음
// dong: 광산구 행정동(2026-07-22, https://www.data.go.kr/data/15050551/fileData.do), 10명 이상인 동만. 다른 구는 동별 국적 자료가 공개되지 않음
// gu: 구 전체(법무부, 2026-09-30, https://www.immigration.go.kr/bbs/immigration/227/611546/artclView.do)
window.NATION={\n${Object.entries(N).map(([k,v])=>`${k}:${JSON.stringify(v)}`).join(',\n')}\n};\n`);
// 구청·행정복지센터와 외국인 지원기관
const office=read('공공기관_20261231.csv').map(r=>({kind:r['종류']==='외국인 지원기관'?'help':'office',name:r['이름'],y:+r['위도'],x:+r['경도'],addr:'광주 '+r['주소'],tel:r['전화번호'],...(r['하는 일']&&{note:r['하는 일']}),...(r['홈페이지']&&{site:r['홈페이지']})}));
const pick=k=>office.filter(o=>o.kind===k).map(({kind,...o})=>'  '+JSON.stringify(o)).join(',\n');
fs.writeFileSync(out+'office.js',`// 구청·행정복지센터(office)와 외국인 지원기관(help). make-places.js가 data/공공기관_20261231.csv로 만듦
// 주소와 전화: 광주시 주민센터 현황(2025-07-29, https://www.data.go.kr/data/3082663/fileData.do), 광주시·광산구 공공데이터, 법무부. 위치: © OpenStreetMap 기여자(ODbL), 일부는 주소를 보고 직접 표시
window.OFFICE={\noffice:[\n${pick('office')}\n],\nhelp:[\n${pick('help')}\n]};\n`);
console.log(Object.entries(win.SHOP).map(([k,L])=>`${k} ${L.length}`).join(', '));
