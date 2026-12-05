import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/server/mint-radar-chain-preview'; export {forwardAnchor} from './lib/server/forward-anchor'; export {approvedMarkets} from './lib/market-intelligence';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const now=1795700000000, key='intelligence/nft-discovery-provisional-v1/'+u.forwardAnchor.hash+'/snapshot.json';
const hash='0x'+'f'.repeat(64);
function bucket(){
 const state=new Map();let seq=0;
 return {state, async get(k){return state.get(k)??null;},async put(k,body,{onlyIf}={}){
  const existing=state.get(k);
  if(onlyIf?.etagDoesNotMatch==='*'&&existing||onlyIf?.etagMatches!==undefined&&onlyIf.etagMatches!==existing?.etag)return null;
  const value={etag:String(++seq),text:async()=>body,json:async()=>JSON.parse(body)};
  state.set(k,value);return value;
 }};
}
const known=u.approvedMarkets[0], other=u.approvedMarkets[1];
const row=(contract,kind,id)=>({contract,kind,id,block:u.forwardAnchor.block+500,tx:hash,blockHash:hash,tokenId:'92',price:'900',internal:'never'});
async function set(store,rows,at=now){
 await store.put(key,JSON.stringify({version:1,status:'unconfirmed',from:u.forwardAnchor.block+245,tip:{number:u.forwardAnchor.block+500,timestamp:now/1000,hash},at,rows}));
}
test('many concurrent visits can start only one RPC collection attempt, with a minimum interval',async()=>{
 const store=bucket();let calls=0;
 const observe=async()=>{calls++;return {status:'unconfirmed'};};
 const results=await Promise.all(Array.from({length:100},()=>u.refreshMintChainPreview(store,now,observe)));
 assert.equal(calls,1);
 assert.equal(results.filter(x=>x.status==='limited').length,99);
 await u.refreshMintChainPreview(store,now+29_999,observe);
 assert.equal(calls,1);
 await u.refreshMintChainPreview(store,now+30_000,observe);
 assert.equal(calls,2);
});
test('unavailable upstreams back off globally without refreshing or reshaping old evidence',async()=>{
 const store=bucket();await set(store,[row(known.contract,'mint','a')]);
 const snapshot=store.state.get(key);
 let calls=0;const observe=async()=>{calls++;throw Error('upstream unavailable');};
 assert.equal((await u.refreshMintChainPreview(store,now,observe)).status,'unavailable');
 assert.equal((await u.refreshMintChainPreview(store,now+89_999,observe)).status,'limited');
 assert.equal(store.state.get(key),snapshot);
 assert.equal(calls,1);
 await u.refreshMintChainPreview(store,now+90_000,observe);assert.equal(calls,2);
});
test('public projection shows only reviewed contracts with currently published projects',async()=>{
 const store=bucket();
 await set(store,[row(known.contract,'mint','b'),row('0x'+'c'.repeat(40),'mint','d'),row(other.contract,'mint','e'),row(known.contract,'schedule','a')]);
 const response=await u.mintChainPreview(store,now,async()=>[{id:known.projectId,slug:'safe-project',name:'Known'},{id:'unrelated',slug:'unsafe',name:'Unknown'}]);
 assert.deepEqual(response,{status:'unconfirmed',at:now,expiresAt:now+35_000,events:[{slug:'safe-project',name:'Known',kind:'schedule'}]});
 assert.equal(JSON.stringify(response).includes(hash),false);
 const expired=await u.mintChainPreview(store,now+35_001,async()=>assert.fail('stale project lookup'));
 assert.deepEqual(expired,{status:'unavailable'});
});
test('empty and missing public states remain distinct',async()=>{
 const store=bucket();
 assert.deepEqual(await u.mintChainPreview(store,now,async()=>assert.fail()),{status:'unavailable'});
 await set(store,[]);
 assert.deepEqual(await u.mintChainPreview(store,now,async()=>assert.fail()),{status:'unconfirmed',at:now,expiresAt:now+35_000,events:[]});
});
test('verified GOTH can appear without adding a sales or trading pin',async()=>{
 const store=bucket(),goth='0x1d3f3b153533bde7912da634b38ab50b3b90456d';
 await set(store,[row(goth,'schedule','one')]);
 const response=await u.mintChainPreview(store,now,async()=>[{id:'guns-of-the-hood',slug:'guns-of-the-hood',name:'Guns of the Hood'}]);
 assert.deepEqual(response.events,[{slug:'guns-of-the-hood',name:'Guns of the Hood',kind:'schedule'}]);
 assert.equal(u.approvedMarkets.some(p=>p.contract===goth),false);
});
test('curated project lookup uses one scoped visibility check with no unreviewed IDs',async()=>{
 const queries=[],input={prepare(sql){queries.push(sql);return {bind(ids){queries.push(JSON.parse(ids));return {all:async()=>({results:[{id:'guns-of-the-hood',name_override:'Reviewed name'}]})};}};}};
 const projects=await u.loadChainPreviewProjects(input,['not-a-curated-project','guns-of-the-hood','guns-of-the-hood']);
 assert.deepEqual(queries[1],['guns-of-the-hood']);
 assert.match(queries[0],/visibility<>'public'/);
 assert.deepEqual(projects,[{id:'guns-of-the-hood',slug:'guns-of-the-hood',name:'Reviewed name'}]);
});
test('finalized mint and schedule lanes reconcile provisional rows independently',async()=>{
 const store=bucket();
 await set(store,[row(known.contract,'mint','a'),row(other.contract,'schedule','b')]);
 const anchor=u.forwardAnchor, prefix='intelligence/nft-forward-v1/'+anchor.hash+'/';
 const boundaries={anchor:anchor.block,floor:anchor.block+1};
 const cursor=(lane,n)=>({...boundaries,point:{number:anchor.block+n,hash},segment:prefix+lane+'/'+'f'.repeat(64)+'.json'});
 await store.put(prefix+'state.json',JSON.stringify({
  version:1,anchor:{number:anchor.block,hash:anchor.hash},floor:anchor.block+1,lanes:{mints:cursor('mints',500),phases:cursor('phases',499),deployments:cursor('deployments',499)},
 }));
 const data=await u.mintChainPreview(store,now,async ids=>{
  assert.deepEqual(ids,[other.projectId]);
  return [{id:other.projectId,slug:'safe-project',name:'Known'}];
 });
 assert.equal(data.events.length,1);
 assert.equal(data.events[0].kind,'schedule');
});
