const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
const r=await p.evaluate(()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};
 o.count=PARTS.length>=340&&PROLES.every(r=>PARTS.filter(p=>p.role===r).length>=60)&&PARTS.filter(p=>p.u).length===40;
 o.metal=metalOf('Mithral Ingot').n==='Mithral'&&metalOf('Yew Branch').n==='Wood'&&alloyOf('Copper','Tin').n==='Bronze'&&alloyOf('Copper','Tin').h>metalOf('Copper').h;
 S=fresh('weapon');const st=stages()[0];const ai=st.rows.findIndex(r=>/adamant/i.test(r.name));const ii=ai>=0?ai:0;
 o.badge=/⛏/.test(previewHtml(st,ii));
 S.picks[st.id]=ii;openAlloyPick();o.alloyPanel=/Alloy/.test(document.getElementById('ebT').textContent);try{closeO('ebO')}catch(e){}
 confirmMaterial();o.sMetal=!!S.metal;
 // hard metal makes shaping 1 harder
 while(cur().kind!=='method')S.si++;const row=cur().rows[0];const m0=S.metal;S.metal={n:'x',h:5,w:5,f:5,c:5,m:5};const d5=dcOf(row);S.metal={n:'x',h:9,w:5,f:5,c:5,m:5};const d9=dcOf(row);o.hardDc=d9-d5===1;
 S.metal={n:'x',h:5,w:5,f:5,c:9,m:5};const a9=awakenPreview().base;S.metal={n:'x',h:5,w:5,f:5,c:5,m:5};const a5=awakenPreview().base;o.cond=a9-a5===1;
 S.metal={n:'Lead',h:1,w:9,f:7,c:2,m:2};
 let g=0;while(!S.done&&g++<40){const s=cur();if(s.kind==='material'){S.picks[s.id]=0;confirmMaterial()}else if(s.kind==='method'){if(S.picks[s.id]==null)S.picks[s.id]=0;if(!S.res[s.id])strike(14);else next()}else if(s.kind==='awaken')awaken(18);else S.si++}saveArmory();try{closeO('resO')}catch(e){}
 const A=armory();const x=A[0];x.owner='Ann';localStorage.setItem(AK,JSON.stringify(A));o.trait=(x.pw||[]).some(q=>/Heavy/.test(q.t))&&!!x.metal;
 partGive('Ann','pc_flame1',1);partGive('Ann','pu_0',1);o.inv=pinv('Ann').p.pc_flame1===1;
 o.fit=partFit(0,'core','pc_flame1')==='';const y=armory()[0];o.onItem=y.parts&&y.parts.core==='pc_flame1'&&!pinv('Ann').p.pc_flame1;
 o.swap=partFit(0,'core','pu_0')===''||/strong enough/.test(partFit(0,'core','pu_0'));
 o.wrong=partFit(0,'gem','pg_flame1')!=='';
 o.html=/🔩/.test(armPowers(armory()[0],0));const pl=itemPayload(armory()[0]);o.payload=Array.isArray(pl.pt)&&pl.pt.length===1&&pl.pw.some(q=>/🔩/.test(q[0]));
 openParts(0);o.panel=/Blade/.test(document.getElementById('ebB').textContent);openPartBag();o.bag=/Collected parts|parts exist/.test(document.getElementById('ebB').textContent);
 o.ts=Array.isArray(tableState().pinv[pkey('Ann')]);
 // a phone asks to refit
 const real=players;window.players=()=>[{presence:{name:'Ann',refit:[String(armory()[0].date),'core','',Date.now()]}}];refitPoll();window.players=real;o.refit=!(armory()[0].parts||{}).core;
 o.menu=!!document.querySelector('.nb[onclick="openPartBag()"]')&&!!document.querySelector('.nb[onclick="openAlloyPick()"]');
 try{closeO('ebO')}catch(e){}return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2500);
const t=await q.evaluate(()=>{const o={};PL.name='Ann';const ST={pinv:{ann:[['pc_flame1','Ember Core','core','Uncommon',2,'Once per turn...']]}};window.f3St=()=>ST;const it=parseItem({name:'Axe',tier:'Heroic',forge:'Weapon',pt:[['Blade','Ember Core','fx','core']],pc:3,mtl:['Iron',6,6,5,4,6]},'7');MYI['7']=it;o.parse=it.pt.length===1&&it.pc===3&&it.mtl[0]==='Iron';const h=partsCardHtml();o.card=/My parts/.test(h)&&/Ember Core/.test(h)&&/Fit/.test(h);
 let sent=null;window.NET=window.NET||{};NET.room={presence:x=>{sent=x}};document.body.insertAdjacentHTML('beforeend',h);prefitSend('7','core');o.send=sent&&Array.isArray(sent.refit)&&sent.refit[0]==='7';return o});
console.log('ph',JSON.stringify(t));Object.keys(t).forEach(k=>{if(t[k]!==true)bad.push('ph '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
