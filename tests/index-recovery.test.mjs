import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['lib/server/index-recovery.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {behind,recoverIndex,recoveryMode}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const now=1800000000000;
test('dedicated catch-up requires recent, current phase and mint evidence',()=>{
 const lanes=['phases','mints','deployments'].map(id=>({id,at:now-1,state:id==='deployments'?'catching-up':'current',remaining:id==='deployments'?20000:0}));
 assert.equal(recoveryMode(lanes,now),'deployment-recovery');
 for(const patch of [{at:now+1},{at:now-900000},{remaining:null},{state:'unavailable'}])
  assert.equal(recoveryMode([{...lanes[0],...patch},...lanes.slice(1)],now),'all');
 assert.equal(recoveryMode(lanes.slice(1),now),'all');
 assert.equal(recoveryMode(lanes.slice(0,2),now),null);
 assert.equal(recoveryMode(undefined,now),null);
});
test('only recently measured positive backlogs trigger incremental RPC work',()=>{
 for(const [lag,at] of [[0,now],[16384,now],[null,now],[99999,null],[99999,now+1],[99999,now-21600000]])assert.equal(behind(lag,at,now),false);
 assert.equal(behind(16385,now-1000,now),true);
});
test('extra passes do no upstream work when uninitialized or on provider hold',async()=>{
 for(const market of [true,false]){
  const empty={get:async()=>null};
  assert.equal((await recoverIndex(empty,now,market)).status,'not-needed');
  const hold={get:async key=>{assert.match(key,/hold.json$/);return {json:async()=>({at:now-300000})};}};
  assert.equal((await recoverIndex(hold,now,market)).status,'cooldown');
 }
});
