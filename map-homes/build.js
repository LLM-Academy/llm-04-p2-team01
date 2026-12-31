// Vercel에 저장한 카카오 JavaScript 키로 public/config.js를 만듭니다.
const key = (process.env.KAKAO_JS_KEY || '').trim();
// 시험용 사이트만: ALLOW_NO_KEY=1이면 키 없이도 올립니다(카카오맵 대신 동 경계 지도로 보임).
const skip = !key && process.env.ALLOW_NO_KEY === '1';
if (!skip && !/^[0-9a-zA-Z]{20,64}$/.test(key)) {
  console.error('KAKAO_JS_KEY가 없거나 모양이 다릅니다. Vercel > Settings > Environment Variables에 카카오 JavaScript 키를 넣고 다시 배포하세요.');
  process.exit(1);
}
// 휴대폰 알림의 공개키. 비밀키(PUSH_KEY)가 없으면 빈 값이고, 휴대폰 알림만 화면에서 숨김
const push = require('./api/_push.js').publicKey();
if (!push) console.warn('PUSH_KEY가 없거나 모양이 달라 휴대폰 알림 없이 만듭니다.');
require('fs').writeFileSync(__dirname + '/public/config.js', `window.KAKAO_JS_KEY = "${key}";\nwindow.PUSH_PUBLIC = "${push}";\n`);

// 커뮤니티 화면은 저장소 맨 위 community/ 폴더에 따로 있음. 배포할 때 사이트의 /community/로 복사
const fs = require('fs'), from = __dirname + '/../community', to = __dirname + '/public/community';
if (!fs.existsSync(from + '/index.html')) { console.error('community 폴더가 없어 멈춥니다.'); process.exit(1); }
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
// 복사본에만 fit/을 더해 지도 사이트의 한 화면(#community)으로 맞춤
for (const f of ['fit.js', 'zh.js', 'samples.js', 'fit.css', 'ourzip.css', 'ourzip.js']) fs.copyFileSync(`${__dirname}/fit/${f}`, `${to}/${f}`);
const page = fs.readFileSync(to + '/index.html', 'utf8'), css = '<link rel="stylesheet" href="style.css">';
if (page.split(css).length !== 2) { console.error('community/index.html 모양이 바뀌어 멈춥니다. fit/을 넣을 자리를 확인하세요.'); process.exit(1); }
const font = fs.readFileSync(__dirname + '/public/index.html', 'utf8').match(/<link rel="stylesheet" href="https:\/\/[^>]+>/g).join('\n  ');
// 화면은 app.html, 주소 /community/는 사이트 안 화면으로 넘겨 주기만 함(로그인에서 돌아온 값을 여기서 써 버리지 않게)
fs.writeFileSync(to + '/index.html', '<!doctype html><meta charset="utf-8"><title>커뮤니티</title><script src="fit.js"></script>\n');
fs.writeFileSync(to + '/app.html', page.replace('<script src="text.js"></script>', '$&\n  <script src="zh.js"></script>').replace(css, `<script src="fit.js"></script>\n  <script src="samples.js"></script>\n  <script src="ourzip.js"></script>\n  ${font}\n  ${css}\n  <link rel="stylesheet" href="fit.css">\n  <link rel="stylesheet" href="/design.css">\n  <link rel="stylesheet" href="ourzip.css">`));
console.log('community 넣음');

// 공개 저장소에 없는 자료 3개를 배포할 때만 DATA_URL(Vercel 환경 변수)에서 가져옵니다.
// 하나라도 못 받으면 배포를 멈춥니다. 이때 지금 사이트는 그대로 남습니다.
const DATA = { commute: 'COMMUTE', place: 'PLACE', hospital: 'HOSPITAL' };
const base = (process.env.DATA_URL || '').trim().replace(/\/$/, '');
if (!base) {
  console.warn('DATA_URL이 없어 통학 시간과 병원 없이 만듭니다.');
  if (process.env.VERCEL) process.exit(1);  // 사이트에서 기능이 조용히 사라지지 않게 멈춤
}
else Promise.all(Object.entries(DATA).map(async ([file, name]) => {
  const res = await fetch(`${base}/${file}.js`, { signal: AbortSignal.timeout(30000) });
  const text = await res.text(), box = {};
  if (!res.ok) throw new Error(`${file}.js: ${res.status}`);
  require('vm').runInNewContext(text, { window: box }, { timeout: 5000 });
  if (!Object.keys(box[name] || {}).length) throw new Error(`${file}.js: 내용이 비었거나 모양이 다릅니다`);
  require('fs').writeFileSync(`${__dirname}/public/data/${file}.js`, text);
  console.log(`${file}.js 받음 (${Object.keys(box[name]).length}건)`);
})).catch(e => { console.error('자료를 가져오지 못했습니다.', e.message); process.exit(1); });
