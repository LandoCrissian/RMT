import {directoryFloorMarkets,type DirectoryFloorMarket} from '../directory-floor-markets';
import {robinhoodWeth,safeObject} from '../market-intelligence';
import {floorMaxAge} from '../directory-floor-label';
import {noOffersMaxAge,validOffer,type OfferObservation} from '../directory-offer';
import {boundedBody} from './bounded-market-body';
import {holdOpenSea,openSeaCooldown,openSeaRetryAfter} from './opensea-cooldown';
import {readOpenSeaCredential} from './opensea-rotation';

const key='intelligence/directory-offers-v1.json';
// Four quarter-hour slots cover all 33 pins before active quotes reach their 70-minute TTL.
const interval=12*60_000, batchSize=9;
const supportedChains=new Set(['robinhood','robinhood_chain','robinhood-chain']);
const seaport='0x0000000000000068f116a894984e2db1123eb395';
type Cache={attempt:number;next:number;quotes:Record<string,OfferObservation>};
const lower=(x:unknown)=>typeof x==='string'?x.toLowerCase():'';
const integer=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0?String(x):typeof x==='string'&&/^\d{1,30}$/.test(x)?x:null;
const validAmount=(x:string|null):x is string=>!!x&&/^[1-9]\d{0,29}$/.test(x);
const phase=(x:Record<string,unknown>,camel:string,snake:string)=>integer(x[camel]??x[snake]);

/** Collection (not NFT or trait) endpoint, ranked by the provider. Validate the
 * first row only so a skipped higher offer is never replaced by a lower quote. */
export function bestCollectionOffer(payload:unknown,pin:DirectoryFloorMarket,observedAt:number):OfferObservation|null{
 const result=safeObject(payload);
 if(!Array.isArray(result.offers)||result.offers.length>1)return null;
 if(!result.offers.length)return result.next?null:{kind:'none',observedAt,expiresAt:observedAt+noOffersMaxAge};
 const order=safeObject(result.offers[0]),price=safeObject(order.price);
 const criteria=safeObject(order.criteria),collection=safeObject(criteria.collection);
 const params=safeObject(safeObject(order.protocol_data).parameters);
 const scope=(x:unknown)=>x!=null&&(!Array.isArray(x)||x.length>0);
 if(!supportedChains.has(lower(order.chain))||lower(order.protocol_address)!==seaport||
  (order.status!==undefined&&lower(order.status)!=='active')||order.is_private_listing===true||
  (collection.slug!==undefined&&lower(collection.slug)!==pin.slug)||scope(criteria.trait)||scope(criteria.traits)||scope(criteria.numeric_traits)||scope(criteria.numericTraits)||
  lower(price.currency)!=='weth'||integer(price.decimals)!=='18')return null;
 if(order.remaining_quantity!==undefined&&!validAmount(integer(order.remaining_quantity)))return null;
 const start=Number(phase(params,'startTime','start_time')),end=Number(phase(params,'endTime','end_time'));
 if(!start||!Number.isSafeInteger(start*1000)||!Number.isSafeInteger(end*1000)||start*1000>observedAt||end*1000<=observedAt)return null;
 if(!Array.isArray(params.offer)||params.offer.length!==1||!Array.isArray(params.consideration)||params.consideration.length<1||params.consideration.length>20)return null;
 const pay=safeObject(params.offer[0]),nft=safeObject(params.consideration[0]);
 const amount=phase(pay,'startAmount','start_amount'),qty=phase(nft,'startAmount','start_amount');
 if(phase(pay,'itemType','item_type')!=='1'||lower(pay.token)!==robinhoodWeth||!validAmount(amount)||amount!==phase(pay,'endAmount','end_amount')||amount!==integer(price.value)||
  phase(nft,'itemType','item_type')!=='4'||lower(nft.token)!==pin.contract||
  !/^0+$/.test(String(nft.identifierOrCriteria??nft.identifier_or_criteria??''))||!validAmount(qty)||qty!==phase(nft,'endAmount','end_amount')||
  params.consideration.slice(1).some(item=>{const fee=safeObject(item);return phase(fee,'itemType','item_type')!=='1'||lower(fee.token)!==robinhoodWeth;}))return null;
 const total=BigInt(amount),units=BigInt(qty);
 if(total%units!==BigInt(0)||total<units)return null;
 return {kind:'offer',wei:String(total/units),observedAt,expiresAt:Math.min(end*1000,observedAt+floorMaxAge)};
}

