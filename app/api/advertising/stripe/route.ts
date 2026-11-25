import {database,runtime} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
import {applyStripeEvent} from '@/lib/server/rmt-advertising';
import {verifyStripeEvent} from '@/lib/server/rmt-stripe';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  const config=runtime();
  if(!config.RMT_AD_STRIPE_WEBHOOK_SECRET)return json({error:'Not found.'},404);
  const event=await verifyStripeEvent(request,config.RMT_AD_STRIPE_WEBHOOK_SECRET);
  await applyStripeEvent(database(),config,event);
  return json({received:true});
});}
