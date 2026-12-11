import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/server/chain-market';export * from './lib/server/forward-anchor';export * from './lib/server/lammb-royalties';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const a=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const hash='0x'+'a'.repeat(64),blockHash='0x'+'b'.repeat(64),contract='0xe638f58c87258ece6c0eddc46f70327663635c69',start=a.forwardAnchor.block,end=start+5999;
const hex=n=>'0x'+n.toString(16),word=n=>BigInt(n).toString(16).padStart(64,'0'),address=s=>'0'.repeat(24)+s.repeat(40);
const buyer=address('1'),seller=address('2');
const fill={address:a.SEAPORT,topics:[a.FULFILL,'0x'+seller,'0x'+word(0)],data:'0x'+[word(0),buyer,word(128),word(288),word(1),word(2),'0'.repeat(24)+contract.slice(2),word(42),word(1),word(1),word(0),word(0),word(0),word(1000),seller].join(''),
 transactionHash:hash,blockHash,blockNumber:hex(end)};
const transfer={address:contract,topics:[a.TRANSFER,'0x'+seller,'0x'+buyer,'0x'+word(42)],data:'0x'};
const receipt={to:a.SEAPORT,status:'0x1',transactionHash:hash,blockHash,blockNumber:hex(end),logs:[fill,transfer]};
const provider=(over={})=>({name:'fixture',logCap:256,rpc:async(method,params)=>{
 if(Object.hasOwn(over,method))return over[method];
 if(method==='eth_getBlockByNumber'){
  const h=params[0]==='finalized'?end:Number(params[0]);
  return {number:hex(h),hash:h===start?a.forwardAnchor.hash:blockHash,timestamp:hex(h===start?a.forwardAnchor.timestamp:a.forwardAnchor.timestamp+2)};
 }
 return ({eth_chainId:'0x1237',eth_getLogs:[fill,fill],eth_getTransactionReceipt:receipt})[method];
}});
const bucket=()=>{
 const objects=new Map();let sequence=0;
 return {
  objects,
  async get(k){const obj=objects.get(k);return obj&&{etag:obj.etag,json:async()=>JSON.parse(obj.value)};},
  async put(k,value,opts={}){
   const old=objects.get(k),condition=opts.onlyIf;
   if(condition?.etagMatches!==undefined&&condition.etagMatches!==old?.etag||condition?.etagDoesNotMatch==='*'&&old)return null;
   const etag=String(++sequence);objects.set(k,{value,etag});return {etag};
  }
 };
};
test('chain evidence is tied to a finalized successful settlement, not an ordinary transfer',async()=>{
 const v=await a.verifyBatch(provider(),end-8);
 assert.equal(v.rows.length,1);assert.equal(v.rows[0].amount,'1000');
 await assert.rejects(a.verifyBatch(provider({eth_getTransactionReceipt:{...receipt,logs:[transfer]}}),end-8),/omits candidate/);
 assert.equal((await a.verifyBatch(provider({eth_getTransactionReceipt:{...receipt,logs:[fill,transfer,transfer]}}),end-8)).rows.length,0);
 await assert.rejects(a.verifyBatch(provider({eth_getTransactionReceipt:{...receipt,blockHash:hash}}),end-8),/mismatch/);
 await assert.rejects(a.verifyBatch(provider({eth_chainId:'0x1'}),end-8),/wrong chain/);
 assert.throws(()=>a.batchCandidates(Array(1000).fill(fill),end-8,end),/coverage/);
});
test('checkpoint advances only on complete failover and retries respect the persistent interval',async()=>{
 const box=bucket();
 await box.put('intelligence/chain-shadow-v1.json',JSON.stringify({legacy:true}));
 const healthy=provider();healthy.logCap=8192;
 const broken=provider({eth_chainId:'0x1'});broken.name='broken';
 const now=1_800_000_000_000;
 const first=await a.refreshChainShadow(box,[broken,healthy],now);
 assert.equal(first.through,end);assert.equal(first.advanced,end-start);assert.equal(first.lagBlocks,0);assert.equal(first.indexed,1);assert.equal(first.provider,'fixture');
 assert.equal((await a.refreshChainShadow(box,[healthy],now+1000)).status,'recent');
 const failure=await a.refreshChainShadow(box,[broken],now+3_600_000);
 assert.equal(failure.status,'unavailable');assert.equal(failure.through,end);
 const stored=await a.readForwardChainMarket(box);assert.equal(stored.collections['suited-apes'].sales,1);
 assert.equal(stored.collections['suited-apes'].volume.ETH,'1000');assert.equal(stored.latest[0].buyer,'0x'+buyer.slice(24));
 assert.deepEqual(await (await box.get('intelligence/chain-shadow-v1.json')).json(),{legacy:true});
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
 assert.deepEqual(starts,[[hex(start+1),hex(end)],[hex(start+1),hex(start+4096)]]);
 assert.equal(batch.from,start+1);assert.equal(batch.to,start+4096);
});

