// 커뮤니티를 지도 사이트의 한 화면(#community)으로 맞추는 코드. build.js가 배포용 복사본에만 넣음
// 팀원이 만든 community/ 원본은 고치지 않음
'use strict';
if (top === self) {
  // 주소로 바로 열거나 구글 로그인에서 돌아오면 사이트 안의 커뮤니티 화면으로 보냄
  try { sessionStorage.town = location.search + location.hash; } catch {}
  let back = 'community';
  try { back = sessionStorage.townBack ?? back; sessionStorage.removeItem('townBack'); } catch {}
  // 공인중개사 화면(agent.html)에서 로그인했으면 받은 값을 그대로 넘겨 거기서 로그인을 마침
  if (back === 'agent') { const at = location.search + location.hash; sessionStorage.removeItem('town'); location.replace(new URL(`../agent.html${at}`, location.href)); }
  else location.replace(new URL(`../#${back}`, location.href));
} else {
  // 언어는 이 탭의 사이트를 따름. app.js가 다른 탭에서 쓴 언어로 바꾸지 않게 먼저 막음
  addEventListener('storage', (e) => { if (e.key === 'gj-community.v2') e.stopImmediatePropagation(); });
  // 구글 로그인은 안쪽 틀에서 열리지 않아 전체 창에서 엶
  // back: 로그인한 뒤 돌아갈 사이트 화면
  const google = async (back) => {
    sessionStorage.townBack = back;
    sessionStorage.setItem('gj-community.back', location.hash);
    const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('./', location.href).href, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
    if (error) { failed(error); return false; }
    parent.keep?.();
    top.location.href = data.url;
    return true;
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#google') || !db) return;
    e.stopImmediatePropagation();
    parent.joinAs(''); // 가입이 아니라 로그인(사이트의 welcome.js)
    google(parent.location.hash.slice(1) || 'community');
  }, true);
  // 공인중개사나 집주인으로 가입한 계정인지 이 브라우저에 적어 둠(index.html의 isBroker). 알 수 없으면 그대로 둠
  let agentOf = '';
  const seeAgent = async (user) => {
    if (!user || user.is_anonymous || agentOf === user.id) return;
    const { data, error } = await db.from('agents').select('id').eq('id', user.id);
    if (error) return;
    agentOf = user.id;
    try { if (data.length) localStorage['gj-agent'] = user.id; else localStorage.removeItem('gj-agent'); } catch {}
  };
  // 동의한 때를 남김. 예전에 가입해서 동의한 적이 없으면 한 번 묻고, 거절하면 로그아웃
  let asked = false, seen = Promise.resolve(true);
  const seeAgree = async (user) => {
    if (!user || user.is_anonymous || asked) return seen;
    asked = true;
    if (await parent.keepAgree(db, user)) return true;
    asked = false;
    await window.logout().catch(() => {});
    parent.accountChanged?.();
    return false;
  };
  // 동의를 확인하거나 받는 일이 끝났는지. 거절했으면 false
  window.settled = () => seen;
  // 사이트의 '프로필' 화면이 로그인 상태를 보고 바꾸는 길
  window.account = async () => {
    if (!db) return { error: true };
    const { data } = await db.auth.getSession(), user = data.session?.user;
    await seeAgent(user);
    seen = seeAgree(user).catch(() => { asked = false; return true; });
    if (status === 'error') return { error: true };
    return { on: !!user, guest: !!user?.is_anonymous, mail: user?.email || '', name: state.name, hidden: state.posts.filter((p) => p.hidden).length, note: t('publicNote') };
  };
  // 동의와 역할은 부르기 전에 사이트가 받음(welcome.js)
  window.login = async (back = 'me') => db ? google(back) : false;
  // 로그인만 할 때는 글 목록까지 기다리지 않게, data.js를 읽었는지만 알려 줌
  window.authReady = () => { try { return !!db; } catch { return false; } };
  // AI 검색(api/find)에 붙일 로그인 증명. 오래됐으면 새로 받아 옴
  window.token = async (fresh) => (await (fresh ? db?.auth.refreshSession() : db?.auth.getSession()))?.data.session?.access_token;
  window.rename = async (name) => {
    if (!me || !name) return 'fail';
    try { await server.saveName(me, name, !state.name); } catch (e) { return { 23505: 'taken', 23514: 'bad' }[e.code] || 'fail'; }
    $('nickname').close(); // 로그인한 뒤 커뮤니티에서 물으려고 열어 둔 닉네임 창
    await refresh();
    return 'ok';
  };
  // 매물을 올린 사람에게 문의를 보냄(supabase/owner.sql). 닉네임이 없던 사람은 이때 생김 → {to: 받은 사람} 또는 {bad: 까닭}
  window.askListing = async (home, body) => {
    const { data, error } = await db.rpc('ask_listing', { home, body });
    if (error) return { bad: error.message };
    await refresh().catch(() => {});
    $('nickname').close(); // 닉네임을 정하라고 열어 둔 창이 대화를 가리지 않게
    return { to: data };
  };
  // 사이트에서 대화를 바로 엶. 뒤로 가면 알림 > 메시지 목록. straight: 틀을 다 읽은 뒤 사이트가 화면을 한 번 더 맞춰도 대화를 닫지 않게 함
  let straight = false;
  window.goTalk = (id) => { noticeTab = 'messages'; straight = true; location.hash = `talk/${id}`; };
  window.unhide = () => server.showHidden(me).then(() => refresh());
  window.logout = async () => {
    const { error } = await db.auth.signOut({ scope: 'local' });
    if (error) throw error;
    render();
  };
  // 회원탈퇴: 중개사 정보(매물도 함께) → 저장소 파일 → 계정 차례로 지움. 커뮤니티 글과 댓글, 글에 붙인 사진과 동영상은 이름 없이 남김(supabase/leave.sql)
  // 중간에 멈추면 오류를 던지고, 다시 누르면 남은 것부터 이어서 지움
  window.leave = async () => {
    const { data } = await db.auth.getSession(), id = data.session?.user.id;
    if (!id) throw Error('login');
    const must = (r) => { if (r.error) throw r.error; return r.data; };
    must(await db.from('agents').delete().eq('id', id));
    for (let i = 0; i < 100; i++) {
      const files = must(await db.rpc('leave_files').limit(100));
      if (!files.length) break;
      for (const name of new Set(files.map((f) => f.bucket))) must(await db.storage.from(name).remove(files.filter((f) => f.bucket === name).map((f) => f.file)));
    }
    must(await db.rpc('leave_account'));
    await db.auth.signOut({ scope: 'local' }).catch(() => {});
  };
  // 사이트 메뉴에 맞춰 커뮤니티 안의 화면을 바꿈. page: community, alerts(알림), saved(프로필에서 연 글 목록과 내 프로필 card)
  // 알림과 글 목록은 늘 목록부터. 커뮤니티로 돌아왔을 때 보던 글은 그대로 두고, 알림이나 글 목록에서 왔거나 메뉴를 다시 누르면(again) 첫 화면으로
  let was = '';
  const INNER = { alerts: 'notifications', saved: 'bookmarks' };
  window.showTown = (page, which, again) => {
    if (typeof route !== 'function' || (page !== 'community' && !INNER[page])) return; // app.js를 아직 읽는 중이면 다 읽은 뒤 사이트가 다시 부름
    const from = was, now = location.hash.slice(1);
    was = page;
    if (page === 'alerts' && !again && straight && now.startsWith('talk/')) { straight = false; return listBelow(); }
    straight = false;
    if (which && which !== 'card') shelf = which;
    if (page === from && page === 'community' && !again) return listBelow();
    if (page === 'community' && !again && !INNER[from] && !Object.values(INNER).includes(now)) return;
    history.replaceState(null, '', which === 'card' ? '#user/me' : `#${INNER[page] || 'home'}`);
    route();
    settle();
  };
  // 글(프로필, 대화)을 연 채 지도나 홈에 다녀오면 '바로 전 화면'이 지도라서, 뒤로 가기가 커뮤니티 밖으로 나감.
  // 처음 열 때의 방문 기록 수(pos)보다 지금 수가 많으면 다녀온 것으로 보고, 바로 앞에 그 전에 보던 화면을 한 번 끼워 넣음
  // len은 이 화면에 올 때마다 새로 적음. 글에서 프로필에 들어갔다 나와도 기록 수가 늘어 있기 때문
  const inside = () => ['post', 'user', 'talk'].includes(view); // 뒤로 단추가 있는 화면
  // 그 전에 보던 화면으로 주소를 바꿈. trail은 app.js가 적어 둔 보던 화면들
  const toLast = () => { const to = trail.at(-1); history.replaceState(to?.id ? { inApp: false } : null, '', `#${!to ? 'home' : to.id ? `${to.view}/${to.id}` : to.view}`); };
  const wentOut = () => history.length !== history.state?.len || history.length >= 50; // 50: 브라우저가 기록을 더 늘리지 않는 수
  const opened = () => { if (inside() && history.state?.inApp) history.replaceState({ ...history.state, pos: history.state.pos ?? history.length, len: history.length }, ''); };
  const listBelow = () => {
    if (!inside() || !(history.length > history.state?.pos)) return;
    const here = location.hash;
    toLast();
    history.pushState({ inApp: true }, '', here);
    opened();
  };
  const leave = () => {
    if (history.state?.inApp && !wentOut()) return history.back();
    toLast();
    route();
    settle();
  };
  // 글에서 목록으로 돌아오면 누른 글이 누를 때와 같은 자리에 보이게 함.
  // app.js는 스크롤 높이(px)로 되돌리는데, 사진이 아직 안 떠 목록이 짧으면 훨씬 아래 글이 보임
  let spot = null, letGo = () => {};
  const cardTop = (id) => document.querySelector(`.post[data-id="${id}"]`)?.getBoundingClientRect().top;
  const mark = (id) => { letGo(); spot = { id, view, top: cardTop(id) }; };
  const settle = () => {
    if (view === 'post') return;
    const at = spot;
    spot = null;
    if (!at || at.view !== view || at.top === undefined) return;
    const put = () => { const now = cardTop(at.id); if (now !== undefined && Math.abs(now - at.top) >= 1) scrollBy(0, now - at.top); };
    // 사진이 뜨며 길이가 바뀌는 동안 자리를 지키다가, 직접 움직이거나 5초가 지나면 놓음
    const watch = new ResizeObserver(put), moves = ['wheel', 'touchstart', 'mousedown', 'keydown'];
    letGo();
    letGo = () => { watch.disconnect(); clearTimeout(timer); moves.forEach((m) => removeEventListener(m, letGo, true)); letGo = () => {}; };
    const timer = setTimeout(letGo, 5000);
    moves.forEach((m) => addEventListener(m, letGo, { capture: true, passive: true }));
    put();
    watch.observe(document.body);
  };
  document.addEventListener('click', (e) => {
    const card = e.target.closest?.('.post[data-id]');
    if (card && view !== 'post') mark(Number(card.dataset.id));
  }, true);
  // 앞으로 가기처럼 누르지 않고 글이 열릴 때. app.js의 route보다 먼저 불림
  addEventListener('hashchange', () => {
    const id = /^#post\/(\d+)$/.exec(location.hash)?.[1];
    if (id && typeof openId !== 'undefined' && view !== 'post') mark(Number(id));
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#back')) return;
    e.stopImmediatePropagation();
    leave();
  }, true);
  // 프로필 꾸미기에서 고를 대학교와, 이 브라우저의 내 정보(처음 꾸밀 때 미리 채움)
  window.siteInfo = () => {
    let uni, nation;
    if (parent.broker) return { unis: [] }; // 공인중개사는 대학교를 정하지 않음
    try { uni = JSON.parse(localStorage['gj-me']).uni; } catch {}
    try { nation = /^[A-Z]{2}$/.test(localStorage.nation) ? localStorage.nation : undefined; } catch {}
    return { unis: parent.UNIVERSITIES || [], uni, nation };
  };
  // 챗봇은 사이트 것 하나만 씀. 여기 채팅 칸은 숨기고, 글 찾기(로그인하면 AI 답변)만 빌려줌
  // app.js가 늦게 오면 status가 브라우저의 빈 window.status라서, 끝난 상태인지 확인
  window.townReady = () => ['ready', 'error'].includes(status);
  // ai: AI 답변도 쓸지. file: 함께 읽을 사진이나 PDF(로그인한 사람만). 돌려주는 값: 안내 글(notes)과 찾은 글(posts)
  const card = (b) => ({ id: b.dataset.post, by: `${b.querySelector('b').textContent} · ${b.querySelector('small').textContent}`, text: b.querySelector('.hit-text').textContent });
  window.askTown = async (text, ai, file) => {
    const box = document.createElement('template');
    const member = !!me && !(typeof guest !== 'undefined' && guest);
    if (status === 'error') return null;
    box.innerHTML = ai && member ? await aiResult(text, file) : file ? `<p>${t('aiLogin')}</p>` : wordResult(text, ai && db ? 'aiLogin' : '');
    return {
      notes: [...box.content.querySelectorAll('p')].map((p) => p.textContent),
      posts: [...box.content.querySelectorAll('.hit')].map(card),
    };
  };
  // 지난 세션을 다시 열 때 글 번호로 카드를 만듦. 지웠거나 숨겨서 볼 수 없는 글은 null
  window.postCards = (ids) => ids.map((id) => {
    const p = [...state.queued, ...state.posts].find((x) => x.id === Number(id) && visible(x)), box = document.createElement('template');
    if (!p) return null;
    box.innerHTML = hitHtml(p);
    return card(box.content.firstElementChild);
  });
  // 게시글 검색의 지난 세션. by: 사이트가 알고 있는 계정. 그사이 계정이 바뀌었으면 저장하거나 보여 주지 않음
  const own = (work) => async (by, ...rest) => {
    if (!me || guest || me !== by) throw new Error('계정이 다름');
    const result = await work(...rest);
    if (me !== by) throw new Error('계정이 바뀜');
    return result;
  };
  window.chats = { list: own(() => server.chats()), add: own((id, turn) => server.addTurn(id, turn)), pin: own((id, on) => server.pinChat(id, on)), remove: own((id) => server.removeChat(id)) };
  // 최근 검색(사이트의 seeks.js). 본인 것만 읽고 쓸 수 있는 표(supabase/search.sql)
  const seeks = () => db.from('search_sessions');
  // 찜한 매물과 매물 알림(사이트의 my-homes.js). 본인 것만 읽고 쓸 수 있는 표(supabase/push.sql)
  const homes = () => db.from('my_homes');
  window.homes = { list: own(() => ask(homes().select('kind,key,data'))), put: own((rows) => ask(homes().upsert(rows, { onConflict: 'user_id,kind,key' }))), remove: own((kind, key) => ask(homes().delete().eq('kind', kind).eq('key', key))) };
  // 시세 비교(사이트의 value.js)에 쓰는 내 매물. 다른 사람의 매물은 데이터베이스가 주지 않음
  // 계정을 아직 확인하는 중이면 false. app.js가 늦게 내려오면 me가 없을 수 있음
  window.knows = (by) => { try { return !guest && me === by; } catch { return false; } };
  window.myListings = own(() => ask(db.from('listings').select('id,town,addr,kind,rent,dep,fee,bills,area,rooms,floor,built,stay,has,y,x').eq('agent_id', me).eq('status', 'open').order('id', { ascending: false })));
  window.seeks = { list: own(() => ask(seeks().select('q,data').order('saved_at', { ascending: false }))), put: own((q, data) => ask(seeks().upsert({ q, data }, { onConflict: 'user_id,q' }))), remove: own((q) => ask(seeks().delete().eq('q', q))) };
  // 찾은 글로 가기: 원래 채팅 칸의 글 버튼을 누른 것과 같게
  window.openTown = (id) => {
    const b = document.createElement('button');
    b.className = 'hit';
    b.dataset.post = id;
    $('chatLog').append(b);
    b.click();
    b.remove();
  };
  document.addEventListener('DOMContentLoaded', () => {
    leavePost = leave; // 연 글을 지우거나 숨겼을 때
    addEventListener('hashchange', () => { opened(); settle(); }); // app.js의 route 다음에 불림
    // 글 목록(저장한 글 등) 위에 프로필로 돌아가는 단추
    const up = document.createElement('a');
    up.className = 'view-title back';
    up.id = 'toProfile';
    up.href = '../#me';
    up.target = '_parent';
    // 주소에 ?가 붙어 있어도 사이트를 새로 불러오지 않게 # 뒤만 바꿈
    up.onclick = (e) => { e.preventDefault(); parent.location.hash = 'me'; };
    for (const [lang, name] of [['ko', '내 계정'], ['vi', 'Tài khoản'], ['en', 'Account'], ['zh-Hans', '我的账号']]) if (TEXT[lang]) TEXT[lang].siteMe = name;
    up.innerHTML = `<span>${icon('back')}</span><b data-t="siteMe">${t('siteMe')}</b>`;
    $('shelf').before(up);
    // 후기 표의 금액은 사이트의 매물 금액과 같이 K, M으로 씀(값은 만원)
    const km = (n) => (n >= 100 ? n / 100 + 'M' : n ? n * 10 + 'K' : 0) + ' won';
    TEXT.en.money = (n) => `About ${km(Number(n))}`;
    TEXT.vi.money = (n) => `Khoảng ${km(Number(n))}`;
    // 후기에 짝지은 매물이 있으면(사이트의 data/review.js) 그 매물로 가는 버튼을 붙임
    const HOME = Object.fromEntries(Object.entries(parent.REVIEW || {}).map(([home, r]) => [r.post, home])), post = postHtml;
    const go = { ko: '이 후기의 집 보기 (예시 매물)', vi: 'Xem phòng này (phòng ví dụ)', en: 'See this home (example listing)', 'zh-Hans': '查看此评价的房子（示例房源）' };
    // 지금 볼 수 없는 매물(여성 전용, room.js의 barred)로 가는 버튼은 붙이지 않음
    const shown = (id) => { const o = (parent.HOMES || []).find((o) => o.id === +id); return !!o && !parent.barred(o); };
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
      const L = state.posts.filter((p) => p.mine && !p.sample && !p.hidden && !p.held && !p.review && p.text).sort((a, b) => b.at - a.at).slice(0, 20).map((p) => ({ id: p.id, text: p.text.slice(0, 300) }));
      const now = L.length ? JSON.stringify(L) : null;
      try {
        if (now === localStorage.getItem('gj-mine')) return;
        if (now) localStorage.setItem('gj-mine', now); else for (const k of ['gj-mine', 'gj-mine-read']) localStorage.removeItem(k);
      } catch {}
    };
    // 알림 > 전체에 사이트의 매물 소식(alert.js의 homeNotices)을 시간순으로 끼워 넣음. 멘션, 메시지 탭은 그대로 둠
    const HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/></svg>';
    const homeRow = (n, words) => {
      const row = document.createElement('div'), add = (to, tag, text, cls = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; to.append(e); return e; };
      row.className = `notice home-notice${n.fresh ? ' fresh' : ''}`;
      row.innerHTML = `<span class="home-face">${HOUSE}</span><div></div>`;
      const box = row.lastChild, go = document.createElement('a');
      add(box, 'b', n.title); box.append(' '); add(box, 'small', ago(n.at));
      if (n.demo) { box.append(' '); add(box, 'span', words.demo, 'home-demo'); }
      if (n.fresh) add(box, 'span', t('unread'), 'unseen');
      go.className = 'go'; go.href = '#notifications'; go.dataset.homeNotice = n.key;
      n.lines.forEach((s) => add(go, 'span', s)); if (n.ok) add(go, 'span', n.ok, 'home-ok');
      box.append(go);
      return row;
    };
    const homeNews = () => {
      if (view !== 'notifications') return;
      const L = parent.homeNotices?.() || [], words = parent.homeWords?.() || {}, fresh = L.filter((n) => n.fresh).length, box = $('posts');
      if (fresh) { // 안 읽은 수와 '모두 읽음'에도 더함
        const c = document.querySelector('[data-count="all"]');
        c.hidden = false; c.innerHTML = `${countText(findNotices().filter((n) => n.fresh).length + fresh)}<span class="unseen">${t('unread')}</span>`;
        $('readAll').hidden = noticeTab !== 'all' && $('readAll').hidden;
      }
      if (noticeTab !== 'all') return;
      drawnPosts = ''; // 여기서 목록을 바꾸므로, app.js가 '그대로'라고 보고 건너뛰어 소식이 두 번 들어가지 않게 함
      const rows = [...box.querySelectorAll('.notice')], at = findNotices().map((n) => n.at);
      if (L.length && status === 'ready' && me) box.querySelector('.empty')?.remove(); // '새 알림이 없습니다'
      let i = 0;
      const rest = box.firstChild;
      for (const n of L) {
        while (i < rows.length && at[i] >= n.at) i++;
        box.insertBefore(homeRow(n, words), rows[i] || (rows.length ? null : rest?.isConnected ? rest : null));
      }
      if (words.note) { const p = document.createElement('p'); p.className = 'note'; p.setAttribute('role', 'status'); p.textContent = words.note; box.prepend(p); }
    };
    // 알림 > 메시지에 예시 매물에 문의한 대화(inquiry.js의 askedTalks)를 시간순으로 끼워 넣음. 누르면 사이트의 문의 창이 열림
    const askRow = (n) => {
      const row = document.createElement('div'), add = (to, tag, text, cls = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; to.append(e); return e; };
      row.className = 'notice home-notice';
      row.innerHTML = `<span class="home-face">${HOUSE}</span><div></div>`;
      const box = row.lastChild, go = document.createElement('a');
      add(box, 'b', n.name); box.append(' '); add(box, 'span', n.demo, 'home-demo'); if (n.at) { box.append(' '); add(box, 'small', ago(n.at)); }
      go.className = 'go'; go.href = '#notifications'; go.dataset.ask = n.id;
      add(go, 'span', n.home, 'ask-home'); add(go, 'span', `${n.mine ? `${t('meSaid')} ` : ''}${n.text}`, 'ask-last');
      box.append(go);
      return row;
    };
    const askNews = () => {
      if (view !== 'notifications' || noticeTab !== 'messages') return;
      const L = parent.askedTalks?.() || [], box = $('posts');
      if (!L.length) return;
      drawnPosts = '';
      const rows = [...box.querySelectorAll('[data-talk]')];
      if (!rows.length && status === 'ready' && isMember() && inboxReady) box.querySelector('.empty')?.remove(); // '주고받은 메시지가 없습니다'
      let i = 0;
      const rest = box.firstChild; // 로그인 안내는 대화 아래에 둠
      for (const n of L) {
        while (i < rows.length && state.inbox[i].last.at >= n.at) i++;
        box.insertBefore(askRow(n), rows[i] || (rows.length ? null : rest));
      }
    };
    document.addEventListener('click', (e) => {
      const ask = e.target.closest?.('[data-ask]');
      if (ask) { e.preventDefault(); e.stopImmediatePropagation(); parent.openAsk(+ask.dataset.ask); return; }
      const go = e.target.closest?.('[data-home-notice]');
      if (go) { e.preventDefault(); e.stopImmediatePropagation(); parent.openNotice(go.dataset.homeNotice); return; }
      if (!e.target.closest?.('#readAll')) return;
      const others = findNotices().some((n) => n.fresh);
      parent.readHomes?.();
      if (!others) e.stopImmediatePropagation(); // 커뮤니티 알림은 읽을 것이 없음
    }, true);
    // 알림 > 메시지 위에서 메시지 휴대폰 알림을 권함. 허락 창은 이 틀 안에서 열리지 않는 브라우저가 있어 사이트의 알림 설정으로 보냄(alert.js의 townAsk)
    const pushAsk = document.createElement('div');
    pushAsk.className = 'push-ask';
    pushAsk.hidden = true;
    pushAsk.innerHTML = '<p></p><button type="button" class="btn-dark"></button><button type="button" class="btn-line"></button>';
    pushAsk.children[1].onclick = () => { parent.location.hash = 'homealert'; };
    pushAsk.children[2].onclick = () => parent.laterMsg?.();
    $('posts').before(pushAsk);
    const askPush = () => {
      const words = view === 'notifications' && noticeTab === 'messages' && isMember() ? parent.townAsk?.() : null;
      pushAsk.hidden = !words;
      if (words) [words.text, words.go, words.later].forEach((s, i) => { pushAsk.children[i].textContent = s; });
      if (view === 'talk' && !parent.document.hidden && !document.hidden) parent.readPush?.(openTalk);
    };
    // 다시 그릴 때마다 사이트의 메뉴와 '프로필'에 로그인 상태가 바뀌었을 수 있음을 알림
    const draw = render;
    // 탈퇴한 사람의 글과 댓글(supabase/leave.sql). 서버는 예시 글처럼 쓴 사람을 비우고 이 이름을 적어 둠. 프로필, 팔로우, 메시지로 가는 길이 없음
    const LEFT = '탈퇴한 사용자', GONE = { ko: LEFT, vi: 'Người dùng đã rời đi', en: 'Deleted user', 'zh-Hans': '已注销用户' };
    render = () => {
      for (const x of [...state.posts, ...state.queued].flatMap((p) => [p, ...p.comments])) {
        if (x.sample && x.name === LEFT) Object.assign(x, { gone: true, sample: false });
        if (x.gone) x.name = GONE[state.lang] || GONE.en;
      }
      // 예시 글과 댓글에 준비해 둔 번역을 붙임(samples.js). Supabase에 번역이 있으면 그것을 씀
      for (const x of [...state.posts, ...state.queued].flatMap((p) => [p, ...p.comments])) if (x.sample && Object.hasOwn(SAMPLES, x.text)) x.translated = { ...SAMPLES[x.text], ...x.translated };
      // 중국어 번역이 아직 없는 글은 영어 번역을 보여 줌
      if (state.lang === 'zh-Hans') for (const x of [...state.posts, ...state.queued].flatMap((p) => [p, ...p.comments])) if (x.translated?.en && !x.translated['zh-Hans'] && x.lang !== 'en' && !/^zh/.test(x.lang || '')) x.translated = { ...x.translated, 'zh-Hans': x.translated.en };
      draw();
      if (state.lang === 'zh-Hans') for (const a of document.querySelectorAll('#menu a[aria-label=undefined]')) { a.setAttribute('aria-label', '推荐'); a.querySelector('b').textContent = '推荐'; }
      // 알림에서 쓴 사람이 없는 댓글의 이름은 누를 수 없게 함(app.js는 댓글 번호로 프로필 주소를 만듦)
      for (const a of document.querySelectorAll('.notice a.who')) if (!/^#user\/(me|[0-9a-f-]{36})$/.test(a.getAttribute('href'))) a.replaceWith(...a.childNodes);
      homeNews();
      askNews();
      askPush();
      keepMine();
      // 매물 관리의 '받은 문의 보기'로 왔으면 메시지 탭을 엶
      try { if (view === 'notifications' && sessionStorage.getItem('gj-inbox')) { sessionStorage.removeItem('gj-inbox'); setTimeout(() => document.querySelector('[data-notice="messages"]').click()); } } catch {}
      document.body.dataset.view = view;
      document.body.toggleAttribute('data-card', openUser === 'me');
      parent.showUnread?.(unreadCount());
      // 저장한 글에서 '수정'을 누르면 글 쓰는 칸이 있는 커뮤니티 메뉴로
      if (view === 'home' && INNER[was]) { was = 'community'; parent.location.hash = 'community'; }
      if (!parent.document.hidden) parent.accountChanged?.();
    };
    window.redraw = () => render(); // 내 정보의 성별이 바뀌면 사이트가 부름
    // app.js는 화면 폭이 바뀔 때 고치기 전의 render를 부르므로, 바로 뒤에 한 번 더 그림(컴퓨터에서 메뉴를 옮길 때도 생김)
    narrow.addEventListener('change', () => render());
    render();
  });
}
