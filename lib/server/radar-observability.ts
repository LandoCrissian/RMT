import type {advanceDiscovery} from './nft-discovery';
import type {publishAutonomousMintRadar} from './autonomous-mint-radar';

const key='intelligence/radar-observations-v3.json', hour=3_600_000, max=96;
type Scan=Awaited<ReturnType<typeof advanceDiscovery>>;
type Publication=Awaited<ReturnType<typeof publishAutonomousMintRadar>>;
export type RadarSource='github'|'scheduled-backup'|'traffic';
type Benchmark=NonNullable<Publication['benchmark']>;
type Observation={at:number;source:RadarSource;status:Scan['status'];lanes?:Scan['lanes'];publication?:Publication['status'];enrichment?:Publication['enrichment']};
type Log={runs:Observation[];samples:(Benchmark&{at:number})[]};
const empty=():Log=>({runs:[],samples:[]});
const bucketHour=(at:number)=>Math.floor(at/hour);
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
  const next={runs:runs.sort((a,b)=>b.at-a.at).slice(0,max*3),samples:samples.sort((a,b)=>b.at-a.at).slice(0,max)};
  if(await bucket.put(key,JSON.stringify(next),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}}))return true;
 }
 return false;
}
export async function publicRadarObservations(bucket:R2Bucket,now:number){
 const {runs,samples}=await readRadarObservations(bucket);
 const current=runs.filter(r=>r.at<=now&&r.at>now-max*hour).find(r=>r.lanes?.mints?.status==='advanced'||r.lanes?.mints?.status==='caught-up');
 const sample=samples.find(s=>s.at<=now&&s.at>now-max*hour)??null;
 return {finalizedScan:current?.lanes?.mints?{at:current.at,through:current.lanes.mints.through,remaining:current.lanes.mints.remaining}:null,sample};
}
