// prima la rete, poi la copia salvata: gli aggiornamenti arrivano subito e il fascicolo si apre anche senza connessione
const V='exum-c06820439c',F=["./", "index.html", "opuscolo.html", "divisa.html", "fascicolo.html", "polso.html", "app.webmanifest", "img/manifesto.jpg", "img/copertina.jpg", "img/agenti.jpg", "img/accordo.jpg", "img/sensprit.jpg", "img/divisa.jpg", "img/icona-192.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('exum-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
