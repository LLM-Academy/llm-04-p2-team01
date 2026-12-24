# 대학 지도

> **상태: 1차 구현** (2026-12-24 기준). 화면 디자인은 팀 확인 전입니다.

광주에 본교가 있고 유학생이 다니는 대학 15곳을 지도에 표시합니다. 대학을 검색하거나 누르면 위치가 강조됩니다.

## 보는 방법

- **바로 보기:** 저장소를 내려받아 `index.html`을 브라우저로 엽니다. 카카오 키가 없으면 동 경계 지도로 보입니다.
- **카카오 지도로 보기**
  1. 카카오디벨로퍼스의 JavaScript 키 설정에서 웹 주소 `http://localhost:8000`을 등록합니다.
  2. Windows는 `start.bat`을 두 번 누르고, 처음 한 번 카카오 **JavaScript 키**를 붙여넣습니다. 따로 설치할 것은 없습니다.
  3. 다른 컴퓨터는 `config.example.js`를 `config.js`로 복사해 키를 넣고, 이 폴더에서 `python3 -m http.server 8000`을 실행한 뒤 `http://localhost:8000`을 엽니다.

키는 내 컴퓨터의 `config.js`에만 저장되며, Git이 제외하도록 해 두었습니다. GitHub 웹에서 직접 업로드하지 마세요.

## 자료

| 파일 | 내용 | 출처 |
|---|---|---|
| `data/universities.js` | 대학 15곳의 유학생 수와 위치 | 유학생 수: [교육부 2026년 외국인 유학생 현황](https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=350&boardSeq=107655&lev=0&searchType=null&statusYN=W&page=1&s=moe&m=0309)(2026.4.1), 위치: 카카오 장소 검색(2026-12-24) |
| `data/dong.js` | 광주 5개 구의 행정동 경계 | 통계청 SGIS(공공누리 1유형), [vuski/admdongkor](https://github.com/vuski/admdongkor) ver20261001(CC BY 4.0). 광주만 추리고 단순화 |

- 서영대 유학생 수에 파주캠퍼스가 포함됐는지는 확인 못 했습니다.
- 위치는 대학마다 대표 지점 한 곳입니다. 전남대는 광주캠퍼스(용봉동) 기준입니다.
