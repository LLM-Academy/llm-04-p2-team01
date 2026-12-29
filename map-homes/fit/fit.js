// 커뮤니티를 지도 사이트의 한 화면(#community)으로 맞추는 코드. build.js가 배포용 복사본에만 넣음
// 팀원이 만든 community/ 원본은 고치지 않음
'use strict';
if (top === self) {
  // 주소로 바로 열거나 구글 로그인에서 돌아오면 사이트 안의 커뮤니티 화면으로 보냄
  try { sessionStorage.town = location.search + location.hash; } catch {}
  let back = 'community';
  try { back = sessionStorage.townBack || back; sessionStorage.removeItem('townBack'); } catch {}
  location.replace(new URL(`../#${back}`, location.href));
} else {
  // 구글 로그인은 안쪽 틀에서 열리지 않아 전체 창에서 엶
  // back: 로그인한 뒤 돌아갈 사이트 화면
  const google = async (back) => {
    sessionStorage.townBack = back;
    sessionStorage.setItem('gj-community.back', location.hash);
    const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('./', location.href).href, skipBrowserRedirect: true } });
    if (error) { failed(error); return false; }
    parent.keep?.();
    top.location.href = data.url;
    return true;
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#google') || !db) return;
    e.stopImmediatePropagation();
    google('community');
  }, true);
  // 사이트의 '내 정보' 화면이 로그인 상태를 보고 바꾸는 길
  window.account = async () => {
    if (!db || status === 'error') return { error: true };
    const { data } = await db.auth.getSession(), user = data.session?.user;
    return { on: !!user, guest: !!user?.is_anonymous, mail: user?.email || '', name: state.name };
  };
  window.login = () => db ? google('me') : false;
  window.rename = async (name) => {
    if (!me || !name) return 'fail';
    try { await server.saveName(me, name, !state.name); } catch (e) { return { 23505: 'taken', 23514: 'bad' }[e.code] || 'fail'; }
    await refresh();
    return 'ok';
  };
  window.logout = async () => {
    const { error } = await db.auth.signOut({ scope: 'local' });
    if (error) throw error;
    state.viewed = [];
    store.save(state);
    render();
  };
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
    // 후기 표의 금액은 사이트의 매물 금액과 같이 K, M으로 씀(값은 만원)
    const km = (n) => (n >= 100 ? n / 100 + 'M' : n ? n * 10 + 'K' : 0) + ' won';
    TEXT.en.money = (n) => `About ${km(Number(n))}`;
    TEXT.vi.money = (n) => `Khoảng ${km(Number(n))}`;
    // 후기에 짝지은 매물이 있으면(사이트의 data/review.js) 그 매물로 가는 버튼을 붙임
    const HOME = Object.fromEntries(Object.entries(parent.REVIEW || {}).map(([home, r]) => [r.post, home])), post = postHtml;
    const go = { ko: '이 후기의 집 보기 (예시 매물)', vi: 'Xem phòng này (phòng ví dụ)', en: 'See this home (example listing)' };
    // 남성이면 여성 전용 매물로 가는 버튼은 붙이지 않음
    const shown = (id) => { const o = (parent.HOMES || []).find((o) => o.id === +id); return !!o && !(parent.male && o.has.includes('women')); };
    postHtml = (p) => HOME[p.id] && shown(HOME[p.id]) ? post(p).replace('</dl></div>', `</dl><button type="button" class="btn-line to-home" data-home="${HOME[p.id]}">${go[state.lang] || go.ko}</button></div>`) : post(p);
    document.addEventListener('click', (e) => {
      const b = e.target.closest?.('.to-home');
      if (!b) return;
      e.stopImmediatePropagation();
      parent.openHome(+b.dataset.home);
    }, true);
    // 검색에도 글을 AI로 읽어 반영한다는 것을 안내에 더함(사이트의 my-posts.js)
    for (const [lang, a, b] of [['ko', '자동 번역과 AI 답변을', '자동 번역, AI 답변, 매물 추천을'], ['ko', '자동 번역을 위해', '자동 번역과 매물 추천을 위해'], ['vi', 'để dịch tự động và tạo câu trả lời', 'để dịch tự động, tạo câu trả lời và gợi ý phòng'], ['vi', 'dịch vụ AI để dịch tự động.', 'dịch vụ AI để dịch tự động và gợi ý phòng.'], ['en', 'for automatic translation and AI answers', 'for automatic translation, AI answers and home suggestions'], ['en', 'for automatic translation.', 'for automatic translation and home suggestions.']])
      for (const k of ['publicNote', 'nickNote']) if (TEXT[lang]?.[k]) TEXT[lang][k] = TEXT[lang][k].replace(a, b);
    // 내가 쓴 최근 글을 이 브라우저에 적어 둠. 검색이 읽어 반영함. 로그아웃하거나 글을 지우면 여기서도 지워짐
    const keepMine = () => {
      if (status !== 'ready') return;
      const L = state.posts.filter((p) => p.mine && !p.sample && !p.hidden && !p.review && p.text).sort((a, b) => b.at - a.at).slice(0, 20).map((p) => ({ id: p.id, text: p.text.slice(0, 300) }));
      try { L.length ? localStorage.setItem('gj-mine', JSON.stringify(L)) : localStorage.removeItem('gj-mine'); } catch {}
    };
    // 다시 그릴 때마다 사이트의 '내 정보'에 로그인 상태가 바뀌었을 수 있음을 알림
    const draw = render;
    render = () => {
      // 예시 글과 댓글에 준비해 둔 번역을 붙임(samples.js). Supabase에 번역이 있으면 그것을 씀
      for (const x of [...state.posts, ...state.queued].flatMap((p) => [p, ...p.comments])) if (x.sample && Object.hasOwn(SAMPLES, x.text)) x.translated = { ...SAMPLES[x.text], ...x.translated };
      draw();
      keepMine();
      if (!parent.document.hidden) parent.accountChanged?.();
    };
    ICONS.home = '<rect x="3" y="4" width="18" height="6.5" rx="2"/><rect x="3" y="13.5" width="18" height="6.5" rx="2"/>';
    window.redraw = () => render(); // 내 정보의 성별이 바뀌면 사이트가 부름
    render();
  });
}
