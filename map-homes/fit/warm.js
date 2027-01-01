// 커뮤니티의 글쓰기 칸 문구와 로그인 전 알림 화면. 모양은 warm.css
'use strict';
if (top !== self) { // 사이트가 휴대폰 폭인지(이 화면의 폭이 아니라 바깥 창의 폭)
  const phone = parent.matchMedia('(max-width: 760px)'), mark = () => document.documentElement.toggleAttribute('data-narrow', phone.matches);
  phone.addEventListener('change', mark); mark();
  for (const k of ['--brand', '--glow']) { // 색 비교용(menu.js의 ?color=)
    const v = parent.document.documentElement.style.getPropertyValue(k);
    if (v) document.documentElement.style.setProperty(k, v);
  }
}
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  if (typeof TEXT === 'undefined' || !document.getElementById('composer')) return;
  const say = {
    ko: '광주 생활, 함께 나눠요',
    vi: 'Cùng chia sẻ về Gwangju nhé',
    en: 'Share your Gwangju life with us',
    'zh-Hans': '分享您的光州生活',
  };
  if (TEXT.en) TEXT.en.notifications = 'Notification'; // 메뉴 이름과 맞춤
  for (const [lang, draft] of Object.entries(say)) if (TEXT[lang]) TEXT[lang].draft = draft;
  // 언어를 바꾸면 app.js가 다시 채움. 처음 한 번은 여기서 채움
  document.getElementById('draft').placeholder = t('draft');
});
// 알림 탭은 커뮤니티와 색이 다름(warm.css의 data-tab). 바깥 사이트가 지금 보는 탭을 따라감
if (top !== self) {
  const site = parent.document.body, mark = () => { document.documentElement.dataset.tab = site.dataset.page || ''; };
  new MutationObserver(mark).observe(site, { attributes: true, attributeFilter: ['data-page'] });
  mark();
}
// 알림 탭: 로그인하기 전에는 회색 글 한 줄 대신 안내와 단추를 보여 줌. 단추가 하는 일은 사이트의 welcome.js(내 계정 화면과 같음)
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  if (typeof TEXT === 'undefined' || typeof render !== 'function') return;
  const say = {
    ko: ['로그인하고 알림을 받아 보세요', '댓글, 메시지, 찜한 방 소식을 여기에 모아 드려요.', '회원 가입하기', '로그인하기'],
    vi: ['Đăng nhập để nhận thông báo', 'Bình luận, tin nhắn và tin về phòng đã lưu đều ở đây.', 'Đăng ký', 'Đăng nhập ngay'],
    en: ['Log in to get notifications', 'Replies, messages and news about your saved rooms, all in one place.', 'Sign up', 'Log in'],
    'zh-Hans': ['登录后接收通知', '评论、消息和收藏房源的动态都会汇集在这里。', '注册', '登录'],
  };
  for (const [lang, [gateTitle, gateMore, gateJoin, gateLogin]] of Object.entries(say)) if (TEXT[lang]) Object.assign(TEXT[lang], { gateTitle, gateMore, gateJoin, gateLogin });
  const draw = render;
  const put = () => {
    const empty = document.querySelector('#posts > .empty');
    if (view !== 'notifications' || !empty || ![t('needLogin'), t('talkLogin')].includes(empty.textContent)) return;
    const gate = document.createElement('section');
    gate.className = 'gate';
    gate.innerHTML = `<i>${icon('bell')}</i><h2>${t('gateTitle')}</h2><p>${t('gateMore')}</p>
      <div><button type="button" class="gate-join">${t('gateJoin')}</button><button type="button" class="gate-login">${t('gateLogin')}</button></div><p role="status"></p>`;
    document.querySelector('#posts > [data-user-act="login"]')?.remove();
    empty.replaceWith(gate);
    gate.querySelector('.gate-join').onclick = () => parent.openJoin();
    gate.querySelector('.gate-login').onclick = (e) => parent.goLogin(e.currentTarget, gate.lastElementChild);
  };
  render = () => { draw(); put(); };
  new MutationObserver(put).observe(document.getElementById('posts'), { childList: true }); // 다른 코드가 목록을 다시 그려도 안내를 유지
  render();
});
// '모두 읽음'은 제목 줄에 있던 단추라 탭 줄 아래로 옮김(warm.css)
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  const all = document.getElementById('readAll');
  if (all) document.getElementById('noticeTabs')?.after(all);
});
// 추천 해시태그: 글쓰기 칸 아래 줄. 누르면 그 주제의 글만 남기고, 다시 누르면 모두 보임. 글 본문과 번역문에서 낱말을 찾음(색은 warm.css의 data-topic)
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  if (typeof render !== 'function' || !document.getElementById('homeTop')) return;
  const TOPICS = {
    room: [{ ko: '방구하기', en: 'Housing', vi: 'Tìm phòng', 'zh-Hans': '找房' }, /원룸|투룸|월세|보증금|부동산|룸메|자취|전세|이사|\b(?:rent|deposit|landlord|roommate|studio|one-?room|lease)\b|phòng|trọ|tiền cọc|chủ nhà|租|押金|房东|单间|室友/i],
    market: [{ ko: '중고거래', en: 'Buy & sell', vi: 'Mua bán', 'zh-Hans': '二手' }, /중고|팝니다|팔아요|삽니다|나눔|직거래|\b(?:for sale|selling|second-?hand|giveaway)\b|cần mua|cần bán|thanh lý|pass lại|còn tốt|二手|转让|出售/i],
    visa: [{ ko: '비자', en: 'Visa', vi: 'Visa', 'zh-Hans': '签证' }, /비자|체류|출입국|\b(?:visa|immigration)\b|gia hạn|cư trú|签证|出入境/i],
    job: [{ ko: '알바', en: 'Part-time', vi: 'Làm thêm', 'zh-Hans': '兼职' }, /알바|아르바이트|시급|일자리|\b(?:part-?time|hourly|job|jobs)\b|làm thêm|việc làm|tuyển|兼职|打工|时薪/i],
    life: [{ ko: '생활정보', en: 'Daily life', vi: 'Đời sống', 'zh-Hans': '生活' }, /쓰레기|분리수거|병원|약국|은행|버스|지하철|마트|택배|\b(?:trash|garbage|recycling|hospital|clinic|pharmacy|bank|bus|subway|mart)\b|rác|bệnh viện|hiệu thuốc|ngân hàng|xe buýt|siêu thị|垃圾|医院|药店|银行|公交|地铁|超市/i],
  };
  const none = { ko: '아직 이 주제의 글이 없습니다.', en: 'No posts on this topic yet.', vi: 'Chưa có bài nào về chủ đề này.', 'zh-Hans': '还没有这个主题的帖子。' };
  const name = { ko: '추천 해시태그', en: 'Suggested hashtags', vi: 'Hashtag gợi ý', 'zh-Hans': '推荐话题' };
  const row = document.createElement('div'), empty = document.createElement('p');
  let topic = '', drawn = '';
  row.className = 'topics'; row.setAttribute('role', 'group');
  empty.className = 'empty'; empty.hidden = true;
  document.getElementById('homeTop').append(row);
  document.getElementById('posts').before(empty);
  const about = (p) => [p.text, ...Object.values(p.translated || {}).map((x) => x?.body)].filter(Boolean).join('\n');
  const say = (o) => o[state.lang] || o.ko;
  const draw = render;
  render = () => {
    draw();
    if (drawn !== state.lang) {
      drawn = state.lang;
      row.setAttribute('aria-label', say(name));
      row.innerHTML = Object.entries(TOPICS).map(([id, [label]]) => `<button type="button" data-topic="${id}">#${say(label)}</button>`).join('');
    }
    row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.topic === topic));
    const on = topic && !document.getElementById('homeTop').hidden, posts = [...document.querySelectorAll('#posts > .post')];
    posts.forEach((el) => {
      const p = on && state.posts.find((x) => x.id === Number(el.dataset.id));
      el.classList.toggle('off-topic', !!p && !TOPICS[topic][1].test(about(p)));
    });
    empty.hidden = !on || !posts.length || posts.some((el) => !el.classList.contains('off-topic'));
    empty.textContent = say(none);
  };
  row.onclick = (e) => {
    const id = e.target.closest('button')?.dataset.topic;
    if (id) { topic = topic === id ? '' : id; render(); }
  };
  render();
});
