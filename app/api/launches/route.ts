import {launches} from '@/lib/server/launches';
export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(await launches(),{headers:{'Cache-Control':'public, max-age=60'}});}
 catch{return Response.json({status:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
