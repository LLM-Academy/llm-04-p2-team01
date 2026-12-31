// 커뮤니티 첫 화면에 인사말을 더함. 모양은 warm.css. 글쓰기 칸 위에 놓여 다른 화면(글, 알림, 프로필)에서는 같이 숨음
'use strict';
if (top !== self) document.addEventListener('DOMContentLoaded', () => {
  if (typeof TEXT === 'undefined' || !document.getElementById('composer')) return;
  const say = {
    ko: ['오늘 광주 어때요?', '사소한 질문도 괜찮아요. 서로 알려 주는 곳이에요.'],
    vi: ['Hôm nay ở Gwangju thế nào?', 'Câu hỏi nhỏ cũng không sao. Đây là nơi mọi người giúp nhau.'],
    en: ['How is Gwangju today?', 'Small questions are welcome. We help each other here.'],
  };
  for (const [lang, [hello, helloMore]] of Object.entries(say)) if (TEXT[lang]) Object.assign(TEXT[lang], { hello, helloMore });
  const box = document.createElement('div');
  box.className = 'hello';
  box.innerHTML = `<svg viewBox="0 0 140.5 155" aria-hidden="true"><path d="M70.25,0L140.5,57 140.5,125 116.5,125 116.5,155 78.5,125 0,125 0,57zM40.3,65.75L40.3,83.5A8.75,8.75 0 0 0 57.8,83.5L57.8,65.75A8.75,8.75 0 0 0 40.3,65.75zM82.7,65.75L82.7,83.5A8.75,8.75 0 0 0 100.2,83.5L100.2,65.75A8.75,8.75 0 0 0 82.7,65.75z"/></svg>
    <div><h2 data-t="hello"></h2><p data-t="helloMore"></p></div>`;
  document.getElementById('composer').before(box);
  // 언어를 바꾸면 app.js가 다시 채움. 처음 한 번은 여기서 채움
  box.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
});
