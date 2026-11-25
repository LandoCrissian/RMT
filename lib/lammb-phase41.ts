import {PAPER_HOUR as HOUR} from './lammb-paper';
import {PHASE4,type Phase4Evidence} from './lammb-phase4';

export const PORTFOLIOS = [{usd:20,cap:1000},{usd:100,cap:2000},{usd:500,cap:5000}] as const;
export const WINDOWS = [7,30] as const;
export type Portfolio=typeof PORTFOLIOS[number];
export type WindowDays=typeof WINDOWS[number];
const basis=10_000, lossStop=1000;
const priceCeiling=1_000_000_000;
const hourSlot=(t:number)=>Math.floor(t/HOUR)*HOUR;
export const portfolioWindowStart=(days:WindowDays,now:number)=>hourSlot(now)-(days*24-1)*HOUR;
const valid=(r:Phase4Evidence)=>[r.hour,r.observed,r.usd_cents,r.bid,r.bid_depth,r.hashvalue,r.pool_bps,r.market_bps].every(Number.isSafeInteger)&&
 r.hour===hourSlot(r.observed)&&r.usd_cents>=100_000&&r.usd_cents<=1_000_000_000&&r.bid>0&&r.bid<=priceCeiling&&
 r.bid_depth>=0&&r.bid_depth<=1e9&&r.hashvalue>0&&r.hashvalue<=1e10&&r.pool_bps>=0&&r.pool_bps<=2000&&r.market_bps>=0&&r.market_bps<=2000;
const charge=(r:Phase4Evidence,rate:number,price=r.bid)=>
 Math.ceil(price*rate/1000/24*(1+Math.max(r.market_bps,PHASE4.marketReserveBps)/basis));
const yieldSats=(r:Phase4Evidence,rate:number,stress=false)=>
 Math.floor(r.hashvalue*rate/1000/24*(1-r.pool_bps/basis)*(stress?PHASE4.downsideBps/basis:1));
const delivered=(q:number)=>Math.floor(q*PHASE4.deliveryBps/basis);
const payoutNet=(gross:number)=>Math.max(0,gross-PHASE4.exitReserve);
export const portfolioFunding=(usd:number,usdCents:number)=>
 Math.max(0,Math.floor(usd*100*100_000_000/usdCents*(1-PHASE4.conversionBps/basis))-PHASE4.fundingReserve);
function highestPrice(pass:(n:number)=>boolean){
 let lo=0,hi=priceCeiling;
 while(lo<hi){const m=Math.ceil((lo+hi)/2);if(pass(m))lo=m;else hi=m-1;}
 return lo||null;
}
function plan(r:Phase4Evidence,p:Portfolio,capital:number){
 const speed=Math.min(p.cap,Math.floor(r.bid_depth/1000)*1000);
 if(speed<1000)return {reason:'depth' as const,speed:0,reserve:0,edge:null,breakEven:null,entryLimit:null};
 const cap=Math.floor(capital*PHASE4.maxAllocationBps/basis),rate=delivered(speed);
 const stressed=payoutNet(PHASE4.hours*yieldSats(r,rate,true));
 const spent=(price:number)=>PHASE4.hours*charge(r,rate,price);
 const reserveFor=(price:number)=>Math.max(PHASE4.minimum,PHASE4.hours*charge(r,speed,price));
 const breakEven=highestPrice(price=>spent(price)<=stressed);
 const entryLimit=highestPrice(price=>reserveFor(price)<=cap&&spent(price)+Math.ceil(spent(price)*PHASE4.hurdleBps/basis)<=stressed);
 const reserve=reserveFor(r.bid),edge=stressed-spent(r.bid);
 const reason=reserve>cap?'cap':!entryLimit||r.bid>entryLimit?'hurdle':'candidate';
 return {reason,speed,reserve,edge,breakEven,entryLimit};
}
type Pending={limit:number;speed:number;reserve:number;spent:number;gross:number;hours:number;poolBps:number;marketBps:number};
function affordability(r:Phase4Evidence,p:Pending,price:number){
 const maxRate=delivered(Math.min(p.speed,r.bid_depth));const remaining=p.reserve-p.spent;
 if(r.bid>p.limit||remaining<=0||maxRate<=0)return 0;
 // Binary search against the same unfavorable rounding used at settlement.
 let lo=0,hi=maxRate;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(charge(r,mid,price)<=remaining)lo=mid;else hi=mid-1;}
 return lo;
}

