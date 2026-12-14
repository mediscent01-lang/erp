/* SHIFTI ERP 서비스 워커 — 설치형 앱(PWA)용 (2026-12-14)
   원칙: ERP 화면·스크립트·데이터는 기기에 저장해 두지 않는다. 항상 서버의 최신본을 그대로 받는다.
   하는 일은 하나뿐이다. 인터넷이 끊겨 화면을 열 수 없을 때 안내 화면(offline.html)을 보여준다.
   안내 화면을 고치면 CACHE 의 번호를 올린다. */
const CACHE = 'shifti-erp-offline-v1';
const OFFLINE_URL = 'offline.html';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith('shifti-erp-') && k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  // 화면을 여는 요청만 본다. 데이터 저장·조회, 스크립트, 글꼴 요청은 건드리지 않는다.
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(OFFLINE_URL, { ignoreSearch: true }).then(page => page || Response.error())
    )
  );
});
