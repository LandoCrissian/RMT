import {defaultLibraryPreferences,libraryPreferences,type LibraryDashboardData} from '../library-dashboard';
import {InputError} from '../submission-validation';
import {catalog} from './repository';
import {savedLibrary} from './library';
import {followedProjects} from './following';
import {publicActivity} from './activity';
import {discoveryEvents} from './calendar';
import {readDirectoryFloorSnapshot} from './directory-floors';
import {readDirectoryOfferSnapshot} from './directory-offers';
import {readDirectoryUsdSnapshot} from './directory-usd';
import {readMarket} from './market-intelligence';
import {dedupePulseEvents,pulseMarket} from '../pulse';

const empty=()=>({revision:0,preferences:defaultLibraryPreferences,seenAt:null as number|null});
async function storageKey(account:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(account));
 return 'library/preferences-v1/'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')+'.json';
}
async function libraryDocument(bucket:R2Bucket,key:string){
 const object=await bucket.get(key);
 if(!object)return {object,data:empty()};
 const raw=await object.json<ReturnType<typeof empty>>();
 const preferences=libraryPreferences(raw?.preferences);
 if(!preferences||!Number.isSafeInteger(raw.revision)||raw.revision<0||
   !(raw.seenAt===null||Number.isSafeInteger(raw.seenAt)&&raw.seenAt>0))throw new InputError('Library preferences are unavailable.',503);
 return {object,data:{revision:raw.revision,seenAt:raw.seenAt,preferences}};
}
export async function saveLibraryDashboard(bucket:R2Bucket|undefined,account:string,value:unknown,now=Date.now()){
 if(!bucket)throw new InputError('Library sync is unavailable.',503);
 if(!value||typeof value!=='object'||Array.isArray(value))throw new InputError('Invalid library preferences.');
 const body=value as Record<string,unknown>,seen=body.action==='visit';
 const preferences=seen?null:libraryPreferences(body.preferences);
 if(seen?Object.keys(body).length!==2||typeof body.asOf!=='number'||!Number.isSafeInteger(body.asOf)||body.asOf<now-300_000||body.asOf>now:
   body.action!=='preferences'||Object.keys(body).length!==3||!Number.isSafeInteger(body.revision)||!preferences)
    throw new InputError('Invalid library preferences.');
 const key=await storageKey(account);
 for(let i=0;i<3;i++){
  const {object,data}=await libraryDocument(bucket,key);
  if(seen&&data.seenAt!==null&&data.seenAt>=(body.asOf as number))return data;
  if(!seen&&body.revision!==data.revision)throw new InputError('Library preferences changed on another device. Refresh to continue.',409);
  const updated=seen?{...data,seenAt:body.asOf as number}:{...data,revision:data.revision+1,preferences:preferences!};
  if(await bucket.put(key,JSON.stringify(updated),{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}}))return updated;
 }
 throw new InputError('Library preferences changed on another device. Refresh to continue.',409);
}
export async function libraryDashboard(db:D1Database,bucket:R2Bucket|undefined,account:string|null,deviceIds:string[],deviceSeen:number|null,asOf=Date.now()):Promise<LibraryDashboardData>{
 const [listing,stored,saved,follows]=await Promise.all([
  catalog(db),account&&bucket?storageKey(account).then(key=>libraryDocument(bucket,key)).catch(()=>null):null,
  account?savedLibrary(db,account):null,account?followedProjects(db,account):null,
 ]);
 const ids=new Set(saved?.projectIds??deviceIds);
 const projects=listing.projects.filter(p=>ids.has(p.id));
 const followIds=new Set(follows?.projectIds);
 const calendarScope=listing.projects.filter(p=>ids.has(p.id)||followIds.has(p.id));
 const persisted=stored?.data??empty(),previous=deviceSeen===0?null:deviceSeen??(account?persisted.seenAt:null);
 const seenAt=previous!==null&&previous>=0&&previous<=asOf?previous:null;
 const scope={projects,publishedWindow:{from:(seenAt??Math.max(0,asOf-7*86_400_000))+1,through:asOf}};
 const [activity,events,prices,rate,market,topOffers]=await Promise.all([
  projects.length?publicActivity(db,{kind:'all',limit:8,cursor:null},scope):null,
  discoveryEvents(db,calendarScope,null,asOf),
  projects.length&&bucket?readDirectoryFloorSnapshot(bucket,asOf).catch(()=>null):null,
  projects.length&&bucket?readDirectoryUsdSnapshot(bucket,asOf).catch(()=>null):null,
  projects.length&&bucket?readMarket(bucket,asOf).catch(()=>null):null,
  projects.length&&bucket?readDirectoryOfferSnapshot(bucket,asOf).catch(()=>null):null,
 ]);
 const floors:LibraryDashboardData['floors']=Object.create(null);
 if(prices)for(const p of projects){const point=prices.quotes[p.id]??prices.lastKnown[p.id];if(point)floors[p.id]=point;}
 const offers:NonNullable<LibraryDashboardData['offers']>=Object.create(null);
 if(topOffers)for(const p of projects){const entry=topOffers.quotes[p.id];if(entry)offers[p.id]=entry;}
 return {asOf,account:!!account,sync:!!stored,revision:persisted.revision,preferences:persisted.preferences,seenAt,
  changes:dedupePulseEvents(activity?.items??[],events).map(i=>({id:i.id,name:i.project.name,slug:i.project.slug,title:i.title,at:i.publishedAt,update:!!i.updateId})),
  moreChanges:activity?.hasMore??false,events,floors,offers,usdRate:rate?.rate??null,lastUsdRate:rate?.lastRate??null,market:pulseMarket(market,projects,asOf)};
}
