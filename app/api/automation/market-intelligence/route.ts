import {refreshDirectoryFloors} from '@/lib/server/directory-floors';
import {requireMarketCollector} from '@/lib/server/collector-identity';
import {chainProviders,refreshChainShadow} from '@/lib/server/chain-market';
import {refreshMarket} from '@/lib/server/market-intelligence';
import {runtime} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  await requireMarketCollector(request);
  const env=runtime();
  if(request.headers.get('x-rmt-market-operation')==='chain-shadow')return json(await refreshChainShadow(env.BUCKET,chainProviders(env.RMT_ALCHEMY_ROBINHOOD_KEY)));
  if(request.headers.get('x-rmt-market-operation')==='directory-floors')return json(await refreshDirectoryFloors(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,env.RMT_OPENSEA_ROTATION_KEY));
  return json(await refreshMarket(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,Date.now(),env.RMT_OPENSEA_ROTATION_KEY));
});}
