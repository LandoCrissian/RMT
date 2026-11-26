import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './lib/mint-radar-calendar';export {recoverStaleRadar} from './lib/server/radar-recovery';export {joinRadarCalendar} from './lib/mint-radar-feed';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const now=Date.parse('2026-11-26T16:00:00Z');
const event={id:'builder-event',title:'Mint, Test',status:'published',hasPublished:true,startsAt:now+3600000,endsAt:null,typeId:'nft',
 projectId:'test-project',projectSlug:'test',projectName:'Test',access:'WL only',artwork:'/media/logo.png',destination:'https://opensea.io/collection/test'};
test('published NFT events appear without asserting wallet eligibility and carry calendar alarms',()=>{
 const [row]=u.joinRadarCalendar([],[event],false);
 assert.deepEqual(row.kinds,[]);
 assert.equal(row.walletKey,undefined);
 assert.match(u.radarEventIcs(row,now,false),/TRIGGER:-PT15M/);
 assert.match(u.radarEventIcs(row,now,false),/DTSTART:20261126T170000Z/);
 assert.equal(u.radarEventIcs({...row,conflict:true},now,false),null);
 assert.equal(u.radarEventIcs({...row,checked:now-8_000_000},now,false),null);
 assert.equal(u.radarEventIcs(row,event.startsAt,false),null);
 assert.deepEqual(u.joinRadarCalendar([row],[event,{...event,status:'cancelled'}],false),[row]);
});


test('traffic recovery never scans a fresh snapshot and atomically bounds repeated stale attempts',async()=>{
 const objects=new Map(), snapshot='intelligence/autonomous-mint-radar-v1.json';
 const bucket={get:async key=>objects.get(key)??null,put:async(key,body,{onlyIf})=>{
  if(onlyIf.etagDoesNotMatch==='*'&&objects.has(key))return null;
  if(onlyIf.etagMatches&&objects.get(key)?.etag!==onlyIf.etagMatches)return null;
  const row={etag:String(Math.random()),json:async()=>JSON.parse(body)};objects.set(key,row);return row;
 }};
 const collect=async()=>{count++;return {status:'unavailable'};};
 let count=0;
 objects.set(snapshot,{etag:'fresh',json:async()=>({at:now-10_000})});
 await u.recoverStaleRadar(bucket,{},now,undefined,collect);
 assert.equal(count,0);
 objects.delete(snapshot);
 await Promise.all([u.recoverStaleRadar(bucket,{},now,undefined,collect),u.recoverStaleRadar(bucket,{},now,undefined,collect)]);
 assert.equal(count,1);
 await u.recoverStaleRadar(bucket,{},now+24*60_000,undefined,collect);
 assert.equal(count,1);
 await u.recoverStaleRadar(bucket,{},now+26*60_000,undefined,collect);
 assert.equal(count,2);
});
test('saved calendar exports only future non-conflicting events in one calendar',()=>{
 const [row]=u.joinRadarCalendar([],[event],false);
 const exported=u.radarCalendarIcs([row,{...row,id:'second',at:now+7_200_000},{...row,id:'conflict',conflict:true}],now,true);
 assert.equal(exported.match(/BEGIN:VCALENDAR/g).length,1);
 assert.equal(exported.match(/BEGIN:VEVENT/g).length,2);
 assert.match(exported,/Comprueba cambios/);
 assert.doesNotMatch(exported,/conflict/);
});
