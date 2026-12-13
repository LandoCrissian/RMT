import {activityUnavailable,nftWindow} from '@/lib/server/nft-window';
export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(await nftWindow(),{headers:{'Cache-Control':'public, max-age=60'}});}
 catch(error){return activityUnavailable(error);}
}
