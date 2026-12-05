import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/server/nft-discovery-provisional'; export {forwardAnchor} from './lib/server/forward-anchor'; export {advanceDiscovery,topics} from './lib/server/nft-discovery';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const api=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const n=api.forwardAnchor.block+768, stamp=1795700000, now=stamp*1000;
const asHex=n=>'0x'+n.toString(16), word=n=>'0x'+n.toString(16).padStart(64,'0');
const makeLog=({block=n,hash=word(block),tx=word(500)}={})=>({
 address:'0x1d3f3b153533bde7912da634b38ab50b3b90456d', blockNumber:asHex(block),blockHash:hash,transactionHash:tx,
 logIndex:'0x0',data:'0x',topics:[api.topics.erc721,word(0),word(1),word(9)],
});
function fake(name,{latest=n,finalized=n-400,age=0,rows=[],fork,pollFork,chain='0x1237',fail=false}={}){
 let explicit=0;
 return {name,logCap:8192,async rpc(method,params){
  if(fail)throw Error('provider unavailable');
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   const tag=params[0],block=tag==='latest'?latest:tag==='finalized'?finalized:Number(tag);
   const hash=tag==='latest'||tag==='finalized'?fork?.[block]:((++explicit>=2?pollFork?.[block]:undefined)??fork?.[block]);
   return {number:asHex(block),timestamp:asHex(stamp-age),hash:hash??word(block)};
  }
  assert.equal(method,'eth_getLogs');
  const [{topics,fromBlock,toBlock}]=params;
  return topics[0]===api.topics.erc721?rows.filter(x=>Number(x.blockNumber)>=Number(fromBlock)&&Number(x.blockNumber)<=Number(toBlock)):[];
 }};
}
function box(){
 const data=new Map();
 let seq=0;
 return {data,async get(k){return data.get(k)??null;},async put(k,body,{onlyIf}){
  const old=data.get(k);
  if(onlyIf.etagDoesNotMatch==='*'&&old||onlyIf.etagMatches!==undefined&&onlyIf.etagMatches!==old?.etag)return null;
  const next={etag:String(++seq),text:async()=>body};
  data.set(k,next);
  return next;
 }};
}
const one=(opts)=>[fake('a',opts),fake('b',opts)];
const refresh=(store,p,clock=()=>now)=>api.observeProvisionalDiscovery(store,p,clock);
test('the shared recent window is labeled unconfirmed and never creates a finalized index',async()=>{
 const store=box(),row=makeLog(),opts={rows:[row,row]};
 const result=await refresh(store,[fake('a',opts),fake('b',{...opts,latest:n+3})]);
 assert.equal(result.status,'unconfirmed');
 assert.equal(result.from,n-255);
 assert.equal(result.through,n);
 assert.equal(result.observations,1);
 assert.equal(result.newObservations,1);
 assert.equal((await api.readProvisionalDiscovery(store,now)).status,'unconfirmed');
 assert.equal((await refresh(store,one(opts))).newObservations,0);
 assert.ok([...store.data.keys()].every(k=>k.startsWith('intelligence/nft-discovery-provisional-v1/')));
});
test('only the overlap with heights not yet reported finalized is eligible',async()=>{
 const store=box(),opts={rows:[makeLog(),makeLog({block:n-1})],finalized:n-2};
 const result=await refresh(store,[fake('a',opts),fake('b',{...opts,finalized:n-1})]);
 assert.equal(result.from,n);
 assert.equal(result.observations,1);
 const aged=await refresh(store,one({...opts,finalized:n}));
 assert.equal(aged.status,'unconfirmed');
 assert.equal(aged.observations,0);
 assert.equal(aged.outsideWindow,1);
 assert.equal(aged.withdrawn,0);
});
test('a same-height replacement withdraws old evidence and leaves the finalized ledger untouched',async()=>{
 const store=box(),marker={etag:'permanent',text:async()=>'immutable'};
 store.data.set('intelligence/nft-discovery-shadow-v1/state.json',marker);
 await refresh(store,one({rows:[makeLog()]}));
 const replacement=word(1234);
 const result=await refresh(store,one({fork:{[n]:replacement},rows:[makeLog({hash:replacement,tx:word(600)})]}));
 assert.equal(result.withdrawn,1);
 assert.equal(result.newObservations,1);
 assert.equal((await api.readProvisionalDiscovery(store,now)).rows[0].blockHash,replacement);
 assert.equal(store.data.get('intelligence/nft-discovery-shadow-v1/state.json'),marker);
});
test('disagreement, mid-scan changes, bad network and outages suppress the previous snapshot',async()=>{
 const good={rows:[makeLog()]};
 const bad=[
  [fake('a',good),fake('b')], // missing event
  [fake('a',good),fake('b',{...good,fork:{[n]:word(1234)}})],
  [fake('a',good),fake('b',{...good,pollFork:{[n]:word(1234)}})],
  [fake('a',good),fake('b',{...good,chain:'0x1'})],
  [fake('a',good),fake('b',{fail:true})],
  [fake('a',good),fake('a',good)],
 ];
 for(const p of bad){
  const store=box();
  await refresh(store,one(good));
  assert.equal((await refresh(store,p)).status,'withheld');
  assert.equal(await api.readProvisionalDiscovery(store,now),null);
 }
});
test('old heads are withheld and the reader never serves stale evidence',async()=>{
 const store=box();
 await refresh(store,one({rows:[makeLog()]}));
 assert.equal(await api.readProvisionalDiscovery(store,now+36_000),null);
 assert.equal(await api.readProvisionalDiscovery(store,now-1),null);
 assert.equal((await refresh(store,one({age:40}))).status,'withheld');
 assert.equal((await refresh(store,one({age:-12}))).status,'withheld');
 let tick=0;
 assert.equal((await refresh(store,one(),()=>now+(++tick>=3?36_000:0))).status,'withheld');
});
test('compare-and-swap stops competing polling runs from overwriting the winner',async()=>{
 const store=box();
 const results=await Promise.all([refresh(store,one()),refresh(store,one())]);
 assert.deepEqual(results.map(x=>x.status).sort(),['concurrent','unconfirmed']);
});
test('an outage or poll delay is never presented as gapless coverage',async()=>{
 const store=box();
 await refresh(store,one());
 const r=await refresh(store,one({latest:n+260,rows:[makeLog({block:n+260})]}));
 assert.equal(r.unscannedBlocks,4);
 assert.equal(r.observations,1);
 await refresh(store,[fake('only')]);
 assert.equal((await refresh(store,one())).unscannedBlocks,null);
});
test('both provisional observers behind the cutover withhold all event queries',async()=>{
 const anchor=api.forwardAnchor.block;
 const p=one({latest:anchor-1,finalized:anchor-9});
 for(const v of p){const read=v.rpc;v.rpc=async(m,args)=>{assert.notEqual(m,'eth_getLogs');return read(m,args);};}
 assert.equal((await refresh(box(),p)).status,'withheld');
 const partial=await refresh(box(),one({latest:anchor+5,finalized:anchor-400}));
 assert.equal(partial.from,anchor+1);
});
