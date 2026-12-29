// DRAKENSTEEL offline cache.
// Pages: always the newest from the network when online (so a new version shows up at once);
// the saved copy only when offline or the network takes over 4 seconds. Saved under the address
// without ?tv, ?room=… etc., so every way of opening a page shares one up-to-date copy.
// Script files under /dm/ and /p/ have a content hash in their name, so a saved copy is always right.
var C='gf-v3';
self.addEventListener('install',function(e){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==C}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('message',function(e){if(e.data==='gf-clear')e.waitUntil(caches.delete(C))});
function pageKey(u){return u.origin+u.pathname}
self.addEventListener('fetch',function(e){var r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin||/\/(api|mqtt)\//.test(u.pathname)||/version\.json$/.test(u.pathname))return;
 var page=r.mode==='navigate'||/\.html$|\/(Player|GrandForge)(\.[a-z]{2})?$/.test(u.pathname);
 if(page){var key=pageKey(u);e.respondWith(caches.open(C).then(function(k){var net=fetch(r,{cache:'no-cache'}).then(function(res){if(res.ok&&res.type==='basic')k.put(key,res.clone());return res});var slow=new Promise(function(ok){setTimeout(function(){k.match(key).then(function(h){if(h)ok(h)})},4000)});return Promise.race([net,slow]).catch(function(){return k.match(key).then(function(h){return h||Response.error()})})}));return}
 var hashed=/\/(dm|p)\/[a-f0-9]{16}\.js$/.test(u.pathname);
 e.respondWith(caches.open(C).then(function(k){return k.match(r).then(function(hit){if(hit&&hashed)return hit;var net=fetch(r).then(function(res){if(res.ok)k.put(r,res.clone());return res}).catch(function(){return hit});return hit||net})}));
});
