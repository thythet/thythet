
'use strict'
const prefix='paper2-assets-',name=prefix+'1'
const files=['./','index.html','strings.js','nav.js','app.js','forms.js','ledger.js','style.css','inter.woff2','Krasar.woff','icon.svg','icon-192.png','icon-512.png','manifest.webmanifest']
const urls=files.map(file=>new URL(file,self.registration.scope).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!urls.includes(e.request.url))return
 e.respondWith(caches.open(name).then(async c=>(await c.match(e.request))||fetch(e.request)))
})
