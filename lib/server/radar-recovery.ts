import {advanceDiscovery} from './nft-discovery';
import {publishAutonomousMintRadar} from './autonomous-mint-radar';
import {recordRadarObservation,type RadarSource} from './radar-observability';
import {readMintRadar} from './lammb-mint-radar';

const statusKey='intelligence/radar-recovery-v1.json';
const snapshotKey='intelligence/autonomous-mint-radar-v1.json';
const staleAfter=25*60_000;
export async function recoverStaleRadar(bucket:R2Bucket,db:D1Database,now:number,from?:string,collect=advanceDiscovery,source:RadarSource='traffic'){
 const [snapshot,prior]=await Promise.all([bucket.get(snapshotKey),bucket.get(statusKey)]);
 const current=await snapshot?.json<{at:number}>();
 if(source==='traffic' && current && current.at<=now && now-current.at<staleAfter)return;
 const lease=await prior?.json<{next:number}>();
 if(lease&&lease.next>now)return;
 const claim=await bucket.put(statusKey,JSON.stringify({next:now+staleAfter}),
  {onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 if(!claim)return;
 // No request data or marketplace credentials enter visitor-triggered recovery.
 const result=await collect(bucket,undefined,now,from);
 let published;
 try{
  if(result.lanes?.phases&&result.lanes.mints&&(result.lanes.phases.status!=='unavailable'||result.lanes.mints.status==='advanced')){
   const {r}=await readMintRadar(bucket,now);
   published=await publishAutonomousMintRadar(bucket,db,r,now,
    Math.min(result.lanes.phases.through,result.lanes.mints.through),undefined,undefined,result.lanes.phases.through,result.lanes.mints.through);
  }
 }finally{
  await recordRadarObservation(bucket,now,source,result,published).catch(()=>false);
 }
}
