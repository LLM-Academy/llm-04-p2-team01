// 커뮤니티를 지도 사이트의 한 화면(#community)으로 맞추는 코드. build.js가 배포용 복사본에만 넣음
// 팀원이 만든 community/ 원본은 고치지 않음
'use strict';
if (top === self) {
  // 주소로 바로 열거나 구글 로그인에서 돌아오면 사이트 안의 커뮤니티 화면으로 보냄
  try { sessionStorage.town = location.search + location.hash; } catch {}
  location.replace(new URL('../#community', location.href));
} else {
  // 구글 로그인은 안쪽 틀에서 열리지 않아 전체 창에서 엶
  document.addEventListener('click', async (e) => {
    if (!e.target.closest?.('#google') || !db) return;
    e.stopImmediatePropagation();
    sessionStorage.setItem('gj-community.back', location.hash);
    const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('./', location.href).href, skipBrowserRedirect: true } });
    if (error) return failed(error);
    parent.keep?.();
    top.location.href = data.url;
  }, true);
  // 아래 메뉴의 '홈'과 헷갈리지 않게 커뮤니티 첫 화면의 이름과 아이콘만 바꿈
  document.addEventListener('DOMContentLoaded', () => {
    const name = { ko: '전체 글', vi: 'Bài viết', en: 'All posts' };
    for (const lang in name) if (TEXT[lang]) TEXT[lang].home = name[lang];
    ICONS.home = '<rect x="3" y="4" width="18" height="6.5" rx="2"/><rect x="3" y="13.5" width="18" height="6.5" rx="2"/>';
    render();
  });
}
