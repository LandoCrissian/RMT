import type {RadarContractReceipt} from './autonomous-mint-radar';
import {publicProjectSql} from './control-visibility';
import {readRadarLifecycle} from './radar-lifecycle';
import {collectionEvidence,contractCollection,radarAddress,radarEvidenceEvents,type RadarEvidence,type RadarIntelEvent} from '../radar-intelligence';
import {communitySlug} from '../project-permalinks';
import {publicUpdateContentGuard,publicUpdateOwnershipGuard,publicUpdateProjectGuard} from './project-updates';
import {publishedRadarCalendar} from './calendar';
import {readOpenSeaCredential} from './opensea-rotation';
import {openSeaCooldown,openSeaRetryAfter,holdOpenSea} from './opensea-cooldown';
import {boundedBody} from './bounded-market-body';

const key='intelligence/radar-enrichment-v4.json', minute=60_000, hour=60*minute, day=24*hour;
type Job={id:string;due:number;misses:number;identity?:{slug:string;at:number}};
type Outcome='idle'|'not-found'|'missing-credential'|'credential-rejected'|'budget-low'|'cooldown'|'upstream-unavailable'|'identity-mismatch'|'verified';
type State={version:1;next:number;jobs:Job[];data:RadarEvidence[];events:RadarIntelEvent[];last?:{at:number;outcome:Outcome;step?:'contract'|'collection';http?:number}};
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
 const res=await fetcher('https://api.opensea.io/api/v2/'+path,{headers:{'x-api-key':token,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(3500)});
 if(res.status===429){await holdOpenSea(bucket,openSeaRetryAfter(res.headers,now));await res.body?.cancel();return {blocked:true,http:429};}
 if(!res.ok){await res.body?.cancel();return {auth:res.status===401||res.status===403,unavailable:res.status>=500,http:res.status};}
 const quota=res.headers.get('x-ratelimit-remaining')?.trim()??'';
 return {body:JSON.parse(await boundedBody(res,300_000)) as unknown,lowQuota:/^\d{1,8}$/.test(quota)&&Number(quota)<10};
}

