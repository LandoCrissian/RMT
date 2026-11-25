import {approvedMarkets,evaluateMarket,marketSource,safeObject,windowSeconds,type MarketPin,type MarketSnapshot,type MarketTrend} from '../market-intelligence';

const snapshotKey='intelligence/nft-market-v1.json';
const refreshInterval=30*60_000;
export const maxMarketSnapshotAge=90*60_000;
const limitBytes=2_000_000;
class MarketSourceError extends Error{}

export async function boundedBody(response:Response,max=limitBytes){
  if(!response.ok||!response.body)throw new Error('Source unavailable');
  const r=response.body.getReader(),parts:Uint8Array[]=[];let size=0;
  try{
    for(;;){const next=await r.read();if(next.done)break;
      size+=next.value.byteLength;if(size>max)throw new Error('Source exceeds size limit');parts.push(next.value);
    }
  }finally{await r.cancel().catch(()=>{});}
  const out=new Uint8Array(size);let offset=0;
  for(const part of parts){out.set(part,offset);offset+=part.length;}
  return new TextDecoder('utf-8',{fatal:true}).decode(out);
}
export async function collectionEvents(pin:MarketPin,cut:number,key:string,read:typeof fetch=fetch){
  const all:unknown[]=[];const cursors=new Set<string>();let cursor='';
  for(let i=0;i<4;i++){
    const url=new URL('https://api.opensea.io/api/v2/events/collection/'+pin.slug);
    url.searchParams.set('event_type','sale');url.searchParams.set('limit','100');
    url.searchParams.set('after',String(cut-2*windowSeconds-1));url.searchParams.set('before',String(cut));
    if(cursor)url.searchParams.set('next',cursor);
    // Workers supports manual redirects; reject 3xx without forwarding credentials.
    const r=await read(url,{headers:{accept:'application/json','x-api-key':key},redirect:'manual',signal:AbortSignal.timeout(4500)});
    if(!r.ok)throw new MarketSourceError('http-'+r.status);
    if(!/^application\/(?:[\w.+-]+\+)?json\b/i.test(r.headers.get('content-type')??''))throw new MarketSourceError('content-type');
    const body=safeObject(JSON.parse(await boundedBody(r)));
    if(!Array.isArray(body.asset_events)||body.asset_events.length>100||!Object.hasOwn(body,'next')||
      (body.next!==null&&(typeof body.next!=='string'||!body.next.trim()))||
      (body.asset_events.length>0&&body.asset_events.every(row=>{const r=safeObject(row);return r.event_type!=='sale'||typeof r.payment!=='object';})))
      throw new MarketSourceError('Unknown market response');
    all.push(...body.asset_events);
    if(!body.next)return all;
    if(body.next.length>600||cursors.has(body.next))throw new MarketSourceError('Invalid market cursor');
    cursors.add(body.next);cursor=body.next;
  }
  throw new MarketSourceError('Market period exceeded the read budget');
}

export async function collectMarket(key:string,now:number,read:typeof fetch=fetch):Promise<MarketSnapshot>{
  const cut=Math.floor(now/1000), result=await Promise.allSettled(approvedMarkets.map(async pin=>evaluateMarket(pin,await collectionEvents(pin,cut,key,read),cut)));
  const valid=result.filter((v):v is PromiseFulfilledResult<MarketTrend|null>=>v.status==='fulfilled');
  const failures:Record<string,number>={};
  for(const row of result)if(row.status==='rejected'){
    const code=row.reason instanceof MarketSourceError?row.reason.message:'network-or-body';
    failures[code]=(failures[code]??0)+1;
  }
  // Never rank a subset after an outage or truncated response.
  return {asOf:now,source:marketSource,tracked:approvedMarkets.length,covered:valid.length,
    trends:valid.length===approvedMarkets.length?valid.flatMap(x=>x.value?[x.value]:[]).sort((a,b)=>b.sales-a.sales||b.volumeEth-a.volumeEth||a.projectId.localeCompare(b.projectId)):[],failures};
}
const coverageKey='manual-v2:'+approvedMarkets.map(p=>p.slug+':'+p.contract).join(',');
type Cache={attempt:number;coverageKey?:string;snapshot?:MarketSnapshot};
export async function refreshMarket(bucket:R2Bucket|undefined,key:string|undefined,now=Date.now()){
  if(!bucket||!key||!/^[A-Za-z0-9_-]{12,256}$/.test(key))return {status:'not-configured' as const};
  const current=await bucket.get(snapshotKey),previous=current?await current.json<Cache>():{attempt:0};
  if(previous.coverageKey===coverageKey&&now-previous.attempt<refreshInterval){
    const s=previous.snapshot,fresh=s&&s.asOf<=now&&now-s.asOf<=maxMarketSnapshotAge;
    return {status:'recent' as const,covered:fresh?s.covered:0,tracked:approvedMarkets.length,eligible:fresh?s.trends.length:0};
  }
  const lock=await bucket.put(snapshotKey,JSON.stringify({attempt:now,coverageKey,snapshot:previous.snapshot}),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
  if(!lock)return {status:'recent' as const};
  const snapshot=await collectMarket(key,now);
  await bucket.put(snapshotKey,JSON.stringify({attempt:now,coverageKey,snapshot}),{onlyIf:{etagMatches:lock.etag}});
  return {status:snapshot.covered===snapshot.tracked?'observed' as const:'incomplete' as const,covered:snapshot.covered,tracked:snapshot.tracked,eligible:snapshot.trends.length,failures:snapshot.failures};
}
export async function readMarket(bucket:R2Bucket|undefined,now=Date.now()){
  const object=await bucket?.get(snapshotKey);
  if(!object)return null;
  const {snapshot}=await object.json<Cache>();
  return snapshot&&snapshot.asOf<=now&&now-snapshot.asOf<=maxMarketSnapshotAge&&snapshot.tracked===approvedMarkets.length&&snapshot.tracked===snapshot.covered?snapshot:null;
}
