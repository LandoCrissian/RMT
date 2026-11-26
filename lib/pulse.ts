import type { ActivityItem } from './activity';
import { approvedMarkets, type MarketSnapshot } from './market-intelligence';

export type PulseMarketRow={projectId:string;name:string;slug:string;sourceUrl:string;sales:number;priorSales:number;medianEth:number;previousMedianEth:number};
export type PulseMarket={asOf:number;expiresAt:number;rows:PulseMarketRow[]};
export const pulseMarketAge=90*60_000;
const projectId=/^[a-z0-9][a-z0-9_-]{0,119}$/i;
export function pulseSavedIds(raw:string|null):string[]{
  if(!raw||raw.length>25000)return [];
  const ids=raw.split(',');
  return ids.length<=200&&ids.every(id=>projectId.test(id))?[...new Set(ids)]:[];
}
export function pulseMarket(snapshot:MarketSnapshot|null,projects:readonly {id:string;name:string;slug:string}[],now=Date.now()):PulseMarket|null{
  if(!snapshot||!Number.isSafeInteger(snapshot.asOf)||snapshot.asOf>now||snapshot.asOf+pulseMarketAge<=now||
    snapshot.covered!==approvedMarkets.length||snapshot.tracked!==approvedMarkets.length)return null;
  const scope=new Map(projects.map(p=>[p.id,p]));
  const rows:PulseMarketRow[]=[],shown=new Set<string>();
  for(const t of snapshot.trends){
    const p=scope.get(t.projectId);
    const pin=approvedMarkets.find(m=>m.projectId===t.projectId);
    if(!p||!pin||shown.has(p.id)||!validPulseCounts(t))continue;
    shown.add(p.id);
    rows.push({projectId:p.id,name:p.name,slug:p.slug,sourceUrl:'https://opensea.io/collection/'+pin.slug+'/activity',sales:t.sales,priorSales:t.priorSales,medianEth:t.medianEth,previousMedianEth:t.previousMedianEth});
    if(rows.length===3)break;
  }
  return {asOf:snapshot.asOf,expiresAt:snapshot.asOf+pulseMarketAge,rows};
}
function validPulseCounts(t:Pick<PulseMarketRow,'sales'|'priorSales'|'medianEth'|'previousMedianEth'>){
  return Number.isSafeInteger(t.sales)&&Number.isSafeInteger(t.priorSales)&&t.sales>=8&&t.priorSales>=4&&t.sales>t.priorSales&&
    Number.isFinite(t.medianEth)&&t.medianEth>0&&Number.isFinite(t.previousMedianEth)&&t.previousMedianEth>0;
}
export function parsePulseMarket(value:unknown):PulseMarket|null{
  if(!value||typeof value!=='object')return null;
  const market=value as PulseMarket;
  if(!Number.isSafeInteger(market.asOf)||market.asOf>Date.now()||market.expiresAt!==market.asOf+pulseMarketAge||
    !Array.isArray(market.rows)||market.rows.length>3||market.rows.some(r=>!r||typeof r.name!=='string'||typeof r.slug!=='string'||!projectId.test(r.slug)||
      !approvedMarkets.some(p=>r.projectId===p.projectId&&r.sourceUrl==='https://opensea.io/collection/'+p.slug+'/activity')||!validPulseCounts(r)))return null;
  return market;
}
const normalized=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function dedupePulseEvents(items:ActivityItem[],events:{id:string;title:string;projectName:string}[]){
  const calendar=new Set(events.map(e=>normalized(e.projectName)+'|'+normalized(e.title)));
  const ids=new Set(events.map(e=>e.id));
  return items.filter(item=>{
    if(item.kind!=='event')return true;
    if(calendar.has(normalized(item.project.name)+'|'+normalized(item.title)))return false;
    try {
      const link=new URL(item.linkUrl);
      const path=link.pathname.match(/^\/(?:es\/)?events\/([^/]+)\/?$/);
      return !(link.hostname==='rmtlaunch.fun'&&path&&ids.has(decodeURIComponent(path[1])));
    }catch{return true;}
  });
}
