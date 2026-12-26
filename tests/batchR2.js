const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];const ck=(c,n)=>{if(!c)bad.push(n)};
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
const r=await p.evaluate(()=>{SND.on=false;RM=true;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;const o={};const toM=()=>{while(cur().kind!=='method')S.si++;S.picks[cur().id]=0};
 const finish=()=>{let g=0;while(!S.done&&g++<40){const s=cur();if(s.kind==='material'){S.picks[s.id]=0;confirmMaterial()}else if(s.kind==='method'){if(S.picks[s.id]==null)S.picks[s.id]=0;if(!S.res[s.id])strike(12);else next()}else if(s.kind==='awaken'){awaken(12)}else S.si++}};
 // 14 mutations
 S=fresh('weapon');S.picks.material=0;confirmMaterial();o.mut1=!!mutRoll('yes');mutRoll('yes');const m3=mutRoll('bad');o.mutBad=!!(m3&&m3.bad);finish();saveArmory();try{closeO('resO')}catch(e){}const it=armory()[0];o.mutPw=(it.pw||[]).filter(q=>/^Mutation:/.test(q.t)).length===3;
 // 15 heat
 REN.heatOn=1;S=fresh('weapon');S.picks.material=0;confirmMaterial();toM();S.heat=10;S.hz=50;const RW=cur().rows[0];const dCold=dcOf(RW,0);S.heat=60;const dOk=dcOf(RW,0);o.heatDc=dCold-dOk===2;S.heat=95;const i0=S.inst;strike(12);o.heatInst=S.inst>i0;heatDraw();o.heatW=!!document.getElementById('gfHeat');REN.heatOn=0;heatDraw();
 // 19 accidents
 REN.accOff=0;S=fresh('weapon');S.picks.material=0;confirmMaterial();accScene(true);o.accPanel=/Forge accident/.test(document.getElementById('ebT').textContent);accPick('item');finish();saveArmory();try{closeO('resO')}catch(e){}o.accPw=(armory()[0].pw||[]).some(q=>q.t==='Scarred by Fire');REN.accOff=1;
 // 18 combos
 const cx={mt:'Dragon Scale',tx:['Storm Fold'],c:{storm:2},name:'X'};o.combo=comboFind(cx).some(c=>c[0]==='c_stormscale');openCombos();o.comboPanel=/Undiscovered combo/.test(document.getElementById('ebB').textContent);
 // 21 item bounties
 REN.ibty=[{f:F().title,e:'',t:0,rw:'100 gp'}];const bx={forge:F().title,tier:F().awaken[3].tier,c:{},owner:'Ann',date:1,name:'Axe'};o.ib=!!ibCheck(bx)&&REN.ibty[0].won==='Ann';openIBounty();o.ibPanel=/Claimed by Ann/.test(document.getElementById('ebB').textContent);
 // 22 duels
 const A=armory();while(A.length<2){A.push({forge:F().title,tier:'Common',name:'Z'+A.length,date:A.length+5,c:{}})}localStorage.setItem(AK,JSON.stringify(A));const D=iduelRun(0,1);o.duel=!!D&&D.rd.length>=2&&!!D.w;const tsd=tableState();o.duelTs=!!tsd.idl;
 // 23 forge levels
 REN.fxp=0;o.lv1=flvl()===1;REN.fxp=13;o.lv3=flvl()===3;const fp0=(()=>{REN.fxp=0;return fresh('weapon').fp})();REN.fxp=13;o.lvFp=fresh('weapon').fp-fp0===1;openForgeLv();o.lvPanel=/level 3/.test(document.getElementById('ebT').textContent);REN.fxp=0;
 // 24 conditions
 REN.fcondOn=1;REN.fcond='festival';S=fresh('weapon');S.picks.material=0;confirmMaterial();const a1=awakenPreview().base;REN.fcondOn=0;const a0=awakenPreview().base;o.fcAw=a1-a0===1;REN.fcondOn=1;newSession(true);o.fcNew=!!REN.fcond;o.fcTs=!!tableState().fcond;REN.fcondOn=0;
 // 25 lineage
 const parentDate=armory()[0].date;S=fresh('weapon');linStart(0);o.linParent=!!S.parent;finish();saveArmory();try{closeO('resO')}catch(e){}const kid=armory()[0];o.lin=kid.parent&&String(kid.parent.d)===String(parentDate)&&kid.parent.gen>=2;o.heir=(kid.pw||[]).some(q=>/^Heirloom trait/.test(q.t));openFamTree(0);o.tree=/generation/.test(document.getElementById('ebB').textContent);
 // 26 signature moves
 o.sigSet=sigmSet('Ann','Thunderclap Fold','plus5');S=fresh('weapon');S.owner='Ann';S.picks.material=0;confirmMaterial();const nm0=S.nextMod||0;o.sigUse=sigmUse()&&S.nextMod-nm0===5&&!sigmUse();o.sigTv=Array.isArray(tableState().sigb);
 // 27 party challenge
 pchStart(10,1);o.pchTs=Array.isArray(tableState().pch);const x2=armory();x2.unshift({forge:F().title,tier:F().awaken[5].tier,name:'Fast',date:Date.now(),c:{}});localStorage.setItem(AK,JSON.stringify(x2));const P=pchEnd();o.pch=P&&P.won&&REN.pchalPerk===1;S=fresh('weapon');o.pchPerk=S.pchal===1;
 // 28 cursed commission
 ccOffer(1);o.cc=ccCheck({pw:[{t:'x',bad:1}],name:'Dark',date:2,forge:F().title,tier:'Common'})&&(REN.curdebt||[]).length===1;
 // 17 bids
 const a3=armory();a3.unshift({forge:F().title,tier:F().awaken[6].tier,name:'Sellme',date:77,c:{}});localStorage.setItem(AK,JSON.stringify(a3));openBids(0);bidRound();o.bidPanel=/Buyers bid/.test(document.getElementById('ebT').textContent);const n3=armory().length;o.sold=bidSell(0)>0&&armory().length===n3-1;
 o.menu=['openCombos','openIBounty','openIDuel','openForgeLv','openFcond','openSigm','openPChal','openCurCom'].every(f=>!!document.querySelector('.nb[onclick="'+f+'()"]'));
 try{closeO('ebO')}catch(e){}return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:1280,height:720}});q.on('pageerror',e=>errs.push('tv '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2500);
const t=await q.evaluate(()=>{const o={};PL.name='Ann';const ST={fcond:['🎉 A festival in town','Every item gets +1'],pch:[Date.now()+90000,10,4],ibty:[['Weapon, Heroic or better','100 gp']],sigm:{ann:{p:'Ann',n:'Thunderclap',e:'plus5'}},flv:[3,'Ember Hall'],idl:{a:'A',b:'B',rd:[[12,9],[15,3]],w:'A',t:5},sigb:['Ann','Thunderclap'],heat:[60,40]};window.f3St=()=>ST;const h=r2PHtml();o.phone=/festival/.test(h)&&/Item bounties/.test(h)&&/My signature move/.test(h)&&/Ember Hall/.test(h)&&/4 of 10/.test(h);
 document.body.classList.add('tv');r2Tv();o.tv=['r2Duel','r2Sig','r2Pch','r2Fc','r2Heat'].every(id=>!!document.getElementById(id));delete ST.idl;delete ST.sigb;r2Tv();o.tvGone=!document.getElementById('r2Duel')&&!document.getElementById('r2Sig');return o});
console.log('tv',JSON.stringify(t));Object.keys(t).forEach(k=>{if(t[k]!==true)bad.push('tv '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
