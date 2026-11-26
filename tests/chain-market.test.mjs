import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/server/chain-market';export * from './lib/server/lammb-royalties';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const a=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const hash='0x'+'a'.repeat(64),blockHash='0x'+'b'.repeat(64),contract='0xe638f58c87258ece6c0eddc46f70327663635c69',end=5999;
const hex=n=>'0x'+n.toString(16),word=n=>BigInt(n).toString(16).padStart(64,'0'),address=s=>'0'.repeat(24)+s.repeat(40);
const buyer=address('1'),seller=address('2');
const fill={address:a.SEAPORT,topics:[a.FULFILL,'0x'+seller,'0x'+word(0)],data:'0x'+[word(0),buyer,word(128),word(288),word(1),word(2),'0'.repeat(24)+contract.slice(2),word(42),word(1),word(1),word(0),word(0),word(0),word(1000),seller].join(''),
 transactionHash:hash,blockHash,blockNumber:hex(end)};
const transfer={address:contract,topics:[a.TRANSFER,'0x'+seller,'0x'+buyer,'0x'+word(42)],data:'0x'};
const receipt={to:a.SEAPORT,status:'0x1',transactionHash:hash,blockHash,blockNumber:hex(end),logs:[fill,transfer]};
const provider=(over={})=>({name:'fixture',logCap:256,rpc:async(method)=>Object.hasOwn(over,method)?over[method]:
 ({eth_chainId:'0x1237',eth_getBlockByNumber:{number:hex(end),hash:blockHash,timestamp:hex(1_800_000_000)},eth_getLogs:[fill,fill],eth_getTransactionReceipt:receipt})[method]});
test('chain evidence is tied to a finalized successful settlement, not an ordinary transfer',async()=>{
 const v=await a.verifyBatch(provider(),end-8);
 assert.equal(v.rows.length,1);assert.equal(v.rows[0].amount,'1000');
 assert.equal((await a.verifyBatch(provider({eth_getTransactionReceipt:{...receipt,logs:[transfer]}}),end-8)).rows.length,0);
 assert.equal((await a.verifyBatch(provider({eth_getTransactionReceipt:{...receipt,logs:[fill,transfer,transfer]}}),end-8)).rows.length,0);
 await assert.rejects(a.verifyBatch(provider({eth_getTransactionReceipt:{...receipt,blockHash:hash}}),end-8),/mismatch/);
 await assert.rejects(a.verifyBatch(provider({eth_chainId:'0x1'}),end-8),/wrong chain/);
 assert.throws(()=>a.batchCandidates(Array(1000).fill(fill),end-8,end),/coverage/);
});
test('checkpoint advances only on complete failover and retries respect the persistent interval',async()=>{
 let state,etag='0',seq=0;
 const box={get:async()=>state?{etag,json:async()=>state}:null,put:async(k,value,{onlyIf})=>{
  if(onlyIf.etagMatches!==undefined&&onlyIf.etagMatches!==etag)return null;
  state=JSON.parse(value);etag=String(++seq);return {etag};
 }};
 const healthy=provider();healthy.logCap=8192;
 const broken=provider({eth_chainId:'0x1'});broken.name='broken';
 const now=1_800_000_000_000;
 const first=await a.refreshChainShadow(box,[broken,healthy],now);
 assert.equal(first.through,end);assert.equal(first.advanced,end);assert.equal(first.lagBlocks,0);assert.equal(first.indexed,1);assert.equal(first.provider,'fixture');
 assert.equal((await a.refreshChainShadow(box,[healthy],now+1000)).status,'recent');
 const failure=await a.refreshChainShadow(box,[broken],now+3_600_000);
 assert.equal(failure.status,'unavailable');assert.equal(state.after,end);assert.equal(state.rows.length,1);
 assert.equal((await a.refreshChainShadow(box,[healthy],now+3_601_000)).status,'unverified');
 assert.equal((await a.readChainHealth(box)).at,now);
});

test('a dense log or receipt window shrinks without skipping the first unindexed block',async()=>{
 const starts=[],wide=provider();
 wide.logCap=8192;
 wide.rpc=async(method,params)=>{
  if(method==='eth_getLogs'){
   const {fromBlock,toBlock}=params[0];starts.push([fromBlock,toBlock]);
   return starts.length===1?Array(1000).fill(fill):[];
  }
  return provider().rpc(method,params);
 };
 const batch=await a.collectChainBatch([wide],0);
 assert.deepEqual(starts,[[hex(1),hex(end)],[hex(1),hex(4096)]]);
 assert.equal(batch.from,1);assert.equal(batch.to,4096);
});
