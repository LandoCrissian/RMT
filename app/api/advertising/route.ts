import {database,requireAdmin,requireIdentity,runtime} from '@/lib/server/runtime';
import {handle,json,readMutation} from '@/lib/server/http';
import {beginCampaignCheckout,cancelRequest,reconcileCampaign,reconcileOwnCampaign,requestCampaign,reviewCampaign,sponsorDesk} from '@/lib/server/rmt-advertising';
import {checkoutMode,object} from '@/lib/server/rmt-stripe';
import {verifyLimit} from '@/lib/server/lammb-wallet';
import {InputError} from '@/lib/submission-validation';
export const dynamic='force-dynamic';
export function GET(request:Request){return handle(async()=>{
  const user=await requireIdentity(request);
  const actor=await requireAdmin(request).catch(()=>null);
  return json(await sponsorDesk(database(),user.userId,actor?.role==='owner'||actor?.role==='admin',runtime()));
});}
export function POST(request:Request){return handle(async()=>{
  const body=object(await readMutation(request)),user=await requireIdentity(request,true),config=runtime(),db=database();
  if(body.action==='request')return json(await requestCampaign(db,user.userId,body.projectId,body.tier),201);
  if(body.action==='cancel'){await cancelRequest(db,user.userId,body.id);return json({saved:true});}
  if(body.action==='sync-own'){await verifyLimit(db,'ads-sync:'+user.userId,12,60_000);return json(await reconcileOwnCampaign(db,config,user.userId,body.id));}
  if(body.action==='checkout')return json(await beginCampaignCheckout(db,config,user.userId,body.id,new URL(request.url).origin));
  if(body.action==='review'||body.action==='reconcile'){
    const actor=await requireAdmin(request);
    if(actor.role!=='owner'&&actor.role!=='admin')throw new InputError('Only an RMT administrator may manage sponsored campaigns.',403);
    if(body.action==='reconcile')return json(await reconcileCampaign(db,config,body.id));
    const mode=checkoutMode(config);
    if(body.decision==='approve'&&!mode)throw new InputError('Configure Stripe before approving a payable campaign.',503);
    return json(await reviewCampaign(db,actor.userId,body.id,body.decision,body.reason,mode??'test'));
  }
  throw new InputError('Choose a valid advertising action.',400);
});}
