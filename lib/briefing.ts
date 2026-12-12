export type Fact = {kind:'launch'|'pool'|'sale'; block:number; at:number; tx:string; pool?:string; item?:string; order?:string};
export type Brief = {
 address:string; name:string; symbol?:string; project?:string; artwork?:string; alias?:string;
 facts:Fact[]; through:number|null; lag:number|null; checked:number|null;
 indexed?:boolean; truncated?:boolean; archiveThrough?:number; quote?:string;
};
export type Builder={artwork?:string;name:string;slug:string;tagline:string;community:boolean};
export type BriefingData={records:Brief[]; builders?:Builder[]; directoryAvailable:boolean; discovery?:{through:number;checked:number;lag:number;stale:boolean}|null};

const address=/^0x[0-9a-f]{40}$/i;
export function lookup(records:Brief[],input:string){
 const q=input.trim().toLowerCase();
 if(!q)return [];
 // Never treat a failed address lookup as a text search.
 if(q.startsWith('0x')||/^[a-f0-9]{40}$/.test(q))
  return address.test(q)?records.filter(r=>r.address===q):[];
 return records.filter(r=>[r.name,r.symbol,r.alias].some(s=>s?.toLowerCase().includes(q)));
}
export type Watches=Record<string,number>;
export function watches(raw:string|null):Watches{
 const data:unknown=JSON.parse(raw??'{}');
 if(typeof data!=='object'||!data||Array.isArray(data))throw Error('invalid watches');
 const result:Watches={};
 for(const [key,value] of Object.entries(data)){
  if(!address.test(key)||!Number.isSafeInteger(value)||value===0)throw Error('invalid watch');
  result[key.toLowerCase()]=value;
 }
 return result;
}
// A negative cursor records the local follow time during an outage.
export function cursor(r:Brief,now=Date.now()){
 return r.through??-now;
}
export function changes(r:Brief,seen:number){
 return r.facts.filter(f=>seen<0?f.at>-seen:f.block>seen);
}
