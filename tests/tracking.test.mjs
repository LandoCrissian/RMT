import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import fs from 'node:fs';
const out=await build({stdin:{contents:"export * from './lib/tracking';export {pageSize} from './lib/discovery-paths';export {pinned} from './lib/nft-discovery';",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'esm'});
const {pageSize,advance,configure,verified,loadLedger,pinned}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
// Two actual 4663 transactions, isolated from overlapping windows for the regression suite only.
const address='0x4857db576ee0e45f10525ec59527bfd10beec60b';
const target={id:'chain-4663-'+address.slice(2),address,name:address,directory:false};
const x={contract:address,tx:'0x9a14669629473987c6772798f5ed7ae3f80b063afcedabf30717d9975fc7b6b5',block:136195739,kind:'transfer'};
const y={contract:address,tx:'0x61da2cb9cfd810f5146e117e766b418325b32424f4cc06c3f48fa2bf82e2f73d',block:136199252,kind:'transfer'};
const a={chainId:4663,from:136191653,through:136195748,start:1797064090000,at:1797064503000,checked:1797065584609,evidence:[x],rows:[{contract:address,tx:x.tx,mints:0,transfers:1,last:x.block,recipients:1,transactions:1}]};
const b={chainId:4663,from:136195157,through:136199252,start:1797064444000,at:1797064890000,checked:1797065772883,evidence:[y,x],rows:[{contract:address,tx:y.tx,mints:0,transfers:2,last:y.block,recipients:1,transactions:2}]};
const input=window=>({window,now:window.checked,live:{},quotes:{}});
const start=configure(loadLedger(null),target,['transfer'],5,input(a));
test('no historical notices on first or repeated observations',()=>{
 assert.equal(start.inbox.length,0);
 const pending=configure(loadLedger(null),target,['transfer'],5,{...input(a),window:null});
 assert.equal(advance(pending,input(b)).inbox.length,0);
 assert.equal(advance(start,input(a)).inbox.length,0);
});
test('overlap is excluded and persisted cursors never move backwards',()=>{
 const next=advance(start,input(b));
 assert.equal(next.inbox.length,1);
 assert.deepEqual([next.inbox[0].kind,next.inbox[0].count,next.inbox[0].tx],['transfer',1,y.tx]);
 const saved=loadLedger(JSON.stringify(next));
 assert.deepEqual(advance(saved,input(b)),saved);
 assert.deepEqual(advance(saved,{...input(a),now:b.checked}),saved);
});
test('disabled categories stay silent and gaps are recorded',()=>{
 const state=configure(loadLedger(null),target,['mint'],5,input(a));
 state.rules[0].through=b.from-2;
 const next=advance(state,input(b));
 assert.equal(next.inbox.length,0);
 assert.equal(next.rules[0].gap,b.from);
});
test('rejects stale, future, foreign, incomplete, invalid and duplicate transfer evidence',()=>{
 for(const corrupt of [{checked:b.checked-600001},{checked:b.checked+1},{chainId:46630},{evidence:[x]},{evidence:[x,y,y]},{evidence:undefined},{evidence:[x,{...y,block:b.through+1}]}]){
  assert.equal(verified({...b,...corrupt},b.checked),false);
  assert.deepEqual(advance(start,{...input(b),window:{...b,...corrupt}}),start);
 }
});
test('floor alerts require two distinct fresh observations meeting the selected threshold',()=>{
 const project={id:'lammbs',name:'LAMMBs',links:[],tagline:'',description:''};
 const p={id:project.id,name:project.name,directory:true,address:pinned.get(project.id).contract};
 const quote=(wei,time)=>({live:{catalog:[project]},now:time,at:time,window:null,quotes:{[p.id]:{wei,observedAt:time,expiresAt:time+300000}}});
 const initial=configure(loadLedger(null),p,['floor'],5,quote('100',a.checked));
 assert.equal(advance(initial,quote('96',a.checked+1)).inbox.length,0);
 assert.equal(advance(initial,quote('94',a.checked)).inbox.length,0);
 assert.equal(advance(initial,quote('95',a.checked+300000)).inbox.length,0);
 assert.equal(advance(initial,quote('95',a.checked+1)).inbox.length,1);
});
test('corrupted local data cannot supply an explorer URL',()=>{
 const next=advance(start,input(b));next.inbox[0].tx='invalid';
 assert.throws(()=>loadLedger(JSON.stringify(next)));
});
test('alert pagination adapts to short phones and wider screens',()=>{
 assert.equal(pageSize(320,568,'notices'),1);
 assert.equal(pageSize(390,844,'notices'),2);
 assert.equal(pageSize(390,844,'tracking'),5);
 assert.equal(pageSize(1200,900,'notices'),4);
});
