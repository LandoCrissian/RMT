export const swipeBackEdge = {start:24,end:48} as const;
const publicRoute=/^\/(?:es\/)?(?:apps(?:\/[a-z0-9_-]+)?|projects\/[a-z0-9_-]+|u\/[a-z0-9_-]+|events\/[a-z0-9_-]+|mint-radar|vaults(?:\/(?:lammbs|studio|my|activity))?|outskirts(?:\/feedback)?|advertise|operations(?:\/(?:nft-trading|signal-room))?|calendar|treasury|bitcoin-mining|guide|guia|lammb-vault(?:\/(?:mint-desk|money-lab))?)\/?$/i;
const protectedHash=/^#(?:account|studio|claim|profile|control|review)(?:$|[/?])/i;
const protectedQuery=['studio','claim','continue','code','state','redirect','workspace','apiKey','oobCode','mode'];

export function mobileBackRoute(url:string,origin:string):boolean{
  try{
    const page=new URL(url);
    return page.origin===origin&&(page.pathname==='/'||page.pathname==='/es'||page.pathname==='/es/'||publicRoute.test(page.pathname))
      &&!protectedHash.test(page.hash)&&!protectedQuery.some(key=>page.searchParams.has(key));
  }catch{return false;}
}

export type BackEntry={key:string;index:number;url:string|null};
export function mobileBackTarget(current:BackEntry|null|undefined,entries:readonly BackEntry[],origin:string):BackEntry|null{
  if(!current?.url||!mobileBackRoute(current.url,origin)||current.index<1)return null;
  const previous=entries.find(entry=>entry.index===current.index-1);
  return previous?.url&&previous.key!==current.key&&mobileBackRoute(previous.url,origin)?previous:null;
}

/** Browsers on Apple's mobile devices keep their native edge handling. An installed
 *  app has no browser navigation chrome; use the same guarded inset there. */
export function preferNativeBack(userAgent:string,platform:string,touchPoints:number,standalone:boolean):boolean{
  return !standalone&&(/iPhone|iPad|iPod/i.test(userAgent)||(/Mac/i.test(platform)&&touchPoints>1));
}
export function isBackSwipe(dx:number,dy:number,ms:number):boolean{
  return ms>=0&&ms<=850&&dx>=84&&Math.abs(dy)<=42&&dx>=Math.abs(dy)*2;
}
