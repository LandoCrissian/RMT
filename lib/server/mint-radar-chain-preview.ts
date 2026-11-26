import {discoveryWatermarks} from './nft-discovery';
import {observeProvisionalDiscovery,readProvisionalDiscovery} from './nft-discovery-provisional';
import {chainProviders} from './chain-market';
import {approvedMarkets} from '../market-intelligence';
import {getSeedProjects} from '../catalog';
import {publicProjectSql} from './control-visibility';

export const previewRefreshInterval=30_000;
const leaseKey='intelligence/nft-discovery-provisional-v1/traffic-lease.json';
export type PreviewProject={id:string;slug:string;name:string};
export type PreviewEvent={slug:string;name:string;kind:'schedule'|'mint'};
export type PreviewResponse={status:'disabled'|'unavailable'}|{status:'unconfirmed';at:number;expiresAt:number;events:PreviewEvent[]};

function scanWithinRequestBudget(bucket:R2Bucket,budgetMs:number){
 const limit=AbortSignal.timeout(budgetMs);
 return observeProvisionalDiscovery(bucket,chainProviders(undefined,(input,options)=>fetch(input,{
  ...options,signal:options?.signal?AbortSignal.any([options.signal,limit]):limit,
 })));
}
export async function refreshMintChainPreview(bucket:R2Bucket,now=Date.now(),observe=scanWithinRequestBudget){
 const started=performance.now();
 const lease=await bucket.get(leaseKey);
 if(lease){
  const value=await lease.json<{next?:number}>();
  if(!Number.isSafeInteger(value.next)||value.next!>now)return {status:'limited' as const};
 }
 const claim=await bucket.put(leaseKey,JSON.stringify({next:now+previewRefreshInterval}),{onlyIf:lease?{etagMatches:lease.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return {status:'limited' as const};
 try{
  const budgetMs=22_000-Math.ceil(performance.now()-started);
  if(budgetMs<1)throw Error('preview deadline exceeded');
  const result=await observe(bucket,budgetMs);
  if(result.status==='unconfirmed'||result.status==='concurrent')return result;
  throw Error('preview unavailable');
 }catch{
  // Back off without rewriting a newer claim. A snapshot that wasn't refreshed
  // is never extended by this lease.
  await bucket.put(leaseKey,JSON.stringify({next:now+90_000}),{onlyIf:{etagMatches:claim.etag}}).catch(()=>null);
  return {status:'unavailable' as const};
 }
}

const pinByContract=new Map<string,string>([
 ...approvedMarkets.map(p=>[p.contract,p.projectId] as const),
 // Independently matched to the reviewed collection. This adds no market or portfolio pin.
 ['0x1d3f3b153533bde7912da634b38ab50b3b90456d','guns-of-the-hood'],
]);
const curatedProjects=new Map(getSeedProjects().map(p=>[p.id,{id:p.id,slug:p.slug,name:p.name}]));
export async function loadChainPreviewProjects(db:D1Database,ids:readonly string[]):Promise<PreviewProject[]>{
 const wanted=[...new Set(ids)].filter(id=>curatedProjects.has(id)).slice(0,32);
 if(!wanted.length)return [];
 const {results}=await db.prepare(`SELECT wanted.value AS id,c.name_override
  FROM json_each(?) wanted LEFT JOIN project_controls c ON c.project_id=wanted.value
  WHERE ${publicProjectSql('wanted.value')}`).bind(JSON.stringify(wanted)).all<{id:string;name_override:string|null}>();
 return results.flatMap(p=>{
  const project=curatedProjects.get(p.id);
  return project?[{...project,name:p.name_override||project.name}]:[];
 });
}
export async function mintChainPreview(bucket:R2Bucket,now:number,loadProjects:(ids:readonly string[])=>Promise<PreviewProject[]>):Promise<PreviewResponse>{
 const [data,finalized]=await Promise.all([readProvisionalDiscovery(bucket,now),discoveryWatermarks(bucket)]);
 if(!data)return {status:'unavailable'};
 const ids=new Map<string,PreviewEvent['kind']>();
 for(const row of [...data.rows].reverse()){
  if(finalized&&row.block<=(row.kind==='schedule'?finalized.phases:finalized.mints))continue;
  const id=pinByContract.get(row.contract);
  if(id&&(row.kind==='schedule'||row.kind==='mint')&&!ids.has(id))ids.set(id,row.kind);
 }
 const projects=ids.size?new Map((await loadProjects([...ids.keys()])).map(p=>[p.id,p])):new Map<string,PreviewProject>();
 const events:PreviewEvent[]=[];
 for(const [id,kind] of ids){
  const project=projects.get(id);
  if(project&&/^[a-z0-9][a-z0-9-]{0,119}$/.test(project.slug))events.push({slug:project.slug,name:project.name,kind});
  if(events.length===5)break;
 }
 return {status:'unconfirmed',at:data.tip.timestamp*1000,expiresAt:Math.min(data.at+45_000,data.tip.timestamp*1000+35_000),events};
}
