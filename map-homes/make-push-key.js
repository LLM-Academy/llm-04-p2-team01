// 휴대폰 알림 비밀키 만들기: node make-push-key.js → 나온 값을 Vercel 환경 변수 PUSH_KEY에 넣음. 저장소에 올리지 않음
// 키를 바꾸면 이미 켜 둔 알림은 모두 다시 켜야 함
const e = require('crypto').createECDH('prime256v1');
e.generateKeys();
console.log(Buffer.from(e.getPrivateKey('hex').padStart(64, '0'), 'hex').toString('base64url'));
