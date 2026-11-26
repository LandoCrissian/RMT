'use client';

import {usePublicLocale} from './PublicLocaleContext';
import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ChevronUp, Bell, CalendarDays, CircleAlert, Compass, Hammer, Megaphone, Radio, RefreshCw, Rocket, Terminal, UserRound} from 'lucide-react';
import type {ActivityItem} from '@/lib/activity';
import {readDiscovery,saveDiscovery,type DiscoveryPage} from '@/lib/client/discovery';
import InterestPicker from './InterestPicker';
import WeeklyDigestPreview from './WeeklyDigestPreview';
import './activity.css';
import {dedupePulseEvents,type PulseMarket} from '@/lib/pulse';
import {recordSiteMetric} from '@/lib/client/site-metrics';

type Filter = 'all' | 'listing' | 'announcement' | 'progress' | 'release' | 'event';
const filters: {id: Filter; label: string}[] = [
  {id: 'all', label: 'Everything'}, {id: 'listing', label: 'New projects'},
  {id: 'announcement', label: 'Announcements'}, {id: 'progress', label: 'In progress'}, {id: 'release', label: 'Releases'}, {id:'event',label:'Events'},
];
const labels = {listing: 'New to RMT', announcement: 'Announcement', progress: 'In progress', release: 'Release', event:'Event'};
const icons = {listing: Compass, announcement: Megaphone, progress: Hammer, release: Rocket,event:CalendarDays};

function Artwork({project, banner = false}: {project: ActivityItem['project']; banner?: boolean}) {
  const [failed, setFailed] = useState(false);
  const source = banner ? project.cover : project.artwork?.logo?.url || project.logo || project.cover;
  useEffect(() => setFailed(false), [source]);
  const custom = source.startsWith('/media/project-artwork/') || source.startsWith('/media/control-project-artwork/');
  const contained = !custom && (project.coverFit === 'contain' || (project.coverAspectRatio ?? 0) > 2.2);
  return <span className={'activity-art' + (banner ? ' activity-art-banner' : '') + (contained ? ' activity-art-contained' : '')} style={{'--activity-accent': project.accent, backgroundColor: custom ? undefined : project.coverBackground} as React.CSSProperties}>
    {!failed && source.startsWith('/') ? <img src={source} alt={banner ? project.name + ' artwork' : ''} loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <span>{project.initials}</span>}
  </span>;
}

function ActivityCard({item, onProject}: {item: ActivityItem; onProject: (id: string, updates: boolean) => boolean}) {
  const {t,path,language}=usePublicLocale();
  const [expanded, setExpanded] = useState(false);
  const KindIcon = icons[item.kind];
  const date = new Date(item.publishedAt);
  const long = item.body.length > 440 || item.body.split('\n').length > 6;
  const href = path('/projects/' + encodeURIComponent(item.project.slug) + (item.kind === 'listing' ? '' : '#updates'));
  function open(event: React.MouseEvent<HTMLAnchorElement>) {
    if(item.updateId)recordSiteMetric('announcement',item.project.id,item.updateId);
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && onProject(item.project.id, item.kind !== 'listing')) event.preventDefault();
  }
  return <article className={'activity-card activity-kind-' + item.kind} aria-labelledby={'activity-title-' + item.id}>
    <div className="activity-card-top">
      <a className="activity-project" href={href} onClick={open}><Artwork project={item.project} /><span><strong>{item.project.name}</strong><small>{item.project.categoryNames?.map(t).join(' · ')??t(item.project.category)}</small></span></a>
      <time dateTime={date.toISOString()}>{date.toLocaleDateString(language, {month: 'short', day: 'numeric', year: 'numeric'})}</time>
    </div>
    <div className="activity-card-body">
      <span className="activity-kind"><KindIcon size={13} />{t(labels[item.kind])}</span>
      <h2 id={'activity-title-' + item.id}>{item.kind === 'listing' ? t('{project} joined RMT').replace('{project}',item.project.name) : item.title}</h2>
      <p id={'activity-body-' + item.id} className={'activity-copy' + (long && !expanded ? ' activity-copy-collapsed' : '')}>{item.body}</p>
      {long && <button type="button" className="activity-read-more" aria-expanded={expanded} aria-controls={'activity-body-' + item.id} onClick={()=>{if(!expanded&&item.updateId)recordSiteMetric('announcement',item.project.id,item.updateId);setExpanded(value=>!value);}}>{t(expanded ? 'Show less' : 'Read full update')}{expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>}
      <div className="activity-card-actions"><a href={href} onClick={open}>{t(item.kind === 'listing' ? 'Explore project' : 'View project updates')} <ArrowRight size={15} /></a>{item.linkUrl && <a href={item.linkUrl} onClick={()=>{if(item.updateId)recordSiteMetric('announcement',item.project.id,item.updateId);recordSiteMetric('outbound',item.project.id,new URL(item.linkUrl).hostname);}} target="_blank" rel="noopener noreferrer">{item.linkLabel}<ArrowUpRight size={15} /><span className="sr-only"> {t("(opens in a new tab)")}</span></a>}</div>
    </div>
  </article>;
}

