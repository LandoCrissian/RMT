'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,BarChart3,Bookmark,CalendarDays,CheckCircle2,Clock3,FilePenLine,Pencil,RefreshCw,Users} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import type {BuilderStudioReport,StudioReviewItem} from '@/lib/builder-studio';
import {projectPath} from '@/lib/project-sharing';
import {projectCopy} from '@/lib/spanish-project-copy';
import {usePublicLocale} from './PublicLocaleContext';
import {readApiResponse,stageLabel} from './studio-shared';
import './studio-project-desk.css';

const reviewKind={profile:'Profile edit',announcement:'Project update',event:'Calendar event'};
const reviewStatus:Record<string,string>={pending:'In review',rejected:'Changes requested',approved:'Published',published:'Published',draft:'Draft',archived:'Archived',cancelled:'Cancelled',removed:'Removed'};
const workflow=[
 {id:'profile',title:'Project profile',detail:'Artwork, official links and project details.',icon:Pencil},
 {id:'updates',title:'Announcements',detail:'Draft updates and submit them for review.',icon:FilePenLine},
 {id:'events',title:'Schedule events',detail:'Manage dates and submit events for the calendar.',icon:CalendarDays},
 {id:'analytics',title:'Engagement analytics',detail:'See measured views, saves and follows.',icon:BarChart3},
] as const;
export type StudioWorkflow=typeof workflow[number]['id'];
export default function StudioProjectDesk({project,account,projects,pending,onProject,onAction,refreshKey}:{project:Project;account:string;projects:Project[];pending:boolean;
 onProject:(id:string)=>void;onAction:(action:StudioWorkflow)=>void;refreshKey:number}){
 const {t,path,language}=usePublicLocale();
 const [report,setReport]=useState<BuilderStudioReport|null>(null),[error,setError]=useState(false),[version,refresh]=useState(0);
 useEffect(()=>{
  const c=new AbortController();setReport(null);setError(false);
  void fetch('/api/projects/'+encodeURIComponent(project.id)+'/studio',{signal:c.signal,credentials:'same-origin',cache:'no-store',
   headers:{'X-RMT-Account':account}}).then(readApiResponse).then(value=>{
    if(value.projectId!==project.id||!value.metrics||!Array.isArray(value.review)||!Array.isArray(value.upcoming))throw Error();
    if(!c.signal.aborted)setReport(value as BuilderStudioReport);
   }).catch(()=>{if(!c.signal.aborted)setError(true);});
  return ()=>c.abort();
 },[project.id,account,version,refreshKey]);
 const date=(at:number,withTime=false)=>new Intl.DateTimeFormat(language,withTime?{dateStyle:'medium',timeStyle:'short'}:{dateStyle:'medium'}).format(at);
 const number=new Intl.NumberFormat(language);
 const art=project.artwork?.banner?.url??project.cover;
 const preview=path(projectPath(project)),metrics=report?.metrics;
 const status=(item:StudioReviewItem)=>t(reviewStatus[item.status]??'Unknown status');
 return <section className="bsd" aria-label={t('Verified project workspace')}>
  <header className="bsd-hero">
   {art?.startsWith('/')&&!art.startsWith('//')&&<img className="bsd-art" src={art} alt="" decoding="async" />}
   <div className="bsd-heading">
    <span className="bsd-badge"><CheckCircle2 size={14}/> {t('Verified project manager')}</span>
    <h3>{project.name}</h3><p>{t(stageLabel(project.stage))} · {projectCopy(project,'tagline',language)}</p>
    <a className="st-button st-secondary" href={preview}>{t('View project page')} <ArrowUpRight size={15}/></a>
   </div>
   {projects.length>1&&<label className="bsd-picker">{t('Switch project')} <select value={project.id} onChange={e=>onProject(e.target.value)}>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>}
  </header>
  <div className="bsd-actions">{workflow.map(w=><button key={w.id} type="button" onClick={()=>onAction(w.id)} disabled={w.id==='profile'&&pending}>
   <w.icon size={19}/><span><strong>{t(w.title)}</strong><small>{t(w.id==='profile'&&pending?'Changes in review':w.detail)}</small></span><ArrowUpRight size={15}/>
  </button>)}</div>
  {error?<div className="st-panel" role="alert"><p>{t('The project summary could not be loaded.')}</p><button type="button" className="st-text-button" onClick={()=>refresh(v=>v+1)}><RefreshCw size={14}/> {t('Try again')}</button></div>:!report?<p className="st-muted" role="status">{t('Loading project summary…')}</p>:<>
   <section className="bsd-metrics" aria-label={t('Measured engagement')}>
    <div><Bookmark size={17}/><strong>{number.format(metrics!.saves)}</strong><span>{t('Saved in My Library')}</span></div>
    <div><Users size={17}/><strong>{number.format(metrics!.followers)}</strong><span>{t('Current followers')}</span></div>
    <div><BarChart3 size={17}/><strong>{metrics!.views7d===null?'—':number.format(metrics!.views7d)}</strong><span>{t('Measured views · last 7 days')}</span><small>{metrics!.views7d===null?t('No measurement yet'):metrics!.coverageDays<7?t('Partial measurement window'):t('Includes today to date')}</small></div>
   </section>
   <div className="bsd-panels">
    <section className="st-panel"><h4><Clock3 size={16}/> {t('Review timeline')}</h4>
     {report.review.length?<ol>{report.review.map(i=><li key={i.kind+':'+i.id}><strong>{t(reviewKind[i.kind])}</strong><span>{status(i)}</span><time dateTime={new Date(i.at).toISOString()}>{date(i.at)}</time></li>)}</ol>:<p>{t('No review activity yet.')}</p>}
     <p className="st-muted">{t('RMT reviews submissions before publishing. Drafts and review feedback stay private.')}</p>
    </section>
    <section className="st-panel"><h4><CalendarDays size={16}/> {t('Upcoming public events')}</h4>
     {report.upcoming.length?<ul>{report.upcoming.map(e=><li key={e.id}><a href={path('/events/'+encodeURIComponent(e.id))}>{language==='es'?e.es?.title??e.title:e.title} <ArrowUpRight size={13}/></a><time dateTime={new Date(e.startsAt).toISOString()}>{date(e.startsAt,true)}</time></li>)}</ul>:<p>{t('No upcoming published events.')}</p>}
     <p className="st-muted">{t('Approved updates can appear in Pulse and in the libraries of people who save your project.')}</p>
     <div className="bsd-public"><a href={preview+'#updates'}>{t('Public updates')} <ArrowUpRight size={13}/></a><a href={path('/#activity')}>RMT Pulse <ArrowUpRight size={13}/></a><a href={path('/#library')}>{t('My library')} <ArrowUpRight size={13}/></a></div>
    </section>
   </div>
  </>}
 </section>;
}
