export type FloorQuote={wei:string;observedAt:number;expiresAt:number};
export const floorMaxAge=70*60_000;
const pattern=/^[1-9]\d{0,29}$/;
export function validFloorQuote(raw:unknown,now:number):raw is FloorQuote{
 if(!raw||typeof raw!=='object')return false;
 const q=raw as FloorQuote;
 return typeof q.wei==='string'&&pattern.test(q.wei)&&Number.isSafeInteger(q.observedAt)&&Number.isSafeInteger(q.expiresAt)&&
  q.observedAt<=now&&q.expiresAt>now&&q.observedAt+floorMaxAge>=q.expiresAt;
}
export function formatFloorEth(wei:string,locale:string){
 const raw=wei.padStart(19,'0'),integral=raw.slice(0,-18),fraction=raw.slice(-18);
 const precision=integral==='0'&&/^0000/.test(fraction)?8:4;
 const decimals=fraction.slice(0,precision).replace(/0+$/,'');
 const fmt=new Intl.NumberFormat(locale,{maximumFractionDigits:0});
 const point=new Intl.NumberFormat(locale).formatToParts(1.1).find(p=>p.type==='decimal')?.value??'.';
 if(integral==='0'&&!decimals)return '< 0'+point+'00000001';
 return fmt.format(BigInt(integral))+(decimals?point+decimals:'');
}

export type FloorUsdRate={centsPerEth:number;observedAt:number;expiresAt:number};
export const floorUsdMaxAge=5*60_000;
export function validFloorUsdRate(raw:unknown,now:number):raw is FloorUsdRate{
 if(!raw||typeof raw!=='object')return false;
 const r=raw as FloorUsdRate;
 return Number.isSafeInteger(r.centsPerEth)&&r.centsPerEth>=5000&&r.centsPerEth<=10_000_000&&
  Number.isSafeInteger(r.observedAt)&&Number.isSafeInteger(r.expiresAt)&&r.observedAt<=now&&
  r.expiresAt>now&&r.expiresAt<=r.observedAt+floorUsdMaxAge;
}
export function formatFloorUsd(wei:string,centsPerEth:number,locale:string){
 if(!pattern.test(wei)||!Number.isSafeInteger(centsPerEth)||centsPerEth<5000||centsPerEth>10_000_000)return null;
 const fromWei=BigInt('1000000000000000000'),value=BigInt(wei)*BigInt(centsPerEth);
 const format=new Intl.NumberFormat(locale,{style:'currency',currency:'USD',currencyDisplay:'narrowSymbol',minimumFractionDigits:2,maximumFractionDigits:2});
 if(value<fromWei)return '< '+format.format(.01);
 const cents=(value+fromWei/BigInt(2))/fromWei;
 return format.formatToParts(cents/BigInt(100)).map(part=>part.type==='fraction'?(cents%BigInt(100)).toString().padStart(2,'0'):part.value).join('');
}

export type FloorPoint=FloorQuote&{usdCentsPerEth?:number};
export const lastKnownFloorAge=24*60*60_000;
export function validFloorPoint(raw:unknown,now:number):raw is FloorPoint{
 if(!raw||typeof raw!=='object')return false;
 const p=raw as FloorPoint;
 return Number.isSafeInteger(p.observedAt)&&now-p.observedAt>=0&&now-p.observedAt<7*lastKnownFloorAge&&validFloorQuote(p,p.observedAt);
}
export function appendFloorPoints(history:FloorPoint[],point:FloorPoint,now:number){
 const recent=history.filter(p=>validFloorPoint(p,now)&&p.observedAt<point.observedAt);
 return [...recent.filter(p=>Math.floor(p.observedAt/(30*60_000))!==Math.floor(point.observedAt/(30*60_000))),point].slice(-336);
}
export function chartHasCoverage(points:FloorPoint[]){
 return points.length>=3&&points[points.length-1].observedAt-points[0].observedAt>=60*60_000;
}

export const lastKnownUsdRateAge=60*60_000;
export function validLastFloorUsdRate(raw:unknown,now:number):raw is FloorUsdRate{
 if(!raw||typeof raw!=='object')return false;
 const rate=raw as FloorUsdRate;
 return validFloorUsdRate(rate,rate.observedAt)&&rate.observedAt<=now&&now-rate.observedAt<lastKnownUsdRateAge;
}
export function directoryCardUsd(point:FloorPoint,shared:FloorUsdRate|null,last:FloorUsdRate|null,now:number){
 if(!validFloorPoint(point,now)||now-point.observedAt>=lastKnownFloorAge)return null;
 const current=point.expiresAt>now;
 // Keep a stored historical conversion as observed, rather than repricing it retrospectively.
 if(!current&&Number.isSafeInteger(point.usdCentsPerEth)&&point.usdCentsPerEth!>=5000&&point.usdCentsPerEth!<=10_000_000)
  return {centsPerEth:point.usdCentsPerEth!,asOf:point.observedAt,stale:true};
 if(validFloorUsdRate(shared,now))return {centsPerEth:shared.centsPerEth,asOf:point.observedAt,stale:!current};
 if(validLastFloorUsdRate(last,now))
  return {centsPerEth:last.centsPerEth,asOf:Math.min(point.observedAt,last.observedAt),stale:true};
 return null;
}

export type ProjectFloor = FloorPoint & {
  stale:boolean;
  cardUsd?:ReturnType<typeof directoryCardUsd>;
};

/** The profile uses the same USD observation as the card. Historical chart
 * points are a fallback, never displayed as a current floor. */
export function projectProfileFloor(floor:ProjectFloor|undefined,history:FloorPoint[],now:number){
  const point=history.at(-1);
  const current=floor??(validFloorPoint(point,now)&&now-point.observedAt<lastKnownFloorAge
    ? {...point,stale:true,cardUsd:directoryCardUsd(point,null,null,now)}
    : undefined);
  if(!current)return null;
  return {point:current,usd:current.cardUsd??null};
}
