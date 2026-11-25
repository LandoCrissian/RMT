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