export function replayPortfolio(input:readonly Phase4Evidence[],now:number,days:WindowDays,profile:Portfolio){
 const first=portfolioWindowStart(days,now), expected=days*24;
 const rows=[...new Map(input.filter(r=>valid(r)&&r.hour>=first&&r.observed<=now).map(r=>[r.hour,r])).values()].sort((a,b)=>a.hour-b.hour);
 const funding=rows[0]?portfolioFunding(profile.usd,rows[0].usd_cents):null;
 let cash=funding??0,peak=cash,drawdown=0,drawdownBps=0,positions=0,settled=0,losses=0,unfilled=0,paused=false,stopped=false,streak=0,streakSpeed=0,spent=0,netReturn=0,grossPool=0;
 let previous:Phase4Evidence|undefined,pending:Pending|null=null;
 for(const r of rows){
  const elapsed=previous?r.observed-previous.observed:0;
  const adjacent=!!previous&&r.hour===previous.hour+HOUR&&elapsed>=45*60_000&&elapsed<=PHASE4.freshMs;
  previous=r;
  if(paused||stopped)continue;
  if(!adjacent)streak=0;
  if(pending){
   if(!adjacent){paused=true;continue;}
   // An apparent price improvement does not prove a better fill. Model the
   // opening limit as paid and bound delivery by observed supply and budget.
   const accrued={...r,pool_bps:Math.max(r.pool_bps,pending.poolBps),market_bps:Math.max(r.market_bps,pending.marketBps)};
   const rate=affordability(accrued,pending,pending.limit);
   pending.spent+=charge(accrued,rate,pending.limit);
   pending.gross+=yieldSats(accrued,rate,true);
   if(++pending.hours===PHASE4.hours){
    const net=payoutNet(pending.gross),pnl=net-pending.spent;
    cash+=pending.reserve+pnl;spent+=pending.spent;netReturn+=net;grossPool+=pending.gross;
    if(pending.spent){settled++;if(pnl<0)losses++;}else unfilled++;
    pending=null;
    peak=Math.max(peak,cash);drawdown=Math.max(drawdown,peak-cash);
    const decline=peak?Math.ceil((peak-cash)*basis/peak):0;
    drawdownBps=Math.max(drawdownBps,decline);if(decline>=lossStop)stopped=true;
   }
   continue;
  }
  const fit=plan(r,profile,Math.min(cash,funding??0));
  if(fit.reason!=='candidate'){streak=0;continue;}
  if(streakSpeed!==fit.speed){streakSpeed=fit.speed;streak=0;}
  if(++streak<2)continue;
  streak=0;positions++;cash-=fit.reserve;
  pending={limit:r.bid,speed:fit.speed,reserve:fit.reserve,spent:0,gross:0,hours:0,poolBps:r.pool_bps,marketBps:r.market_bps};
 }
 const stale=!previous||now-previous.observed>PHASE4.freshMs;
 if(pending&&stale)paused=true;
 const pnl=netReturn-spent;
 return {usd:profile.usd,maxMilliPh:profile.cap,days,first,expected,observed:rows.length,anchor:rows[0]?.observed??null,
  checkedAt:previous?.observed??null,stale,funding,cash,reserved:pending?.reserve??0,
  settledEquity:funding===null?null:funding+pnl,pnl:funding===null?null:pnl,spent,netReturn,grossPool,positions,settled,losses,unfilled,
  drawdown:funding===null?null:drawdown,drawdownBps:funding===null?null:drawdownBps,paused,stopped,
  quote:previous&&!stale?{observed:previous.observed,bid:previous.bid,...plan(previous,profile,Math.min(cash,funding??0))}:null};
}

export const PAYOUT={onchainMin:20_000,onchainMax:500_000_000,freeAt:500_000,onchainSmallFee:10_000,lightningMax:500_000} as const;
/** Single payment from the pool to the on-chain treasury, including any
 * assumed off-pool costs. Unknown Lightning costs never mean zero. */
export function comparePayoutRoutes(amount:number,lightningCost:number|null){
 if(!Number.isSafeInteger(amount)||amount<1||amount>PAYOUT.onchainMax||
   (lightningCost!==null&&(!Number.isSafeInteger(lightningCost)||lightningCost<0||lightningCost>PAYOUT.onchainMax)))return null;
 const direct=amount>=PAYOUT.onchainMin?amount-(amount<PAYOUT.freeAt?PAYOUT.onchainSmallFee:0):null;
 const lightning=amount<=PAYOUT.lightningMax&&lightningCost!==null&&lightningCost<amount?amount-lightningCost:null;
 const result=lightning===null?(direct===null?'wait':'onchain'):direct===null||lightning>direct?'lightning':'onchain';
 return {direct,lightning,result,lightningCostsUnknown:lightningCost===null&&amount<=PAYOUT.lightningMax,
  lightningMaxCostToBeat:direct!==null&&amount<=PAYOUT.lightningMax?(direct<amount?amount-direct-1:null):null};
}