export async function advanceRadarEnrichment(bucket:R2Bucket,db:D1Database,now:number,bootstrap?:string,rotation?:string,fetcher:typeof fetch=fetch){
 const prior=await bucket.get(key),state=await prior?.json<State>()??fresh();
 if(state.version!==1||state.next>now)return 'deferred';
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
 const priority=(j:Job)=>j.due-(j.due<=now&&!verified.has(j.id)?receipts.has(j.id)?2*hour:hints.has(j.id)&&j.misses===0?hour:0:0);
 state.jobs.sort((a,b)=>Number(a.due>now)-Number(b.due>now)||priority(a)-priority(b)||(byId.get(b.id)!.created-byId.get(a.id)!.created)||a.id.localeCompare(b.id));
 const job=state.jobs.find(j=>j.due<=now);
 // Reserve the shared time slot even if a request times out. Other collectors
 // get the same cooldown signal, and concurrent ticks cannot double spend.
 state.next=now+10*minute;
 if(!job)state.last={at:now,outcome:'idle'};
 const claim=await bucket.put(key,JSON.stringify(state),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!claim||!job)return claim?'idle':'concurrent';
 let outcome:Outcome='not-found', lowQuota=false, step:'contract'|'collection'='contract', http:number|undefined;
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
  let collection=cached&&(!own||cached.at>own.at)?cached.slug:own?.slug??null;
  if(!collection){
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
  if(collection&&state.data.some(d=>d.projectId===job.id&&d.slug!==collection)){
   state.data=state.data.filter(d=>d.projectId!==job.id);
   state.events=state.events.filter(d=>d.projectId!==job.id);
  }
  if(lowQuota)outcome='budget-low';
  else if(collection&&await openSeaCooldown(bucket,now))outcome='cooldown';
  else if(collection){
   step='collection';
   const metadata=await request('collections/'+collection,token,bucket,now,fetcher);
   http=metadata.http;lowQuota=!!metadata.lowQuota;
   if(metadata.blocked||metadata.auth)outcome=metadata.blocked?'cooldown':'credential-rejected';
   else if(metadata.unavailable)outcome='upstream-unavailable';
   const next=collectionEvidence(metadata.body,job.id,collection,{website:project.website??undefined,x:project.x??undefined},now);
   if(next){
    const old=state.data.find(d=>d.projectId===job.id);
    state.events=mergeIntelligenceEvents([...state.events,...radarEvidenceEvents(old,next,project.name)]).slice(0,120);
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
 }catch{outcome='upstream-unavailable';}
 if(outcome!=='credential-rejected'&&outcome!=='budget-low')job.due=now+enrichmentDelay(now,byId.get(job.id)!.created,job.misses,outcome==='verified');
 if(outcome==='cooldown'){job.due=Math.max(job.due,await openSeaCooldown(bucket,now)??0);state.next=Math.max(state.next,await openSeaCooldown(bucket,now)??0);}
 else if(outcome==='credential-rejected'||lowQuota)state.next=now+hour;
 if(outcome==='verified')job.misses=0;
 else if(!['cooldown','credential-rejected','budget-low'].includes(outcome))job.misses=Math.min(8,job.misses+1);
 state.last={at:now,outcome,...(outcome==='verified'?{}:{step,...(http?{http}:{})})};
 const saved=await bucket.put(key,JSON.stringify(state),{onlyIf:{etagMatches:claim.etag}});
 return saved?outcome:'concurrent';
}
export async function readRadarEnrichmentHealth(bucket:R2Bucket,now:number){
 const state=await (await bucket.get(key))?.json<State>();
 return {last:state?.last??null,nextAt:state?.next??null,queued:state?.jobs.length??0,
  due:state?.jobs.filter(job=>job.due<=now).length??0,matched:state?.data.filter(item=>item.checkedAt>now-14*day).length??0};
}
export async function readRadarIntelligence(bucket:R2Bucket|undefined,db:D1Database,now:number){
 const [state,projects,updates,calendar,lifecycle]=await Promise.all([(async()=>await (await bucket?.get(key))?.json<State>())().catch(()=>undefined),exactProjects(db),
  db.prepare(`SELECT u.id,u.project_id,u.title,u.published_at,u.project_name FROM project_updates u
    WHERE u.status='approved' AND (u.kind='announcement' OR u.is_event=1) AND u.published_at BETWEEN ? AND ?
    AND ${publicUpdateProjectGuard('u')} AND ${publicUpdateOwnershipGuard('u')} AND ${publicUpdateContentGuard('u')}
    AND (u.project_id LIKE 'chain-4663-%' OR EXISTS(SELECT 1 FROM project_categories pc WHERE pc.project_id=u.project_id AND pc.category_id='nft'))
    ORDER BY u.published_at DESC,u.id LIMIT 36`).bind(now-14*day,now).all<{id:string;project_id:string;title:string;published_at:number;project_name:string}>(),
  publishedRadarCalendar(db,now),readRadarLifecycle(bucket).catch(()=>[])]);
 const current=new Map(projects.map(p=>[p.id,p]));
 const data=(state?.data??[]).filter(d=>current.has(d.projectId)&&d.checkedAt<=now&&d.checkedAt>now-14*day).map(d=>{
  const p=current.get(d.projectId)!;
  let website:string|null=null;try{if(p.website&&new URL(p.website).href===d.website)website=d.website;}catch{}
  return {...d,website,x:d.x?.toLowerCase()===p.x?.replace(/\/$/,'').toLowerCase()?d.x:null};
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
 return {data,collector,events:all.filter(e=>e.at>now-14*day).slice(0,50),timeline,
  marketplaceCoverage:!data.length?'pending' as const:'partial' as const};
}
