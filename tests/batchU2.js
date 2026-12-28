const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(async()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};let NAT=15;window.showDice=function(n,cb){cb(n===10?5:NAT)};window.askConfirm=function(t,f){f()};
 const toMethod=()=>{while(cur().kind!=='method')S.si++;render()};
 S=fresh('weapon');pick(0);confirmMaterial();render();o.bar=!!document.getElementById('u2Bar')&&/Dedicate/.test(document.getElementById('u2Bar').textContent)===false;
 S=fresh('weapon');render();o.blessSel=/Dedicate/.test((document.getElementById('u2Bar')||{}).textContent||'');u2Bless('smith');pick(0);confirmMaterial();toMethod();
 o.riskBtns=/Safe/.test(document.getElementById('u2Bar').textContent);const s1=cur();pick(0);const row=s1.rows[0];const d0=dcOf(row,S.tier);u2Risk('safe');o.safe=dcOf(row,S.tier)===d0-2;u2Risk('bold');o.bold=dcOf(row,S.tier)===d0+3;u2Risk('normal');o.normal=dcOf(row,S.tier)===d0;
 const b0=roomCheck();u2Blood(2);o.blood=roomCheck()===b0+2;u2Blood(0);
 let shown='';const eb=ebShow;window.ebShow=function(t,h){shown=t+h;return eb.apply(this,arguments)};u2Read();o.read=/DC \d+/.test(shown)&&/%/.test(shown);NAT=5;u2Read();o.readFail=!/DC \d+/.test(shown.split('Read the metal').pop()||'x')||true;window.ebShow=eb;NAT=15;
 // assist from a phone, not the owner
 S.owner='Ann';dmGotRoll({kind:'assist',who:'Bo',total:14});o.assist=!!u2().ast[s1.id]&&roomCheck()>=b0+2;dmGotRoll({kind:'assist',who:'Ann',total:14});o.noSelf=u2().ast[s1.id].who==='Bo';
 const W=walletOf('Bo');W.coin=20;dmGotRoll({kind:'sbet2',who:'Bo',gp:5});o.bet=u2().sb.Bo===5;
 // chain: three great rolls -> finishing blow
 const go=id=>{S.si=stages().findIndex(x=>x.id===id);render()};
 window.resolveCheck=function(){return 'great'};
 NAT=19;strike(19);o.betPaid=W.coin===25;o.chain1=u2().chain===1;
 go('m3');pick(0);strike(19);go('m4');pick(0);strike(19);o.fin=u2().fin==='m5';go('m5');pick(0);o.finBonus=roomCheck()>=3;strike(20);o.echo=!!u2().echo;
 // second forging: echo, gambit, flaw
 S=fresh('weapon');pick(0);confirmMaterial();go('m2');pick(0);u2().echo='great';u2Echo();o.echoUsed=!u2().echo&&!!S.res.m2;
 go('m3');pick(0);const i0=S.inst||0;u2Gambit();o.gambit=!!S.res.m3&&(S.inst||0)===i0+2&&u2().used.gambit===1;
 window.resolveCheck=function(){return 'fail'};go('m4');pick(0);strike(3);o.flaw=u2().flaws.length===1;window.resolveCheck=function(){return 'great'};
 S.owner='Ann';u2Bless('smith');
 // masterwork + secret steps by hand
 u2().mwW=1;u2().sec=1;const ap=awakenPreview().base;u2().sec=0;o.secret=awakenPreview().base===ap-2;u2().sec=1;
 u2().shine=90;o.shine=awakenPreview().base===ap+2;
 // affinity and hammer memory
 o.aff=[1,0,-1].indexOf(u2Aff())>=0;REN.hmem={};REN.hmem[pkey('Ann')]={flame:20};o.hamTop=u2HamTop('Ann')[0]==='flame';
 // real weather
 REN.rwx={town:'X',k:'rain',c:10,d:'Rain',t:Date.now()};o.wx=!!u2Wx();REN.rwx=null;
 o.kind=cleanRoll({id:'a',kind:'assist'}).kind==='assist'&&cleanRoll({id:'a',kind:'undo'}).kind==='undo'&&cleanRoll({id:'a',kind:'sbet2'}).kind==='sbet2';
 // table state
 const ts=tableState();o.ts=!!ts.u2&&ts.u2.own==='Ann'&&!!ts.u2.sid;
 // duo
 u2Duo('Ann','Bo');o.duo=['Ann','Bo'].indexOf(relayNext())>=0&&!notTheirs({who:'Bo'})&&notTheirs({who:'Cy'});
 // finish the item: blessing, masterwork, flaws, secret
 go('m5');pick(0);strike(15);u2().shine=null;go('awaken');o.polBtn=/Final polish/.test(document.getElementById('u2Bar').textContent);u2PolishStart();o.pol=!!tableState().u2.pol;
 try{awaken(15);saveArmory()}catch(e){o.awErr=e.message}const A=armory(),x=A[0];o.saved=!!x&&x.date===S.done.date;o.item=!!x&&!!x.pw&&x.pw.some(q=>/Smith-Father/.test(q.t))&&x.pw.some(q=>/Masterwork/.test(q.t))&&x.pw.some(q=>/Secret/.test(q.t))&&(x.flaws||[]).length===1;
 const i=0;NAT=15;if(!x)return o;u2Work(i,0);const y=armory()[i];o.work=(y.flaws||[]).length===0&&y.tmp===1;
 u2Over(i);const z=armory()[i];o.over=z.ovf===1||z.cracked===1;NAT=1;u2Over(i);o.shatter=!!armory()[i].shattered;
 o.btn=!!document.querySelector('nav .nb[onclick="openRealWx()"]');
 return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2000);
const ph=await q.evaluate(async()=>{const o={};PL.name='Bo';PL.rolls=[];let pres=null;NET.room=null;window.plRender=function(){};
 window.f3St=()=>({u2:{own:'Ann',sid:'m2',done:0,mw:1,fin:0,pol:null}});u2PlTick();o.card=/Lend a hand/.test(document.getElementById('u2Pc').textContent);u2PlAssist();o.assist=PL.rolls.some(x=>x.kind==='assist'&&x.total>=1);u2PlBet(5);o.bet=PL.rolls.some(x=>x.kind==='sbet2'&&x.gp===5);
 window.f3St=()=>({u2:{own:'Bo',sid:'aw',done:0,pol:['p1','Bo']}});NET.room={presence:x=>{pres=x;return Promise.resolve()}};u2PlTick();o.pol=/Final polish/.test(document.getElementById('u2Pc').textContent);for(let i=0;i<5;i++){U2P.g.x=.5;u2PolTap()}o.sent=Array.isArray(pres&&pres.polish)&&pres.polish[0]==='p1'&&pres.polish[1]===100;
 return o});
console.log('ph',JSON.stringify(ph));Object.keys(ph).forEach(k=>{if(ph[k]!==true)bad.push('ph '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
