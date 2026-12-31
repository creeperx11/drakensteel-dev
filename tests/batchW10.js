// Free plans for influencers and testers: the owner gives a plan to an email; it unlocks on sign-in, can end, and can be removed.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w10-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const mem=new Map();const storage={get:async k=>mem.has(k)?structuredClone(mem.get(k)):undefined,put:async(k,v)=>{if(typeof k==='object')for(const x in k)mem.set(x,structuredClone(k[x]));else mem.set(k,structuredClone(v))},delete:async k=>mem.delete(k),list:async o=>new Map([...mem].filter(([k])=>!o||!o.prefix||k.startsWith(o.prefix)).map(([k,v])=>[k,structuredClone(v)])),setAlarm:async()=>{}};
 const acct=new M.Accounts({storage});
 const env={DM_PASSWORD:'owner-secret',ACCOUNTS:{idFromName:()=>1,get:()=>acct},ASSETS:{fetch:async r=>new Response('PAGE')}};
 const OWN='Basic '+Buffer.from('dm:owner-secret').toString('base64');
 let cookie='';
 const go=async(path,body)=>{const h={'Content-Type':'application/json',Origin:'https://drakensteel.com'};if(cookie)h.Cookie=cookie;const r=await W.fetch(new Request('https://drakensteel.com'+path,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined}),env,{});const sc=r.headers.get('Set-Cookie');if(sc){const m=sc.match(/ds_acct=([^;]*)/);if(m)cookie=m[1]?'ds_acct='+m[1]:''}let j={};try{j=await r.clone().json()}catch(e){}return[r,j]};
 const gifts=async(form,auth)=>{const h={Origin:'https://drakensteel.com'};if(auth!==false)h.Authorization=OWN;const init={method:form?'POST':'GET',headers:h,redirect:'manual'};if(form)init.body=new URLSearchParams(form);const r=await W.fetch(new Request('https://drakensteel.com/api/account/gifts',init),env,{});return[r,await r.text()]};
 // only the owner can open the page
 let [r,t]=await gifts(null,false);ck('stranger sent to login',r.status===302&&/login\?next=%2Fapi%2Faccount%2Fgifts/.test(r.headers.get('Location')));
 [r,t]=await gifts({email:'x@y.com',tier:'full',days:'0'},false);ck('stranger cannot give',r.status===401);
 [r,t]=await gifts(null);ck('owner sees page',r.status===200&&/free plans/.test(t)&&/None yet/.test(t));
 // give Full DM to someone with no account yet
 [r,t]=await gifts({email:'Creator@Example.com',tier:'full',days:'90',note:'TikTok @forgefan <b>'});
 ck('given',/now has Full DM free for 90 days/.test(t)&&/creator@example.com/.test(t)&&/not yet/.test(t));
 ck('note escaped',!/forgefan <b>/.test(t)&&/forgefan &lt;b&gt;/.test(t));
 // they sign up later: Full DM is on
 let [r2,j]=await go('/api/account/signup',{email:'creator@example.com',password:'correct horse'});
 ck('unlocks on signup',j.plan&&j.plan.tier===2&&j.plan.status==='gift'&&j.plan.active&&/^\d{4}-/.test(j.plan.ends));
 [r2,j]=await go('/api/account/me');ck('me shows gift',j.plan.tier===2&&j.plan.status==='gift');
 [r,t]=await gifts(null);ck('list shows account made',/✅ yes/.test(t));
 // Basic, no end date
 await gifts({email:'creator@example.com',tier:'basic',days:'0'});[r2,j]=await go('/api/account/me');ck('basic no end',j.plan.tier===1&&j.plan.ends==='');
 // an ended gift does nothing
 await mem.set('g:creator@example.com',{tier:2,until:Date.now()-1000,note:'',at:1});[r2,j]=await go('/api/account/me');ck('ended',j.plan.tier===0&&j.plan.status!=='gift');
 // a paid Full plan is not hidden by a Basic gift
 await gifts({email:'creator@example.com',tier:'basic',days:'30'});const u=mem.get('u:creator@example.com');u.plan={tier:2,status:'active',provider:'gumroad'};mem.set('u:creator@example.com',u);
 [r2,j]=await go('/api/account/me');ck('paid higher wins',j.plan.tier===2&&j.plan.status==='active');
 // removed
 u.plan=null;mem.set('u:creator@example.com',u);await gifts({do:'revoke',email:'creator@example.com'});[r2,j]=await go('/api/account/me');ck('removed',j.plan.tier===0&&!mem.has('g:creator@example.com'));
 [r,t]=await gifts({email:'nope',tier:'full'});ck('bad email',/doesn’t look like an email/.test(t));
 const a=fs.readFileSync(ROOT+'account.html','utf8');ck('account page label',/status==='gift'/.test(a)&&/Free gift/.test(a));
 console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs))})().catch(e=>{console.log('FAIL',e)});
