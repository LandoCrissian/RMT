import {walletDrops,type WalletCheck} from './lammb-mint-wallet';

export const publicMintDrops={
 wearers:{...walletDrops.wearers,projectId:'wearers',source:'https://opensea.io/collection/wearers/overview'},
 '8bitshood':{...walletDrops['8bitshood'],projectId:'8bits-hood',source:'https://opensea.io/collection/8bitshood/overview'},
 'guns-of-the-hood':{name:'Guns of the Hood',address:'0x1d3f3b153533bde7912da634b38ab50b3b90456d',projectId:'guns-of-the-hood',source:'https://opensea.io/collection/guns-of-the-hood/overview'},
} as const;
export type PublicMintDrop=keyof typeof publicMintDrops;
export const publicMintKeys=Object.keys(publicMintDrops) as PublicMintDrop[];
export function isPublicMintDrop(value:unknown):value is PublicMintDrop{
 return typeof value==='string'&&Object.hasOwn(publicMintDrops,value);
}
export const mintTermsMaxAge=120_000;
export type PublicMintTerms=Pick<WalletCheck,'block'|'timestamp'|'nativePriceWei'|'open'|'close'|'walletCap'|'collectionRemaining'>;
export type MintFinderRow={key:PublicMintDrop;terms:PublicMintTerms|null};
export function publicMintState(terms:PublicMintTerms|null,now:number){
 if(!terms||!Number.isSafeInteger(terms.timestamp)||terms.timestamp*1000>now+10_000||now-terms.timestamp*1000>=mintTermsMaxAge)return 'unavailable';
 if(terms.collectionRemaining===0)return 'sold-out';
 if(terms.close*1000<=now)return 'closed';
 // Do not call a phase open merely because the local timer passed its start.
 if(terms.timestamp<terms.open)return now<terms.open*1000?'upcoming':'unavailable';
 return 'open';
}
export function findPublicMints(rows:MintFinderRow[],now:number,mode:'active'|'free'|'all'){
 const rank={open:0,upcoming:1,'sold-out':2,closed:3,unavailable:4};
 return rows.filter(row=>{
  const state=publicMintState(row.terms,now);
  if(mode==='all')return true;
  if(state!=='open'&&state!=='upcoming')return false;
  return mode!=='free'||row.terms?.nativePriceWei==='0';
 }).sort((a,b)=>rank[publicMintState(a.terms,now)]-rank[publicMintState(b.terms,now)]||(a.terms?.open??0)-(b.terms?.open??0));
}
