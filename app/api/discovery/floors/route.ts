import {waitUntil} from 'cloudflare:workers';
import {readDirectoryUsdSnapshot,refreshDirectoryUsd} from '@/lib/server/directory-usd';
import type {FloorUsdRate} from '@/lib/directory-floor-label';
import {runtime} from '@/lib/server/runtime';
import {readDirectoryFloorSnapshot,refreshDirectoryFloors} from '@/lib/server/directory-floors';
import {readDirectoryOfferSnapshot,refreshDirectoryOffers} from '@/lib/server/directory-offers';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'no-store'};
 try{
  const env=runtime(),now=Date.now(),{quotes,lastKnown,backstopDue}=await readDirectoryFloorSnapshot(env.BUCKET,now);
  // Cache-only response. If the scheduled job did not run, a single lease
  // holder can warm the reviewed collection set without delaying the page.
  const {quotes:offers,due:offersDue}=await readDirectoryOfferSnapshot(env.BUCKET,now).catch(()=>({quotes:{},due:false}));
  if(env.BUCKET&&env.RMT_OPENSEA_READ_TOKEN&&(backstopDue||offersDue)){
   const warmup=async()=>{
    if(backstopDue)await refreshDirectoryFloors(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY,now,true).catch(()=>undefined);
    if(offersDue)await refreshDirectoryOffers(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY).catch(()=>undefined);
   };
   waitUntil(warmup());
  }
  let usdRate:FloorUsdRate|null=null,lastUsdRate:FloorUsdRate|null=null;
  if(env.BUCKET&&(Object.keys(quotes).length||Object.keys(lastKnown).length||Object.keys(offers).length)){
   try{
    const cached=await readDirectoryUsdSnapshot(env.BUCKET,now);
    usdRate=cached.rate;
    lastUsdRate=cached.lastRate;
    if(cached.due){
     const update=refreshDirectoryUsd(env.BUCKET,now).catch(()=>null);
     if(usdRate)waitUntil(update);
     else usdRate=await update;
    }
   }catch{/* Keep eligible ETH quotes if the exchange-rate cache fails. */}
  }
  return Response.json({source:'OpenSea',quotes,lastKnown,offers,usdRate,lastUsdRate:usdRate??lastUsdRate},{headers});
 }catch{return Response.json({source:'OpenSea',quotes:{}},{headers});}
}
