// 공인중개사와 집주인이 올린 매물(api/listed.js)을 예시 매물 뒤에 붙임. 외국인 비율이 1% 미만인 동은 예시 매물처럼 넣지 않음
// o.real이 있으면 실제 매물: {addr, approx, built, cars, feeNote, faceBy, illegal, photos, 중개사가 올렸으면(by: agent) office, boss, reg, at, tel도}. 보여 주는 곳은 room.js의 sheetHTML
{
  const few=c=>{const f=window.FOREIGN?.[c];return f&&f[0]/(f[0]+f[1])<.01},L=[...(window.LISTED||[]),...(window.TRY?.listed()||[])].filter(o=>!few(o.code)&&window.DONG.features.some(f=>f.properties.code===o.code));
  if(L.length)window.HOMES=[...(window.HOMES||[]),...L];
  window.hasReal=!!L.length;
}
