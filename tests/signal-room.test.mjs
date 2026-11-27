import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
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
 assert.match(svg,/!preview&&pulse&&route/);
 assert.match(svg,/repeatCount="1"/);
 assert.doesNotMatch(svg,/repeatCount="indefinite"/);
 assert.match(svg,/data-replay-pulse="true"/);
 assert.match(svg,/outcome==='reject'\?'reject':outcome==='allow-paper'\?'pass'/);
 assert.match(file('components/signal-room.css'),/@media\(prefers-reduced-motion:reduce\)\{\.sig-excitation\{display:none\}\}/);
 assert.match(file('components/RmtPublicOperations.tsx'),/<SignalLattice step=\{6\} outcome="reject" preview\/>/);
});
