import {database,runtime} from '@/lib/server/runtime';
import {findPublicProject} from '@/lib/server/repository';
import {maxMarketSnapshotAge,readMarket} from '@/lib/server/market-intelligence';
import {readForwardChainMarket} from '@/lib/server/chain-market';
export const dynamic='force-dynamic';
export async function GET(){
  const headers={'Cache-Control':'no-store'};
  const forward=await readForwardChainMarket(runtime().BUCKET).catch(()=>null);
  try {
    if(!runtime().RMT_OPENSEA_READ_TOKEN)return Response.json({market:null,forward},{headers});
    const market=await readMarket(runtime().BUCKET);
    if(!market||!market.trends.length)return Response.json({market:null,forward},{headers});
    const db=database();
    const resolved=await Promise.allSettled(market.trends.map(async t=>{await findPublicProject(db,t.projectId);return t;}));
    const trends=resolved.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
    return Response.json({forward,market:trends.length?{...market,expiresAt:market.asOf+maxMarketSnapshotAge,trends}:null},{headers});
  }catch{return Response.json({market:null,forward},{headers});}
}
