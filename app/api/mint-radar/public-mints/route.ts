import {forwardAnchor} from '@/lib/server/forward-anchor';
import {waitUntil} from 'cloudflare:workers';
import {runtime} from '@/lib/server/runtime';
import {json} from '@/lib/server/http';
import {readPublicMintFinder,refreshPublicMintFinder} from '@/lib/server/public-mint-finder';
import {readRadarSnapshotTime} from '@/lib/server/autonomous-mint-radar';
import {publicRadarObservations} from '@/lib/server/radar-observability';
import {recoverStaleRadar} from '@/lib/server/radar-recovery';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const env=runtime(),now=Date.now();
 if(env.RMT_PUBLIC_MINT_FINDER!=='1'||!env.BUCKET||!env.DB)return json({status:'disabled'});
 if(req.headers.get('Sec-Fetch-Site')==='cross-site')return json({status:'unavailable'},403);
 if(env.RMT_NFT_DISCOVERY_PUBLIC==='1'&&env.RMT_NFT_DISCOVERY_SHADOW==='1')
  waitUntil(recoverStaleRadar(env.BUCKET,env.DB,now).catch(()=>null));
 waitUntil(refreshPublicMintFinder(env.BUCKET,now).catch(()=>null));
 try{
  const [rows,chainCheckedAt,discovery]=await Promise.all([readPublicMintFinder(env.BUCKET,env.DB,now),
   readRadarSnapshotTime(env.BUCKET,now).catch(()=>null),publicRadarObservations(env.BUCKET,now).catch(()=>null)]);
  return json({status:'ok',anchor:forwardAnchor,rows,chainCheckedAt,discovery});
 }
 catch{return json({status:'unavailable'});}
}
