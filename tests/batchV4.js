const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
// Without V4URL: checks the panels open cleanly from a file. With V4URL (a local "wrangler dev"): also checks
// the Discord bot, linked tables and the league end to end. V4KEY = path of a JSON {pub,priv} test Discord key.
const {chromium}=require('playwright');const crypto=require('crypto');(async()=>{const b=await chromium.launch();const errs=[],bad=[],o={};const URL=process.env.V4URL;
const open=async(u)=>{const p=await (await b.newContext()).newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept(d.type()==='prompt'?(p._ans||''):undefined));await p.goto(u);await p.waitForTimeout(3500);await p.evaluate(()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;window.askConfirm=function(t,f){f()}});return p};
const f=await open('file://'+ROOT+'GrandForge.html');
Object.assign(o,await f.evaluate(()=>{const r={};openBot();r.botOff=/works on your forge website/.test(document.body.innerText);openLink();r.linkOff=/works on your forge website/.test(document.body.innerText);openLeague();r.leagueOff=/works on your forge website/.test(document.body.innerText);r.menus=['openBot','openLink','openLeague'].every(n=>!!document.querySelector('button[onclick="'+n+'()"]'));return r}));
if(URL){const A=await open(URL+'/GrandForge'),B=await open(URL+'/GrandForge');
 const mk=async(p,nm)=>p.evaluate(nm=>{v4SetName(nm);localStorage.removeItem('grandforge.armory.v1');demoForge('Ann','weapon');return e1Name(armory()[0])},nm);
 const na=await mk(A,'Iron Table'),nb=await mk(B,'Silver Table');o.items=!!na&&!!nb;
 // linked tables
 A._ans='';await A.evaluate(()=>{REN.v4links=[];v4LinkAdd()});await A.waitForTimeout(1500);const code=await A.evaluate(()=>v4Links()[0]&&v4Links()[0].c);o.code=/^LINK-/.test(code||'');
 B._ans=code;await B.evaluate(()=>{REN.v4links=[];v4LinkAdd()});await B.waitForTimeout(1500);
 await A.evaluate(()=>{openLink();document.getElementById('v4It').value='0';v4Show(0)});await A.waitForTimeout(1500);
 await A.evaluate(()=>{openLink();document.getElementById('v4Say').value='Hello from Iron';v4Say(0)});await A.waitForTimeout(1500);
 const nA=await A.evaluate(()=>armory().length);await A.evaluate(()=>{openLink();document.getElementById('v4It').value='0';v4Gift(0)});await A.waitForTimeout(2000);o.giftLeft=await A.evaluate(n=>armory().length===n-1,nA);
 await B.evaluate(()=>v4Poll());await B.waitForTimeout(1500);
 Object.assign(o,await B.evaluate(na=>{const F=Object.values(V4L.feed)[0]||[];const r={};r.sawItem=F.some(x=>x.k==='item'&&x.it.n===na&&x.from==='Iron Table');r.sawMsg=F.some(x=>x.k==='msg'&&x.t==='Hello from Iron');const g=F.find(x=>x.k==='gift');r.sawGift=!!g;const n=armory().length;if(g)v4Take(Object.keys(V4L.feed)[0],g.pat);r.took=armory().length===n+1&&armory()[0].from==='Iron Table';v4Take(Object.keys(V4L.feed)[0],g&&g.pat);r.takeOnce=armory().length===n+1;return r},na));
 // league
 Object.assign(o,await A.evaluate(async()=>{REN.v4tid='';REN.v4lg=0;REN.v4rank=null;const r={};await v4LJoin(true);await new Promise(z=>setTimeout(z,1500));r.ranked=!!(REN.v4rank&&REN.v4rank.r>=1);openLeague();await new Promise(z=>setTimeout(z,1500));r.board=/Iron Table/.test(document.getElementById('v4Top').innerText);return r}));
 // Discord bot
 const K=JSON.parse(require('fs').readFileSync(process.env.V4KEY,'utf8'));
 await B.evaluate(()=>{localStorage.removeItem('grandforge.botKey');v4BotStart()});await B.waitForTimeout(1500);await B.evaluate(()=>v4BotCode());await B.waitForTimeout(1500);const bc=await B.evaluate(()=>V4D.code);o.botCode=/^[A-Z2-9]{8}$/.test(bc);
 const disc=async(sub,opts)=>{const s=JSON.stringify({type:2,channel_id:'chan-'+bc,guild_id:'g',member:{permissions:'8'},data:{name:'forge',options:[{type:1,name:sub,options:Object.entries(opts||{}).map(([name,value])=>({name,value}))}]}}),ts=String(Math.floor(Date.now()/1000));return (await fetch(URL+'/api/discord',{method:'POST',headers:{'Content-Type':'application/json','X-Signature-Ed25519':crypto.sign(null,Buffer.from(ts+s),K.priv).toString('hex'),'X-Signature-Timestamp':ts},body:s})).json()};
 let r=await disc('link',{code:bc});o.botLink=/now linked/.test(r.data.content);
 r=await disc('party');o.botParty=r.data.embeds[0].description.indexOf(na)>=0&&/Silver Table/.test(r.data.embeds[0].title);
 r=await disc('item',{name:na.slice(0,5)});o.botItem=(r.data.embeds[0]||{}).title.indexOf(na)>=0;
 await B.evaluate(()=>{v4BotShare('it',false)});await B.waitForTimeout(1500);r=await disc('party');o.botPrivacy=/No forged items/.test(r.data.embeds[0].description);
}
console.log(JSON.stringify(o));Object.keys(o).forEach(k=>{if(o[k]!==true)bad.push(k)});console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs.filter(e=>!/peerjs|WebSocket|mqtt/i.test(e))));await b.close()})();
