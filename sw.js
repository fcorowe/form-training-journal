const root = self.registration.scope;
const prefix = 'form-journal:' + new URL(root).pathname + ':';
const cacheName = prefix + '4';
const paths = ['index.html','style.css','app.js','journal.js','programme.js','backup.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const urls = paths.map(path=>new URL(path,root).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const key=event.request.mode==='navigate' && event.request.url.startsWith(root)?urls[0]:event.request.url;
  if(!urls.includes(key))return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(key))||fetch(event.request)));
});
