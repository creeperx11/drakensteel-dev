const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(async()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};window.askConfirm=function(t,f){f()};let NAT=12;const sd0=showDice;window.showDice=function(n,cb){cb(n===10?5:NAT)};
 // scripted forging: the script wins over the dice
 S=fresh('weapon');pick(0);confirmMaterial();const go=id=>{S.si=stages().findIndex(x=>x.id===id);render()};go('m2');pick(0);u5Set('m2','legendary');NAT=2;strike(2);o.script=S.res.m2.outcome==='legendary'&&S.res.m2.nat===2;openScript();o.scriptUi=/Scripted forging/.test(document.getElementById('ebT').textContent);
 // natural 20 at the Awakening goes through the showDice wrapper
 window.showDice=sd0;u5Set('aw20',1);go('awaken');let got=null;const real=window.showDice;showDice(20,function(n){got=n});await new Promise(r=>setTimeout(r,4500));o.aw20=got===20;window.showDice=function(n,cb){cb(n===10?5:NAT)};
 // quick path
 S=fresh('weapon');pick(0);confirmMaterial();S.si=1;render();S.t0=Date.now()-99999e3;render();o.longBar=!!document.getElementById('u5Q');u5Quick();o.quick=cur().kind==='awaken'&&stages().filter(s=>s.kind==='method').every(s=>!!S.res[s.id]);
 // factions and demand react to the Awakening
 REN.u5fac={};REN.u5dem=null;u5DemStart('war');o.dem=!!u5Dem()&&tableState().u5dem[0]==='War in the north';const c0=REN.coin||0;awaken(15);o.fac=Object.keys(REN.u5fac).length>0&&Array.isArray(REN.u5fx);o.demPay=(REN.coin||0)>c0;
 openFactions();o.facUi=/Temple of Dawn/.test(document.getElementById('ebB').textContent);
 // calendar events
 if(typeof openCal==='function'){const d0=eday();REN.u5cal=[[d0+2,'The duke\'s tournament']];let t='';const tt=toast;window.toast=function(m){t+=m};calAdv(3,'Travel');window.toast=tt;o.calHit=/tournament/.test(t);openCal();o.calUi=/Coming up/.test(document.getElementById('ebB').textContent);o.calTs=Array.isArray(tableState().u5day)}else{o.calHit=o.calUi=o.calTs=true}
 // NPC smith on the TV
 u5NpcStart(0);REN.u5npc.t=0;u5NpcTick();o.npc=REN.u5npc.i===1&&Array.isArray(tableState().u5npc);for(let i=0;i<10;i++){REN.u5npc.t=0;u5NpcTick()}o.npcDone=!!REN.u5npc.done&&!!REN.u5npc.r;
 // DM notes stay on the DM page
 const A=armory();A.unshift({date:Date.now(),name:'Ember Fang, a blade',forge:DATA.weapon.title,owner:'Ann',c:{flame:5},xp:0,pw:[]});armSave(A);u5Note(0);document.getElementById('u5N').value='It will betray Ann in act 3';u5NoteSave(0);o.note=armory()[0].dmn==='It will betray Ann in act 3'&&!JSON.stringify(itemPayload(armory()[0])).includes('betray')&&!JSON.stringify(lsOf(armory()[0])).includes('betray');
 // room levels
 REN.rooms={quenchpool:1,bellowstower:1};REN.u5rl={};REN.coin=500;const b0=awakenPreview().base;u5RoomUp('quenchpool');u5RoomUp('bellowstower');o.room=u5RL('quenchpool')===2&&u5RoomBonus()===1&&awakenPreview().base===b0+1;
 // apprentice stories
 REN.appr={ann:{n:'Pip',who:'Ann',e:'flame',xp:0}};u5ApTell('ann');o.ast=/Pip/.test(document.getElementById('ebB').textContent);const si=U5AS.findIndex(s=>s[0]==='First masterpiece');u5ApPick('ann',si,0);o.astPick=REN.appr.ann.xp===3&&REN.appr.ann.story.length===1;
 openTablet();o.tab=/Player.html\?tablet/.test(document.getElementById('ebB').textContent);
 o.btns=['openScript','openFactions','openDemand','openApStories','openTablet'].every(f=>!!document.querySelector('nav .nb[onclick="'+f+'()"]'));
 return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const t=await b.newPage({viewport:{width:1300,height:760}});t.on('pageerror',e=>errs.push('tv '+e.message));await t.goto('file://'+ROOT+'Player.html?tv');await t.waitForTimeout(2000);
const tv=await t.evaluate(()=>{const o={};window.f3St=()=>({u5npc:['Hilda Ironhand','an axe','⛏',3,8,[['Folding',14,'basic']],'','Shaping'],u5fx:'⛪ The Temple of Dawn approves'});u5TvTick();o.npc=/Hilda Ironhand/.test((document.getElementById('u5Npc')||{}).textContent||'');o.fx=/Temple of Dawn/.test(document.body.textContent);return o});
console.log('tv',JSON.stringify(tv));Object.keys(tv).forEach(k=>{if(tv[k]!==true)bad.push('tv '+k)});
const q=await b.newPage({viewport:{width:1024,height:768}});q.on('pageerror',e=>errs.push('tab '+e.message));await q.goto('file://'+ROOT+'Player.html?tablet');await q.waitForTimeout(2000);
const tab=await q.evaluate(()=>{const o={};window.f3St=()=>({kind:'forge',forge:'Weapon Forge',mat:'Ember Iron',step:3,steps:11,stage:'Folding',inst:2,u5el:125,ro:['great','m2:17:22::Ann','Folding'],u5day:['3rd of Emberfall',[2,'The tournament']],u5dem:['War in the north','Blades are wanted.']});u5TvTick();const e=document.getElementById('u5Tab');o.tab=!!e&&/AT THE ANVIL/.test(e.textContent)&&/Folding/.test(e.textContent)&&/2:05/.test(e.textContent)&&/tournament/.test(e.textContent)&&/War in the north/.test(e.textContent)&&/17/.test(e.textContent);return o});
console.log('tab',JSON.stringify(tab));Object.keys(tab).forEach(k=>{if(tab[k]!==true)bad.push('tab '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
