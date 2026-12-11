import type {FloorQuote} from './directory-floor-label';
import {validFloorQuote} from './directory-floor-label';
import {validOffer,type OfferObservation} from './directory-offer';
import type {MarketTrend} from './market-intelligence';
type Listing={id:string;slug:string;name:string;cover:string};
export type MarketRow=Listing&{floor?:FloorQuote;offer?:OfferObservation;trend?:MarketTrend};
export function publicMarkets(projects:Listing[],floors:Record<string,FloorQuote>,offers:Record<string,OfferObservation>,trends:MarketTrend[],now:number){
 return projects.flatMap(({id,slug,name,cover})=>{
  const floor=validFloorQuote(floors[id],now)?floors[id]:undefined;
  const offer=validOffer(offers[id],now)?offers[id]:undefined;
  const trend=trends.find(t=>t.projectId===id);
  return floor||offer||trend?[{id,slug,name,cover,floor,offer,trend}]:[];
 });
}
export function rankMarkets(rows:MarketRow[],key:'floor'|'offer'|'sales'|'ratio',query:string){
 const value=(r:MarketRow)=>{
  const bid=r.offer?.kind==='offer'?Number(r.offer.wei):null;
  if(key==='offer')return bid;
  if(key==='ratio')return r.floor&&bid?bid/Number(r.floor.wei):null;
  if(key==='sales')return r.trend?.sales??null;
  return r.floor?Number(r.floor.wei):null;
 };
 return rows.filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>{
  const x=value(a),y=value(b);
  return (x===null?y===null?0:1:y===null?-1:key==='floor'?x-y:y-x)||a.name.localeCompare(b.name,'en');
 });
}
export type Lane={id:string;through:number|null;remaining:number|null;at:number|null;state:string};
export function completion(lane:Lane,anchor:number){
 const {through,remaining}=lane;
 if(through===null||remaining===null||!Number.isSafeInteger(through)||!Number.isSafeInteger(remaining)||remaining<0||through<anchor)return null;
 return remaining===0?100:Math.floor(1000*(through-anchor)/(through-anchor+remaining))/10;
}
type Run={at:number;lanes?:Partial<Record<'mints'|'phases'|'deployments',{through:number;remaining:number|null;status:string}>>};
export function finalizedHistory(runs:Run[],now:number){
 const hours=new Map<number,{at:number;block:number}>();
 for(const r of [...runs].sort((a,b)=>a.at-b.at)){
  if(r.at>now||r.at<now-24*3600000)continue;
  const block=Math.max(...Object.values(r.lanes??{}).flatMap(l=>l&&l.status!=='unavailable'&&l.remaining!==null&&l.remaining>=0?[l.through+l.remaining]:[]));
  if(Number.isSafeInteger(block)&&block>0)hours.set(Math.floor(r.at/3600000),{at:r.at,block});
 }
 return [...hours.values()];
}
