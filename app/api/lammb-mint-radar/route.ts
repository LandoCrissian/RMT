import {waitUntil} from 'cloudflare:workers';
import {runtime} from '@/lib/server/runtime';
import {readMintRadar,refreshMintRadar} from '@/lib/server/lammb-mint-radar';
import {freshness} from '@/lib/lammb-mint-radar';
export const dynamic='force-dynamic';
export async function GET(){
 const options={headers:{'Cache-Control':'no-store'}};
 try{
  const env=runtime(),now=Date.now(),{r}=await readMintRadar(env.BUCKET,now);
  if(env.BUCKET&&(!r.attempt||now-r.attempt>=freshness)&&now>=r.retryAt){
   // One CAS lease per hour shared with the scheduled path. The HTML does
   // not wait for OpenSea and no visitor input reaches a provider.
   waitUntil(refreshMintRadar(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY,now).catch(()=>undefined));
  }
  const {attempt,completeAt,status,feedOk,detailOk,quota,limit}=r;
  return Response.json({attempt,completeAt,status,feedOk,detailOk,quota,limit},options);
 }catch{return Response.json({status:'unavailable'},options);}
}
