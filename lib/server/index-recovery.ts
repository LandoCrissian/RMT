import {readForwardChainMarket,refreshChainShadow,archiveProvider} from './chain-market';
import {advanceDiscovery} from './nft-discovery';
import {publicRadarObservations,recordRadarObservation} from './radar-observability';
import {refreshPublicMintIntake} from './public-mint-intake';

// A separate, signed minute slot. Leave near-tip work to the regular clock.
// This path never makes marketplace requests or publishes unreviewed listings.
export function behind(lag:number|null|undefined,at:number|null|undefined,now:number){
 return typeof lag==='number'&&Number.isSafeInteger(lag)&&lag>16384&&
  typeof at==='number'&&Number.isSafeInteger(at)&&at<=now&&now-at<6*3600000;
}
type Coverage=NonNullable<Awaited<ReturnType<typeof publicRadarObservations>>['coverage']>;
export function recoveryMode(coverage:Coverage|undefined,now:number){
 const delayed=coverage?.filter(l=>behind(l.remaining,l.at,now));
 if(!delayed?.length)return null;
 const current=(id:string)=>coverage?.some(l=>l.id===id&&l.state==='current'&&l.remaining===0&&
  typeof l.at==='number'&&Number.isSafeInteger(l.at)&&now>=l.at&&now-l.at<15*60_000);
 return delayed.some(l=>l.id==='deployments')&&current('phases')&&current('mints')?'deployment-recovery':'all';
}
export async function recoverIndex(bucket:R2Bucket,now:number,market:boolean,discoveryEnabled=!market){
 const hold='intelligence/index-recovery/hold.json';
 const last=await (await bucket.get(hold))?.json<{at:number}>();
 if(last&&now-last.at<15*60000)return {status:'cooldown'};
 const provider=archiveProvider();
 try{
  if(market){
   const f=await readForwardChainMarket(bucket,now);
   if(behind(f?.lagBlocks,f?.asOf,now)){
    const r=await refreshChainShadow(bucket,[provider],now);
    return {status:r.status,through:r.through,lagBlocks:r.lagBlocks};
   }
   // Use a spare signed slot only after an independently verified zero lag.
   if(!discoveryEnabled||f?.status!=='observed'||f.lagBlocks!==0||!f.asOf||f.asOf>now||now-f.asOf>=15*60_000)return {status:'not-needed'};
  }
  if(!discoveryEnabled)return {status:'not-needed'};
  const radar=await publicRadarObservations(bucket,now);
  const mode=recoveryMode(radar.coverage,now);
  if(!mode||(market&&mode!=='deployment-recovery'))return {status:'not-needed'};
  const r=await advanceDiscovery(bucket,[provider],now,mode);
  if(r.status==='observed'){
   await recordRadarObservation(bucket,now,'scheduled-backup',r);
   if(mode==='all')await refreshPublicMintIntake(bucket,now);
  }
  return {status:r.status,lanes:r.lanes};
 }finally{
  const counts=provider.diagnostics?.outcomes;
  if(counts?.['http-429']||counts?.['http-403']||counts?.['http-5xx']||counts?.timeout)
   await bucket.put(hold,JSON.stringify({at:now}));
 }
}
