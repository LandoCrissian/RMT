import {advanceNftPaper,readNftPaper} from '@/lib/server/lammb-nft-paper';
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
  const paper=await readNftPaper(env.BUCKET).catch(()=>null);
  if(env.BUCKET&&['observed','no-verified-records'].includes(r.status)&&r.frames[0]&&(paper?.state.sourceAt??0)<r.frames[0].at){
    waitUntil(advanceNftPaper(env.BUCKET,r,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY,now).catch(()=>undefined));
  }
  const {attempt,completeAt,status,feedOk,detailOk,quota,limit}=r;
  return Response.json({attempt,completeAt,status,feedOk,detailOk,quota,limit,paper:paper?{run:paper.state.run,checks:paper.state.checks}:null},options);
 }catch{return Response.json({status:'unavailable'},options);}
}
