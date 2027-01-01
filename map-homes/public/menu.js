// 컴퓨터 메뉴 두 가지 안. 주소에 ?menu=top을 붙이면 오른쪽 위, 없으면 왼쪽 아이콘. 휴대폰은 늘 아래. 정해지면 하나만 남김
document.documentElement.dataset.menu=new URLSearchParams(location.search).get('menu')==='top'?'top':'side';
// 색 비교용: 주소에 ?color=green|navy|teal|cobalt. 없으면 파랑. 정해지면 warm.css와 fit/warm.css의 --brand만 바꾸고 이 줄들은 지움
{const c={green:['#0f5a43','#16a06f'],navy:['#1f3a6d','#3d7be0'],teal:['#0b5c6b','#12a3bb'],cobalt:['#1d3fc4','#3a66ff']}[new URLSearchParams(location.search).get('color')],R=document.documentElement;
if(c){R.style.setProperty('--brand',c[0]);R.style.setProperty('--glow',c[1]);fetch('logo-color.svg').then(r=>r.text()).then(t=>R.style.setProperty('--logo',`url("data:image/svg+xml,${encodeURIComponent(t.replaceAll('#2b62d9',c[0]))}")`)).catch(()=>{})}}