export async function readDirectoryOfferSnapshot(bucket:R2Bucket|undefined,now:number){
 const row=await bucket?.get(key),saved=await row?.json<Cache>();
 const quotes:Record<string,OfferObservation>={};
 for(const {projectId} of directoryFloorMarkets){const q=saved?.quotes[projectId];if(validOffer(q,now))quotes[projectId]=q;}
 return {quotes,due:!saved||now-saved.attempt>=interval};
}

export async function refreshDirectoryOffers(bucket:R2Bucket|undefined,bootstrap:string|undefined,secret:string|undefined,now=Date.now(),read:typeof fetch=fetch){
 if(!bucket)return {status:'not-configured' as const};
 const prior=await bucket.get(key),saved=await prior?.json<Cache>();
 if(saved&&now-saved.attempt<interval)return {status:'recent' as const};
 const cooldown=await openSeaCooldown(bucket,now);
 if(cooldown)return {status:'cooldown' as const};
 const token=await readOpenSeaCredential(bucket,bootstrap,secret,now);if(!token)return {status:'not-configured' as const};
 const next=Number.isSafeInteger(saved?.next)&&saved!.next>=0?saved!.next%directoryFloorMarkets.length:0;
 const quotes=Object.fromEntries(Object.entries(saved?.quotes??{}).filter(([,q])=>validOffer(q,now)));
 const lease=await bucket.put(key,JSON.stringify({attempt:now,next,quotes}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!lease)return {status:'recent' as const};
 let processed=0,covered=0,verified=0;
 let status:'observed'|'limited'|'credential-rejected'='observed';
 const deadline=AbortSignal.timeout(17_000);
 for(;processed<Math.min(batchSize,directoryFloorMarkets.length)&&!deadline.aborted;){
  if(processed)await new Promise(resolve=>setTimeout(resolve,600));
  if(deadline.aborted)break;
  const pin=directoryFloorMarkets[(next+processed++)%directoryFloorMarkets.length];
  const url=new URL('https://api.opensea.io/api/v2/offers/collection/'+pin.slug);
  url.searchParams.set('limit','1');
  try{
   const response=await read(url,{headers:{accept:'application/json','x-api-key':token},redirect:'manual',signal:AbortSignal.any([deadline,AbortSignal.timeout(2300)])});
   if(response.status===429){status='limited';void response.body?.cancel().catch(()=>{});await holdOpenSea(bucket,openSeaRetryAfter(response.headers,Date.now())).catch(()=>{});break;}
   if(response.status===401||response.status===403){status='credential-rejected';void response.body?.cancel().catch(()=>{});break;}
   if(!response.ok||!/^application\/(?:[\w.+-]+\+)?json\b/i.test(response.headers.get('content-type')??'')){void response.body?.cancel().catch(()=>{});continue;}
   const payload=JSON.parse(await boundedBody(response,128_000));
   if(!Array.isArray(payload?.offers)||payload.offers.length>1)continue;
   covered++;
   const quote=bestCollectionOffer(payload,pin,Date.now());
   if(quote){quotes[pin.projectId]=quote;verified++;}
   else delete quotes[pin.projectId];
  }catch{/* Provider or response validation failed. Keep an observation only through its original expiry. */}
 }
 const written=await bucket.put(key,JSON.stringify({attempt:now,next:(next+processed)%directoryFloorMarkets.length,quotes}),{onlyIf:{etagMatches:lease.etag}});
 const outcome=status==='observed'&&covered<processed?'incomplete':status;
 return {status:written&&processed>0?outcome:'unavailable',processed,covered,verified};
}
