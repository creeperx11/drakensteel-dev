// The DM lock is a normal login page: /forge sends you to /login, the right password sets a 30-day cookie.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w4-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const env={DM_PASSWORD:'hunter2-forge',ASSETS:{fetch:async r=>new Response('PAGE '+new URL(r.url).pathname,{headers:{'Content-Type':'text/html'}})}};
 const go=(path,init)=>W.fetch(new Request('https://drakensteel.com'+path,init),env,{waitUntil(){}});
 {const c=await go('/creator');ck('creator needs login',c.status===302&&c.headers.get('Location')==='/login?next=%2Fcreator');}
 let r=await go('/forge');ck('forge redirects to login',r.status===302&&r.headers.get('Location')==='/login?next=%2Fforge');ck('no browser popup',!r.headers.get('WWW-Authenticate'));
 r=await go('/login?next=%2Fforge');const page=await r.text();ck('login page',r.status===200&&/Sign in to your DM forge/.test(page)&&/name="password"/.test(page));
 const form=(pw,next)=>{const f=new URLSearchParams({password:pw,next:next||'/forge',remember:'on'});return{method:'POST',body:f,headers:{'Content-Type':'application/x-www-form-urlencoded'}}};
 r=await go('/login',form('wrong'));ck('wrong password',r.status===401&&/isn&#39;t right/.test(await r.text())&&!r.headers.get('Set-Cookie'));
 r=await go('/login',form('hunter2-forge'));const sc=r.headers.get('Set-Cookie')||'';ck('right password',r.status===303&&r.headers.get('Location')==='/forge'&&/ds_dm=\d+\.[\w-]+/.test(sc)&&/HttpOnly/.test(sc)&&/Secure/.test(sc)&&/Max-Age=2592000/.test(sc));
 const cookie=sc.split(';')[0];
 r=await go('/forge',{headers:{Cookie:cookie}});ck('cookie opens forge',r.status===200&&/PAGE \/GrandForge/.test(await r.text()));
 r=await go('/forge',{headers:{Cookie:cookie.replace(/.$/,c=>c==='A'?'B':'A')}});ck('tampered cookie refused',r.status===302);
 r=await go('/forge',{headers:{Cookie:'ds_dm=1.'+cookie.split('.')[1]}});ck('expired cookie refused',r.status===302);
 r=await go('/login',form('hunter2-forge','https://evil.example/'));ck('no outside redirect',r.headers.get('Location')==='/forge');
 r=await go('/forge',{headers:{Authorization:'Basic '+btoa('dm:hunter2-forge')}});ck('old password box still works',r.status===200);
 r=await go('/logout');ck('logout clears',r.status===302&&/Max-Age=0/.test(r.headers.get('Set-Cookie')||''));
 env.DM_PASSWORD='new-password';r=await go('/forge',{headers:{Cookie:cookie}});ck('new password signs everyone out',r.status===302);
 r=await go('/play');ck('players need no login',r.status===200);
 console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs))})().catch(e=>{console.log('FAIL',e.stack)});
