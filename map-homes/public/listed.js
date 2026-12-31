// 공인중개사와 집주인이 올린 매물(api/listed.js)을 예시 매물 뒤에 붙임. 예시 매물과 달리 광주의 모든 동에서 받음
// o.real이 있으면 실제 매물: {addr, approx, built, cars, feeNote, faceBy, illegal, photos, 중개사가 올렸으면(by: agent) office, boss, reg, at, tel도}. 보여 주는 곳은 room.js의 sheetHTML
{
  const L=[...(window.LISTED||[]),...(window.TRY?.listed()||[])].filter(o=>window.DONG.features.some(f=>f.properties.code===o.code));
  if(L.length)window.HOMES=[...(window.HOMES||[]),...L];
  window.hasReal=!!L.length;
}
