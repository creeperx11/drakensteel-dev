const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
const r=await p.evaluate(()=>{const o={};REN.begin=0;
 o.newStd=REN.fsize==='standard';const get=l=>{const s=SETS.find(x=>x[1].indexOf(l)===0);return!!s[2]()};
 const vis=()=>[...document.querySelectorAll('.mdrop .mh6')].filter(h=>h.style.display!=='none').map(h=>h.textContent.trim());
 fszSet('deep',true);const nDeep=vis().length;o.deep=get('Heat gauge')&&get('Forge conditions')&&get('Forbidden techniques');
 fszSet('light',true);const L=vis();o.light=!get('Momentum')&&!get('Masterwork mutations')&&!get('Heat gauge')&&get('Forging skill bonus');o.lightMenus=L.length<nDeep&&L.indexOf('At the anvil')>=0&&L.indexOf('Forge rules')<0;
 fszSet('standard',true);const St=vis();o.std=get('Momentum')&&get('Masterwork mutations')&&!get('Heat gauge');o.stdMenus=St.length>L.length&&St.length<nDeep&&St.indexOf('Smiths')>=0;
 fszSet('deep',true);o.back=vis().length===nDeep;
 openFSize();const B=document.getElementById('ebB').textContent;o.panel=/Light/.test(B)&&/Standard/.test(B)&&/Deep/.test(B)&&/in use/.test(B);
 o.chip=/Deep/.test((document.getElementById('fszChip')||{}).textContent||'');o.menu=!!document.querySelector('.nb[onclick="openFSize()"]');
 // the fast table scan still fills new forge tables
 o.newf=!!(DATA.jewelry&&FORGE_GAMES.jewelry&&PROFS);
 try{closeO('ebO')}catch(e){}return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
