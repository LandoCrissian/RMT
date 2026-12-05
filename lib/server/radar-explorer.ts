import {parseBlock,publicMintChain,tag} from './lammb-rpc';
import {radarAddress,radarCount,type RadarField,type RadarMetrics} from '../radar-intelligence';
import {boundedBody} from './bounded-market-body';
import {openSeaRetryAfter} from './opensea-cooldown';

const key='intelligence/radar-explorer-v6.json', minute=60_000;
export const acceptanceCases:Record<string,string>={
 'chain-4663-b8d0f61e29f1e465a0deb088c5f71660a8326632':'fomo-bulls-club',
 'chain-4663-2616d8e1e5875fdabcc29c540390c8d942dc7691':'apegirlsmutant',
};
type Explorer={next:number;blockedUntil?:number;checks:Record<string,{at:number;due:number;status:string;metrics?:RadarMetrics}>};
export function explorerMetrics(raw:unknown,address:string,at:number):RadarMetrics|null{
 const t=raw as {address_hash?:unknown;type?:unknown;holders_count?:unknown;holders?:unknown;total_supply?:unknown}|null;
 if(typeof t?.address_hash!=='string'||t.address_hash.toLowerCase()!==address||!['ERC-721','ERC-1155'].includes(String(t.type)))return null;
 const source='https://robinhoodchain.blockscout.com/token/'+address;
 const field=(value:number):RadarField<number>=>({value,source,at,provider:'blockscout'});
 const holders=radarCount(t.holders_count??t.holders),supply=radarCount(t.total_supply);
 const metrics:RadarMetrics={};
 if(supply!==undefined)metrics.indexedSupply=field(supply);
 if(holders!==undefined&&(t.type!=='ERC-721'||supply===undefined||holders<=supply))metrics.holders=field(holders);
 return metrics;
}
export async function readExplorerState(bucket:R2Bucket|undefined){
 return (await (await bucket?.get(key))?.json<Explorer>())??{next:0,checks:{}};
}
async function chainSupply(ids:string[]){
 return publicMintChain(async(rpc,head)=>{
  const block=tag(head.number),source='https://robinhoodchain.blockscout.com/block/'+head.number;
  const field=(value:number):RadarField<number>=>({value,at:head.timestamp*1000,source,provider:'chain'});
  const rows=await Promise.all(ids.map(async id=>{
   const address=radarAddress(id)!;
   const read=async (data:string)=>{
    const x=await rpc('eth_call',[{to:address,data,gas:'0x493e0'},block],true).catch(()=>null);
    return typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)?radarCount(Number(BigInt(x))):undefined;
   };
   const [total,max]=await Promise.all([read('0x18160ddd'),read('0xd5abeb01')]);
   const metrics:RadarMetrics={...(total===undefined?{}:{onChainSupply:field(total)}),
    ...(max&&max>=(total??0)?{maximum:field(max)}:{})};
   return [id,metrics] as const;
  }));
  if(parseBlock(await rpc('eth_getBlockByNumber',[block,false])).hash!==head.hash)throw Error('block changed');
  return rows;
 });
}
export async function advanceRadarExplorer(bucket:R2Bucket,ids:string[],now:number,fetcher:typeof fetch){
 const prior=await bucket.get(key),s=await prior?.json<Explorer>()??{next:0,checks:{}};
 if(s.next>now)return;
 const old=s.checks;
 const pending=ids.filter(id=>(old[id]?.due??0)<=now).sort((a,b)=>{
  const boost=(id:string)=>old[id]?old[id].due:Object.hasOwn(acceptanceCases,id)?-1:0;
  return boost(a)-boost(b);
 });
 const bootstrap=ids.filter(id=>Object.hasOwn(acceptanceCases,id)&&!old[id]?.metrics?.onChainSupply&&!old[id]?.metrics?.indexedSupply&&
  (!old[id]||old[id].status==='http-403'));
 const selected=bootstrap.length?bootstrap.slice(0,2):pending.slice(0,1);
 if(!selected.length)return;
 const checks=Object.fromEntries(ids.flatMap(id=>old[id]?[[id,old[id]]]:[]));
 const claim=await bucket.put(key,JSON.stringify({next:now+10*minute,checks,blockedUntil:s.blockedUntil}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return;
 let next=now+10*minute,blockedUntil=Math.max(s.blockedUntil??0,...Object.values(old).filter(x=>x.status==='http-403').map(x=>x.at+60*minute));
 for(const id of selected){
  const address=radarAddress(id);
  if(!address)continue;
  let status='unavailable',metrics=checks[id]?.metrics;
  try{
   if(blockedUntil>now)throw Error('provider hold');
   const r=await fetcher('https://robinhoodchain.blockscout.com/api/v2/tokens/'+address,{redirect:'manual',headers:{accept:'application/json'},signal:AbortSignal.timeout(6500)});
   if(r.status===429)blockedUntil=openSeaRetryAfter(r.headers,now);
   if(r.status===403)blockedUntil=now+60*minute;
   if(r.ok){
    const verified=explorerMetrics(JSON.parse(await boundedBody(r,80_000)),address,now);
    if(verified&&Object.keys(verified).length){metrics=verified;status='verified';}
    else status=verified?'no-fields':'mismatch';
   }else{status='http-'+r.status;void r.body?.cancel().catch(()=>{});}
  }catch(error){status=error instanceof Error&&error.name==='TimeoutError'?'timeout':'unavailable';}
  checks[id]={at:now,status,metrics,due:Math.max(next,now+(status==='verified'?6:1)*60*minute)};

 }
 const fallback=selected.filter(id=>Object.hasOwn(acceptanceCases,id)&&!checks[id]?.metrics?.indexedSupply);
 if(fallback.length){
  try{
   for(const [id,metrics] of await chainSupply(fallback))if(Object.keys(metrics).length){
    checks[id].metrics={...checks[id].metrics,...metrics};checks[id].status='verified-chain';
    checks[id].due=now+60*minute;
   }
  }catch{/* The provider result keeps its own timestamp. */}
 }
 await bucket.put(key,JSON.stringify({next,checks,blockedUntil}),{onlyIf:{etagMatches:claim.etag}});
}
