import {hiddenSponsorshipResponse} from '@/lib/server/site-availability';
import {database,requireAdmin,requireIdentity,runtime} from '@/lib/server/runtime';
import {handle,json,readMutation} from '@/lib/server/http';
import {beginCampaignCheckout,cancelRequest,reconcileEthCampaign,requestCampaign,reviewCampaign,sponsorDesk} from '@/lib/server/rmt-advertising';
import {checkoutMode,readEthPrice,verifyAdTreasury} from '@/lib/server/rmt-eth';
import {isAddress} from '@/lib/server/lammb-rpc';
import {object} from '@/lib/server/bounded-data';
import {verifyLimit} from '@/lib/server/lammb-wallet';
import {InputError} from '@/lib/submission-validation';
export const dynamic='force-dynamic';
export function GET(request:Request){return hiddenSponsorshipResponse(request)??handle(async()=>{
  const user=await requireIdentity(request);
  const actor=await requireAdmin(request).catch(()=>null);
  return json(await sponsorDesk(database(),user.userId,actor?.role==='owner'||actor?.role==='admin',runtime(),actor?.role==='owner'));
});}
export function POST(request:Request){return hiddenSponsorshipResponse(request)??handle(async()=>{
  const body=object(await readMutation(request)),user=await requireIdentity(request,true),config=runtime(),db=database();
  if(body.action==='request')return json(await requestCampaign(db,user.userId,body.projectId,body.tier),201);
  if(body.action==='cancel'){await cancelRequest(db,user.userId,body.id);return json({saved:true});}
  if(body.action==='sync-own'){
    await verifyLimit(db,'ads-sync:'+user.userId,12,60_000);
    return json(await reconcileEthCampaign(db,body.id,body.hash,user.userId));
  }
  if(body.action==='checkout'){
    await verifyLimit(db,'ads-quote:'+user.userId,8,60_000);
    return json(await beginCampaignCheckout(db,config,user.userId,body.id,new URL(request.url).origin));
  }
  if(body.action==='inspect-treasury'){
    const actor=await requireAdmin(request),recipient=config.RMT_AD_ETH_TREASURY?.toLowerCase();
    if(actor.role!=='owner')throw new InputError('Only the RMT owner can check payment readiness.',403);
    if(!isAddress(recipient))throw new InputError('No Robinhood Chain receiving wallet is configured.',503);
    await verifyLimit(db,'ads-readiness:'+actor.userId,6,60_000);
    await Promise.all([verifyAdTreasury(recipient),readEthPrice()]);
    return json({verified:true,recipient});
  }
  if(body.action==='review'||body.action==='reconcile'){
    const actor=await requireAdmin(request);
    if(actor.role!=='owner'&&actor.role!=='admin')throw new InputError('Only an RMT administrator may manage sponsored campaigns.',403);
    if(body.action==='reconcile'){
      await verifyLimit(db,'ads-staff-sync:'+actor.userId,12,60_000);
      return json(await reconcileEthCampaign(db,body.id,body.hash));
    }
    if(body.decision==='approve'&&!checkoutMode(config))throw new InputError('Configure Robinhood ETH checkout before approving a payable campaign.',503);
    return json(await reviewCampaign(db,actor.userId,body.id,body.decision,body.reason,'live'));
  }
  throw new InputError('Choose a valid advertising action.',400);
});}
