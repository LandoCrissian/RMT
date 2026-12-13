import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['lib/server/nft-discovery.ts'],plugins:[{name:'fixture-anchor',setup(build){
 build.onResolve({filter:/forward-anchor$/},()=>({path:'anchor',namespace:'fixture'}));
 build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:"export const forwardAnchor={block:139232,hash:'0x'+(139232).toString(16).padStart(64,'0'),chainId:4663,timestamp:1795700000};"}));
}}],bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const fixture=JSON.parse(await readFile(new URL('./fixtures/robinhood-goth-discovery.json',import.meta.url),'utf8'));
const {contract,schedules,mints}=fixture, zero='0x'+'0'.repeat(64), hex=n=>'0x'+n.toString(16),word=n=>BigInt(n).toString(16).padStart(64,'0');
const id=n=>'0x'+word(n), timestamp=1795700000, now=1000*timestamp;
function fake({rows=[],tip=140000,cap=8192,onLogs,wrongFork,chain='0x1237'}={}){
 const queries=[];
 return {name:'fixture',logCap:cap,queries,rpc:async (method,params)=>{
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   const n=params[0]==='finalized'?tip:Number(params[0]);
   const matched=rows.find(l=>Number(l.blockNumber)===n);
   return {number:hex(n),transactions:[],hash:n===wrongFork?id(9999):matched?.blockHash??id(n),timestamp:hex(timestamp)};
  }
  assert.equal(method,'eth_getLogs');
  const [{address,topics,fromBlock,toBlock}]=params,from=Number(fromBlock),to=Number(toBlock);
  queries.push({address,topics,from,to});
  const override=onLogs?.(queries.at(-1));
  if(override!==undefined)return override;
  return rows.filter(l=>Number(l.blockNumber)>=from&&Number(l.blockNumber)<=to&&(!address||l.address===address)&&
    l.topics.length>=topics.length&&topics.every((t,i)=>t===null||[t].flat().includes(l.topics[i])));
 }};
}
function memory() {
 const objects=new Map();
 let seq=0;
 return {objects,writes:[],async get(key){const o=objects.get(key);return o?{etag:o.etag,text:async()=>o.body}:null;},
  async put(key,body,{onlyIf}){
   const o=objects.get(key);
   if(onlyIf.etagDoesNotMatch==='*'&&o||typeof onlyIf.etagMatches!=='undefined'&&onlyIf.etagMatches!==o?.etag)return null;
   objects.set(key,{body,etag:String(++seq)});
   this.writes.push(key);
   return {etag:String(seq)};
  }};
}
const state=box=>JSON.parse([...box.objects].find(([k])=>k.endsWith('/state.json'))[1].body);
test('deployment-only recovery seals contiguous pages without refreshing other lanes',async()=>{
 const store=memory(),start=140000;
 await u.advanceDiscovery(store,[fake({tip:start})],now);
 const prior=state(store).lanes;
 const p=fake({tip:start+60000});
 const result=await u.advanceDiscovery(store,[p],now+1,'deployment-recovery');
 assert.deepEqual(Object.keys(result.lanes),['deployments']);
 assert.equal(result.lanes.deployments.through,start+6*8192);
 assert.equal(result.lanes.deployments.directSamples.length,6);
 for(const lane of ['mints','phases'])assert.deepEqual(state(store).lanes[lane],prior[lane]);
 const end=result.lanes.deployments.through;
 const conflict=await u.advanceDiscovery(store,[fake({tip:start+60000,wrongFork:end})],now+2,'deployment-recovery');
 assert.equal(conflict.status,'checkpoint-mismatch');
 assert.equal(state(store).lanes.deployments.point.number,end);
 const next=await u.advanceDiscovery(store,[fake({tip:start+60000})],now+3,'deployment-recovery');
 assert.equal(next.lanes.deployments.remaining,0);
});
const log=(patch)=>({...mints[0],blockNumber:hex(140000),blockHash:id(140000),...patch});
test('GOTH preannouncement replay detects all three revised phases and first mint without an address query',async()=>{
 const provider=fake({rows:[...schedules,...mints,...mints].reverse()});
 const phases=await u.scanDiscovery(provider,'phases',123181652,123194151);
 const first=await u.scanDiscovery(provider,'mints',123285169,123285170);
 assert.equal(phases.length,3);
 assert.deepEqual(phases.map(row=>row.schedule.starts),[1795636800,1795636800,1795640400]);
 assert.ok(phases.every(row=>row.schedule.walletCap===10&&row.schedule.priceWei==='30000000000000'));
 assert.equal(first.length,10);
 assert.deepEqual(first.map(row=>row.tokens[0][0]),Array.from({length:10},(_,i)=>String(i+1)));
 const [entry]=u.discoveryCandidates([...first,...phases]);
 assert.equal(entry.key,'4663:'+contract);
 assert.equal(entry.firstMint.block,123285170);
 assert.equal(entry.schedule.block,123194151);
 assert.equal(entry.status,'unverified');
 assert.equal(provider.queries[1].address,undefined);
 assert.equal(provider.queries[1].topics.length,4);
});
test('ERC20, a known liquidity-position manager and zero units cannot masquerade as mint activity',async()=>{
 const template=log({}), recipient=id(1),operator=id(2);
 const provider=fake({rows:[
  log({logIndex:'0x1',topics:template.topics.slice(0,3),data:id(999)}),
  log({logIndex:'0x2',address:'0x58daec3116aae6d93017baaea7749052e8a04fa7'}),
  log({logIndex:'0x3',topics:[u.topics.single,operator,zero,recipient],data:'0x'+word(8)+word(0)}),
  log({logIndex:'0x4',topics:[u.topics.single,operator,zero,recipient],data:'0x'+word(8)+word(3)}),
  log({logIndex:'0x5',topics:[u.topics.batch,operator,zero,recipient],data:'0x'+[64,160,2,3,4,2,0,9].map(word).join('')}),
  log({logIndex:'0x6',topics:[u.topics.consecutive,id(100),zero,recipient],data:id(5000000)}),
  log({logIndex:'0x7',data:'0x01'}),
 ]});
 const rows=await u.scanDiscovery(provider,'mints',140000,140000);
 assert.deepEqual(rows.map(r=>[r.index,r.standard,r.units]),[[4,'erc1155','3'],[5,'erc1155','9'],[6,'erc2309','4999901']]);
 assert.deepEqual(rows[1].tokens,[['4','9']]);
 assert.deepEqual(rows[2].tokens,[['100','5000000']]);
});
test('capped, contradictory, removed and out-of-range responses fail closed',async()=>{
 const row=log({});
 for(const result of [Array(1000).fill(row),[row,{...row,data:'0x',transactionHash:id(3)}],[{...row,removed:true}],[{...row,blockNumber:hex(139999)}]]){
  const p=fake({onLogs:({topics})=>topics[0]===u.topics.erc721?result:[]});
  await assert.rejects(u.scanDiscovery(p,'mints',140000,140000));
 }
});
test('forward phases and deployment signals are independent of mint-lane throttling',async()=>{
 const box=memory(),p=fake({onLogs:({topics})=>{if(topics[0]===u.topics.erc721)throw Error('rate-limit');}});
 const r=await u.advanceDiscovery(box,[p],now);
 assert.equal(r.lanes.phases.through,140000);
 assert.equal(r.lanes.mints.through,r.floor-1);
 assert.equal(r.lanes.deployments.through,140000);
 assert.equal(r.lanes.mints.status,'unavailable');
 assert.ok(!('backfill' in r.lanes));
 const q=fake(),next=await u.advanceDiscovery(box,[q],now);
 assert.equal(next.lanes.mints.through,140000);
 assert.ok(p.queries.every(q=>q.from>=r.floor));
 assert.equal(next.lanes.phases.status,'caught-up');
 assert.equal(next.lanes.mints.remaining,0);
});
test('shrink starts at the exact next block and does not move during a finalized hash mismatch',async()=>{
 const box=memory(),t=140000;
 const p=fake({onLogs:({topics,from,to})=>topics[0]===u.topics.erc721&&to-from>=260?Array(1000).fill(null):undefined});
 await u.advanceDiscovery(box,[p],now);
 const first=state(box);
 assert.equal(first.lanes.mints.point.number,t);
 const scans=p.queries.filter(q=>q.topics[0]===u.topics.erc721&&q.from>=first.floor);
 assert.deepEqual(scans.slice(0,2).map(q=>q.from),[first.floor,first.floor]);
 const writes=box.writes.length;
 const failed=await u.advanceDiscovery(box,[fake({tip:t+2,wrongFork:t})],now);
 assert.equal(failed.status,'checkpoint-mismatch');
 assert.equal(box.writes.length,writes);
 assert.deepEqual(state(box),first);
});
test('CAS admits one completed manifest even when two jobs share the same initial read',async()=>{
 const box=memory(),p=fake();
 const result=await Promise.all([u.advanceDiscovery(box,[p],now),u.advanceDiscovery(box,[fake()],now)]);
 assert.deepEqual(result.map(r=>r.status).sort(),['concurrent','observed']);
 assert.equal(box.writes.filter(k=>k.endsWith('/state.json')).length,1);
 assert.equal(box.writes.length,4);
 assert.ok(state(box).lanes.mints.segment);
});
test('the wrong network fails over while an absent bucket makes no RPC calls',async()=>{
 const wrong=fake({chain:'0x1'}), right=fake(), box=memory();
 assert.equal((await u.advanceDiscovery(undefined,[wrong,right],now)).status,'not-configured');
 assert.equal(right.queries.length,0);
 assert.equal((await u.advanceDiscovery(box,[wrong],now)).status,'unavailable');
 assert.equal(box.writes.length,0);
 assert.equal((await u.advanceDiscovery(box,[wrong,right],now)).status,'observed');
 assert.equal(wrong.queries.length,0);
 assert.ok(right.queries.length>0);
});
test('private replay reconstructs immutable contiguous evidence across snapshots and rejects tampering',async()=>{
 const box=memory();
 const sample=mints.map(l=>({...l,blockNumber:hex(140000),blockHash:id(140000)}));
 const p=fake({rows:sample,tip:140000});
 await u.advanceDiscovery(box,[p],now);
 for(let i=1;i<=7;i++)await u.advanceDiscovery(box,[fake({rows:sample,tip:140000+i})],now);
 let page, all=[], pages=0;
 do {
  const r=await u.replayDiscovery(box,'mints',page);
  all.push(...r.rows);page=r.next;pages++;
 }while(page);
 assert.equal(all.length,10);
 assert.equal(pages,2);
 const key=state(box).lanes.mints.segment;
 box.objects.get(key).body+=' ';
 await assert.rejects(u.replayDiscovery(box,'mints'),/changed evidence/);
});
test('old checkpoints and active legacy leases remain untouched; behind-anchor heads cannot query logs',async()=>{
 const box=memory(),legacy='intelligence/nft-discovery-shadow-v1/state.json';
 await box.put(legacy,'old manifest',{onlyIf:{etagDoesNotMatch:'*'}});
 const p=fake({tip:139000});const before=box.writes.length;
 assert.equal((await u.advanceDiscovery(box,[p],now)).status,'unavailable');
 assert.equal(p.queries.length,0);assert.equal(box.writes.length,before);
 const good=fake(),r=await u.advanceDiscovery(box,[good],now);
 assert.equal(r.floor,139233);assert.ok(good.queries.every(q=>q.from>=r.floor));
 assert.equal(await (await box.get(legacy)).text(),'old manifest');
});
test('a failed slice keeps its start pending even after earlier ranges succeeded',async()=>{
 const store=memory();
 await u.advanceDiscovery(store,[fake()],now);
 let firstUnavailable;
 const p=fake({tip:158640,onLogs:({topics,from})=>{
  if(topics[0]===u.topics.erc721&&from>148192){firstUnavailable??=from;throw Error('unavailable');}
 }});
 const result=await u.advanceDiscovery(store,[p],now);
 assert.ok(result.lanes.phases.through>=148192);
 assert.equal(result.lanes.mints.through,firstUnavailable-1);
 assert.equal(result.lanes.mints.remaining,158640-firstUnavailable+1);
 const resumed=await u.advanceDiscovery(store,[fake({tip:158640})],now);
 assert.equal(resumed.lanes.mints.through,158640);
});
test('a dense real-world-sized range stays below each response guard without truncating the segment',async()=>{
 const store=memory(),start=140001,end=148192;
 const rows=Array.from({length:1860},(_,i)=>{
  const block=i<1269?start+Math.floor(i*4096/1269):start+4096+Math.floor((i-1269)*4096/591);
  return log({blockNumber:hex(block),blockHash:id(block),logIndex:hex(i%32)});
 });
 await u.advanceDiscovery(store,[fake()],now);
 const result=await u.advanceDiscovery(store,[fake({rows,tip:end})],now);
 assert.equal(result.lanes.mints.through,end);
 assert.equal(result.lanes.mints.observations,1860);
 assert.equal((await u.replayDiscovery(store,'mints')).rows.length,1860);
});
test('stale heads do not advance the forward cursor',async()=>{
 const store=memory();await u.advanceDiscovery(store,[fake()],now);
 const stale=await u.advanceDiscovery(store,[fake()],now+2_000_000);
 assert.equal(stale.status,'unavailable');assert.equal(stale.lanes.mints.finalizedAgeSeconds,2000);
 assert.equal(stale.lanes.mints.remaining,null);
});
test('saturated mint scans retain safe intermediate widths and advance contiguously',async()=>{
 const box=memory(),p=fake({onLogs:({topics,from,to})=>
  topics[0]===u.topics.erc721&&to-from+1>=128?Array(1000).fill(null):undefined});
 const result=await u.advanceDiscovery(box,[p],now);
 const split=result.floor;
 assert.equal(result.lanes.mints.through,split+255);
 const accepted=p.queries.filter(q=>q.topics[0]===u.topics.erc721&&q.from>=split&&q.to-q.from===63);
 assert.deepEqual(accepted.map(q=>q.from),[split,split+64,split+128,split+192]);
});
test('single-block receipt recovery reads all exact transactions and rejects truncated or conflicting responses',async()=>{
 const n=140001, t0=id(7), t1=id(8), h=id(n);
 const sample=log({blockNumber:hex(n),blockHash:h,transactionHash:t0,logIndex:'0x0'});
 const second={...sample,transactionHash:t1,logIndex:'0x1'};
 const receipts=[{blockNumber:hex(n),blockHash:h,transactionIndex:'0x0',transactionHash:t0,logs:[sample]},
  {blockNumber:hex(n),blockHash:h,transactionIndex:'0x1',transactionHash:t1,logs:[second]}];
 const header={number:hex(n),hash:h,timestamp:hex(timestamp),transactions:[t0,t1]};
 const worker=rows=>({rpc:async(method)=>method==='eth_getBlockByNumber'?header:rows});
 assert.equal((await u.scanMintReceiptsBlock(worker(receipts),n)).length,2);
 await assert.rejects(u.scanMintReceiptsBlock(worker(receipts.slice(0,1)),n),/incomplete/);
 await assert.rejects(u.scanMintReceiptsBlock(worker([receipts[1],receipts[0]]),n),/wrong/);
 await assert.rejects(u.scanMintReceiptsBlock(worker([receipts[0],{...receipts[1],logs:[{...second,logIndex:'0x2'}]}]),n),/uncertain/);
 const store=memory();await u.advanceDiscovery(store,[fake()],now);
 const f=fake({tip:n,onLogs:()=>Array(1000).fill(null)}),rpc=f.rpc;
 f.rpc=async(method,params)=>method==='eth_getBlockReceipts'?receipts:method==='eth_getBlockByNumber'&&Number(params[0])===n?header:rpc(method,params);
 const result=await u.advanceDiscovery(store,[f],now);
 assert.equal(result.lanes.mints.through,n);
 assert.equal(result.lanes.mints.observations,2);
});

