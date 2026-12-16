import {advanceDeployers} from '@/lib/server/scout-deployers';
import {runForecasts} from '@/lib/server/scout-predict';
import {advancePublicOwners} from '@/lib/server/scout-owners';
import {advanceRadarEnrichment,readRadarEnrichmentHealth,tickRadarExplorer} from '@/lib/server/radar-intelligence';
import {waitUntil} from 'cloudflare:workers';
import {publishAutonomousMintRadar} from '@/lib/server/autonomous-mint-radar';
import {refreshMintRadar,readMintRadar} from '@/lib/server/lammb-mint-radar';
import {refreshDirectoryOffers} from '@/lib/server/directory-offers';
import {refreshDirectoryFloors} from '@/lib/server/directory-floors';
import {admitForwardClock} from '@/lib/server/forward-clock';
import {requireMarketCollector} from '@/lib/server/collector-identity';
import {chainProviders,refreshChainShadow} from '@/lib/server/chain-market';
import {refreshMintChainPreview} from '@/lib/server/mint-radar-chain-preview';
import {refreshPublicMintIntake} from '@/lib/server/public-mint-intake';
import {recordRadarObservation,readRadarObservations} from '@/lib/server/radar-observability';
import {readOpenSeaRotationHealth} from '@/lib/server/opensea-rotation';
import {openSeaCooldown} from '@/lib/server/opensea-cooldown';
import {recoverIndex} from '@/lib/server/index-recovery';
import {advanceDiscovery} from '@/lib/server/nft-discovery';
import {refreshMarket} from '@/lib/server/market-intelligence';
import {operationSample,observeOperationsDomains,recordOperation} from '@/lib/server/operations';
import type {OperationKind} from '@/lib/operations';
import {runtime} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  const env=runtime(), at=Date.now(), operation=request.headers.get('x-rmt-market-operation');
  const clock=request.headers.has('x-rmt-clock-signature')
    ?await admitForwardClock(request,env.BUCKET,env.RMT_FORWARD_CLOCK_KEY,at):null;
  if(clock&&!clock.admitted)return json({status:'recent',deduplicated:true});
  if(operation==='index-recovery'){
    if(!clock||!env.BUCKET)return json({status:'unavailable'},403);
    const market=Number(clock.slot)%120===0;
    if(!market&&env.RMT_NFT_DISCOVERY_SHADOW!=='1')return json({status:'disabled'});
    return json(await recoverIndex(env.BUCKET,at,market,env.RMT_NFT_DISCOVERY_SHADOW==='1'));
  }
  const run=clock?undefined:await requireMarketCollector(request);
  const source=clock?'clock':'github';
  if(operation==='directory-offers')return json(await refreshDirectoryOffers(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY,at));
  if(operation==='nft-discovery-health'){
    const bucket=env.BUCKET;
    if(!bucket)return json({status:'not-configured'});
    const [history,renewal,cooldownUntil,radarEnrichment]=await Promise.all([
      readRadarObservations(bucket),readOpenSeaRotationHealth(bucket,env.RMT_OPENSEA_ROTATION_KEY,at).catch(()=>({state:'unavailable'})),
      openSeaCooldown(bucket,at),readRadarEnrichmentHealth(bucket,at).catch(()=>null)]);
    const last=history.runs.find(r=>(r.source==='github'||r.source==='clock')&&r.enrichment&&!['not-needed','cooldown'].includes(r.enrichment.status));
    const diagnostic=last?.enrichment?.status==='marketplace-http'&&'code' in last.enrichment&&[401,403].includes(last.enrichment.code??0)
      ? 'marketplace-rejected-credential' : last?.enrichment?.status??'no-attempt-recorded';
    return json({status:'ok',history,radarEnrichment,marketplace:{diagnostic,lastAttemptAt:last?.at??null,
      bootstrapConfigured:Boolean(env.RMT_OPENSEA_READ_TOKEN),
      rotationConfigured:/^[0-9a-f]{64}$/i.test(env.RMT_OPENSEA_ROTATION_KEY??''),renewal,cooldownUntil}});
  }
  if(operation==='nft-radar-enrichment'){
    if(!env.BUCKET||!env.DB||env.RMT_NFT_DISCOVERY_PUBLIC!=='1'||env.RMT_NFT_DISCOVERY_SHADOW!=='1')return json({status:'disabled'});
    const [status,explorer]=await Promise.all([advanceRadarEnrichment(env.BUCKET,env.DB,at,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY),
      tickRadarExplorer(env.BUCKET,env.DB,at).catch(()=>null)]);
    return json({status,explorer,queue:await readRadarEnrichmentHealth(env.BUCKET,at)});
  }
  if(operation==='nft-discovery-provisional'){
    if(env.RMT_NFT_DISCOVERY_PROVISIONAL!=='1')return json({status:'disabled'});
    return json(env.BUCKET?await refreshMintChainPreview(env.BUCKET,at):{status:'not-configured'});
  }
  if(operation==='nft-discovery-intake'){
    if(env.RMT_NFT_DISCOVERY_SHADOW!=='1'||!env.BUCKET)return json({status:'disabled'});
    const candidates=await refreshPublicMintIntake(env.BUCKET,at);
    return json({status:'private-review',candidates:candidates.slice(0,30)});
  }
  if(operation==='nft-discovery-catchup')return json({status:'retired'},410);
  if(operation==='nft-discovery-shadow'){
    if(env.RMT_NFT_DISCOVERY_SHADOW!=='1')return json({status:'disabled'});
    const result=await advanceDiscovery(env.BUCKET,chainProviders(env.RMT_ALCHEMY_ROBINHOOD_KEY),at);
    if(env.BUCKET && result.lanes?.phases && result.lanes.mints && (result.lanes.phases.status!=='unavailable'||result.lanes.mints.status==='advanced')){
      if(env.RMT_NFT_DISCOVERY_PUBLIC==='1' && env.DB){
        const {r}=await readMintRadar(env.BUCKET,at);
        const publicRadar=await publishAutonomousMintRadar(env.BUCKET,env.DB,r,at,
          Math.min(result.lanes.phases.through,result.lanes.mints.through),
          env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY,result.lanes.phases.through,result.lanes.mints.through);
        waitUntil(recordRadarObservation(env.BUCKET,at,source,result,publicRadar).catch(()=>false));
        waitUntil(advancePublicOwners(env.BUCKET,env.DB,Date.now()).catch(()=>{}));
        waitUntil(runForecasts(env.BUCKET,Date.now()).catch(()=>{}));
        waitUntil(advanceDeployers(env.BUCKET,env.DB,Date.now()).catch(()=>{}));
        return json({...result,publicRadar});
      }
      waitUntil(refreshPublicMintIntake(env.BUCKET,at).catch(()=>null));
    }
    if(env.BUCKET)waitUntil(recordRadarObservation(env.BUCKET,at,source,result).catch(()=>false));
    return json(result);
  }
  const kind:OperationKind=operation==='chain-shadow'?'chain':operation==='directory-floors'?'floors':'sales';
  const record=(result:unknown)=>recordOperation(env.BUCKET,kind,operationSample(kind,result,at,run))
    .catch(()=>console.warn('RMT operations observation could not be stored',kind));
  if(kind==='chain')waitUntil(observeOperationsDomains(env.BUCKET,at).catch(()=>{}));
  try{
    const result=kind==='chain'?await refreshChainShadow(env.BUCKET,chainProviders(env.RMT_ALCHEMY_ROBINHOOD_KEY)):
      kind==='floors'?await refreshDirectoryFloors(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY):
      await refreshMarket(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,at,env.RMT_OPENSEA_ROTATION_KEY,env.RMT_OPENSEA_BOOTSTRAP_METADATA);
    waitUntil(record(result));
    if(kind==='floors'&&result.status==='observed'){
      waitUntil(refreshMintRadar(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY).catch(()=>undefined));
    }
    return json(result);
  }catch(error){
    waitUntil(record({status:'unavailable'}));
    throw error;
  }
});}
