import {database,requireIdentity,runtime} from '@/lib/server/runtime';
import {libraryAccountConflict} from '@/lib/server/library';
import {libraryDashboard,saveLibraryDashboard} from '@/lib/server/library-dashboard';
import {pulseSavedIds} from '@/lib/pulse';
import {handle,json,readMutation} from '@/lib/server/http';
export const dynamic='force-dynamic';
export function GET(request:Request){return handle(async()=>{
 const account=request.headers.has('x-rmt-account')?await requireIdentity(request):null;
 if(account){const conflict=libraryAccountConflict(request,account.userId);if(conflict)return conflict;}
 const seen=request.headers.get('x-rmt-library-seen')??'';
 return json(await libraryDashboard(database(),runtime().BUCKET,account?.userId??null,
   account?[]:pulseSavedIds(request.headers.get('x-rmt-device-projects')),/^\d{1,13}$/.test(seen)?Number(seen):null));
});}
export function PUT(request:Request){return handle(async()=>{
 const account=await requireIdentity(request);
 return libraryAccountConflict(request,account.userId)??json(await saveLibraryDashboard(runtime().BUCKET,account.userId,await readMutation(request)));
});}
