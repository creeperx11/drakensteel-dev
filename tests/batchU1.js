const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(async()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};window.showDice=function(n,cb){cb(n===10?5:15)};
 toast('one');toast('two');o.toasts=/one\ntwo/.test(document.getElementById('toast').textContent);
 o.buttons=['openSimple','openRuleCards','openTidy','openStore','openSearchAll'].every(f=>!!document.querySelector('nav .nb[onclick="'+f+'()"]'));
 const nb=document.querySelector('nav .nb[onclick="openRuleCards()"]');nb.click();o.track=(REN.mu||{}).openRuleCards>=1;o.cards=/Rule cards/.test(document.getElementById('ebT').textContent);
 o.help=!!document.querySelector('.u1q');document.querySelector('.u1q').click();o.helpTxt=!!document.querySelector('#ebB .u1help');
 u1Card(0);o.cardTs=Array.isArray(tableState().rcard)&&/Heat/.test(tableState().rcard[0]);
 openTidy();u1Hide('openStore',true);o.hidden=getComputedStyle(document.querySelector('nav .nb[onclick="openStore()"]')).display==='none';u1Hide('openStore',false);o.shown=getComputedStyle(document.querySelector('nav .nb[onclick="openStore()"]')).display!=='none';
 const H=healthRows();o.health=H.some(x=>/menu buttons work/.test(x[1]))&&H.some(x=>/Storage:/.test(x[1]));openStore();o.store=/Biggest parts/.test(document.getElementById('ebB').textContent);
 const L=u1Content('ember');o.search=L.length>0&&L.some(x=>/part|Material|Find|Harvest/.test(x.w));o.find=findList('ember core').some(x=>/Item part/.test(x.w));
 o.proof=U1PROOF>100&&!EXMATS.some(m=>/\bshort rest\b|\bbonus action\b/.test(m.p||''));
 // keyboard forging
 S=fresh('weapon');try{closeO('ebO')}catch(e){}u1P1();o.kMat=S.picks.material===0;try{confirmMaterial()}catch(e){}while(cur().kind!=='method')S.si++;u1P2();o.kPick=S.picks[cur().id]===1;u1D();o.kRoll=!!S.res[cur().id]&&S.res[cur().id].nat===15;
 o.keysList=KEYS.some(k=>k[0]==='D')&&KEYS.some(k=>k[0]==='1');
 // phone undo
 let undone=0;const ou=undo;window.undo=function(){undone++};dmGotRoll({kind:'undo',who:'Zed'});o.undoNo=undone===0;U1PL={who:'Ann',t:Date.now()};dmGotRoll({kind:'undo',who:'Ann'});o.undoYes=undone===1;window.undo=ou;
 // offline Discord queue
 localStorage.setItem('grandforge.discord',JSON.stringify({url:'https://discord.com/api/webhooks/1/abc'}));Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});const q=await dcSend({content:'hi'});o.queued=q&&q.queued===1&&u1Q().length===1;Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});localStorage.setItem('grandforge.outq','[]');
 // Simple Mode
 simpleSet(1);o.simple=REN.fsize==='light'&&simpleLv()===1;S=fresh('weapon');pick(0);confirmMaterial();while(cur().kind!=='event')S.si++;const ev=cur().id;render();await new Promise(r=>setTimeout(r,900));o.autoEv=!!S.res[ev];simpleSet(0);o.simpleOff=simpleLv()===0&&REN.fsize!=='light';try{closeO('ebO')}catch(e){}
 return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2000);
const ph=await q.evaluate(async()=>{const o={};let sent=[];NET.room={presence:x=>{}};NET.conn=null;
 OFF.since=0;OFF.was=true;offUpdate();o.quiet=!document.getElementById('offBar');OFF.since=Date.now()-7000;offUpdate();o.bar=!!document.getElementById('offBar');NET.room=null;
 const ps0=window.plSend;u1UndoChip();o.chip=/Take it back/.test(document.getElementById('u1Undo').textContent);
 PL.rolls=[];u1UndoSend();o.undoSent=PL.rolls.some(x=>x.kind==='undo');
 toast('a');toast('b');o.toasts=/a\nb/.test(document.getElementById('toast').textContent);return o});
console.log('ph',JSON.stringify(ph));Object.keys(ph).forEach(k=>{if(ph[k]!==true)bad.push('ph '+k)});
const t=await b.newPage({viewport:{width:1300,height:760}});t.on('pageerror',e=>errs.push('tv '+e.message));await t.goto('file://'+ROOT+'Player.html?tv');await t.waitForTimeout(2000);
const tv=await t.evaluate(()=>{const o={};window.f3St=()=>({rcard:['🔥 Heat','Keep it <b>gold</b>',Date.now()]});window.f3Tv=()=>true;u1CardTv();const e=document.getElementById('u1Card');o.card=!!e&&/&lt;b&gt;/.test(e.innerHTML);u1TvSet('r');o.zoom=document.body.style.zoom==='1.45';o.disp=/Across the room/.test(dispHtml());u1TvSet('');return o});
console.log('tv',JSON.stringify(tv));Object.keys(tv).forEach(k=>{if(tv[k]!==true)bad.push('tv '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
