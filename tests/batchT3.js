const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));
await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
const r=await p.evaluate(async()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};
 function forgeOne(){S=fresh('weapon');let g=0;while(!S.done&&g++<40){const s=cur();if(s.kind==='material'){S.picks[s.id]=0;confirmMaterial()}else if(s.kind==='method'){if(S.picks[s.id]==null)S.picks[s.id]=0;if(!S.res[s.id])strike(16);else next()}else if(s.kind==='awaken')awaken(19);else S.si++}saveArmory();try{closeO('resO')}catch(e){}}
 forgeOne();forgeOne();forgeOne();travelScan();o.seed=!!wld().seen;
 const f0=wld().t.fame;forgeOne();o.fame=wld().t.fame>f0;
 // an item leaves: travels
 const A=armory();const gone=A.splice(1,1)[0];localStorage.setItem(AK,JSON.stringify(A));travelScan();o.trav=wld().trav.length===1&&wld().trav[0].s.n===e1Name(gone);
 for(let k=0;k<6;k++)travelAdvance();o.travNews=wld().trav[0].h.length>1;
 // customers
 const c=custOffer();o.cust=!!c&&wld().cust.act.length===1;const n0=armory().length;o.deliver=['good','bad'].indexOf(custDeliver(0,0))>=0&&armory().length===n0-1;travelScan();o.custTrav=wld().trav.some(t=>t.via===c[0]);
 const rep=custReports();o.report=rep.length===1&&wld().cust.done[0].told===1;
 // choices
 wld().dil=null;const d=dilOffer('cult');o.dil=d==='cult';const fe=wld().t.fear;dilChoose('cult_gold');o.flag=wFlag('cult_gold')&&wld().t.fear>fe&&!wld().dil;
 wld().t.fame=5;o.flagCust=custAvail().some(z=>z[7]==='cult_gold');
 o.gossip=townGossip(6).length>0;o.guard=guardGear().length>5;
 // prices follow the town
 wld().t.prosp=9;const pr=pPrice({p:5},0);wld().t.prosp=5;const pr2=pPrice({p:5},0);o.price=pr===pr2+1;
 // legacy vault
 let blob=null;const oc=URL.createObjectURL;URL.createObjectURL=x=>{blob=x;return'blob:x'};legacyExport('all');URL.createObjectURL=oc;const txt=await blob.text();const J=JSON.parse(txt);o.exp=J.gfLegacy===1&&J.items.length===armory().length;
 const before=armory().length;o.imp=legacyImport(txt)===''&&armory().length===before*2&&armory()[0].relic&&/Ancient relic/.test(JSON.stringify(armory()[0].pw));
 o.badImp=legacyImport('{"x":1}')!==''&&legacyImport('nope')!=='';
 // new session moves the world
 const nn=wld().news.length;newSession(true);try{closeO('recapO')}catch(e){}o.session=wld().news.length>=nn;
 ['town','trav','cust','choice','vault','news'].forEach(t=>{openWorld(t)});o.panel=/Living world/.test(document.getElementById('ebT').textContent);try{closeO('ebO')}catch(e){}
 o.ts=Array.isArray(tableState().wld.t);o.menu=!!document.querySelector('.nb[onclick="openWorld()"]');return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2500);
const t=await q.evaluate(()=>{window.f3St=()=>({wld:{t:[6,2,4,5],g:['A bard sings <b>'],n:['🌍 news'],gg:'Iron spears'}});const h=worldCardHtml();return{card:/The town/.test(h)&&/news/.test(h)&&!/<b>'/.test(h)&&/&lt;b&gt;/.test(h)}});
console.log('ph',JSON.stringify(t));Object.keys(t).forEach(k=>{if(t[k]!==true)bad.push('ph '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
