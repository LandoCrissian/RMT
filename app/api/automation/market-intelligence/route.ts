import {requireMarketCollector} from '@/lib/server/collector-identity';
import {refreshMarket} from '@/lib/server/market-intelligence';
import {runtime} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  await requireMarketCollector(request);
  const env=runtime();
  return json(await refreshMarket(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,Date.now(),env.RMT_OPENSEA_ROTATION_KEY));
});}
