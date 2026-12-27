const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const errs=[],bad=[];
const p=await ctx.newPage({viewport:{width:1300,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(async()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};window.showDice=function(n,cb){cb(15)};
 const H=hb();H.mat.push({f:'weapon',n:'Moonglass',e:['frost'],p:'Cold',syn:'',risk:'',v:1});H.m.push({f:'weapon',sid:'m2',n:'Moon Fold',c:'Str (Athl)',dc:14,e:['frost'],o:['a','b','c','d','e','f'],v:2});saveRen();
 const txt=await packText('Test pack');o.text=/^GFPACK1:/.test(txt);const P=await packRead(txt);o.read=P&&P.gfPack===1&&P.mat.length===1&&P.m.length===1;
 REN.home={mat:[],m:[],sup:[]};P.mat.push({f:'weapon',n:'<img src=x onerror=alert(1)>',e:['nope','flame'],evil:{a:{b:{c:{d:{e:1}}}}},'bad key!':1});P.mat.push({f:'nowhere',n:'Bad forge'});
 o.inst=packInstall(P)===''&&hb().mat.length===2&&hb().m.length===1&&hb().mat[1].e.join()==='flame'&&!('bad key!' in hb().mat[1])&&hb().mat[0].pk==='Test pack';
 o.dedupe=packInstall(P)!==''&&hb().mat.length===2;o.bad=packInstall({x:1})!==''&&(await packRead('nonsense'))===null;
 o.code=/^PACK-[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/.test(packCode())&&packCleanCode('pack abcd efgh jkmn pqrs tuvw')==='PACK-ABCD-EFGH-JKMN-PQRS-TUVW'&&packCleanCode('PACK-1111')==='';
 // share code through a fake cloud
 const store={};SITE.web=true;SITE.api={forge:1,cloud:1};SITE.cloudDb=c=>({collection:x=>({doc:i=>({set:async v=>{store[c]=JSON.parse(JSON.stringify(v))},get:async()=>({exists:!!store[c],data:()=>store[c]})})})});
 const code=await packShare('Shared');o.share=!!code&&!!store[code]&&REN.packs[0].c===code;const P2=await packRead(code.toLowerCase());o.shareRead=P2&&P2.n==='Shared';
 openPacks();o.panel=/Share homebrew/.test(document.getElementById('ebT').textContent)&&/share code/.test(document.getElementById('ebB').textContent);try{closeO('ebO')}catch(e){}
 // voice
 S=fresh('weapon');pick(0);confirmMaterial();while(cur().kind!=='method')S.si++;S.picks[cur().id]=0;const sid=cur().id;
 o.vIgnore=voiceCmd('roll fifteen')===''&&!S.res[sid];o.vRoll=voiceCmd('Forge, roll fifteen.')==='strike 15'&&S.res[sid]&&S.res[sid].nat===15;
 o.vDigit=vNum('roll 7')===7&&vNum('twenty one')===21;o.vNext=voiceCmd('forge next')==='next step';o.vOpen=voiceCmd('anvil open the mine')==='mine delve'&&/mine/.test(document.getElementById('ebT').textContent);
 o.vUnknown=voiceCmd('forge dance')==='unknown';o.vOff=!VOX.on;openVoice();o.vPanel=/Privacy/.test(document.getElementById('ebB').textContent);try{closeO('ebO')}catch(e){}
 // D&D Beyond reactions arrive from a phone
 S=fresh('weapon');pick(0);confirmMaterial();let g=0;while(!S.done&&g++<40){const s=cur();if(s.kind==='method'){if(S.picks[s.id]==null)S.picks[s.id]=0;if(!S.res[s.id])strike(15);else next()}else if(s.kind==='awaken')awaken(18);else S.si++}saveArmory();try{closeO('resO')}catch(e){}
 const A=armory();A[0].owner='Ann';localStorage.setItem(AK,JSON.stringify(A));const id=String(A[0].date);const real=players;
 for(let k=1;k<=3;k++){window.players=()=>[{presence:{name:'Ann',irx:[id,'Blade','n20','Longsword attack','Blade blazes',k]}}];irxPoll()}window.players=real;
 const x=armory()[0];o.irx=x.rx&&x.rx.n20===3&&(x.mem||[]).length>=1;o.irxTs=Array.isArray(tableState().irx)&&tableState().irx[3]==='n20';
 o.menu=!!document.querySelector('.nb[onclick="openPacks()"]')&&!!document.querySelector('.nb[onclick="openVoice()"]');return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await ctx.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2000);
const ph=await q.evaluate(()=>{const o={};PL.name='Ann';let sent=null;NET.room={presence:x=>{sent=x}};MYI['9']=parseItem({name:'Ember Brand, the Hot',tier:'Heroic',forge:'Weapon Forge',c:{flame:3}},'9');
 const l=irxReact({gfddb:'roll',die:20,nat:20,total:27,action:'Ember Brand attack'});o.n20=!!l&&/Ember Brand/.test(l)&&sent&&sent.irx[2]==='n20'&&sent.irx[0]==='9';
 sent=null;irxReact({gfddb:'roll',die:20,nat:1,total:4,action:'Stealth'});o.n1=sent&&sent.irx[2]==='n1';sent=null;const r2=irxReact({gfddb:'roll',die:20,nat:12,total:15,action:'Perception'});o.plain=r2===null&&!sent;
 if(typeof gotDdb==='function'){sent=null;try{gotDdb({gfddb:'roll',die:20,nat:20,total:25,mod:5,label:'Attack'})}catch(e){}o.hook=!!(sent&&sent.irx)}else o.hook=true;
 document.body.classList.add('tv');window.f3St=()=>({irx:['Ember Brand blazes <b>',Date.now(),Date.now(),'n20'].length?['Ember Brand blazes <b>','x',Date.now(),'n20']:null});
 window.f3St=()=>({irx:['Ember','Ember Brand blazes <b>',Date.now(),'n20']});t6Tv();const e=document.getElementById('t6Irx');o.tv=!!e&&/&lt;b&gt;/.test(e.innerHTML);document.body.classList.remove('tv');return o});
console.log('ph',JSON.stringify(ph));Object.keys(ph).forEach(k=>{if(ph[k]!==true)bad.push('ph '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
