import {publicProjectSql} from './control-visibility';

export type ProjectMomentum={projectId:string;visitors:number};
// Whole UTC days avoid unequal comparison windows. Signals are unique
// browser visits rather than impressions, price changes or dollars traded.
export function momentumWindow(now:number){
  const end=Math.floor(now/86_400_000)*86_400_000;
  const day=(d:number)=>new Date(end-d*86_400_000).toISOString().slice(0,10);
  return {start:day(14),current:day(7),end:day(0)};
}
export async function projectMomentum(db:D1Database,now=Date.now()):Promise<ProjectMomentum[]>{
  const {start,current,end}=momentumWindow(now);
  const result=await db.prepare(`SELECT project_id AS projectId,
      count(DISTINCT CASE WHEN day>=?1 THEN visitor END) AS visitors,
      count(DISTINCT CASE WHEN day<?1 THEN visitor END) AS previous
    FROM analytics_events
    WHERE day>=?2 AND day<?3 AND kind='project_view' AND visitor<>'' AND project_id<>''
      AND ${publicProjectSql('analytics_events.project_id')}
    GROUP BY project_id HAVING visitors>=8 AND visitors>=previous+4 AND visitors>=previous*1.5
    ORDER BY visitors-previous DESC,visitors DESC,project_id LIMIT 3`).bind(current,start,end).all<ProjectMomentum & {previous:number}>();
  return result.results.map(({projectId,visitors})=>({projectId,visitors}));
}