test('rejecting either a changed chain anchor or a changed committed checkpoint issues no log lookup',async()=>{
 for(const previous of [start,start+4]){
  const requests=[],base=provider(),p={...base,rpc:async(method,params)=>{
   requests.push(method);
   const result=await base.rpc(method,params);
   return method==='eth_getBlockByNumber'&&params[0]===hex(previous)?{...result,hash} : result;
  }};
  await assert.rejects(a.verifyBatch(p,previous,16,previous===start?a.forwardAnchor.hash:blockHash),/canonical/);
  assert.equal(requests.includes('eth_getLogs'),false);
 }
});

test('a confirmed Genesis sale is counted once; a missing native trace stays pending until actual payment is proven',async()=>{
 const genesis='0x7a543c61c021e9a5c7949fabdc2f4e0a58088daf',creator=address('3');
 const genesisFill={...fill,data:'0x'+[word(0),buyer,word(128),word(288),word(1),word(2),'0'.repeat(24)+genesis.slice(2),
  word(42),word(1),word(2),word(0),word(0),word(0),word(900),seller,word(0),word(0),word(0),word(100),creator].join('')};
 const confirmed={...receipt,logs:[genesisFill,{...transfer,address:genesis}]};
 const base=provider({eth_getTransactionReceipt:confirmed,eth_getLogs:[genesisFill],eth_call:'0x'+creator+word(100)});
 let traceReady=false,after=start;
 const p={...base,logCap:8192,rpc:async(method,params)=>{
  if(method==='eth_getLogs'){assert.ok(Number(params[0].fromBlock)>start);after=Number(params[0].toBlock);}
  if(method==='eth_call')assert.ok(Number(params[1])>=start);
  if(method==='debug_traceTransaction'){
   if(!traceReady)throw Error('not supported by provider');
   return {type:'CALL',from:'0x'+buyer.slice(24),to:a.SEAPORT,value:hex(1000),calls:[
    {type:'CALL',from:a.SEAPORT,to:'0x'+seller.slice(24),value:hex(900)},
    {type:'CALL',from:a.SEAPORT,to:'0x'+creator.slice(24),value:hex(100)}]};
  }
  return base.rpc(method,params);
 }};
 const box=bucket(),now=1_800_000_000_000;
 assert.equal((await a.refreshChainShadow(box,[p],now)).pendingRoyalties,1);assert.equal(after,end);
 let report=await a.readForwardChainMarket(box);
 assert.deepEqual(report.collections.lammbs,{sales:1,volume:{ETH:'1000'}});
 assert.deepEqual(report.genesisRoyalties,{confirmed:0,amounts:{},unproven:0,pending:1});
 traceReady=true;await a.refreshChainShadow(box,[p],now+61_000);await a.refreshChainShadow(box,[p],now+122_000);
 report=await a.readForwardChainMarket(box);assert.equal(report.collections.lammbs.sales,1);
 assert.deepEqual(report.genesisRoyalties,{confirmed:1,amounts:{ETH:'100'},unproven:0,pending:0});
 assert.equal([...box.objects.keys()].filter(k=>k.includes('/pages/')).length,2);
});

test('native royalty quotes and order terms alone cannot verify a payment',async()=>{
 const genesis='0x7a543c61c021e9a5c7949fabdc2f4e0a58088daf',creator=address('3');
 const event={...fill,data:'0x'+[word(0),buyer,word(128),word(288),word(1),word(2),'0'.repeat(24)+genesis.slice(2),word(42),word(1),word(2),
  word(0),word(0),word(0),word(900),seller,word(0),word(0),word(0),word(100),creator].join('')};
 const s=a.saleFromReceipt({...receipt,logs:[event,{...transfer,address:genesis}]},hash);
 for(const trace of [null,{type:'CALL',from:'0x'+buyer.slice(24),to:a.SEAPORT,value:hex(1000),calls:[]}]){
  const p=provider({eth_call:'0x'+creator+word(100),debug_traceTransaction:trace});
  await assert.rejects(a.royaltyForGenesisSale(hash,s,p.rpc));
 }
});

