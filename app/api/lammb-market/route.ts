import {database,requireAdmin,runtime} from '@/lib/server/runtime';
import {handle,json} from '@/lib/server/http';
import {marketReport,observeMarket} from '@/lib/server/lammb-market';
import {InputError} from '@/lib/submission-validation';
export const dynamic='force-dynamic';
const no=()=>new InputError('Market collection is not authorized.',404);
export function GET(request:Request){return handle(async()=>{
  if((await requireAdmin(request)).role!=='owner')throw no();
  return json(await marketReport(database(),runtime(),true));
});}
export function POST(request:Request){return handle(async()=>{
  const config=runtime(),expected=config.RMT_MARKET_COLLECTOR_KEY??'',supplied=request.headers.get('authorization')??'';
  if(expected.length<32||supplied.length!==expected.length+7||!supplied.startsWith('Bearer '))throw no();
  let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^supplied.charCodeAt(i+7);
  if(diff)throw no();
  return json({observation:await observeMarket(database(),config)});
});}
