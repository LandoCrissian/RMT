import {requireControl,controlObject} from '@/lib/server/control-access';
import {handle,json,readMutation} from '@/lib/server/http';
import {runtime} from '@/lib/server/runtime';
import {refreshMarket} from '@/lib/server/market-intelligence';
import {waitUntil} from 'cloudflare:workers';
import {advanceRadarEnrichment} from '@/lib/server/radar-intelligence';
import {refreshDirectoryFloors} from '@/lib/server/directory-floors';
import {refreshDirectoryOffers} from '@/lib/server/directory-offers';
import {InputError} from '@/lib/submission-validation';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  const actor=await requireControl(request,'review');
  if(actor.role!=='owner')throw new InputError('Only the RMT owner can refresh market data.',403);
  controlObject(await readMutation(request),[]);
  const env=runtime();
  const result=await refreshMarket(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,Date.now(),env.RMT_OPENSEA_ROTATION_KEY,env.RMT_OPENSEA_BOOTSTRAP_METADATA);
  const bucket=env.BUCKET,db=env.DB,token=env.RMT_OPENSEA_READ_TOKEN,secret=env.RMT_OPENSEA_ROTATION_KEY;
  if(bucket&&result.status==='observed'&&result.covered>0){
    // Warm only due reads, sequentially, using the existing shared quota gates.
    waitUntil((async()=>{
      if(db&&env.RMT_NFT_DISCOVERY_PUBLIC==='1'&&env.RMT_NFT_DISCOVERY_SHADOW==='1')
        await advanceRadarEnrichment(bucket,db,Date.now(),token,secret).catch(()=>null);
      await refreshDirectoryOffers(bucket,token,secret).catch(()=>null);
      await refreshDirectoryFloors(bucket,token,secret).catch(()=>null);
    })());
  }
  return json(result);
});}
