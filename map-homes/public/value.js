// 집주인·공인중개사로 로그인했을 때의 검색(README '집주인·공인중개사의 검색'). 방을 찾는 대신 내 매물이나 적은 조건을 실거래 월세와 견줌
// 견주는 것은 둘: 국토교통부 실거래를 묶은 값(data/deals.js), 이 사이트에 나와 있는 비슷한 매물(HOMES)
// 다른 사람의 매물은 동네, 크기, 돈, 갖춘 것만 보여 줌. 지번, 집주인·중개사 정보, 그 매물로 가는 단추는 넣지 않고, 얼마를 받으라고 권하지 않음
// AI를 부르지 않음. 숫자는 모두 여기서 셈하고, 적은 말은 챗봇의 낱말 읽기(parse)로 읽음
'use strict'; // 여기 함수 이름이 다른 파일의 것과 섞이지 않게
{
const LEAST=10,NAME={house:'단독·다가구',villa:'빌라',officetel:'오피스텔',apt:'아파트'},SRC='국토교통부 실거래가 기준 · 관리비 제외';
const at=(L,p)=>{const i=(L.length-1)*p,a=Math.floor(i);return L[a]+((L[a+1]??L[a])-L[a])*(i-a)},sorted=(L,i)=>L.map(d=>d[i]).filter(Boolean).sort((a,b)=>a-b);
const mid=(L,i)=>Math.round(at(sorted(L,i),.5)),man=v=>won(Math.round(v)),span=L=>{const S=sorted(L,3),a=Math.round(at(S,.25)),b=Math.round(at(S,.75));return a===b?won(a):won(a,b)};
// 실거래 자료는 이 화면에서만 쓰므로 필요할 때 한 번 읽음
let job=null;const deals=()=>window.DEALS?Promise.resolve():job??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='data/deals.js';s.onload=ok;s.onerror=()=>{job=null;s.remove();no(new Error('실거래 자료를 읽지 못함'))};document.head.append(s)});
// 적은 동네에 드는 법정동. 행정동 이름(첨단1동)은 그 동에 드는 법정동 모두로 봄(DEAL_DONG)
const townsOf=p=>{const L=Object.keys(DEALS).filter(t=>t===p||t.split(' ').includes(p));return L.length?L:(DEAL_DONG[p]||[]).filter(t=>DEALS[t])};
const pull=T=>T.flatMap(t=>DEALS[t]||[]);
// 보증금이 비슷한 계약: 절반에서 두 배까지. 보증금이 다르면 월세도 달라 견줄 수 없음
const nearDep=d=>x=>d<100?x[2]<=100:x[2]>=d/2&&x[2]<=d*2;
const NOW=new Date().getFullYear(),around=v=>v?[v-5,Math.min(NOW,v+5)]:undefined,inYear=(y,v)=>v>=y[0]&&v<=y[1],yearWord=y=>y[1]>=NOW?`${y[0]}년 이후`:`${y[0]}~${y[1]}년`;
// 견줄 계약을 고름. 같은 동네, 같은 종류, 비슷한 때 지은 집부터 보고 10건이 안 되면 지은 해, 종류, 구 순서로 넓힘. 보증금과 크기는 늘 맞춤
// y: 지은 해의 [처음, 끝]. 새 건물은 월세가 높아 오래된 집과 섞으면 비싸 보이기 때문에 맞춤. 구로 넓히기 전에 지은 해를 먼저 놓음
function alike({towns,gu,kind,lo,hi,dep,y}){
  if(kind==='apt')return null;
  const base=x=>x[1]>=lo&&x[1]<=hi&&(dep===undefined||nearDep(dep)(x)),same=x=>!kind||x[0]===kind,wide=gu?Object.keys(DEALS).filter(t=>t.startsWith(gu+' ')):[];
  for(const[T,any,where,age]of[[towns,0,'',1],[towns,0,''],[towns,1,'',1],[towns,1,''],[wide,0,gu,1],[wide,0,gu],[wide,1,gu,1],[wide,1,gu]]){
    if(any&&!kind||age&&!y)continue;const L=pull(T).filter(x=>base(x)&&(any||same(x))&&(!age||inYear(y,x[4])));
    if(L.length>=LEAST)return{L,where,any:!!any,age:!!age};
  }
  return null;
}
// 월세가 묶음의 어디쯤인지. 싼 쪽 4분의 1에 들면 싼 편, 비싼 쪽 4분의 1에 들면 비싼 편
function place(L,rent){const S=sorted(L,3),m=Math.round(at(S,.5)),d=Math.round(rent-m),k=d<0&&rent<=at(S,.25)?'low':d>0&&rent>=at(S,.75)?'high':'mid',up=Math.round(S.filter(v=>v>rent).length/S.length*100);
  return{k,m,d,up,word:{low:'싼 편',mid:'비슷한 수준',high:'비싼 편'}[k]}}
