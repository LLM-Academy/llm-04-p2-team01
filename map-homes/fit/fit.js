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
  // 다른 언어의 글과 댓글을 화면 언어로 자동 번역(../api/translate.js, Gemini). 원본의 '원문 보기'와 번역 표시를 그대로 씀
  // 글 8개씩 묶어 차례로 받음. 받은 번역은 이 브라우저에 두고, 못 받으면 원문을 보여 주고 1분 뒤 다시 해 봄
  const signOf = (rows) => {
    let h = 5381;
    for (const c of rows.map((r) => r.map((s) => s || '').join('\u0001')).join('\u0002')) h = Math.imul(h, 33) + c.codePointAt(0) >>> 0;
    return h.toString(36);
  };
  function autoTranslate() {
    const kept = 'gj-translated.v2', tried = new Map();
    let saved = {}, busy = false, off = false;
    try { saved = JSON.parse(localStorage.getItem(kept)) || {}; } catch {}
    const parts = (p) => [[`post ${p.id}`, p], ...[...p.comments].sort((a, b) => a.id - b.id).map((c) => [`comment ${c.id}`, c])];
    const textOf = (x) => [x.text, x.review?.good, x.review?.bad].filter(Boolean).join(' ');
    const wants = (x) => /\p{L}/u.test(textOf(x)) && !x.translated?.[state.lang] && (x.lang ? x.lang !== state.lang : guessLang(textOf(x)) !== state.lang);
    // 받아 둔 번역을 글에 붙임. 붙인 것이 있으면 true
    const put = (posts, items, to) => {
      let did = false;
      for (const [key, x] of posts.flatMap(parts)) {
        const o = items[key];
        if (!o || x.translated?.[to]) continue;
        const { lang, ...text } = o;
        x.lang ||= lang;
        if (x.lang !== to) x.translated = { ...x.translated, [to]: text };
        did = true;
      }
      return did;
    };
    // 지금 화면 언어로 번역이 필요한 묶음. 화면에 먼저 나오는 글의 묶음부터
    const groups = () => {
      const all = [...state.posts, ...state.queued], g = new Map();
      for (const p of all) if (parts(p).some(([, x]) => wants(x))) g.set(Math.ceil(p.id / 8), null);
      for (const n of g.keys()) {
        const posts = all.filter((p) => Math.ceil(p.id / 8) === n).sort((a, b) => a.id - b.id);
        g.set(n, { n, posts, v: signOf(posts.flatMap(parts).map(([key, x]) => [key, x.text, x.review?.good, x.review?.bad])) });
      }
      return [...g.values()];
    };
    const draw = render;
    render = () => {
      const to = state.lang;
      if (status === 'ready') for (const { n, posts, v } of groups()) if (saved[`${to} ${n}`]?.v === v) put(posts, saved[`${to} ${n}`].items, to);
      draw();
      if (!parent.document.hidden) parent.accountChanged?.();
      if (status === 'ready') work();
    };
    async function work() {
      if (busy || off) return;
      busy = true;
      try {
        for (;;) {
          const to = state.lang, g = groups().find(({ n, v }) => !(Date.now() - tried.get(`${to} ${n} ${v}`) < 60000));
          if (!g) break;
          tried.set(`${to} ${g.n} ${g.v}`, Date.now());
          const res = await fetch(`../api/translate?to=${to}&group=${g.n}&v=${g.v}`, { signal: AbortSignal.timeout(60000) });
          if (res.status === 503 || res.status === 404) { off = true; break; } // 키가 아직 없음
          if (res.status === 429) break;
          if (!res.ok) continue;
          const { items, partial } = await res.json();
          saved[`${to} ${g.n}`] = { v: g.v, items, partial };
          if (partial) tried.set(`${to} ${g.n} ${g.v}`, Infinity); // 다 번역되지 않은 묶음은 다음에 들어올 때 다시
          try { localStorage.setItem(kept, JSON.stringify(Object.fromEntries(Object.entries(saved).filter(([, x]) => !x.partial)))); } catch {}
          // 글을 쓰거나 고르는 중에 화면이 튀지 않게, 붙일 것이 있을 때만 다시 그림
          if (Object.keys(items).length && to === state.lang) render();
        }
      } catch (e) { console.error(e); }
      busy = false;
    }
  }
  // 아래 메뉴의 '홈'과 헷갈리지 않게 커뮤니티 첫 화면의 이름과 아이콘만 바꿈
  document.addEventListener('DOMContentLoaded', () => {
    const name = { ko: '전체 글', vi: 'Bài viết', en: 'All posts' };
    for (const lang in name) if (TEXT[lang]) TEXT[lang].home = name[lang];
    autoTranslate();
    ICONS.home = '<rect x="3" y="4" width="18" height="6.5" rx="2"/><rect x="3" y="13.5" width="18" height="6.5" rx="2"/>';
    render();
  });
}
