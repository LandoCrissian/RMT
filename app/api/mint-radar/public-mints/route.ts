import {waitUntil} from 'cloudflare:workers';
import {runtime} from '@/lib/server/runtime';
import {json} from '@/lib/server/http';
import {readPublicMintFinder,refreshPublicMintFinder} from '@/lib/server/public-mint-finder';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const env=runtime(),now=Date.now();
 if(env.RMT_PUBLIC_MINT_FINDER!=='1'||!env.BUCKET||!env.DB)return json({status:'disabled'});
 if(req.headers.get('Sec-Fetch-Site')==='cross-site')return json({status:'unavailable'},403);
 waitUntil(refreshPublicMintFinder(env.BUCKET,now).catch(()=>null));
 try{return json({status:'ok',rows:await readPublicMintFinder(env.BUCKET,env.DB,now)});}
 catch{return json({status:'unavailable'});}
}
