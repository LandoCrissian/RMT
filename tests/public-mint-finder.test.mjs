import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/public-mint-finder';export * from './lib/server/public-mint-finder';export {sortMintIntake} from './lib/server/public-mint-intake';export {verifyPublicMintCollection} from './lib/server/lammb-mint-wallet';export {isWalletDrop} from './lib/lammb-mint-wallet';export {publicMintBatchRpc} from './lib/server/lammb-rpc';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const t=1795700000,now=t*1000, hash='0x'+'a'.repeat(64);
const terms=(opts={})=>({block:500,timestamp:t,nativePriceWei:'0',open:t-40,close:t+900,walletCap:10,collectionRemaining:111,...opts});
const r=(key,opts)=>({key,terms:terms(opts)});
function bucket(){
 const map=new Map();let seq=0;
 return {map,async get(k){return map.get(k)??null;},async put(k,body,{onlyIf}={}){
  const prior=map.get(k);
  if(onlyIf?.etagDoesNotMatch==='*'&&prior||onlyIf?.etagMatches!==undefined&&onlyIf.etagMatches!==prior?.etag)return null;
  const x={etag:String(++seq),json:async()=>JSON.parse(body)};
  map.set(k,x);return x;
 }};
}
const hidden=ids=>({prepare(){return {bind(){return {all:async()=>({results:ids.map(project_id=>({project_id}))})};}};}});
test('free never means an unknown price, expired phase or sold-out drop',()=>{
 const open=r('wearers',{}),paid=r('8bitshood',{nativePriceWei:'1'}),sold=r('guns-of-the-hood',{collectionRemaining:0});
 const unavailable={key:'guns-of-the-hood',terms:null};
 assert.deepEqual(u.findPublicMints([paid,open,sold,unavailable],now,'free'),[open]);
 assert.deepEqual(u.findPublicMints([paid,open,sold,unavailable],now,'active'),[paid,open]);
 assert.equal(u.publicMintState(open.terms,now+120_000),'unavailable');
 assert.equal(u.publicMintState(terms({close:t}),now),'closed');
 assert.equal(u.publicMintState(terms({open:t+5}),now),'upcoming');
 assert.equal(u.publicMintState(terms({open:t+5}),now+5_000),'unavailable');
});
test('the cache is single-flight, refuses stale terms, and enforces moderation',async()=>{
 const storage=bucket();
 let calls=0;
 const observe=async()=>{calls++;return [r('guns-of-the-hood',{}),r('wearers',{}),r('8bitshood',{timestamp:t-121})];};
 await Promise.all(Array.from({length:42},()=>u.refreshPublicMintFinder(storage,now,observe)));
 assert.equal(calls,1);
 const rows=await u.readPublicMintFinder(storage,hidden(['guns-of-the-hood']),now);
 assert.deepEqual(rows,[r('wearers',{}),{key:'8bitshood',terms:null}]);
 await u.refreshPublicMintFinder(storage,now+60_000,async()=>{throw Error('outage');});
 assert.ok((await u.readPublicMintFinder(storage,hidden([]),now+60_000)).every(x=>x.terms===null));
 assert.equal(storage.map.size,1);
});
test('GOTH wallet checks are private to the public utility, not approved for paper trading',async()=>{
 assert.equal(u.isPublicMintDrop('guns-of-the-hood'),true);
 assert.equal(u.isWalletDrop('guns-of-the-hood'),false);
 assert.equal(u.isPublicMintDrop('toString'),false);
 const calls=[];
 await assert.rejects(u.verifyPublicMintCollection('guns-of-the-hood',async(...a)=>{calls.push(a);return '0x01';},'0x1f4'));
 assert.deepEqual(calls.map(([m])=>m),['eth_getCode','eth_getStorageAt','eth_getCode']);
 assert.ok(calls.every(([,args])=>args.at(-1)==='0x1f4'));
});
test('unknown finalized candidates deduplicate revisions and stay separate from reviewed pins',()=>{
 const contract='0x'+'c'.repeat(40),b='0x'+'b'.repeat(40);
 const e=(contract,block,index,schedule=null)=>({kind:'schedule',id:contract+block+index,contract,block,index,blockHash:hash,tx:hash,schedule});
 const market=new Map([[contract,'candidate-only']]);
 const raw=[e(contract,200,0),e(contract,200,1),e(b,201,0),e(u.publicMintDrops.wearers.address,202,0)];
 const out=u.sortMintIntake([],raw,market,now);
 assert.deepEqual(out.map(x=>[x.evidence.contract,x.evidence.index,x.collectionSlug]),[[b,0,null],[contract,1,'candidate-only']]);
 assert.deepEqual(u.sortMintIntake(out,raw,new Map(),now+1,202).map(x=>x.collectionSlug),[null,null]);
 assert.deepEqual(u.sortMintIntake(out,raw,market,now+7*86400000+1,202),[]);
});

test('public mint batching associates replies by ID and rejects a duplicate or missing ID',async()=>{
 const ctl=new AbortController(), sent=[];
 const rpc=u.publicMintBatchRpc('https://rpc.invalid',ctl.signal,async(url,opt)=>{
  const q=JSON.parse(opt.body);sent.push(q);
  return Response.json(q.reverse().map(x=>({id:x.id,jsonrpc:'2.0',result:x.method})));
 });
 const symbols=['eth_chainId','eth_getBlockByNumber','eth_call'];
 assert.deepEqual(await Promise.all(symbols.map(m=>rpc(m,[]))),symbols);
 assert.equal(sent.length,1);
 const bad=u.publicMintBatchRpc('https://rpc.invalid',ctl.signal,async(url,opt)=>{
  const [q,r]=JSON.parse(opt.body);
  return Response.json([q,r].map(x=>({id:q.id,jsonrpc:'2.0',result:x.method})));
 });
 const failed=await Promise.allSettled(symbols.slice(0,2).map(m=>bad(m,[])));
 assert.ok(failed.every(x=>x.status==='rejected'));
});

test('mint-only candidates remain identity evidence and cannot overwrite a finalized schedule',()=>{
 const contract='0x'+'b'.repeat(40);
 const common={id:'example',contract,block:507,index:2,blockHash:hash,tx:hash};
 const mint={...common,kind:'mint',standard:'erc721',units:'1',tokens:[['4','1']]};
 const fromMint=u.sortMintIntake([], [mint], new Map(), now);
 assert.deepEqual(fromMint.map(x=>x.evidence),[mint]);
 assert.equal(Object.hasOwn(fromMint[0].evidence,'schedule'),false);
 const schedule={...common,kind:'schedule',block:506,schedule:null};
 const planned=u.sortMintIntake(fromMint,[schedule,{...mint,block:508}],new Map(),now+1);
 assert.deepEqual(planned.map(x=>x.evidence),[schedule]);
});
