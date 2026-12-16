import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
const built=buildSync({stdin:{contents:"export * from './lib/scout-predict'; export {receiptDeployer} from './lib/server/scout-deployers'; export {scoutFocus} from './lib/scout-feed';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const u=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const H=3600000,now=1797400000000,addr='0x'+'a'.repeat(40),tx='0x'+'c'.repeat(64),hash='0x'+'b'.repeat(64);
const report=(at,holders,liquidity=2000)=>({status:'ok',checked:at,items:[{name:'Example',key:'token-'+addr,contract:addr,kind:'token',at:now-H,sample:{at,holders,liquidity},first:{at:now-H,holders:10,liquidity:5000}}]});
test('requires two real observations; freezes targets and resolves exact future horizons',()=>{
 let state=u.advance(u.empty(),report(now,100),now);
 assert.equal(state.forecasts.length,0);
 state=u.advance(state,report(now+600000,110),now+600000);const f=state.forecasts[0];
 assert.equal(f.target,121);assert.equal(f.outcomes[0].p,1);
 assert.equal(f.outcomes[0].model,'rule');
 state=u.advance(state,report(f.issued+H-1,200),f.issued+H-1);
 assert.equal(state.forecasts[0].outcomes[0].actual,undefined);
 state=u.advance(state,report(f.issued+H+600000,121),f.issued+H+600000);
 assert.equal(state.forecasts[0].outcomes[0].actual,true);
 assert.equal(u.score(state.forecasts)[0].correct,1);
 for(const h of [6,24,72]){
  state=u.advance(state,report(f.issued+h*H,100),f.issued+h*H);
 }
 const original=state.forecasts.find(x=>x.issued===f.issued);
 assert.deepEqual(original.outcomes.map(x=>x.actual),[true,false,false,false]);
 assert.equal(original.target,121);
});
test('expired or absent sample is missing, not a negative result; stale feed cannot issue forecast',()=>{
 let state=u.advance(u.empty(),report(now,10),now);
 state=u.advance(state,report(now+600000,12),now+600000);const f=state.forecasts[0];
 state=u.advance(state,{status:'unavailable',checked:0,items:[]},f.issued+2*H);
 assert.equal(state.forecasts[0].outcomes[0].missing,true);
 state=u.advance(state,report(f.issued+2*H,100),f.issued+2*H);
 assert.equal(state.forecasts[0].outcomes[0].actual,undefined);
 assert.equal(u.score(state.forecasts)[0].resolved,0);
});
test('learning uses prior resolved cohort only and stores probability before outcome',()=>{
 const f={contract:'0x'+'d'.repeat(40),name:'Other',issued:now-3*H,start:{at:now-3*H,holders:10,liquidity:2000},target:15,trend:'rising',outcomes:[{h:1,p:1,n:0,model:'rule',actual:true,observed:{at:now-2*H,holders:15,liquidity:2000}}]};
 const base={...u.empty(),samples:{[addr]:{at:now-600000,holders:10,liquidity:2000}},forecasts:Array.from({length:20},(_,i)=>({...f,issued:f.issued-i*H}))};
 const state=u.advance(base,report(now,12),now);
 assert.equal(state.forecasts[0].outcomes[0].model,'learned');
 assert.equal(state.forecasts[0].outcomes[0].p,21/22);
 assert.equal(state.forecasts[0].outcomes[1].model,'rule');
});
test('momentum compares actual values and highlights declines without a safety score',()=>{
 const r=u.movement(report(now,20,2000),now)[0];
 assert.equal(r.holders,10);assert.equal(r.liquidity,-3000);assert.equal(r.drop,true);
 assert.deepEqual(u.movement(report(now,20),now+H),[]);
});
test('direct creator requires successful matching receipt with exact address and block',()=>{
 const e={kind:'deployment',source:'direct-receipt',contract:addr,block:10,tx,blockHash:hash};
 const r={transactionHash:tx,blockHash:hash,blockNumber:'0xa',status:'0x1',to:null,contractAddress:addr,from:'0x'+'d'.repeat(40)};
 assert.equal(u.receiptDeployer(e,r,now).sender,r.from);
 assert.equal(u.receiptDeployer(e,{...r,status:'0x0'},now),undefined);
 assert.equal(u.receiptDeployer(e,{...r,contractAddress:r.from},now),undefined);
 assert.equal(u.receiptDeployer(e,{...r,blockHash:tx},now),undefined);
});
test('early discovery excludes projects with observed mints',()=>{
 const a={group:'nfts',at:now,steps:[{kind:'discovered',at:now-100}]};
 const b={...a,steps:[...a.steps,{kind:'mint-observed',at:now}]};
 assert.equal(u.scoutFocus([a,b],'early').length,1);
});
