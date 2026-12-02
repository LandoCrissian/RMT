import type {FloorPoint,FloorUsdRate} from './directory-floor-label';
import type {OfferObservation} from './directory-offer';
import type {PulseMarket} from './pulse';
export type LibraryPreferences={
 sort:'saved'|'name'|'recent'; display:'cards'|'compact'; pinned:string[];
 collections:{id:string;name:string;projects:string[]}[];
};
export const defaultLibraryPreferences:LibraryPreferences={sort:'saved',display:'cards',pinned:[],collections:[]};
export const libraryId=/^[a-z0-9][a-z0-9-]{0,119}$/;
const uuid=/^[a-f0-9-]{36}$/;
export function libraryPreferences(value:unknown):LibraryPreferences|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const p=value as LibraryPreferences;
 const ids=(v:unknown,max:number):v is string[]=>Array.isArray(v)&&v.length<=max&&v.every(id=>typeof id==='string'&&libraryId.test(id))&&new Set(v).size===v.length;
 if(!['saved','name','recent'].includes(p.sort)||!['cards','compact'].includes(p.display)||!ids(p.pinned,200)||
  !Array.isArray(p.collections)||p.collections.length>20)return null;
 const seen=new Set<string>(),names=new Set<string>(),collections:LibraryPreferences['collections']=[];
 for(const c of p.collections){
  if(!c||typeof c.id!=='string'||!uuid.test(c.id)||seen.has(c.id)||typeof c.name!=='string'||!c.name.trim()||
    c.name.trim().length>36||/[\u0000-\u001f\u007f]/.test(c.name)||!ids(c.projects,200))return null;
  const name=c.name.trim(),lower=name.normalize('NFKC').toLowerCase();
  if(names.has(lower))return null;
  seen.add(c.id);names.add(lower);collections.push({id:c.id,name,projects:[...c.projects]});
 }
 const out={sort:p.sort,display:p.display,pinned:[...p.pinned],collections};
 return new TextEncoder().encode(JSON.stringify(out)).length<15500?out:null;
}
export type LibraryDashboardData={
 asOf:number; account:boolean; sync:boolean; revision:number; preferences:LibraryPreferences; seenAt:number|null;
 changes:{id:string;name:string;slug:string;title:string;at:number;update:boolean}[];moreChanges:boolean;
 events:{id:string;title:string;projectName:string;startsAt:number;es?:{title:string}}[];
 floors:Record<string,FloorPoint>; offers?:Record<string,OfferObservation>; usdRate:FloorUsdRate|null; lastUsdRate:FloorUsdRate|null; market:PulseMarket|null;
};

/** Select from the existing reviewed feed. Nothing here creates or infers a signal. */
export function libraryBriefing(data:Pick<LibraryDashboardData,'changes'|'events'>|null,now:number){
 const valid=(at:number)=>Number.isSafeInteger(at)&&at>0&&at<=8_640_000_000_000_000;
 const changes=data?.changes.filter(change=>valid(change.at)&&change.at<=now)??[];
 const events=data?.events.filter(event=>valid(event.startsAt)&&event.startsAt>=now)??[];
 const latestChange=changes.reduce<LibraryDashboardData['changes'][number]|null>((latest,item)=>!latest||item.at>latest.at?item:latest,null);
 const nextEvent=events.reduce<LibraryDashboardData['events'][number]|null>((next,item)=>!next||item.startsAt<next.startsAt?item:next,null);
 return {changes,events,latestChange,nextEvent};
}
