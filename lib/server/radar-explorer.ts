import {radarAddress,radarCount,type RadarField,type RadarMetrics} from '../radar-intelligence';
import {boundedBody} from './bounded-market-body';
import {openSeaRetryAfter} from './opensea-cooldown';

const key='intelligence/radar-explorer-v6.json', minute=60_000;
export const acceptanceCases:Record<string,string>={
 'chain-4663-b8d0f61e29f1e465a0deb088c5f71660a8326632':'fomo-bulls-club',
 'chain-4663-2616d8e1e5875fdabcc29c540390c8d942dc7691':'apegirlsmutant',
};
type Explorer={next:number;checks:Record<string,{at:number;due:number;status:string;metrics?:RadarMetrics}>};
export function explorerMetrics(raw:unknown,address:string,at:number):RadarMetrics|null{
 const t=raw as {address_hash?:unknown;type?:unknown;holders_count?:unknown;holders?:unknown;total_supply?:unknown}|null;
 if(typeof t?.address_hash!=='string'||t.address_hash.toLowerCase()!==address||!['ERC-721','ERC-1155'].includes(String(t.type)))return null;
 const source='https://robinhoodchain.blockscout.com/token/'+address;
 const field=(value:number):RadarField<number>=>({value,source,at,provider:'blockscout'});
 const holders=radarCount(t.holders_count??t.holders),supply=radarCount(t.total_supply);
 return {...(holders===undefined?{}:{holders:field(holders)}),...(supply===undefined?{}:{indexedSupply:field(supply)})};
}
export async function readExplorerState(bucket:R2Bucket|undefined){
 return (await (await bucket?.get(key))?.json<Explorer>())??{next:0,checks:{}};
}
export async function advanceRadarExplorer(bucket:R2Bucket,ids:string[],now:number,fetcher:typeof fetch){
 const prior=await bucket.get(key),s=await prior?.json<Explorer>()??{next:0,checks:{}};
 if(s.next>now)return;
 const old=s.checks;
 const pending=ids.filter(id=>(old[id]?.due??0)<=now).sort((a,b)=>{
  const boost=(id:string)=>old[id]?old[id].due:Object.hasOwn(acceptanceCases,id)?-1:0;
  return boost(a)-boost(b);
 });
 const selected=Object.keys(old).length?pending.slice(0,1):pending.slice(0,2);
 if(!selected.length)return;
 const checks=Object.fromEntries(ids.flatMap(id=>old[id]?[[id,old[id]]]:[]));
 const claim=await bucket.put(key,JSON.stringify({next:now+10*minute,checks}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return;
 let next=now+10*minute;
 for(const id of selected){
  const address=radarAddress(id);
  if(!address)continue;
  let status='unavailable',metrics=checks[id]?.metrics;
  try{
   const r=await fetcher('https://robinhoodchain.blockscout.com/api/v2/tokens/'+address,{redirect:'manual',headers:{accept:'application/json'},signal:AbortSignal.timeout(6500)});
   if(r.status===429)next=openSeaRetryAfter(r.headers,now);
   if(r.ok){
    const verified=explorerMetrics(JSON.parse(await boundedBody(r,80_000)),address,now);
    if(verified&&Object.keys(verified).length){metrics=verified;status='verified';}
    else status=verified?'no-fields':'mismatch';
   }else{status='http-'+r.status;void r.body?.cancel().catch(()=>{});}
  }catch(error){status=error instanceof Error&&error.name==='TimeoutError'?'timeout':'unavailable';}
  checks[id]={at:now,status,metrics,due:Math.max(next,now+(status==='verified'?6:1)*60*minute)};
  if(status==='http-429'||status==='http-403')break;
 }
 await bucket.put(key,JSON.stringify({next,checks}),{onlyIf:{etagMatches:claim.etag}});
}
