import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/lammb-phase41';export {phase4Funding} from './lib/lammb-phase4';export {marketReport,marketPublicOverview} from './lib/server/lammb-market';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {replayPortfolio,portfolioFunding,portfolioWindowStart,PORTFOLIOS,phase4Funding,comparePayoutRoutes,marketReport,marketPublicOverview}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const H=3_600_000,start=Date.UTC(2026,9,26);
const row=(i,overrides={})=>({hour:start+i*H,observed:start+i*H+H/4,usd_cents:10_000_000,bid:40000,bid_depth:5700,ask:40000,hashvalue:75000,pool_bps:250,market_bps:0,...overrides});
const data=(n)=>Array.from({length:n},(_,i)=>row(i));
const replay=(rows,index=0,days=7,now=rows.at(-1)?.observed??start)=>replayPortfolio(rows,now,days,PORTFOLIOS[index]);

test('portfolio funding is independent and $20 keeps original funding assumptions',()=>{
 assert.equal(portfolioFunding(20,10_000_000),phase4Funding(10_000_000));
 const r=data(8),x=PORTFOLIOS.map((_,i)=>replay(r,i));
 assert.deepEqual(x.map(p=>p.funding),[19_550,98_750,494_750]);
 assert.deepEqual(x.map(p=>p.quote.speed),[1000,2000,5000]);
 assert.ok(x[2].spent>x[1].spent&&x[1].spent>x[0].spent);
 assert.ok(x.every(p=>p.settled===1&&p.cash===p.funding+p.pnl&&p.settledEquity-p.funding===p.pnl));
 assert.deepEqual(x[0],replay(r));
});

test('7 and 30 days are separate windows. Do not count future or malformed pairs',()=>{
 const r=data(721);const now=r[719].observed;
 r[719]={...r[719],usd_cents:0};r[550]={...r[550],usd_cents:20_000_000};
 const week=replay(r,0,7,now),month=replay(r,0,30,now);
 assert.equal(portfolioWindowStart(7,now),r[552].hour);
 assert.deepEqual([week.expected,week.observed,month.expected,month.observed],[168,167,720,719]);
 assert.equal(week.anchor,r[552].observed);assert.equal(month.anchor,r[0].observed);
 assert.equal(week.checkedAt,r[718].observed);
 const none=replay([row(0,{bid:0}),row(1)],0,7,row(0).observed);
 assert.equal(none.funding,null);assert.equal(none.pnl,null);assert.equal(none.quote,null);
 assert.equal(replay([row(0)]).pnl,0);
});

test('price limit is bounded by edge, minimum budget, and size-specific depth',()=>{
 const r=row(0),q=replay([r]).quote;
 assert.ok(q.entryLimit<q.breakEven);assert.equal(q.reason,'candidate');
 assert.equal(replay([row(0,{bid:q.entryLimit+1})]).quote.reason,'cap');
 assert.equal(replay([row(0,{bid_depth:999})]).quote.reason,'depth');
 assert.equal(replay([row(0,{hashvalue:40_000})]).quote.reason,'hurdle');
 assert.equal(replay([row(0,{bid_depth:1500}),row(1),row(2)],1).positions,1);
 assert.equal(replay([row(0,{bid_depth:1500}),row(1)],1).positions,0);
});

test('six observed hours at the limit, no fills above it and no credit for missing depth',()=>{
 const full=replay(data(8));assert.equal(full.spent,9090);assert.ok(full.pnl>0);
 assert.equal(replay(data(7)).settled,0);
 const r=data(8);r[2]=row(2,{bid:39_000});r[3]=row(3,{bid:40_001});r[4]=row(4,{bid_depth:0});
 const partial=replay(r);assert.equal(partial.spent,6060);assert.equal(partial.settled,1);
 const none=replay(data(8).map((r,i)=>i<2?r:{...r,bid:40001}));
 assert.equal(none.unfilled,1);assert.equal(none.settled,0);assert.equal(none.pnl,0);
});

test('maximum realized drawdown stops a replay and evidence gaps freeze the reserve',()=>{
 const r=data(16);for(let i=2;i<8;i++)r[i]=row(i,{hashvalue:5_000,market_bps:2000});
 const loss=replay(r);assert.equal(loss.settled,1);assert.equal(loss.stopped,true);
 assert.equal(loss.drawdown,-loss.pnl);assert.ok(loss.drawdownBps>=1000);
 const gap=replay([row(0),row(1),row(3),row(4)]);
 assert.equal(gap.paused,true);assert.equal(gap.pnl,0);
 assert.equal(gap.cash+gap.reserved,gap.funding);
 const stale=replay([row(0),row(1)],0,7,row(1).observed+2*H);
 assert.equal(stale.paused,true);assert.equal(stale.quote,null);
});

test('payout thresholds, ties and unknown costs do not masquerade as free Lightning',()=>{
 assert.deepEqual(comparePayoutRoutes(19_999,null),{direct:null,lightning:null,result:'wait',lightningCostsUnknown:true,lightningMaxCostToBeat:null});
 assert.equal(comparePayoutRoutes(20_000,9_999).result,'lightning');
 assert.equal(comparePayoutRoutes(20_000,10_000).result,'onchain');
 assert.equal(comparePayoutRoutes(20_000,10_000).lightningMaxCostToBeat,9999);
 assert.equal(comparePayoutRoutes(499_999,0).direct,489999);
 assert.equal(comparePayoutRoutes(500_000,0).lightningMaxCostToBeat,null);
 assert.equal(comparePayoutRoutes(500_000,0).result,'onchain');
 assert.equal(comparePayoutRoutes(500_001,0).lightning,null);
 assert.equal(comparePayoutRoutes(500_000_000,1).direct,500_000_000);
 assert.equal(comparePayoutRoutes(500_000_001,null),null);
 assert.equal(comparePayoutRoutes(30_000,-1),null);
});

test('unpaired newer rows suppress current quotes and public data contains no portfolio replay',async()=>{
 const a=row(0),b=row(1),db={prepare(sql){return {bind(){return this;},run:async()=>({meta:{changes:0}}),first:async()=>a,
  all:async()=>({results:sql.includes('JOIN lammb_market_observations')?[a]:sql.includes('lammb_market_observations')?[a,b]:[]})};}};
 const out=await marketReport(db,{},false,b.observed);
 assert.ok(out.portfolios.every(w=>w.portfolios.every(p=>p.stale&&p.quote===null&&p.observed===1)));
 assert.equal(Object.hasOwn(out.phase4,'decisions'),false);
 const overview=await marketPublicOverview(db,b.observed);
 assert.equal(Object.hasOwn(overview,'portfolios'),false);
});
