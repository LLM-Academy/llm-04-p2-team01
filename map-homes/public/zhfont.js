// 중국어 화면에서만 중국어 글꼴(Noto Sans SC, OFL)을 받음. 우리 글꼴에는 간체 글자가 없음. 프리텐다드의 한글과 같은 본고딕 계열이라 굵기와 모양이 잘 맞음
(() => {
  const root = document.documentElement;
  const add = () => {
    if (root.lang !== 'zh-Hans' || document.getElementById('zhfont')) return;
    const l = document.createElement('link');
    l.id = 'zhfont'; l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/@fontsource-variable/noto-sans-sc@6.0.1/index.css';
    document.head.append(l);
  };
  new MutationObserver(add).observe(root, { attributeFilter: ['lang'] });
  add();
})();
