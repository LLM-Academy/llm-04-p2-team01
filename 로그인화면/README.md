# 로그인 화면

처음 온 사람이 보는 시작 화면입니다. 로그인 화면 → 대학교 고르기 → 홈 안내 세 장 → 홈 순서로 나옵니다.

- 보관용입니다. **아직 사이트(https://gwangju-homes.vercel.app)에 배포하지 않았습니다.**
- 하단 탭 5개와 커뮤니티 업데이트(투표, 팔로잉, 지난 세션)가 들어 있는 판입니다(2026-12-30).

| 폴더 | 내용 |
|---|---|
| [map-homes](map-homes/) | 앱. 시작 화면은 `public/welcome.js`, `public/welcome.css` |
| [community](community/) | 커뮤니티 |
| [supabase](supabase/) | DB 설정(예시 글과 사진은 `map-homes` 브랜치에 있음) |
| [화면](화면/) | 화면 캡처 |

## 로그인하면 되는 것

| 기능 | 구글 로그인 | 둘러보기 |
|---|---|---|
| 지도, 매물, 커뮤니티 읽기 | 됨 | 됨 |
| 예문 검색, 조건 골라서 찾기 | 됨 | 됨 |
| 커뮤니티 글쓰기 | 됨 | 닉네임으로 |
| AI로 방 찾기 | 됨 | 안 됨 (서버의 `map-homes/api/_member.js`에서도 막음) |

## 사이트에 합칠 때

- 지금 사이트의 홈 화면은 이 폴더의 홈보다 새 판입니다. 폴더째 배포하면 홈이 예전 판으로 돌아가므로, **최신 홈에 시작 화면을 합쳐야 합니다.**
- 새 파일은 `map-homes/public/welcome.js`, `welcome.css`, `map-homes/api/_member.js`입니다. 이어 주는 코드는 `public/index.html`, `public/search.js`, `public/lang/`, `fit/fit.js`, `api/find.js`에 있습니다.
- 통학 시간 자료와 카카오 키는 공개하지 않는 파일이라 없습니다. `map-homes/README.md`를 참고하세요.
- 커뮤니티 번역과 AI 답변을 맡는 Supabase `ai` 함수 코드는 이 저장소에 없습니다.
- `map-homes/README.md`의 경로와 배포 설명은 `map-homes` 브랜치 기준입니다.
- 아직 확인하지 못한 것: 실제 구글 로그인, 실제 휴대폰, 베트남어 문구(원어민 확인).
