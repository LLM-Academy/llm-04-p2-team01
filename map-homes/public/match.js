// 새 매물이 지켜보는 조건에 맞는지. 화면(alert.js)과 휴대폰 알림 서버(api/_homes.js)가 같이 씀. room.js 다음에 읽음
// w: {u 대학교, fee 월세, dep 보증금, limit 통학, forms 방 구조, extra [[조건, 값]]}
const uniOf=w=>U.find(u=>u.name===w.u)||null;
// 통학 시간은 고른 대학(picked)으로 셈하므로, 그 조건의 대학으로 잠깐 바꿔서 봄
function atUni(w,go){const was=picked;picked=uniOf(w);try{return go()}finally{picked=was}}
// 여성 전용 매물은 내 정보에서 여성을 고른 사람에게만 알림
const suits=(w,o)=>(!o.has.includes('women')||window.sex==='f')&&(w.fee===null||o.rent<=w.fee)&&(w.dep===null||o.dep<=w.dep)&&(!w.forms.length||w.forms.includes(formOf(o)))
  &&(w.limit===null||!(tripTo(o)?.[0]>w.limit))&&w.extra.every(([k,v])=>YES[k]?yes(k,o):!VAL[k]||VAL[k][1](o,k==='move'&&v<today()?today():v));
const fitsOf=w=>atUni(w,()=>(window.HOMES||[]).filter(o=>suits(w,o)));
// 찜한 매물의 가격이 바뀌었는지. f: 찜할 때나 마지막으로 본 금액. 매달 내는 돈(월세+관리비)과 보증금 어느 쪽도 오르지 않고 하나라도 내렸으면 down
function favDiff(f,o){
  const C=[['rent',v=>tr`월세 ${v}`],['dep',v=>tr`보증금 ${v}`],['fee',v=>tr`관리비 ${v}`]].filter(([k])=>f[k]!==o[k]);if(!C.length)return null;
  return{down:o.rent+o.fee<=f.rent+f.fee&&o.dep<=f.dep&&(o.rent+o.fee<f.rent+f.fee||o.dep<f.dep),text:C.map(([k,n])=>`${n(won(f[k]))} → ${won(o[k])}`).join(', ')};
}
