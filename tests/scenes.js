const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:900,height:700}});const errs=[],bad=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+ROOT+'Player.html');await p.waitForTimeout(2000);
const r=await p.evaluate(async()=>{const o={};const want={Material:'pour',Fold:'hammer',Quench:'quench',Soul:'infuse',Finish:'polish',Stringing:'string','Core Event':'event',Awaken:'awaken',Ink:'pour',Runes:'infuse',Carving:'hammer'};o.types=Object.keys(want).every(k=>g3SceneType(k)===want[k]);
 const h=document.createElement('div');h.style.width='600px';document.body.appendChild(h);const V=g3Start(h,{});if(!V){o.gl='no webgl';return o}V.st={forge:'Weapon Forge',kind:'method',step:3,steps:11,col:'#38bdf8'};
 for(const n of Object.keys(want))for(const oc of ['fail','basic','great','crit','legendary']){V.yaw=Math.PI;g3Play(V,n,oc);for(let i=0;i<14;i++){g3Frame(V,V.scene?V.scene.t0+V.scene.dur*i/14:performance.now())}}
 o.caption=!!V.cap&&/Carving.*Legendary/.test(V.cap.textContent);g3Play(V,'Fold','crit');o.front=Math.cos(V.yaw+.25)>.3;g3Frame(V,V.scene.t0+V.scene.dur+10);o.ends=V.scene===null;o.sparks=V.sp.length>0;
 g3Play(V,'<b>x</b>','fail');o.safe=!V.cap.innerHTML.includes('<b>');return o});
console.log(JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
