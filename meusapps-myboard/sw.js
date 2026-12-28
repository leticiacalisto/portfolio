/* abre sem internet: tenta a rede primeiro e guarda a última versão */
const N='myboard-2',L=['./','app.css','nuvem.js','app.js','icone-192.png','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(L)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^myboard-\d/.test(x)&&x!=N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),letra=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url);if(e.request.method!='GET')return;
 if(letra)return e.respondWith(caches.open(N).then(async c=>await c.match(e.request)||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r})));
 if(u.origin!=location.origin||!u.pathname.startsWith(new URL('./',location).pathname))return;const k=e.request.mode=='navigate'?new Request('./'):e.request;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const x=r.clone();e.waitUntil(caches.open(N).then(c=>c.put(k,x)))}return r}).catch(()=>caches.match(k)))});
/* notificações */
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(String(d.titulo||'Meus hábitos'),{body:String(d.texto||''),icon:'icone-192.png',tag:d.chave||undefined,data:{ir:/^[a-z]{0,12}$/.test(d.ir)?d.ir:''}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const ir=e.notification.data?.ir||'',u=new URL('./'+(ir?'?ir='+ir:''),self.registration.scope).href;e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const j=l.find(c=>c.url.startsWith(self.registration.scope));if(j){j.postMessage({ir});return j.focus()}return self.clients.openWindow(u)}))});
