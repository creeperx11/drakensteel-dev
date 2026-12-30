// Lemon Squeezy billing for accounts: checkout link with email + account id, signed webhook turns the plan on, Basic vs Full, cancel, expire, billing page.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');const nodeCrypto=require('crypto');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w6-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const mem=new Map();const storage={get:async k=>mem.has(k)?structuredClone(mem.get(k)):undefined,put:async(k,v)=>{if(typeof k==='object')for(const x in k)mem.set(x,structuredClone(k[x]));else mem.set(k,structuredClone(v))},delete:async k=>{(Array.isArray(k)?k:[k]).forEach(x=>mem.delete(x))},list:async({prefix})=>new Map([...mem].filter(([k])=>k.startsWith(prefix)))};
 const acct=new M.Accounts({storage});
 const lsCalls=[];const realFetch=globalThis.fetch;
 globalThis.fetch=async(u,init)=>{u=String(u);if(u.startsWith('https://api.lemonsqueezy.com/')){lsCalls.push([u,init.headers.Authorization]);return new Response(JSON.stringify({data:{attributes:{urls:{customer_portal:'https://drakensteel.lemonsqueezy.com/billing?fresh=1'}}}}))}if(u.startsWith('https://api.stripe.com/'))throw new Error('stripe must not be called');return realFetch(u,init)};
 const env={LEMON_CHECKOUT_FULL_MONTHLY:'https://drakensteel.lemonsqueezy.com/buy/full-m',LEMON_CHECKOUT_FULL_YEARLY:'https://drakensteel.lemonsqueezy.com/buy/full-y',LEMON_CHECKOUT_BASIC_MONTHLY:'https://drakensteel.lemonsqueezy.com/buy/basic-m',LEMON_CHECKOUT_BASIC_YEARLY:'https://drakensteel.lemonsqueezy.com/buy/basic-y',
  LEMON_WEBHOOK_SECRET:'ls_secret',LEMON_VARIANT_BASIC:'111,112',STRIPE_SECRET_KEY:'sk_test_should_not_be_used',ACCOUNTS:{idFromName:()=>1,get:()=>acct}};
 let cookie='';
 const go=async(path,body,method)=>{const h={'Content-Type':'application/json',Origin:'https://drakensteel.com'};if(cookie)h.Cookie=cookie;const r=await W.fetch(new Request('https://drakensteel.com'+path,{method:method||(body?'POST':'GET'),headers:h,body:body?JSON.stringify(body):undefined}),env,{});const sc=r.headers.get('Set-Cookie');if(sc){const m=sc.match(/ds_acct=([^;]*)/);cookie=m&&m[1]?'ds_acct='+m[1]:''}return [r,await r.json().catch(()=>null)]};
 let [r,j]=await go('/api/account/signup',{email:'dm@example.com',password:'correct horse'});ck('sign up',r.status===200);
 ck('checkout says lemon',j.checkout.provider==='lemon'&&j.checkout.fullY);
 const uid=mem.get('u:dm@example.com').id;
 [r,j]=await go('/api/account/checkout',{tier:'basic',period:'y'});const q=new URL(j.url);
 ck('basic yearly link',q.origin+q.pathname==='https://drakensteel.lemonsqueezy.com/buy/basic-y');ck('email filled in',q.searchParams.get('checkout[email]')==='dm@example.com');ck('account passed',q.searchParams.get('checkout[custom][account]')===uid);ck('comes back to account',q.searchParams.get('checkout[success_url]')==='https://drakensteel.com/account?paid=1');
 const hook=async(ev,secret)=>{const raw=JSON.stringify(ev),sig=nodeCrypto.createHmac('sha256',secret||'ls_secret').update(raw).digest('hex');return (await W.fetch(new Request('https://drakensteel.com/api/lemon',{method:'POST',headers:{'X-Signature':sig,'Content-Type':'application/json'},body:raw}),env,{})).status};
 let t=Date.now();const iso=x=>new Date(x).toISOString();
 const sub=(event,attrs)=>({meta:{event_name:event,custom_data:{account:uid}},data:{type:'subscriptions',id:'9001',attributes:Object.assign({status:'active',variant_id:112,variant_name:'Yearly',product_id:5,product_name:'DRAKENSTEEL Basic',user_email:'dm@example.com',renews_at:iso(t+365*864e5),ends_at:null,trial_ends_at:null,cancelled:false,updated_at:iso(t+=1000),urls:{customer_portal:'https://drakensteel.lemonsqueezy.com/billing?old=1',update_payment_method:'https://drakensteel.lemonsqueezy.com/pay'}},attrs||{})}});
 ck('forged webhook refused',await hook(sub('subscription_created'),'wrong')===401);
 ck('created',await hook(sub('subscription_created'))===200);
 [r,j]=await go('/api/account/me');ck('Basic yearly on',j.plan.tier===1&&j.plan.active&&j.plan.period==='y'&&j.plan.portal);
 await hook(sub('subscription_updated',{variant_id:201,variant_name:'Monthly',product_name:'DRAKENSTEEL Full DM'}));[r,j]=await go('/api/account/me');ck('upgrade to Full',j.plan.tier===2&&j.plan.period==='m');
 [r,j]=await go('/api/account/portal',{});ck('billing page without api key uses stored link',j.url==='https://drakensteel.lemonsqueezy.com/billing?old=1');
 env.LEMON_API_KEY='ls_api';[r,j]=await go('/api/account/portal',{});ck('fresh billing link with api key',j.url==='https://drakensteel.lemonsqueezy.com/billing?fresh=1'&&lsCalls[0][0].endsWith('/subscriptions/9001')&&lsCalls[0][1]==='Bearer ls_api');
 [r,j]=await go('/api/account/checkout',{tier:'full',period:'m'});ck('paying customer goes to billing page',j.url==='https://drakensteel.lemonsqueezy.com/billing?fresh=1');
 await hook(sub('subscription_cancelled',{variant_id:201,product_name:'DRAKENSTEEL Full DM',status:'cancelled',cancelled:true,ends_at:iso(Date.now()+20*864e5)}));[r,j]=await go('/api/account/me');ck('cancelled stays on until end',j.plan.active&&j.plan.status==='cancelled'&&j.plan.tier===2);
 const late=sub('subscription_updated',{status:'active'});late.data.attributes.updated_at=iso(t-60000);await hook(late);[r,j]=await go('/api/account/me');ck('late event ignored',j.plan.status==='cancelled');
 await hook(sub('subscription_expired',{variant_id:201,product_name:'DRAKENSTEEL Full DM',status:'expired',ends_at:iso(Date.now()-1000)}));[r,j]=await go('/api/account/me');ck('expired is Free',j.plan.tier===0&&!j.plan.active);
 ck('order events ignored',await hook({meta:{event_name:'order_created'},data:{type:'orders',id:'1',attributes:{}}})===200);
 // bought before signing up: parked by email, linked at sign-up
 const early=sub('subscription_created',{user_email:'new@example.com'});early.meta.custom_data={};await hook(early);
 cookie='';[r,j]=await go('/api/account/signup',{email:'new@example.com',password:'another pass'});ck('plan linked at sign up',j.plan.active&&j.plan.tier===1);
 globalThis.fetch=realFetch;
 if(bad.length)console.log('FAIL',bad);else console.log('pass');console.log('errs',errs);
})().catch(e=>{console.log('FAIL',e.stack)});
