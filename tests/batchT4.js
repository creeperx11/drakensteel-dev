const __P=require('path');const ROOT=process.env.FORGE_ROOT||(__P.join(__dirname,'..')+'/');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[],bad=[];
const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>errs.push('dm '+e.message));
await p.goto('file://'+ROOT+'GrandForge.html');await p.waitForTimeout(3500);
const r=await p.evaluate(()=>{SND.on=false;REN.pnrOff=1;REN.vcOff=1;REN.accOff=1;REN.mutOff=1;const o={};
 function run(plane,owner){S=fresh('weapon');S.owner=owner||'';if(plane)planeSet(plane);let g=0;while(!S.done&&g++<40){const s=cur();if(s.kind==='material'){S.picks[s.id]=0;confirmMaterial()}else if(s.kind==='method'){if(S.picks[s.id]==null)S.picks[s.id]=0;if(!S.res[s.id])strike(16);else next()}else if(s.kind==='awaken')awaken(19);else S.si++}saveArmory();try{closeO('resO')}catch(e){}}
 // books
 o.books=BOOKS.length===24;S=fresh('weapon');S.owner='Ann';S.si=1;while(cur().kind!=='method')S.si++;const row=cur().rows[0];const rc0=roomCheck();bookSet('Ann','b1',30);o.bookChk=roomCheck()===rc0+1&&bookPct('Ann','b1')===30;
 const a0=awakenPreview().base;bookSet('Ann','b4',60);o.bookAwk=awakenPreview().base===a0+1;
 const np=Object.keys(pinv('Ann').p).length;bookSet('Ann','b3',50);o.bookPart=Object.keys(pinv('Ann').p).length>np;
 openBooks('Ann');o.bookPanel=/Forging books/.test(document.getElementById('ebT').textContent)&&/30%/.test(document.getElementById('ebB').textContent);
 // planes
 S=fresh('weapon');S.si=1;while(cur().kind!=='method')S.si++;const d0=dcOf(cur().rows[0]);S.si=0;planeSet('abyss');S.si=1;while(cur().kind!=='method')S.si++;o.planeDc=dcOf(cur().rows[0])===d0+2;
 const ap0=(()=>{const q=S.plane;S.plane=null;const v=awakenPreview().base;S.plane=q;return v})();o.planeAwk=awakenPreview().base===ap0+3;
 run('fire','Ann');const x=armory()[0];o.planeItem=x.plane==='fire'&&(x.pw||[]).some(q=>/^🌀/.test(q.t));
 openPlanes();o.planePanel=/Planar forges/.test(document.getElementById('ebT').textContent);o.planeN=FPLANES.length>=10;
 // mine
 mineStart();const M=mineSt();o.mineStart=M&&M.depth===1&&M.rooms.length>=3;
 const si=M.rooms.indexOf('stairs');mineEnter(si);o.down=mineSt().depth===2;
 // resolve rooms with checks until a pending one
 let guard=0;while(!mineSt().over&&guard++<300){const m=mineSt();if(m.pend){mineEnter(m.pend.i,25)}else{const i=m.rooms.findIndex(k=>k!=='stairs');mineEnter(i<0?0:i)}}
 o.mineOver=mineSt().over===1;const ts=tableState();o.mineTs=!ts.mine;
 mineStart();mineSt().loot=[{k:'part',id:'pc_flame1',n:'x'},{k:'part',id:'pc_flame2',n:'y'}];const pp=pinv('').p.pc_flame1||0;mineEnd(true);o.mineKeep=(pinv('').p.pc_flame1||0)===pp+1;
 mineStart();o.mineTs2=Array.isArray(tableState().mine.r);openMine();o.minePanel=/mine delve/.test(document.getElementById('ebT').textContent);
 const real=players;window.players=()=>[{presence:{name:'Ann',mvote:[mineSt().t,mineSt().depth,1]}}];o.vote=mineVotes().Ann===1;window.players=real;mineEnd(true);
 // forge campaign
 REN.fcamp=null;openFCamp();o.camp=/Cold Forge/.test(document.getElementById('ebB').textContent);fcampNext();o.ch1=fcamp().ch===1;
 fcampNext();o.blocked=fcamp().ch===1||wld().cust.done.length>=1;fcampNext(true);o.skip=fcamp().ch>=2;
 fcampShow('Test','Scene text');o.fcs=tableState().fcs&&tableState().fcs.x==='Scene text';
 for(let k=0;k<10;k++)fcampNext(true);o.end=!!fcamp().ends;openFCamp();o.endTxt=/Ending/.test(document.getElementById('ebB').textContent);
 o.ts=!!tableState().books&&Array.isArray(tableState().books[pkey('Ann')]);
 o.menu=['openFCamp','openPlanes','openMine','openBooks'].every(f=>!!document.querySelector('.nb[onclick="'+f+'()"]'));
 try{closeO('ebO')}catch(e){}return o});
console.log('dm',JSON.stringify(r));Object.keys(r).forEach(k=>{if(r[k]!==true)bad.push(k)});
const q=await b.newPage({viewport:{width:420,height:860}});q.on('pageerror',e=>errs.push('ph '+e.message));await q.goto('file://'+ROOT+'Player.html');await q.waitForTimeout(2500);
const t=await q.evaluate(()=>{const o={};PL.name='Ann';const ST={mine:{t:5,d:3,l:6,n:2,r:[['⛏ Ore vein','A seam'],['⬇ Stairs down','Go deeper']],log:['x'],p:''},books:{ann:[['The Apprentice\'s Hammer',30,['+1 to shaping']]]},plane:['🔥 Fire','Hot']};window.f3St=()=>ST;const h=t4CardHtml();o.card=/Mine delve/.test(h)&&/My books/.test(h)&&/Fire/.test(h);let sent=null;NET.room={presence:x=>{sent=x}};mvote(1);o.vote=sent&&sent.mvote[2]===1&&sent.mvote[0]===5;
 document.body.classList.add('tv');ST.fcs={t:'Chapter',x:'Read <me>',d:Date.now()};t4Tv();o.tvMine=!!document.getElementById('t4Mine');o.tvScene=!!document.getElementById('t4Scene')&&/&lt;me&gt;/.test(document.getElementById('t4Scene').innerHTML);document.body.classList.remove('tv');return o});
console.log('ph',JSON.stringify(t));Object.keys(t).forEach(k=>{if(t[k]!==true)bad.push('ph '+k)});
console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs));await b.close()})();
