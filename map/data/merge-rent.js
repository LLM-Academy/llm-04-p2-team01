// 실행: node data/merge-rent.js 전월세_실거래.csv   (map 폴더에서, 설치할 것 없음)
// 단독·다가구와 연립·다세대를 small 하나로 합쳐 rent.js에 씀. 원본 CSV는 main 브랜치의 data 폴더에 있음
const fs=require('fs'),path=require('path'),file=path.join(__dirname,'rent.js');
const rows=fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(l=>l.split(',')),head=rows.shift();
const col=n=>{const i=head.indexOf(n);if(i<0)throw Error('열이 없습니다: '+n);return i};
const [TYPE,GU,DONG,HOW,AREA,DEP,FEE]=['주택종류','구','법정동','전월세구분','면적(㎡)','보증금(만원)','월세(만원)'].map(col);
const deals={};
for(const r of rows)if(r[TYPE]!=='오피스텔'&&r[HOW]==='월세'&&+r[AREA]<=40)(deals[r[GU]+' '+r[DONG]]??=[]).push([+r[FEE],+r[DEP]]);
const at=(list,p)=>{const a=[...list].sort((x,y)=>x-y),i=(a.length-1)*p,f=Math.floor(i);return Math.round(a[f]+((a[f+1]??a[f])-a[f])*(i-f))};
const src=fs.readFileSync(file,'utf8').replace(/\r/g,''),window={};new Function('window',src)(window);
const lines=Object.entries(window.RENT).map(([n,{house,villa,small,...rest}])=>{
  const d=deals[n]||[],fee=d.map(x=>x[0]),dep=d.map(x=>x[1]);
  if(d.length>=5)rest.small=[at(fee,.5),at(dep,.5),d.length,at(fee,.25),at(fee,.75)];
  return JSON.stringify(n)+':'+JSON.stringify(rest);
});
const note='// small(원룸·빌라)은 단독·다가구와 연립·다세대를 합친 값: 2025.12~2026.11 계약, merge-rent.js로 계산\n';
const top=src.slice(0,src.indexOf('window.RENT=')).replace(note,'').replace('(단독·다가구 house, 연립·다세대 villa, 오피스텔 officetel)','(단독·다가구, 연립·다세대, 오피스텔 officetel)');
fs.writeFileSync(file,top+note+'window.RENT={\n'+lines.join(',\n')+'\n};\n');
console.log(`동네 ${lines.length}곳, small ${lines.filter(l=>l.includes('"small"')).length}곳`);
