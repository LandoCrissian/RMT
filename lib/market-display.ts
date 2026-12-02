import {chartHasCoverage,formatFloorEth,formatFloorUsd,validFloorPoint,type FloorPoint} from './directory-floor-label';

export type MarketCurrency='USD'|'ETH';
export const marketCurrencyKey='rmt.market.currency.v1';
export const readMarketCurrency=(value:unknown):MarketCurrency=>value==='ETH'?'ETH':'USD';
export type PriceDisplay={text:string;unit:'USD'|'ETH'|'WETH';approximate:boolean};
export function marketPrice(wei:string,rate:number|undefined,currency:MarketCurrency,locale:string,native:'ETH'|'WETH'='ETH'):PriceDisplay{
 const dollars=currency==='USD'&&rate!==undefined?formatFloorUsd(wei,rate,locale):null;
 return dollars?{text:dollars.startsWith('<')?dollars:'≈'+dollars,unit:'USD',approximate:true}:
  {text:formatFloorEth(wei,locale)+' '+native,unit:native,approximate:false};
}

/** Historical dollar points must have their own recorded conversion. Do not
 * reprice past asks at the current rate or interpolate missing observations. */
export function floorChart(raw:FloorPoint[],currency:MarketCurrency,now:number){
 const validated=[...new Map(raw.filter(x=>validFloorPoint(x,now)).map(x=>[x.observedAt,x])).values()]
  .sort((a,b)=>a.observedAt-b.observedAt);
 const inDollars=validated.filter(x=>Number.isSafeInteger(x.usdCentsPerEth)&&x.usdCentsPerEth!>=5000&&x.usdCentsPerEth!<=10_000_000);
 const unit:MarketCurrency=currency==='USD'&&chartHasCoverage(inDollars)?'USD':'ETH';
 const points=unit==='USD'?inDollars:validated;
 return {unit,available:chartHasCoverage(points),points:points.map(point=>({
  observedAt:point.observedAt,wei:point.wei,rate:unit==='USD'?point.usdCentsPerEth:undefined,
  value:Number(point.wei)/1e18*(unit==='USD'?point.usdCentsPerEth!/100:1),
 }))};
}
