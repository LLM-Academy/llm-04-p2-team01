// 실행: node lang/tool.js   (설치할 것 없음)
// 1. index.html과 chat.js에서 번역할 문구를 모아 lang/ko.json을 새로 씀
// 2. lang/언어코드.json(번역본)을 검사하고, 통과한 언어만 앱이 읽는 lang/언어코드.js와 lang/list.js로 만듦
const fs=require('fs'),path=require('path'),at=f=>path.join(__dirname,f);
const NAME={vi:'Tiếng Việt','zh-Hans':'简体中文',en:'English',uz:'Oʻzbekcha',ne:'नेपाली',mn:'Монгол',ru:'Русский',hi:'हिन्दी',th:'ไทย',tr:'Türkçe'};
const html=fs.readFileSync(at('../index.html'),'utf8'),ko=/[가-힣]/,keys=new Map(),add=(k,where)=>{if(ko.test(k)&&!keys.has(k))keys.set(k,where)};
// 백틱 문장 하나를 읽어 [열쇠, 값들] (안쪽 문장은 collect가 따로 찾음)
function template(s,i){
  let key='',vals=[];
  while(s[i]!=='`'){
    if(i>=s.length)throw Error('백틱이 닫히지 않았습니다: '+key);
    if(s[i]!=='$'||s[i+1]!=='{'){key+=s[i++];continue}
    let from=i+=2,d=1;
    while(d){if(s[i]==='`'){i++;i=template(s,i)[2]}else{if(s[i]==='{')d++;if(s[i]==='}')d--;i++}}
    key+=`{${vals.length}}`;vals.push(s.slice(from,i-1));
  }
  return[key,vals,i+1];
}
const cut=html.indexOf('<body>'),body=html.slice(cut).replace(/<script[\s\S]*?<\/script>/g,'').replace(/<(p|b) data-ko>[\s\S]*?<\/\1>/g,'');
for(const m of body.matchAll(/>([^<>]+)</g))add(m[1].trim(),'화면 글자');
for(const m of body.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g))add(m[1],'화면 낭독기 이름 또는 입력칸 예시');
const code=html.slice(html.lastIndexOf('<script>'))+fs.readFileSync(at('../chat.js'),'utf8');
for(const m of code.matchAll(/\btr`/g)){const[k,v]=template(code,m.index+3);add(k,v.map((x,i)=>`{${i}} = ${x}`).join(' / '))}
for(const m of code.matchAll(/\btr\('([^']+)'\)/g))add(m[1],'버튼·안내 글자');
// 자료 파일에 있는 문구
const window={};for(const f of ['universities','local'])new Function('window',fs.readFileSync(at(`../data/${f}.js`),'utf8'))(window);
['대중교통','도보'].forEach(k=>add(k,'이동 방법. "{0}까지 {1} 약 {2}분"의 {1}'));
const short=new Function('n',html.match(/const short=n=>(.+);/)[1].replace(/^/,'return '));
window.UNIVERSITIES.forEach(u=>add(short(u.name),`대학 짧은 이름. 뜻으로 번역하지 말고 공식 영문 이름(${u.en})을 짧게`));
Object.values(window.LOCAL).flat().forEach(o=>{add(o.why,'식당 소개');add(o.from,'글 출처 이름')});
fs.writeFileSync(at('ko.json'),JSON.stringify(Object.fromEntries(keys),null,1)+'\n');
console.log(`번역할 문구 ${keys.size}개, ${[...keys.keys()].join('').length.toLocaleString()}자 → lang/ko.json`);

const slots=s=>(s.match(/\{\d\}/g)||[]).sort().join(),nums=s=>s.replace(/\{\d\}/g,'').match(/\d+/g)||[],done=[];
const files=fs.readdirSync(__dirname).filter(f=>f.endsWith('.json')&&f!=='ko.json');
for(const f of files){
  const id=f.slice(0,-5),bad=[],warn=[];let T;
  try{T=JSON.parse(fs.readFileSync(at(f),'utf8'))}catch(e){T={};bad.push('JSON 형식이 잘못됐습니다: '+e.message)}
  if(!NAME[id])bad.push(`모르는 언어 코드입니다. 쓸 수 있는 코드: ${Object.keys(NAME).join(', ')}`);
  for(const k of keys.keys()){const t=T[k];
    if(typeof t!=='string'||!t.trim())bad.push('빠짐: '+k);
    else if(slots(t)!==slots(k))bad.push(`{0} 같은 자리가 다름: ${k} → ${t}`);
    else if(/[<>`]|&\w+;/.test(t))bad.push(`쓸 수 없는 글자(< > \` &amp; 등): ${k} → ${t}`);
    else{if(ko.test(t))warn.push(`한국어가 남음: ${k} → ${t}`);if(nums(k).some(n=>!nums(t).includes(n)))warn.push(`숫자가 바뀜: ${k} → ${t}`)}
  }
  Object.keys(T).filter(k=>!keys.has(k)).forEach(k=>warn.push('이제 안 쓰는 문구: '+k));
  console.log(`\n${id}: ${bad.length?`고칠 것 ${bad.length}개. 앱에 넣지 않았습니다.`:'통과'}${warn.length?`, 확인할 것 ${warn.length}개`:''}`);
  bad.forEach(x=>console.log('  [고치기] '+x));warn.forEach(x=>console.log('  [확인] '+x));
  if(bad.length){process.exitCode=1;continue}
  fs.writeFileSync(at(id+'.js'),'window.TEXT='+JSON.stringify(Object.fromEntries([...keys.keys()].map(k=>[k,T[k].trim()])),null,1)+';\n');done.push(id);
}
done.sort((a,b)=>Object.keys(NAME).indexOf(a)-Object.keys(NAME).indexOf(b));
fs.writeFileSync(at('list.js'),'// lang/tool.js가 만듦. 비어 있으면 어느 나라를 골라도 한국어로 나옴\nwindow.LANGS='+JSON.stringify(done.map(id=>[id,NAME[id]]))+';\n');
console.log(`\n앱에 들어간 언어: 한국어${done.map(id=>', '+NAME[id]).join('')}`);
