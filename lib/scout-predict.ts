// Forward-only, bounded research ledger for reported holder counts.
// The model learns from already resolved observations, never future samples.
import {scoutAddress,scoutName,type SourceReport} from './scout-feed';
export const horizons=[1,6,24,72] as const;
export const hour=3600000;
const grace=30*60000, retention=30*24*hour;
type Sample={at:number;holders:number;liquidity:number};
export type Forecast={contract:string;name:string;issued:number;start:Sample;trend:'rising'|'other';target:number;
 outcomes:{h:number;p:number;model:'rule'|'learned';n:number;actual?:boolean;observed?:Sample;missing?:true}[]};
export type Store={version:1;next:number;checked:number;forecasts:Forecast[];samples:Record<string,Sample>};
export const empty=():Store=>({version:1,next:0,checked:0,forecasts:[],samples:{}});
const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function samples(report:SourceReport,now:number){
 if(report.status!=='ok'||report.checked>now||now-report.checked>30*60000)return [];
 return report.items.flatMap(row=>{
  const m=row.sample,contract=scoutAddress(row.contract),name=scoutName(row.name);
  if(row.kind!=='token'||!contract||!name||row.key!=='token-'+contract||!m||!valid(m.at)||m.at>now||now-m.at>30*60000||
     !valid(m.holders)||!valid(m.liquidity)||m.liquidity<1000||m.holders<1||m.at<row.at)return [];
  return [{contract,name,at:m.at,holders:m.holders,liquidity:m.liquidity}];
 }).slice(0,180);
}
export function advance(old:Store,report:SourceReport,now:number):Store{
 const fresh=samples(report,now),by=new Map(fresh.map(x=>[x.contract,x]));
 const rows=old.forecasts.filter(f=>f.issued>now-retention&&f.issued<=now).map(f=>({...f,outcomes:f.outcomes.map(o=>{
  if(o.actual!==undefined||o.missing)return o;
  const due=f.issued+o.h*hour,m=by.get(f.contract);
  if(m&&m.at>=due&&m.at<=due+grace&&m.at>f.start.at)
   return {...o,actual:m.holders>=f.target,observed:{at:m.at,holders:m.holders,liquidity:m.liquidity}};
  return now>due+grace?{...o,missing:true as const}:o;
 })}));
 const previous=Object.fromEntries(Object.entries(old.samples).filter(([,m])=>m.at>now-24*hour&&m.at<=now));
 const latest=new Map<string,number>();for(const f of rows)latest.set(f.contract,Math.max(latest.get(f.contract)??0,f.issued));
 // Estimates are conditional on the observable feed; initially the transparent
 // directional rule issues a binary forecast, not a calibrated probability.
 const stats=new Map<string,{n:number;wins:number}>();
 for(const f of rows)for(const o of f.outcomes)if(o.actual!==undefined&&o.observed&&o.observed.at<=now){
  const k=f.trend+':'+o.h,stat=stats.get(k)??{n:0,wins:0};stat.n++;stat.wins+=Number(o.actual);stats.set(k,stat);
 }
 const issued:Forecast[]=[];
 for(const m of fresh){
  const last=previous[m.contract];
  if(!last||m.at>last.at)previous[m.contract]={at:m.at,holders:m.holders,liquidity:m.liquidity};
  if(!last||last.at>=m.at||m.at-last.at>6*hour||now-(latest.get(m.contract)??0)<24*hour||issued.length>=40||rows.length+issued.length>=1800)continue;
  const trend=m.holders>last.holders?'rising':'other';
  const target=m.holders+Math.max(5,Math.ceil(m.holders*0.1));
  issued.push({contract:m.contract,name:m.name,issued:now,start:{at:m.at,holders:m.holders,liquidity:m.liquidity},target,trend,
   outcomes:horizons.map(h=>{
    const s=stats.get(trend+':'+h)??{n:0,wins:0};
    return {h,p:s.n>=20?(s.wins+1)/(s.n+2):Number(trend==='rising'),model:s.n>=20?'learned':'rule',n:s.n};
   })});
 }
 return {version:1,next:now+10*60000,checked:now,forecasts:[...issued,...rows],samples:Object.fromEntries(Object.entries(previous).sort((a,b)=>b[1].at-a[1].at).slice(0,400))};
}
export function score(rows:Forecast[]){
 return horizons.map(h=>{
  const outcomes=rows.flatMap(f=>f.outcomes.filter(o=>o.h===h)),resolved=outcomes.filter(o=>o.actual!==undefined);
  const n=resolved.length;
  return {h,resolved:n,missing:outcomes.filter(o=>o.missing).length,pending:outcomes.filter(o=>o.actual===undefined&&!o.missing).length,
   correct:resolved.filter(o=>(o.p>=.5)===o.actual).length,baseline:resolved.filter(o=>!o.actual).length,
   brier:n?resolved.reduce((a,o)=>a+(o.p-Number(o.actual))**2,0)/n:null,learned:resolved.filter(o=>o.model==='learned').length};
 });
}
export function movement(report:SourceReport,now:number){
 const current=new Map(samples(report,now).map(m=>[m.contract,m]));
 return report.items.flatMap(row=>{
  const m=current.get(row.contract??''),first=row.first;
  if(!m||!first||!valid(first.at)||first.at>=m.at||m.at-first.at>7*24*hour||!valid(first.holders)||!valid(first.liquidity)||first.liquidity<=0)return [];
  return [{contract:m.contract,name:m.name,from:first.at,to:m.at,holders:m.holders-first.holders,holderStart:first.holders,
   liquidity:m.liquidity-first.liquidity,liquidityStart:first.liquidity,drop:m.liquidity<=first.liquidity*.7}];
 }).sort((a,b)=>Number(b.drop)-Number(a.drop)||b.holders-a.holders).slice(0,40);
}
