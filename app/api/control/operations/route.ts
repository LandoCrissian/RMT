import {runtime} from '@/lib/server/runtime';
import {requireControl,controlQuery} from '@/lib/server/control-access';
import {operationsReport} from '@/lib/server/operations';
import {handle,json} from '@/lib/server/http';
import {InputError} from '@/lib/submission-validation';
export const dynamic='force-dynamic';
export function GET(request:Request){return handle(async()=>{
 const actor=await requireControl(request,'roles');
 if(actor.role!=='owner')throw new InputError('RMT owner access is required.',403);
 controlQuery(request,[]);
 return json(await operationsReport(runtime()));
});}
