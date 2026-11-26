import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/radar-intelligence';export {advanceRadarEnrichment,enrichmentDelay,mergeIntelligenceEvents,readRadarEnrichmentHealth} from './lib/server/radar-intelligence';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const v=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const address='0x'+'a'.repeat(40), id='chain-4663-'+address.slice(2), now=1795710000000;
const fixture={collection:'project-one',contracts:[{chain:'robinhood',address}],image_url:'https://i.seadn.io/collection.png',project_url:'https://example.org/',twitter_username:'verified_team'};
test('enrichment requires the exact chain and contract at both marketplace steps',()=>{
 assert.equal(v.contractCollection({collection:'project-one',address,contract_standard:'erc721'},address),'project-one');
 assert.equal(v.contractCollection({collection:'project-one',address:address.replace('a','b'),contract_standard:'erc721'},address),null);
 assert.equal(v.collectionEvidence({...fixture,contracts:[{address,chain:'ethereum'}]},id,'project-one',{},now),null);
 assert.equal(v.collectionEvidence({...fixture,collection:'wrong'},id,'project-one',{},now),null);
 assert.equal(v.collectionEvidence({...fixture,is_nsfw:true},id,'project-one',{},now),null);
});
test('marketplace attribution cannot authorize unreviewed external sites or X handles',()=>{
 const result=v.collectionEvidence(fixture,id,'project-one',{},now);
 assert.equal(result.image,fixture.image_url);assert.equal(result.website,null);assert.equal(result.x,null);
 const approved=v.collectionEvidence(fixture,id,'project-one',{website:'https://example.org/about',x:'https://x.com/Verified_Team'},now);
 assert.equal(approved.website,'https://example.org/about');assert.equal(approved.x,'https://x.com/verified_team');
 assert.equal(v.collectionEvidence({...fixture,image_url:'https://i.seadn.io.evil.example/a.png'},id,'project-one',{},now).image,null);
 assert.deepEqual(v.radarEvidenceEvents(approved,{...approved,checkedAt:now+1000},'Collection'),[]);
 const events=v.radarEvidenceEvents(undefined,approved,'Collection');
 assert.equal(v.mergeIntelligenceEvents([...events,...events]).length,4);
});
test('rechecks stay bounded and adapt to recency and repeated misses',()=>{
 const old=now-5*86400000;
 assert.equal(v.enrichmentDelay(now,now,0,false),15*60000);
 assert.equal(v.enrichmentDelay(now,old,0,false),60*60000);
 assert.equal(v.enrichmentDelay(now,old,8,false),12*3600000);
 assert.equal(v.enrichmentDelay(now,now,2,true),6*3600000);
});
test('parallel ticks reserve one slot and a 429 stops all collection requests',async()=>{
 const state=new Map();let seq=0,calls=0;
 const bucket={get:async k=>state.get(k)??null,put:async(k,body,{onlyIf}={})=>{
  const prior=state.get(k);if(onlyIf?.etagMatches!==undefined&&prior?.etag!==onlyIf.etagMatches||onlyIf?.etagDoesNotMatch==='*'&&prior)return null;
  const object={etag:String(++seq),json:async()=>JSON.parse(body)};state.set(k,object);return object;
 }};
 const db={prepare:()=>({all:async()=>({results:[{id,name:'QA',created:now,website:null,x:null}]})})};
 const fetcher=async()=>{calls++;return new Response('',{status:429,headers:{'retry-after':'3600'}});};
 const run=at=>v.advanceRadarEnrichment(bucket,db,at,'fake-test-credential',undefined,fetcher);
 await Promise.all([run(now),run(now),run(now)]);
 assert.equal(calls,1);
 assert.equal(await run(now+25*60000),'deferred');
 assert.equal(calls,1);
});

test('durable collection outcomes distinguish auth, upstream outages and verified evidence',async()=>{
 const state=new Map();let seq=0,calls=0;
 const bucket={get:async k=>state.get(k)??null,put:async(k,body,{onlyIf}={})=>{
  const prior=state.get(k);if(onlyIf?.etagMatches!==undefined&&prior?.etag!==onlyIf.etagMatches||onlyIf?.etagDoesNotMatch==='*'&&prior)return null;
  const object={etag:String(++seq),json:async()=>JSON.parse(body)};state.set(k,object);return object;
 }};
 const db={prepare:()=>({all:async()=>({results:[{id,name:'QA',created:now,website:null,x:null}]})})};
 const later=now+3600000;
 const denied=async()=>{calls++;return new Response('',{status:403});};
 assert.equal(await v.advanceRadarEnrichment(bucket,db,now,undefined,undefined,denied),'missing-credential');
 assert.equal(calls,0);
 assert.equal((await v.readRadarEnrichmentHealth(bucket,now)).last.outcome,'missing-credential');
 assert.equal(await v.advanceRadarEnrichment(bucket,db,now+600000,'fake-test-credential',undefined,denied),'deferred');
 assert.equal(await v.advanceRadarEnrichment(bucket,db,later,'fake-test-credential',undefined,denied),'credential-rejected');
 assert.equal((await v.readRadarEnrichmentHealth(bucket,later)).due,1);
 const unavailable=async()=>new Response('',{status:503});
 assert.equal(await v.advanceRadarEnrichment(bucket,db,later+3600000,'fake-test-credential',undefined,unavailable),'upstream-unavailable');
 const paths=[];
 const verified=async path=>{paths.push(path);return Response.json(paths.length===1?{collection:'project-one',address,contract_standard:'erc721'}:fixture);};
 assert.equal(await v.advanceRadarEnrichment(bucket,db,later+7200000,'fake-test-credential',undefined,verified),'verified');
 assert.deepEqual(paths,['https://api.opensea.io/api/v2/chain/robinhood/contract/'+address,'https://api.opensea.io/api/v2/collections/project-one']);
 assert.deepEqual(await v.readRadarEnrichmentHealth(bucket,later+7200000),{last:{at:later+7200000,outcome:'verified'},nextAt:later+7800000,queued:1,due:0,matched:1});
});

