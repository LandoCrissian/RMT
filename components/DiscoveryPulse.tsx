'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,CalendarDays,TrendingUp} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {editorialCalendar} from '@/lib/editorial-events';
import {usePublicLocale} from './PublicLocaleContext';
import './discovery-pulse.css';

function localDate(value:number,language:string){
  return new Intl.DateTimeFormat(language==='es'?'es-US':'en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles',timeZoneName:'short'}).format(value);
}
export function UpcomingProjectEvents({projects,compact=false,widget=false,initialNow}:{projects:Project[];compact?:boolean;widget?:boolean;initialNow?:number}){
  const {t,path,language}=usePublicLocale();
  const [now,setNow]=useState(initialNow);
  useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),60_000);return()=>clearInterval(timer);},[]);
  const events=now===undefined?[]:editorialCalendar(projects,now).slice(0,3);
  if(widget)return <section className="events-shelf" aria-labelledby="events-shelf-title">
    <div className="discovery-shelf-heading"><h3 id="events-shelf-title"><CalendarDays size={16}/>{t('Coming up')}</h3><a href={path('/calendar')}>{t('View calendar')}<ArrowUpRight size={13}/></a></div>
    {events.length?<ul className="events-strip">{events.map(event=><li key={event.id}><a href={path('/events/'+event.id)}>
      <span className="event-date-icon" aria-hidden="true"><CalendarDays size={18}/></span>
      <span className="event-strip-copy"><strong>{language==='es'?event.es?.title??event.title:event.title}</strong><time dateTime={new Date(event.startsAt).toISOString()}>{localDate(event.startsAt,language)}</time></span>
      <ArrowUpRight size={14} aria-hidden="true"/>
    </a></li>)}</ul>:<p className="discovery-shelf-note">{t('See what the ecosystem has planned.')}</p>}
  </section>;
  if(!events.length)return null;
  return <section className={'discovery-pulse pulse-calendar'+(compact?' pulse-compact':'')} aria-label={t('Coming up')}>
    <div className="pulse-heading"><div><span><CalendarDays size={14}/>{t('Ecosystem calendar')}</span><h2>{t('Coming up')}</h2></div><a href={path('/calendar')}>{t('View calendar')}<ArrowUpRight size={14}/></a></div>
    {!events.length&&<p>{t('See what the ecosystem has planned.')}</p>}
    {!!events.length&&<ul>{events.map(event=><li key={event.id}><a href={path('/events/'+event.id)}><span>{event.projectName}</span><strong>{language==='es'?event.es?.title??event.title:event.title}</strong><time dateTime={new Date(event.startsAt).toISOString()}>{localDate(event.startsAt,language)}</time><ArrowUpRight size={15}/></a></li>)}</ul>}
  </section>;
}
export function ProjectMomentumRail({projects}:{projects:Project[]}){
  const {t,path}=usePublicLocale();
  const [rows,setRows]=useState<{projectId:string}[]>([]);
  useEffect(()=>{
    const controller=new AbortController();
    void fetch('/api/discovery/momentum',{signal:controller.signal}).then(r=>r.ok?r.json<{rows?:unknown}>():null).then(value=>{
      if(Array.isArray(value?.rows))setRows(value.rows.filter((row:unknown)=>row&&typeof (row as {projectId?:unknown}).projectId==='string').slice(0,3));
    }).catch(()=>{});
    return()=>controller.abort();
  },[]);
  const entries=rows.flatMap(row=>projects.find(p=>p.id===row.projectId)??[]);
  if(!entries.length)return null;
  return <section className="discovery-pulse pulse-momentum" aria-label={t('Gaining attention on RMT')}>
    <div className="pulse-heading"><div><span><TrendingUp size={14}/>{t('Community discovery')}</span><h2>{t('Gaining attention on RMT')}</h2></div></div>
    <p>{t('More visitors opened these project pages over the last seven complete days than the week before. This is RMT activity, not trading data.')}</p>
    <ul>{entries.map(project=><li key={project.id}><a href={path('/projects/'+encodeURIComponent(project.slug))}><span>{t('On RMT')}</span><strong>{project.name}</strong><ArrowUpRight size={15}/></a></li>)}</ul>
  </section>;
}
