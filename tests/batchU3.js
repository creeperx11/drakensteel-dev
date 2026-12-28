const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(async()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};window.askConfirm=function(t,f){f()};
 const d=Date.now();const it={date:d,name:'Ember Fang, a blade',forge:DATA.weapon.title,wt:'Longsword',mt:'Ember Iron',owner:'Ann',c:{flame:6,iron:2},xp:4,pw:[{t:'Flame edge',e:'+1d6 fire damage once per turn.'}],curse:{n:'Hunger',e:'You must feed it blood each dawn.',lift:'x',lifted:false}};
 const A=armory();A.unshift(it);armSave(A);
 o.noEpi=u3Epi(it)==='';REN.ixpMode='always';dmGotRoll({kind:'ixp',it:String(d),who:'Ann'});const x=armory()[0];o.lv2=levelOf(x.xp)===2&&x.epi==='Ember-Kissed'&&/Ember Fang, Ember-Kissed/.test(u3Known(x));o.growTs=Array.isArray(tableState().u3grow);
 o.payload=itemPayload(x).epi==='Ember-Kissed';
 // wear from a natural 1, then repair request
 o.kind=cleanRoll({id:'a',kind:'u3n1'}).kind==='u3n1'&&cleanRoll({id:'a',kind:'u3rep'}).kind==='u3rep';
 dmGotRoll({kind:'u3n1',it:String(d),who:'Ann'});o.wear=armory()[0].wear===1;dmGotRoll({kind:'u3n1',it:String(d),who:'Ann'});o.wearOnce=armory()[0].wear===1;
 dmGotRoll({kind:'u3n1',it:String(d),who:'Bo'});o.notOwner=armory()[0].wear===1;
 dmGotRoll({kind:'u3rep',it:String(d),who:'Ann'});o.req=(REN.u3reps||[]).length===1;const W=walletOf('Ann');W.coin=100;const c=wearCost(armory()[0]);openRepairs();o.repUi=/Repair and charge/.test(document.getElementById('ebB').innerHTML);u3Repair(0,1);o.repaired=!armory()[0].wear&&W.coin===100-c;
 // D&D Beyond export
 openDdbExport(0);o.ddb=/Magic Item/.test(document.getElementById('ebB').textContent)&&U3X.name==='Ember Fang'&&/Flame edge/.test(U3X.desc)&&U3X.type.indexOf('Weapon')===0;
 // curse reveal
 u3Reveal(0);o.cur=!!armory()[0].curse.rev&&Array.isArray(tableState().u3cur)&&tableState().u3cur[2]==='Hunger';o.curPay=!!itemPayload(armory()[0]).cur;
 // museum and profiles
 openMuseum();o.mus=/item museum/.test(document.getElementById('ebT').textContent)&&/Ember Fang/.test(document.getElementById('ebB').textContent)&&!!document.querySelector('#ebB svg');u3MusTv(1);o.musTs=(tableState().u3mus||[]).length>=1;u3MusTv(0);
 const jp=jstat('Ann');jp.n20=3;REN.hmem={};REN.hmem[pkey('Ann')]={flame:9};const P=u3Prof('Ann');o.prof=P.items>=1&&P.n20===3&&P.fav===ESS.flame.n;openProfiles();o.profUi=/Smith profiles/.test(document.getElementById('ebT').textContent)&&/Ann/.test(document.getElementById('ebB').textContent);
 S=fresh('weapon');S.owner='Ann';o.title=Array.isArray(tableState().u3t)&&tableState().u3t[0]==='Ann';
 o.btns=['openMuseum','openProfiles','openRepairs'].every(f=>!!document.querySelector('nav .nb[onclick="'+f+'()"]'));
 openArmory();o.armBtn=/D&amp;D Beyond homebrew|D&D Beyond homebrew/.test(document.body.innerHTML);
 return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2000);
const ph=await q.evaluate(async()=>{const o={};PL.name='Ann';PL.rolls=[];NET.room=null;window.plRender=function(){};
 const it=parseItem({name:'Ember Fang, a blade',lv:2,xp:5,epi:'Ember-Kissed',wear:2,cur:['Hunger','Feed it'],pw:[['Flame edge','+1d6 fire',0]]},'123');o.parse=it.epi==='Ember-Kissed'&&it.wear===2&&it.cur[0]==='Hunger';MYI['123']=it;
 const h=itemBody(it);o.body=/Level 2: Ember Fang, Ember-Kissed/.test(h)&&/Cursed: Hunger/.test(h)&&/Ask for a repair/.test(h);
 u3AskRepair('123');o.rep=PL.rolls.some(x=>x.kind==='u3rep'&&x.it==='123');
 window.irxPick=()=>MYI['123'];try{irxReact({die:20,nat:1})}catch(e){}o.n1=PL.rolls.some(x=>x.kind==='u3n1');
 localStorage.setItem('grandforge.pnotes','[]');document.body.insertAdjacentHTML('beforeend','<textarea id="u3Note">Met a dwarf</textarea>');u3NoteAdd();o.note=u3Notes().length===1&&/Met a dwarf/.test(u3NotesHtml())&&/Ember Fang was forged/.test(u3NotesHtml());
 o.chars=/Characters on this phone/.test(renHtml());localStorage.setItem('grandforge.pname','Ann');const C=u3CharSave();o.charSave=!!C&&!!C.Ann&&C.Ann.d['grandforge.pname']==='Ann';
 window.f3St=()=>({u3cur:['Ember Fang','Ann','Hunger','Feed it',123],u3p:{ann:[1,3,'Flame','Master Bladesmith','Ember Fang','Ember Iron']}});u3Tick();o.curO=!!document.getElementById('u3CurO');
 JRN={f:1,n20:3,n1:0,it:1,fd:0,best:null,leg:null,mats:[]};o.jr=/Master Bladesmith/.test(journalHtml())&&/Flame/.test(journalHtml());
 return o});
console.log('ph',JSON.stringify(ph));Object.keys(ph).forEach(k=>{if(ph[k]!==true)bad.push('ph '+k)});
const t=await b.newPage({viewport:{width:1300,height:760}});t.on('pageerror',e=>errs.push('tv '+e.message));await t.goto('file://'+ROOT+'Player.html?tv');await t.waitForTimeout(2000);
const tv=await t.evaluate(()=>{const o={};window.f3St=()=>({u3t:['Ann','Master Bladesmith'],u3grow:['Ember Fang, Ember-Kissed','Ann',55],u3mus:[{n:'Ember Fang',k:'Ember Fang, Ember-Kissed',r:'Rare',o:'Ann',f:'Weapon Forge',l:2,sh:0,tx:[],wt:'Longsword',mt:'Ember Iron',c:{flame:3},d:1}]});u3Tick();o.title=/Master Bladesmith/.test((document.getElementById('u3Tt')||{}).textContent||'');o.grow=!!document.getElementById('u3GrowO');const m=document.getElementById('u3Mus');o.mus=!!m&&/Ember Fang/.test(m.textContent)&&!!m.querySelector('svg');return o});
console.log('tv',JSON.stringify(tv));Object.keys(tv).forEach(k=>{if(tv[k]!==true)bad.push('tv '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
