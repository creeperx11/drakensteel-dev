// DM login lockout: 10 wrong passwords from one connection in 15 minutes locks that connection, others still get in.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w12-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const mem=new Map();const storage={get:async k=>mem.has(k)?structuredClone(mem.get(k)):undefined,put:async(k,v)=>{if(typeof k==='object')for(const x in k)mem.set(x,structuredClone(k[x]));else mem.set(k,structuredClone(v))},delete:async k=>{(Array.isArray(k)?k:[k]).forEach(x=>mem.delete(x))},list:async({prefix})=>new Map([...mem].filter(([k])=>k.startsWith(prefix)))};
 const acct=new M.Accounts({storage});
 const env={DM_PASSWORD:'hunter2-forge',ACCOUNTS:{idFromName:()=>1,get:()=>acct},ASSETS:{fetch:async r=>new Response('PAGE '+new URL(r.url).pathname,{headers:{'Content-Type':'text/html'}})}};
 const go=(path,init,ip)=>{init=init||{};init.headers=Object.assign({'CF-Connecting-IP':ip||'1.1.1.1'},init.headers||{});return W.fetch(new Request('https://drakensteel.com'+path,init),env,{waitUntil(){}})};
 const form=pw=>{const f=new URLSearchParams({password:pw,next:'/forge'});return{method:'POST',body:f,headers:{'Content-Type':'application/x-www-form-urlencoded'}}};
 let r;
 // a correct login clears earlier wrong tries
 for(let i=0;i<5;i++)await go('/login',form('nope'));
 r=await go('/login',form('hunter2-forge'));ck('right password after 5 wrong',r.status===303);
 ck('count cleared',!mem.has('dmf:1.1.1.1'));
 // 10 wrong in a row locks
 let last;for(let i=0;i<10;i++){last=await go('/login',form('nope'+i))}
 const lt=await last.text();ck('10th wrong locks',last.status===429&&/Too many wrong passwords/.test(lt)&&last.headers.get('Retry-After')==='900');
 r=await go('/login',form('hunter2-forge'));ck('even the right password waits while locked',r.status===429&&!r.headers.get('Set-Cookie'));
 r=await go('/forge',{headers:{Authorization:'Basic '+btoa('dm:hunter2-forge')}});ck('password box also locked',r.status===302);
 // another connection is not affected
 r=await go('/login',form('hunter2-forge'),'2.2.2.2');ck('other connection still signs in',r.status===303);
 // after 15 minutes it opens again
 const f=mem.get('dmf:1.1.1.1');f.t-=16*6e4;mem.set('dmf:1.1.1.1',f);
 r=await go('/login',form('hunter2-forge'));ck('unlocks after 15 minutes',r.status===303);
 // wrong password-box guesses count too
 for(let i=0;i<10;i++)await go('/forge',{headers:{Authorization:'Basic '+btoa('dm:x'+i)}},'3.3.3.3');
 r=await go('/login',form('hunter2-forge'),'3.3.3.3');ck('password box guesses count',r.status===429);
 // players never need the DM password
 r=await go('/play',{},'1.1.1.1');ck('players unaffected',r.status===200);
 console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs))})().catch(e=>{console.log('FAIL',e.stack)});
// security.txt
(async()=>{const fs=require('fs'),P=require('path');const src=fs.readFileSync(P.join(__dirname,'..','cloudflare/worker.js'),'utf8');const tmp=P.join(require('os').tmpdir(),'gf-w12b-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);const W=(await import('file://'+tmp)).default;fs.unlinkSync(tmp);
 const r=await W.fetch(new Request('https://drakensteel.com/.well-known/security.txt'),{ASSETS:{fetch:async()=>new Response('x')}},{waitUntil(){}});const t=await r.text();
 const exp=new Date((t.match(/Expires: (\S+)/)||[])[1]);console.log(r.status===200&&/^Contact: https:\/\//m.test(t)&&exp>Date.now()&&exp-Date.now()<366*864e5&&!/@/.test(t)?'pass security.txt':'FAIL security.txt '+t)})();
