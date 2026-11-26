import {test} from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';
const {outputFiles:[b]}=await build({stdin:{contents:"export * from './lib/lammb-nft-paper';export {parseFundedCandidate,bidFunded} from './lib/server/lammb-nft-paper';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {seedPaper,replayNftPaper,parseFundedCandidate,bidFunded}=await import('data:text/javascript;base64,'+Buffer.from(b.text).toString('base64'));
const t=Date.UTC(2026,11,1),status={status:'observed',count:1};
const q=(at,id='a',extra={})=>({id,at,slug:'wearers',block:123,liquidity:true,eligible:true,safe:true,gross:177,mint:33,entryGas:12,exitGas:18,deductions:14,royaltiesKnown:true,...extra});
const run=(s,at,quotes,fx=true)=>replayNftPaper(s,at,fx?{cents:200000,at}:null,quotes,[],status);
test('unknown evidence, old quotes or missing FX cannot create a fill',()=>{
 for(const evidence of [{liquidity:false},{eligible:false},{safe:false},{royaltiesKnown:false},{at:t-120001}]){
  const x=run(seedPaper(),t,[q(t,'a',evidence)]);assert.equal(x.cash,2000);assert.equal(x.inventory.length,0);
 }
 assert.equal(run(seedPaper(),t,[q(t)],false).inventory.length,0);
});
test('acquire, list, then settle only on a different funded observation; exact net accounting and reinvestment',()=>{
 const a=run(seedPaper(),t,[q(t)]);assert.equal(a.cash,1955);assert.equal(a.inventory.length,1);assert.equal(a.realized,0);
 assert.deepEqual(run(a,t,[q(t)]),a);
 const b=run(a,t+3600000,[q(t+3600000,'b')]);assert.equal(b.inventory[0].listed,true);
 const c=run(b,t+7200000,[q(t+7200000,'b')]);assert.equal(c.inventory.length,0);assert.equal(c.cash,2100);
 assert.equal(c.realized,100);assert.equal(c.totalGas,30);assert.equal(c.totalDeductions,14);
 const d=run(c,t+10800000,[q(t+10800000,'c')]);assert.equal(d.cash,2055);assert.equal(d.realized,100);
});
test('exposure limits and sustained or missing bid valuation halt new entries',()=>{
 const a=run(seedPaper(),t,[q(t,'a',{mint:201})]);assert.equal(a.inventory.length,0);
 const b=run(seedPaper(),t,[q(t,'a',{mint:188,gross:300})]);assert.equal(b.inventory.length,1);assert.equal(b.stopped,true);
});
test('an advertised, malformed or unfunded offer never counts as funded',()=>{
 assert.equal(parseFundedCandidate({price:{value:'1000000000000000000'}},'0x'+'1'.repeat(40),t),null);
 const q={gross:3n,counter:2n};
 const status=(...v)=>'0x'+v.map(n=>n.toString(16).padStart(64,'0')).join('');
 assert.equal(bidFunded(status(1,0,0,0),3n,3n,2n,q),true);
 for(const a of [[status(0,0,0,0),3n,3n,2n],[status(1,0,1,1),3n,3n,2n],[status(1,1,0,0),3n,3n,2n],[status(1,0,0,0),2n,3n,2n],[status(1,0,0,0),3n,2n,2n],[status(1,0,0,0),3n,3n,3n]])assert.equal(bidFunded(...a,q),false);
});
