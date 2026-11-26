import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['lib/server/nft-discovery.ts'],bundle:true,platform:'node',format:'esm',write:false});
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
   return {number:hex(n),hash:n===wrongFork?id(9999):matched?.blockHash??id(n),timestamp:hex(timestamp)};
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
test('archive attempts and recent phases are independent of mint-lane throttling',async()=>{
 const box=memory(),p=fake({onLogs:({topics})=>{if(topics[0]===u.topics.erc721)throw Error('rate-limit');}});
 const r=await u.advanceDiscovery(box,[p],now);
 assert.equal(r.lanes.phases.through,140000);
 assert.equal(r.lanes.mints.through,r.split-1);
 assert.equal(r.lanes.backfill.through,r.floor-1);
 assert.equal(r.lanes.mints.status,'unavailable');
 assert.ok(r.lanes.backfill.remaining===null);
 const q=fake(),next=await u.advanceDiscovery(box,[q],now);
 assert.equal(next.lanes.mints.through,140000);
 assert.equal(next.lanes.backfill.through,r.floor+8191);
 assert.equal(next.lanes.phases.status,'caught-up');
 assert.equal(next.lanes.mints.remaining,0);
});
test('shrink starts at the exact next block and does not move during a finalized hash mismatch',async()=>{
 const box=memory(),t=140000;
 const p=fake({onLogs:({topics,from,to})=>topics[0]===u.topics.erc721&&to-from>=260?Array(1000).fill(null):undefined});
 await u.advanceDiscovery(box,[p],now);
 const first=state(box);
 assert.equal(first.lanes.mints.point.number,first.split+511);
 const scans=p.queries.filter(q=>q.topics[0]===u.topics.erc721&&q.from>=first.split);
 assert.deepEqual(scans.slice(0,2).map(q=>q.from),[first.split,first.split]);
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
 const p=fake({rows:[...schedules,...mints],tip:123285170});
 await u.advanceDiscovery(box,[p],now);
 for(let i=1;i<=7;i++)await u.advanceDiscovery(box,[fake({rows:[...schedules,...mints],tip:123285170+i})],now);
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
test('historical floor is explicit and locked once state exists',async()=>{
 const p=fake(),box=memory();
 assert.equal((await u.advanceDiscovery(box,[p],now,'0x1234')).status,'invalid-backfill-floor');
 assert.equal((await u.advanceDiscovery(box,[p],now,'150000')).status,'unavailable');
 assert.equal(box.writes.length,0);
 const result=await u.advanceDiscovery(box,[p],now,'123182');
 assert.equal(result.floor,123182);
 assert.equal(result.lanes.backfill.through,131373);
 assert.equal((await u.advanceDiscovery(box,[p],now,'123184')).status,'backfill-floor-locked');
});