test('the exact dense receipt seam persists every mint and advances contiguously on the next run',async()=>{
 const store=memory(),n=140001,t=id(61),h=id(n),sample=log({});
 await u.advanceDiscovery(store,[fake()],now);
 const checkpoint=state(store);
 const provider=(count)=>{
  const head={number:hex(n),hash:h,timestamp:hex(timestamp),transactions:[t]};
  const logs=Array.from({length:count},(_,i)=>({...sample,blockNumber:hex(n),blockHash:h,transactionHash:t,
   logIndex:hex(i),topics:[...sample.topics.slice(0,3),id(i+1)]}));
  const receipts=[{blockNumber:hex(n),blockHash:h,transactionIndex:'0x0',transactionHash:t,logs}];
  const p=fake({tip:n,onLogs:()=>Array(1000).fill(null)}),rpc=p.rpc;
  p.rpc=async(method,params)=>method==='eth_getBlockReceipts'?receipts:
   method==='eth_getBlockByNumber'&&Number(params[0])===n?head:rpc(method,params);
  return p;
 };
 const tooLarge=await u.advanceDiscovery(store,[provider(12001)],now);
 assert.equal(tooLarge.lanes.mints.status,'unavailable');
 assert.deepEqual(state(store),checkpoint);
 const recovered=await u.advanceDiscovery(store,[provider(10000)],now);
 assert.equal(recovered.lanes.mints.through,n);
 assert.equal(recovered.lanes.mints.observations,10000);
 assert.equal(recovered.lanes.mints.receiptBlocks,1);
 const key=state(store).lanes.mints.segment;
 const size=Buffer.byteLength(store.objects.get(key).body);
 assert.ok(size>2_500_000&&size<=6_500_000);
 const follow=fake({tip:n+10});
 const next=await u.advanceDiscovery(store,[follow],now);
 assert.equal(next.lanes.mints.through,n+10);
 assert.equal(follow.queries.find(q=>q.topics[0]===u.topics.erc721).from,n+1);
 const replay=await u.replayDiscovery(store,'mints');
 assert.equal(replay.rows.length,10000);
 assert.equal(new Set(replay.rows.map(row=>row.id)).size,10000);
 assert.equal(replay.rows.at(-1).tokens[0][0],'10000');
 assert.equal(replay.through,n+10);
 assert.ok(state(store).lanes.phases.point.number>=checkpoint.lanes.phases.point.number);

});
test('sampled top-level CREATE without constructor events or ABI arguments uses the successful receipt',async()=>{
 const n=140000,tx=id(801),c='0x'+'4'.repeat(40);
 const sample={number:hex(n),hash:id(n),timestamp:hex(timestamp),transactions:[{hash:tx,to:null,input:'0x60006000f3',blockNumber:hex(n),blockHash:id(n),transactionIndex:'0x0'}]};
 const receipt={transactionHash:tx,blockHash:id(n),blockNumber:hex(n),transactionIndex:'0x0',status:'0x1',to:null,contractAddress:c,logs:[]};
 const p=fake(),rpc=p.rpc;
 p.rpc=async(m,args)=>m==='eth_getBlockByNumber'&&args[1]===true?sample:m==='eth_getTransactionReceipt'?receipt:rpc(m,args);
 const store=memory(),result=await u.advanceDiscovery(store,[p],now);
 const [entry]=(await u.replayDiscovery(store,'deployments')).rows;
 assert.deepEqual([entry.kind,entry.source,entry.contract,entry.tx],['deployment','direct-receipt',c,tx]);
 assert.equal(result.lanes.deployments.directSample.number,n);
});
test('factory initialization signals require the exact successful create frame and receipt log',async()=>{
 const tx=id(803),n=140000,c='0x'+'6'.repeat(40),topic='0xd7aca75208b9be5ffc04c6a01922020ffd62b55e68e502e317f5344960279af8';
 const l={address:c,transactionHash:tx,blockHash:id(n),blockNumber:hex(n),logIndex:'0x1',data:'0x',topics:[topic]};
 async function run(trace){
  const p=fake({rows:[l]}),rpc=p.rpc;
  p.rpc=async(m,args)=>m==='eth_getTransactionReceipt'?{transactionHash:tx,blockHash:id(n),blockNumber:hex(n),status:'0x1',to:c,logs:[l]}:
   m==='debug_traceTransaction'?trace:rpc(m,args);
  const store=memory();await u.advanceDiscovery(store,[p],now);return (await u.replayDiscovery(store,'deployments')).rows;
 }
 assert.equal((await run({type:'CALL',calls:[{type:'CREATE2',to:c}]}))[0].source,'factory-create2');
 assert.equal((await run({type:'CALL',calls:[{type:'CALL',error:'reverted',calls:[{type:'CREATE',to:c}]}]})).length,0);
 assert.equal((await run({type:'CALL',calls:[{type:'CREATE',to:'0x'+'7'.repeat(40)}]})).length,0);
});
test('deployment proof budgeting preserves whole blocks and reuses transaction proofs for multiple contracts',async()=>{
 const start=139233,topic='0xd7aca75208b9be5ffc04c6a01922020ffd62b55e68e502e317f5344960279af8';
 const signals=Array.from({length:12},(_,i)=>{
  const block=start+100*i;
  return log({address:'0x'+word(i+20).slice(-40),blockNumber:hex(block),blockHash:id(block),transactionHash:id(i+10),logIndex:'0x0',data:'0x',topics:[topic]});
 });
 signals.push({...signals[0],address:'0x'+word(100).slice(-40),logIndex:'0x1'});
 const p=fake({rows:signals,tip:start+1200}),base=p.rpc,calls=new Map(),checked=[];
 p.rpc=async(method,args)=>{
  if(method==='eth_getBlockByNumber'&&args[1]===true)throw Error('sample unavailable');
  if(method==='eth_getTransactionReceipt'||method==='debug_traceTransaction'){
   const tx=args[0],logs=signals.filter(s=>s.transactionHash===tx),first=logs[0],key=method+tx;
   calls.set(key,(calls.get(key)??0)+1);
   if(method==='debug_traceTransaction')return {type:'CALL',calls:logs.map(s=>({type:'CREATE2',to:s.address}))};
   checked.push(tx);
   return {transactionHash:tx,blockNumber:first.blockNumber,blockHash:first.blockHash,status:'0x1',to:first.address,logs};
  }
  return base(method,args);
 };
 const store=memory();
 const first=await u.advanceDiscovery(store,[p],now);
 assert.equal(first.lanes.deployments.through,start+800-1);
 assert.equal(first.lanes.deployments.observations,9);
 assert.equal(first.lanes.deployments.directSample,undefined);
 assert.equal(checked.length,8);
 const second=await u.advanceDiscovery(store,[p],now);
 assert.equal(second.lanes.deployments.remaining,0);
 assert.equal(second.lanes.deployments.observations,4);
 assert.equal((await u.replayDiscovery(store,'deployments')).rows.length,13);
 assert.ok([...calls.values()].every(count=>count===1));
});
test('five factory transactions in the first block use one complete receipt page and one block-hash-bound trace',async()=>{
 const n=139233,topic='0xd7aca75208b9be5ffc04c6a01922020ffd62b55e68e502e317f5344960279af8';
 const rows=Array.from({length:5},(_,i)=>log({address:'0x'+word(i+40).slice(-40),blockNumber:hex(n),blockHash:id(n),transactionHash:id(i+20),logIndex:hex(i),data:'0x',topics:[topic]}));
 const p=fake({rows,tip:n}),base=p.rpc;let receiptCalls=0,traceCalls=0;
 p.rpc=async(method,args)=>{
  if(method==='eth_getBlockReceipts'){
   assert.deepEqual(args,[hex(n)]);receiptCalls++;
   return rows.map(l=>({transactionHash:l.transactionHash,blockHash:id(n),blockNumber:hex(n),status:'0x1',to:l.address,logs:[l]}));
  }
  return base(method,args);
 };
 const witness={name:'pinax',logCap:8192,rpc:async(method,args)=>{
  assert.equal(method,'debug_traceBlockByHash');assert.equal(args[0],id(n));traceCalls++;
  return rows.map(l=>({txHash:l.transactionHash,result:{type:'CALL',calls:[{type:'CREATE2',to:l.address}]}}));
 }};
 const recorded=await u.advanceDiscovery(memory(),[p,witness],now);
 assert.equal(recorded.lanes.deployments.through,n);
 assert.equal(recorded.lanes.deployments.observations,5);
 assert.equal(receiptCalls,1);assert.equal(traceCalls,1);
});
test('private discovery diagnostics categorize failed ranges and finality without echoing error messages',async()=>{
 const sensitive='private-provider-marker',p=fake({onLogs:({topics})=>{if(topics[0]===u.topics.erc721)throw Error('provider unavailable HTTP 403 '+sensitive);}});
 const run=await u.advanceDiscovery(memory(),[p],now);
 assert.equal(run.lanes.mints.status,'unavailable');
 assert.equal(run.diagnostics.lanes.mints.first,'http-403');assert.ok(run.diagnostics.lanes.mints.counts['http-403']>0);
 assert.ok(!JSON.stringify(run.diagnostics).includes(sensitive));
 const stale=await u.advanceDiscovery(memory(),[fake()],now+2_000_000);
 assert.equal(stale.diagnostics.lanes.mints.last,'block-verification');
});
test('provider-wide denial fails over without exhausting the shared budget on smaller mint ranges',async()=>{
 for(const reason of ['provider unavailable HTTP 403','provider unavailable HTTP 429','request budget','provider transport failure']){
  const denied=fake({onLogs:({topics})=>{if(topics[0]===u.topics.erc721)throw Error(reason);}}),next=fake();
  const r=await u.advanceDiscovery(memory(),[denied,next],now);
  assert.equal(r.lanes.mints.status,'advanced');
  assert.equal(denied.queries.filter(q=>q.topics[0]===u.topics.erc721).length,1);
  assert.equal(next.queries.find(q=>q.topics[0]===u.topics.erc721).from,139233);
 }
});
test('a 3600-mint block survives a later rate limit; every independently proven page replays exactly once',async()=>{
 const n=140041,end=n+3400,start=140001;
 const txFor=block=>id(block+17);
 const rows=[];
 for(const [block,count] of [[n,3600],[n+1,800],[n+2,800],[n+3,800],[n+4,800],[n+5,800],[n+6,800],[end,1]]){
  for(let i=0;i<count;i++)rows.push(log({blockNumber:hex(block),blockHash:id(block),transactionHash:txFor(block),logIndex:hex(i),
   topics:[...mints[0].topics.slice(0,3),id(i+1)]}));
 }
 const p=fake({rows,tip:end}),base=p.rpc;let fail=true,receipts=0;
 p.rpc=async(method,params)=>{
  if(method==='eth_getBlockByNumber'&&Number(params[0])===n)return {number:hex(n),hash:id(n),timestamp:hex(timestamp),transactions:[txFor(n)]};
  if(method==='eth_getBlockReceipts'){
   assert.equal(Number(params[0]),n);receipts++;
   return [{transactionHash:txFor(n),blockHash:id(n),blockNumber:hex(n),transactionIndex:'0x0',logs:rows.filter(row=>Number(row.blockNumber)===n)}];
  }
  if(method==='eth_getLogs'&&params[0].topics[0]===u.topics.erc721){
   const lo=Number(params[0].fromBlock),hi=Number(params[0].toBlock);
   if(fail&&lo>n)throw Error('provider unavailable HTTP 429');
   if(lo===start&&hi===end)return rows.slice(0,1200); // truncated hint omits the tail
  }
  return base(method,params);
 };
 const box=memory();await u.advanceDiscovery(box,[fake()],now);
 const first=await u.advanceDiscovery(box,[p],now);
 assert.equal(first.lanes.mints.through,n);
 assert.equal(first.lanes.mints.observations,3600);
 assert.equal(receipts,1);
 fail=false;
 const resumed=await u.advanceDiscovery(box,[p],now);
 assert.equal(resumed.lanes.mints.through,end);
 const all=[];let cursor;
 do{const chunk=await u.replayDiscovery(box,'mints',cursor);all.push(...chunk.rows);cursor=chunk.next;}while(cursor);
 assert.equal(all.length,rows.length);assert.equal(new Set(all.map(row=>row.id)).size,rows.length);
 assert.equal(all.filter(row=>row.block===n).length,3600);
 for(const [key,page] of box.objects)if(key.includes('/mints/'))assert.ok(Buffer.byteLength(page.body)<=2_000_000);
});

