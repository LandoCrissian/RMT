import {controlQuery} from '@/lib/server/control-access';
import {handle,json,readMutation} from '@/lib/server/http';
import {requireAdmin,runtime} from '@/lib/server/runtime';
import {InputError} from '@/lib/submission-validation';
import {readPlaytestReports,storePlaytestReport} from '@/lib/server/outskirts-feedback';
export const dynamic='force-dynamic';
function feedbackBucket(){
 const bucket=runtime().BUCKET;
 if(!bucket)throw new InputError('Playtest feedback is temporarily unavailable.',503);
 return bucket;
}
export function POST(request:Request){return handle(async()=>{
 const data=await readMutation(request);
 return json(await storePlaytestReport(feedbackBucket(),data),201);
});}
export function GET(request:Request){return handle(async()=>{
 const actor=await requireAdmin(request);
 if(actor.role!=='owner')throw new InputError('RMT owner access is required.',403);
 return json(await readPlaytestReports(feedbackBucket(),controlQuery(request,['day','cursor','build'])));
});}
