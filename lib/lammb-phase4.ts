import {PAPER_HOUR as HOUR,type MarketSample} from './lammb-paper';

export const PHASE4={usd:20,conversionBps:100,fundingReserve:250,exitReserve:250,
 minimum:10_000,maxAllocationBps:6500,marketReserveBps:100,
 deliveryBps:9000,downsideBps:9000,hurdleBps:500,hours:6,freshMs:75*60_000} as const;
type Evidence=MarketSample&{usd_cents:number;bid:number;bid_depth:number};
export type Phase4Evidence=Evidence;
const WEEK=168*HOUR;
// Monday 00:00 UTC, independent of the server's timezone.
export const phase4Week=(now:number)=>Math.floor((now+72*HOUR)/WEEK)*WEEK-72*HOUR;
const at=(now:number)=>Math.floor(now/HOUR)*HOUR;
const ints=(...values:number[])=>values.every(Number.isSafeInteger);
const valid=(r:Evidence)=>ints(r.hour,r.observed,r.usd_cents,r.bid,r.bid_depth,r.hashvalue,r.pool_bps,r.market_bps)&&
 r.hour===at(r.observed)&&r.usd_cents>=100_000&&r.usd_cents<=1_000_000_000&&r.bid>0&&r.bid<=1e9&&
 r.bid_depth>=0&&r.bid_depth<=1e9&&r.hashvalue>0&&r.hashvalue<=1e10&&r.pool_bps>=0&&r.pool_bps<=2000&&r.market_bps>=0&&r.market_bps<=2000;
const cost=(r:Evidence,rate:number)=>Math.ceil(r.bid*rate/1000/24*(1+Math.max(r.market_bps,PHASE4.marketReserveBps)/10000));
const yieldSats=(r:Evidence,rate:number,stress=false)=>Math.floor(r.hashvalue*rate/1000/24*(1-r.pool_bps/10000)*(stress?PHASE4.downsideBps/10000:1));
const delivered=(r:Evidence)=>Math.floor(Math.min(r.bid_depth,1000)*PHASE4.deliveryBps/10000);
export function phase4Funding(usdCents:number){
 return Math.max(0,Math.floor(PHASE4.usd*100*100_000_000/usdCents*(1-PHASE4.conversionBps/10000))-PHASE4.fundingReserve);
}
export function assessPhase4(r:Evidence,capital:number){
 const rate=delivered(r),expectedSpent=PHASE4.hours*cost(r,rate);
 // The venue minimum applies to bid budget, not delivered spend. Reserve full speed,
 // then release unused simulated budget on settlement.
 const budget=Math.max(PHASE4.minimum,PHASE4.hours*cost(r,1000));
 const stressedReturn=Math.max(0,PHASE4.hours*yieldSats(r,rate,true)-PHASE4.exitReserve);
 const upside=stressedReturn-expectedSpent;
 const reason=r.bid_depth<1000?'insufficient-depth':budget>Math.floor(capital*PHASE4.maxAllocationBps/10000)?'risk-cap':
   upside<Math.ceil(expectedSpent*PHASE4.hurdleBps/10000)?'below-hurdle':'candidate';
 return {reason,budget,expectedSpent,stressedReturn,upside};
}
type Ticket={opened:number;seen:number;limit:number;reserved:number;spent:number;reward:number;delivery:number;steps:number};
type Decision={hour:number;kind:string;spent?:number;received?:number;delta?:number;deliveryPermille?:number};
export function phase4Replay(input:Evidence[],now:number){
 const start=phase4Week(now);
 const rows=[...new Map(input.filter(r=>valid(r)&&r.hour>=start&&r.observed<=now).map(r=>[r.hour,r])).values()].sort((a,b)=>a.hour-b.hour);
 const funding=rows.length?phase4Funding(rows[0].usd_cents):null;
 let cash=funding??0,position:Ticket|null=null,blocked=false,settled=0,pnl=0,spent=0,received=0,qualified=0,losses=0,streak=0;
 const history:Decision[]=[];
 let newest:Evidence|undefined;
 for(const r of rows){
  const adjacent=newest!==undefined&&r.hour===newest.hour+HOUR&&r.observed-newest.observed>=45*60_000&&r.observed-newest.observed<=PHASE4.freshMs;
  if(!adjacent)streak=0;
  newest=r;
  if(blocked)continue;
  if(position){
   if(!adjacent){blocked=true;history.push({hour:r.hour,kind:'evidence-gap'});continue;}
   const cap=position.reserved-position.spent;
   if(r.bid<=position.limit&&r.bid_depth>0&&cap>0){
    // Cost rounds against the paper buyer. Never consume beyond the reserved budget.
    const rate=delivered(r),full=cost(r,rate);
    const partial=full<=cap?rate:Math.floor(rate*cap/full);
    const charge=cost(r,partial);
    if(partial>0&&charge<=cap){position.spent+=charge;position.reward+=yieldSats(r,partial);position.delivery+=partial;}
   }
   position.steps++;position.seen=r.hour;
   if(position.steps===PHASE4.hours){
    const net=Math.max(0,position.reward-PHASE4.exitReserve),delta=net-position.spent;
    cash+=position.reserved+delta;pnl+=delta;spent+=position.spent;received+=net;
    if(position.spent){settled++;if(delta<0)losses++;}
    history.push({hour:r.hour,kind:position.spent?'settled':'unfilled',spent:position.spent,received:net,delta,deliveryPermille:Math.floor(position.delivery/PHASE4.hours)});
    position=null;
   }
   continue;
  }
  const plan=assessPhase4(r,Math.min(cash,funding??0));
  if(plan.reason!=='candidate'){streak=0;history.push({hour:r.hour,kind:plan.reason});continue;}
  if(++streak<2){history.push({hour:r.hour,kind:'awaiting-confirmation'});continue;}
  qualified++;
  if(r.hour+PHASE4.hours*HOUR>=start+WEEK){streak=0;history.push({hour:r.hour,kind:'weekly-cutoff'});continue;}
  position={opened:r.hour,seen:r.hour,limit:r.bid,reserved:plan.budget,spent:0,reward:0,delivery:0,steps:0};
  cash-=plan.budget;streak=0;history.push({hour:r.hour,kind:'paper-bid'});
 }
 const stale=!newest||now-newest.observed>PHASE4.freshMs;
 // With a live gap, the reserve remains locked even before a later row arrives.
 if(position&&stale)blocked=true;
 const latest=newest?{observed:newest.observed,usdCents:newest.usd_cents,...assessPhase4(newest,Math.min(cash,funding??0))}:null;
 return {start,funding,cash,position,blocked,stale,rows:rows.length,latest,pnl,spent,received,settled,losses,qualified,history,
  review:!stale&&!blocked&&rows.length>=144&&settled>=3&&pnl>0?'paper-review':'not-ready'};
}
