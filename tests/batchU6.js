const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];
async function tier(t,core){const c=await b.newContext({viewport:{width:1400,height:900}});const p=await c.newPage();p.on('pageerror',e=>errs.push(t+' '+e.message));await p.addInitScript(v=>{if(v!=null)localStorage.setItem('grandforge.u6test',String(v))},t);await p.goto('file://'+ROOT+(core?'core/':'')+'GrandForge.html');await p.waitForTimeout(3500);
 const r=await p.evaluate(async()=>{const vis=f=>[...document.querySelectorAll('.mdrop button')].some(b=>mlayKey(b)===f&&!b.classList.contains('u6x'));let up=0;const es=ebShow;window.ebShow=function(t){if(/edition/.test(t))up++;return es.apply(this,arguments)};
  const o={T:U6T,mine:vis('openMine'),harvest:vis('openHarvest'),practice:vis('openPractice'),homebrew:vis('openHomebrew'),badge:(document.getElementById('u6Bd')||{}).textContent||''};
  await new Promise(r=>setTimeout(r,2300));o.mut=!!REN.mutOff;openMine();o.mineUp=up;up=0;setForge('jewelry');o.jewel=S.forge==='jewelry';o.jUp=up;setForge('armor');o.armor=S.forge==='armor';
  o.menus=[...document.querySelectorAll('.ngm > .menu')].filter(m=>!m.classList.contains('u6x')).length;return o});await c.close();return r}
const f=await tier(0,true),bs=await tier(1,true),fu=await tier(2,true),me=await tier(null,false);
console.log(JSON.stringify({f,bs,fu,me}));
const ck=(n,v)=>{if(!v)bad.push(n)};
ck('free tier',f.T===0&&/Free/.test(f.badge));ck('free hides',!f.mine&&!f.harvest&&!f.homebrew&&f.practice);ck('free upgrade card',f.mineUp===1&&!f.jewel&&f.jUp===1&&f.armor);ck('free rules off',f.mut);
ck('basic',bs.T===1&&!bs.mine&&bs.harvest&&bs.homebrew&&!bs.jewel&&bs.jUp===1&&bs.armor&&bs.mineUp===1&&bs.mut);
ck('full',fu.T===2&&fu.mine&&fu.harvest&&fu.jewel&&fu.mineUp===0&&!fu.mut);
ck('own forge',me.T===2&&me.mine&&me.jewel&&me.badge===''&&me.mineUp===0);
ck('menus',f.menus<bs.menus||f.menus<=fu.menus);
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
