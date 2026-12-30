// Paddle billing for accounts: checkout config, signed webhook, Basic/Full, scheduled cancel, expiry, plan change, billing page, account-page CSP.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');const nodeCrypto=require('crypto');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w7-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const mem=new Map();const storage={get:async k=>mem.has(k)?structuredClone(mem.get(k)):undefined,put:async(k,v)=>{if(typeof k==='object')for(const x in k)mem.set(x,structuredClone(k[x]));else mem.set(k,structuredClone(v))},delete:async k=>{(Array.isArray(k)?k:[k]).forEach(x=>mem.delete(x))},list:async({prefix})=>new Map([...mem].filter(([k])=>k.startsWith(prefix)))};
 const acct=new M.Accounts({storage});
 const calls=[];const realFetch=globalThis.fetch;
 globalThis.fetch=async(u,init)=>{u=String(u);if(/^https:\/\/(sandbox-)?api\.paddle\.com\//.test(u)){calls.push([u,init.method,init.body?JSON.parse(init.body):null,init.headers.Authorization]);
   if(/portal-sessions$/.test(u))return new Response(JSON.stringify({data:{urls:{general:{overview:'https://sandbox-customer-portal.paddle.com/cpl_1'}}}}));
   if(/\/customers\/ctm_2$/.test(u))return new Response(JSON.stringify({data:{email:'early@example.com'}}));
   return new Response(JSON.stringify({data:{}}))}
  if(/stripe|lemonsqueezy/.test(u))throw new Error('other provider called');return realFetch(u,init)};
 const env={PADDLE_CLIENT_TOKEN:'test_clienttoken',PADDLE_ENV:'sandbox',PADDLE_API_KEY:'pdl_key',PADDLE_WEBHOOK_SECRET:'pdl_ntfset_secret',PADDLE_PRICE_BASIC_MONTHLY:'pri_bm',PADDLE_PRICE_BASIC_YEARLY:'pri_by',PADDLE_PRICE_FULL_MONTHLY:'pri_fm',PADDLE_PRICE_FULL_YEARLY:'pri_fy',
  LEMON_CHECKOUT_FULL_MONTHLY:'https://x.lemonsqueezy.com/buy/a',STRIPE_SECRET_KEY:'sk_test_x',ACCOUNTS:{idFromName:()=>1,get:()=>acct},ASSETS:{fetch:async r=>new Response('PAGE',{headers:{'Content-Security-Policy':"default-src 'self'"}})}};
 let cookie='';
 const go=async(path,body,method)=>{const h={'Content-Type':'application/json',Origin:'https://drakensteel.com'};if(cookie)h.Cookie=cookie;const r=await W.fetch(new Request('https://drakensteel.com'+path,{method:method||(body?'POST':'GET'),headers:h,body:body?JSON.stringify(body):undefined}),env,{});const sc=r.headers.get('Set-Cookie');if(sc){const m=sc.match(/ds_acct=([^;]*)/);cookie=m&&m[1]?'ds_acct='+m[1]:''}return [r,await r.json().catch(()=>null)]};
 let [r,j]=await go('/api/account/signup',{email:'dm@example.com',password:'correct horse'});ck('paddle wins over other providers',j.checkout.provider==='paddle');
 const uid=mem.get('u:dm@example.com').id;
 [r,j]=await go('/api/account/checkout',{tier:'full',period:'y'});ck('checkout config',j.paddle&&j.paddle.price==='pri_fy'&&j.paddle.env==='sandbox'&&j.paddle.token==='test_clienttoken'&&j.paddle.email==='dm@example.com'&&j.paddle.account===uid&&!JSON.stringify(j).includes('pdl_key'));
 const hook=async(ev,secret,ts)=>{const raw=JSON.stringify(ev),t=ts||Math.floor(Date.now()/1000),h=nodeCrypto.createHmac('sha256',secret||'pdl_ntfset_secret').update(t+':'+raw).digest('hex');return (await W.fetch(new Request('https://drakensteel.com/api/paddle',{method:'POST',headers:{'Paddle-Signature':'ts='+t+';h1='+h},body:raw}),env,{})).status};
 let t=Date.now();const iso=x=>new Date(x).toISOString();
 const sub=(type,data)=>({event_type:type,occurred_at:iso(t),data:Object.assign({id:'sub_1',status:'active',customer_id:'ctm_1',custom_data:{account:uid},items:[{price:{id:'pri_fy',billing_cycle:{interval:'year',frequency:1}}}],next_billed_at:iso(t+365*864e5),scheduled_change:null,updated_at:iso(t+=1000),management_urls:{update_payment_method:'https://pay.example/upd'}},data||{})});
 ck('forged webhook refused',await hook(sub('subscription.created'),'wrong')===401);
 ck('old timestamp refused',await hook(sub('subscription.created'),null,Math.floor(Date.now()/1000)-3600)===401);
 ck('created',await hook(sub('subscription.created'))===200);
 [r,j]=await go('/api/account/me');ck('Full yearly on',j.plan.tier===2&&j.plan.active&&j.plan.period==='y'&&j.plan.portal);
 [r,j]=await go('/api/account/portal',{});const pc=calls.find(c=>/portal-sessions$/.test(c[0]));ck('billing page',j.url==='https://sandbox-customer-portal.paddle.com/cpl_1'&&pc&&pc[0].startsWith('https://sandbox-api.paddle.com/customers/ctm_1/')&&pc[2].subscription_ids[0]==='sub_1'&&pc[3]==='Bearer pdl_key');
 [r,j]=await go('/api/account/checkout',{tier:'basic',period:'m'});const pa=calls.find(c=>c[1]==='PATCH');ck('plan change via api',j.changed===1&&pa&&pa[0].endsWith('/subscriptions/sub_1')&&pa[2].items[0].price_id==='pri_bm'&&pa[2].proration_billing_mode==='prorated_immediately');
 await hook(sub('subscription.updated',{items:[{price:{id:'pri_bm',billing_cycle:{interval:'month'}}}]}));[r,j]=await go('/api/account/me');ck('now Basic monthly',j.plan.tier===1&&j.plan.period==='m');
 [r,j]=await go('/api/account/checkout',{tier:'basic',period:'m'});ck('same plan refused',r.status===400);
 await hook(sub('subscription.updated',{items:[{price:{id:'pri_bm'}}],scheduled_change:{action:'cancel',effective_at:iso(Date.now()+20*864e5)}}));[r,j]=await go('/api/account/me');ck('scheduled cancel stays on',j.plan.status==='cancelled'&&j.plan.active&&!!j.plan.ends);
 const late=sub('subscription.updated',{items:[{price:{id:'pri_bm'}}]});late.data.updated_at=iso(t-60000);await hook(late);[r,j]=await go('/api/account/me');ck('late event ignored',j.plan.status==='cancelled');
 await hook(sub('subscription.updated',{status:'past_due',items:[{price:{id:'pri_bm'}}]}));[r,j]=await go('/api/account/me');ck('past due keeps plan + card update',j.plan.active&&j.plan.updatePay);
 await hook(sub('subscription.canceled',{status:'canceled',canceled_at:iso(Date.now()),items:[{price:{id:'pri_bm'}}]}));[r,j]=await go('/api/account/me');ck('canceled is Free',j.plan.tier===0&&!j.plan.active);
 ck('transactions ignored',await hook({event_type:'transaction.completed',data:{}})===200);
 // bought before the account existed: looked up by customer email, linked at sign-up
 await hook({event_type:'subscription.created',data:{id:'sub_2',status:'active',customer_id:'ctm_2',custom_data:null,items:[{price:{id:'pri_fm'}}],updated_at:iso(Date.now())}});
 cookie='';[r,j]=await go('/api/account/signup',{email:'early@example.com',password:'another pass'});ck('early purchase linked',j.plan.active&&j.plan.tier===2);
 // CSP on the account page allows Paddle only there
 const pg=await W.fetch(new Request('https://drakensteel.com/account'),env,{});const csp=pg.headers.get('Content-Security-Policy')||'';ck('account CSP allows paddle',/cdn\.paddle\.com/.test(csp)&&/frame-src https:\/\/buy\.paddle\.com/.test(csp)&&/frame-ancestors 'none'/.test(csp));
 const pg2=await W.fetch(new Request('https://drakensteel.com/app'),env,{});ck('other pages keep their CSP',!/paddle/.test(pg2.headers.get('Content-Security-Policy')||''));
 globalThis.fetch=realFetch;
 if(bad.length)console.log('FAIL',bad);else console.log('pass');console.log('errs',errs);
})().catch(e=>{console.log('FAIL',e.stack)});
