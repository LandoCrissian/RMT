export const PAPER_HOUR=3_600_000;
export const PAPER_START=100_000;
export const PAPER_HOURS=6;
export const PAPER_MIN_BID=10_000;
export const PAPER_MAX_BID=25_000;
export const PAPER_CYCLES=168;
export const PAPER_HAIRCUT_BPS=200;
export const PAPER_EXIT_RESERVE=250;
export const PAPER_HURDLE_BPS=500;
export type MarketSample={hour:number;observed:number;ask:number;hashvalue:number;depth:number;pool_bps:number;market_bps:number};
const payout=(hashvalue:number,pool:number)=>Math.floor(hashvalue*(10000-pool)*(10000-PAPER_HAIRCUT_BPS)/100_000_000/24);
export function evaluatePaper(sample:MarketSample){
  const spend=Math.max(PAPER_MIN_BID,Math.ceil(sample.ask*PAPER_HOURS/24*(1+sample.market_bps/10000)));
  const returned=Math.max(0,PAPER_HOURS*payout(sample.hashvalue,sample.pool_bps)-PAPER_EXIT_RESERVE);
  const margin=spend>0?Math.floor((returned-spend)/spend*10000):0;
  const duration=Math.min(1,PAPER_HOURS*sample.ask/24/PAPER_MIN_BID);
  let reason='pass';
  if(sample.depth<1000)reason='insufficient depth';
  else if(duration<1)reason='six-hour notional below venue minimum';
  else if(spend>PAPER_MAX_BID)reason='order exceeds paper cap';
  else if(margin<PAPER_HURDLE_BPS)reason='below margin hurdle';
  // Both options begin with the same BTC-denominated budget. Retaining it is the
  // direct-BTC benchmark before trading/withdrawal fees, not a purchase order.
  const btcBenchmark=spend,advantage=returned-btcBenchmark;
  const marketDenom=PAPER_HOURS*(10000+sample.market_bps);
  const floor=(target:number)=>Math.floor(target*24*10000/marketDenom);
  const minimumQuote=Math.ceil(PAPER_MIN_BID*24/PAPER_HOURS);
  const breakEvenAsk=floor(returned);
  const hurdleAsk=floor(Math.floor(returned*10000/(10000+PAPER_HURDLE_BPS)));
  return {spend,returned,margin,reason,btcBenchmark,advantage,
    breakEvenAsk:breakEvenAsk>=minimumQuote?breakEvenAsk:null,
    hurdleAsk:hurdleAsk>=minimumQuote?hurdleAsk:null};
}
type Entry={hour:number;spend:number;through:number;credited:number;received:number;poolBps:number};
type Decision={hour:number;decision:string;spend?:number;returned?:number;profit?:number};
export function replayPaper(samples:MarketSample[]){
  let cash=PAPER_START,pnl=0,settled=0,losses=0;
  let open:Entry|null=null;
  const decisions:Decision[]=[];
  const rows=[...new Map(samples.map(s=>[s.hour,s])).values()].sort((a,b)=>a.hour-b.hour).slice(-PAPER_CYCLES);
  for(const sample of rows){
    if(open){
      if(sample.hour!==open.through+PAPER_HOUR){
        // The committed budget stays unavailable when observations break; no fabricated settlement.
        decisions.push({hour:sample.hour,decision:'observation gap; simulated budget held until window reset',spend:open.spend});
        return {cash,pnl,settled,losses,open,blocked:true,samples:rows.length,decisions};
      }
      open.through=sample.hour;
      open.credited+=payout(sample.hashvalue,Math.max(sample.pool_bps,open.poolBps));
      open.received++;
      if(open.received<PAPER_HOURS)continue;
      const returned=Math.max(0,open.credited-PAPER_EXIT_RESERVE),profit=returned-open.spend;
      cash+=returned;pnl+=profit;settled++;if(profit<0)losses++;
      decisions.push({hour:sample.hour,decision:'simulated settlement',spend:open.spend,returned,profit});
      open=null;continue;
    }
    const plan=evaluatePaper(sample);
    if(plan.reason!=='pass'||cash<plan.spend){decisions.push({hour:sample.hour,decision:plan.reason==='pass'?'bankroll cap':plan.reason});continue;}
    cash-=plan.spend;open={hour:sample.hour,through:sample.hour,spend:plan.spend,credited:0,received:0,poolBps:sample.pool_bps};
    decisions.push({hour:sample.hour,decision:'simulated order · fill assumed',spend:plan.spend});
  }
  return {cash,pnl,settled,losses,open,blocked:false,samples:rows.length,decisions};
}
