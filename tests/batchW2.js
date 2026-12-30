// DRAKENSTEEL: new name, drakensteel.com, /forge /play /tv, old address forwards and moves saves.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
const {chromium}=require('playwright');
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 // ---- server routes
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w2-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const W=(await import('file://'+tmp)).default;fs.unlinkSync(tmp);
 const seen=[];const env={ASSETS:{fetch:async r=>{seen.push(new URL(r.url).pathname+new URL(r.url).search);return new Response('page',{status:200,headers:{'Content-Type':'text/html'}})}}};
 const get=async u=>W.fetch(new Request('https://drakensteel.com'+u),env,{});
 let r=await get('/GrandForge.html');ck('dm forward',r.status===301&&r.headers.get('Location')==='/forge');
 r=await get('/Player.html?tv&watch');ck('tv forward',r.status===301&&r.headers.get('Location')==='/tv?watch');
 r=await get('/Player.es.html?room=abc');ck('es forward',r.headers.get('Location')==='/play-es?room=abc');
 r=await get('/GrandForge');ck('dm forward 2',r.headers.get('Location')==='/forge');
 seen.length=0;r=await get('/forge');ck('forge page',r.status===200&&seen[0]==='/GrandForge');
 seen.length=0;r=await get('/tv');ck('tv page',r.status===200&&seen[0]==='/Player');
 seen.length=0;r=await get('/play-es?x=1');ck('play es page',seen[0]==='/Player.es?x=1');
 r=await W.fetch(new Request('https://drakensteel.com/forge'),Object.assign({DM_PASSWORD:'pw'},env),{});ck('dm lock on /forge',r.status===302&&/^\/login\?next=/.test(r.headers.get('Location')||''));
 // ---- browser
 const OLD='https://grandforge.grandforge-dndforge.workers.dev',NEW='https://drakensteel.com';
 const DM=fs.readFileSync(ROOT+'GrandForge.html','utf8'),PL=fs.readFileSync(ROOT+'Player.html','utf8');
 const b=await chromium.launch();const c=await b.newContext({viewport:{width:1300,height:850}});
 const serve=async route=>{const u=new URL(route.request().url());const p=u.pathname;
  if(/^\/(forge|GrandForge)/.test(p))return route.fulfill({status:200,contentType:'text/html',body:DM});
  if(/^\/(play|tv|Player)/.test(p)||p==='/')return route.fulfill({status:200,contentType:'text/html',body:PL});
  return route.fulfill({status:404,body:''})};
 await c.route(OLD+'/**',serve);await c.route(NEW+'/**',serve);
 c.on('page',p=>{p.on('pageerror',e=>errs.push(p.url()+' '+e.message));p.on('dialog',d=>d.accept())});
 // a. fresh visitor at the old address goes straight to the new one
 let p=await c.newPage();await p.goto(OLD+'/Player.html#ABCDEF');await p.waitForURL(NEW+'/**',{timeout:30000,waitUntil:'commit'});ck('fresh forwards',p.url()===NEW+'/play#ABCDEF');
 // b. a browser with a forge at the old address moves it
 await p.goto(OLD+'/forge?x=1').catch(()=>{});
 p=await c.newPage();await p.goto(OLD+'/robots.txt');await p.evaluate(()=>{localStorage.setItem('grandforge.test.save','{"items":[1,2,3]}');localStorage.setItem('grandforge.big','\u0001Zabc')});
 await p.goto(OLD+'/GrandForge.html');await p.waitForSelector('#gfMoveGo',{timeout:30000});
 const pop=c.waitForEvent('page');await p.click('#gfMoveGo');const np=await pop;
 await p.waitForURL(NEW+'/**',{timeout:30000,waitUntil:'commit'});ck('old tab goes to new',/^https:\/\/drakensteel\.com\/forge/.test(p.url()));
 const got=await p.evaluate(()=>[localStorage['grandforge.test.save'],localStorage['grandforge.big']]);ck('saves moved',got[0]==='{"items":[1,2,3]}'&&got[1]==='\u0001Zabc');
 await np.close();
 const og=await c.newPage();await og.goto(OLD+'/robots.txt');const moved=await og.evaluate(()=>!!localStorage.getItem('grandforge.moved')&&!!localStorage.getItem('grandforge.test.save'));ck('old kept and marked',moved);
 await og.goto(OLD+'/GrandForge.html');await og.waitForURL(NEW+'/**',{timeout:30000,waitUntil:'commit'});ck('after move forwards',/\/forge$/.test(og.url()));
 // c. pages at the new addresses
 const tv=await c.newPage();await tv.goto(NEW+'/tv');await tv.waitForTimeout(2500);ck('tv mode from /tv',await tv.evaluate(()=>document.body.classList.contains('tv')&&window.GF_TV===true));
 const pl=await c.newPage();await pl.goto(NEW+'/play');await pl.waitForTimeout(2000);
 const po=await pl.evaluate(()=>({t:document.title,b:(document.querySelector('.brand')||{}).textContent||'',tv:document.body.classList.contains('tv')}));ck('player brand',/DRAKENSTEEL/.test(po.t)&&/DRAKENSTEEL/.test(po.b)&&!po.tv);
 const dm=await c.newPage();await dm.goto(NEW+'/forge');await dm.waitForTimeout(4000);
 const d=await dm.evaluate(()=>{NET.mode='p2p';NET.room=NET.room||{};NET.room.code='ABCDEF';const l=playerLink();return{t:document.title,b:document.querySelector('.brand').textContent,l,tv:tvLink(l),sp:specLink(),tab:(openTablet(),document.body.innerHTML.match(/https:\/\/drakensteel\.com\/play\?tablet/)!=null),old:/Grand Forge/.test(document.body.innerText)}});
 console.log(JSON.stringify(d));
 ck('dm brand',/DRAKENSTEEL: Born of Dragonfire/.test(d.t)&&/DRAKENSTEEL/.test(d.b)&&!d.old);
 ck('dm links',d.l==='https://drakensteel.com/play#ABCDEF'&&d.tv==='https://drakensteel.com/tv#ABCDEF'&&d.tab);
 ck('spectate link',/\/tv\?watch#ABCDEF$/.test(d.sp));
 await b.close();console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs.filter(e=>!/Failed to fetch|NetworkError|net::|404/.test(e))))})();
