import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['lib/server/activity-cache.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {verifiedActivityCache:cache}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
function bucket(){
 const entries=new Map();
 let version=0;
 return {async get(key){return entries.get(key)},async put(key,body,{onlyIf}){
  if(onlyIf.etagMatches!==entries.get(key)?.etag)return null;
  const result={etag:String(++version),json:async()=>JSON.parse(body)};
  entries.set(key,result);return result;
 }};
}
test('concurrent activity requests share one refresh lease and preserve the original observation',async()=>{
 const b=bucket(),now=Date.now(),row={checked:now,at:now-60000,from:135000000,through:135004095};
 let calls=0;
 const read=async()=>{calls++;return row};
 const results=await Promise.allSettled([cache(b,'nfts',read,now),cache(b,'nfts',read,now)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.deepEqual(await cache(b,'nfts',read,now+299999),row);
 assert.equal(calls,1);
 await assert.rejects(cache(b,'nfts',async()=>{throw Error('offline')},now+300000),/offline/);
 await assert.rejects(cache(b,'nfts',read,now+300001),/Backing off/);
 assert.equal(calls,1);
});
test('only fresh confirmed windows of the right width can be cached',async()=>{
 const now=Date.now(),row={checked:now,at:now-1,from:135000000,through:135008191};
 for(const patch of [{checked:now+60000},{at:now-3600000},{at:null},{through:135004095},{from:1}]){
  await assert.rejects(cache(bucket(),'launches',async()=>({...row,...patch}),now),/Expired/);
 }
});
test('a public node rate limit pauses both scans while preserving valid results',async()=>{
 const b=bucket(),now=Date.now(),from=135000000;
 const row={checked:now,at:now-60000,from,through:from+4095};
 const launches={...row,through:from+8191};
 const fail=async()=>{throw Error('robinhood-http-429')};
 let calls=0;
 const read=async()=>{calls++;return row};
 await cache(b,'launches',async()=>launches,now);
 await assert.rejects(cache(b,'nfts',fail,now),/rate limit/);
 assert.deepEqual(await cache(b,'launches',fail,now+1),launches);
 await assert.rejects(cache(b,'nfts',read,now+61000),/rate limit/);
 assert.equal(calls,0);
 const other=bucket();
 await assert.rejects(cache(other,'nfts',fail,now),/rate limit/);
 await assert.rejects(cache(other,'launches',read,now+61000),/rate limit/);
 assert.equal(calls,0);
 assert.deepEqual(await cache(other,'nfts',read,now+301000),row);
 assert.equal(calls,1);
});
