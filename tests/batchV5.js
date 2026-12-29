const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');const CORE=/core\/$/.test(ROOT);
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});const errs=[],bad=[],o={};
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm:'+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
Object.assign(o,await p.evaluate(async(CORE)=>{SND.on=false;REN.v5sugOff=0;window.askConfirm=(t,f)=>f();window.confirm=()=>true;const r={};
 newForging();setForge('weapon',true);const iron=DATA.weapon.stages[0].rows.findIndex(x=>x.name==='Iron');pick(iron);confirmMaterial();render();
 const G=v5Sugs();r.suggests=!!G&&G.good.some(x=>x.n==='Defense'&&/rewards it/.test(x.why.join(' ')));r.box=!!document.getElementById('v5Sug')&&/Defense/.test(document.getElementById('v5Sug').innerText);
 r.noSideEffect=S.picks[cur().id]==null;
 const btn=[...document.querySelectorAll('#v5Sug button')].find(b=>b.textContent==='Choose');btn.click();r.choose=cur().rows[S.picks[cur().id]].name==='Defense';
 v5SugSet();render();r.off=!document.getElementById('v5Sug')&&REN.v5sugOff===1;v5SugSet();
 // the tour
 REN.v5tour=0;v5Tour();await new Promise(z=>setTimeout(z,100));r.tour=!!document.getElementById('v5TourO')&&V5T.L.length>=4;let g=0;while(V5T.i<V5T.L.length&&g++<20){V5T.i++;v5TourShow()}
 const end=document.getElementById('v5TourO').innerText;r.tourEnd=U6T<2?/edition adds/.test(end):/everything/.test(end);v5TourEnd();r.tourDone=!document.getElementById('v5TourO')&&REN.v5tour===1;
 r.menu=['v5SugSet','v5Tour'].every(n=>!!document.querySelector('button[onclick="'+n+'()"]'));return r},CORE));
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('pl:'+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2500);
Object.assign(o,await q.evaluate(async()=>{const r={};r.setting=/Dice camera/.test(dispHtml());localStorage.setItem('grandforge.v5cam','1');
 const host=document.createElement('div');host.innerHTML='<div class="callrow"><input id="cMod" value="3"><button class="b pr" onclick="plAnswer()">Roll the d20</button></div>';document.body.appendChild(host);v5CamBtns();r.btn=!!host.querySelector('.v5cb');
 let got=null,sent=null;window.plAnswer=function(){got=JSON.parse(JSON.stringify(PL.extNat));const m={kind:'free',label:'t',die:20,res:[PL.extNat.nat],nat:PL.extNat.nat,mod:PL.extNat.mod,total:PL.extNat.nat+PL.extNat.mod,mode:''};try{plSend(m)}catch(e){};sent=m};
 window.V5OCR=()=>17;host.querySelector('.v5cb').click();await new Promise(z=>setTimeout(z,2500));const v=document.getElementById('v5V');r.camera=!!v&&v.videoWidth>0;
 v5Read();await new Promise(z=>setTimeout(z,400));r.read=V5C.sug===17&&/looks like a/.test(document.getElementById('v5Msg').innerText)&&!!document.querySelector('#v5Pad button[style*="fbbf24"]');r.stopped=!V5C.st;
 v5Use(15);r.used=!!got&&got.nat===15&&got.mod===3&&!document.getElementById('v5Cam');r.flag=!!sent&&sent.cam===1&&sent.camfix===17;r.cleared=PL.extNat===null;
 const c=document.createElement('canvas');window.V5OCR=undefined;delete window.V5OCR;r.noReader=(await v5Ocr(c))===0||'TextDetector' in window;
 return r}));
console.log(JSON.stringify(o));Object.keys(o).forEach(k=>{if(o[k]!==true)bad.push(k)});console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
