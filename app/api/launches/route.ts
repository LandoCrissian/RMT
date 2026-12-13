import {launches} from '@/lib/server/launches';
import {activityUnavailable} from '@/lib/server/nft-window';
export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(await launches(),{headers:{'Cache-Control':'public, max-age=60'}});}
 catch(error){return activityUnavailable(error);}
}
