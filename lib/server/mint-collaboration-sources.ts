import {classifyBuilderInvite,type BuilderInvite,type RadarCandidate} from '../mint-collaborations';
import {freshness,radarWatchlist,type RadarDiscovery,type RadarFrame} from '../lammb-mint-radar';
import {radarDirectoryProfiles,type RadarProfiles} from '../radar-directory';
import {mintAnnouncements} from '../lammb-mint-announcements';
import {collectionSlug} from '../radar-directory';
import {catalog} from './repository';
import {publicUpdateProjectGuard,publicUpdateOwnershipGuard,publicUpdateContentGuard} from './project-updates';

const inviteWindow=14*86_400_000;
const candidateId=/^rmt:([a-z0-9][a-z0-9_-]{0,127})$/i;
type PublishedInviteRow={id:string;project_id:string;title:string;body:string;published_at:number;revision:number};

function officialHandle(url:string|undefined){
 if(!url)return undefined;
 try{const u=new URL(url),match=/^\/([a-z0-9_]{1,15})\/?$/i.exec(u.pathname);
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['x.com','www.x.com','twitter.com','www.twitter.com'].includes(u.hostname))return match?.[1].toLowerCase();
 }catch{/* No approved matching social account. */}
}

export async function builderInvitations(db:D1Database,now:number,onlyId?:string):Promise<BuilderInvite[]>{
 const id=onlyId===undefined?undefined:candidateId.exec(onlyId)?.[1];
 if(onlyId!==undefined&&!id)return [];
 const query=`SELECT u.id,u.project_id,u.title,u.body,u.published_at,u.revision FROM project_updates u
  WHERE u.status='approved' AND u.kind='announcement' AND u.is_event=0 AND u.published_at>? AND u.published_at<=?
  AND ${publicUpdateProjectGuard('u')} AND ${publicUpdateOwnershipGuard('u')} AND ${publicUpdateContentGuard('u')}
  ${id?'AND u.id=?':''} ORDER BY u.published_at DESC,u.id DESC LIMIT ${id?1:80}`;
 const {results}=await db.prepare(query).bind(now-inviteWindow,now,...(id?[id]:[])).all<PublishedInviteRow>();
 const qualifying=results.flatMap(row=>{const match=classifyBuilderInvite(row.title,row.body);return match?[{row,match}]:[];});
 if(!qualifying.length)return [];
 const {projects}=await catalog(db), byId=new Map(projects.map(p=>[p.id,p]));
 return qualifying.flatMap(({row,match})=>{
  const project=byId.get(row.project_id);
  if(!project?.claimed)return [];
  return [{id:'rmt:'+row.id,projectId:project.id,name:project.name,title:row.title,publishedAt:row.published_at,revision:row.revision,source:'/projects/'+encodeURIComponent(project.slug)+'#updates',handle:officialHandle(project.officialXProfile),...match}];
 });
}

export function marketplaceCandidates(frames:RadarFrame[],now:number,discovered:RadarDiscovery[]=[]):RadarCandidate[]{
 const reviewed=radarWatchlist(frames,now).map(({drop:d})=>{
  const phase=now-d.at<=freshness&&d.remaining!==0?d.phases.filter(p=>(p.kind==='allowlist'||p.kind==='gtd'||p.kind==='fcfs')&&p.end>now&&(p.start>now||d.active===p.id)&&!(p.cap!==null&&d.minted!==null&&d.minted>=p.cap)).sort((a,b)=>a.start-b.start)[0]:null;
  const guarded=phase&&(phase.kind==='gtd'||phase.kind==='allowlist'||phase.kind==='fcfs')?{kind:phase.kind,start:phase.start,end:phase.end,state:phase.start>now?'upcoming' as const:'observed' as const}:null;
  return {name:d.name,slug:d.slug,contract:d.contract,at:d.at,phase:guarded};
 }).sort((a,b)=>Number(!!b.phase)-Number(!!a.phase)||(a.phase?.start??0)-(b.phase?.start??0)||b.at-a.at||a.slug.localeCompare(b.slug));
 const slugs=new Set(reviewed.map(x=>x.slug)),contracts=new Set(reviewed.map(x=>x.contract));
 return [...reviewed,...discovered.filter(x=>x.at<=now&&now-x.at<86_400_000&&!slugs.has(x.slug)&&!contracts.has(x.contract)).map(x=>({...x,phase:null}))].slice(0,40);
}

export async function readRadarProfiles(db:D1Database|undefined,frames:RadarFrame[],now:number,discovered:RadarDiscovery[]=[], extra:string[]=[]):Promise<RadarProfiles>{
 if(!db)return {};
 const tracked=[...extra,...radarWatchlist(frames,now).map(({drop})=>drop.slug),...discovered.map(d=>d.slug)];
 for(const a of mintAnnouncements(now)){if(a.destination){const slug=collectionSlug(a.destination);if(slug)tracked.push(slug);}}
 if(!tracked.length)return {};
 return radarDirectoryProfiles((await catalog(db,{includeRadar:true})).projects,tracked);
}
