// Vercel에 저장한 카카오 JavaScript 키로 public/config.js를 만듭니다.
const key = (process.env.KAKAO_JS_KEY || '').trim();
// 시험용 사이트만: ALLOW_NO_KEY=1이면 키 없이도 올립니다(카카오맵 대신 동 경계 지도로 보임).
const skip = !key && process.env.ALLOW_NO_KEY === '1';
if (!skip && !/^[0-9a-zA-Z]{20,64}$/.test(key)) {
  console.error('KAKAO_JS_KEY가 없거나 모양이 다릅니다. Vercel > Settings > Environment Variables에 카카오 JavaScript 키를 넣고 다시 배포하세요.');
  process.exit(1);
}
require('fs').writeFileSync(__dirname + '/public/config.js', `window.KAKAO_JS_KEY = "${key}";\n`);
