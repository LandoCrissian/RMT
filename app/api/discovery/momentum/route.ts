import {handle} from '@/lib/server/http';
import {database} from '@/lib/server/runtime';
import {projectMomentum} from '@/lib/server/project-momentum';
export const dynamic='force-dynamic';
let snapshot:{asOf:number;rows:Awaited<ReturnType<typeof projectMomentum>>}|undefined;
let gathering:Promise<NonNullable<typeof snapshot>>|undefined;
export function GET(){return handle(async()=>{
  const now=Date.now();
  if(!snapshot || now-snapshot.asOf>=300_000 || new Date(snapshot.asOf).getUTCDate()!==new Date(now).getUTCDate()){
    gathering??=projectMomentum(database(),now).then(rows=>snapshot={asOf:now,rows}).finally(()=>{gathering=undefined;});
    await gathering;
  }
  return Response.json(snapshot,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
});}
