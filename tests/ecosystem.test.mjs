import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['lib/ecosystem.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {publicMarkets,rankMarkets,completion,finalizedHistory}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const now=1800000000000,quote=(wei)=>({wei:String(wei),observedAt:now-1200,expiresAt:now+1500});
test('market joins only the public directory, excludes expired data and distinguishes absent bids',()=>{
 const projects=['A','B','C','D'].map(id=>({id,name:id,slug:id,cover:''}));
 const rows=publicMarkets(projects,{A:quote(120),B:quote(210),hidden:quote(10),D:{...quote(200),expiresAt:now}},
 {B:{...quote(60),kind:'offer'},C:{...quote(1),kind:'none'}},[{projectId:'hidden',sales:100},{projectId:'B',sales:12}],now);
 assert.deepEqual(rows.map(r=>r.id),['A','B','C']);
 assert.equal(rows[0].offer,undefined);assert.equal(rows[2].offer.kind,'none');
 for(const key of ['sales','ratio','offer'])assert.equal(rankMarkets(rows,key,'')[0].id,'B');
 assert.equal(rankMarkets(rows,'floor','')[0].id,'A');
 assert.equal(rankMarkets(rows,'floor','b')[0].id,'B');
});
test('coverage never rounds partial indexing to 100 percent or substitutes zero for an unknown gap',()=>{
 assert.equal(completion({through:10000000,remaining:1},10),99.9);
 assert.equal(completion({through:10000000,remaining:null},10),null);
 assert.equal(completion({through:10000000,remaining:0},10),100);
 assert.equal(completion({through:1010,remaining:1000},10),50);
});
test('hourly network samples reflect finality instead of scanner speed, using only successful observations',()=>{
 const run=(at,through,remaining,status='advanced')=>({at,lanes:{mints:{through,remaining,status}}});
 assert.deepEqual(finalizedHistory([run(now,9,100,'unavailable'),run(now-10,7,5),run(now-20,6,4),run(now-3700000,4,3),run(now-90000000,1,1)],now),[{at:now-3700000,block:7},{at:now-10,block:12}]);
});
