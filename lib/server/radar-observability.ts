import {forwardAnchor} from './forward-anchor';
import type {advanceDiscovery} from './nft-discovery';
import type {publishAutonomousMintRadar} from './autonomous-mint-radar';

const key=`intelligence/forward/${forwardAnchor.block}/radar-observations.json`, hour=3_600_000, max=96;
type Scan=Awaited<ReturnType<typeof advanceDiscovery>>;
type Publication=Awaited<ReturnType<typeof publishAutonomousMintRadar>>;
export type RadarSource='clock'|'github'|'github-catchup'|'scheduled-backup'|'traffic';
type Benchmark=NonNullable<Publication['benchmark']>;
type Observation={at:number;source:RadarSource;status:Scan['status'];lanes?:Scan['lanes'];publication?:Publication['status'];enrichment?:Publication['enrichment']};
type Watermark={at:number;through:number;remaining:number|null};
type Log={runs:Observation[];samples:(Benchmark&{at:number})[];watermark?:Watermark};
const empty=():Log=>({runs:[],samples:[]});
const bucketHour=(at:number)=>Math.floor(at/hour);
function watermark(data:Log){
 const observed=data.runs.flatMap(r=>{
  const lane=r.lanes?.mints;
  return lane&&lane.status!=='unavailable'?[{at:r.at,through:lane.through,remaining:lane.remaining}]:[];
 });
 return [...(data.watermark?[data.watermark]:[]),...observed].sort((a,b)=>b.through-a.through||b.at-a.at)[0];
}
export async function readRadarObservations(bucket:R2Bucket){
 const log=await (await bucket.get(key))?.json<Log>();
 return log&&Array.isArray(log.runs)&&Array.isArray(log.samples)?log:empty();
}
export async function recordRadarObservation(bucket:R2Bucket,at:number,source:RadarSource,result:Scan,publication?:Publication){
 const row:Observation={at,source,status:result.status,lanes:result.lanes,publication:publication?.status,enrichment:publication?.enrichment};
 for(let attempt=0;attempt<3;attempt++){
  const prior=await bucket.get(key);
  const value=prior?await prior.json<Log>():empty();
  const runs=value.runs.filter(r=>r.at>at-max*hour);
  const index=runs.findIndex(r=>r.source===source&&bucketHour(r.at)===bucketHour(at));
  if(index<0)runs.push(row);
  else if(runs[index].at<=at)runs[index]=row;
  const samples=value.samples.filter(r=>r.at>at-max*hour);
  const sample=publication?.status==='observed'&&publication.benchmark;
  if(sample&&!samples.some(r=>r.from===sample.from&&r.through===sample.through))samples.push({...sample,at});
  const finalized=watermark({...value,runs:[...value.runs,row]});
  const next={watermark:finalized,runs:runs.sort((a,b)=>b.at-a.at).slice(0,max*4),samples:samples.sort((a,b)=>b.at-a.at).slice(0,max)};
  if(await bucket.put(key,JSON.stringify(next),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}}))return true;
 }
 return false;
}
export async function publicRadarObservations(bucket:R2Bucket,now:number){
 const data=await readRadarObservations(bucket);
 const {samples}=data;
 const current=watermark(data);
 const coverage=(['phases','mints','deployments'] as const).flatMap(id=>{
  const attempts=data.runs.filter(r=>r.at<=now&&r.at>now-max*hour&&r.lanes?.[id]);
  if(!attempts.length)return [];
  const successful=attempts.filter(r=>r.lanes?.[id]?.status!=='unavailable')
   .sort((a,b)=>b.lanes![id]!.through-a.lanes![id]!.through||b.at-a.at)[0];
  const lane=successful?.lanes?.[id];
  const sample=id==='deployments'?successful?.lanes?.deployments?.directSample:undefined;
  return [{id,...(id==='deployments'?{scope:'creation-signals',directSample:sample??null}:{}),through:lane?.through??null,remaining:lane?.remaining??null,at:successful?.at??null,
   state:attempts[0].lanes![id]!.status==='unavailable'?'unavailable' as const:lane?.remaining===0?'current' as const:'catching-up' as const}];
 });
 const sample=samples.find(s=>s.at<=now&&s.at>now-max*hour)??null;
 return {finalizedScan:current&&current.at<=now&&current.at>now-max*hour?current:null,sample,...(coverage.some(c=>c.id!=='mints')?{coverage}: {})};
}
