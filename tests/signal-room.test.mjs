import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync,buildSync} from 'esbuild';
const file=p=>readFileSync(p,'utf8');
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(transformSync(file(p),{loader:'ts',format:'esm'}).code).toString('base64'));
const {buildReplay,replayCases,signalNodes,policy,boundedStep}=await load('lib/signal-replay.ts');
const {localizedPath,publicRouteLanguage}=await load('lib/public-locales.ts');

test('all three fixtures retain their evidence and deterministic simulated outcomes',()=>{
 const thin=buildReplay('thin','en'),stale=buildReplay('stale','en'),paper=buildReplay('paper','en');
 const at=(trace,node)=>trace.events.find(e=>e.node===node);
 assert.equal(policy.minDepthCents,2500);
 assert.equal(policy.maxAgeSeconds,30);
 assert.deepEqual([thin.approved,stale.approved,paper.approved],[false,false,true]);
 assert.deepEqual([thin.cashCents,stale.cashCents,paper.cashCents],[10000,10000,7988]);
 assert.match(at(thin,'risk').detail,/\$8.*\$25/);
 assert.match(at(stale,'risk').detail,/90 seconds.*30-second/);
 assert.equal(at(paper,'decision').outcome,'allow-paper');
 assert.equal(at(paper,'decision').facts[1].value,'$20.12');
 assert.equal(at(paper,'performance').facts[1].value,'Not evaluated');
 for(const id of replayCases) {
  const en=buildReplay(id,'en'),es=buildReplay(id,'es');
  assert.equal(en.mode,'simulation');
  assert.deepEqual(en.events.map(e=>e.node),signalNodes);
  assert.deepEqual(es.events.map(e=>[e.id,e.node,e.offsetMs,e.from,e.outcome,e.evidenceIds]),en.events.map(e=>[e.id,e.node,e.offsetMs,e.from,e.outcome,e.evidenceIds]));
  for(let i=0;i<signalNodes.length;i++){
   assert.equal(en.events[i].from,signalNodes[i-1]);
   assert.equal(en.events[i].offsetMs,i*1200);
   assert.ok(en.events[i].evidenceIds.every(ref=>ref.startsWith('fixture:'+id+':')));
   assert.notEqual(en.events[i].title,es.events[i].title);
   assert.notEqual(en.events[i].detail,es.events[i].detail);
  }
 }
});

test('local-only display, motion and navigation boundaries are preserved',()=>{
 assert.equal(localizedPath('/operations/signal-room','es'),'/es/operations/signal-room');
 assert.equal(publicRouteLanguage('/es/operations/signal-room'),'es');
 assert.equal(localizedPath('/es/operations/signal-room','en'),'/operations/signal-room');
 assert.deepEqual([-2,4,19,NaN].map(i=>boundedStep(i,10)),[0,4,9,0]);
 const component=file('components/SignalRoom.tsx'),data=file('lib/signal-replay.ts'),svg=file('components/SignalLattice.tsx');
 assert.doesNotMatch(component+data,/\b(?:fetch|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage)\b/);
 assert.match(component,/prefers-reduced-motion: reduce/);
 assert.match(component,/document\.hidden/);
 const canvas=file('components/NeuralCanvas.tsx');
 assert.doesNotMatch(svg+canvas,/\b(?:fetch|WebSocket|EventSource)\b/);
 assert.match(canvas,/if\(enabled&&visible\)raf=requestAnimationFrame/);
 assert.match(canvas,/cancelAnimationFrame/);
 assert.match(component,/useState\(false\),\[visible/);
 assert.match(component,/motion&&!reduceByChoice&&!paused/);
 assert.match(file('components/signal-room.css'),/prefers-reduced-motion:reduce/);
 assert.match(file('components/RmtPublicOperations.tsx'),/<SignalLattice step=\{6\} outcome="reject" preview\/>/);
});

const engine=buildSync({entryPoints:['lib/neural-core.ts'],bundle:true,format:'esm',write:false}).outputFiles[0].text;
const {sampleSimulation,createNeuralIngestor,effectMs}=await import('data:text/javascript;base64,'+Buffer.from(engine).toString('base64'));

test('deterministic auto simulation renders concurrent fixture-derived events through successive cycles',()=>{
 const events=Object.fromEntries(replayCases.map(id=>[id,buildReplay(id,'en').events]));
 const sample=sampleSimulation(events,9000);
 assert.equal(new Set(sample.frames.map(f=>f.fixture)).size,3);
 assert.equal(sample.recent.length,5);
 for(let time=8080;time<48_000;time+=137){
  const {frames}=sampleSimulation(events,time,false);
  assert.ok(frames.length>=2&&frames.length<=6);
  for(const frame of frames){
   assert.ok(events[frame.fixture].includes(frame.event));
   assert.ok(frame.age>=0&&frame.age<effectMs);
  }
 }
 assert.notEqual(sampleSimulation(events,9000).frames[0].key,sampleSimulation(events,21000).frames[0].key);
});

test('authorized traces are bounded, mode-separated, ordered per source and stripped of extra fields',()=>{
 const ingest=createNeuralIngestor('live-observation');
 const event={streamId:'trace',eventId:'evt',sequence:4,occurredAt:12,node:'decision',outcome:'reject',evidenceRefs:['public:rule'],wallet:'discard'};
 const batch={schemaVersion:1,mode:'live-observation',source:'lammb-scout',events:[event]};
 assert.deepEqual(ingest({...batch,mode:'historical-replay'}),[]);
 assert.deepEqual(ingest({...batch,events:Array(33).fill(event)}),[]);
 assert.deepEqual(ingest({...batch,events:[{...event,evidenceRefs:['secret markup<>']}]}),[]);
 assert.equal(ingest(batch)[0].wallet,undefined);
 assert.deepEqual(ingest(batch),[]);
 assert.deepEqual(ingest({...batch,events:[{...event,sequence:2}]}),[]);
 assert.equal(ingest({...batch,source:'market-agents'}).length,1);
 assert.equal(ingest({...batch,events:[{...event,streamId:'parallel'}]}).length,1);
});
