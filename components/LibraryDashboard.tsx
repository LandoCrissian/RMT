'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,CalendarDays,ChevronDown,Clock3,FolderPlus,Pin,Radio,SlidersHorizontal,Sparkles,TrendingUp} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {defaultLibraryPreferences,libraryBriefing,libraryPreferences,type LibraryDashboardData,type LibraryPreferences} from '@/lib/library-dashboard';
import {directoryCardUsd,lastKnownFloorAge,validFloorPoint} from '@/lib/directory-floor-label';
import {marketCollectionName} from '@/lib/release003-projects';
import {directoryFloorMarkets} from '@/lib/directory-floor-markets';
import {validOffer} from '@/lib/directory-offer';
import CollectionOffer from './CollectionOffer';
import {CompactFloorQuote} from './CompactFloorQuote';
import {MarketCurrencyControl} from './MarketCurrency';
import {searchProjects,projectCategoryLabels} from '@/lib/project-search';
import {storefrontReady} from '@/lib/storefront-readiness';
import {projectPath} from '@/lib/project-sharing';
import {usePublicLocale} from './PublicLocaleContext';
import {followPublicLink} from './public-link';
import './library-dashboard.css';
import './workspace-polish.css';

const tracked=new Set(directoryFloorMarkets.map(p=>p.projectId));
const guestKey='rmt-library-dashboard-v1';
function localDocument(){
 try{
  const value=JSON.parse(localStorage.getItem(guestKey)??'null');
  return {preferences:libraryPreferences(value?.preferences)??defaultLibraryPreferences,seenAt:Number.isSafeInteger(value?.seenAt)?value.seenAt as number:null};
 }catch{return {preferences:defaultLibraryPreferences,seenAt:null};}
}
export type LibraryVisit={anchor?:number|null; marked:boolean};
type Recommendation={project:Project;category:string};
function LibraryArtwork({project}:{project:Project}){
 const art=project.artwork?.logo?.url??project.logo??project.cover;
 return art?.startsWith('/')&&!art.startsWith('//')?<img className="ld-art" src={art} alt="" loading="lazy" decoding="async"/>:<span className="ld-monogram" aria-hidden="true">{project.initials}</span>;
}
type Props={visit:LibraryVisit;projects:Project[];account:string|null;ready:boolean;query:string;onOpen:(project:Project,updates?:boolean)=>void;
 onBrowse:()=>void;onPulse:()=>void;onRemove:(p:Project)=>void;canRemove:boolean;onLaunch:(p:Project)=>void;status:React.ReactNode;following?:React.ReactNode; guest:boolean; hasSavedReferences:boolean; installShortcut?:React.ReactNode;recentProjects:Project[];recommendations:Recommendation[];onClearRecent:()=>boolean};
