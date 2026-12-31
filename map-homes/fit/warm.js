// 커뮤니티 첫 화면에 인사말을 더하고 글쓰기 칸 문구를 바꿈. 모양은 warm.css. 글쓰기 칸 위에 놓여 다른 화면(글, 알림, 프로필)에서는 같이 숨음
'use strict';
if (top !== self) { // 사이트가 휴대폰 폭인지(이 화면의 폭이 아니라 바깥 창의 폭)
  const phone = parent.matchMedia('(max-width: 760px)'), mark = () => document.documentElement.toggleAttribute('data-narrow', phone.matches);
  phone.addEventListener('change', mark); mark();
}
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  if (typeof TEXT === 'undefined' || !document.getElementById('composer')) return;
  const say = {
    ko: ['오늘 광주 어때요?', '사소한 질문도 괜찮아요. 서로 알려 주는 곳이에요.', '광주 생활, 함께 나눠요'],
    vi: ['Hôm nay ở Gwangju thế nào?', 'Câu hỏi nhỏ cũng không sao. Đây là nơi mọi người giúp nhau.', 'Cùng chia sẻ về Gwangju nhé'],
    en: ['How is Gwangju today?', 'Small questions are welcome. We help each other here.', 'Share your Gwangju life with us'],
    'zh-Hans': ['今天光州怎么样？', '小问题也没关系，大家在这里互相帮助。', '分享您的光州生活'],
  };
  if (TEXT.en) TEXT.en.notifications = 'Notification'; // 메뉴 이름과 맞춤
  for (const [lang, [hello, helloMore, draft]] of Object.entries(say)) if (TEXT[lang]) Object.assign(TEXT[lang], { hello, helloMore, draft });
  const box = document.createElement('div');
  box.className = 'hello';
  box.innerHTML = `
    <div><h2 data-t="hello"></h2><p data-t="helloMore"></p></div>`;
  document.getElementById('composer').before(box);
  // 언어를 바꾸면 app.js가 다시 채움. 처음 한 번은 여기서 채움
  document.getElementById('draft').placeholder = t('draft');
  box.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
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
  render = () => {
    draw();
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
  render();
});
// '모두 읽음'은 제목 줄에 있던 단추라 탭 줄 아래로 옮김(warm.css)
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  const all = document.getElementById('readAll');
  if (all) document.getElementById('noticeTabs')?.after(all);
});
