import {evaluatePaper,PAPER_HOUR,PAPER_CYCLES,type MarketSample} from './lammb-paper';
export const UTC_DAY=24*PAPER_HOUR;
export const PILOT_CAP_USD=20;
export const MIN_WEEKLY_HOURS=144; // readiness screen, not a guarantee or an approval
export const BTC_MAX_SATS=2_100_000_000_000_000;
const coherent=(s:MarketSample)=>[s.hour,s.observed,s.ask,s.hashvalue,s.depth,s.pool_bps,s.market_bps].every(Number.isSafeInteger)&&
 s.hour%PAPER_HOUR===0&&s.observed>=s.hour&&s.observed<s.hour+PAPER_HOUR&&s.ask>0&&s.ask<=1e9&&s.hashvalue>0&&s.hashvalue<=1e10&&s.depth>=0&&
 s.pool_bps>=0&&s.pool_bps<=2000&&s.market_bps>=0&&s.market_bps<=2000;
const median=(n:number[])=>{
 const a=[...n].sort((x,y)=>x-y),i=Math.floor(a.length/2);
 return a.length===0?null:a.length%2?a[i]:(a[i-1]+a[i])/2;
};
export function summarizeWeek(rows:MarketSample[],end:number){
  const start=end-PAPER_HOUR*PAPER_CYCLES;
  const source=[...new Map(rows.filter(row=>coherent(row)&&row.hour>=start&&row.hour<end).map(row=>[row.hour,row])).values()].sort((a,b)=>a.hour-b.hour);
  const plans=source.map(evaluatePaper),margins=plans.map(p=>p.margin);
  const eligible=plans.filter(p=>p.reason==='pass').length;
  // Track separated opportunities instead of treating overlapping six-hour quotes
  // from the same move as independent evidence.
  let disjointQuotes=0,next=0;
  plans.forEach((p,i)=>{if(p.reason==='pass'&&source[i].hour>=next){disjointQuotes++;next=source[i].hour+6*PAPER_HOUR;}});
  return {start,end,hours:source.length,expected:PAPER_CYCLES,missing:PAPER_CYCLES-source.length,eligible,disjointQuotes,
    positive:plans.filter(p=>p.advantage>0).length,medianMarginBps:median(margins),
    medianRental:median(source.map(s=>s.ask)),medianBenchmark:median(source.map(s=>s.hashvalue)),
    medianDeltaSats:median(plans.map(p=>p.advantage)),
    latestObserved:source.at(-1)?.observed??null,
    screen:source.length<MIN_WEEKLY_HOURS?'incomplete' as const:disjointQuotes<3?'insufficient-edge' as const:'review-eligible' as const};
}

export type CostInputs={btcUsd:number;buyFeePct:number;withdrawalSats:number;asicCostUsd:number;asicTh:number;asicWatts:number;kwhUsd:number;uptimePct:number;amortizeDays:number;dailyReserveUsd:number};
export function comparePhase3(sample:MarketSample,input:CostInputs){
 const vals=Object.values(input);
 if(vals.some(v=>!Number.isFinite(v)||v<0)||input.btcUsd<1_000||input.btcUsd>10_000_000||input.buyFeePct>25||
   input.asicCostUsd>1e7||input.uptimePct>100||input.asicTh>10_000||input.asicWatts>100_000||input.kwhUsd>2||
   input.amortizeDays<1||input.amortizeDays>3650||input.dailyReserveUsd>1e5||input.withdrawalSats>BTC_MAX_SATS)return null;
 const satsPerUsd=1e8/input.btcUsd,rental=evaluatePaper(sample);
 const available=Math.floor(PILOT_CAP_USD*satsPerUsd*(1-input.buyFeePct/100)-input.withdrawalSats);
 const direct=Math.max(0,available);
 const active=input.uptimePct/100;
 const hostedGross=Math.floor(sample.hashvalue*(input.asicTh/1000)*active*(1-sample.pool_bps/10000));
 // Bill nameplate power for a full day (conservative); no resale credit is assumed.
 const powerUsd=input.asicWatts/1000*24*input.kwhUsd;
 const capexUsd=input.asicCostUsd/input.amortizeDays;
 const hostedCostUsd=powerUsd+capexUsd+input.dailyReserveUsd;
 const hostedNet=hostedGross-Math.ceil(hostedCostUsd*satsPerUsd);
 const breakEvenPower=input.asicWatts>0?Math.max(0,(hostedGross/satsPerUsd-capexUsd-input.dailyReserveUsd)/(input.asicWatts/1000*24)):null;
 return {direct,rentalSpend:rental.spend,rentalPayout:rental.returned,rentalDelta:rental.advantage,
   fundingSats:direct,fitsCap:available>0&&rental.spend<=available,remainingAfterRental:available>=rental.spend?direct-rental.spend+rental.returned:null,
   hostedGross,hostedNet,hostedCostUsd,powerUsd,capexUsd,breakEvenPower,capitalAffordable:input.asicCostUsd<=PILOT_CAP_USD};
}
