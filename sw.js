// 부천 도서관 디오라마: 한 번 받은 파일을 저장해 두고, 새 판이 있으면 다음에 열 때 바뀐다
const V = 'dio-7f836da-1798004958-orbit-go';
const CORE = ['./', 'index.html', 'city.json', 'bus.json', 'places.json', 'population.json', 'zoning.json', 'floors.json', 'models-pack.json', 'people.json', 'terrain.json','libsite.json', 'terrain.png', 'icon-192.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // 소리 파일은 저장하지 않는다(부분 받기 요청이라 저장본이 깨질 수 있음)
  if (u.pathname.includes('/audio/')) return;
  // 실시간 자료(지하철 위치 등 cache:'no-store' 요청)는 저장하지 않고 늘 새로
  if (e.request.cache === 'no-store') return;
  // 첫 화면 파일은 늘 새로 받고, 못 받을 때만 저장본(화면과 자료 판이 어긋나지 않게)
  if (e.request.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('index.html') || u.pathname.endsWith('ask.json')) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(hit => {
      const net = fetch(e.request).then(r => {
        if (r.ok && (r.type === 'basic' || r.type === 'cors')) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
        return r;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
