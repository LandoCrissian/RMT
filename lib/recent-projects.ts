import {libraryId} from './library-dashboard';

const retention=30*24*60*60*1000;
const limit=12;
type Visit={id:string;at:number};

export function readRecentProjects(raw:string|null,now:number):Visit[]{
 if(!raw||raw.length>6000)return [];
 try{
  const data:unknown=JSON.parse(raw);
  if(!Array.isArray(data))return [];
  const unique=new Map<string,Visit>();
  for(const v of data){
   if(!v||typeof v.id!=='string'||!libraryId.test(v.id)||!Number.isSafeInteger(v.at)||v.at>now||v.at<=now-retention)continue;
   if((unique.get(v.id)?.at??-Infinity)<v.at)unique.set(v.id,{id:v.id,at:v.at});
  }
  return [...unique.values()].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)).slice(0,limit);
 }catch{return [];}
}

export function rememberRecentProject(raw:string|null,id:string,now:number):Visit[]{
 const visits=readRecentProjects(raw,now);
 return libraryId.test(id)?[{id,at:now},...visits.filter(v=>v.id!==id)].slice(0,limit):visits;
}

export function visibleRecentProjects<T extends {id:string}>(visits:Visit[],published:readonly T[]):T[]{
 const entries=new Map(published.map(p=>[p.id,p]));
 return visits.flatMap(v=>{const project=entries.get(v.id);return project?[project]:[];}).slice(0,4);
}