export default function LibraryDashboard({visit,projects,account,ready,query,onOpen,onBrowse,onPulse,onRemove,canRemove,onLaunch,status,following,guest,hasSavedReferences,installShortcut,recentProjects,recommendations,onClearRecent}:Props){
 const {t,path,language}=usePublicLocale();
 const activityAnchor=useRef<HTMLHeadingElement>(null);
 const requestedActivity=useRef(false);
 const [clearError,setClearError]=useState(false);
 const [tab,setTab]=useState<'saved'|'following'|'activity'|'watch'>('saved');
 const view=query.trim()||(tab==='following'&&!following)?'saved':tab;
 const [prefs,setPrefs]=useState(defaultLibraryPreferences),[snapshot,setSnapshot]=useState<{key:string;data:LibraryDashboardData|null}|null>(null);
 const [collection,setCollection]=useState(''),[name,setName]=useState(''),[editing,setEditing]=useState(false);
 const [pinnedOnly,setPinnedOnly]=useState(false);
 const [saveError,setSaveError]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0),[visible,setVisible]=useState(12);
 const [clock,setClock]=useState(0),[localReady,setLocalReady]=useState(false);
 useEffect(()=>{
  if(tab==='activity'&&requestedActivity.current){requestedActivity.current=false;activityAnchor.current?.focus();}
 },[tab]);
 const revision=useRef(0),saving=useRef(false),live=useRef(false),request=useRef<AbortController|null>(null);
 const ids=projects.map(p=>p.id).sort().join(',');
 const scope=account?'':ids;
 const snapshotKey=JSON.stringify([account,ids,refresh]);
 const current=snapshot?.key===snapshotKey?snapshot:null;
 const data=current?.data??null;
 const error=current&&!data?'Could not load library activity.':'';
 const headers:Record<string,string>=account?{'X-RMT-Account':account}:{'X-RMT-Device-Projects':scope};
 useEffect(()=>{
  live.current=true;
  if(!account){const local=localDocument();setPrefs(local.preferences);if(visit.anchor===undefined)visit.anchor=local.seenAt;}
  setLocalReady(true);
  return ()=>{live.current=false;request.current?.abort();};
 },[account]);
 useEffect(()=>{
  if(!ready||!localReady)return;
  const c=new AbortController();
  void fetch('/api/library/dashboard',{signal:c.signal,credentials:account?'same-origin':'omit',cache:'no-store',
    headers:{...headers,...(visit.anchor!==undefined?{'X-RMT-Library-Seen':String(visit.anchor??0)}:{})}})
   .then(async r=>{
    if(!r.ok)throw Error();
    const d=await r.json<LibraryDashboardData>();
    if(d.account!==!!account||!Number.isSafeInteger(d.asOf)||!libraryPreferences(d.preferences)||!Array.isArray(d.changes)||!Array.isArray(d.events))throw Error();
    if(c.signal.aborted)return;
    setSnapshot({key:snapshotKey,data:d});setClock(Date.now());
    if(visit.anchor===undefined)visit.anchor=d.seenAt;
    if(account&&!saving.current){revision.current=d.revision;setPrefs(d.preferences);}
   }).catch(()=>{if(!c.signal.aborted)setSnapshot({key:snapshotKey,data:null});});
  return ()=>c.abort();
 },[ready,account,localReady,scope,snapshotKey]);
 useEffect(()=>{
  if(!data||visit.marked||!ready)return;
  visit.marked=true;
  if(!account){
   try{localStorage.setItem(guestKey,JSON.stringify({preferences:localDocument().preferences,seenAt:data.asOf}));}catch{/* No persistence mode. */}
  }else if(data.sync){
   void fetch('/api/library/dashboard',{method:'PUT',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json','X-RMT-Account':account},
    body:JSON.stringify({action:'visit',asOf:data.asOf})}).then(r=>{
     if(!r.ok&&live.current)setSaveError('The next visit could not be recorded.');
    }).catch(()=>{if(live.current)setSaveError('The next visit could not be recorded.');});
  }
 },[data,ready,account]);
 useEffect(()=>{
  if(!data)return;
  const timer=setInterval(()=>{if(document.visibilityState==='visible')setClock(Date.now());},30_000);
  return ()=>clearInterval(timer);
 },[data]);
 async function save(next:LibraryPreferences){
  const clean=libraryPreferences(next);
  if(!clean){setSaveError('Use a unique collection name, up to 36 characters.');return false;}
  if(saving.current)return false;
  setSaveError('');
  if(!account){
   setPrefs(clean);
   try{localStorage.setItem(guestKey,JSON.stringify({preferences:clean,seenAt:localDocument().seenAt}));}catch{setSaveError('Changes last for this visit only.');}
   return true;
  }
  if(!data?.sync){setSaveError('Library preferences could not sync.');return false;}
  const controller=new AbortController();request.current=controller;saving.current=true;setBusy(true);
  try{
   const r=await fetch('/api/library/dashboard',{method:'PUT',credentials:'same-origin',cache:'no-store',signal:controller.signal,
     headers:{'Content-Type':'application/json','X-RMT-Account':account},body:JSON.stringify({action:'preferences',revision:revision.current,preferences:clean})});
   if(!r.ok){if(live.current)setSaveError(r.status===409?'Library preferences changed on another device. Refresh to continue.':'Library preferences could not sync.');return false;}
   const next=await r.json<{revision:number;preferences:LibraryPreferences}>();
   if(!live.current||!libraryPreferences(next.preferences))return false;
   revision.current=next.revision;setPrefs(next.preferences);return true;
  }catch{if(live.current)setSaveError('Library preferences could not sync.');return false;}
  finally{saving.current=false;if(live.current)setBusy(false);}
 }
 const watch=projects.filter(p=>tracked.has(p.id)).sort((a,b)=>Number(prefs.pinned.includes(b.id))-Number(prefs.pinned.includes(a.id))||a.name.localeCompare(b.name,language));
 const es=language==='es', tr=(en:string,spanish:string)=>es?spanish:en;
 const chosen=prefs.collections.find(c=>c.id===collection);
 const pinSet=useMemo(()=>new Set(prefs.pinned),[prefs.pinned]);
 const selected=searchProjects(query.trim()?projects.filter(storefrontReady):projects,{query,language}).filter(p=>(!chosen||chosen.projects.includes(p.id))&&(!pinnedOnly||pinSet.has(p.id)));
 const order=new Map(projects.map((p,i)=>[p.id,i]));
 selected.sort((a,b)=>Number(pinSet.has(b.id))-Number(pinSet.has(a.id))||
   (prefs.sort==='name'?a.name.localeCompare(b.name,language,{sensitivity:'base',numeric:true}):
     prefs.sort==='recent'?(Date.parse(b.listedAt??'')||0)-(Date.parse(a.listedAt??'')||0):(order.get(a.id)??0)-(order.get(b.id)??0))||a.id.localeCompare(b.id));
 const now=Math.max(clock,Date.now());
 const market=data?.market&&data.market.expiresAt>now?data.market:null;
 const {changes,events,latestChange,nextEvent}=libraryBriefing(data,now);
 const hasFilters=!!chosen||pinnedOnly;
 const resetFilters=()=>{setCollection('');setPinnedOnly(false);setVisible(12);setEditing(false);setName('');};
 const openActivity=()=>{requestedActivity.current=true;setTab('activity');};
 const date=(at:number,withTime=false)=>new Intl.DateTimeFormat(language,withTime?{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}:{month:'short',day:'numeric'}).format(at);
 const num=new Intl.NumberFormat(language,{maximumFractionDigits:4});
 function savedFloor(id:string){
  const q=data?.floors[id];
  if(!data||!validFloorPoint(q,now)||now-q.observedAt>=lastKnownFloorAge)return undefined;
  return {...q,stale:q.expiresAt<=now,cardUsd:directoryCardUsd(q,data.usdRate,data.lastUsdRate,now)};
 }
 function savedOffer(id:string){
  const value=data?.offers?.[id];
  if(!data||!validOffer(value,now))return {};
  return {observation:value,usd:value.kind==='offer'?directoryCardUsd(value,data.usdRate,null,now):null};
 }
 function changeLink(item:LibraryDashboardData['changes'][number]){
  return {href:path('/projects/'+encodeURIComponent(item.slug)+(item.update?'#updates':'')),
   onClick:(e:React.MouseEvent<HTMLAnchorElement>)=>{const project=projects.find(p=>p.slug===item.slug);if(project)followPublicLink(e,()=>onOpen(project,item.update));}};
 }
 const eventTitle=(event:LibraryDashboardData['events'][number])=>language==='es'?event.es?.title??event.title:event.title;
 function compactProject(p:Project,category:string){
  return <li key={p.id}><a href={path(projectPath(p))} onClick={e=>followPublicLink(e,()=>onOpen(p))}><LibraryArtwork project={p}/><span className="ld-project-copy"><strong>{p.name}</strong><small>{t(category)}</small></span><ArrowRight size={15} aria-hidden="true"/></a></li>;
 }
 function launch(p:Project){
  return <a className="ld-launch" href={p.launchUrl} target="_blank" rel="noopener noreferrer" onClick={()=>onLaunch(p)} aria-label={t('Launch {project} in a new tab').replace('{project}',p.name)}>{t('Launch')} <ArrowUpRight size={15}/></a>;
 }
 async function applyCollection(event:React.FormEvent){
  event.preventDefault();const title=name.trim();if(!title)return;
  const id=editing&&chosen?chosen.id:crypto.randomUUID();
  const collections=editing&&chosen?prefs.collections.map(c=>c.id===id?{...c,name:title}:c):[...prefs.collections,{id,name:title,projects:[]}];
  if(await save({...prefs,collections})){setCollection(id);setVisible(12);setName('');setEditing(false);}
 }
 function pin(id:string){return save({...prefs,pinned:pinSet.has(id)?prefs.pinned.filter(p=>p!==id):[...prefs.pinned,id]});}
 const guestEmpty=guest&&!hasSavedReferences&&!query.trim();
 const locked=busy||!ready||!localReady||!!account&&!data?.sync;
 return <div className="ld">
  <header className="ld-heading"><h1 className="workspace-title" id="ld-title" tabIndex={-1}>{t('My library')}</h1><div className="ld-sync">{status}{installShortcut}</div></header>
  <nav className="workspace-tabs ld-tabs" aria-label={t('Library sections')}>
   <button type="button" aria-pressed={view==='saved'} onClick={()=>setTab('saved')}>{t('Saved')} <span>{num.format(projects.length)}</span></button>
   {following&&<button type="button" aria-pressed={view==='following'} onClick={()=>setTab('following')}>{t('Following')}</button>}
   <button type="button" aria-pressed={view==='watch'} disabled={!!query.trim()} onClick={()=>setTab('watch')}><TrendingUp size={14} aria-hidden="true"/> {tr('Watchlist','Seguimiento')}</button>
   <button type="button" aria-pressed={view==='activity'} disabled={!!query.trim()} onClick={()=>setTab('activity')}>{t('Activity')}</button>
  </nav>
  {view==='following'&&following}
  {ready&&view==='watch'&&<section className="ld-panel ld-watch" aria-labelledby="watch-title" aria-busy={!!watch.length&&!current}>
   <header className="ld-section-head"><div><h2 id="watch-title">{tr('Market watchlist','Seguimiento de mercado')}</h2>
    <p>{tr('Prices from OpenSea for saved collections RMT tracks. Pinned projects come first.','Precios de OpenSea para las colecciones guardadas que sigue RMT. Los proyectos fijados aparecen primero.')}</p></div><MarketCurrencyControl/></header>
   {!watch.length?<div><p>{tr('Save a collection with market coverage to see it here.','Guarda una colección con datos de mercado para verla aquí.')}</p><button type="button" className="button button-outline" onClick={onBrowse}>{t('Browse projects')}</button></div>:
    error?<p role="alert">{t(error)} <button type="button" className="text-link" onClick={()=>setRefresh(v=>v+1)}>{t('Try again')}</button></p>:
    !data?<p role="status">{tr('Loading saved collection prices…','Cargando precios de las colecciones guardadas…')}</p>:
    <ul className="ld-watch-rows">{watch.map(p=>{const floor=savedFloor(p.id);return <li key={p.id}>
     <a href={path(projectPath(p))} onClick={e=>followPublicLink(e,()=>onOpen(p))}><LibraryArtwork project={p}/><strong>{p.name}</strong>{pinSet.has(p.id)&&<Pin size={14} aria-label={t('Pinned')}/>}</a>
     <div className="ld-watch-quotes" aria-label={marketCollectionName(p.id)}>{marketCollectionName(p.id)&&<small>{marketCollectionName(p.id)}</small>}{floor?<CompactFloorQuote floor={floor}/>:<span className="market-quote"><span>{t('Floor')}</span><strong>{tr('Unavailable','No disponible')}</strong></span>}<CollectionOffer offer={savedOffer(p.id)} compact/></div>
    </li>;})}</ul>}
  </section>}
  {ready&&view==='activity'&&<div className="ld-activity">
   <div className="ld-activity-actions"><button type="button" className="text-link" onClick={onPulse}>{t('Saved in RMT Pulse')} <ArrowRight size={15}/></button><button type="button" className="text-link" onClick={()=>setRefresh(v=>v+1)}>{t('Refresh')}</button></div>
   <div className="ld-insights">
   <section className="ld-panel"><h2 ref={activityAnchor} tabIndex={-1}><Radio size={17} aria-hidden="true"/> {t('What’s new')}</h2>
    {data&&<small>{data.seenAt===null?t('Recent verified activity · past 7 days'):t('Since your previous visit')+' · '+date(data.seenAt,true)}</small>}
    {!data?(error?null:<p role="status">{t('Loading library activity…')}</p>):!changes.length?<p>{t('No verified changes in this view.')}</p>:<ul>{changes.map(item=><li key={item.id}>
      <a {...changeLink(item)}><strong>{item.name}</strong><small>{item.update?item.title:t('New to RMT')} · <time dateTime={new Date(item.at).toISOString()}>{date(item.at)}</time></small></a>
     </li>)}</ul>}
    {data?.moreChanges&&<button type="button" className="text-link" onClick={onPulse}>{t('More in RMT Pulse')}</button>}
   </section>
   <section className="ld-panel"><h2><CalendarDays size={17}/> {t('Personal calendar')}</h2>
    <small>{t('Upcoming events from saved and followed projects')}</small>
    {events.length?<ul>{events.map(e=><li key={e.id}><a href={path('/events/'+encodeURIComponent(e.id))}><strong>{eventTitle(e)}</strong><small>{e.projectName} · <time dateTime={new Date(e.startsAt).toISOString()}>{date(e.startsAt,true)}</time></small></a></li>)}</ul>:data?<p>{t('No upcoming events observed.')}</p>:null}
    <a href={path('/calendar')} className="text-link">{t('View calendar')}</a>
   </section>
   {market&&market.rows.length>0&&<section className="ld-panel"><h2><TrendingUp size={17}/> {t('Market watch')}</h2>
    <small>{t('Verified OpenSea sales · 24 hours vs. prior 24 hours')} · {date(market.asOf,true)}</small>
    <ul>{market.rows.map(r=><li key={r.projectId}><a href={r.sourceUrl} target="_blank" rel="noopener noreferrer"><strong>{r.name}</strong><small>{num.format(r.priorSales)} → {num.format(r.sales)} {t('sales')} · {t('Median sale')} {num.format(r.previousMedianEth)} → {num.format(r.medianEth)} ETH</small></a></li>)}</ul>
   </section>}
   </div>
   {error&&<p role="alert" className="ld-notice">{t(error)} <button type="button" className="text-link" onClick={()=>setRefresh(v=>v+1)}>{t('Try again')}</button></p>}
  </div>}
  {ready&&view==='saved'&&<section className="ld-saved" aria-label={t('Saved projects')}>
   {guestEmpty&&<div className="ld-panel ld-guest-empty">
    <h2>{t('Save something worth coming back to')}</h2>
    <p>{t('Tap a bookmark in the directory or choose Save project on a project page. No account needed.')}</p>
    <div className="ld-guest-actions"><button type="button" className="button button-outline" onClick={onBrowse}>{t('Browse projects')} <ArrowRight size={15} aria-hidden="true"/></button>
      <a href={path('/calendar')} className="text-link library-engagement-link">{t('View calendar')}</a></div>
   </div>}
   {!guestEmpty&&!query.trim()&&projects.length>0&&<div className="ld-collection-rail" role="group" aria-label={tr('Organize favorites','Organizar favoritos')}>
    <button type="button" aria-pressed={!pinnedOnly&&!chosen} onClick={resetFilters}>{tr('All saved','Todos')}</button>
    <button type="button" aria-pressed={pinnedOnly} onClick={()=>{resetFilters();setPinnedOnly(true);}}><Pin size={14} aria-hidden="true"/> {tr('Pinned','Fijados')}</button>
    {prefs.collections.map(c=><button key={c.id} type="button" aria-pressed={!pinnedOnly&&chosen?.id===c.id} onClick={()=>{resetFilters();setCollection(c.id);}}>{c.name}</button>)}
   </div>}
   {projects.length>0&&<details className="ld-filter">
    <summary><SlidersHorizontal size={16}/><span>{t('Filters and display')}{chosen&&<small> · {chosen.name}</small>}{pinnedOnly&&<small> · {t('Pinned only')}</small>}</span><ChevronDown size={15}/></summary>
    <div className="ld-controls">
     <label>{t('Collection')} <select aria-label={t('Collection')} value={chosen?.id??''} onChange={e=>{setCollection(e.target.value);setVisible(12);setEditing(false);setName('');}}><option value="">{t('All saved projects')}</option>{prefs.collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>{t('Sort projects')} <select aria-label={t('Sort projects')} value={prefs.sort} disabled={locked} onChange={e=>void save({...prefs,sort:e.target.value as LibraryPreferences['sort']})}><option value="saved">{t('Recently saved')}</option><option value="name">{t('Name A–Z')}</option><option value="recent">{t('Newest on RMT')}</option></select></label>
     <label>{t('Project layout')} <select aria-label={t('Project layout')} value={prefs.display} disabled={locked} onChange={e=>void save({...prefs,display:e.target.value as LibraryPreferences['display']})}><option value="cards">{t('Cards')}</option><option value="compact">{t('Compact list')}</option></select></label>
    </div>
   <label className="ld-pinned-filter"><input type="checkbox" checked={pinnedOnly} onChange={e=>{setPinnedOnly(e.target.checked);setVisible(12);}}/> {t('Pinned only')}</label>
   <details className="ld-collections"><summary><FolderPlus size={16}/> {t('Manage collections')}</summary>
    <form onSubmit={applyCollection}><label>{t('Collection name')} <input maxLength={36} value={name} onChange={e=>setName(e.target.value)} required /></label>
    <button className="button button-outline" disabled={locked||!editing&&prefs.collections.length>=20}>{t(editing?'Save name':'Create collection')}</button>
    {chosen&&!editing&&<button type="button" className="button button-outline" disabled={locked} onClick={()=>{setEditing(true);setName(chosen.name);}}>{t('Rename collection')}</button>}
    {editing&&<button type="button" className="text-link" onClick={()=>{setEditing(false);setName('');}}>{t('Cancel')}</button>}
    </form>{chosen&&<details><summary>{t('Remove this collection')}</summary><p>{t('Projects stay in your library.')}</p><button className="button button-outline" type="button" disabled={locked} onClick={async()=>{if(await save({...prefs,collections:prefs.collections.filter(c=>c.id!==chosen.id)})){setCollection('');setName('');setEditing(false);}}}>{t('Remove collection')}</button></details>}
   </details>
   </details>}
   {!!saveError&&<p role="status" className="ld-notice">{t(saveError)} {account&&<button type="button" className="text-link" onClick={()=>{setSaveError('');setRefresh(v=>v+1);}}>{t('Refresh')}</button>}</p>}
   {!selected.length?guestEmpty?null:<div className="ld-panel"><p>{t(query.trim()?'No matching saved projects.':pinnedOnly?'No pinned projects in this view.':chosen?'No projects in this collection yet.':'Save a project to start your library.')}</p><button type="button" className="button button-outline" onClick={hasFilters?resetFilters:onBrowse}>{t(hasFilters?'Reset filters':'Browse projects')}</button></div>:<div className="ld-projects" data-layout={prefs.display}>{selected.slice(0,visible).map(p=>{
    const floor=savedFloor(p.id);
    return <article className="ld-card" key={p.id}>
     <a className="ld-project-title" href={path(projectPath(p))} onClick={e=>followPublicLink(e,()=>onOpen(p))}>
      <LibraryArtwork project={p}/>
      <span><strong>{p.name}{pinSet.has(p.id)&&<Pin className="ld-pinned-mark" size={13} aria-label={t('Pinned')}/>}</strong><small>{t(projectCategoryLabels(p)[0])}</small></span>
     </a>
     <button type="button" className="ld-pin" title={t(pinSet.has(p.id)?'Unpin project':'Pin project')} aria-label={t(pinSet.has(p.id)?'Unpin {project}':'Pin {project}').replace('{project}',p.name)} aria-pressed={pinSet.has(p.id)} disabled={locked} onClick={()=>void pin(p.id)}><Pin size={16}/></button>
     {floor&&<div className="ld-floor" aria-label={marketCollectionName(p.id)}>{marketCollectionName(p.id)&&<small>{marketCollectionName(p.id)} · </small>}<CompactFloorQuote floor={floor}/></div>}
     <div className="ld-card-actions">{launch(p)}<details><summary>{t('Organize')}</summary>
      {prefs.collections.length?<fieldset disabled={locked}><legend>{t('Add to collections')}</legend>{prefs.collections.map(c=><label key={c.id}><input type="checkbox" checked={c.projects.includes(p.id)} onChange={e=>{const add=e.target.checked;void save({...prefs,collections:prefs.collections.map(v=>v.id!==c.id?v:{...v,projects:add?[...v.projects,p.id]:v.projects.filter(x=>x!==p.id)})});}}/>{c.name}</label>)}</fieldset>:<p>{t('Create a collection first.')}</p>}
      <button type="button" className="text-link" disabled={!canRemove} onClick={()=>onRemove(p)}>{t('Remove from library')}</button>
     </details></div>
    </article>;
   })}</div>}
   {selected.length>visible&&<button type="button" className="button button-outline ld-more" onClick={()=>setVisible(v=>v+12)}>{t('Show more projects')}</button>}
   {!guestEmpty&&!query.trim()&&<section className="ld-panel ld-briefing" aria-labelledby="ld-briefing-title" aria-busy={!data&&!error}>
    <header className="ld-section-head"><h2 id="ld-briefing-title"><Radio size={17} aria-hidden="true"/> {t('Your ecosystem today')}</h2>
     <button type="button" className="text-link" onClick={openActivity}>{t('Review activity')} <ArrowRight size={15} aria-hidden="true"/></button></header>
    {error?<p role="alert">{t(error)} <button type="button" className="text-link" onClick={()=>setRefresh(v=>v+1)}>{t('Try again')}</button></p>:
     !data?<p role="status">{t('Loading library activity…')}</p>:
     latestChange||nextEvent?<ul className="ld-briefing-grid">
      {latestChange&&<li><a {...changeLink(latestChange)}>
       <small className="ld-signal-label">{t(latestChange.update?'Project update':'New to RMT')} · {t(data.seenAt===null?'Past 7 days':'Since your previous visit')}</small>
       <strong>{latestChange.name}</strong>
       <small>{latestChange.update&&<>{latestChange.title} · </>}<time dateTime={new Date(latestChange.at).toISOString()}>{date(latestChange.at)}</time></small>
      </a></li>}
      {nextEvent&&<li><a href={path('/events/'+encodeURIComponent(nextEvent.id))}>
       <small className="ld-signal-label">{t('Next confirmed event')}</small>
       <strong>{eventTitle(nextEvent)}</strong>
       <small>{nextEvent.projectName} · <time dateTime={new Date(nextEvent.startsAt).toISOString()}>{date(nextEvent.startsAt,true)}</time></small>
      </a></li>}
     </ul>:<p>{t(projects.length||following?'No recent verified changes or upcoming events in your library.':'Save projects to see reviewed updates and confirmed events here.')}</p>}
    <footer className="ld-briefing-links"><a className="text-link" href={path('/calendar')}><CalendarDays size={15} aria-hidden="true"/> {t('View calendar')}</a>
     <a className="text-link" href={path('/mint-radar')}>{t('Open Mint Radar')} <ArrowUpRight size={14} aria-hidden="true"/></a></footer>
   </section>}
   {!query.trim()&&recentProjects.length>0&&<section className="ld-panel ld-compact-list" aria-labelledby="ld-recent-title">
    <header className="ld-section-head"><div><h2 id="ld-recent-title"><Clock3 size={17} aria-hidden="true"/> {t('Recently viewed')}</h2><small>{t('Only in this browser')}</small></div>
     <button type="button" className="text-link" onClick={()=>{if(onClearRecent())document.getElementById('ld-title')?.focus();else setClearError(true);}}>{t('Clear history')}</button></header>
    {clearError&&<p role="alert">{t('This browser could not clear your history.')}</p>}
    <ul>{recentProjects.map(p=>compactProject(p,projectCategoryLabels(p)[0]))}</ul>
   </section>}
   {!query.trim()&&recommendations.length>0&&<section className="ld-panel ld-compact-list" aria-labelledby="ld-rec-title">
    <header className="ld-section-head"><div><h2 id="ld-rec-title"><Sparkles size={17} aria-hidden="true"/> {t('Based on your saves')}</h2>
     <small>{t('These projects share a category with a project you saved.')}</small></div></header>
    <ul>{recommendations.map(({project,category})=>compactProject(project,category))}</ul>
   </section>}
  </section>}
 </div>;
}
