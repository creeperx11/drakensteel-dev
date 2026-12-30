// Gumroad billing for accounts: product links, key-protected notices checked back with Gumroad, tiers, cancel/end/restart, manage link, setup.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w8-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const mem=new Map();const storage={get:async k=>mem.has(k)?structuredClone(mem.get(k)):undefined,put:async(k,v)=>{if(typeof k==='object')for(const x in k)mem.set(x,structuredClone(k[x]));else mem.set(k,structuredClone(v))},delete:async k=>{(Array.isArray(k)?k:[k]).forEach(x=>mem.delete(x))},list:async({prefix})=>new Map([...mem].filter(([k])=>k.startsWith(prefix)))};
 const acct=new M.Accounts({storage});
 const sales={},calls=[],subsReg=[];const realFetch=globalThis.fetch;
 globalThis.fetch=async(u,init)=>{u=String(u);if(u.startsWith('https://api.gumroad.com/v2/')){calls.push([u,init&&init.method,init&&init.body?String(init.body):'']);
   const tokOk=(u+String(init&&init.body||'')).includes('access_token=gtok');if(!tokOk)return new Response(JSON.stringify({success:false,message:'bad token'}),{status:401});
   let m=u.match(/\/sales\/([^?]+)/);if(m){const s=sales[decodeURIComponent(m[1])];return s?new Response(JSON.stringify({success:true,sale:s})):new Response(JSON.stringify({success:false,message:'not found'}),{status:404})}
   if(/resource_subscriptions/.test(u)){if(init&&init.method==='PUT'){subsReg.push(new URLSearchParams(String(init.body)).get('post_url'));return new Response(JSON.stringify({success:true}))}return new Response(JSON.stringify({success:true,resource_subscriptions:[]}))}
   return new Response(JSON.stringify({success:true}))}
  if(/paddle|stripe|lemonsqueezy/.test(u))throw new Error('other provider called '+u);return realFetch(u,init)};
 const env={GUMROAD_PRODUCT_URL_BASIC:'https://drakensteel.gumroad.com/l/basic',GUMROAD_PRODUCT_URL_FULL:'https://drakensteel.gumroad.com/l/fulldm',GUMROAD_PING_KEY:'pingkey123',GUMROAD_ACCESS_TOKEN:'gtok',GUMROAD_SELLER_ID:'sel1',
  PADDLE_CLIENT_TOKEN:'live_x',PADDLE_PRICE_FULL_MONTHLY:'pri_fm',STRIPE_SECRET_KEY:'sk_test_x',ACCOUNTS:{idFromName:()=>1,get:()=>acct},ASSETS:{fetch:async r=>new Response('PAGE')}};
 let cookie='';
 const go=async(path,body,method)=>{const h={'Content-Type':'application/json',Origin:'https://drakensteel.com'};if(cookie)h.Cookie=cookie;const r=await W.fetch(new Request('https://drakensteel.com'+path,{method:method||(body?'POST':'GET'),headers:h,body:body?JSON.stringify(body):undefined}),env,{});const sc=r.headers.get('Set-Cookie');if(sc){const m=sc.match(/ds_acct=([^;]*)/);cookie=m&&m[1]?'ds_acct='+m[1]:''}return [r,await r.json().catch(()=>null)]};
 let [r,j]=await go('/api/account/signup',{email:'dm@example.com',password:'correct horse'});ck('gumroad wins over other providers',j.checkout.provider==='gumroad'&&j.checkout.basicY&&j.checkout.fullM);
 const uid=mem.get('u:dm@example.com').id;
 [r,j]=await go('/api/account/checkout',{tier:'basic',period:'y'});const cu=j.url?new URL(j.url):null;ck('checkout link',cu&&cu.origin+cu.pathname==='https://drakensteel.gumroad.com/l/basic'&&cu.searchParams.get('account')===uid&&cu.searchParams.get('recurrence')==='yearly'&&cu.searchParams.get('wanted')==='true'&&cu.searchParams.get('email')==='dm@example.com');
 const ping=async(form,key,ev)=>{const b=new URLSearchParams(form);const r=await W.fetch(new Request('https://drakensteel.com/api/gumroad?key='+(key||'pingkey123')+(ev?'&ev='+ev:''),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:b.toString()}),env,{});return [r.status,await r.json().catch(()=>null)]};
 ck('wrong key refused',(await ping({sale_id:'s1'},'nope'))[0]===401);
 ck('wrong seller refused',(await ping({sale_id:'s1',seller_id:'other'}))[0]===403);
 ck('forged sale (unknown to Gumroad) refused',(await ping({sale_id:'fake','url_params[account]':uid,subscription_id:'sub9',seller_id:'sel1'}))[0]>=400);
 [r,j]=await go('/api/account/me');ck('forged sale gave nothing',j.plan.tier===0);
 sales.s1={id:'s1',email:'dm@example.com',product_id:'p_basic',product_permalink:'basic',subscription_id:'sub1',recurrence:'yearly',created_at:new Date(Date.now()-1000).toISOString(),refunded:false};
 let [st]=await ping({sale_id:'s1',seller_id:'sel1','url_params[account]':uid,product_permalink:'basic'});ck('sale ok',st===200);
 [r,j]=await go('/api/account/me');ck('Basic yearly on',j.plan.tier===1&&j.plan.active&&j.plan.period==='y'&&j.plan.renews>new Date(Date.now()+300*864e5).toISOString());
 [r,j]=await go('/api/account/checkout',{tier:'full',period:'m'});ck('switch asks to cancel first',r.status===409);
 [r,j]=await go('/api/account/checkout',{tier:'basic',period:'y'});ck('same plan refused',r.status===400);
 [r,j]=await go('/api/account/portal',{});ck('manage link',j.url==='https://app.gumroad.com/subscriptions/sub1/manage');
 await ping({subscription_id:'sub1'},null,'cancellation');[r,j]=await go('/api/account/me');ck('cancelled keeps access to renewal',j.plan.status==='cancelled'&&j.plan.active&&j.plan.ends>new Date(Date.now()+300*864e5).toISOString());
 await ping({subscription_id:'sub1'},null,'subscription_restarted');[r,j]=await go('/api/account/me');ck('restarted',j.plan.status==='active'&&j.plan.active);
 await ping({subscription_id:'sub1','new_plan[tier][name]':'Full DM','new_plan[recurrence]':'monthly'},null,'subscription_updated');[r,j]=await go('/api/account/me');ck('updated to Full monthly',j.plan.tier===2&&j.plan.period==='m');
 await ping({subscription_id:'sub1'},null,'subscription_ended');[r,j]=await go('/api/account/me');ck('ended is Free',j.plan.tier===0&&!j.plan.active);
 ck('one-off sale ignored',(sales.s2={id:'s2',email:'x@example.com',product_id:'p'},(await ping({sale_id:'s2'}))[1].ignored));
 // bought before signing up: linked by email
 sales.s3={id:'s3',email:'early@example.com',product_permalink:'fulldm',subscription_id:'sub3',recurrence:'monthly',created_at:new Date().toISOString()};
 await ping({sale_id:'s3',product_permalink:'fulldm'});cookie='';[r,j]=await go('/api/account/signup',{email:'early@example.com',password:'another pass'});ck('early purchase linked as Full',j.plan.active&&j.plan.tier===2);
 // refunded sale (re-sent) turns it off
 sales.s3.refunded=true;await ping({sale_id:'s3'});[r,j]=await go('/api/account/me');ck('refund turns off',!j.plan.active);
 // setup registers the notices
 const sr=await W.fetch(new Request('https://drakensteel.com/api/gumroad/setup?key=pingkey123'),env,{});const sj=await sr.json();ck('setup registers all',sj.ok&&subsReg.length===6&&subsReg.every(x=>x.startsWith('https://drakensteel.com/api/gumroad?key=pingkey123&ev=')));
 ck('setup needs key',(await W.fetch(new Request('https://drakensteel.com/api/gumroad/setup?key=x'),env,{})).status===401);
 const h=await (await W.fetch(new Request('https://drakensteel.com/api/health'),env,{})).json();ck('health',h.billing==='gumroad'&&h.gumroadMissing.length===0&&!JSON.stringify(h).includes('gtok'));
 globalThis.fetch=realFetch;
 if(bad.length)console.log('FAIL',bad);else console.log('pass');console.log('errs',errs);
})().catch(e=>{console.log('FAIL',e.stack)});
