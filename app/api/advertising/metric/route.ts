import {database,runtime} from '@/lib/server/runtime';
import {handle,readMutation} from '@/lib/server/http';
import {adMetric} from '@/lib/server/rmt-advertising';
import {object} from '@/lib/server/bounded-data';
export const dynamic='force-dynamic';
export function POST(request:Request){return handle(async()=>{
  const body=object(await readMutation(request));
  await adMetric(database(),runtime().RMT_AD_METRICS_SECRET??'',request,body.id,body.kind);
  return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
});}