export type View = 'for-you' | 'following' | 'all' | 'notifications' | 'saved';
const tabs = [{id:'for-you', label:'For You'}, {id:'saved', label:'Saved'}, {id:'following', label:'Following'}, {id:'all', label:'All Activity'}] as const;
const criteria: Record<View,string> = {
  'for-you':'Projects you save or follow, your interests, and RMT picks.',
  saved:'Updates, events and market signals from projects in your library.',
  following:'Reviewed updates from the projects you follow, newest first.',
  all:'Every public listing and reviewed project update, newest first.',
  notifications:'Reviewed updates published after you followed a project, newest first.',
};

export default function ActivityFeed({account,deviceIds,requestedView,onView,signIn,onProject,onBuilder,onProfile}:{
  account:string|null;deviceIds:readonly string[];requestedView:View|null;onView:(view:View)=>void;signIn:string;onProject:(id:string,updates:boolean)=>boolean;onBuilder:()=>void;onProfile:()=>void
}) {
  const {t,path,language}=usePublicLocale();
  const view=requestedView??'for-you';
  const deviceScope=!account&&['saved','for-you'].includes(view)?deviceIds.filter(id=>/^[a-z0-9][a-z0-9_-]{0,119}$/i.test(id)).slice(0,200).join(','):'';
  const [filter,setFilter]=useState<Filter>('all');
  const [cursors,setCursors]=useState<(string|null)[]>([null]);
  const [page,setPage]=useState<DiscoveryPage|null>(null);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const [saving,setSaving]=useState(false);
  const lock=useRef(false);
  const [refresh,setRefresh]=useState(0);
  const lastFetch=useRef(0);
  const heading=useRef<HTMLHeadingElement>(null);
  const cursor=cursors[cursors.length-1];
  const memberView=view==='notifications'||view==='following';
  const mustSignIn=!account&&memberView;

  useEffect(()=>{
    const controller=new AbortController();
    setError('');setPage(null);
    if(mustSignIn)return ()=>controller.abort();
    const query=new URLSearchParams({view,kind:view==='all'?filter:'all',limit:'6'});
    if(cursor)query.set('cursor',cursor);
    lastFetch.current=Date.now();
    readDiscovery(query,account,controller.signal,deviceScope).then(next=>{if(!controller.signal.aborted)setPage(next);})
      .catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Please refresh and try again.');});
    return ()=>controller.abort();
  },[view,filter,cursor,account,refresh,mustSignIn,deviceScope]);
  useEffect(()=>{
    const changed=()=>setRefresh(value=>value+1);
    const recheck=()=>{if(document.visibilityState==='visible'&&Date.now()-lastFetch.current>=60_000)changed();};
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)changed();};
    const hide=()=>setPage(null);
    window.addEventListener('pageshow',restore);window.addEventListener('pagehide',hide);
    window.addEventListener('rmt-follow-changed',changed);
    document.addEventListener('visibilitychange',recheck);
    return ()=>{window.removeEventListener('pageshow',restore);window.removeEventListener('pagehide',hide);window.removeEventListener('rmt-follow-changed',changed);document.removeEventListener('visibilitychange',recheck);};
  },[]);
  function choose(next:View){if(view===next)return;onView(next);setCursors([null]);setPage(null);setFeedback('');setError('');}
  function move(next:(string|null)[]){setPage(null);setCursors(next);heading.current?.focus({preventScroll:true});heading.current?.scrollIntoView({block:'start'});}
  async function change(action:Parameters<typeof saveDiscovery>[1],confirmation:string) {
    if(!account||lock.current)return false;
    lock.current=true;setSaving(true);setFeedback('');
    try {await saveDiscovery(account,action);setFeedback(confirmation);setRefresh(value=>value+1);return true;}
    catch(cause){setFeedback(cause instanceof Error?cause.message:'Your change could not be saved.');return false;}
    finally{lock.current=false;setSaving(false);}
  }
  const items=page?dedupePulseEvents(page.items,page.calendarEvents??[]):[];
  return <div className="activity-page pulse-page">
    <header className="activity-heading"><div><h1 ref={heading} tabIndex={-1}>RMT Pulse</h1><p>{t("What’s happening across Robinhood Chain.")}</p></div>
      <button type="button" className="inbox-toggle" aria-pressed={view==='notifications'} onClick={()=>choose(view==='notifications'?(account?'for-you':'all'):'notifications')}><Bell size={18}/> {t("Notifications")}{Boolean(page?.unreadCount)&&<span aria-label={t('{count} unread').replace('{count}',String(page!.unreadCount))}>{page!.unreadCount}</span>}</button></header>
    <div className="activity-layout"><section className="activity-main" aria-label={t("Ecosystem activity")}>
      <div className="discovery-tabs" role="group" aria-label={t("Activity views")}>{tabs.map(tab=><button type="button" key={tab.id} aria-pressed={view===tab.id} onClick={()=>choose(tab.id)}>{t(tab.label)}</button>)}</div>
      {view==='notifications'&&<h2 className="inbox-title">{t("Notifications")}</h2>}
      <p className="feed-criteria">{t(criteria[view])}</p>
      {view==='all'&&<div className="activity-filterbar"><div className="activity-filters" role="group" aria-label={t("Filter activity")}>{filters.map(item=><button key={item.id} type="button" aria-pressed={filter===item.id} onClick={()=>{setPage(null);setCursors([null]);setFilter(item.id);setRefresh(v=>v+1);}}>{t(item.label)}</button>)}</div></div>}
      {view==='notifications'&&page?.member&&account&&<WeeklyDigestPreview key={account} account={account}/>}
      {view==='notifications'&&page?.member&&<label className="inbox-preference"><input type="checkbox" role="switch" checked={page.notificationsEnabled} disabled={saving} onChange={event=>void change({action:'notifications',enabled:event.target.checked},'Notification preference saved.')}/> {t('Followed-project notifications')}</label>}
      <div className="feed-messages"><p role="status">{t(saving?'Saving…':feedback)}</p>{!mustSignIn&&<button className="activity-refresh" type="button" aria-label={t("Refresh activity")} onClick={()=>setRefresh(value=>value+1)} disabled={!page&&!error}><RefreshCw size={16}/></button>}</div>
      {page?.pulseMarket&&<PulseMarketBrief market={page.pulseMarket}/>}
      {!!page?.calendarEvents?.length && <section className="feed-calendar" aria-label={t(view==='notifications'?'Event reminders':'Upcoming events')}>
        <header><h2>{t(view==='notifications'?'Event reminders':'Upcoming events')}</h2><a href={path('/calendar')}>{t("Calendar")} <ArrowRight size={14}/></a></header>
        {page.calendarEvents.map(event=><a className="feed-calendar-row" key={event.id} href={path('/events/'+encodeURIComponent(event.id))}>
          <span><strong>{language==='es'?event.es?.title??event.title:event.title}</strong><small>{event.projectName}</small></span><time dateTime={new Date(event.startsAt).toISOString()}>{new Date(event.startsAt).toLocaleString(language,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}</time>
        </a>)}
      </section>}
      {mustSignIn?<div className="activity-feedback"><h2>{t(view==='following'?'Follow your first project':'Your notification center')}</h2><p>{t('Sign in with Google or email to see updates from the projects you follow. You can browse All Activity without an account.')}</p><a className="button button-outline" href={signIn} target="_top">{t("Sign in")}</a><button type="button" className="text-link" onClick={()=>choose('all')}>{t("Browse All Activity")}</button></div>
      :error?<div className="activity-feedback" role="alert"><CircleAlert size={26}/><h2>{t("Activity is unavailable")}</h2><p>{t(error)}</p><button className="button button-outline" type="button" onClick={()=>setRefresh(value=>value+1)}>{t("Try again")}</button></div>
      :!page?<div className="activity-loading" role="status"><span className="sr-only">{t("Loading activity…")}</span><div className="activity-skeleton" aria-hidden="true"><span/><strong/><p/><p/></div></div>
      :items.length?<div className="activity-list">{items.map(item=><div key={item.id}>
        {view==='notifications'&&item.updateId&&<div className="notification-state"><span>{t(page.readIds.includes(item.updateId)?'Read':'Unread')}</span>{!page.readIds.includes(item.updateId)&&<button type="button" disabled={saving} aria-label={t('Mark {title} as read').replace('{title}',item.title)} onClick={()=>void change({action:'read',id:item.updateId!},'Notification marked as read.')}>{t("Mark as read")}</button>}</div>}
        <ActivityCard item={item} onProject={onProject}/></div>)}</div>
      :page.calendarEvents?.length?null:<div className="activity-feedback"><Radio size={27}/><h2>{t(view==='notifications'?(page.notificationsEnabled?'No notifications yet':'Notifications are off'):view==='following'?'No updates from followed projects yet':view==='saved'?'No saved-project activity yet':view==='for-you'?'No matching updates yet':'No activity in this view yet')}</h2>
        <p>{t(view==='notifications'?'Enable followed-project notifications to see new, reviewed updates here.':view==='following'?'Follow a project from its page. Its reviewed updates appear here.':view==='saved'?'Save projects from the directory to see their activity here.':view==='for-you'?'Browse All Activity to see what projects have shared.':'Updates appear when a builder publishes through RMT’s review process.')}</p>
        {view!=='all'&&<button className="button button-outline" type="button" onClick={()=>choose('all')}>{t("Browse All Activity")}</button>}</div>}
      {page&&(cursors.length>1||page.nextCursor)&&<nav className="activity-pagination" aria-label={t("Activity pages")}><button type="button" className="button button-outline" disabled={cursors.length<=1} onClick={()=>move(cursors.slice(0,-1))}><ArrowLeft size={15}/> {t("Newer")}</button><span>{t("Page")} {cursors.length}</span><button type="button" className="button button-outline" disabled={!page.nextCursor} onClick={()=>{if(page.nextCursor)move([...cursors,page.nextCursor]);}}>{t("Older")} <ArrowRight size={15}/></button></nav>}
    </section>
    <aside className="activity-sidebar" aria-label={t("Discovery preferences and projects")}>
      {page?.member&&<InterestPicker page={page} busy={saving} onSave={interests=>change({action:'interests',interests},interests.length?'Interests saved.':'Interests reset.')}/>}
      {view==='for-you'&&!!page?.recommendedProjects.length&&<section className="activity-profile-card discovery-projects"><h2>{t('Projects to explore')}</h2><p>{t('From your interests and RMT’s editorial picks.')}</p>{page.recommendedProjects.map(project=><button key={project.id} type="button" onClick={()=>onProject(project.id,false)}>{project.name}<ArrowUpRight size={15}/></button>)}</section>}
      <section className="activity-builder-card"><Terminal size={22}/><h2>{t('Share a project update')}</h2><p>{t('Confirmed builders can submit an announcement, release, event or progress update for review.')}</p><button type="button" className="button button-lime" onClick={onBuilder}>{t("Open Builder Studio")} <ArrowUpRight size={16}/></button></section>
      <section className="activity-profile-card"><UserRound size={20}/><h2>{t('Your RMT profile')}</h2><button type="button" onClick={onProfile}>Open profile <ArrowRight size={15}/></button></section>
    </aside></div>
  </div>;
}

