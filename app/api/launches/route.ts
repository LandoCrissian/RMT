import {launches} from '@/lib/server/launches';
import {activityUnavailable} from '@/lib/server/nft-window';
import {verifiedActivityCache} from '@/lib/server/activity-cache';
import {runtime} from '@/lib/server/runtime';
export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(await verifiedActivityCache(runtime().BUCKET,'launches',launches),{headers:{'Cache-Control':'no-store'}});}
 catch(error){return activityUnavailable(error);}
}
