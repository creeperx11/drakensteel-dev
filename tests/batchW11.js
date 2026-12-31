// Foundry VTT export: forged items become full dnd5e 2024 items (attack, damage, properties, mastery, range, AC, price).
const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const c=await b.newContext();const h=fs.readFileSync(ROOT+'GrandForge.html','utf8');
await c.route('http://f.test/**',q=>q.fulfill({body:h,contentType:'text/html'}));await c.addInitScript(fs.readFileSync(__P.join(__dirname,'mockroom.js'),'utf8'));
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://f.test/');await p.waitForTimeout(2500);
const r=await p.evaluate(()=>{SND.on=false;RM=true;const o={};
 const make=(fk,wt)=>{S=fresh(fk);S.tier=4;S.owner='Ex';S.wtype=wt;let g=0;while(!S.done&&g++<90){const s=cur();if(s.kind==='material'){S.picks[s.id]=0;confirmMaterial()}else if(s.kind==='method'){if(S.picks[s.id]==null)S.picks[s.id]=0;if(!S.res[s.id])strike(15);else next()}else if(s.kind==='event'){if(!S.res[s.id])applyEvent(5);else next()}else awaken(15)}saveArmory();return armory()[0]};
 const sw=foundryOf(make('weapon','longsword')),bow=foundryOf(make('ranged','longbow')),pl=foundryOf(make('armor','plate')),sh=foundryOf(make('armor','shield'));
 const act=x=>Object.values(x.system.activities||{})[0]||{};
 o.sword=[sw.type,sw.system.type.value,sw.system.type.baseItem,sw.system.damage.base.number,sw.system.damage.base.denomination,sw.system.damage.base.types[0],sw.system.damage.versatile&&sw.system.damage.versatile.denomination,sw.system.properties.join(','),sw.system.mastery,act(sw).type,act(sw).attack.type.value,act(sw).range.value,sw.system.weight.value,sw.system.source.rules];
 o.bow=[bow.system.type.value,bow.system.range.value,bow.system.range.long,bow.system.properties.join(','),bow.system.mastery,act(bow).attack.type.value];
 o.plate=[pl.type,pl.system.type.value,pl.system.type.baseItem,pl.system.armor.value,pl.system.armor.dex,pl.system.strength,pl.system.properties.join(',')];
 o.shield=[sh.system.type.value,sh.system.armor.value];
 o.common=[sw.system.rarity,typeof sw.system.price.value,sw.img,!!sw.system.description.value,sw.flags.drakensteel.forge];
 o.rarOk=[sw,bow,pl,sh].every(x=>['common','uncommon','rare','veryRare','legendary','artifact'].includes(x.system.rarity));
 o.attOk=[sw,bow,pl,sh].every(x=>['','required'].includes(x.system.attunement));
 o.idOk=/^[A-Za-z0-9]{16}$/.test(act(sw)._id);
 const m=foundryMacro(armory());let ok=true;try{new (Object.getPrototypeOf(async function(){}).constructor)('Item','ui',m)}catch(e){ok=String(e)}o.macro=ok;
 o.json=JSON.parse(JSON.stringify(sw)).name===sw.name;
 openExport(0);o.hint=/Import Data/.test(document.body.innerText);
 return o});
console.log(JSON.stringify(r));
const s=r.sword,ok=s[0]==='weapon'&&s[1]==='martialM'&&s[2]==='longsword'&&s[3]===1&&s[4]===8&&s[5]==='slashing'&&s[6]===10&&/mgc/.test(s[7])&&/ver/.test(s[7])&&s[8]==='sap'&&s[9]==='attack'&&s[10]==='melee'&&s[11]==='5'&&s[12]===3&&s[13]==='2024'
 &&r.bow[0]==='martialR'&&r.bow[1]===150&&r.bow[2]===600&&/amm/.test(r.bow[3])&&/two/.test(r.bow[3])&&/hvy/.test(r.bow[3])&&r.bow[4]==='slow'&&r.bow[5]==='ranged'
 &&r.plate[0]==='equipment'&&r.plate[1]==='heavy'&&r.plate[2]==='plate'&&r.plate[3]===18&&r.plate[4]===0&&r.plate[5]===15&&/stealthDisadvantage/.test(r.plate[6])
 &&r.shield[0]==='shield'&&r.shield[1]===2&&r.common[1]==='number'&&/^icons\//.test(r.common[2])&&r.common[3]&&r.common[4]&&r.rarOk&&r.attOk&&r.idOk&&r.macro===true&&r.json&&r.hint;
console.log(ok&&!errs.length?'pass':'FAIL', 'errs', JSON.stringify(errs));await b.close()})().catch(e=>{console.log('FAIL',e.stack)});
