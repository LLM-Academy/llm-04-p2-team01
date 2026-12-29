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
  // 챗봇은 사이트 것 하나만 씀. 여기 채팅 칸은 숨기고, 글 찾기(로그인하면 AI 답변)만 빌려줌
  // app.js가 늦게 오면 status가 브라우저의 빈 window.status라서, 끝난 상태인지 확인
  window.townReady = () => ['ready', 'error'].includes(status);
  // ai: AI 답변도 쓸지. 돌려주는 값: 안내 글(notes)과 찾은 글(posts)
  window.askTown = async (text, ai) => {
    const box = document.createElement('template');
    const member = !!me && !(typeof guest !== 'undefined' && guest);
    if (status === 'error') return null;
    box.innerHTML = ai && member ? await aiResult(text) : wordResult(text, ai && db ? 'aiLogin' : '');
    return {
      notes: [...box.content.querySelectorAll('p')].map((p) => p.textContent),
      posts: [...box.content.querySelectorAll('.hit')].map((b) => ({ id: b.dataset.post, by: `${b.querySelector('b').textContent} · ${b.querySelector('small').textContent}`, text: b.querySelector('.hit-text').textContent })),
    };
  };
  // 찾은 글로 가기: 원래 채팅 칸의 글 버튼을 누른 것과 같게
  window.openTown = (id) => {
    const b = document.createElement('button');
    b.className = 'hit';
    b.dataset.post = id;
    $('chatLog').append(b);
    b.click();
    b.remove();
  };
  // 아래 메뉴의 '홈'과 헷갈리지 않게 커뮤니티 첫 화면의 이름과 아이콘만 바꿈
  document.addEventListener('DOMContentLoaded', () => {
    const name = { ko: '전체 글', vi: 'Bài viết', en: 'All posts' };
    for (const lang in name) if (TEXT[lang]) TEXT[lang].home = name[lang];
    ICONS.home = '<rect x="3" y="4" width="18" height="6.5" rx="2"/><rect x="3" y="13.5" width="18" height="6.5" rx="2"/>';
    render();
  });
}
