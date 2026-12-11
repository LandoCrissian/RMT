import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['lib/server/forward-clock.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {admitForwardClock}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const secret='ac'.repeat(32),slot=1_800_000_000,now=slot*1000+2000;
const scheduled=['sales','chain-shadow','nft-radar-enrichment','nft-discovery-shadow','directory-floors','directory-offers'];

function signed(op='sales',time=slot,purpose='rmt-forward-clock-v1'){
 const signature=createHmac('sha256',secret).update([purpose,time,op].join('\n')).digest('hex');
 return new Request('https://rmt.invalid/api/automation/market-intelligence',{method:'POST',headers:{
  'x-rmt-market-operation':op,'x-rmt-clock-slot':String(time),'x-rmt-clock-signature':signature
 }});
}
function storage(){
 const rows=new Map();let rev=0;
 return {rows,get:async key=>rows.get(key)??null,async put(key,body,{onlyIf}){
  const old=rows.get(key);
  if(old?old.etag!==onlyIf.etagMatches:onlyIf.etagDoesNotMatch!=='*')return null;
  const r={etag:String(++rev),json:async()=>JSON.parse(body)};
  rows.set(key,r);return r;
 }};
}
test('a valid signature admits every scheduled read once per operation; a later slot can run',async()=>{
 const bucket=storage();
 for(const op of scheduled){
  const req=signed(op);
  assert.deepEqual(await admitForwardClock(req,bucket,secret,now),{admitted:true,slot:String(slot)});
  assert.equal((await admitForwardClock(req,bucket,secret,now)).admitted,false);
 }
 const later=slot+900;
 assert.equal((await admitForwardClock(signed('sales',later),bucket,secret,later*1000)).admitted,true);
 assert.equal((await admitForwardClock(signed('sales'),bucket,secret,later*1000)).admitted,false);
});
test('concurrent deliveries share the conditional storage claim',async()=>{
 const bucket=storage();
 const answers=await Promise.all(Array.from({length:12},()=>admitForwardClock(signed(),bucket,secret,now)));
 assert.equal(answers.filter(x=>x.admitted).length,1);
 assert.equal(bucket.rows.size,1);
});
test('five-minute admission is restricted to NFT discovery and expires independently',async()=>{
 const s=slot+300,bucket=storage(),t=s*1000;
 assert.equal((await admitForwardClock(signed('nft-discovery-shadow',s),bucket,secret,t)).admitted,true);
 await assert.rejects(admitForwardClock(signed('nft-discovery-shadow',s),bucket,secret,t+360001),{status:401});
 for(const op of scheduled.filter(name=>name!=='nft-discovery-shadow')){
  await assert.rejects(admitForwardClock(signed(op,s),bucket,secret,t),{status:401});
 }
});
test('inactive credentials, unknown or private operations, and mismatched operation or purpose fail before storage',async()=>{
 const deniedStorage={get:()=>assert.fail('inspected storage before authentication')};
 for(const key of [undefined,'','x'.repeat(64),'bc'.repeat(32)]){
  await assert.rejects(admitForwardClock(signed(),deniedStorage,key,now),{status:401});
 }
 for(const op of ['','nft-discovery-catchup','nft-discovery-health','nft-discovery-provisional','unknown']){
  await assert.rejects(admitForwardClock(signed(op),deniedStorage,secret,now),{status:401});
 }
 const altered=signed();altered.headers.set('x-rmt-market-operation','chain-shadow');
 await assert.rejects(admitForwardClock(altered,deniedStorage,secret,now),{status:401});
 await assert.rejects(admitForwardClock(signed('sales',slot,'other-purpose'),deniedStorage,secret,now),{status:401});
});
test('unaligned slots, expired deliveries and excessive future skew do not consume a slot',async()=>{
 const bucket=storage();
 for(const [time,observed] of [[slot+1,now],[slot,slot*1000+960001],[slot,slot*1000-5001]]){
  await assert.rejects(admitForwardClock(signed('sales',time),bucket,secret,observed),{status:401});
 }
 assert.equal(bucket.rows.size,0);
});
test('missing storage, unreadable checkpoint and failed compare-and-swap never grant execution',async()=>{
 await assert.rejects(admitForwardClock(signed(),undefined,secret,now),{status:503});
 await assert.rejects(admitForwardClock(signed(),{get:async()=>({json:async()=>({slot:'invalid'})})},secret,now),{status:503});
 await assert.rejects(admitForwardClock(signed(),{get:async()=>{throw Error('backend unavailable')}},secret,now));
 await assert.rejects(admitForwardClock(signed(),{get:async()=>null,put:async()=>null},secret,now),{status:503});
});
test('overlapping adjacent slots retry when the older claim wins the first CAS',async()=>{
 const bucket=storage(),read=bucket.get,write=bucket.put.bind(bucket);
 let waitForBoth,finishOlder,reads=0;
 const bothRead=new Promise(resolve=>{waitForBoth=resolve});
 const olderWritten=new Promise(resolve=>{finishOlder=resolve});
 bucket.get=async key=>{
  const snapshot=await read(key);
  if(++reads===2)waitForBoth();
  await bothRead;
  return snapshot;
 };
 bucket.put=async(key,body,options)=>{
  const entry=JSON.parse(body);
  if(entry.slot>slot)await olderWritten;
  const result=await write(key,body,options);
  if(entry.slot===slot)finishOlder();
  return result;
 };
 const time=(slot+900)*1000;
 const results=await Promise.all([slot,slot+900].map(s=>admitForwardClock(signed('sales',s),bucket,secret,time)));
 assert.ok(results.every(result=>result.admitted));
 assert.equal((await (await read('intelligence/forward-clock-v1/sales.json')).json()).slot,slot+900);
});
test('recovery is signed, deduplicated, short lived and excluded from standard slots',async()=>{
 const b=storage(),op='index-recovery';
 assert.equal((await admitForwardClock(signed(op),b,secret,now)).admitted,true);
 assert.equal((await admitForwardClock(signed(op),b,secret,now)).admitted,false);
 await assert.rejects(admitForwardClock(signed(op),b,secret,now+56000),{status:401});
 await assert.rejects(admitForwardClock(signed(op,slot+120),b,secret,now+120000),{status:401});
 await assert.rejects(admitForwardClock(signed('sales',slot+60),b,secret,now+60000),{status:401});
});
