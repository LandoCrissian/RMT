import {forecastReport,runForecasts} from '@/lib/server/scout-predict';
import {publicDeployers} from '@/lib/server/scout-deployers';
import {waitUntil} from 'cloudflare:workers';
import {runtime} from '@/lib/server/runtime';
import {publicSightings,scoutSource} from '@/lib/server/scout';
import {readOwnerIndex,refreshOwners} from '@/lib/server/scout-owners';
import {readScoutLog} from '@/lib/server/radar-lifecycle';
import {historyFor,type RecordLog} from '@/lib/scout-log';
export const dynamic='force-dynamic';

export async function GET(){
 const {BUCKET,DB}=runtime(),now=Date.now();
 const publicRows=publicSightings(DB,now).catch(()=>[]);
 const records=readScoutLog(BUCKET,now).catch(()=>({} as RecordLog));
 const outside=Promise.all((['hood','crius'] as const).map(name=>
  scoutSource(BUCKET,name,now).catch(()=>({checked:0,status:'unavailable' as const,items:[]}))));
 const rows=await publicRows,ids=rows.map(r=>r.id);
 const [index,log]=await Promise.all([readOwnerIndex(BUCKET,ids,now).catch(()=>null),records]);
 if(BUCKET&&index&&ids.length&&index.next<=now)
  waitUntil(refreshOwners(BUCKET,ids,log,now,index).catch(()=>{}));
 const sightings=rows.map(r=>{
  const moments=historyFor(log,r.id,now);
  return {...r,owner:index?.checks[r.id],history:moments.length?moments:undefined};
 });
 const [hood,crius]=await outside;
 const intelligence=await forecastReport(BUCKET,crius,Date.now()).catch(()=>null);
 const deployers=await publicDeployers(BUCKET,ids).catch(()=>({}));
 if(BUCKET)waitUntil(runForecasts(BUCKET,Date.now(),crius).catch(()=>{}));
 const owners=!index||index.paused?'delayed':Object.keys(index.checks).length?'partial':'starting';
 return Response.json({hood,crius,sightings,owners,intelligence,deployers},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
