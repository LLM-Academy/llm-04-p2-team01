// 휴대폰 알림을 받는 코드. 사이트를 닫아 둬도 브라우저가 깨워 줌. 화면을 저장(캐시)하지는 않음
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const NEW = { ko: '새 방이 올라왔습니다', en: 'New rooms are available', vi: 'Có phòng mới', zh: '有新房源' }, mine = (self.navigator.language || 'ko').slice(0, 2);
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch {}
  // 내용을 못 읽어도 알림은 띄움(띄우지 않으면 브라우저가 권한을 거둘 수 있음)
  e.waitUntil(self.registration.showNotification(d.title || NEW[mine] || NEW.en, { body: d.body || '', lang: d.lang || (NEW[mine] ? mine : 'en'), icon: 'icon-192.png', tag: `${d.saved ? 'saved' : 'home'}-${d.home || 0}`, data: { home: Number(d.home) || 0, saved: !!d.saved } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // 방이 있으면 그 방, 찜한 매물이 내려갔거나 여러 개면 찜한 매물 목록
  const { home: id, saved } = e.notification.data || {}, url = new URL(id ? `./?home=${id}` : saved ? './?saved' : './#alerts', self.registration.scope).href;
  e.waitUntil(self.clients.openWindow(url));
});
