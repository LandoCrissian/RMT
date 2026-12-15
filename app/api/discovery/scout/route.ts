import {runtime} from '@/lib/server/runtime';
export const dynamic='force-dynamic';
import {publicSightings,scoutSource} from '@/lib/server/scout';
export async function GET(){
 const {BUCKET,DB}=runtime();
 const history=publicSightings(DB).catch(()=>[]);
 const [hood,crius]=await Promise.all((['hood','crius'] as const).map(name=>
  scoutSource(BUCKET,name).catch(()=>({checked:0,status:'unavailable',items:[]}))));
 return Response.json({hood,crius,sightings:await history},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
