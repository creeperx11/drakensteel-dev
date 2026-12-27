const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const errs=[],bad=[];
const p=await ctx.newPage({viewport:{width:1300,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};window.showDice=function(n,cb){cb(15)};
 o.sw=R1FX.some(f=>f[0]==='f3d')&&tableState().f3d===1;
 S=fresh('weapon');pick(0);confirmMaterial();
 const real=players;let pres=[{presence:{name:'Ann'}},{presence:{name:'Bo'}},{presence:{name:'Cy'}}];window.players=()=>pres;
 teamStart();o.start=!!S.team&&Object.keys(S.team.roles).length===3&&S.team.roles[pkey('Ann')]==='bellows'&&S.team.roles[pkey('Bo')]==='hammer';
 while(cur().kind!=='method')S.si++;S.picks[cur().id]=0;teamArm();o.armed=S.team.sid===cur().id;const ts=tableState();o.ts=ts.team&&ts.team.sid===cur().id&&ts.team.roles[pkey('Cy')]==='quench';
 const key=S.team.sid+'|'+S.team.t;pres=[{presence:{name:'Ann',team:[key,'bellows',3,1]}},{presence:{name:'Bo',team:[key,'hammer',3,1]}},{presence:{name:'Cy',team:[key,'quench',2,1]}},{presence:{name:'Zed',team:[key,'tongs',3,1]}}];teamPoll();o.scores=Object.keys(S.team.sc).length===3;o.bonus=teamBonus()===2;
 pres=[{presence:{name:'Bo',team:[key,'bellows',0,1]}}];o.wrongRole=(()=>{const n=Object.keys(S.team.sc).length;teamPoll();return Object.keys(S.team.sc).length===n})();
 const rc=roomCheck();o.rc=rc>=2;const sid=cur().id;strike(14);o.used=!!S.res[sid]&&S.team.log.length===1&&S.team.log[0][1]===2&&S.team.sid==='';
 teamRole('Ann','tongs');o.role=S.team.roles[pkey('Ann')]==='tongs';
 openTeam();o.panel=/Team forging/.test(document.getElementById('ebT').textContent);window.players=real;try{closeO('ebO')}catch(e){}
 o.menu=!!document.querySelector('.nb[onclick="openTeam()"]');return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
// TV: 3D smithy replaces the flat anvil
const st=await p.evaluate(()=>{S.team=null;return JSON.parse(JSON.stringify(tableState()))});
const t=await ctx.newPage({viewport:{width:1500,height:900}});t.on('pageerror',e=>errs.push('tv '+e.message));await t.goto('file://'+ROOT+'Player.html?tv');await t.waitForTimeout(1500);
const tv=await t.evaluate(async st=>{window.__f={presence:{role:'dm',st:st}};window.dmPeer=()=>window.__f;plRender();await new Promise(r=>setTimeout(r,900));const c=document.querySelector('#gf3dHost canvas');const o={canvas:!!c};if(c){const gl=c.getContext('webgl');const px=new Uint8Array(4*c.width);gl.readPixels(0,Math.floor(c.height*.45),c.width,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const v=new Set();for(let i=0;i<px.length;i+=16)v.add(px[i]>>3);o.drawn=v.size>4}
 o.kinds=['Weapon Forge','Ranged Forge','Armor Forge','Arcane Forge','Jewelry Forge','Instrument Forge','Tattoo Forge'].map(f=>g3Kind(f)).join(',')==='weapon,ranged,armor,arcane,jewelry,instrument,tattoo';
 o.parts=[0,.5,1].every(pp=>['weapon','ranged','armor','arcane','jewelry','instrument','tattoo'].every(k=>g3Item(k,pp).length>0));
 st.f3d=0;plRender();await new Promise(r=>setTimeout(r,400));o.off=!document.getElementById('gf3dHost');return o},st);
console.log('tv',JSON.stringify(tv));Object.keys(tv).forEach(k=>{if(tv[k]!==true)bad.push('tv '+k)});
// phone: team game opens for my role and sends a score
const q=await ctx.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2000);
const ph=await q.evaluate(async()=>{const o={};PL.name='Ann';let sent=null;NET.room={presence:x=>{sent=x}};const ST={team:{sid:'m2',t:77,roles:{ann:'quench'}}};window.f3St=()=>ST;teamCheck();o.open=!!document.getElementById('teamOv');await new Promise(r=>setTimeout(r,1700));const cv=document.getElementById('teamCv');const R=cv.getBoundingClientRect();cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:R.left+10,clientY:R.top+10,bubbles:true}));await new Promise(r=>setTimeout(r,700));o.sent=!!sent&&Array.isArray(sent.team)&&sent.team[0]==='m2|77'&&sent.team[1]==='quench'&&sent.team[2]>=0&&sent.team[2]<=3;
 teamCheck();o.once=!document.getElementById('teamOv')||/Done/.test(document.getElementById('teamMsg').textContent);
 ST.team={sid:'m3',t:78,roles:{ann:'hammer'}};teamCheck();o.next=!!document.getElementById('teamOv')&&/Hammer/.test(document.getElementById('teamOv').textContent);ST.team=null;teamCheck();o.close=!document.getElementById('teamOv');
 MYI['5']=parseItem({name:'Frost Blade',tier:'Heroic',forge:'Weapon Forge',c:{frost:3}},'5');o.list=/My items in 3D/.test(g3ListHtml());g3View('5');await new Promise(r=>setTimeout(r,400));o.view=!!document.querySelector('#g3Ov canvas');return o});
console.log('ph',JSON.stringify(ph));Object.keys(ph).forEach(k=>{if(ph[k]!==true)bad.push('ph '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
