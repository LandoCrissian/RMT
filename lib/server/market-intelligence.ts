import {forwardAnchor} from './forward-anchor';
import {holdOpenSea,openSeaCooldown,openSeaRetryAfter} from './opensea-cooldown';
import {boundedBody} from './bounded-market-body';
import {bootstrapExpiry,collectWithOpenSeaRotation} from './opensea-rotation';
import {approvedMarkets,evaluateMarket,marketSource,safeObject,windowSeconds,type MarketPin,type MarketSnapshot,type MarketTrend} from '../market-intelligence';

const snapshotKey='intelligence/nft-market-v1.json';
const refreshInterval=30*60_000;
export const maxMarketSnapshotAge=90*60_000;
class MarketSourceError extends Error{}
export async function collectionEvents(pin:MarketPin,cut:number,key:string,read:typeof fetch=fetch){
  if(cut<=forwardAnchor.timestamp)return [];
  const lowerBound=Math.max(cut-2*windowSeconds-1,forwardAnchor.timestamp);
  const all:unknown[]=[];const cursors=new Set<string>();let cursor='';
  for(let i=0;i<4;i++){
    const url=new URL('https://api.opensea.io/api/v2/events/collection/'+pin.slug);
    url.searchParams.set('event_type','sale');url.searchParams.set('limit','100');
    url.searchParams.set('after',String(lowerBound));url.searchParams.set('before',String(cut));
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
    all.push(...body.asset_events.filter(row=>Number(safeObject(row).event_timestamp)>forwardAnchor.timestamp));
    if(!body.next)return all;
    if(body.next.length>600||cursors.has(body.next))throw new MarketSourceError('Invalid market cursor');
    cursors.add(body.next);cursor=body.next;
  }
  throw new MarketSourceError('Market period exceeded the read budget');
}

export async function collectMarket(key:string,now:number,read:typeof fetch=fetch,spacingMs=600):Promise<MarketSnapshot>{
  const cut=Math.floor(now/1000), successful:(MarketTrend|null)[]=[],failures:Record<string,number>={};
  let index=0,nextStart=0,limited=false,denied=false,requests=0,retryAt=0;
  const paced:typeof fetch=async(input,init)=>{
    const at=Math.max(Date.now(),nextStart);
    nextStart=at+spacingMs;
    if(at>Date.now())await new Promise(resolve=>setTimeout(resolve,at-Date.now()));
    if(limited)throw new MarketSourceError('rate-limit-hold');
    if(denied)throw new MarketSourceError('credential-hold');
    requests++;
    const response=await read(input,init);
    if(response.status===401||response.status===403)denied=true;
    if(response.status===429){limited=true;retryAt=Math.max(retryAt,openSeaRetryAfter(response.headers,Date.now()));}
    return response;
  };
  // Limit concurrent connections and stagger every request, including pagination.
  // A rate-limit response stops new calls for this refresh without switching keys.
  await Promise.all(Array.from({length:4},async()=>{
    while(!denied&&!limited){
      const pin=approvedMarkets[index++];
      if(!pin)return;
      try{successful.push(evaluateMarket(pin,await collectionEvents(pin,cut,key,paced),cut));}
      catch(error){const code=error instanceof MarketSourceError?error.message:'network-or-body';failures[code]=(failures[code]??0)+1;}
    }
  }));
  return {asOf:now,source:marketSource,tracked:approvedMarkets.length,covered:successful.length,
    trends:successful.length===approvedMarkets.length?successful.flatMap(x=>x?[x]:[]).sort((a,b)=>b.sales-a.sales||b.volumeEth-a.volumeEth||a.projectId.localeCompare(b.projectId)):[],failures,requests,...(retryAt?{retryAt}:{})};
}
const coverageKey='manual-v2:'+approvedMarkets.map(p=>p.slug+':'+p.contract).join(',');
type Cache={attempt:number;coverageKey?:string;snapshot?:MarketSnapshot;lastVerified?:MarketSnapshot;bootstrapUntil?:number};
const complete=(s:MarketSnapshot|undefined,now:number):s is MarketSnapshot=>!!s&&
  s.asOf<=now&&now-s.asOf<=maxMarketSnapshotAge&&s.tracked===approvedMarkets.length&&s.tracked===s.covered;
