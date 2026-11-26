import {controlObject,controlQuery,requireControl} from '@/lib/server/control-access';
import {handle,json,readMutation} from '@/lib/server/http';
import {runtime} from '@/lib/server/runtime';
import {InputError} from '@/lib/submission-validation';
import {readMintLeads,writeMintLeads} from '@/lib/server/mint-collaborations';
import {readMintRadar} from '@/lib/server/lammb-mint-radar';
import {radarWatchlist} from '@/lib/lammb-mint-radar';
export const dynamic='force-dynamic';

async function ownerBucket(request:Request){
 const actor=await requireControl(request,'roles');
 if(actor.role!=='owner')throw new InputError('Only the site owner can access collaboration leads.',403);
 const bucket=runtime().BUCKET;
 if(!bucket)throw new InputError('Collaboration storage is unavailable.',503);
 return bucket;
}
async function response(bucket:R2Bucket){
 const now=Date.now(),[{revision,leads},{r}]=await Promise.all([readMintLeads(bucket),readMintRadar(bucket,now)]);
 const candidates=radarWatchlist(r.frames,now).map(({drop:{name,slug,contract,at}})=>({name,slug,contract,at}));
 return json({revision,leads,candidates});
}
export function GET(request:Request){return handle(async()=>{const bucket=await ownerBucket(request);controlQuery(request,[]);return response(bucket);});}
export function PATCH(request:Request){return handle(async()=>{
 const bucket=await ownerBucket(request);
 await writeMintLeads(bucket,controlObject(await readMutation(request),['action','revision','source','excerpt','id','status']));
 return response(bucket);
});}
