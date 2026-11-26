import {controlObject,controlQuery,requireControl} from '@/lib/server/control-access';
import {handle,json,readMutation} from '@/lib/server/http';
import {database,runtime} from '@/lib/server/runtime';
import {InputError} from '@/lib/submission-validation';
import {readMintLeads,writeMintLeads} from '@/lib/server/mint-collaborations';
import {readMintRadar} from '@/lib/server/lammb-mint-radar';
import {builderInvitations,marketplaceCandidates} from '@/lib/server/mint-collaboration-sources';
import {builderLead,isTeamBlocked} from '@/lib/mint-collaborations';
export const dynamic='force-dynamic';

async function ownerBucket(request:Request){
 const actor=await requireControl(request,'roles');
 if(actor.role!=='owner')throw new InputError('Only the site owner can access collaboration leads.',403);
 const bucket=runtime().BUCKET;
 if(!bucket)throw new InputError('Collaboration storage is unavailable.',503);
 return bucket;
}
async function response(bucket:R2Bucket){
 const now=Date.now(),[{revision,leads},market,builder]=await Promise.all([readMintLeads(bucket),readMintRadar(bucket,now).catch(()=>null),builderInvitations(database(),now).catch(()=>null)]);
 const live=new Map(builder?.map(x=>[x.id,x])), existing=new Set(leads.map(x=>x.id));
 const actionable=(builder??[]).filter(x=>!existing.has(x.id)&&!isTeamBlocked(leads,builderLead(x,now),'opt-out')).slice(0,12);
 const reviewed=leads.map(x=>{const current=live.get(x.id);return x.builder&&(!current||current.revision!==x.builder.revision||current.handle!==x.builder.handle)?{...x,sourceInactive:true}:x;});
 return json({revision,leads:reviewed,builder:actionable,builderAvailable:builder!==null,candidates:marketplaceCandidates(market?.r.frames??[],now,market?.r.discovered),marketStatus:market?.r.status??'unavailable',marketCheckedAt:market?.r.attempt??0});
}
export function GET(request:Request){return handle(async()=>{const bucket=await ownerBucket(request);controlQuery(request,[]);return response(bucket);});}
export function PATCH(request:Request){return handle(async()=>{
 const bucket=await ownerBucket(request);
 await writeMintLeads(bucket,controlObject(await readMutation(request),['action','revision','source','excerpt','id','status','sourceRevision']),Date.now(),async id=>(await builderInvitations(database(),Date.now(),id))[0]);
 return response(bucket);
});}
