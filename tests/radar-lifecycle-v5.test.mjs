import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({entryPoints:['lib/server/radar-lifecycle.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {observedLifecycle,mergeLifecycle}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const at=1795720635855;
const contract='0x'+'a'.repeat(40);
const phase={id:'on-chain',kind:'public',start:at-100,end:at+1000,wei:'0',currency:'0x'+'0'.repeat(40),limit:1};
const row={projectId:'chain-4663-'+contract.slice(2),drop:{contract,name:'QA',chainIdentityBlock:50,discoveryBlock:40,marketplaceSlug:'test',phases:[phase],mintActivity:{from:35,through:50,count:2}}};
const m={contract,slug:'test',at,active:'market',remaining:10,phases:[{...phase,id:'market'}]};
test('lifecycle never infers open or sold out from chain time or mint count',()=>{
 const events=observedLifecycle([row],at);
 assert.deepEqual(events.map(x=>x.kind),['schedule','mint-observed']);
 assert.ok(events.every(x=>x.href.startsWith('https://robinhoodchain.blockscout.com/block/')));
 assert.deepEqual(observedLifecycle([{...row,drop:{...row.drop,chainIdentityBlock:undefined}}],at),[]);
 assert.deepEqual(mergeLifecycle(events,observedLifecycle([row],at+1000)),[...events].reverse());
});
test('open or exhausted labels need exact marketplace evidence rather than a guessed slug or date',()=>{
 assert.ok(observedLifecycle([row],at,[m]).some(x=>x.kind==='mint-open'));
 assert.ok(observedLifecycle([row],at,[{...m,remaining:0}]).some(x=>x.kind==='mint-exhausted'));
 for(const altered of [{...m,at:at-101},{...m,contract:'0x'+'b'.repeat(40)},{...m,slug:'wrong'},{...m,phases:[{...phase,id:'market',limit:2}]}]){
  assert.equal(observedLifecycle([row],at,[altered]).some(x=>x.kind==='mint-open'),false);
 }
});
