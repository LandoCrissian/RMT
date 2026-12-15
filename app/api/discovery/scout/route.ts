import {runtime} from '@/lib/server/runtime';
export const dynamic='force-dynamic';
import {scoutSource} from '@/lib/server/scout';
export async function GET(){
 const {BUCKET}=runtime();
 const [hood,crius]=await Promise.all((['hood','crius'] as const).map(name=>
  scoutSource(BUCKET,name).catch(()=>({checked:0,status:'unavailable',items:[]}))));
 return Response.json({hood,crius},{headers:{'Cache-Control':'public, max-age=60, s-maxage=120'}});
}
