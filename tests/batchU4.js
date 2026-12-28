const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3000);
const r=await p.evaluate(()=>{SND.on=false;const o={};
 REN.tvwx={t:'night',w:'storm'};o.wx=u4Wx()==='storm';REN.tvwx={t:'day',w:'clear'};REN.cal={s:'autumn',w:'rain'};o.cal=u4Wx()==='rain'&&u4Season()==='autumn';
 u4Intro();const ts=tableState();o.intro=Array.isArray(ts.u4.intro)&&ts.u4.intro[0]===REN.u4intro;
 const A=armory();A.unshift({date:Date.now(),name:'Ember Fang, a blade',forge:DATA.weapon.title,wt:'Longsword',mt:'Ember Iron',owner:'Ann',c:{flame:6},xp:0,pw:[]});armSave(A);
 S=fresh('weapon');o.gal=(tableState().u4.gal||[]).length>=1;pick(0);confirmMaterial();o.galOff=tableState().u4.gal===null;
 u4LooksSet(0);o.off=tableState().u4.w==='';u4LooksSet(1);
 o.btn=!!document.querySelector('nav .nb[onclick="u4Intro()"]');return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const t=await b.newPage({viewport:{width:1300,height:760}});t.on('pageerror',e=>errs.push('tv '+e.message));await t.goto('file://'+ROOT+'Player.html?tv');await t.waitForTimeout(2000);
const tv=await t.evaluate(async()=>{const o={};let snd=[];const us=u4Snd;window.u4Snd=function(k){snd.push(k);return us.apply(this,arguments)};
 let ST={kind:'forge',mat:'Iron',step:2,u4:{w:'storm',s:'winter',intro:[5,['Ann','Bo'],''],gal:[{n:'Ember Fang',k:'',r:'Rare',o:'Ann',f:'Weapon Forge',l:1,sh:0,tx:[],wt:'Longsword',mt:'Ember Iron',c:{flame:3},d:1}]}};window.f3St=()=>ST;
 u4Tick();o.intro=!!document.getElementById('u4Intro')&&/Ann/.test(document.getElementById('u4Intro').textContent)&&/GRAND FORGE/.test(document.getElementById('u4Intro').textContent);o.introSnd=snd.indexOf('intro')>=0;
 o.fx=!!document.getElementById('u4Fx')&&U4.fx.w==='storm'&&u4FxKind('storm','winter')==='rain'&&u4FxKind('','autumn')==='leaves'&&u4FxKind('','spring')==='petals';
 await new Promise(r=>setTimeout(r,400));o.fxDraw=U4.fx.p.length>50;
 // idle gallery after 45 s without changes
 U4.idle=Date.now()-60000;u4Gal(ST);o.gal=!!document.getElementById('u4Gal')&&/Ember Fang/.test(document.getElementById('u4Gal').textContent)&&!!document.querySelector('#u4Gal svg');
 ST=Object.assign({},ST,{step:3});u4Tick();o.galOff=!document.getElementById('u4Gal');
 // natural 20 replays after the Awakening
 ST=Object.assign({},ST,{ro:['crit','m2:20:25::Ann','Folding']});u4Tick();o.track=U4.n20.length===3;
 let plays=[];window.G3D={scene:null,cv:document.createElement('canvas')};const gp=g3Play;window.g3Play=function(V,n,oc){plays.push(n);V.scene={dur:4000};};window.g3Caption=function(V,t){V.cap=t};
 ST=Object.assign({},ST,{kind:'done',item:{date:77}});u4Replays(ST);o.repQueued=U4.rep===77&&U4.n20.length===0;await new Promise(r=>setTimeout(r,6800));o.replay=plays.indexOf('Folding')>=0&&G3D.scene.dur>9000&&/Replay/.test(G3D.cap||'');window.g3Play=gp;
 // reveal effects per rarity
 SND.on=false;for(const rr of ['Common','Uncommon','Rare','Very Rare','Legendary','Artifact']){const e0=document.getElementById('u4Rv');if(e0)e0.remove();tvCut({rar:rr,frac:.5,date:'1',wt:'',mt:''});let ok=false;for(let i=0;i<40&&!ok;i++){await new Promise(r=>setTimeout(r,250));ok=!!document.querySelector('#tvCutO #u4Rv')}o['rv_'+rr]=ok}
 o.revSnd=snd.indexOf('Legendary')>=0;
 // step sounds through g3Play
 snd=[];window.u4Snd=function(k){snd.push(k)};const V={yaw:0,pitch:.4};try{g3Play(V,'Quenching','great')}catch(e){}o.stepSnd=snd.indexOf('quench')>=0;
 return o});
console.log('tv',JSON.stringify(tv));Object.keys(tv).forEach(k=>{if(tv[k]!==true)bad.push('tv '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
