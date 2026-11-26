export const walletDrops={
 wearers:{name:'Wearers',address:'0xb94f7011dae3f7a909a2c5b62b4dbcaa16e81b28'},
 '8bitshood':{name:'8BITS HOOD',address:'0x550f4968ac0a09bff3964d5c939909e8fec837f1'},
} as const;
export type WalletDrop=keyof typeof walletDrops;
export function isWalletDrop(value:unknown):value is WalletDrop {
 return typeof value==='string'&&Object.hasOwn(walletDrops,value);
}
export const mutantHolderCheck='mutant-broker-apes-holder' as const;
export const originalSuitedApeContract='0xe638f58c87258ece6c0eddc46f70327663635c69';
export type HolderCheck={kind:'holder-balance';holdings:number;block:number;timestamp:number};
export type WalletCheck={
 block:number;timestamp:number;
 nativePriceWei:string;open:number;close:number;
 minted:number;walletCap:number;collectionRemaining:number;
 publicStatus:'upcoming'|'closed'|'sold-out'|'wallet-cap'|'room';
 publicRemaining:number|null;
};
const words=(value:unknown,count:number)=>{
 if(typeof value!=='string'||!new RegExp('^0x(?:[0-9a-f]{64}){'+count+'}$','i').test(value))return null;
 return value.slice(2).match(/.{64}/g)!.map(w=>BigInt('0x'+w));
};
export function publicWalletCheck(rawTerms:unknown,rawStats:unknown,block:number,timestamp:number):WalletCheck|null{
 const terms=words(rawTerms,6),stats=words(rawStats,3);
 if(!terms||!stats||!Number.isSafeInteger(block)||block<1||!Number.isSafeInteger(timestamp)||timestamp<1)return null;
 const [wei,start,end,cap,fee,restrict]=terms,[used,minted,max]=stats;
 if(wei>=BigInt(2)**BigInt(80)||start<BigInt(1)||end<=start||end>BigInt(253402300799)||cap<BigInt(1)||cap>BigInt(65535)||fee>BigInt(10000)||restrict>BigInt(1)||
  used>minted||minted>max||max>BigInt(Number.MAX_SAFE_INTEGER))return null;
 const remaining=Math.min(Math.max(0,Number(cap-used)),Number(max-minted));
 const publicStatus=max===minted?'sold-out':BigInt(timestamp)<start?'upcoming':BigInt(timestamp)>=end?'closed':remaining===0?'wallet-cap':'room';
 return {block,timestamp,nativePriceWei:wei.toString(),open:Number(start),close:Number(end),walletCap:Number(cap),
  minted:Number(used),collectionRemaining:Number(max-minted),publicStatus,publicRemaining:publicStatus==='room'?remaining:publicStatus==='sold-out'||publicStatus==='wallet-cap'?0:null};
}
export function ethPrice(wei:string){
 const s=wei.padStart(19,'0'),fraction=s.slice(-18).replace(/0+$/,'');
 return s.slice(0,-18)+(fraction?'.'+fraction:'');
}

export const genesisHolderCheck='lammb-genesis-holding';
