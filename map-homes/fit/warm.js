// 커뮤니티 첫 화면에 인사말을 더하고 글쓰기 칸 문구를 바꿈. 모양은 warm.css. 글쓰기 칸 위에 놓여 다른 화면(글, 알림, 프로필)에서는 같이 숨음
'use strict';
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  if (typeof TEXT === 'undefined' || !document.getElementById('composer')) return;
  const say = {
    ko: ['오늘 광주 어때요?', '사소한 질문도 괜찮아요. 서로 알려 주는 곳이에요.', '광주 생활, 함께 나눠요'],
    vi: ['Hôm nay ở Gwangju thế nào?', 'Câu hỏi nhỏ cũng không sao. Đây là nơi mọi người giúp nhau.', 'Cùng chia sẻ về Gwangju nhé'],
    en: ['How is Gwangju today?', 'Small questions are welcome. We help each other here.', 'Share your Gwangju life with us'],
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
