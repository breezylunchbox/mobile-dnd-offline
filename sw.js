const version='ogt-offline-v29';
const files=['./','index.html','styles.css','engine.js','gm-core.js','model-adapter.js','app.js','manifest.json'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(version);await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith('ogt-offline-')&&k!==version).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;event.respondWith(caches.open(version).then(async cache=>(await cache.match(req,{ignoreSearch:true}))||fetch(req)))});



