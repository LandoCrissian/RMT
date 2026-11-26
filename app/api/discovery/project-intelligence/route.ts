import {database,runtime} from '@/lib/server/runtime';
import {findPublicProject} from '@/lib/server/repository';
import {publicActivity} from '@/lib/server/activity';
import {discoveryEvents} from '@/lib/server/calendar';
import {readMarket} from '@/lib/server/market-intelligence';
import {readProjectFloorHistory} from '@/lib/server/directory-floors';

export const dynamic='force-dynamic';
export async function GET(request:Request){
 const id=new URL(request.url).searchParams.get('id')??'';
 const headers={'Cache-Control':'no-store'};
 if(!/^[a-z0-9][a-z0-9-]{0,119}$/.test(id))return Response.json({error:'not-found'},{status:404,headers});
 try{
  const db=database(),project=await findPublicProject(db,id),bucket=runtime().BUCKET;
  const [activity,events,history,market]=await Promise.all([
   publicActivity(db,{kind:'all',limit:6,cursor:null},{projects:[project]}).then(x=>x.items).catch(()=>[]),
   discoveryEvents(db,[project],null).catch(()=>[]),
   readProjectFloorHistory(bucket,id).catch(()=>[]),readMarket(bucket).catch(()=>null)
  ]);
  const observed=market?.trends.find(t=>t.projectId===id);
  return Response.json({id,activity:activity.filter(item=>item.updateId),events,history,metrics:observed&&market?{asOf:market.asOf,sales:observed.sales,volumeEth:observed.volumeEth}:null},{headers});
 }catch{return Response.json({error:'unavailable'},{status:404,headers});}
}