test('directory-only contracts are attributed to the pinned collection and alternate RPCs do not double count',async()=>{
 const vamps='0x93a3ecadfe057b695fe3a98bbd4fd3e4557ca55d',event={...fill,data:fill.data.replace(contract.slice(2),vamps.slice(2))};
 const good=provider({eth_getLogs:[event,event],eth_getTransactionReceipt:{...receipt,logs:[event,{...transfer,address:vamps}]}});
 const p={...good,logCap:8192},box=bucket(),now=1_800_000_000_000;
 await a.refreshChainShadow(box,[provider({eth_chainId:'0x1'}),p],now);
 const r=await a.readForwardChainMarket(box,now);assert.equal(r.collections.vamps.sales,1);assert.equal(r.collections.vamps.volume.ETH,'1000');
 assert.ok(r.trackedContracts>r.openSeaSaleFeeds);assert.equal(r.status,'observed');
 assert.equal((await a.readForwardChainMarket(box,now+31*60_000)).status,'stale');
});

test('a routed sweep counts independently priced Seaport orders, but rejects duplicate identities or unmatched transfers',async()=>{
 const second={...fill,data:'0x'+[word(2),buyer,word(128),word(288),word(1),word(2),'0'.repeat(24)+contract.slice(2),word(43),word(1),
  word(1),word(0),word(0),word(0),word(2500),seller].join('')};
 const nft2={...transfer,topics:[a.TRANSFER,'0x'+seller,'0x'+buyer,'0x'+word(43)]};
 const routed={...receipt,to:'0x'+'9'.repeat(40),logs:[fill,second,transfer,nft2]};
 const p=provider({eth_getLogs:[fill,second],eth_getTransactionReceipt:routed}),r=await a.verifyBatch(p,end-2);
 assert.deepEqual(r.rows.map(s=>[s.tokenId,s.amount]),[['42','1000'],['43','2500']]);assert.equal(r.unclassified,0);
 assert.equal(r.rows[1].orderHash,'0x'+word(2));assert.equal(r.rows[0].tx,r.rows[1].tx);
 for(const logs of [[fill,second,transfer],[fill,fill,transfer,nft2],[fill,second,transfer,transfer]]){
  const broken=provider({eth_getLogs:logs.filter(l=>l.topics[0]===a.FULFILL),eth_getTransactionReceipt:{...routed,logs}});
  const b=await a.verifyBatch(broken,end-2);assert.equal(b.rows.length,0);assert.equal(b.unclassified,1);
 }
});

