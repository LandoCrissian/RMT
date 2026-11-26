import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['lib/server/radar-observability.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {recordRadarObservation,readRadarObservations,publicRadarObservations}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
function storage(){
 let value,revision=0;
 return {get:async()=>value,put:async(_key,body,{onlyIf})=>{
  if(value?value.etag!==onlyIf.etagMatches:onlyIf.etagDoesNotMatch!=='*')return null;
  value={etag:String(++revision),json:async()=>JSON.parse(body)};return value;
 }};
}
const at=1795700000000, hour=3_600_000;
const scan={status:'observed',lanes:{mints:{status:'advanced',through:200,remaining:8,observations:5,finalizedAgeSeconds:3}}};
const published={status:'observed',benchmark:{from:73,through:200,reference:8,matched:7,extra:0},enrichment:{status:'marketplace-http',code:401}};
test('scheduler and traffic observations do not overwrite one another, and ranges are not counted twice',async()=>{
 const bucket=storage();
 await Promise.all([recordRadarObservation(bucket,at,'scheduled-backup',scan),recordRadarObservation(bucket,at,'github',scan,published)]);
 await recordRadarObservation(bucket,at+200,'traffic',scan,{...published,enrichment:{status:'missing-credential'}});
 assert.equal((await readRadarObservations(bucket)).runs.length,3);
 const report=await publicRadarObservations(bucket,at+200);
 assert.deepEqual(report,{finalizedScan:{at:at+200,through:200,remaining:8},sample:{...published.benchmark,at}});
 assert.doesNotMatch(JSON.stringify(report),/401|credential|scheduled-backup/);
});
test('failed runs cannot advance the public watermark and expired spot checks disappear',async()=>{
 const bucket=storage();
 await recordRadarObservation(bucket,at,'github',scan,published);
 await recordRadarObservation(bucket,at+hour,'github',{status:'unavailable'});
 assert.equal((await publicRadarObservations(bucket,at+hour)).finalizedScan.through,200);
 assert.deepEqual(await publicRadarObservations(bucket,at+100*hour),{finalizedScan:null,sample:null});
});
test('a same-hour lease race cannot roll back the displayed finalized checkpoint',async()=>{
 const bucket=storage();
 await recordRadarObservation(bucket,at,'github',scan,published);
 await recordRadarObservation(bucket,at+10,'github',{status:'concurrent'});
 await recordRadarObservation(bucket,at+20,'traffic',{...scan,lanes:{mints:{...scan.lanes.mints,through:199}}});
 const report=await publicRadarObservations(bucket,at+20);
 assert.deepEqual(report.finalizedScan,{at,through:200,remaining:8});
 assert.equal(report.sample.matched,7);
});
test('mint-only observations do not replace recent schedule and archive coverage',async()=>{
 const bucket=storage();
 const phases={...scan.lanes.mints,through:220,remaining:0};
 const backfill={...phases,through:145};
 await recordRadarObservation(bucket,at,'github',{...scan,lanes:{...scan.lanes,phases,backfill}});
 await recordRadarObservation(bucket,at+500,'github-catchup',{...scan,lanes:{mints:{...scan.lanes.mints,through:204,remaining:4}}});
 const report=await publicRadarObservations(bucket,at+800);
 assert.deepEqual(report.coverage.map(x=>[x.id,x.through,x.state]),[
  ['phases',220,'current'],['mints',204,'catching-up'],['backfill',145,'current'],
 ]);
});
