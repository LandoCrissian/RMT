import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:[bundle]}=await build({stdin:{contents:"export * from './lib/lammb-phase4';export {normalizeSpotEvidence} from './lib/server/lammb-market';export {confirmedAddressStats,reconcileTreasuryAddress} from './lib/server/lammb-btc';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {assessPhase4,phase4Funding,phase4Replay,phase4Week,normalizeSpotEvidence,confirmedAddressStats,reconcileTreasuryAddress}=await import('data:text/javascript;base64,'+Buffer.from(bundle.text).toString('base64'));
const H=3600000,week=Date.UTC(2026,10,23);
const row=(h,changes={})=>({hour:week+h*H,observed:week+h*H+45*60_000,usd_cents:10_000_000,bid:40000,bid_depth:1300,ask:40000,
 hashvalue:75000,pool_bps:250,market_bps:0,...changes});
const rows=(n)=>Array.from({length:n},(_,i)=>row(i));
test('funding nets 1% conversion and reserve from $20, not a 100,000 sat legacy bankroll',()=>{
 assert.equal(phase4Funding(10_000_000),19550);
 assert.equal(phase4Week(week-1),week-168*H);
 assert.equal(phase4Week(week),week);
 assert.equal(assessPhase4(row(0,{bid:60_000}),19550).reason,'risk-cap');
 assert.equal(assessPhase4(row(0,{bid_depth:999}),19550).reason,'insufficient-depth');
 assert.equal(assessPhase4(row(0,{hashvalue:42000}),19550).reason,'below-hurdle');
 assert.equal(assessPhase4(row(0),19550).reason,'candidate');
});
test('waits for two snapshots, reprices hourly, partially fills, releases unused reserve and compares equal BTC',()=>{
 const a=row(0),b=row(1);
 const before=phase4Replay([a],a.observed);
 assert.equal(before.position,null);
 assert.equal(phase4Replay([a,b],b.observed).position.reserved,10104);
 const r=rows(8);r[2]=row(2,{bid:40001});r[3]=row(3,{bid_depth:250});
 const result=phase4Replay(r,r.at(-1).observed);
 assert.equal(result.settled,1);assert.equal(result.position,null);
 assert.equal(result.spent,6439);
 assert.ok(result.received>result.spent);
 assert.equal(result.cash,result.funding+result.pnl);
 assert.equal(result.history.at(-1).deliveryPermille,637);
});
test('entirely unfilled orders return the reserve without claiming a win',()=>{
 const r=rows(8).map((x,i)=>i>=2?{...x,bid:40001}:x);
 const result=phase4Replay(r,r.at(-1).observed);
 assert.equal(result.history.at(-1).kind,'unfilled');assert.equal(result.settled,0);assert.equal(result.cash,result.funding);
});
test('gaps, stale prices, malformed evidence and week end fail closed',()=>{
 const a=row(0),b=row(1),d=row(3);
 const open=phase4Replay([a,b],b.observed+76*60_000);
 assert.equal(open.blocked,true);assert.equal(open.pnl,0);
 const gap=phase4Replay([a,b,d,row(4)],row(4).observed);
 assert.equal(gap.blocked,true);assert.equal(gap.settled,0);assert.equal(gap.cash+gap.position.reserved,gap.funding);
 const bad=phase4Replay([row(0,{usd_cents:0}),row(1)],row(0).observed);
 assert.equal(bad.funding,null);
 const late=phase4Replay([row(161),row(162)],row(162).observed);
 assert.equal(late.history.at(-1).kind,'weekly-cutoff');
 assert.equal(phase4Replay([row(0),row(1,{observed:row(1).observed-36*60_000})],row(1).observed).position,null);
});
test('matched and more expensive asks are excluded from depth, BTC currency unverified is rejected',()=>{
 const book={asks:[{price_sat:39e6,hr_available_ph:3,hr_matched_ph:2.5},{price_sat:40001000,hr_available_ph:1.5,hr_matched_ph:0.5},{price_sat:40002000,hr_available_ph:12,hr_matched_ph:0}]};
 const quote={data:{base:'BTC',currency:'USD',amount:'100000.02'}};
 assert.deepEqual(normalizeSpotEvidence(book,{best_bid_sat:40e6},quote,row(0)),{usdCents:10000002,bid:40001,bidDepth:1500});
 assert.equal(normalizeSpotEvidence(book,{best_bid_sat:40e6},{data:{...quote.data,base:'ETH'}},row(0)),null);
});
test('reconciliation accepts only matching confirmed totals for the configured address',async t=>{
 const address='bc1qct6e34u70aljdy6ju9h3u8g62ywgcwfks0mfyc';
 const response={address,chain_stats:{funded_txo_sum:20,spent_txo_sum:10,tx_count:2},mempool_stats:{funded_txo_sum:500}};
 assert.deepEqual(confirmedAddressStats(response,address),{confirmedSats:10,confirmedTransactions:2});
 assert.throws(()=>confirmedAddressStats(response,'wrong'));
 let second=20,failed=false;
 const fetch=t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(options.method,undefined);assert.equal(options.redirect,'manual');
  return failed?new Response('',{status:503}):Response.json({...response,chain_stats:{...response.chain_stats,funded_txo_sum:url.startsWith('https://blockstream.')?second:20}});
 });
 assert.equal((await reconcileTreasuryAddress(address)).status,'agreed');
 second=30;assert.deepEqual(await reconcileTreasuryAddress(address),{status:'disagreement'});
 failed=true;assert.deepEqual(await reconcileTreasuryAddress(address),{status:'unavailable'});
 assert.deepEqual(await reconcileTreasuryAddress('invalid'),{status:'not-configured'});assert.equal(fetch.mock.callCount(),6);
});
