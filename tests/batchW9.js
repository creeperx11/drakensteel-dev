// The Discord bot posts each newly finished item to the channels linked to that forge.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');const nc=require('crypto');
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w9-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const store=()=>{const m=new Map();return{get:async k=>m.get(k),put:async(k,v)=>m.set(k,v),delete:async k=>m.delete(k),list:async o=>new Map([...m].filter(([k])=>!o||!o.prefix||k.startsWith(o.prefix))),setAlarm:async()=>{},deleteAll:async()=>m.clear()}};
 const ns=Cls=>{const objs={};return{idFromName:n=>n,get:id=>{if(!objs[id])objs[id]=new Cls({storage:store()});return{fetch:r=>objs[id].fetch(r)}}}};
 const kp=await nc.webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const pub=Buffer.from(await nc.webcrypto.subtle.exportKey('raw',kp.publicKey)).toString('hex');
 const env={BOARD:ns(M.Board),VAULT:ns(M.Vault),ASSETS:{fetch:async()=>new Response('x')},DISCORD_PUBLIC_KEY:pub,DISCORD_APP_ID:'770180315524104203',DISCORD_BOT_TOKEN:'test-token'};
 const posts=[];global.fetch=async(u,init)=>{u=String(u);if(u.startsWith('https://discord.com/api/v10/channels/')){posts.push({ch:u.split('/')[6],auth:init.headers.Authorization,b:JSON.parse(init.body)});return new Response('{}',{status:200})}throw new Error('offline '+u)};
 const go=(path,init)=>W.fetch(new Request('https://drakensteel.com'+path,init),env,{waitUntil(){}});
 const sha=t=>nc.createHash('sha256').update(t).digest('hex');
 const key='k'.repeat(30),lid=sha('bot|'+key).slice(0,32),H={Authorization:'Bearer '+key,'Content-Type':'application/json'};
 const push=snap=>go('/api/bot/'+lid,{method:'PUT',headers:H,body:JSON.stringify(snap)}).then(r=>r.json());
 const discord=async body=>{const b=JSON.stringify(body),ts=String(Math.floor(Date.now()/1000));const sig=Buffer.from(await nc.webcrypto.subtle.sign('Ed25519',kp.privateKey,Buffer.from(ts+b))).toString('hex');
  return go('/api/discord',{method:'POST',headers:{'X-Signature-Ed25519':sig,'X-Signature-Timestamp':ts,'Content-Type':'application/json'},body:b}).then(r=>r.json())};
 const it=(n,r,o)=>({n,r,f:'Weapon',o,p:['Flame Bite: +1d6 fire']});
 // forge sends its first snapshot, then links a channel
 let j=await push({t:'Ivan\'s Forge',items:[it('Old Blade','Rare','Aria')]});ck('first ok',j.ok===1&&j.posted===0);
 j=await go('/api/bot/'+lid+'/code',{method:'POST',headers:H}).then(r=>r.json());ck('code',!!j.code);
 const r1=await discord({type:2,channel_id:'111111111111',guild_id:'9',member:{permissions:'32'},data:{name:'forge',options:[{name:'link',options:[{name:'code',value:j.code}]}]}});
 ck('linked',/linked/.test(r1.data&&r1.data.content));
 // nothing new: no post
 j=await push({t:'Ivan\'s Forge',items:[it('Old Blade','Rare','Aria')]});ck('no new, no post',j.posted===0&&posts.length===0);
 // a new item is finished: one post to the linked channel
 j=await push({t:'Ivan\'s Forge',items:[it('Emberfang','Legendary','Bram'),it('Old Blade','Rare','Aria')]});
 ck('posted once',j.posted===1&&posts.length===1);
 const e=posts[0]&&posts[0].b.embeds[0];
 ck('to channel',posts[0]&&posts[0].ch==='111111111111'&&posts[0].auth==='Bot test-token');
 ck('embed',e&&/Emberfang/.test(e.title)&&/Bram/.test(e.description)&&/Flame Bite/.test(e.description)&&e.color===0xf59e0b&&/Ivan/.test(e.author.name));
 ck('no mentions',posts[0]&&posts[0].b.allowed_mentions&&posts[0].b.allowed_mentions.parse.length===0);
 // the same item again: no repeat
 j=await push({t:'Ivan\'s Forge',items:[it('Emberfang','Legendary','Bram'),it('Old Blade','Rare','Aria')]});ck('no repeat',posts.length===1);
 // posts turned off in the forge
 j=await push({t:'Ivan\'s Forge',an:0,items:[it('Quiet Axe','Uncommon','Cy'),it('Emberfang','Legendary','Bram'),it('Old Blade','Rare','Aria')]});ck('off',posts.length===1);
 // unlinked channel: no posts
 await discord({type:2,channel_id:'111111111111',guild_id:'9',member:{permissions:'32'},data:{name:'forge',options:[{name:'unlink',options:[]}]}});
 j=await push({t:'Ivan\'s Forge',items:[it('Last Spear','Rare','Dee')]});ck('unlinked',posts.length===1);
 // page has the checkbox and sends the setting
 const app=fs.readFileSync(ROOT+'src/app.html','utf8');ck('checkbox',/Post each finished item in the channel/.test(app)&&/o\.an=sh\.an===0\?0:1/.test(app));
 console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs))})().catch(e=>{console.log('FAIL',e)});
