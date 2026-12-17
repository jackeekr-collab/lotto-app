// 오프라인용 캐시. 파일을 바꾸면 VERSION 숫자를 올리세요.
const VERSION='lotto-v23';
const FILES=['./','index.html','app.js?v=23','data.js?v=23','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png','vendor/xlsx.full.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// 네트워크 우선, 안 되면 캐시 (새 버전을 올리면 바로 반영되도록)
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const c=r.clone();caches.open(VERSION).then(ca=>ca.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{for(const w of ws){if('focus'in w){w.navigate&&w.navigate('./#my');return w.focus()}}return clients.openWindow('./#my')}))});
