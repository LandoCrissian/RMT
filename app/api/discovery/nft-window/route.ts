import {activityUnavailable,nftWindow} from '@/lib/server/nft-window';
import {verifiedActivityCache} from '@/lib/server/activity-cache';
import {runtime} from '@/lib/server/runtime';
export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(await verifiedActivityCache(runtime().BUCKET,'nfts',nftWindow),{headers:{'Cache-Control':'no-store'}});}
 catch(error){return activityUnavailable(error);}
}