const gapWord=d=>d?`${man(Math.abs(d))} ${d<0?'낮습니다':'높습니다'}`:'같습니다';
const uses=(R,name,c)=>`${R.where?R.where+' 전체':name} · ${R.any||!c.kind?'단독·다가구, 빌라, 오피스텔':NAME[c.kind]}${c.lo||c.hi<Infinity?` · ${c.lo?Math.round(c.lo)+(c.hi<Infinity?'~':'㎡ 이상'):''}${c.hi<Infinity?Math.round(c.hi)+'㎡'+(c.lo?'':' 이하'):''}`:''}${c.dep!==undefined?` · 보증금 ${c.dep<100?'100만원 이하':won(c.dep/2,c.dep*2)}`:''}${c.y?R.age?` · ${yearWord(c.y)}에 지은 집`:' · 지은 해는 못 맞춤':''} · 계약 ${R.L.length}건`;
// ---- 내 매물 ----
// 내 계정으로 올린 거래 중인 매물(fit/fit.js의 myListings). 다른 사람의 매물은 데이터베이스가 주지 않음
let mine=null,bad=false,ask=0;
async function load(){
  const id=++ask,by=myId();if(!broker||!by&&!window.TRY)return;
  try{const w=window.TRY||await inAuth();for(let i=0;i<150&&!w.knows(by);i++)await new Promise(r=>setTimeout(r,100)); // 로그인은 됐어도 계정 확인이 늦을 수 있음
    const L=await w.myListings(by);if(id!==ask||by!==myId())return;mine=L.map(o=>({...o,year:o.built?+String(o.built).slice(0,4):0}));bad=false;await deals()}
  catch(e){if(id!==ask)return;console.error(e);bad=true}
  window.valueHome();if(window.asking?.()&&ans.kind==='value')refresh();
}
const nameOf=o=>`${o.addr} ${NAME[o.kind]&&o.kind!=='house'?NAME[o.kind]:nameIn(FORMS,formOf(o))}${o.floor?` ${o.floor}층`:' 반지하'}`,moneyOf=o=>`월세 ${won(o.rent)} · 보증금 ${won(o.dep)} · ${o.area}㎡`;
const caseOf=o=>({towns:[o.town],gu:o.town.split(' ')[0],kind:o.kind,lo:o.area*.7,hi:o.area*1.3,dep:o.dep,y:around(o.year)});
const short1=o=>{const R=window.DEALS&&alike(caseOf(o));if(!R)return'';const p=place(R.L,+o.rent);return `실거래 가운데 값${p.d?'보다':'과'} ${gapWord(p.d)}`};
// 유학생이 검색에서 거르는 조건으로 본 좋은 점과 아쉬운 점. 숫자는 실거래 묶음과 우리 시설 자료에서만
function points(o,R){
  const any=alike({...caseOf(o),y:undefined}),good=[],weak=[],put=(ok,s)=>(ok?good:weak).push(s);
  if(R){
    const same=pull(R.where?Object.keys(DEALS).filter(t=>t.startsWith(R.where+' ')):[o.town]).filter(x=>(R.any||!o.kind||x[0]===o.kind)&&Math.abs(x[3]-o.rent)<=3&&nearDep(o.dep)(x));
    if(same.length>=LEAST){const m=mid(same,1);if(Math.abs(o.area-m)>=3)put(o.area>m,`비슷한 월세의 계약은 가운데 값이 ${m}㎡인데 이 방은 ${o.area}㎡로 ${o.area>m?'넓습니다':'좁습니다'}.`)}
    const Y=(any||R).L.filter(x=>x[4]);if(o.year&&NOW-o.year<=5)good.push(`${o.year}년에 지어 '신축'(5년 이내) 검색에 나옵니다.`);else if(o.year&&Y.length>=LEAST){const m=mid(Y,4);if(Math.abs(o.year-m)>=5)put(o.year>m,`${o.year}년에 지어 비슷한 계약(가운데 값 ${m}년)보다 ${o.year>m?'새':'오래된'} 건물입니다.`)}
  }
  const S=U.map(u=>[u,Math.ceil(gap(o,u.lat,u.lng)*1.3/67)]).sort((a,b)=>a[1]-b[1])[0];
  if(S[1]<=20)good.push(`${S[0].name}까지 걸어서 약 ${S[1]}분입니다 (외국인 유학생 ${S[0].students.toLocaleString()}명).`);
  const N=Object.keys(SHOPS).filter(k=>yes(k,o)).map(k=>SHOPS[k]);if(N.length>2)good.push(`걸어서 5분 안에 ${N.slice(0,5).join(', ')}이 있습니다.`.replace(/([가-힣])이 있습니다/,(s,c)=>(c.charCodeAt(0)-44032)%28?s:c+'가 있습니다'));
  const need=['fridge','washer','aircon','induction','bed','desk'].filter(k=>!o.has.includes(k));
  if(!need.length)good.push("가구·가전이 모두 있어 '풀옵션' 검색에 나옵니다.");else weak.push(`'풀옵션' 검색에 나오지 않습니다. 없는 것: ${need.map(k=>YES[k][0]).join(', ')}`);
  const sec=SECURE.filter(k=>o.has.includes(k));if(sec.length)good.push(`${sec.map(k=>YES[k][0]).join(', ')}${sec.at(-1)==='lock'?'이':'가'} 있어 '치안이 좋은 집' 검색에 나옵니다.`);else weak.push("공동현관 잠금이나 CCTV가 없어 '치안이 좋은 집' 검색에 나오지 않습니다.");
  if(!o.stay);else if(o.stay>6)weak.push(`최소 ${o.stay}개월이라 한 학기(6개월)만 살 방을 찾는 유학생에게는 나오지 않습니다.`);else good.push(`${o.stay}개월부터 계약할 수 있어 한 학기만 살 유학생에게도 나옵니다.`);
  return{good,weak};
}
const list=(t,L)=>{if(!L.length)return[];const u=el('ul','dots');u.append(...L.map(s=>el('li','',s)));return[el('h3','',t),u]};
function verdict(R,rent,name,c){
  const p=place(R.L,rent),b=el('p','big');b.append(`비슷한 실거래의 가운데 값(${man(p.m)})보다 `,el('b',p.k,gapWord(p.d).replace('같습니다','차이가 없습니다')));if(!p.d)b.firstChild.data=`비슷한 실거래의 가운데 값(${man(p.m)})과 `;
  return[b,el('p','',`${p.word}입니다. 비슷한 계약의 절반이 월세 ${span(R.L)}이고, ${p.up}%가 이 월세보다 비쌌습니다.`),el('p','dim',`견준 계약: ${uses(R,name,c)}`)];
}
function oneHome(B,was,set){
  const o=tried(was,set),c=caseOf(o),R=alike(c),{good,weak}=points(o,R),diff=[['월세','rent'],['보증금','dep']].filter(([,k])=>o[k]!==+was[k]);
  if(diff.length)B.append(el('p','note1',`${diff.map(([n,k])=>`${n} ${won(o[k])}`).join(', ')}으로 바꿨을 때입니다. 지금은 ${diff.map(([n,k])=>`${n} ${won(+was[k])}`).join(', ')}입니다.`));
  B.append(el('p','',moneyOf(o)+` · ${o.fee>0?'관리비 '+won(+o.fee):'관리비 없음'}`));
  if(R)B.append(...verdict(R,+o.rent,o.town,c));else B.append(el('p','note1',o.kind==='apt'?'아파트 월세는 실거래 자료에 없어서 견주지 못했습니다.':`크기와 보증금이 비슷한 실거래가 ${LEAST}건이 안 되어 월세는 견주지 못했습니다.`));
  B.append(...list('경쟁력이 있는 점',good),...list('아쉬운 점',weak));
  rivalBox(B,rivals({...c,y:undefined,form:[formOf(o)],small:o.kind?kindOf(o):undefined}),o.town,o);
}
// ---- 이 사이트에 나와 있는 비슷한 매물 ----
// 같은 동네, 같은 방 구조, 비슷한 크기. 3개가 안 되면 구로 넓힘. 내 매물은 뺌
function rivals({towns,gu,form,small,lo,hi,y}){
  const own=new Set((mine||[]).map(o=>1e5+o.id)),fit=o=>!own.has(o.id)&&(!form||form.includes(formOf(o)))&&(small===undefined||(kindOf(o)===small))&&o.area>=lo&&o.area<=hi&&(!y||inYear(y,o.year));
  for(const[where,ok]of[['',o=>towns.includes(o.town)],[gu,o=>o.town.startsWith(gu+' ')]]){const L=HOMES.filter(o=>ok(o)&&fit(o));if(L.length>2)return{L,where}}
  return null;
}
const HAVE=['fridge','washer','aircon','induction','bed','desk','closet','microwave','elev','parking','cctv','lock','pet','kitchen'];
function rivalBox(B,R,name,me){
  if(!R&&!me.has)return;
  B.append(el('h3','','이 사이트의 비슷한 매물'));
  if(!R)return B.append(el('p','','비슷한 매물이 3개가 안 되어 견주지 못했습니다.'));
  const all=R.L.map(cost).sort((a,b)=>a-b),mid2=Math.round(at(all,.5)),fake=R.L.filter(o=>!o.real).length,c=me&&+me.rent+ +(me.fee||0);
  B.append(el('p','',`${R.where?R.where+' 전체':name}에 ${R.L.length}개 있습니다. 월세+관리비 가운데 값은 ${man(mid2)}입니다.`+(me?.has?` 내 매물은 ${man(c)}${R.L.some(o=>cost(o)<c)?`이고, 이보다 싼 매물이 ${all.filter(v=>v<c).length}개 있습니다`:'으로 가장 쌉니다'}.`:'')));
  if(me?.has){
    const rate=k=>R.L.filter(o=>o.has.includes(k)).length/R.L.length,pct=k=>`${YES[k][0]}(${Math.round(rate(k)*100)}%)`;
    const plus=HAVE.filter(k=>me.has.includes(k)&&rate(k)<=.5).sort((a,b)=>rate(a)-rate(b)).slice(0,4),less=HAVE.filter(k=>!me.has.includes(k)&&rate(k)>=.6).sort((a,b)=>rate(b)-rate(a)).slice(0,4);
    if(plus.length)B.append(el('p','',`드문데 내 방에는 있는 것: ${plus.map(pct).join(', ')}`));
    if(less.length)B.append(el('p','',`흔한데 내 방에는 없는 것: ${less.map(pct).join(', ')}`));
    if(plus.length||less.length)B.append(el('p','dim','괄호는 비슷한 매물이 갖춘 비율입니다.'));
  }
  // 조건이 가장 가까운 5개를 싼 순서로
  const near=me?.rent?o=>Math.abs(o.rent-me.rent)/5+(me.dep===undefined?0:Math.abs(o.dep-me.dep)/200)+(me.area?Math.abs(o.area-me.area)/5:0)+(me.year?Math.abs(o.year-me.year)/5:0):o=>Math.abs(cost(o)-mid2),u=el('ul');
  u.append(...[...R.L].sort((a,b)=>near(a)-near(b)||a.id-b.id).slice(0,5).sort((a,b)=>cost(a)-cost(b)).map(o=>{const l=el('li'),n=['full','elev','parking','pet'].filter(k=>yes(k,o)).map(k=>YES[k][0]);l.append(el('b','',`${o.town} ${nameIn(FORMS,formOf(o))}${o.real?'':' (예시)'}`),el('span','',`월세 ${won(+o.rent)} · ${o.fee>0?'관리비 '+won(+o.fee):'관리비 없음'} · 보증금 ${won(o.dep)}`),el('small','',[`${o.area}㎡`,o.floor?`${o.floor}층`:'반지하',o.year&&`${o.year}년`,...n].filter(Boolean).join(' · ')));return l}));
  B.append(u);if(fake)B.append(el('p','dim',`${fake===R.L.length?'모두':`이 가운데 ${fake}개는`} 지어낸 예시 매물이라 실제 시세가 아닙니다.`));
}
function homesList(L,set){const u=el('ul','myval');u.append(...L.map(o=>{const l=el('li'),b=el('button');b.type='button';b.append(el('b','',nameOf(o)),el('span','',moneyOf(o)),el('small','',short1(o)||'견줄 실거래가 모자랍니다'));b.onclick=()=>open1({q:nameOf(o),kind:'value',home:o.id,...(set&&{set})});l.append(b);return l}));return u}
// ---- 적은 말 ----
// 돌려주는 값: {mine, set} 내 매물 모두(set은 바꿔 볼 월세·보증금), {towns, ...} 견줄 조건, null 견줄 수 없는 말
const MARKET=/시세|수준|경쟁|비교|어때|어떤|비싸|비싼|싸|싼|저렴|평균|적당|적정|분석|월세|가격/;
// 동네 없이 견줘 달라는 말(근처 다른 원룸이랑 비교해줘, 주변 시세 어때)은 내 매물 이야기로 봄
const AROUND=/(?:매물|방|집|룸|오피스텔|월세|주변|근처).*(?:비교|견줘|견주)|(?:주변|근처|동네|이웃).*시세|^\s*시세/;
// 내 매물의 월세나 보증금을 바꿔 보는 말: 월세 40으로 올리면(그 값), 월세 5만원 올리면(더하고 뺌)
function change(t,r){
  const set={};
  for(const m of t.matchAll(/(월세|보증금)?\s*(?:를|을|은|는)?\s*(\d+)\s*(만\s*원?)?\s*(으로|로|까지|에)?\s*(?:정도|쯤)?\s*(?:더\s*)?(올리|올려|올릴|높이|높여|내리|내려|내릴|낮추|낮춰|낮출|깎|받|하면|바꾸|바꿔)/g))
    set[m[1]==='보증금'?'dep':'rent']=m[4]||/받|하면|바/.test(m[5])?{to:+m[2]}:{by:/올|높/.test(m[5])?+m[2]:-m[2]};
  if(!set.rent&&!set.dep&&/(?:내|제|우리)\s*(?:매물|방|집|건물)/.test(t)){if(r.fee>0&&r.fee<Infinity)set.rent={to:r.fee};if(r.dep>=0&&r.dep<Infinity)set.dep={to:r.dep}}
  return set.rent||set.dep?set:null;
}
const tried=(o,set)=>{const f=(k,least)=>set?.[k]?Math.max(least,set[k].to??+o[k]+set[k].by):+o[k];return{...o,rent:f('rent',1),dep:f('dep',0)}};
function read(text){
  const t=plain(text),r=parse(text),d0=t.match(/보증금\s*(\d+)(?![\d.]|\s*[천억~-])/);if(d0&&!(r.dep>=0&&r.dep<Infinity))r.dep=+d0[1]; // '보증금 500'처럼 만원을 빼고 적은 말
  const m=t.match(/(\d+(?:\.\d+)?)\s*(㎡|m2|m²|제곱\s*미터|제곱|평)/),area=m?+m[1]*(m[2]==='평'?3.3058:1):0,f=r.forms&&[...r.forms];
  const where=r.set.get('place')||(r.uni&&r.uni.dong);
  if(!where){const set=change(t,r);return set||/(?:내|제|우리|올린)\s*(?:매물|방|집|건물)/.test(t)&&(MARKET.test(t)||t.trim().length<8)||AROUND.test(t)&&!/전세/.test(t)?{mine:true,set}:null}
  if(isAsk(text)&&!MARKET.test(t))return null;
  const towns=townsOf(where),kind=/오피스텔/.test(t)?'officetel':/아파트/.test(t)?'apt':/빌라|연립|다세대/.test(t)?'villa':/단독|다가구|주택/.test(t)?'house':'';
  const[lo,hi]=area?[area*.7,area*1.3]:f?.includes('3')&&!f.includes('2')?[60,Infinity]:f?.includes('2')?[40,60]:[0,40];
  const n=v=>v>=0&&v<Infinity?v:undefined,name=towns.length===1?towns[0]:where;
  const b=t.match(/((?:19|20)\d\d)\s*년?\s*(?:식|에\s*(?:지은|지어진|준공)|\s*(?:지은|준공|건물|신축))/),y=b?around(+b[1]):r.set.has('age')?[NOW-r.set.get('age'),NOW]:undefined;
  return{y,towns,name,gu:towns[0]?.split(' ')[0],kind,lo,hi,dep:n(r.dep),rent:n(r.fee)||undefined,size:!!area,forms:!!f,f};
}
function asked1(B,c){
  if(!c.towns.length)return B.append(el('p','','이 동네는 최근 1년 월세 실거래가 자료에 없습니다.'));
  if(c.kind==='apt')B.append(el('p','','아파트 월세는 실거래 자료에 없어서 견주지 못합니다.'));
  else if(c.rent){
    const R=alike(c);if(R){B.append(...verdict(R,c.rent,c.name,c));const more=[c.dep===undefined&&'보증금',!c.y&&'지은 해'].filter(Boolean);if(more.length)B.append(el('p','dim',`${more.join('과 ')}도 적으면 비슷한 계약끼리 견줍니다.`))}
    else B.append(el('p','',`크기와 보증금이 비슷한 실거래가 ${LEAST}건이 안 되어 견주지 못했습니다.`));
  }else{
    const L=pull(c.towns).filter(x=>x[1]>=c.lo&&x[1]<=c.hi&&(c.dep===undefined||nearDep(c.dep)(x))&&(!c.y||inYear(c.y,x[4]))),K=(c.kind?[c.kind]:['house','villa','officetel']).map(k=>[k,L.filter(x=>x[0]===k)]).filter(([,l])=>l.length>=LEAST),u=el('ul');
    if(!K.length)B.append(el('p','',`이 조건의 실거래가 ${LEAST}건이 안 되어 보여 드리지 못합니다.`));
    else B.append(el('p','',`${c.name}${c.y?`, ${yearWord(c.y)}에 지은 집`:''} 월세입니다. 가운데 값과, 계약의 절반이 드는 범위를 적었습니다.`));
    u.append(...K.map(([k,l])=>{const i=el('li');i.append(el('b','',NAME[k]),el('span','',`월세 ${man(mid(l,3))} (${span(l)})`),el('small','',`보증금 가운데 값 ${man(at(l.map(x=>x[2]).sort((a,b)=>a-b),.5))} · ${l.length}건`));return i}));if(K.length)B.append(u);
    if(K.length)B.append(el('p','dim',c.lo||c.hi<Infinity?`면적 ${c.hi===Infinity?Math.round(c.lo)+'㎡ 이상':(c.lo?Math.round(c.lo)+'~':'')+Math.round(c.hi)+'㎡'+(c.lo?'':' 이하')} 계약만 셌습니다.`:''));
  }
  if(!c.size&&c.forms)B.append(el('p','dim','방 개수는 실거래 자료에 없어서 면적으로 골랐습니다.'));
  rivalBox(B,rivals({...c,...(c.size?{}:{lo:0,hi:c.forms?Infinity:c.hi}),form:c.f,small:c.kind?kindOf(c):undefined}),c.name,{rent:c.rent,dep:c.dep});
}
// 읽지 못했을 때의 안내와 다시 시도 단추
const again=()=>{const b=el('button','retry','다시 시도');b.type='button';b.onclick=()=>{bad=false;load();window.valueHome();if(window.asking?.()&&ans.kind==='value')refresh()};return[el('p','wait1 bad','인터넷 연결을 확인해 주세요.'),b]};
// ansBox(ask.js)가 부름
window.valueBox=a=>{
  const B=el('article','ans value');B.append(el('h2','',a.q));
  if(!window.DEALS){B.append(...(bad?again():[el('p','wait1','실거래 자료를 읽는 중입니다…')]));if(!bad)deals().then(()=>refresh(),()=>{bad=true;refresh()});return B}
  const c=a.home?{home:a.home}:read(a.q);
  if(a.home||c?.mine){
    if(!mine){B.append(...(bad?again():[el('p','wait1','내 매물을 읽는 중입니다…')]));return B}
    const o=a.home?mine.find(o=>o.id===a.home):mine.length===1&&mine[0];
    if(o)oneHome(B,o,a.home?a.set:c.set);else if(a.home)B.append(el('p','','이 매물은 거래가 끝났거나 지워졌습니다.'));else if(mine.length){if(c.set)B.append(el('p','','바꿔 볼 매물을 골라 주세요.'));B.append(homesList(mine,c.set))}else{B.append(el('p','','거래 중인 내 매물이 없습니다.'));return B}
  }else if(c)asked1(B,c);
  else{B.append(el('p','',"동네와 조건을 함께 적어 주세요. 예: 용봉동 원룸 월세 35만원, 보증금 300만원"));return B}
  B.append(el('p','dim',SRC));return B;
};
function open1(a){turn++;session=told=note='';missed=[];turns=[];query='';reading=window.wide=window.sought=false;asked=true;open=null;want.value='';baseline();if(location.hash!=='#list')location.hash='list';showAns(a)}
// search.js의 seek이 부름. false면 집 구하기 질문이라 AI가 답함
window.valueSeek=(text,sure)=>{
  if(!text)return true;
  if(!window.DEALS){deals().then(()=>{if(bad)load();seek(text,sure)},()=>{bad=true;window.valueHome()});return true} // 자료를 아직 못 읽었으면 읽은 뒤 찾음
  const c=read(text);if(!c&&!sure)return false;
  const a={q:text,kind:'value'};open1(a);if(c)keepPast([{q:text,ans:a,at:Date.now()},...past().filter(s=>s.q!==text)]);recent();return true;
};
// 첫 화면: 내 매물과 실거래 가운데 값의 차이. 누르면 자세히
window.valueHome=()=>{
  const B=$('#bypost');B.className='lead';B.replaceChildren();
  if(bad)B.append(...again());else if(mine?.length)B.append(el('b','','내 매물'),homesList(mine));
};
if(broker){
  const[h,p]=$('#find .lead').children;h.textContent='내 방 월세, 시세와 견줘 보세요';p.hidden=false;p.textContent='동네와 월세를 적으면 최근 1년 실거래와 견줘 드립니다. 집 임대에 대해 물어봐도 됩니다.';
  want.setAttribute('aria-label','시세를 볼 동네와 월세');load();
  addEventListener('pageshow',e=>e.persisted&&load());
}
}
