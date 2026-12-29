const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
// fails if any script on the pages does not even parse (these show up only as console errors)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
for(const pg of ['GrandForge.html','Player.html','Player.html?tv','core/GrandForge.html','core/Player.html']){const p=await b.newPage();p.on('pageerror',e=>errs.push(pg+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&/Unexpected|SyntaxError|Invalid or unexpected|missing \)|is not defined/.test(m.text()))errs.push(pg+': '+m.text())});
 const u=pg.startsWith('core/')?__P.join(__dirname,'..')+'/'+pg:ROOT+pg;await p.goto('file://'+u);await p.waitForTimeout(3000);await p.close()}
console.log('errs',JSON.stringify(errs));await b.close()})();
