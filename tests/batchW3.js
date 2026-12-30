// The new "drakensteel" worker reads what the old "grandforge" worker still holds.
const __P=require('path');const ROOT=__P.join(__dirname,'..')+'/';const fs=require('fs');
(async()=>{const bad=[],errs=[];const ck=(n,v)=>{if(!v)bad.push(n)};
 const src=fs.readFileSync(ROOT+'cloudflare/worker.js','utf8');const tmp=__P.join(require('os').tmpdir(),'gf-w3-'+process.pid+'.mjs');fs.writeFileSync(tmp,src);
 const M=await import('file://'+tmp);fs.unlinkSync(tmp);const W=M.default;
 const store=()=>{const m=new Map();return{get:async k=>m.get(k),put:async(k,v)=>{if(typeof k==='object')Object.entries(k).forEach(([a,b])=>m.set(a,b));else m.set(k,v)},delete:async k=>m.delete(k),list:async()=>new Map(),setAlarm:async()=>{},deleteAll:async()=>m.clear(),_m:m}};
 const ns=Cls=>{const objs={};return{idFromName:n=>n,get:id=>{if(!objs[id])objs[id]=new Cls({storage:store()});return{fetch:r=>objs[id].fetch(r)}},objs}};
 const env={OLD_ORIGIN:'https://old.example',VAULT:ns(M.Vault),BOARD:ns(M.Board),ASSETS:{fetch:async()=>new Response('x')}};
 const SAVE=new Uint8Array(64).fill(7),calls=[];
 global.fetch=async(u)=>{u=String(u);calls.push(u);
  if(u==='https://old.example/api/cloud/'+'a'.repeat(64)+'/main')return new Response(SAVE,{status:200});
  if(u.startsWith('https://old.example/api/cloud/'))return new Response('',{status:404});
  if(u.startsWith('https://old.example/api/link/'))return new Response(JSON.stringify({posts:[{at:5,b:'oldpost'}],now:9}),{status:200});
  if(u.startsWith('https://old.example/api/league'))return new Response(JSON.stringify({n:1,top:[{name:'Old Forge',score:40,stats:{},at:1}]}),{status:200});
  throw new Error('offline')};
 const go=(path,init)=>W.fetch(new Request('https://drakensteel.com'+path,init),env,{});
 const sp='a'.repeat(64);
 // a save that only the old worker has
 let r=await go('/api/cloud/'+sp+'/main');let b=new Uint8Array(await r.arrayBuffer());ck('save from old',r.status===200&&b.length===64&&b[0]===7);
 const n1=calls.length;r=await go('/api/cloud/'+sp+'/main');ck('copied, old not asked again',r.status===200&&calls.length===n1);
 r=await go('/api/cloud/'+'b'.repeat(64)+'/main');ck('missing everywhere',r.status===404);
 // a newer save written here wins
 const NEW=new Uint8Array(40).fill(9);await go('/api/cloud/'+'c'.repeat(64)+'/main',{method:'PUT',body:NEW,headers:{'Content-Length':'40'}});
 const n2=calls.length;r=await go('/api/cloud/'+'c'.repeat(64)+'/main');b=new Uint8Array(await r.arrayBuffer());ck('new save wins',b[0]===9&&calls.length===n2);
 // linked tables and the league
 const room='d'.repeat(32);await go('/api/link/'+room,{method:'POST',body:'newpost'});
 r=await go('/api/link/'+room+'?since=0');let j=await r.json();ck('link posts merged',j.posts.map(x=>x.b).join(',')==='oldpost,newpost');
 r=await go('/api/league');j=await r.json();ck('league from old while empty',j.n===1&&j.top[0].name==='Old Forge');
 // old worker gone: everything still answers
 env.OLD_ORIGIN='https://gone.example';r=await go('/api/cloud/'+'e'.repeat(64)+'/main');ck('old gone',r.status===404);
 r=await go('/api/link/'+room+'?since=0');j=await r.json();ck('link without old',j.posts.length===1);
 // never asks itself
 env.OLD_ORIGIN='https://drakensteel.com';const n3=calls.length;await go('/api/cloud/'+'f'.repeat(64)+'/main');ck('not itself',calls.length===n3);
 const wr=fs.readFileSync(ROOT+'wrangler.jsonc','utf8');ck('name',/"name": "drakensteel"/.test(wr)&&/OLD_ORIGIN/.test(wr));
 console.log(bad.length?'FAIL '+bad.join(', '):'pass');console.log('errs',JSON.stringify(errs))})().catch(e=>{console.log('FAIL',e)});
