// Buyer accounts: sign up, sign in, wrong password, Stripe checkout, the Stripe webhook turning the plan on, cancel, portal, sync code, delete.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');const nodeCrypto=require('crypto');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w5-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 // in-memory Durable Object storage
 const mem=new Map();const storage={get:async k=>Array.isArray(k)?new Map(k.map(x=>[x,mem.get(x)])):(mem.has(k)?structuredClone(mem.get(k)):undefined),put:async(k,v)=>{if(typeof k==='object')for(const x in k)mem.set(x,structuredClone(k[x]));else mem.set(k,structuredClone(v))},delete:async k=>{(Array.isArray(k)?k:[k]).forEach(x=>mem.delete(x))},list:async({prefix})=>new Map([...mem].filter(([k])=>k.startsWith(prefix)))};
 const acct=new M.Accounts({storage});
 const stripeCalls=[];const realFetch=globalThis.fetch;
 globalThis.fetch=async(u,init)=>{u=String(u);if(u.startsWith('https://api.stripe.com/')){const f=Object.fromEntries(new URLSearchParams(init.body||''));stripeCalls.push([u.slice(26),f,init.headers.Authorization]);if(u.endsWith('checkout/sessions'))return new Response(JSON.stringify({url:'https://checkout.stripe.com/c/pay/cs_test_1'}));if(u.endsWith('billing_portal/sessions'))return new Response(JSON.stringify({url:'https://billing.stripe.com/p/session/1'}));}return realFetch(u,init)};
 const env={STRIPE_SECRET_KEY:'sk_test_x',STRIPE_WEBHOOK_SECRET:'whsec_test',STRIPE_PRICE_FULL_MONTHLY:'price_fm',STRIPE_PRICE_FULL_YEARLY:'price_fy',STRIPE_PRICE_BASIC_MONTHLY:'price_bm',STRIPE_PRICE_BASIC_YEARLY:'price_by',
  ACCOUNTS:{idFromName:()=>1,get:()=>acct},ASSETS:{fetch:async r=>new Response('PAGE '+new URL(r.url).pathname)}};
 let cookie='';
 const go=async(path,body,method)=>{const h={'Content-Type':'application/json',Origin:'https://drakensteel.com'};if(cookie)h.Cookie=cookie;const r=await W.fetch(new Request('https://drakensteel.com'+path,{method:method||(body?'POST':'GET'),headers:h,body:body?JSON.stringify(body):undefined}),env,{});const sc=r.headers.get('Set-Cookie');if(sc){const m=sc.match(/ds_acct=([^;]*)/);cookie=m&&m[1]?'ds_acct='+m[1]:''}return [r,await r.json().catch(()=>null)]};
 let [r,j]=await go('/api/account/me');ck('signed out at first',r.status===401);
 [r,j]=await go('/api/account/signup',{email:'bad',password:'longenough'});ck('bad email refused',r.status===400);
 [r,j]=await go('/api/account/signup',{email:'dm@example.com',password:'short'});ck('short password refused',r.status===400);
 [r,j]=await go('/api/account/signup',{email:'DM@Example.com',password:'correct horse'});ck('sign up',r.status===200&&j.email==='dm@example.com'&&j.plan.tier===0&&cookie);
 ck('cookie is HttpOnly',/HttpOnly; Secure/.test(r.headers.get('Set-Cookie')));
 ck('password not stored plainly',![...mem.values()].some(v=>JSON.stringify(v).includes('correct horse')));
 [r,j]=await go('/api/account/signup',{email:'dm@example.com',password:'another one'});ck('no duplicate account',r.status===409);
 [r,j]=await go('/api/account/verify',{password:'wrong pass'});ck('verify wrong',r.status===401);
 [r,j]=await go('/api/account/verify',{password:'correct horse'});ck('verify right',r.status===200&&j.ok===1);
 [r,j]=await go('/api/account/logout',{});ck('logout',r.status===200&&!cookie);
 [r,j]=await go('/api/account/verify',{password:'correct horse'});ck('verify signed out',r.status===401&&j.signedOut===1);
 [r,j]=await go('/api/account/login',{email:'dm@example.com',password:'wrong password'});ck('wrong password',r.status===401&&!cookie);
 [r,j]=await go('/api/account/login',{email:'dm@example.com',password:'correct horse'});ck('sign in',r.status===200&&cookie);
 const uid=mem.get('u:dm@example.com').id;
 [r,j]=await go('/api/account/checkout',{tier:'full',period:'y'});const cs=stripeCalls.find(c=>c[0]==='checkout/sessions');
 ck('checkout url',j&&j.url==='https://checkout.stripe.com/c/pay/cs_test_1');ck('checkout uses yearly Full price',cs&&cs[1]['line_items[0][price]']==='price_fy'&&cs[1].mode==='subscription');
 ck('checkout tied to account',cs&&cs[1].client_reference_id===uid&&cs[1].customer_email==='dm@example.com'&&cs[1]['subscription_data[metadata][account]']===uid);ck('no tax by default',cs&&!cs[1]['automatic_tax[enabled]']&&!cs[1].billing_address_collection);ck('secret key sent only to stripe',cs&&cs[2]==='Bearer sk_test_x');
 env.STRIPE_TAX='on';{const n0=stripeCalls.length;await go('/api/account/checkout',{tier:'basic',period:'m'});const c2=stripeCalls.slice(n0).find(c=>c[0]==='checkout/sessions');ck('tax when switched on',c2&&c2[1]['automatic_tax[enabled]']==='true'&&c2[1].billing_address_collection==='required'&&c2[1]['line_items[0][price]']==='price_bm');}delete env.STRIPE_TAX;
 // webhook
 const hook=async(ev,secret)=>{const raw=JSON.stringify(ev),t=Math.floor(Date.now()/1000),sig=nodeCrypto.createHmac('sha256',secret||'whsec_test').update(t+'.'+raw).digest('hex');const rr=await W.fetch(new Request('https://drakensteel.com/api/stripe',{method:'POST',headers:{'Stripe-Signature':'t='+t+',v1='+sig},body:raw}),env,{});return rr.status};
 ck('forged webhook refused',await hook({type:'customer.subscription.created',data:{object:{}}},'wrong')===400);
 ck('checkout completed',await hook({type:'checkout.session.completed',data:{object:{client_reference_id:uid,customer:'cus_1',subscription:'sub_1',customer_details:{email:'dm@example.com'}}}})===200);
 const now=Math.floor(Date.now()/1000);
 let evn=now;const sub=(status,extra)=>({created:++evn,type:'customer.subscription.updated',data:{object:Object.assign({id:'sub_1',customer:'cus_1',status,metadata:{account:uid},cancel_at_period_end:false,current_period_end:now+86400*365,items:{data:[{price:{id:'price_fy',recurring:{interval:'year'}}}]}},extra||{})}});
 await hook(sub('active'));[r,j]=await go('/api/account/me');ck('plan is Full after paying',j.plan.tier===2&&j.plan.active&&j.plan.period==='y'&&j.plan.status==='active');
 [r,j]=await go('/api/account/portal',{});ck('billing portal',j.url==='https://billing.stripe.com/p/session/1'&&stripeCalls.some(c=>c[0]==='billing_portal/sessions'&&c[1].customer==='cus_1'));
 await hook(sub('active',{items:{data:[{price:{id:'price_bm',recurring:{interval:'month'}}}]}}));[r,j]=await go('/api/account/me');ck('downgrade to Basic',j.plan.tier===1&&j.plan.period==='m');
 await hook(sub('active',{cancel_at_period_end:true,cancel_at:now+86400*20}));[r,j]=await go('/api/account/me');ck('cancelled stays on until the end',j.plan.status==='cancelled'&&j.plan.active&&j.plan.tier===2&&!!j.plan.ends);
 await hook(sub('past_due'));[r,j]=await go('/api/account/me');ck('payment failed keeps plan, offers card update',j.plan.active&&j.plan.updatePay);
 await hook({created:++evn,type:'customer.subscription.deleted',data:{object:{id:'sub_1',customer:'cus_1',status:'canceled',metadata:{},items:{data:[{price:{id:'price_bm'}}]}}}});[r,j]=await go('/api/account/me');ck('ended goes to Free',j.plan.tier===0&&!j.plan.active);
 const old=sub('active');old.created=now-100;await hook(old);[r,j]=await go('/api/account/me');ck('late old event ignored',j.plan.tier===0);
 // bought with an email that has no account yet
 await hook({type:'customer.subscription.created',data:{object:{id:'sub_2',customer:'cus_2',status:'active',metadata:{},current_period_end:now+9e5,items:{data:[{price:{id:'price_fm'}}]}}}});
 [r,j]=await go('/api/account/cloud',{code:'FORGE-ABCD-EFGH-JKLM-NPQR-STUV'},'PUT');ck('sync code saved',r.status===200);
 [r,j]=await go('/api/account/me');ck('sync code returned',j.cloud==='FORGE-ABCD-EFGH-JKLM-NPQR-STUV');
 [r,j]=await go('/api/account/cloud',{code:'nope'},'PUT');ck('bad sync code refused',r.status===400);
 // other origin
 const xo=await W.fetch(new Request('https://drakensteel.com/api/account/login',{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json'},body:'{}'}),env,{});ck('other site refused',xo.status===403);
 // lockout after 10 wrong tries
 const c0=cookie;cookie='';for(let i=0;i<10;i++)await go('/api/account/login',{email:'dm@example.com',password:'nope'+i});[r,j]=await go('/api/account/login',{email:'dm@example.com',password:'correct horse'});ck('locked after 10 wrong tries',r.status===429);cookie=c0;
 // change password signs out other sessions
 [r,j]=await go('/api/account/password',{old:'correct horse',password:'new password 1'});ck('change password',r.status===200);
 [r,j]=await go('/api/account/delete',{password:'wrong'});ck('delete needs password',r.status===401);
 [r,j]=await go('/api/account/delete',{password:'new password 1'});ck('delete',r.status===200&&!mem.has('u:dm@example.com'));
 [r,j]=await go('/api/account/me');ck('signed out after delete',r.status===401);
 // pages
 let pr=await W.fetch(new Request('https://drakensteel.com/account'),env,{});ck('account page',/PAGE \/account/.test(await pr.text()));
 pr=await W.fetch(new Request('https://drakensteel.com/app'),Object.assign({DM_PASSWORD:'x'},env),{});ck('buyer forge needs no DM password',pr.status===200&&/PAGE \/Demo/.test(await pr.text()));
 globalThis.fetch=realFetch;
 if(bad.length)console.log('FAIL',bad);else console.log('pass');console.log('errs',errs);
})().catch(e=>{console.log('FAIL',e.stack)});
