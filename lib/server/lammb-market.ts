import {summarizeWeek,UTC_DAY} from '../lammb-phase3';
import {royaltySummary} from "./lammb-royalties";
import {PAPER_CYCLES,PAPER_HOUR,evaluatePaper,replayPaper,type MarketSample} from '../lammb-paper';
import {phase4Replay,phase4Week,type Phase4Evidence} from '../lammb-phase4';
import {PORTFOLIOS,WINDOWS,portfolioWindowStart,replayPortfolio} from '../lammb-phase41';
import {limitedBody,object} from './bounded-data';

const orderbook='https://hashpower.braiins.com/v1/spot/orderbook',stats='https://hashpower.braiins.com/v1/spot/stats';
const btcSpot='https://api.coinbase.com/v2/prices/BTC-USD/spot';
const mempool='https://mempool.space/api';
type Fees={pool:number;market:number};
export type MarketConfig={RMT_LAMMB_MARKET_FEE_BPS?:string;RMT_LAMMB_POOL_FEE_BPS?:string};
const number=(x:unknown)=>typeof x==='number'?x:NaN;
const safe=(x:unknown,min=0,max=1e15)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
function getFees(config:MarketConfig):Fees{
  // Conservative observation assumptions until owner records the spot fee for the actual account.
  const parse=(v:string|undefined,fallback:number)=>v&&/^\d{1,4}$/.test(v)&&Number(v)<=2000?Number(v):fallback;
  return {pool:parse(config.RMT_LAMMB_POOL_FEE_BPS,250),market:parse(config.RMT_LAMMB_MARKET_FEE_BPS,100)};
}
async function read(url:string){
  const response=await fetch(url,{headers:{accept:'application/json'},redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(6500)});
  if(!response.ok)throw Error('provider HTTP');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await limitedBody(response.body,240_000)));
}
export function normalizeMarket(book:unknown,data:unknown,reward:unknown,history:unknown,tip:unknown,fees:Fees,now:number):MarketSample{
  const spot=object(data),bookValue=object(book).asks,rewardRow=object(reward),difficulty=object(history).currentDifficulty;
  const top=object(Array.isArray(tip)?tip[0]:null);
  if(!Array.isArray(bookValue)||bookValue.length>150||spot.status!=='SPOT_INSTRUMENT_STATUS_ACTIVE'||
    !safe(spot.best_bid_sat,1,1e12)||!safe(difficulty,1e8,1e17)||!Number.isSafeInteger(top.height)||!safe(top.timestamp,1,4e9)||
    now/1000-number(top.timestamp)>10800||number(top.timestamp)-now/1000>120||
    !Number.isSafeInteger(rewardRow.startBlock)||!Number.isSafeInteger(rewardRow.endBlock)||
    number(rewardRow.endBlock)-number(rewardRow.startBlock)!==143||number(top.height)-number(rewardRow.endBlock)>8||
    number(rewardRow.endBlock)>number(top.height)+1||
    typeof rewardRow.totalFee!=='string'||!/^\d{1,14}$/.test(rewardRow.totalFee))throw Error('unverified market');
  const asks=bookValue.map(object).filter(a=>safe(a.price_sat,1,1e12)&&safe(a.hr_available_ph,0,1e6)&&safe(a.hr_matched_ph,0,1e6))
    .sort((a,b)=>number(a.price_sat)-number(b.price_sat));
  let available=0,ask=0;
  for(const a of asks){available+=Math.max(0,number(a.hr_available_ph)-number(a.hr_matched_ph));if(available>=1){ask=number(a.price_sat);break;}}
  const assumedPrice=Math.max(ask,number(spot.best_bid_sat)+1);
  const subsidy=Math.floor(5_000_000_000/2**Math.floor(number(top.height)/210000));
  const expected=Math.floor((subsidy+Number(rewardRow.totalFee)/144)*1e15*86400/(number(difficulty)*4294967296));
  if(!safe(expected,1,1e10))throw Error('unverified network reward');
  return {hour:Math.floor(now/PAPER_HOUR)*PAPER_HOUR,observed:now,ask:Math.ceil(assumedPrice/1000),hashvalue:expected,
    depth:Math.floor(available*1000),pool_bps:fees.pool,market_bps:fees.market};
}
export function normalizeSpotEvidence(book:unknown,stats:unknown,quote:unknown,market:MarketSample){
  const data=object(object(quote).data),value=object(book).asks;
  if(data.base!=='BTC'||data.currency!=='USD'||typeof data.amount!=='string'||!/^\d{4,8}(?:\.\d{1,12})?$/.test(data.amount)||!Array.isArray(value))return null;
  const usdCents=Math.round(Number(data.amount)*100);
  if(usdCents<100_000||usdCents>1_000_000_000)return null;
  const bids=object(stats).best_bid_sat;
  if(!safe(bids,1,1e12))return null;
  // The legacy quote prices depth for 1 PH/s. Phase 4 adds one displayed
  // sat/PH/day for priority, then counts only unmatched supply at that limit.
  const bid=Math.max(market.ask,Math.ceil(Number(bids)/1000))+1;
  const depth=value.map(object).reduce((n,a)=>n+(safe(a.price_sat,1,1e12)&&Number(a.price_sat)<=bid*1000&&
    safe(a.hr_available_ph,0,1e6)&&safe(a.hr_matched_ph,0,1e6)
    ?Math.max(0,Number(a.hr_available_ph)-Number(a.hr_matched_ph)):0),0);
  return {usdCents,bid,bidDepth:Math.min(1e9,Math.floor(depth*1000))};
}
async function spotReplay(db:D1Database,now:number){
  const {results}=await db.prepare(`SELECT m.*,e.usd_cents,e.bid,e.bid_depth FROM lammb_spot_evidence e
    JOIN lammb_market_observations m ON m.hour=e.hour AND m.observed=e.observed
    WHERE e.hour BETWEEN ? AND ? AND m.ask>0 ORDER BY e.hour LIMIT 168`)
    .bind(phase4Week(now),Math.floor(now/PAPER_HOUR)*PAPER_HOUR).all<Phase4Evidence>();
  return phase4Replay(results,now);
}
async function portfolioReports(db:D1Database,now:number,latestObserved:number|null){
  const {results}=await db.prepare(`SELECT m.*,e.usd_cents,e.bid,e.bid_depth FROM lammb_spot_evidence e
    JOIN lammb_market_observations m ON m.hour=e.hour AND m.observed=e.observed
    WHERE e.hour BETWEEN ? AND ? AND m.ask>0 ORDER BY e.hour LIMIT 720`)
    .bind(portfolioWindowStart(30,now),Math.floor(now/PAPER_HOUR)*PAPER_HOUR).all<Phase4Evidence>();
  return WINDOWS.map(days=>({days,portfolios:PORTFOLIOS.map(profile=>{
    const report=replayPortfolio(results,now,days,profile);
    return report.checkedAt===latestObserved?report:{...report,stale:true,quote:null};
  })}));
}
export async function persistClosedWeek(db:D1Database,now=Date.now()){
  const day=Math.floor(now/UTC_DAY)*UTC_DAY;
  if(await db.prepare('SELECT day FROM lammb_weekly_reports WHERE day=?').bind(day).first())return;
  const rows=await db.prepare('SELECT * FROM lammb_market_observations WHERE hour>=? AND hour<? AND ask>0 ORDER BY hour')
    .bind(day-PAPER_HOUR*PAPER_CYCLES,day).all<MarketSample>();
  const report=summarizeWeek(rows.results,day);
  if(!report.hours)return;
  await db.prepare('INSERT INTO lammb_weekly_reports(day,saved,report) VALUES(?,?,?) ON CONFLICT(day) DO NOTHING')
    .bind(day,now,JSON.stringify(report)).run();
}
async function archiveWeek(db:D1Database,now:number){
  // A transient archive error must not roll back a verified market observation.
  try{await persistClosedWeek(db,now);}catch{console.warn('LAMMB closed-window archive unavailable; retry on next collect');}
}
export async function observeMarket(db:D1Database,config:MarketConfig,now=Date.now()){
  const hour=Math.floor(now/PAPER_HOUR)*PAPER_HOUR;
  // A zero ask is a reserved collection attempt, not a market observation.
  const lock=await db.prepare(`INSERT INTO lammb_market_observations(hour,observed,ask,hashvalue,depth,pool_bps,market_bps)
    VALUES(?,?,0,0,0,0,0) ON CONFLICT(hour) DO UPDATE SET observed=excluded.observed
    WHERE ask=0 AND observed<=?`).bind(hour,now,now-120_000).run();
  if(lock.meta.changes!==1){
    const row=await db.prepare('SELECT ask FROM lammb_market_observations WHERE hour=?').bind(hour).first<{ask:number}>();
    if(row?.ask){await archiveWeek(db,now);return 'present';}
    return 'throttled';
  }
  try{
    const data=await Promise.all([read(orderbook),read(stats),read(mempool+'/v1/mining/reward-stats/144'),
      read(mempool+'/v1/mining/hashrate/1w'),read(mempool+'/blocks'),read(btcSpot).catch(()=>null)]);
    const r=normalizeMarket(data[0],data[1],data[2],data[3],data[4],getFees(config),now);
    const spot=normalizeSpotEvidence(data[0],data[1],data[5],r);
    const result=await db.batch([
      db.prepare('DELETE FROM lammb_market_observations WHERE hour<?').bind(hour-30*24*PAPER_HOUR),
      db.prepare(`UPDATE lammb_market_observations SET ask=?,hashvalue=?,depth=?,pool_bps=?,market_bps=?
        WHERE hour=? AND observed=? AND ask=0`).bind(r.ask,r.hashvalue,r.depth,r.pool_bps,r.market_bps,r.hour,r.observed),
      db.prepare('DELETE FROM lammb_spot_evidence WHERE hour<?').bind(hour-30*24*PAPER_HOUR),
      ...(spot?[db.prepare(`INSERT INTO lammb_spot_evidence(hour,observed,usd_cents,bid,bid_depth)
        SELECT hour,observed,?,?,? FROM lammb_market_observations WHERE hour=? AND observed=? AND ask>0
        ON CONFLICT(hour) DO NOTHING`).bind(spot.usdCents,spot.bid,spot.bidDepth,r.hour,r.observed)]:[]),
    ]);
    if(result[1].meta.changes===1){await archiveWeek(db,now);return 'recorded';}
    return 'throttled';
  }catch{return 'unavailable';}
}
export async function marketReport(db:D1Database,config:MarketConfig,extended:boolean,now=Date.now()){
  const observation=await observeMarket(db,config,now);
  const {results}=await db.prepare('SELECT * FROM lammb_market_observations WHERE hour>=? AND ask>0 ORDER BY hour')
    .bind(Math.floor(now/PAPER_HOUR)*PAPER_HOUR-(PAPER_CYCLES-1)*PAPER_HOUR).all<MarketSample>();
  const last=results.at(-1)??null;
  const {decisions,...paper}=replayPaper(results);
  const [simulation,portfolios]=await Promise.all([spotReplay(db,now).catch(()=>null),portfolioReports(db,now,last?.observed??null).catch(()=>null)]);
  const phase4=simulation?{start:simulation.start,funding:simulation.funding,cash:simulation.cash,
    reserved:simulation.position?.reserved??0,blocked:simulation.blocked,pnl:simulation.pnl,spent:simulation.spent,received:simulation.received,
    settled:simulation.settled,losses:simulation.losses,qualified:simulation.qualified,review:simulation.review,
    ...(extended?{decisions:simulation.history}:{})}:null;
  return {observation,phase4,portfolios,sample:last,stale:!last||now-last.observed>PAPER_HOUR+5*60_000,
    verdict:last?evaluatePaper(last):null,paper, ...(extended?{decisions}:{} )};
}