test('sales catch-up clears a quarter-hour of chain growth and retries the same lower bound when a wide response is dense',async()=>{
 const tip=start+18500,requests=[];let crowded=false;
 const p={name:'verified-fixture',logCap:8192,salesLogCap:16384,rpc:async(method,params)=>{
  if(method==='eth_chainId')return '0x1237';
  if(method==='eth_getBlockByNumber'){
   const n=params[0]==='finalized'?tip:Number(params[0]);
   return {number:hex(n),timestamp:hex(a.forwardAnchor.timestamp+Math.floor((n-start)/9)),hash:n===start?a.forwardAnchor.hash:blockHash};
  }
  assert.equal(method,'eth_getLogs');
  const {fromBlock,toBlock}=params[0];requests.push([Number(fromBlock),Number(toBlock)]);
  if(crowded&&Number(toBlock)-Number(fromBlock)>=8192){
   return Array.from({length:25},(_,i)=>({...fill,blockNumber:hex(start+10000+i),transactionHash:'0x'+word(i+1)}));
  }
  return [];
 }};
 let batch=await a.collectChainBatch([p],start,a.forwardAnchor.hash);
 assert.equal(batch.to,start+16384);assert.ok(batch.to-batch.from+1>8316);
 assert.deepEqual(requests,[[start+1,start+16384]]);requests.length=0;crowded=true;
 batch=await a.collectChainBatch([p],start,a.forwardAnchor.hash);
 assert.equal(batch.to,start+8192);assert.deepEqual(requests,[[start+1,start+16384],[start+1,start+8192]]);
 const providers=a.chainProviders();assert.ok(providers.every(p=>p.logCap===8192&&p.salesLogCap===16384));
});
test('Pinax charges its bounded rate-limit retry and defers an extended cooldown to the next tick',async()=>{
 const limited=seconds=>new Response(null,{status:429,headers:{'retry-after':String(seconds)}});
 let calls=0,charged=0;
 const p=a.rpcProvider('pinax','https://example.invalid',8192,async()=>++calls===1?limited(0):Response.json({jsonrpc:'2.0',id:1,result:'0x1237'}),()=>{charged++;return true;});
 assert.equal(await p.rpc('eth_chainId',[]),'0x1237');assert.equal(calls,2);assert.equal(charged,2);
 let delayed=0;
 const q=a.rpcProvider('pinax','https://example.invalid',8192,async()=>{delayed++;return limited(60);});
 await assert.rejects(q.rpc('eth_chainId',[]));await assert.rejects(q.rpc('eth_chainId',[]));
 assert.equal(delayed,1);
});
test('collector transport diagnostics expose status, method and budget counts without sensitive upstream text',async()=>{
 const secret='private-url-marker';
 const responses=[new Response(null,{status:403}),new Response(null,{status:429}),Response.json({id:1,jsonrpc:'2.0',error:{code:-32601,message:secret}})];
 const p=a.rpcProvider('robinhood','https://example.invalid/'+secret,8192,async()=>responses.shift(),()=>responses.length>0);
 for(let i=0;i<4;i++)await assert.rejects(p.rpc('eth_getLogs',[{fromBlock:'0x1'}]));
 assert.deepEqual(p.diagnostics.calls,{eth_getLogs:3});
 assert.deepEqual(p.diagnostics.outcomes,{'http-403':1,'http-429':1,'http-ok':1,'rpc-method-unavailable':1,'shared-budget-or-deadline':1});
 assert.ok(!JSON.stringify(p.diagnostics).includes(secret));
 assert.equal(a.rpcFailure(Error('Too many subrequests '+secret)),'host-subrequest-limit');
});
test('a surviving provider can use the remaining shared allowance without exceeding the total',async()=>{
 let sent=0,allowance=37,spare=false;
 const p=a.rpcProvider('fixture','https://example.invalid',8192,async()=>{sent++;return Response.json({jsonrpc:'2.0',id:1,result:true});},()=>allowance-->0,()=>spare);
 for(let i=0;i<32;i++)await p.rpc('eth_chainId',[]);
 await assert.rejects(p.rpc('eth_chainId',[]),/budget/);assert.equal(sent,32);
 spare=true;
 for(let i=0;i<5;i++)await p.rpc('eth_chainId',[]);
 await assert.rejects(p.rpc('eth_chainId',[]),/budget/);assert.equal(sent,37);
});

test('single numeric block receipt requests have bounded headroom without relaxing generic responses',async()=>{
 const answer=bytes=>a.rpcProvider('fixture','https://example.test',10,async()=>new Response(JSON.stringify({id:1,jsonrpc:'2.0',result:'x'.repeat(bytes)})));
 assert.equal((await answer(4100000).rpc('eth_getBlockReceipts',['0x123'])).length,4100000);
 await assert.rejects(answer(7500100).rpc('eth_getBlockReceipts',['0x123']),/size limit/);
 await assert.rejects(answer(4100000).rpc('eth_getBlockReceipts',['latest']),/size limit/);
 await assert.rejects(answer(4100000).rpc('eth_getTransactionReceipt',[hash]),/size limit/);
});

test('market failover preserves the first unindexed block and does not burn retries on a throttle',async()=>{
 let logCalls=0;
 const denied={name:'limited',logCap:8192,rpc:async(method,params)=>{
  if(method==='eth_getLogs'){logCalls++;throw Error('provider unavailable HTTP 429');}
  return provider().rpc(method,params);
 }};
 const result=await a.collectChainBatch([denied,provider()],end-8,blockHash);
 assert.equal(logCalls,1);
 assert.equal(result.provider,'fixture');
 assert.equal(result.from,end-7);
 assert.equal(result.rows.length,1);
});

test('large sales windows seal only complete blocks before the receipt budget boundary',async()=>{
 const logs=Array.from({length:11},(_,i)=>({...fill,blockNumber:hex(end-10+Math.min(i,8)),transactionHash:'0x'+word(i+1)}));
 const p=provider({eth_getLogs:[...logs].reverse()}),base=p.rpc;
 const seen=[];
 p.rpc=async(method,args)=>{
  if(method!=='eth_getTransactionReceipt')return base(method,args);
  const l=logs.find(v=>v.transactionHash===args[0]);
  seen.push(l.blockNumber);
  return {...receipt,blockNumber:l.blockNumber,transactionHash:l.transactionHash,logs:[l,transfer]};
 };
 const r=await a.verifyBatch(p,end-11);
 assert.equal(r.to,end-3);
 assert.equal(seen.length,8);
 assert.ok(seen.every(h=>Number(h)<=r.to));
});
