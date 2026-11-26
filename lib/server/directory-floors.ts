import {holdOpenSea,openSeaCooldown,openSeaRetryAfter} from './opensea-cooldown';
import {refreshDirectoryUsd} from './directory-usd';
import {robinhoodEth,safeObject} from '../market-intelligence';
import {directoryFloorBatch,directoryFloorMarkets,type DirectoryFloorMarket} from '../directory-floor-markets';
import {floorMaxAge,validFloorQuote,validFloorPoint,appendFloorPoints,lastKnownFloorAge,type FloorPoint,type FloorQuote} from '../directory-floor-label';
import {boundedBody} from './bounded-market-body';
import {readOpenSeaCredential} from './opensea-rotation';

const cacheKey='intelligence/directory-floors-v1.json';
const attemptInterval=30*60_000;
const fallbackInterval=75*60_000;
const validChain=new Set(['robinhood','robinhood_chain','robinhood-chain']);
const asString=(value:unknown)=>typeof value==='string'?value.toLowerCase():'';
const signedSeaport='0x0000000000000068f116a894984e2db1123eb395';
type Cache={attempt:number;next?:string;quotes:Record<string,FloorQuote>;history?:Record<string,FloorPoint[]>};

function integer(raw:unknown){
 if(typeof raw==='number'&&Number.isSafeInteger(raw)&&raw>=0)return String(raw);
 return typeof raw==='string'&&/^\d{1,30}$/.test(raw)?raw:null;
}

export function bestFloor(payload:unknown,pin:DirectoryFloorMarket,observedAt:number):FloorQuote|null{
 // Ask for exactly one row and never skip the cheapest row in favour of a more expensive one.
 const {listings}=safeObject(payload);
 if(!Array.isArray(listings)||listings.length!==1)return null;
 const listing=safeObject(listings[0]), asset=safeObject(listing.asset);
 const current=safeObject(safeObject(listing.price).current);
 const params=safeObject(safeObject(listing.protocol_data).parameters);
 const nft=safeObject(Array.isArray(params.offer)&&params.offer.length===1?params.offer[0]:null);
 const start=Number(integer(params.startTime??params.start_time)),end=Number(integer(params.endTime??params.end_time));
 const amount=integer(current.value);
 if(!validChain.has(asString(listing.chain))||asString(listing.protocol_address)!==signedSeaport||
  (listing.status!==undefined&&asString(listing.status)!=='active')||listing.is_private_listing===true||
  (asset.contract!==undefined&&asString(asset.contract)!==pin.contract)||asString(nft.token)!==pin.contract||
  integer(nft.itemType??nft.item_type)!=='2'||integer(nft.startAmount??nft.start_amount)!=='1'||integer(nft.endAmount??nft.end_amount)!=='1'||
  !start||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start*1000>observedAt||end*1000<=observedAt||
  current.currency!=='ETH'||integer(current.decimals)!=='18'||!amount||!(/^[1-9]\d{0,29}$/.test(amount)))return null;
 if(!Array.isArray(params.consideration)||!params.consideration.length||params.consideration.length>20)return null;
 let total=BigInt(0);
 for(const item of params.consideration){
  const payment=safeObject(item),a=integer(payment.startAmount??payment.start_amount),b=integer(payment.endAmount??payment.end_amount);
  if(integer(payment.itemType??payment.item_type)!=='0'||asString(payment.token)!==robinhoodEth||!a||!b||a!==b)return null;
  total+=BigInt(a);
 }
 if(total!==BigInt(amount))return null;
 return {wei:amount,observedAt,expiresAt:Math.min(end*1000,observedAt+floorMaxAge)};
}

export async function collectDirectoryFloors(token:string,now:number,read:typeof fetch=fetch,spacing=450,nextProject?:string){
 const batch=directoryFloorBatch(nextProject);
 const checked:string[]=[];
 let denied=false;
 let index=0,next=0,limited=false,failures=0,covered=0,requests=0,retryAt=0;
 const deadline=AbortSignal.timeout(24_000);
 const quotes:Record<string,FloorQuote>={};
 await Promise.all(Array.from({length:3},async()=>{
  for(;;){
   const pin=batch.pins[index++]; if(!pin||limited||deadline.aborted)return;
   const at=Math.max(Date.now(),next);next=at+spacing;
   if(at>Date.now())await new Promise(resolve=>setTimeout(resolve,at-Date.now()));
   if(limited||deadline.aborted)return;
   const url=new URL('https://api.opensea.io/api/v2/listings/collection/'+pin.slug+'/best');
   url.searchParams.set('limit','1');
   url.searchParams.set('include_private_listings','false');
   try{
    requests++;
    checked.push(pin.projectId);
    const response=await read(url,{headers:{accept:'application/json','x-api-key':token},redirect:'manual',signal:AbortSignal.any([deadline,AbortSignal.timeout(4500)])});
    if(!response.ok){if(response.status===429)retryAt=Math.max(retryAt,openSeaRetryAfter(response.headers,Date.now()));if(response.status===401||response.status===403)denied=true;if(response.status===429||denied)limited=true;void response.body?.cancel().catch(()=>{});failures++;continue;}
    if(!/^application\/(?:[\w.+-]+\+)?json\b/i.test(response.headers.get('content-type')??'')){void response.body?.cancel().catch(()=>{});failures++;continue;}
    const payload=JSON.parse(await boundedBody(response,256_000));
    if(!Array.isArray(safeObject(payload).listings)||payload.listings.length>1){failures++;continue;}
    covered++;
    const q=bestFloor(payload,pin,now);if(q)quotes[pin.projectId]=q;
   }catch{failures++;}
  }
 }));
 return {covered,tracked:batch.pins.length,totalTracked:directoryFloorMarkets.length,quotes,failures,limited,denied,requests,retryAt,checked,next:batch.nextAfter(requests)};
}