test('an advertised low provider budget prevents the second call without penalizing the project',async()=>{
 const state=new Map();let seq=0,calls=0;
 const bucket={get:async k=>state.get(k)??null,put:async(k,body)=>{
  const object={etag:String(++seq),json:async()=>JSON.parse(body)};state.set(k,object);return object;
 }};
 const db={prepare:()=>({all:async()=>({results:[{id,name:'QA',created:now,website:null,x:null}]})})};
 const fetcher=async()=>{calls++;return Response.json({collection:'project-one',address,contract_standard:'erc721'},{headers:{'x-ratelimit-remaining':'9'}});};
 assert.equal(await v.advanceRadarEnrichment(bucket,db,now,'fake-test-credential',undefined,fetcher),'budget-low');
 assert.equal(calls,1);
 assert.deepEqual(await v.readRadarEnrichmentHealth(bucket,now),{last:{at:now,outcome:'budget-low',step:'contract'},nextAt:now+3600000,queued:1,due:1,matched:0});
});
test('a transient collection failure resumes from an exact contract receipt and publishes only on a second exact match',async()=>{
 const state=new Map(),paths=[];
 let seq=0;
 const bucket={get:async k=>state.get(k)??null,put:async(k,body)=>{
  const object={etag:String(++seq),json:async()=>JSON.parse(body)};state.set(k,object);return object;
 }};
 const db={prepare:()=>({all:async()=>({results:[{id,name:'QA',created:now,website:null,x:null}]})})};
 const fetcher=async path=>{
  paths.push(path);
  if(paths.length===1)return Response.json({collection:'project-one',address,contract_standard:'erc721'});
  if(paths.length===2)return new Response('',{status:503});
  return Response.json({...fixture,image_url:null,banner_image_url:'https://i.seadn.io/banner.png'});
 };
 assert.equal(await v.advanceRadarEnrichment(bucket,db,now,'fake-test-credential',undefined,fetcher),'upstream-unavailable');
 assert.deepEqual((await v.readRadarEnrichmentHealth(bucket,now)).last,{at:now,outcome:'upstream-unavailable',step:'collection',http:503});
 assert.equal(await v.advanceRadarEnrichment(bucket,db,now+900000,'fake-test-credential',undefined,fetcher),'verified');
 assert.equal(paths.length,3);
 assert.equal(paths[1],paths[2]);
 assert.equal((await (await bucket.get('intelligence/radar-enrichment-v4.json')).json()).data[0].image,'https://i.seadn.io/banner.png');
});
test('the primary collector can supply a recent exact contract receipt, never a plain marketplace hint',async()=>{
 for(const hasReceipt of [true,false]){
  const state=new Map(),paths=[];
  const snapshot={at:now,rows:[{projectId:id,drop:{marketplaceSlug:'project-one'}}],contractReceipts:hasReceipt?[{contract:address,slug:'project-one',at:now-5000}]:[]};
  state.set('intelligence/autonomous-mint-radar-v1.json',{etag:'a',json:async()=>snapshot});
  const bucket={get:async k=>state.get(k)??null,put:async(k,body)=>{
   const object={etag:'b',json:async()=>JSON.parse(body)};state.set(k,object);return object;
  }};
  const db={prepare:()=>({all:async()=>({results:[{id,name:'QA',created:now,website:null,x:null}]})})};
  const fetcher=async path=>{
   paths.push(path);
   return Response.json(path.includes('/contract/')?{collection:'project-one',address,contract_standard:'erc721'}:fixture);
  };
  assert.equal(await v.advanceRadarEnrichment(bucket,db,now,'fake-test-credential',undefined,fetcher),'verified');
  assert.equal(paths.length,hasReceipt?1:2);
  assert.match(paths.at(-1),/collections\/project-one$/);
 }
});
