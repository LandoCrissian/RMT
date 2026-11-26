import {holdOpenSea,openSeaCooldown,openSeaRetryAfter} from './opensea-cooldown';
import {advanceNftPaper} from './lammb-nft-paper';
import {boundedBody} from './bounded-market-body';
import {readOpenSeaCredential} from './opensea-rotation';
import {discoverySlugs,hour,parseRadarDrop,radarPins,retention,type Drop,type Radar} from '../lammb-mint-radar';
const key='intelligence/lammb-mint-radar-v1.json';
const blank=():Radar=>({attempt:0,completeAt:0,retryAt:0,frames:[],status:'waiting',feedOk:0,detailOk:0,limit:null,quota:null});
export async function readMintRadar(bucket:R2Bucket|undefined,now:number){
 const o=await bucket?.get(key);
 const r=o?await o.json<Radar>():blank();
 return {r:{...r,frames:r.frames.filter(f=>f.at<=now&&now-f.at<retention)},etag:o?.etag};
}
export async function refreshMintRadar(bucket:R2Bucket|undefined,bootstrap:string|undefined,rotation:string|undefined,now=Date.now(),read:typeof fetch=fetch){
 if(!bucket)return;
 const storage=bucket;
 const {r,etag}=await readMintRadar(bucket,now);
 if(now-r.attempt<hour||now<r.retryAt||await openSeaCooldown(bucket,now))return;
 const token=await readOpenSeaCredential(bucket,bootstrap,rotation,now);
 if(!token)return;
 const lease=await bucket.put(key,JSON.stringify({...r,attempt:now}),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'}});
 if(!lease)return;
 const state={...r,attempt:now,status:'unavailable',feedOk:0,detailOk:0};
 let code='unavailable',calls=0,stopped=false;
 const deadline=Date.now()+22_000;
 async function get(path:string){
  if(stopped||calls++>=6||Date.now()>=deadline)return null;
  try{
   const rs=await read('https://api.opensea.io/api/v2/drops'+path,{headers:{'x-api-key':token!,accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(3400)});
   for(const [field,header] of [['limit','x-ratelimit-limit'],['quota','x-ratelimit-remaining']] as const){const h=rs.headers.get(header);if(h&&/^\d{1,8}$/.test(h))state[field]=Number(h);}
   if(!rs.ok){
    code='http-'+rs.status;
    if(rs.status===429){
     state.retryAt=Math.max(now+hour,openSeaRetryAfter(rs.headers,now));
     stopped=true;await holdOpenSea(storage,state.retryAt);
    }
    if([401,403,429].includes(rs.status))stopped=true;
    void rs.body?.cancel().catch(()=>{});return null;
   }
   if(state.quota!==null&&state.quota<10)stopped=true;
   return JSON.parse(await boundedBody(rs,350_000)) as unknown;
  }catch{return null;}
 }
 const found=new Set<string>();
 for(const type of ['upcoming','featured']){
  const z=discoverySlugs(await get('?chains=robinhood&limit=12&type='+type));
  if(z){state.feedOk++;z.forEach(x=>found.add(x));}
 }
 const newSlugs=[...found].filter(s=>!radarPins.includes(s));
 const rotationIndex=newSlugs.length?Math.floor(now/hour)%newSlugs.length:0;
 const candidates=[...newSlugs.slice(rotationIndex),...newSlugs.slice(0,rotationIndex)].slice(0,2).concat(radarPins).slice(0,4);
 const latest:Drop[]=[];
 for(const slug of candidates){
  const drop=parseRadarDrop(await get('/'+slug),slug,now);
  if(drop){latest.push(drop);state.detailOk++;}
 }
 if(latest.length||state.feedOk){
  state.completeAt=now;state.status=latest.length?'observed':'no-verified-records';
  // History uses only records still confirmed in the latest successful detail fetch.
  // Keep at most 8 frames; disappearances are not persisted as currently mintable.
  const pins=new Set(latest.map(d=>d.slug+':'+d.contract));
  state.frames=[{at:now,drops:latest},...r.frames.map(f=>({...f,drops:f.drops.filter(d=>pins.has(d.slug+':'+d.contract))})).filter(f=>f.drops.length)].slice(0,8);
 }else state.status=code;
 const saved=await bucket.put(key,JSON.stringify(state),{onlyIf:{etagMatches:lease.etag}});
 if(saved&&['observed','no-verified-records'].includes(state.status))await advanceNftPaper(bucket,state,bootstrap,rotation).catch(()=>undefined);
}
