export const searchLimit=120;
export const recentSearchKey='rmt-recent-searches-v1';
export function normalizeSearchEntry(value:string) {
 return value.trim().replace(/\s+/gu,' ').slice(0,searchLimit);
}
export function readSearchHistory(raw:string|null):string[] {
 if(!raw||raw.length>5000)return [];
 try{
  const data:unknown=JSON.parse(raw);
  if(!Array.isArray(data))return [];
  const seen=new Set<string>(),result:string[]=[];
  for(const v of data){
   if(typeof v!=='string'||/[\u0000-\u001f\u007f]/.test(v))continue;
   const term=normalizeSearchEntry(v),key=term.toLowerCase();
   if(!term||seen.has(key))continue;
   seen.add(key);result.push(term);
   if(result.length===6)break;
  }
  return result;
 }catch{return [];}
}