export async function refreshMarket(bucket:R2Bucket|undefined,key:string|undefined,now=Date.now(),rotationKey?:string,bootstrapMetadata?:string){
  if(!bucket||!key||!/^[A-Za-z0-9_-]{12,256}$/.test(key))return {status:'not-configured' as const};
  const cooldown=await openSeaCooldown(bucket,now);
  if(cooldown)return {status:'cooldown' as const,covered:0,tracked:approvedMarkets.length,eligible:0,retryAt:cooldown};
  const current=await bucket.get(snapshotKey),previous=current?await current.json<Cache>():{attempt:0};
  // Permit a single recovery read for a newly installed, fingerprint-bound
  // bootstrap after a 401. The normal lease and provider cooldown still apply.
  const bootstrapUntil=await bootstrapExpiry(bootstrapMetadata,key,now);
  const replaced=bootstrapUntil&&bootstrapUntil!==previous.bootstrapUntil&&previous.snapshot?.covered===0&&
    previous.snapshot.failures?.['http-401']&&!previous.snapshot.failures?.['http-429'];
  if(!replaced&&previous.coverageKey===coverageKey&&now-previous.attempt<refreshInterval){
    const s=previous.snapshot,fresh=s&&s.asOf<=now&&now-s.asOf<=maxMarketSnapshotAge;
    return {status:'recent' as const,covered:fresh?s.covered:0,tracked:approvedMarkets.length,eligible:fresh?s.trends.length:0};
  }
  const lastVerified=previous.coverageKey===coverageKey?(complete(previous.snapshot,now)?previous.snapshot:previous.lastVerified):undefined;
  const lock=await bucket.put(snapshotKey,JSON.stringify({attempt:now,coverageKey,bootstrapUntil,snapshot:previous.snapshot,lastVerified}),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
  if(!lock)return {status:'recent' as const};
  const {snapshot,rotation}=await collectWithOpenSeaRotation(bucket,key,rotationKey,now,token=>collectMarket(token,now),fetch,bootstrapMetadata);
  if(snapshot.retryAt)await holdOpenSea(bucket,snapshot.retryAt).catch(()=>{});
  const saved=await bucket.put(snapshotKey,JSON.stringify({attempt:now,coverageKey,bootstrapUntil,snapshot,lastVerified:snapshot.covered===snapshot.tracked?undefined:lastVerified}),{onlyIf:{etagMatches:lock.etag}});
  if(saved&&rotation?.status==='rotated'){
    console.info('RMT OpenSea credential replacement verified',{expiresAt:rotation.expiresAt,covered:snapshot.covered,tracked:snapshot.tracked});
  }
  return {status:snapshot.covered===snapshot.tracked?'observed' as const:'incomplete' as const,covered:snapshot.covered,tracked:snapshot.tracked,eligible:snapshot.trends.length,failures:snapshot.failures,requests:snapshot.requests,...(rotation?{rotation}:{})};
}
export async function readMarket(bucket:R2Bucket|undefined,now=Date.now()){
  const object=await bucket?.get(snapshotKey);
  if(!object)return null;
  const {snapshot,lastVerified,coverageKey:storedKey}=await object.json<Cache>();
  return storedKey===coverageKey?(complete(snapshot,now)?snapshot:complete(lastVerified,now)?lastVerified:null):null;
}

export async function readMarketHealth(bucket:R2Bucket|undefined,now:number){
 const row=await bucket?.get(snapshotKey);
 const cache=await row?.json<Cache>();
 if(!cache||cache.coverageKey!==coverageKey)return null;
 const snapshot=cache.snapshot;
 return {at:Number.isSafeInteger(snapshot?.asOf)?snapshot!.asOf:null,covered:Number.isSafeInteger(snapshot?.covered)?snapshot!.covered:0,
   tracked:approvedMarkets.length,fresh:complete(snapshot,now)||complete(cache.lastVerified,now),limited:!!(snapshot?.failures?.['http-429']||snapshot?.failures?.['rate-limit-hold'])};
}
