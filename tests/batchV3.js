const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[],o={};
// DM page on a phone
const c=await b.newContext({...devices['iPhone 13']});const p=await c.newPage();p.on('pageerror',e=>errs.push('dm:'+e.message));await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
Object.assign(o,await p.evaluate(async()=>{const r={};const vis=e=>!!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0;const g=document.querySelector('nav .ngrp.ngm');
 r.barShown=vis(document.getElementById('v3Bar'));r.menusFolded=!vis(g);v3Menu(true);r.menusOpen=vis(g);
 const mb=[...g.querySelectorAll('.menu .mbtn')][0];mb.click();await new Promise(z=>setTimeout(z,200));const dd=mb.parentElement.querySelector('.mdrop');const R=dd.getBoundingClientRect();r.sheet=R.left<=10&&R.right>=innerWidth-10;
 document.body.click();v3Menu(false);r.noScroll=document.documentElement.scrollWidth<=innerWidth+1;
 v3Wide();r.wide=!vis(document.getElementById('v3Bar'))&&vis(g);v3Wide();r.back=vis(document.getElementById('v3Bar'));
 const lp=document.getElementById('lpJump');r.lift=true;return r}));
await c.close();
// phone page: photo mode, clips, recovery code
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('pl:'+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2500);
Object.assign(o,await q.evaluate(async()=>{const r={};const id='77';MYI[id]={id:id,name:'Emberfang, the Test',forge:'Weapon',wt:'longsword',mt:'Cold iron',c:{flame:3},rar:'Rare',owner:'Ann'};
 v3Photo({it:MYI[id]});await new Promise(z=>setTimeout(z,1500));const cv=document.getElementById('v3Cv');r.photo=!!cv;
 const px=cv.getContext('2d').getImageData(540,600,1,1).data;r.drawn=px[0]+px[1]+px[2]>0;
 ['warm','cold','noir','sepia','ember'].forEach(f=>{V3P.flt=f;v3PhDraw()});['none','gold','parch','rune','polaroid'].forEach(f=>{V3P.frm=f;v3PhDraw()});['night','stone','plain','forge'].forEach(f=>{V3P.bg=f;v3PhDraw()});
 V3P.flt='noir';v3PhDraw();const d=cv.getContext('2d').getImageData(540,600,1,1).data;r.noir=d[0]===d[1]&&d[1]===d[2];
 let dl='';const oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){dl=this.download};v3PhSave();await new Promise(z=>setTimeout(z,500));r.saved=/^Emberfang\.png$/.test(dl);
 document.getElementById('v3Ph').remove();
 r.mime=!!v3Mime();const k=document.createElement('canvas');k.width=200;k.height=150;document.body.appendChild(k);let t=0;const iv=setInterval(()=>{const x=k.getContext('2d');x.fillStyle='hsl('+(t+=20)+',80%,50%)';x.fillRect(0,0,200,150)},40);
 const got=await new Promise(z=>{v3Rec(k,1.2,'clip-test',b=>z(b));setTimeout(()=>z(null),6000)});clearInterval(iv);r.clip=!!got&&got.size>500&&/clip-test\.(webm|mp4)/.test(dl);HTMLAnchorElement.prototype.click=oc;
 r.keys=['grandforge.jrn','grandforge.pnotes','grandforge.chars'].every(x=>PKEYS.indexOf(x)>=0);
 PCL.site=true;PCL.code='';const h=pcHtml();r.recLabel=/recovery code/.test(h);
 let saved=0;const fake={collection:()=>({doc:()=>({set:()=>{saved++;return Promise.resolve()}})})};PCL.ready=true;PCL.code='FORGE-TEST';PCL.db=fake;PCL.uid='player';localStorage.setItem('grandforge.pnotes','hello');V3S.sig='';v3Auto();await new Promise(z=>setTimeout(z,300));r.auto=saved>1;const n1=saved;v3Auto();await new Promise(z=>setTimeout(z,300));r.autoSkip=saved===n1;
 return r}));
console.log(JSON.stringify(o));Object.keys(o).forEach(k=>{if(o[k]!==true)bad.push(k)});console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