test('an oversized first mint block is requested once per pass and stays pending',async()=>{
 const store=memory(),n=140001;
 await u.advanceDiscovery(store,[fake()],now);
 const prior=state(store).lanes.mints.point.number;
 let attempts=0;
 const p=fake({tip:n+5000,onLogs:()=>Array.from({length:1000},()=>({blockNumber:hex(n)}))}),base=p.rpc;
 p.rpc=async(method,args)=>{
  if(method==='eth_getBlockReceipts'){attempts++;throw Error('Source exceeds size limit');}
  if(method==='eth_getBlockByNumber'&&Number(args[0])===n)return {number:hex(n),hash:id(n),timestamp:hex(timestamp),transactions:[id(61)]};
  if(method==='eth_getLogs'&&args[0].topics.length!==4)return [];
  return base(method,args);
 };
 for(let i=1;i<=2;i++){
  await u.advanceDiscovery(store,[p],now);
  assert.equal(attempts,i);
  assert.equal(state(store).lanes.mints.point.number,prior);
 }
});

test('oversize receipt fallback requires exact complete header order and bounded requests',async()=>{
 const n=140001,h=id(n),txs=[id(7),id(8)];
 let missing=false,count=0;
 const p={rpc:async(method,[tx])=>{
  if(method==='eth_getBlockByNumber')return {number:hex(n),hash:h,timestamp:hex(timestamp),transactions:txs};
  if(method==='eth_getBlockReceipts')throw Error('Source exceeds size limit');
  assert.equal(method,'eth_getTransactionReceipt');count++;
  const i=txs.indexOf(tx);
  if(missing&&i===1)return null;
  return {transactionIndex:hex(i),transactionHash:tx,blockHash:h,blockNumber:hex(n),logs:[log({blockNumber:hex(n),blockHash:h,transactionHash:tx,logIndex:hex(i)})]};
 }};
 assert.equal((await u.scanMintReceiptsBlock(p,n)).length,2);
 missing=true;
 await assert.rejects(u.scanMintReceiptsBlock(p,n),/size limit/);
 txs.push(...Array.from({length:11},(_,i)=>id(20+i)));
 await assert.rejects(u.scanMintReceiptsBlock(p,n),/size limit/);
 assert.equal(count,4);
});
