// Subscriptions with Lemon Squeezy (and Gumroad): server check and the DM page's renew flow.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
const {chromium}=require('playwright');
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 // ---- server: load the worker as a module and fake the store
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-worker-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const W=(await import('file://'+tmp)).default;fs.unlinkSync(tmp);
 let reply=null;global.fetch=async()=>({ok:true,json:async()=>reply});
 const call=async(env,key)=>{const r=await W.fetch(new Request('https://forge.example/api/license',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://forge.example'},body:JSON.stringify({key:key||'ABCD-1234-EFGH-5678'})}),env,{});return r.json()};
 const LS={LICENSE_PROVIDER:'lemonsqueezy',LICENSE_PRODUCT:'101,102',LICENSE_PRODUCT_BASIC:'201,202',LICENSE_STORE:'9',LICENSE_PORTAL_URL:'https://shop.example/billing',LICENSE_BUY_URL:'https://shop.example/full',LICENSE_TRIAL_DAYS:'14',LICENSE_PROMO:'Founder price: half off'};
 const ls=(st,pid,store,valid)=>({valid:valid!==undefined?valid:st==='active',license_key:{status:st},meta:{product_id:pid,store_id:store||9,variant_name:'Yearly'}});
 reply=ls('active',102);let r=await call(LS);ck('ls full yearly',r.ok&&r.tier==='full'&&r.plan==='Yearly'&&r.exp>Date.now()+6*864e5&&r.exp<Date.now()+8*864e5);
 reply=ls('active',201);r=await call(LS);ck('ls basic',r.ok&&r.tier==='basic');
 reply=ls('expired',101,9,false);r=await call(LS);ck('ls ended',!r.ok&&r.ended&&r.portal==='https://shop.example/billing'&&/ended/.test(r.why));
 reply=ls('disabled',101,9,false);r=await call(LS);ck('ls disabled',!r.ok&&!r.ended&&/turned this key off/.test(r.why));
 reply=ls('active',101,7);r=await call(LS);ck('ls other store',!r.ok&&/different product/.test(r.why));
 reply=ls('active',555);r=await call(LS);ck('ls other product',!r.ok&&/different product/.test(r.why));
 reply={valid:false,error:'license_key not found.'};r=await call(LS);ck('ls unknown',!r.ok&&!r.ended);
 const gi=await (await W.fetch(new Request('https://forge.example/api/license'),LS,{})).json();ck('info',gi.on&&gi.trial===14&&gi.promo&&gi.buy);
 const GR={LICENSE_PROVIDER:'gumroad',LICENSE_PRODUCT:'fullP'};
 reply={success:true,purchase:{recurrence:'monthly'}};r=await call(GR);ck('gr ok',r.ok&&r.tier==='full');
 reply={success:true,purchase:{subscription_ended_at:'2020-01-01T00:00:00Z'}};r=await call(GR);ck('gr ended',!r.ok&&r.ended);
 reply={success:true,purchase:{subscription_failed_at:'2020-01-01T00:00:00Z'}};r=await call(GR);ck('gr failed',!r.ok&&r.ended);
 reply={success:true,purchase:{subscription_cancelled_at:'2020-01-01T00:00:00Z',subscription_ended_at:'2999-01-01T00:00:00Z'}};r=await call(GR);ck('gr cancelled still paid',r.ok);
 // ---- DM page (sellable edition)
 const b=await chromium.launch();const c=await b.newContext({viewport:{width:1400,height:900}});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+ROOT+'core/GrandForge.html');await p.waitForTimeout(3500);
 const o=await p.evaluate(async()=>{const w=t=>new Promise(r=>setTimeout(r,t));const res={};let next={ok:false,ended:true,tier:'full',portal:'https://shop.example/billing',buy:'https://shop.example/full'};
  window.SITE={ready:Promise.resolve({license:1}),relayUrl:()=>'wss://relay.invalid/t',license:async()=>next,licenseInfo:async()=>({on:1,trial:14,promo:'Founder price',buy:'https://shop.example/full',portal:'https://shop.example/billing'})};
  localStorage.setItem(LICK,JSON.stringify({key:'ABCD-1234-EFGH-5678',exp:Date.now()-1000,tier:'full'}));licGate();await w(400);
  const L1=licState();res.lapsed={T:U6T,ended:!!L1.ended,key:L1.key,dlg:/subscription has ended/i.test(document.body.innerText),renew:!!document.querySelector('a[href="https://shop.example/billing"]')};closeEb();
  // reload soon after: no new check, still Free, no second dialog
  licGate();await w(300);res.again={T:U6T,dlg:/subscription has ended/i.test(document.body.innerText)};
  // renewed: six hours later the key works again
  next={ok:true,tier:'full',plan:'Monthly',exp:Date.now()+7*864e5};const L2=licState();L2.at=Date.now()-7*36e5;localStorage.setItem(LICK,JSON.stringify(L2));licGate();await w(400);res.back={T:U6T,ended:!!licState().ended};
  // upgrade card shows links, trial and status
  u6Up(2);await w(300);const t=document.body.innerText;res.card={trial:/14 days/.test(t),promo:/Founder price/.test(t),status:/Key on this device/.test(t),buy:!!document.querySelector('a[href="https://shop.example/full"]')};closeEb();
  // store unreachable: three days of grace, then Free
  next={ok:false,retry:true};localStorage.setItem(LICK,JSON.stringify({key:'K-1234567',exp:Date.now()-2*864e5,tier:'basic'}));licGate();await w(300);res.grace=U6T;
  localStorage.setItem(LICK,JSON.stringify({key:'K-1234567',exp:Date.now()-4*864e5,tier:'basic'}));U6P=null;licGate();await w(300);res.graceOver=U6T;
  return res});
 console.log(JSON.stringify(o));
 ck('lapsed to free, key kept',o.lapsed.T===0&&o.lapsed.ended&&o.lapsed.key&&o.lapsed.dlg&&o.lapsed.renew);
 ck('no repeat',o.again.T===0&&!o.again.dlg);ck('renewed',o.back.T===2&&!o.back.ended);
 ck('card',o.card.trial&&o.card.promo&&o.card.status&&o.card.buy);ck('grace',o.grace===1&&o.graceOver===0);
 await b.close();console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs))})();
