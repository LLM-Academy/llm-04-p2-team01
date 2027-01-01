// 컴퓨터 메뉴 두 가지 안. 주소에 ?menu=top을 붙이면 오른쪽 위, 없으면 왼쪽 아이콘. 휴대폰은 늘 아래. 정해지면 하나만 남김
document.documentElement.dataset.menu=new URLSearchParams(location.search).get('menu')==='top'?'top':'side';
