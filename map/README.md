# 광주 유학생 동네 지도

시험용 매물, 챗봇, 주변 가게, 외국인 친화병원을 보여 주는 지도입니다. 서버와 DB 없이 `public/`만으로 작동합니다.

- 보기: https://gwangju-homes.vercel.app
- 매물 372개는 모두 **가짜 데이터**입니다. 실제 집이나 중개사무소와 관계없습니다.
- 챗봇은 AI가 아니라 정해 둔 말(`public/room.js`)만 알아듣습니다(한국어, 영어, 베트남어).

## 이 폴더에 없는 자료

이 저장소는 공개라서 아래 파일은 올리지 않습니다(`.gitignore`). 파일이 없으면 그 기능만 숨겨지고 나머지는 작동합니다.

| 파일 | 내용 | 올리지 않는 이유 |
|---|---|---|
| `public/data/commute.js` | 대학까지 통학 시간 | 카카오맵에서 받은 자료 |
| `public/data/place.js` | 법정동 대표 위치 | 카카오에서 받은 자료 |
| `public/data/hospital.js` | 외국인 친화병원 20곳 | 광주시가 변경을 금지한 목록(`data/README.md`), 위치는 카카오 검색 결과 |
| `public/config.js` | 카카오 JavaScript 키 | 키는 올리지 않음 |

`place.js`가 없으면 `node make-homes.js`로 매물을 다시 만들 수 없습니다. 만들어 둔 `public/data/homes.js`를 쓰면 됩니다.

## 내 컴퓨터에서 보기

`public/index.html`을 브라우저로 엽니다. 카카오 키가 없으면 동 경계만 그린 지도로 나옵니다.
