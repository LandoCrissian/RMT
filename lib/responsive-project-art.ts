import manifest from './responsive-project-art.json';
const variants=manifest as Record<string,{width:number;height:number;variants:(string|number)[][]}>;
/** Only checked-in derivatives of the exact original. Never resize remote or owner artwork here. */
export function responsiveProjectArt(source:string,sizes:string){
 const entry=variants[source];
 if(!entry)return {};
 return {width:entry.width,height:entry.height,sizes,srcSet:[...entry.variants,[source,entry.width]].map(([url,width])=>url+' '+width+'w').join(', ')};
}
