import {radarAddress,type RadarEvidence} from './radar-intelligence';
import type {CalendarEvent} from './calendar';
import {publicMintDrops,publicMintKeys,publicMintState,type MintFinderRow,type PublicMintTerms} from './public-mint-finder';
import {ethPrice} from './lammb-mint-wallet';
import {mintAnnouncements} from './lammb-mint-announcements';
import {collectionSlug,type RadarProfiles} from './radar-directory';
import {currentPhase,priceEth,radarWatchlist,type MintActivityEvidence,type Phase,type Radar} from './lammb-mint-radar';
import {isWalletDrop,mutantHolderCheck,walletDrops} from './lammb-mint-wallet';

export const feedFilters=['all','free','public','gtd','allowlist','fcfs','upcoming','wallet','holders','lammb'] as const;
export type FeedFilter=typeof feedFilters[number];
export type ConfirmedLammbAllocation={collection:string;source:string;startsAt:number;endsAt:number;terms:string;termsEs:string};
// Only add reviewed creator terms here. Inbox drafts and requested spots are never evidence.
const confirmedLammb:readonly ConfirmedLammbAllocation[]=[];
export type FeedCard={id:string; name:string; at:number|null; ends:number|null; checked:number|null; status:'announced'|'upcoming'|'observed'|'stale'|'exhausted'|'unconfirmed'|'closed'; note:string; source:string|null; market:string|null; price:string|null; free:boolean; kinds:string[]; phases:Phase[]; phasesCheckedAt?:number;activePhaseId?:string; artwork?:string; profile?:RadarProfiles[string]; walletKey?:string; remaining:number|null; conflict:boolean; lammb:ConfirmedLammbAllocation|null;contract?:string;chainIdentityBlock?:number;discoveryBlock?:number;onChain?:PublicMintTerms;announcementWindow?:[number,number];calendarEvent?:true;mintActivity?:MintActivityEvidence};
export function feedRows(r:Radar|null,now:number,es:boolean,profiles:RadarProfiles):FeedCard[]{
 const seen=new Set<string>();
 const market=radarWatchlist(r?.frames??[],now).filter(({drop})=>{if(seen.has(drop.contract))return false;seen.add(drop.contract);return true;});
 const notes=new Map(mintAnnouncements(now).map(a=>[a.destination?collectionSlug(a.destination)??a.id:a.id,a]));
 const rows:FeedCard[]=market.map(({drop:d})=>{
  const marketSlug=d.chainIdentityBlock?d.marketplaceSlug:d.slug;
  const a=marketSlug?notes.get(marketSlug):undefined;if(marketSlug)notes.delete(marketSlug);
  const state=currentPhase(d,now),p=state.phase;
  const savedProfile=marketSlug&&Object.hasOwn(profiles,marketSlug)?profiles[marketSlug]:undefined;
  const profile=(Object.hasOwn(profiles,d.slug)?profiles[d.slug]:undefined)??savedProfile??(d.publishedProjectId===d.slug&&d.chainIdentityBlock?{id:d.slug,slug:d.slug,name:d.name}:undefined);
  const w=isWalletDrop(d.slug)&&walletDrops[d.slug].address===d.contract?d.slug:d.slug==='officialmutantape'&&a?.accessKind==='holders'?mutantHolderCheck:undefined;
  const phaseFresh=state.kind==='observed'||state.kind==='upcoming';
  return {id:d.slug,mintActivity:d.mintActivity,chainIdentityBlock:d.chainIdentityBlock,discoveryBlock:d.discoveryBlock,contract:d.contract.toLowerCase(),name:d.name,at:a?.windowEnd?a.startsAt:p?.start??null,ends:a?.windowEnd??p?.end??null,checked:d.at,status:state.kind,note:a?(es?a.es.description:a.description):'',source:a?.sourceUrl??null,market:marketSlug?'https://opensea.io/collection/'+marketSlug+'/overview':null,price:p?priceEth(p):null,free:phaseFresh&&p?.wei==='0'&&p.currency!==null,kinds:phaseFresh&&p?[p.kind]:[],phases:d.phases,phasesCheckedAt:d.at,activePhaseId:d.active??undefined,artwork:profile?.artwork,profile,walletKey:w,remaining:state.remaining,conflict:!!a?.windowEnd,lammb:null};
 });
 for(const [id,a] of notes){
  const profile=Object.hasOwn(profiles,id)?profiles[id]:undefined;
  rows.push({id,name:es?a.es.title:a.title,at:a.startsAt,ends:a.windowEnd??null,checked:null,status:'announced',note:es?a.es.description:a.description,source:a.sourceUrl,market:a.destination??null,price:null,free:a.announcedFree===true,kinds:[a.accessKind],phases:[],artwork:profile?.artwork,profile,walletKey:a.id==='suited-apes-mutant-mint'?mutantHolderCheck:undefined,remaining:null,conflict:!!a.windowEnd,lammb:null});
 }
 for(const d of r?.discovered??[]){
  if(seen.has(d.contract)||rows.some(x=>x.id===d.slug)||d.at>now||now-d.at>=86_400_000)continue;
  seen.add(d.contract);
  const profile=Object.hasOwn(profiles,d.slug)?profiles[d.slug]:undefined;
  rows.push({id:d.slug,contract:d.contract.toLowerCase(),name:d.name,at:null,ends:null,checked:d.at,status:'unconfirmed',note:es?'Colección detectada en OpenSea. No se han verificado las fases.':'Collection spotted on OpenSea. Mint phases have not been verified.',source:null,market:'https://opensea.io/collection/'+d.slug+'/overview',price:null,free:false,kinds:[],phases:[],artwork:profile?.artwork,profile,remaining:null,conflict:false,lammb:null});
 }
 for(const row of rows)row.lammb=confirmedLammb.find(x=>x.collection===row.id&&x.endsAt>now&&x.startsAt<x.endsAt&&!!x.terms&&!!x.termsEs&&/^https:\/\//.test(x.source))??null;
 return rows.sort((a,b)=>Number(b.status==='observed')-Number(a.status==='observed')||(a.at??Infinity)-(b.at??Infinity)||a.name.localeCompare(b.name));
}
// Both feeds describe the same collection. Join by reviewed contract first.
 // A creator announcement without a contract can join by the reviewed venue slug.
export function mergePublicMintRows(marketRows:FeedCard[], sources:MintFinderRow[]|null,now:number,profiles:RadarProfiles){
 if(sources===null)return marketRows;
 const rows=[...marketRows], byKey=new Map(sources.map(x=>[x.key,x.terms]));
 for(const key of publicMintKeys){
  const pin=publicMintDrops[key], canonical=collectionSlug(pin.source)??key;
  const matches=(r:FeedCard)=>r.contract?r.contract===pin.address:r.id===canonical||!!r.market&&collectionSlug(r.market)===canonical;
  const matchesFound=rows.filter(matches);
  if(!byKey.has(key)){
   // A successful snapshot omits moderated pins. Do not restore them from older feeds.
   for(let i=rows.length-1;i>=0;i--)if(matches(rows[i]))rows.splice(i,1);
   continue;
  }
  const terms=byKey.get(key)??null,state=publicMintState(terms,now);
  const saved=matchesFound[0];
  // Do not duplicate a slug whose verified directory contract is different.
  if(!saved&&rows.some(x=>x.id===canonical&&x.contract&&x.contract!==pin.address))continue;
  const profile=saved?.profile??(Object.hasOwn(profiles,canonical)?profiles[canonical]:undefined);
  const base:FeedCard=saved??{id:canonical,contract:pin.address,name:profile?.name??pin.name,at:null,ends:null,checked:null,
   status:'unconfirmed',note:'',source:null,market:pin.source,price:null,free:false,kinds:[],phases:[],remaining:null,conflict:false,lammb:null,profile,artwork:profile?.artwork};
  const otherKinds=base.kinds.filter(k=>k!=='public');
  const distinctPhase=otherKinds.length>0&&base.kinds[0]!=='public'&&(base.status==='announced'||base.status==='upcoming'||base.status==='observed');
  const chain=state!=='unavailable'?terms??undefined:undefined;
  const foreground=!!chain&&(state==='sold-out'||state==='open'||(state==='upcoming'&&base.status!=='observed')||!distinctPhase);
  const status=state==='open'?'observed':state==='upcoming'?'upcoming':state==='sold-out'?'exhausted':state==='closed'?'closed':'unconfirmed';
  const combined:FeedCard={...base,walletKey:key,market:pin.source,contract:pin.address,
   ...(foreground&&chain?{onChain:chain,checked:chain.timestamp*1000,at:chain.open*1000,ends:chain.close*1000,status,
     remaining:chain.collectionRemaining,price:ethPrice(chain.nativePriceWei),free:(state==='open'||state==='upcoming')&&chain.nativePriceWei==='0',
     kinds:state==='open'||state==='upcoming'?['public']:[],conflict:false,
     ...(base.conflict&&base.at!==null&&base.ends!==null?{announcementWindow:[base.at,base.ends] as [number,number]}:{})}:
    distinctPhase?{onChain:chain,kinds:otherKinds}:{status:'unconfirmed',checked:null,remaining:null,price:null,free:false,kinds:otherKinds,at:null,ends:null}),
   phases:base.phases.filter(p=>p.kind!=='public')};
  const index=rows.findIndex(matches);
  for(let i=rows.length-1;i>=0;i--)if(matches(rows[i]))rows.splice(i,1);
  if(index<0)rows.push(combined);else rows.splice(index,0,combined);
 }
 // Order by the next useful event. Open collections use their close time.
 const nextEvent = (row: FeedCard) => {
  if (row.conflict) return Infinity;
  const timestamp = row.status === 'observed' ? row.ends : row.at;
  return timestamp !== null && timestamp > now ? timestamp : Infinity;
 };
 return rows.sort((a, b) => nextEvent(a) - nextEvent(b) || a.name.localeCompare(b.name));
}
export function keepEnrichedCollections(rows:FeedCard[],evidence:RadarEvidence[],es:boolean):FeedCard[]{
 const knownIds=new Set(rows.flatMap(r=>[r.id,r.profile?.id]));
 const contracts=new Set(rows.map(r=>r.contract));
 return [...rows,...evidence.flatMap(d=>{
  const contract=radarAddress(d.projectId);
  if(!contract||!d.name||knownIds.has(d.projectId)||contracts.has(contract))return [];
  knownIds.add(d.projectId);contracts.add(contract);
  return [{id:d.projectId,contract,name:d.name,profile:{id:d.projectId,slug:d.projectId,name:d.name},market:d.marketplace,
   status:'unconfirmed' as const,at:null,ends:null,checked:null,price:null,kinds:[],phases:[],remaining:null,free:false,source:null,conflict:false,lammb:null,
   note:es?'Colección verificada. No hay un horario de acuñación vigente confirmado.':'Verified collection. No current mint schedule is confirmed.'}];
 })];
}
function matchesPhase(filter:FeedFilter,kinds:string[],free:boolean) {
 return filter==='all'||filter==='upcoming'||(filter==='free'?free:kinds.includes(filter));
}

function marketPhaseRow(row:FeedCard,p:Phase,checked:number,status:'observed'|'upcoming'):FeedCard {
 return {...row,at:p.start,ends:p.end,checked,status,price:priceEth(p),free:p.wei==='0'&&p.currency!==null,kinds:[p.kind],
  remaining:null,walletKey:undefined,onChain:undefined,lammb:null,note:'',source:null,announcementWindow:undefined};
}

function nextPhaseRow(row:FeedCard,filter:FeedFilter,now:number):FeedCard|undefined {
 if(row.conflict||row.status==='exhausted'||row.onChain?.collectionRemaining===0)return;
 const status=radarDisplayStatus(row,now);
 let next=(status==='upcoming'||status==='announced')&&row.at!==null&&row.at>now&&matchesPhase(filter,row.kinds,row.free)?row:undefined;
 const chain=row.onChain;
 if(chain&&publicMintState(chain,now)==='upcoming'&&matchesPhase(filter,['public'],chain.nativePriceWei==='0')&&
   (!next||next.at===null||chain.open*1000<next.at)){
  next={...row,at:chain.open*1000,ends:chain.close*1000,checked:chain.timestamp*1000,status:'upcoming',price:ethPrice(chain.nativePriceWei),
   free:chain.nativePriceWei==='0',kinds:['public'],remaining:chain.collectionRemaining,lammb:null,note:'',source:null};
 }
 // A separate public contract check cannot refresh marketplace private terms.
 const checked=row.phasesCheckedAt;
 if(checked===undefined||checked>now||now-checked>7_200_000)return next;
 for(const p of row.phases){
  if(p.start<=now||p.end<=p.start||(next&&next.at!==null&&p.start>=next.at))continue;
  if(matchesPhase(filter,[p.kind],p.wei==='0'&&p.currency!==null))next=marketPhaseRow(row,p,checked,'upcoming');
 }
 return next;
}

export function filterFeed(rows:FeedCard[],q:string,filter:FeedFilter,room:string[],now:number,upcomingOnly=false){
 const normalized=(x:string)=>x.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const query=normalized(q);
 return rows.flatMap(row=>{
  if(query&&!normalized(row.name+' '+(row.profile?.name??'')).includes(query))return [];
  const status=radarDisplayStatus(row,now);
  if(filter==='wallet'){
   return !upcomingOnly&&!row.conflict&&status==='observed'&&row.kinds.includes('public')&&row.walletKey&&room.includes(row.walletKey)?[row]:[];
  }
  if(filter==='lammb'){
   if(!row.lammb||row.lammb.endsAt<=now)return [];
   if(!upcomingOnly)return [row];
   return row.lammb.startsAt>now&&row.at===row.lammb.startsAt?[row]:[];
  }
  if(!upcomingOnly&&filter==='all')return [row];
  if(!upcomingOnly&&filter!=='upcoming'&&!row.conflict&&status==='observed'&&matchesPhase(filter,row.kinds,row.free))return [row];
  const checked=row.phasesCheckedAt;
  if(!upcomingOnly&&filter!=='upcoming'&&!row.conflict&&row.status!=='exhausted'&&checked!==undefined&&checked<=now&&now-checked<=7_200_000){
   const active=row.phases.find(p=>p.id===row.activePhaseId&&p.start<=checked&&p.end>now&&matchesPhase(filter,[p.kind],p.wei==='0'&&p.currency!==null));
   if(active)return [marketPhaseRow(row,active,checked,'observed')];
  }
  const next=nextPhaseRow(row,filter,now);
  return next?[next]:[];
 });
}

export function joinRadarCalendar(rows:FeedCard[],events:CalendarEvent[],es:boolean){
 const merged=[...rows];
 for(const event of events){
  if(!event.hasPublished||event.status!=='published'||event.typeId!=='nft')continue;
  const slug=collectionSlug(event.destination);
  if(merged.some(row=>row.at!==null&&Math.abs(row.at-event.startsAt)<60_000&&
   (row.profile?.id===event.projectId||!!slug&&!!row.market&&collectionSlug(row.market)===slug)))continue;
  const source=(es?'/es':'')+'/events/'+encodeURIComponent(event.id);
  merged.push({id:'calendar:'+event.id,name:(es?event.es?.title:undefined)??event.title,at:event.startsAt,ends:event.endsAt,
   checked:null,status:'announced',note:(es?event.es?.access:undefined)??event.access,source,market:null,
   price:null,free:false,kinds:[],phases:[],remaining:null,conflict:false,lammb:null,calendarEvent:true,
   artwork:/^\/(?:projects|media)\/[A-Za-z0-9/_\-.]+$/.test(event.artwork)?event.artwork:undefined,
   profile:{id:event.projectId,name:event.projectName,slug:event.projectSlug}});
 }
 return merged;
}

export const radarGroups = ['active','calendar','discovered','other'] as const;
export type RadarGroup = typeof radarGroups[number];
export type RadarView = Exclude<RadarGroup,'other'>|'all'|'saved';

export function radarDisplayStatus(row:FeedCard, now:number):FeedCard['status']{
 if(row.checked!==null&&(row.checked>now+15_000||now-row.checked>7_200_000))return 'stale';
 if((row.status==='observed'&&row.ends!==null&&row.ends<=now)||
    (row.status==='upcoming'&&row.at!==null&&row.at<=now))return 'unconfirmed';
 return row.status;
}

export function groupRadarRows(rows:readonly FeedCard[],now:number):Record<RadarGroup,FeedCard[]>{
 const groups:Record<RadarGroup,FeedCard[]>={active:[],calendar:[],discovered:[],other:[]};
 for(const row of rows){
  const state=radarDisplayStatus(row,now);
  if(!row.conflict&&state==='observed'&&row.checked!==null&&row.ends!==null&&row.ends>now)groups.active.push(row);
  else if(!row.conflict&&(state==='upcoming'||state==='announced')&&row.at!==null&&row.at>now)groups.calendar.push(row);
  else if(row.chainIdentityBlock&&!row.discoveryBlock)groups.discovered.push(row);
  else groups.other.push(row);
 }
 const alpha=(a:FeedCard,b:FeedCard)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||a.id.localeCompare(b.id);
 groups.active.sort((a,b)=>a.ends!-b.ends!||alpha(a,b));
 groups.calendar.sort((a,b)=>a.at!-b.at!||alpha(a,b));
 groups.discovered.sort((a,b)=>(b.mintActivity?.through??0)-(a.mintActivity?.through??0)||
  (b.checked??0)-(a.checked??0)||alpha(a,b));
 return groups;
}
