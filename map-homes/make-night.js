// 매물마다 걸어서 5분 안의 밤길 시설 수를 셈: node make-night.js → public/data/night.js. 매물(homes.js)이 바뀌면 다시 실행
// 자료는 main 브랜치의 data/시설물_통합_20261218.csv(5.6MB). 이 브랜치에 없으면 받아서 ../data/에 두고 실행하거나 파일 위치를 적음: node make-night.js 파일
const fs=require('fs'),win={},file=process.argv[2]||__dirname+'/../data/시설물_통합_20261218.csv';
new Function('window',fs.readFileSync(__dirname+'/public/data/homes.js','utf8'))(win);
const cells=l=>[...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m=>m[1].replace(/^"|"$/g,'').replace(/""/g,'"'));
const[h,...L]=fs.readFileSync(file,'utf8').replace(/^\ufeff/,'').trim().split(/\r?\n/).map(cells),at=k=>h.indexOf(k),K=at('시설종류'),Y=at('위도'),X=at('경도');
if(K<0||Y<0||X<0)throw new Error('시설물 파일의 칸 이름이 다릅니다.');
// 거리 재는 방법과 5분 기준은 room.js의 gap, NEAR와 같음(직선 260m)
const NEAR=260,gap=(o,r)=>Math.hypot((+r[Y]-o.y)*111000,(+r[X]-o.x)*90750),kinds={보안등:0,가로등:0,CCTV:1,비상벨:2};
const out=win.HOMES.map(o=>{const n=[0,0,0];let police=Infinity;for(const r of L){if(!r[Y]||!r[X])continue;const d=gap(o,r);if(r[K]==='경찰시설')police=Math.min(police,d);else if(d<=NEAR&&r[K] in kinds)n[kinds[r[K]]]++}return[o.id,[...n,Math.round(police)]]});
fs.writeFileSync(__dirname+'/public/data/night.js',`// 매물마다 걸어서 5분(직선 260m) 안의 밤길 시설. make-night.js가 만듦
// 매물 번호: [보안등과 가로등 개수, CCTV 곳, 비상벨 개수, 가장 가까운 경찰시설까지 직선거리(m)]
// 공공데이터포털 자료를 합친 data/시설물_통합_20261218.csv에서 셈. 기준일은 자료마다 다름(2023~2026년). 많다고 더 안전하다는 뜻은 아님
window.NIGHT={\n${out.map(([id,v])=>`${id}:${JSON.stringify(v)}`).join(',\n')}\n};\n`);
const mid=i=>out.map(o=>o[1][i]).sort((a,b)=>a-b)[out.length>>1];
console.log(`매물 ${out.length}개. 가운데 값: 보안등·가로등 ${mid(0)}개, CCTV ${mid(1)}곳, 비상벨 ${mid(2)}개, 경찰시설 ${mid(3)}m`);
