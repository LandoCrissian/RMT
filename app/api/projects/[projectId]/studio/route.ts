import {database,requireIdentity} from '@/lib/server/runtime';
import {libraryAccountConflict} from '@/lib/server/library';
import {builderStudioReport} from '@/lib/server/builder-studio';
import {controlQuery} from '@/lib/server/control-access';
import {handle,json} from '@/lib/server/http';
export const dynamic='force-dynamic';
export function GET(request:Request,{params}:{params:Promise<{projectId:string}>}){return handle(async()=>{
 const user=await requireIdentity(request);
 const conflict=libraryAccountConflict(request,user.userId);
 if(conflict)return conflict;
 controlQuery(request,[]);
 return json(await builderStudioReport(database(),user.userId,(await params).projectId));
});}
