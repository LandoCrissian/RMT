export const hour=3_600_000, freshness=2*hour, retention=24*hour;
export const radarPins=['wearers','8bitshood','hoodvandalz'];
const chains=new Set(['robinhood','robinhood_chain','robinhood-chain']);
const address=/^0x[0-9a-f]{40}$/i, slugPattern=/^[a-z0-9][a-z0-9-]{0,79}$/;
const zero='0x'+'0'.repeat(40);
export const radarObject=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const quantity=(v:unknown)=>typeof v==='string'&&/^\d{1,12}$/.test(v)?Number(v):null;
const text=(v:unknown,n:number)=>typeof v==='string'?v.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,'').trim().slice(0,n):'';
const time=(v:unknown)=>typeof v==='string'&&/^20\d{2}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(v)?Date.parse(v):NaN;
export type Phase={id:string;label:string;kind:'public'|'gtd'|'fcfs'|'allowlist'|'unknown';start:number;end:number;wei:string|null;currency:string|null;limit:number|null;cap:number|null};
export type Drop={slug:string;name:string;contract:string;remaining:number|null;minted:number|null;at:number;active:string|null;phases:Phase[]};
export type RadarFrame={at:number;drops:Drop[]};
export type Radar={frames:RadarFrame[];attempt:number;completeAt:number;retryAt:number;status:string;detailOk:number;feedOk:number;limit:number|null;quota:number|null};
export function discoverySlugs(raw:unknown){
 const r=radarObject(raw);if(!Array.isArray(r.drops)||r.drops.length>30)return null;
 return r.drops.flatMap(x=>{const d=radarObject(x);return typeof d.chain==='string'&&chains.has(d.chain)&&typeof d.collection_slug==='string'&&slugPattern.test(d.collection_slug)?[d.collection_slug]:[];});
}
export function parseRadarDrop(raw:unknown,slug:string,at:number):Drop|null{
 const d=radarObject(raw);
 if(!slugPattern.test(slug)||d.collection_slug!==slug||typeof d.chain!=='string'||!chains.has(d.chain)||
    typeof d.contract_address!=='string'||!address.test(d.contract_address)||d.contract_address.toLowerCase()===zero||
    !Array.isArray(d.stages)||d.stages.length>20||typeof d.is_minting!=='boolean')return null;
 const phases:Phase[]=[];
 for(const a of d.stages){
  const p=radarObject(a),id=typeof p.uuid==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(p.uuid)?p.uuid:'';
  const label=text(p.label,65),type=typeof p.stage_type==='string'?p.stage_type.toLowerCase():'';
  const start=time(p.start_time),end=time(p.end_time);
  if(!id||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||phases.some(x=>x.id===id))continue;
  const kind=type==='public_sale'?'public':!/(presale|allowlist|signed|merkle)/.test(type)?'unknown':/\b(gtd|guaranteed)\b/i.test(label)?'gtd':/\b(fcfs|first[ -]come)\b/i.test(label)?'fcfs':'allowlist';
  const wei=typeof p.price==='string'&&/^\d{1,32}$/.test(p.price)?BigInt(p.price).toString():null;
  phases.push({id,label,kind,start,end,wei,currency:typeof p.price_currency_address==='string'&&address.test(p.price_currency_address)?p.price_currency_address.toLowerCase():null,limit:quantity(p.max_per_wallet),cap:quantity(p.max_token_supply_for_stage)});
 }
 const minted=quantity(d.total_supply),max=quantity(d.max_supply),active=radarObject(d.active_stage).uuid;
 return {slug,name:text(d.collection_name,75)||slug,contract:d.contract_address.toLowerCase(),remaining:minted!==null&&max!==null&&minted<=max?max-minted:null,minted,at,active:d.is_minting&&typeof active==='string'&&phases.some(p=>p.id===active)?active:null,phases:phases.sort((a,b)=>a.start-b.start)};
}
export function currentPhase(d:Drop,now:number){
 if(now<d.at||now-d.at>freshness)return {kind:'stale' as const,phase:null,remaining:null};
 const live=d.phases.find(p=>p.id===d.active&&p.start<=now&&now<p.end);
 const next=d.phases.find(p=>p.start>now);
 const phase=live??next??null;
 const cap=phase?.cap;
 const remaining=d.remaining!==null&&typeof cap==='number'&&d.minted!==null?Math.min(d.remaining,Math.max(0,cap-d.minted)):d.remaining;
 return {kind:remaining===0?'exhausted' as const:live?'observed' as const:next?'upcoming' as const:'unconfirmed' as const,phase,remaining};
}
export function rankRadar(drops:Drop[],now:number){
 function score(d:Drop){const r=currentPhase(d,now);const p=r.phase;return (r.kind==='observed'?0:r.kind==='upcoming'?4:10)+(p?.kind==='public'?0:2)+(p?.wei==='0'&&p.currency!==null?0:1);}
 return [...drops].sort((a,b)=>score(a)-score(b)||(currentPhase(a,now).phase?.start??0)-(currentPhase(b,now).phase?.start??0)||a.slug.localeCompare(b.slug));
}
export function priceEth(p:Phase){
 if(p.wei===null||p.currency!==zero)return null;
 const digits=p.wei.padStart(19,'0');return digits.slice(0,-18)+(digits.slice(-18).replace(/0+$/,'')?'.'+digits.slice(-18).replace(/0+$/,''):'');
}