/** Public market and verified aggregate receipts only. No collection trigger,
 * wallet addresses, Treasury balances, replay, decisions or pool credentials. */
export async function marketPublicOverview(db:D1Database,now=Date.now()){
  const current=Math.floor(now/PAPER_HOUR)*PAPER_HOUR;
  const [market,royalties,archive,spot]=await Promise.allSettled([
    db.prepare('SELECT hour,observed,ask,hashvalue,depth,pool_bps,market_bps FROM lammb_market_observations WHERE hour BETWEEN ? AND ? AND ask>0 ORDER BY hour')
      .bind(current-(PAPER_CYCLES-1)*PAPER_HOUR,current).all<MarketSample>(),
    royaltySummary(db),
    db.prepare('SELECT day,saved,report FROM lammb_weekly_reports WHERE day<=? ORDER BY day DESC LIMIT 7').bind(current).all<{day:number;saved:number;report:string}>(),
    spotReplay(db,now),
  ]);
  const rows=market.status==='fulfilled'?market.value.results:[];
  const sample=rows.at(-1)??null;
  return {
    phase4:spot.status==='fulfilled'?{stale:spot.value.stale||spot.value.latest?.observed!==sample?.observed,
      latest:spot.value.latest,rows:spot.value.rows,funding:spot.value.funding,review:spot.value.review}:null,
    sample,
    marketAvailable:market.status==='fulfilled',
    stale:!sample||now-sample.observed>PAPER_HOUR+5*60_000,
    verdict:sample?evaluatePaper(sample):null,
    history:rows.map(({hour,ask,hashvalue})=>({hour,ask,hashvalue})),
    sevenDay:summarizeWeek(rows,current+PAPER_HOUR),
    closedWeeks:archive.status==='fulfilled'?archive.value.results.flatMap(row=>{
      try{return [{saved:row.saved,window:JSON.parse(row.report) as ReturnType<typeof summarizeWeek>}];}catch{return [];}
    }):[],
    treasury:royalties.status==='fulfilled'?{totals:royalties.value.totals,count:royalties.value.count}:null,
  };
}
