// Guarda os ficheiros da app para abrir depressa. Os dados da equipa nunca passam por aqui.
const CACHE='horario-192ffc2d',CORE=['./','./config.js','./nuvem.js','./manifest.webmanifest','./icon-192.png','./hemodinamica/','./hemodinamica/manifest.webmanifest','./hemodinamica/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('horario-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(x=>{if(x.ok&&!new URL(r.url).search){const c=x.clone();caches.open(CACHE).then(k=>k.put(r,c))}return x}).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==='navigate'?caches.match(r.url.includes('/hemodinamica')?'./hemodinamica/':'./'):Response.error()))))});
