import {acceptanceCases,advanceRadarExplorer,readExplorerState} from './radar-explorer';
import {readMintRadar} from './lammb-mint-radar';
import {parseRadarDrop,type Drop} from '../lammb-mint-radar';
import type {RadarContractReceipt} from './autonomous-mint-radar';
import {publicProjectSql} from './control-visibility';
import {readRadarLifecycle} from './radar-lifecycle';
import {collectionEvidence,contractCollection,radarAddress,radarEvidenceEvents,radarMarketStats,type RadarMetrics,type RadarField,type RadarEvidence,type RadarIntelEvent} from '../radar-intelligence';
import {communitySlug} from '../project-permalinks';
import {publicUpdateContentGuard,publicUpdateOwnershipGuard,publicUpdateProjectGuard} from './project-updates';
import {publishedRadarCalendar} from './calendar';
import {readOpenSeaCredential} from './opensea-rotation';
import {readMarket} from './market-intelligence';
import {openSeaCooldown,openSeaRetryAfter,holdOpenSea} from './opensea-cooldown';
import {boundedBody} from './bounded-market-body';

const key='intelligence/radar-enrichment-v4.json', minute=60_000, hour=60*minute, day=24*hour;
type Job={id:string;due:number;misses:number;statsAttempt?:number;v6?:{at:number;outcome:Outcome};identity?:{slug:string;at:number}};
type Outcome='idle'|'not-found'|'missing-credential'|'credential-rejected'|'budget-low'|'cooldown'|'upstream-unavailable'|'identity-mismatch'|'verified';
type State={version:1;next:number;jobs:Job[];data:RadarEvidence[];dropMetrics?:Drop[];events:RadarIntelEvent[];last?:{at:number;outcome:Outcome;step?:'contract'|'collection'|'stats';http?:number;failure?:string}};
type ProjectRow={id:string;name:string;created:number;website:string|null;x:string|null};
const fresh=():State=>({version:1,next:0,jobs:[],data:[],events:[]});
export function mergeIntelligenceEvents(events:RadarIntelEvent[]){
 return [...new Map(events.map(e=>[e.id,e])).values()].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
}
export function enrichmentDelay(now:number,created:number,misses:number,accepted:boolean){
 return accepted?6*hour:Math.min(12*hour,(now-created<2*day?15:60)*minute*2**Math.min(5,misses));
}
async function exactProjects(db:D1Database) {
 return (await db.prepare(`SELECT p.project_id AS id,coalesce(nullif(p.name_override,''),json_extract(p.definition_json,'$.name')) AS name,p.created_at AS created,
  CASE WHEN p.payload_json IS NOT NULL AND p.base_override_revision>=coalesce(o.revision,0) THEN json_extract(p.payload_json,'$.website') WHEN e.id IS NOT NULL THEN json_extract(o.payload_json,'$.website') END AS website,
  CASE WHEN p.payload_json IS NOT NULL AND p.base_override_revision>=coalesce(o.revision,0) THEN json_extract(p.payload_json,'$.xProfile') WHEN e.id IS NOT NULL THEN json_extract(o.payload_json,'$.xProfile') END AS x
  FROM project_controls p LEFT JOIN project_overrides o ON o.project_id=p.project_id
  LEFT JOIN project_edits e ON e.id=o.edit_id AND e.status='approved'
  WHERE p.source='admin' AND p.project_id LIKE 'chain-4663-%' AND p.visibility='public'
  ORDER BY p.created_at DESC,p.project_id LIMIT 120`).all<ProjectRow>()).results.filter(p=>radarAddress(p.id)&&typeof p.name==='string');
}
async function request(path:string,token:string,bucket:R2Bucket,now:number,fetcher:typeof fetch){
 const res=await fetcher('https://api.opensea.io/api/v2/'+path,{headers:{'x-api-key':token,accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(path.startsWith('collections/')?7500:3500)});
 if(res.status===429){await holdOpenSea(bucket,openSeaRetryAfter(res.headers,now));await res.body?.cancel();return {blocked:true,http:429};}
 if(!res.ok){await res.body?.cancel();return {auth:res.status===401||res.status===403,unavailable:res.status>=500||res.status>=300&&res.status<400,http:res.status};}
 const quota=res.headers.get('x-ratelimit-remaining')?.trim()??'';
 return {body:JSON.parse(await boundedBody(res,300_000)) as unknown,lowQuota:/^\d{1,8}$/.test(quota)&&Number(quota)<10};
}

export async function advanceRadarEnrichment(bucket:R2Bucket,db:D1Database,now:number,bootstrap?:string,rotation?:string,fetcher:typeof fetch=fetch){
 const prior=await bucket.get(key),state=await prior?.json<State>()??fresh();
 if(state.version!==1)return 'deferred';
 if(state.next>now){
  // An authentication pause can end only after a newer complete sales read.
  // Never shorten a quota pause, an in-flight lease or provider Retry-After.
  if(state.last?.outcome!=='credential-rejected'||state.last.http!==401||now-state.last.at<10*minute||
    state.next!==state.last.at+hour)return 'deferred';
  const restored=await readMarket(bucket,now);
  if(!restored||restored.asOf<=state.last.at)return 'deferred';
 }
 if(await openSeaCooldown(bucket,now))return 'cooldown-hold';
 const [projects,market]=await Promise.all([exactProjects(db),(async()=>{
  const snap=await (await bucket.get('intelligence/autonomous-mint-radar-v1.json'))?.json<{at:number;rows:{projectId:string;drop:{marketplaceSlug?:string}}[];contractReceipts?:RadarContractReceipt[]}>();
  return snap&&snap.at<=now&&snap.at>now-hour?snap:null;
 })().catch(()=>null)]),byId=new Map(projects.map(p=>[p.id,p]));
 const ids=new Set(state.jobs.map(j=>j.id));
 state.jobs=state.jobs.filter(j=>byId.has(j.id)).concat(projects.filter(p=>!ids.has(p.id)).map(p=>({id:p.id,due:now,misses:0})));
 state.data=state.data.filter(d=>byId.has(d.projectId));
 state.events=state.events.filter(e=>byId.has(e.projectId)&&e.at>now-14*day);
 const hints=new Set((market?.rows??[]).filter(r=>r.drop.marketplaceSlug).map(r=>r.projectId));
 const receipts=new Map((market?.contractReceipts??[]).filter(r=>/^0x[0-9a-f]{40}$/.test(r.contract)&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(r.slug)&&r.at<=now&&r.at>now-hour).map(r=>['chain-4663-'+r.contract.slice(2),r]));
 const verified=new Set(state.data.map(d=>d.projectId));
 const priority=(j:Job)=>j.due-(j.due<=now?(!j.v6&&Object.hasOwn(acceptanceCases,j.id)&&!verified.has(j.id)?4*hour:0)+(!verified.has(j.id)?receipts.has(j.id)?2*hour:hints.has(j.id)&&j.misses===0?hour:0:0):0);
 state.jobs.sort((a,b)=>Number(a.due>now)-Number(b.due>now)||priority(a)-priority(b)||(byId.get(b.id)!.created-byId.get(a.id)!.created)||a.id.localeCompare(b.id));
 const job=state.jobs.find(j=>j.due<=now);
 const statsCases=state.jobs.filter(j=>Object.hasOwn(acceptanceCases,j.id)&&(!j.statsAttempt||now-j.statsAttempt>=hour)&&state.data.some(d=>d.projectId===j.id&&now-d.checkedAt<6*hour&&!d.statsAt));
 const initialCases=state.jobs.filter(j=>Object.hasOwn(acceptanceCases,j.id)&&!j.v6&&j.due<=now);

 // Reserve the shared time slot even if a request times out. Other collectors
 // get the same cooldown signal, and concurrent ticks cannot double spend.
 state.next=now+10*minute;
 if(!job)state.last={at:now,outcome:'idle'};
 const claim=await bucket.put(key,JSON.stringify(state),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!claim||!job&&!statsCases.length)return claim?'idle':'concurrent';
 if(statsCases.length){
  const token=await readOpenSeaCredential(bucket,bootstrap,rotation,now);
  if(!token){state.next=now+hour;state.last={at:now,outcome:'missing-credential'};}
  else for(const j of statsCases.slice(0,2)){
   const d=state.data.find(d=>d.projectId===j.id)!;
   j.statsAttempt=now;
   let outcome:Outcome='upstream-unavailable',http:number|undefined;
   try{
    const r=await request('collections/'+d.slug+'/stats',token,bucket,now,fetcher);
    http=r.http;
    if(r.auth)outcome='credential-rejected';
    else if(r.blocked)outcome='cooldown';
    else if(r.body){
     d.metrics=radarMarketStats(r.body,d.slug,now);d.statsAt=now;
     outcome=Object.values(d.metrics).some(Boolean)?'verified':'not-found';
    }
    if(r.lowQuota)state.next=now+hour;
   }catch{/* Record unavailability without inventing stats. */}
   state.last={at:now,outcome,step:'stats',...(http?{http}:{})};
   if(outcome==='cooldown'){state.next=Math.max(state.next,await openSeaCooldown(bucket,now)??0);break;}
   if(outcome==='credential-rejected'){state.next=now+hour;break;}
   if(state.next>now+10*minute)break;
  }
  const saved=await bucket.put(key,JSON.stringify(state),{onlyIf:{etagMatches:claim.etag}});
  return saved?state.last?.outcome??'idle':'concurrent';
 }
 if(!job)return 'idle';
 if(initialCases.length===2){
  const token=await readOpenSeaCredential(bucket,bootstrap,rotation,now);
  if(!token){state.next=now+hour;state.last={at:now,outcome:'missing-credential'};}
  else for(const candidate of initialCases){
   const project=byId.get(candidate.id)!,slug=acceptanceCases[candidate.id];
   let result:Outcome='not-found',http:number|undefined,failure:string|undefined;
   try{
    const read=await request('collections/'+slug,token,bucket,now,fetcher);
    http=read.http;
    const found=collectionEvidence(read.body,candidate.id,slug,{website:project.website??undefined,x:project.x??undefined},now);
    if(found){
     const old=state.data.find(d=>d.projectId===candidate.id);
     state.events=mergeIntelligenceEvents([...state.events,...radarEvidenceEvents(old,found,project.name)]).slice(0,120);
     state.data=[...state.data.filter(d=>d.projectId!==candidate.id),found];
     result='verified';
    }else if(read.blocked)result='cooldown';
    else if(read.auth)result='credential-rejected';
    else if(read.unavailable)result='upstream-unavailable';
    else if(read.body)result='identity-mismatch';
    if(read.lowQuota)state.next=now+hour;
   }catch(error){result='upstream-unavailable';failure=error instanceof Error&&['TimeoutError','AbortError'].includes(error.name)?'timeout':'transport-or-body';}
   candidate.v6={at:now,outcome:result};
   candidate.due=now+(result==='verified'?30:15)*minute;
   state.last={at:now,outcome:result,step:'collection',...(http?{http}:{}),...(failure?{failure}:{})};
   if(result==='cooldown'){state.next=Math.max(state.next,await openSeaCooldown(bucket,now)??0);break;}
   if(result==='credential-rejected'){state.next=now+hour;break;}
   if(state.next>now+10*minute)break;
  }
  const saved=await bucket.put(key,JSON.stringify(state),{onlyIf:{etagMatches:claim.etag}});
  return saved?state.last?.outcome??'idle':'concurrent';
 }

 let outcome:Outcome='not-found', lowQuota=false, step:'contract'|'collection'|'stats'='contract', http:number|undefined, failure:string|undefined, statsRead=false;
 try {
  const token=await readOpenSeaCredential(bucket,bootstrap,rotation,now);
  if(!token){
   state.next=now+hour;state.last={at:now,outcome:'missing-credential'};
   await bucket.put(key,JSON.stringify(state),{onlyIf:{etagMatches:claim.etag}});
   return 'missing-credential';
  }
  const project=byId.get(job.id)!,address=radarAddress(job.id)!;
  const cached=receipts.get(job.id);
  const own=job.identity&&job.identity.at<=now&&job.identity.at>now-hour?job.identity:null;
  const previous=state.data.find(d=>d.projectId===job.id);
  const explicit=acceptanceCases[job.id];
  // A candidate slug is only a lookup hint. The collection endpoint must
  // independently return the exact expected contract and chain.
  let collection:string|null=cached&&(!own||cached.at>own.at)?cached.slug:own?.slug??explicit??null;
  if(previous&&previous.checkedAt<=now&&now-previous.checkedAt<hour*6&&(!previous.statsAt||now-previous.statsAt>=hour)){
   step='stats';
   const stats=await request('collections/'+previous.slug+'/stats',token,bucket,now,fetcher);
   http=stats.http;lowQuota=!!stats.lowQuota;
   if(stats.blocked||stats.auth)outcome=stats.blocked?'cooldown':'credential-rejected';
   else if(stats.unavailable)outcome='upstream-unavailable';
   else if(stats.body){
    previous.metrics=radarMarketStats(stats.body,previous.slug,now);
    previous.statsAt=now;outcome='verified';
   }
   statsRead=true;
  }
  if(!statsRead&&!collection){
   job.identity=undefined;
   const identity=await request('chain/robinhood/contract/'+address,token,bucket,now,fetcher);
   collection=contractCollection(identity.body,address);
   http=identity.http;
   lowQuota=!!identity.lowQuota;
   if(identity.blocked||identity.auth)outcome=identity.blocked?'cooldown':'credential-rejected';
   else if(identity.unavailable)outcome='upstream-unavailable';
   else if(identity.body&&!collection)outcome='identity-mismatch';
   if(collection)job.identity={slug:collection,at:now};
  }
  if(!statsRead&&collection&&state.data.some(d=>d.projectId===job.id&&d.slug!==collection)){
   state.data=state.data.filter(d=>d.projectId!==job.id);
   state.events=state.events.filter(d=>d.projectId!==job.id);
  }
  if(!statsRead&&lowQuota)outcome='budget-low';
  else if(!statsRead&&collection&&await openSeaCooldown(bucket,now))outcome='cooldown';
  else if(!statsRead&&collection){
   step='collection';
   const metadata=await request('collections/'+collection,token,bucket,now,fetcher);
   http=metadata.http;lowQuota=!!metadata.lowQuota;
   if(metadata.blocked||metadata.auth)outcome=metadata.blocked?'cooldown':'credential-rejected';
   else if(metadata.unavailable)outcome='upstream-unavailable';
   const next=collectionEvidence(metadata.body,job.id,collection,{website:project.website??undefined,x:project.x??undefined},now);
   if(next){
    const old=state.data.find(d=>d.projectId===job.id);
    state.events=mergeIntelligenceEvents([...state.events,...radarEvidenceEvents(old,next,project.name)]).slice(0,120);
    if(old?.slug===next.slug){next.metrics=old.metrics;next.statsAt=old.statsAt;}
    state.data=[...state.data.filter(d=>d.projectId!==job.id),next];
    job.identity=undefined;
    outcome='verified';
   }else if(metadata.body){
    job.identity=undefined;
    state.data=state.data.filter(d=>d.projectId!==job.id);
    state.events=state.events.filter(d=>d.projectId!==job.id);
    outcome='identity-mismatch';
   }
  }
 }catch(error){outcome='upstream-unavailable';failure=error instanceof SyntaxError?'invalid-json':error instanceof Error&&['TimeoutError','AbortError'].includes(error.name)?'timeout':'transport-or-body';}
 // Scheduled drop metadata is independently exact-address validated. One
 // spare request is allowed only when a pinned slug avoided a contract call.
 if(step==='collection'&&(outcome==='upstream-unavailable'||outcome==='not-found')&&!lowQuota&&acceptanceCases[job.id]&&!await openSeaCooldown(bucket,now)){
  try{
   const token=await readOpenSeaCredential(bucket,bootstrap,rotation,now);
   const slug=acceptanceCases[job.id];
   if(token){
    const read=await request('drops/'+slug,token,bucket,now,fetcher);
    if(read.blocked){outcome='cooldown';http=429;}
    const drop=parseRadarDrop(read.body,slug,now);
    if(drop&&drop.contract===radarAddress(job.id)){
     state.dropMetrics=[drop,...(state.dropMetrics??[]).filter(r=>r.contract!==drop.contract&&r.at>now-2*day)].slice(0,40);
     job.identity={slug,at:now};
    }
   }
  }catch{/* Preserve the original collection diagnostic. */}
 }
 if(outcome!=='credential-rejected'&&outcome!=='budget-low')job.due=now+enrichmentDelay(now,byId.get(job.id)!.created,job.misses,outcome==='verified');
 if(outcome==='verified'&&state.data.find(d=>d.projectId===job.id)?.fields&&!statsRead)job.due=now+30*minute;
 if(outcome==='cooldown'){job.due=Math.max(job.due,await openSeaCooldown(bucket,now)??0);state.next=Math.max(state.next,await openSeaCooldown(bucket,now)??0);}
 else if(outcome==='credential-rejected'||lowQuota)state.next=now+hour;
 if(outcome==='verified')job.misses=0;
 else if(!['cooldown','credential-rejected','budget-low'].includes(outcome))job.misses=Math.min(8,job.misses+1);
 if(Object.hasOwn(acceptanceCases,job.id))job.v6={at:now,outcome};
 state.last={at:now,outcome,...(outcome==='verified'?{}:{step,...(http?{http}:{}),...(failure?{failure}:{})})};
 const saved=await bucket.put(key,JSON.stringify(state),{onlyIf:{etagMatches:claim.etag}});
 return saved?outcome:'concurrent';
}
export async function tickRadarExplorer(bucket:R2Bucket,db:D1Database,now:number,fetcher:typeof fetch=fetch){
 const projects=await exactProjects(db);
 await advanceRadarExplorer(bucket,projects.map(p=>p.id),now,fetcher);
 const s=await readExplorerState(bucket);
 return Object.fromEntries(Object.keys(acceptanceCases).map(id=>[id,s.checks[id]?.status??'pending']));
}
export async function readRadarEnrichmentHealth(bucket:R2Bucket,now:number){
 const state=await (await bucket.get(key))?.json<State>();
 const cases=state?.jobs.filter(j=>Object.hasOwn(acceptanceCases,j.id));
 const explorer=cases?.length?await readExplorerState(bucket).catch(()=>null):null;
 return {...(cases?.length?{cases:cases.map(j=>({slug:acceptanceCases[j.id],collection:j.v6??null,
  drop:state?.dropMetrics?.find(d=>d.contract===radarAddress(j.id))?.at??null,
  stats:state?.data.find(d=>d.projectId===j.id)?.statsAt??null,explorer:explorer?.checks[j.id]?.status??null}))}:{}),last:state?.last??null,nextAt:state?.next??null,queued:state?.jobs.length??0,
  due:state?.jobs.filter(job=>job.due<=now).length??0,matched:state?.data.filter(item=>item.checkedAt>now-14*day).length??0};
}
export async function readRadarIntelligence(bucket:R2Bucket|undefined,db:D1Database,now:number){
 const [state,projects,updates,calendar,lifecycle,explorer,dropSource]=await Promise.all([(async()=>await (await bucket?.get(key))?.json<State>())().catch(()=>undefined),exactProjects(db),
  db.prepare(`SELECT u.id,u.project_id,u.title,u.published_at,u.project_name FROM project_updates u
    WHERE u.status='approved' AND (u.kind='announcement' OR u.is_event=1) AND u.published_at BETWEEN ? AND ?
    AND ${publicUpdateProjectGuard('u')} AND ${publicUpdateOwnershipGuard('u')} AND ${publicUpdateContentGuard('u')}
    AND (u.project_id LIKE 'chain-4663-%' OR EXISTS(SELECT 1 FROM project_categories pc WHERE pc.project_id=u.project_id AND pc.category_id='nft'))
    ORDER BY u.published_at DESC,u.id LIMIT 36`).bind(now-14*day,now).all<{id:string;project_id:string;title:string;published_at:number;project_name:string}>(),
  publishedRadarCalendar(db,now),readRadarLifecycle(bucket).catch(()=>[]),readExplorerState(bucket).catch(()=>({checks:{}} as Awaited<ReturnType<typeof readExplorerState>>)),
  (async()=>{
   const snapshot=await (await bucket?.get('intelligence/autonomous-mint-radar-v1.json'))?.json<{dropMetrics?:Drop[]}>();
   const {r}=await readMintRadar(bucket,now);
   return [...(snapshot?.dropMetrics??[]),...r.frames.flatMap(f=>f.drops)].sort((a,b)=>b.at-a.at);
  })().catch(()=>[])]);
 const current=new Map(projects.map(p=>[p.id,p]));
 const data=(state?.data??[]).filter(d=>current.has(d.projectId)&&d.checkedAt<=now&&d.checkedAt>now-14*day).map(d=>{
  const p=current.get(d.projectId)!;
  let website:string|null=null;try{if(p.website&&new URL(p.website).href===d.website)website=d.website;}catch{}
  return {...d,name:p.name,website,x:d.x?.toLowerCase()===p.x?.replace(/\/$/,'').toLowerCase()?d.x:null};
 });
 const metadata=new Map(data.map(d=>[d.projectId,d]));
 const events=(state?.events??[]).filter(e=>{const d=metadata.get(e.projectId);return d&&e.at<=now&&e.at>now-14*day&&
   (e.kind==='artwork'?!!d.image&&e.href===d.marketplace:e.kind==='marketplace'?e.href===d.marketplace:e.kind==='x'?e.href===d.x:e.href===d.website);
 });
 for(const u of updates?.results??[])events.push({id:'update:'+u.id,projectId:u.project_id,name:u.project_name,title:u.title,kind:'announcement',at:u.published_at,href:'/projects/'+encodeURIComponent(u.project_id.startsWith('community-')?communitySlug(u.project_id.slice(10)):u.project_id)+'#updates'});
 for(const e of calendar){
  if(e.status!=='published'||!e.hasPublished||e.typeId!=='nft'||e.updatedAt>now||e.updatedAt<now-14*day)continue;
  events.push({id:'calendar:'+e.id,projectId:e.projectId,name:e.projectName,title:e.title,kind:'calendar',at:e.updatedAt,href:'/events/'+encodeURIComponent(e.id)});
 }
 const visibleIds=await db.prepare(`SELECT DISTINCT value AS id FROM json_each(?) WHERE ${publicProjectSql('value')}`)
  .bind(JSON.stringify([...new Set(lifecycle.map(e=>e.projectId))])).all<{id:string}>();
 const visible=new Set(visibleIds.results.map(row=>row.id));
 const historical=lifecycle.filter(e=>visible.has(e.projectId)&&e.at<=now);
 for(const project of projects)if(project.created>0&&project.created<=now){
  const address=radarAddress(project.id);
  if(address)historical.push({id:project.id+':discovered',projectId:project.id,name:project.name,at:project.created,
   kind:'discovered',href:'https://robinhoodchain.blockscout.com/address/'+address});
 }
 const all=mergeIntelligenceEvents([...events,...historical]);
 const counts=new Map<string,number>();
 const timeline=all.filter(e=>{const n=counts.get(e.projectId)??0;counts.set(e.projectId,n+1);return n<8;}).slice(0,600);
 const last=state?.last;
 const collector=last&&last.at<=now?{at:last.at,state:last.outcome==='verified'||last.outcome==='not-found'||last.outcome==='idle'?'observed' as const:
  ['budget-low','cooldown'].includes(last.outcome)?'waiting' as const:'delayed' as const}:undefined;
 const monitoring=projects.flatMap(p=>{
  const address=radarAddress(p.id);
  const confirmed=data.find(d=>d.projectId===p.id);
  const drop=[...(state?.dropMetrics??[]),...dropSource].sort((a,b)=>b.at-a.at).find(d=>d.contract===address&&d.at<=now&&d.at>now-2*day);
  const field=(value:number):RadarField<number>=>({value,at:drop!.at,source:'https://opensea.io/collection/'+drop!.slug,provider:'opensea-drop'});
  const metrics:RadarMetrics={...explorer.checks[p.id]?.metrics,...confirmed?.metrics};
  if(drop&&Number.isSafeInteger(drop.minted)&&drop.minted!==null){
   metrics.minted=field(drop.minted);
   if(drop.remaining!==null)metrics.maximum=field(drop.minted+drop.remaining);
  }
  return Object.values(metrics).some(Boolean)?[{projectId:p.id,metrics}]:[];
 });
 return {data,monitoring,collector,events:all.filter(e=>e.at>now-14*day).slice(0,50),timeline,
  marketplaceCoverage:!data.length?'pending' as const:'partial' as const};
}
