import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['lib/server/opensea-rotation.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {collectWithOpenSeaRotation:rotate}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const now=Date.UTC(2026,10,25,22),hour=3_600_000,boot='synthetic-bootstrap-112345',next='synthetic-replacement-212345',later='synthetic-replacement-312345',secret='27'.repeat(32);
const summary=(covered=24,failures={})=>({asOf:now,source:'fixture',tracked:24,covered,trends:[],failures});
const issued=(at,token=next)=>Response.json({api_key:token,expires_at:new Date(at+7*24*hour).toISOString()},{status:201});
function storage(){
 let data,rev=0;
 return {
  get:async()=>data?{etag:String(rev),json:async()=>JSON.parse(data)}:null,
  async put(name,value,{onlyIf}){
   assert.equal(name,'intelligence/opensea-credential-v1.json');
   if(onlyIf.etagDoesNotMatch==='*'?!!data:onlyIf.etagMatches!==String(rev))return null;
   assert.ok(![boot,next,later,secret].some(s=>String(value).includes(s)));
   data=value;return {etag:String(++rev)};
  },
  read:()=>JSON.parse(data),
  corrupt(){const state=JSON.parse(data); state.active.expiresAt++;data=JSON.stringify(state);}
 };
}
test('a validated credential is encrypted, survives later invocations and renews exactly at 48 hours',async()=>{
 const db=storage(),used=[],network=[];
 const collect=async token=>{used.push(token);return summary();};
 let clock=now,issue=next;
 const fetch=async(url,init)=>{
  assert.equal(url,'https://api.opensea.io/api/v2/auth/keys');
  assert.equal(init.method,'POST');assert.equal(init.redirect,'manual');assert.equal(init.headers['x-api-key'],undefined);
  network.push(clock);return issued(clock,issue);
 };
 const one=await rotate(db,boot,secret,now,collect,fetch);
 assert.deepEqual(one.rotation,{status:'rotated',expiresAt:now+168*hour});
 assert.equal(db.read().active.nonce.length,16);assert.equal(JSON.stringify(one).includes(next),false);
 clock=now+120*hour-1;
 assert.equal((await rotate(db,boot,secret,clock,collect,fetch)).rotation.status,'current');
 clock++;issue=later;
 assert.equal((await rotate(db,boot,secret,clock,collect,fetch)).rotation.status,'rotated');
 assert.deepEqual(used,[next,next,later]);assert.deepEqual(network,[now,now+120*hour]);
});
test('a rejected candidate retains the original and honours both exponential backoff and provider retry deadlines',async()=>{
 const db=storage(),used=[];
 const collect=async token=>{used.push(token);return token===next?summary(0,{'http-401':24}):summary();};
 let minted=0;
 const first=await rotate(db,boot,secret,now,collect,async()=>{minted++;return issued(now);});
 assert.equal(first.rotation.status,'failed');assert.equal(first.snapshot.covered,24);assert.equal(db.read().active,undefined);
 assert.equal((await rotate(db,boot,secret,now+hour,collect,async()=>{throw Error('did not back off');})).rotation.status,'deferred');
 const second=await rotate(db,boot,secret,now+6*hour,collect,async()=>{
  minted++;return Response.json({never_forward:'fixture'},{status:429,headers:{'retry-after':'90000'}});
 });
 assert.equal(db.read().retryAt,now+31*hour);assert.equal(second.rotation.nextAttemptAt,now+31*hour);
 assert.deepEqual(used,[next,boot,boot,boot]);assert.equal(minted,2);
});
test('rate-limited market reads are not retried on a different credential',async()=>{
 const used=[],db=storage();
 const result=await rotate(db,boot,secret,now,async token=>{used.push(token);return summary(0,{'http-429':24});},async()=>issued(now));
 assert.deepEqual(used,[next]);assert.equal(result.rotation.status,'failed');assert.equal(db.read().active,undefined);
});
test('the compare-and-swap claim allows only one issuance across simultaneous refreshes',async()=>{
 const db=storage();let minted=0;
 const results=await Promise.all(Array.from({length:8},()=>rotate(db,boot,secret,now,async()=>summary(),async()=>{minted++;return issued(now);})));
 assert.equal(minted,1);
 assert.equal(results.filter(r=>r.rotation.status==='rotated').length,1);
});
test('disabled or corrupt storage, invalid keys and redirect errors fail safely using the existing credential',async()=>{
 const db=storage(),used=[];
 const collect=async token=>{used.push(token);return summary();};
 const unexpected=async()=>{throw Error('no provider mint expected');};
 assert.equal((await rotate(db,boot,undefined,now,collect,unexpected)).rotation,undefined);
 assert.equal((await rotate(db,boot,'incorrect',now,collect,unexpected)).rotation.status,'failed');
 const redirect=await rotate(db,boot,secret,now,collect,async()=>new Response(null,{status:302,headers:{location:'https://untrusted.example/'}}));
 assert.equal(redirect.rotation.status,'failed');
 const at=now+7*hour;
 await rotate(db,boot,secret,at,collect,async()=>issued(at));
 db.corrupt();
 assert.equal((await rotate(db,boot,secret,at+1,collect,unexpected)).rotation.status,'failed');
 assert.deepEqual(used,[boot,boot,boot,next,boot]);
});

test('a positive partial read establishes a usable credential without claiming a complete market',async()=>{
 const db=storage();
 const result=await rotate(db,boot,secret,now,async()=>summary(23,{'http-404':1}),async()=>issued(now));
 assert.equal(result.rotation.status,'rotated');assert.equal(result.snapshot.covered,23);
});
test('a revoked unexpired cached key yields to a verified bootstrap',async()=>{
 const db=storage(),used=[];
 await rotate(db,boot,secret,now,async()=>summary(),async()=>issued(now));
 const result=await rotate(db,boot,secret,now+hour,async token=>{
  used.push(token);return token===next?summary(0,{'http-401':24}):summary();
 },async()=>{throw Error('unexpected issuance');});
 assert.deepEqual(used,[next,boot]);assert.equal(result.snapshot.covered,24);
 assert.equal(result.rotation.status,'deferred');assert.equal(db.read().active,undefined);
});
const metadata=async(token,expiresAt)=>JSON.stringify({
 sha256:Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex'),
 expires_at:new Date(expiresAt).toISOString()
});
test('provider expiry is recorded only for a matching bootstrap and positive data, with issuance backoff preserved',async()=>{
 const db=storage(), expiresAt=now+7*24*hour,meta=await metadata(boot,expiresAt);
 const busy=async()=>Response.json({},{status:429,headers:{'retry-after':'90000'}});
 const first=await rotate(db,boot,secret,now,async()=>summary(23,{'http-404':1}),busy,meta);
 assert.equal(first.rotation.expiresAt,expiresAt);assert.equal(first.rotation.nextAttemptAt,now+90_000_000);
 assert.equal(db.read().active.expiresAt,expiresAt);assert.equal(db.read().retryAt,now+90_000_000);
 const unexpected=async()=>{throw Error('unexpected issuance during cooldown');};
 const second=await rotate(db,boot,secret,now+hour,async()=>summary(),unexpected,meta);
 assert.deepEqual(second.rotation,{status:'current',expiresAt});
 const revoked=await rotate(db,boot,secret,now+2*hour,async()=>summary(0,{'http-401':1}),unexpected,meta);
 assert.equal(revoked.rotation.status,'failed');assert.equal(revoked.rotation.expiresAt,undefined);
 assert.equal(db.read().active,undefined);assert.equal(db.read().retryAt,now+90_000_000);
});
test('mismatched, expired and unverified bootstrap metadata cannot create an active credential',async()=>{
 for(const [data,snapshot] of [
  [await metadata(next,now+7*24*hour),summary()],
  [await metadata(boot,now),summary()],
  [await metadata(boot,now+7*24*hour),summary(0,{'http-401':1})],
  [await metadata(boot,now+7*24*hour),summary(1,{'http-429':1})],
 ]){
  const db=storage();
  const result=await rotate(db,boot,secret,now,async()=>snapshot,async()=>new Response(null,{status:503}),data);
  assert.equal(db.read().active,undefined);assert.equal(result.rotation.expiresAt,undefined);
 }
});
