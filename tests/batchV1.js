const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};window.askConfirm=function(t,f){f()};let NAT=12;window.showDice=function(n,cb){cb(n===10?5:NAT)};
 const go=id=>{S.si=stages().findIndex(x=>x.id===id);render()};
 // unknown material
 S=fresh('weapon');pick(0);confirmMaterial();v1MakeUnk();render();o.unkBar=!!document.getElementById('v1U');o.unkTv=tableState().mat==='❓ Unknown material';const U=S.v1u;Math.random=(r=>()=>.9)(Math.random);v1Test('spark');o.clue=U.clues.length===1;const fp0=S.fp;v1Guess(U.opts.indexOf(U.n));o.right=U.ok&&S.fp===fp0+2&&S.v1b===1&&!document.getElementById('v1U');
 S=fresh('weapon');pick(0);confirmMaterial();v1MakeUnk();const i0=S.inst;const wrong=S.v1u.opts.findIndex(n=>n!==S.v1u.n);v1Guess(wrong);o.wrong=!S.v1u.ok&&S.inst===i0+1;
 // oaths
 S=fresh('weapon');S.owner='Ann';const c0=roomCheck();v1Swear('Ann',2);o.oath=roomCheck()===c0+1;openOaths();o.oathUi=/Forge in silence/.test(document.getElementById('ebB').textContent);v1Break(Object.keys(REN.v1o)[0]);o.broken=roomCheck()===c0-2;
 // strike chain
 S=fresh('weapon');pick(0);confirmMaterial();NAT=20;['m2','m3','m4'].forEach(id=>{go(id);pick(0);strike(20)});o.chain=S.v1c>=3&&S.v1m==='?';v1Move('ring');o.move=S.v1m==='ring'&&S.v1b===1;
 // reverse forging
 const A=armory();A.unshift({date:'v1x',name:'Old Fang, a blade',forge:DATA.weapon.title,owner:'Ann',c:{flame:4},xp:0,pw:[{t:'Fusion: Wildfire',e:'1d6 fire on hits'}]});armSave(A);const n0=armory().length;v1Unmake(0);o.unmade=armory().length===n0-1&&v1Learned().slice(-1)[0].n.indexOf('Old Fang')===0;
 const b0=awakenPreview().base;v1Use(v1Learned().length-1);o.use=awakenPreview().base===b0+2;
 go('awaken');awaken(15);const rec=S.done&&(S.done.rec||armRecord());o.recPw=!!rec&&rec.pw.some(p=>/Secret of Old Fang/.test(p.t))&&rec.pw.some(p=>/Chain move: Ringing Blow/.test(p.t));
 o.btns=['openOaths','openSecrets'].every(f=>!!document.querySelector('nav .nb[onclick="'+f+'()"]'));
 return o});
console.log(JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