export async function refreshDirectoryFloors(bucket:R2Bucket|undefined,bootstrap:string|undefined,secret:string|undefined,now=Date.now(),backstop=false){
 if(!bucket)return {status:'not-configured'};
 const prior=await bucket.get(cacheKey),saved=await prior?.json<Cache>();
 if(saved&&now-saved.attempt<(backstop?fallbackInterval:attemptInterval))return {status:'recent'};
 const cooldown=await openSeaCooldown(bucket,now);
 if(cooldown)return {status:'cooldown',retryAt:cooldown};
 const token=await readOpenSeaCredential(bucket,bootstrap,secret,now);
 if(!token)return {status:'not-configured'};
 const claim=await bucket.put(cacheKey,JSON.stringify({attempt:now,next:saved?.next,quotes:saved?.quotes??{},history:saved?.history}),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return {status:'recent'};
 const [result,rate]=await Promise.all([collectDirectoryFloors(token,now,fetch,450,saved?.next),refreshDirectoryUsd(bucket,now).catch(()=>null)]);
 const {quotes,covered,tracked,totalTracked,failures,limited,requests}=result;
 if(result.retryAt)await holdOpenSea(bucket,result.retryAt).catch(()=>{});
 // Preserve unattempted quotes only until their original expiration. A rechecked
 // project requires a new validated quote to remain current.
 const checked=new Set(result.checked);
 const currentQuotes={...quotes};
 const history:Record<string,FloorPoint[]>={};
 for(const pin of directoryFloorMarkets){
  const id=pin.projectId,q=quotes[id];
  let previous=(saved?.history?.[id]??[]).filter(p=>validFloorPoint(p,now));
  const old=saved?.quotes?.[id];
  if(!checked.has(id)&&validFloorQuote(old,now))currentQuotes[id]=old!;
  if(!previous.length&&validFloorPoint(old,now)&&(!q||old.observedAt<q.observedAt))previous=[old];
  const points=q?appendFloorPoints(previous,{...q,...(rate?{usdCentsPerEth:rate.centsPerEth}:{})},now):previous;
  if(points.length)history[id]=points;
 }
 const written=await bucket.put(cacheKey,JSON.stringify({attempt:now,next:result.next,quotes:currentQuotes,history}),{onlyIf:{etagMatches:claim.etag}});
 if(written)console.info('RMT directory floors refreshed',{covered,tracked,totalTracked,eligible:Object.keys(quotes).length,failures,limited});
 return written?{status:result.denied?'credential-rejected':limited?'limited':'observed',covered,tracked,totalTracked,eligible:Object.keys(quotes).length,failures,requests}:{status:'unavailable'};
}

export async function readDirectoryFloorSnapshot(bucket:R2Bucket|undefined,now=Date.now()){
 const object=await bucket?.get(cacheKey),cache=await object?.json<Cache>();
 const quotes:Record<string,FloorQuote>={},lastKnown:Record<string,FloorPoint>={};
 for(const pin of directoryFloorMarkets){
  const q=cache?.quotes?.[pin.projectId];
  if(validFloorQuote(q,now))quotes[pin.projectId]={wei:q.wei,observedAt:q.observedAt,expiresAt:q.expiresAt};
  else {
   const previous=cache?.history?.[pin.projectId]?.at(-1)??q;
   if(validFloorPoint(previous,now)&&now-previous.observedAt<lastKnownFloorAge)lastKnown[pin.projectId]=previous;
  }
 }
 return {quotes,lastKnown,backstopDue:!cache||now-cache.attempt>=fallbackInterval};
}

export async function readDirectoryFloors(bucket:R2Bucket|undefined,now=Date.now()){
 return (await readDirectoryFloorSnapshot(bucket,now)).quotes;
}

export async function readProjectFloorHistory(bucket:R2Bucket|undefined,id:string,now=Date.now()){
 if(!directoryFloorMarkets.some(pin=>pin.projectId===id))return [];
 const object=await bucket?.get(cacheKey),saved=await object?.json<Cache>();
 const points=(saved?.history?.[id]??[]).filter(p=>validFloorPoint(p,now)).slice(-336);
 const current=saved?.quotes?.[id];
 if(validFloorPoint(current,now)&&(!points.length||points.at(-1)!.observedAt<current.observedAt))points.push(current);
 return points;
}
