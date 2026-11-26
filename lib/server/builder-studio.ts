import type {BuilderStudioReport,StudioReviewItem} from '../builder-studio';
import {InputError} from '../submission-validation';
import {activeControlMemberSql} from './control-sql';
import {publicProjectSql} from './control-visibility';
import {findPublicProject} from './repository';
import {discoveryEvents,automaticCalendarActor} from './calendar';

const day=86_400_000;
const unavailable=()=>new InputError('This project is unavailable in your verified builder account.',404);
const dayKey=(t:number)=>new Date(t).toISOString().slice(0,10);

export async function builderStudioReport(db:D1Database,account:string,projectId:string,now=Date.now()):Promise<BuilderStudioReport>{
 if(!/^[a-z0-9][a-z0-9-]{0,119}$/.test(projectId))throw unavailable();
 const guard=db.prepare(`SELECT revision FROM project_owners o WHERE o.project_id=? AND o.user_id=? AND o.status='active'
   AND ${activeControlMemberSql('o.user_id')} AND ${publicProjectSql('o.project_id')}`).bind(projectId,account);
 const owner=await guard.first<{revision:number}>();
 if(!owner)throw unavailable();
 const project=await findPublicProject(db,projectId);
 const floor=dayKey(now-6*day),end=dayKey(now);
 const [snapshot,events]=await Promise.all([
  db.batch([
   guard,
   db.prepare(`SELECT (SELECT COUNT(*) FROM saved_projects s WHERE s.project_id=? AND ${activeControlMemberSql('s.user_id')}) AS saves,
     (SELECT COUNT(*) FROM project_follows f WHERE f.project_id=? AND ${activeControlMemberSql('f.user_id')}) AS followers,
     (SELECT start_ms FROM analytics_meta WHERE id=1) AS measuredAt,
     (SELECT COALESCE(SUM(total),0) FROM analytics_daily WHERE project_id=? AND kind='project_view' AND day BETWEEN ? AND ?) AS views`)
    .bind(projectId,projectId,projectId,floor,end),
   db.prepare(`SELECT * FROM (
    SELECT id,'profile' AS kind,status,updated_at AS at FROM project_edits WHERE project_id=? AND user_id=? AND ownership_revision=?
    UNION ALL
    SELECT id,'announcement',status,updated_at FROM project_updates WHERE project_id=? AND user_id=? AND ownership_revision=?
    UNION ALL
    SELECT id,'event',status,updated_at FROM calendar_events WHERE project_id=? AND (actor=? OR actor=? OR published IS NOT NULL)
   ) ORDER BY at DESC,kind,id LIMIT 12`).bind(projectId,account,owner.revision,projectId,account,owner.revision,projectId,account,automaticCalendarActor),
  ]),
  discoveryEvents(db,[project],null,now),
 ]);
 if((snapshot[0].results[0] as {revision:number}|undefined)?.revision!==owner.revision)throw unavailable();
 const m=snapshot[1].results[0] as {saves:number;followers:number;measuredAt:number|null;views:number};
 const start=m.measuredAt!==null&&m.measuredAt<=now?Math.max(Date.parse(floor),Date.parse(dayKey(m.measuredAt))):null;
 const coverageDays=start===null?0:Math.round((Date.parse(end)-start)/day)+1;
 // Recheck after the separately guarded public calendar read. No private payloads or reviewer notes are projected.
 if((await guard.first<{revision:number}>())?.revision!==owner.revision)throw unavailable();
 return {projectId,generatedAt:now,metrics:{saves:m.saves,followers:m.followers,views7d:coverageDays?m.views:null,coverageDays},
  review:snapshot[2].results as StudioReviewItem[],
  upcoming:events.map(e=>{const es='es' in e?e.es as {title?:string}|undefined:undefined;return {id:e.id,title:e.title,startsAt:e.startsAt,...(es?.title?{es:{title:es.title}}:{})};})};
}
