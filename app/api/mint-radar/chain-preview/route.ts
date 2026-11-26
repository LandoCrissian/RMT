import {waitUntil} from 'cloudflare:workers';
import {runtime} from '@/lib/server/runtime';
import {json} from '@/lib/server/http';
import {loadChainPreviewProjects,mintChainPreview,refreshMintChainPreview} from '@/lib/server/mint-radar-chain-preview';

export const dynamic='force-dynamic';

export async function GET(req:Request){
 const env=runtime();
 if(env.RMT_NFT_DISCOVERY_PROVISIONAL!=='1'||env.RMT_NFT_DISCOVERY_PREVIEW!=='1'||!env.BUCKET||!env.DB)return json({status:'disabled'});
 if(req.headers.get('Sec-Fetch-Site')==='cross-site')return json({status:'unavailable'},403);
 const db=env.DB, bucket=env.BUCKET,now=Date.now();
 waitUntil(refreshMintChainPreview(bucket,now).catch(()=>null));
 try{return json(await mintChainPreview(bucket,now,ids=>loadChainPreviewProjects(db,ids)));}
 catch{return json({status:'unavailable'});}
}
