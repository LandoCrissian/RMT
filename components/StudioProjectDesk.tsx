'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,BarChart3,Bookmark,CalendarDays,Clock3,Copy,FilePenLine,Image, Pencil,RefreshCw,Users} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import type {BuilderStudioReport,StudioReviewItem} from '@/lib/builder-studio';
import {projectPath,projectShareUrl} from '@/lib/project-sharing';
import {usePublicLocale} from './PublicLocaleContext';
import {readApiResponse,stageLabel} from './studio-shared';
import './studio-project-desk.css';

const reviewKind={profile:'Profile edit',announcement:'Project update',event:'Calendar event'};
const reviewStatus:Record<string,string>={pending:'In review',rejected:'Changes requested',approved:'Published',published:'Published',draft:'Draft',archived:'Archived',cancelled:'Cancelled',removed:'Removed'};
const workflow=[
 {id:'profile',title:'Edit profile',icon:Pencil},
 {id:'artwork',title:'Manage artwork',icon:Image},
 {id:'updates',title:'Announcements',icon:FilePenLine},
 {id:'events',title:'Schedule events',icon:CalendarDays},
 {id:'analytics',title:'Engagement analytics',icon:BarChart3},
] as const;
export type StudioWorkflow=typeof workflow[number]['id'];
export default function StudioProjectDesk({project,account,projects,pending,onProject,onAction,onToast,refreshKey,onRefresh,refreshing}:{project:Project;account:string;projects:Project[];pending:boolean;
 onProject:(id:string)=>void;onAction:(action:StudioWorkflow)=>void;onToast:(message:string)=>void;refreshKey:number;onRefresh:()=>void;refreshing:boolean}){
 const {t,path,language}=usePublicLocale();
 const [snapshot,setReport]=useState<{account:string;report:BuilderStudioReport}|null>(null),[error,setError]=useState(false),[version,refresh]=useState(0);
 useEffect(()=>{
  const c=new AbortController();setReport(null);setError(false);
  void fetch('/api/projects/'+encodeURIComponent(project.id)+'/studio',{signal:c.signal,credentials:'same-origin',cache:'no-store',
   headers:{'X-RMT-Account':account}}).then(readApiResponse).then(value=>{
    if(value.projectId!==project.id||!value.metrics||!Array.isArray(value.review)||!Array.isArray(value.upcoming))throw Error();
    if(!c.signal.aborted)setReport({account,report:value as BuilderStudioReport});
   }).catch(()=>{if(!c.signal.aborted)setError(true);});
  return ()=>c.abort();
 },[project.id,account,version,refreshKey]);
 const report=snapshot?.account===account&&snapshot.report.projectId===project.id?snapshot.report:null;
 const date=(at:number,withTime=false)=>new Intl.DateTimeFormat(language,withTime?{dateStyle:'medium',timeStyle:'short'}:{dateStyle:'medium'}).format(at);
 const number=new Intl.NumberFormat(language);
 const art=project.artwork?.logo?.url??project.logo??project.cover;
 const preview=path(projectPath(project)),metrics=report?.metrics;
 const shareUrl=projectShareUrl(project,language);
 const [showShareUrl,setShowShareUrl]=useState(false);
 async function copyProject(){
  try{await navigator.clipboard.writeText(shareUrl);onToast('Project link copied. Ready to share.');}
  catch{setShowShareUrl(true);}
 }
 const status=(item:StudioReviewItem)=>t(reviewStatus[item.status]??'Unknown status');
 return <section className="bsd" aria-label={t('Verified project workspace')}>
  <header className="bsd-hero">
   {art?.startsWith('/')&&!art.startsWith('//')?<img className="bsd-art" src={art} alt="" decoding="async"/>:<span className="bsd-initials" aria-hidden="true">{project.initials}</span>}
   <div className="bsd-heading"><h3>{project.name}</h3><p>{t(stageLabel(project.stage))} · {t("Published listing")}</p></div>
   <div className="bsd-toolbar"><button type="button" className="bsd-preview" onClick={onRefresh} disabled={refreshing} aria-label={t('Refresh projects')} title={t('Refresh projects')}><RefreshCw size={16} className={refreshing?'st-spin':''}/></button><a className="bsd-preview" href={preview} aria-label={t('View project page')} title={t('View project page')}><ArrowUpRight size={17}/></a></div>
   {projects.length>1&&<label className="bsd-picker">{t('Switch project')} <select value={project.id} onChange={e=>onProject(e.target.value)}>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>}
  </header>
  <div className="bsd-actions">{workflow.map(w=><button key={w.id} type="button" onClick={()=>onAction(w.id)} disabled={(w.id==='profile'||w.id==='artwork')&&pending}>
   <w.icon size={17}/><span>{t(w.id==='profile'&&pending?'Changes in review':w.title)}</span>
  </button>)}</div>
  <div className="bsd-sharing">
   <button type="button" className="st-text-button" onClick={()=>void copyProject()}><Copy size={15} aria-hidden="true"/> {t("Copy public project link")}</button>
   {showShareUrl&&<input aria-label={t("Public project link")} readOnly value={shareUrl} onFocus={e=>e.currentTarget.select()}/>}
  </div>
  {pending&&<p className="st-information bsd-pending">{t("Profile and artwork changes are in review. The published listing stays unchanged until approval.")}</p>}
  {error?<div className="st-panel" role="alert"><p>{t('The project summary could not be loaded.')}</p><button type="button" className="st-text-button" onClick={()=>refresh(v=>v+1)}><RefreshCw size={14}/> {t('Try again')}</button></div>:!report?<p className="st-muted" role="status">{t('Loading project summary…')}</p>:<>
   <section className="bsd-metrics" aria-label={t('Measured engagement')}>
    <div><Bookmark size={17}/><strong>{number.format(metrics!.saves)}</strong><span>{t('Saved in My Library')}</span></div>
    <div><Users size={17}/><strong>{number.format(metrics!.followers)}</strong><span>{t('Current followers')}</span></div>
    <div><BarChart3 size={17}/><strong>{metrics!.views7d===null?'—':number.format(metrics!.views7d)}</strong><span>{t('Measured views · last 7 days')}</span><small>{metrics!.views7d===null?t('No measurement yet'):metrics!.coverageDays<7?t('Partial measurement window'):t('Includes today to date')}</small></div>
   </section>
   <div className="bsd-panels">
    <section><h4><Clock3 size={16}/> {t('Review timeline')}</h4>
     {report.review.length?<ol>{report.review.map(i=><li key={i.kind+':'+i.id}><strong>{t(reviewKind[i.kind])}</strong><span>{status(i)}</span><time dateTime={new Date(i.at).toISOString()}>{date(i.at)}</time></li>)}</ol>:<p>{t('No review activity yet.')}</p>}

    </section>
    <section><h4><CalendarDays size={16}/> {t('Upcoming public events')}</h4>
     {report.upcoming.length?<ul>{report.upcoming.map(e=><li key={e.id}><a href={path('/events/'+encodeURIComponent(e.id))}>{language==='es'?e.es?.title??e.title:e.title} <ArrowUpRight size={13}/></a><time dateTime={new Date(e.startsAt).toISOString()}>{date(e.startsAt,true)}</time></li>)}</ul>:<p>{t('No upcoming published events.')}</p>}

     <div className="bsd-public"><a href={preview+'#updates'}>{t('Public updates')} <ArrowUpRight size={13}/></a><a href={path('/#activity')}>RMT Pulse <ArrowUpRight size={13}/></a><a href={path('/#library')}>{t('My library')} <ArrowUpRight size={13}/></a></div>
    </section>
   </div>
  </>}
 </section>;
}
