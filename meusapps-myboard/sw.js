/* abre sem internet: tenta a rede primeiro e guarda a última versão */
const N='myboard-1',L=['./','app.css','nuvem.js','app.js','icone-192.png','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(L)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^myboard-\d/.test(x)&&x!=N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),letra=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url);if(e.request.method!='GET')return;
 if(letra)return e.respondWith(caches.open(N).then(async c=>await c.match(e.request)||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r})));
 if(u.origin!=location.origin||!u.pathname.startsWith(new URL('./',location).pathname))return;const k=e.request.mode=='navigate'?new Request('./'):e.request;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const x=r.clone();e.waitUntil(caches.open(N).then(c=>c.put(k,x)))}return r}).catch(()=>caches.match(k)))});