function PulseMarketBrief({market}:{market:PulseMarket}){
  const {t,language,path}=usePublicLocale();
  const [expired,setExpired]=useState(false);
  useEffect(()=>{
    setExpired(false);
    const timer=setTimeout(()=>setExpired(true),Math.max(0,market.expiresAt-Date.now()));
    return ()=>clearTimeout(timer);
  },[market.expiresAt]);
  if(expired||market.expiresAt<=Date.now()||!market.rows.length)return null;
  const number=new Intl.NumberFormat(language,{maximumFractionDigits:4});
  const at=new Date(market.asOf);
  return <section className="pulse-market" aria-label={t('Market watch')}>
    <header><h2>{t('Market watch')}</h2><time dateTime={at.toISOString()}>{at.toLocaleString(language,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}</time></header>
    <p>{t('Verified OpenSea sales · 24 hours vs. prior 24 hours')}</p>
    <ul>{market.rows.map(row=><li key={row.projectId}>
      <a href={path('/projects/'+encodeURIComponent(row.slug))}><strong>{row.name}</strong><small>{number.format(row.priorSales)} → {number.format(row.sales)} {t('sales')} · {t('Median sale')} {number.format(row.previousMedianEth)} → {number.format(row.medianEth)} ETH</small></a>
      <a className="pulse-source" href={row.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={t('OpenSea source')+' · '+row.name}><ArrowUpRight size={16}/></a>
    </li>)}</ul>
  </section>;
}
