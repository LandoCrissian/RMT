import {requireControl,controlObject} from '@/lib/server/control-access';
import {handle,json,readMutation} from '@/lib/server/http';
import {runtime} from '@/lib/server/runtime';
import {refreshMarket} from '@/lib/server/market-intelligence';
import {InputError} from '@/lib/submission-validation';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  const actor=await requireControl(request,'review');
  if(actor.role!=='owner')throw new InputError('Only the RMT owner can refresh market data.',403);
  controlObject(await readMutation(request),[]);
  const env=runtime();
  return json(await refreshMarket(env.BUCKET,env.RMT_OPENSEA_READ_TOKEN,Date.now(),env.RMT_OPENSEA_ROTATION_KEY,env.RMT_OPENSEA_BOOTSTRAP_METADATA));
});}
