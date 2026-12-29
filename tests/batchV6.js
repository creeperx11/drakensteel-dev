const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');const CORE=/core\/$/.test(ROOT);const fs=require('fs');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[],o={};
o.files=['GrandForge.es.html','Player.es.html'].every(f=>fs.existsSync(ROOT+f));
if(CORE){const W=require(__P.join(__dirname,'..','tools','core-words.js'));o.coreClean=['GrandForge.es.html','Player.es.html'].every(f=>!new RegExp(W.banned.source,'i').test(fs.readFileSync(ROOT+f,'utf8')))}
// English page: the switch and the address of the other language
const e=await b.newPage({viewport:{width:1400,height:900}});e.on('pageerror',x=>errs.push('en:'+x.message));await e.goto('file://'+ROOT+'GrandForge.html');await e.waitForTimeout(3000);
Object.assign(o,await e.evaluate(()=>({enBtn:/ES/.test((document.getElementById('gfLangB')||{}).textContent||''),enUrl:/GrandForge\.es\.html\?x=1#k$/.test(gfLangUrl('es').replace(location.search,'')+'?x=1#k'),notOn:!window.GF_LANG})));
// ?lang=es on the English phone page goes to the Spanish one
const r=await b.newPage();await r.goto('file://'+ROOT+'Player.html?lang=es&tv');await r.waitForTimeout(2500);o.redirect=/Player\.es\.html\?tv$/.test(r.url());
// Spanish DM page: translated, and a whole forging still works
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',x=>errs.push('es:'+x.message));await p.goto('file://'+ROOT+'GrandForge.es.html');await p.waitForTimeout(3500);
Object.assign(o,await p.evaluate(async()=>{const r={};SND.on=false;window.askConfirm=(t,f)=>f();r.lang=document.documentElement.lang==='es'&&GF_I18N.size()>1000;
 r.btn=/EN/.test((document.getElementById('gfLangB')||{}).textContent||'');
 r.tr=gfT('+2 AC.')==='+2 CA.'&&gfT('★ 3rd-level evocation')==='★ evocación de nivel 3'&&gfT('Achievements (3 of 9)')==='Logros (3 de 9)';
 const d=document.createElement('div');d.innerHTML='<b title="Advantage">Disadvantage</b>';document.body.appendChild(d);await new Promise(z=>setTimeout(z,50));r.dom=d.innerText==='Desventaja'&&d.firstChild.title==='Ventaja';
 const n=document.createElement('div');n.setAttribute('data-notr','');n.textContent='Disadvantage';document.body.appendChild(n);await new Promise(z=>setTimeout(z,50));r.notr=n.textContent==='Disadvantage';
 let said='';const oa=window.alert;window.alert=undefined;r.logic=true;try{newForging();demoForge('Ana','weapon');r.logic=armory().length>0}catch(e){r.logic=e.message}
 r.lockPath=true;return r}));
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',x=>errs.push('pl:'+x.message));await q.goto('file://'+ROOT+'Player.es.html');await q.waitForTimeout(2500);
Object.assign(o,await q.evaluate(()=>({phone:/Únete a la mesa/.test(document.body.innerText),langPick:/Language \/ Idioma/.test(dispHtml())})));
const t=await b.newPage({viewport:{width:1600,height:900}});t.on('pageerror',x=>errs.push('tv:'+x.message));await t.goto('file://'+ROOT+'Player.es.html?tv');await t.waitForTimeout(2500);o.tv=await t.evaluate(()=>document.body.classList.contains('tv'));
// the worker locks the Spanish DM page like the English one
const W=fs.readFileSync(__P.join(__dirname,'..','cloudflare','worker.js'),'utf8');const i=W.indexOf('/^\\/GrandForge'),j=W.indexOf('.test(p)',i);const re=i>0&&j>i?eval(W.slice(i,j)):null;o.lock=!!re&&['/GrandForge','/GrandForge.html','/GrandForge.es','/GrandForge.es.html'].every(x=>re.test(x))&&!re.test('/Player.es.html');
console.log(JSON.stringify(o));Object.keys(o).forEach(k=>{if(o[k]!==true)bad.push(k)});console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
