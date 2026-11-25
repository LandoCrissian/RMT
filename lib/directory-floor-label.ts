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
