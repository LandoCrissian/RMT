'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,TrendingUp} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {editorialCalendar} from '@/lib/editorial-events';
import {usePublicLocale} from './PublicLocaleContext';
import './discovery-pulse.css';
import DiscoveryCarousel from './DiscoveryCarousel';

function localDate(value:number,language:string){
  return new Intl.DateTimeFormat(language==='es'?'es-US':'en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles',timeZoneName:'short'}).format(value);
}
export function UpcomingProjectEvents({projects,compact=false,widget=false,initialNow,published}:{projects:Project[];compact?:boolean;widget?:boolean;initialNow?:number;published?:{id:string;title:string;projectName:string;startsAt:number}[]}){
  const {t,path,language}=usePublicLocale();
  const [now,setNow]=useState(initialNow);
  useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),60_000);return()=>clearInterval(timer);},[]);
  const editorial=now===undefined?[]:editorialCalendar(projects,now);
  const combined: {id:string;title:string;projectName:string;startsAt:number;es?:{title:string}}[] = [
    ...editorial.filter(event=>!published?.some(row=>row.id===event.id||(row.projectName===event.projectName&&row.startsAt===event.startsAt))),
    ...(published??[]).filter(row=>row.startsAt>=(now??0)).map(row=>({...row,es:editorial.find(event=>event.id===row.id)?.es})),
  ];
  const events=combined.sort((a,b)=>a.startsAt-b.startsAt||a.id.localeCompare(b.id)).slice(0,3);
  if(widget&&!events.length)return null;
  if(widget)return <DiscoveryCarousel kind="calendar" title={t('Coming up')}
    action={<a className="fresh-see-all" href={path('/calendar')}>{t('View calendar')}<ArrowUpRight size={13}/></a>}
    empty={<p className="discovery-shelf-note">{t('See what the ecosystem has planned.')}</p>}
    slides={events.map(event=>({id:event.id,content:<a className="fresh-card fresh-event" href={path('/events/'+event.id)}>
      <span className="event-date-icon" aria-hidden="true"><CalendarDays size={19}/></span>
      <span className="fresh-card-copy"><strong>{language==='es'?event.es?.title??event.title:event.title}</strong><time dateTime={new Date(event.startsAt).toISOString()}>{localDate(event.startsAt,language)}</time></span>
      <ArrowUpRight size={15} aria-hidden="true"/>
    </a>}))}/>;
  if(!events.length)return null;
  return <section className={'discovery-pulse pulse-calendar'+(compact?' pulse-compact':'')} aria-label={t('Coming up')}>
    <div className="pulse-heading"><div><span><CalendarDays size={14}/>{t('Ecosystem calendar')}</span><h2>{t('Coming up')}</h2></div><a href={path('/calendar')}>{t('View calendar')}<ArrowUpRight size={14}/></a></div>
    {!events.length&&<p>{t('See what the ecosystem has planned.')}</p>}
    {!!events.length&&<ul>{events.map(event=><li key={event.id}><a href={path('/events/'+event.id)}><span>{event.projectName}</span><strong>{language==='es'?event.es?.title??event.title:event.title}</strong><time dateTime={new Date(event.startsAt).toISOString()}>{localDate(event.startsAt,language)}</time><ArrowUpRight size={15}/></a></li>)}</ul>}
  </section>;
}
export function ProjectMomentumRail({projects}:{projects:Project[]}){
  const {t,path}=usePublicLocale();
  const [snapshot,setSnapshot]=useState<{asOf:number;rows:{projectId:string;visitors:number}[]}|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    void fetch('/api/discovery/momentum',{signal:controller.signal}).then(r=>r.ok?r.json<{asOf?:unknown;rows?:unknown}>():null).then(value=>{
      if(!controller.signal.aborted&&typeof value?.asOf==='number'&&Number.isSafeInteger(value.asOf)&&value.asOf<=Date.now()+60_000&&Date.now()-value.asOf<900_000&&Array.isArray(value.rows)){
        setSnapshot({asOf:value.asOf,rows:value.rows.filter(row=>row&&typeof row.projectId==='string'&&Number.isSafeInteger(row.visitors)&&row.visitors>=8)});
      }
    }).catch(()=>{});
    return()=>controller.abort();
  },[]);
  useEffect(()=>{
    if(!snapshot)return;
    const timer=setTimeout(()=>setSnapshot(null),Math.max(0,snapshot.asOf+900_000-Date.now()));
    return()=>clearTimeout(timer);
  },[snapshot]);
  const entries=[...new Set(snapshot?.rows.map(row=>row.projectId))].flatMap(id=>projects.find(p=>p.id===id)??[]).slice(0,3);
  if(!entries.length)return null;
  return <section className="discovery-pulse pulse-momentum" aria-label={t('Gaining attention on RMT')}>
    <div className="pulse-heading"><div><span><TrendingUp size={14}/>{t('Community discovery')}</span><h2>{t('Gaining attention on RMT')}</h2></div></div>
    <p>{t('More visitors opened these project pages over the last seven complete days than the week before. This is RMT activity, not trading data.')}</p>
    <ul>{entries.map(project=><li key={project.id}><a href={path('/projects/'+encodeURIComponent(project.slug))}><span>{t('On RMT')}</span><strong>{project.name}</strong><ArrowUpRight size={15}/></a></li>)}</ul>
  </section>;
}

export function MarketMomentumRail({projects}:{projects:Project[]}){
  const {t,path,language}=usePublicLocale();
  type Market={asOf:number;expiresAt:number;trends:{projectId:string;sales:number;volumeEth:number}[]};
  const [market,setMarket]=useState<Market|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    void fetch('/api/discovery/market',{signal:controller.signal}).then(r=>r.ok?r.json<{market?:Market}>():null).then(value=>{
      const data=value?.market;
      if(!controller.signal.aborted&&typeof data?.asOf==='number'&&Number.isSafeInteger(data.asOf)&&data.asOf<=Date.now()+60_000&&typeof data.expiresAt==='number'&&Number.isFinite(data.expiresAt)&&data.expiresAt>Date.now()&&Array.isArray(data.trends))setMarket({...data,trends:data.trends.filter(row=>row&&typeof row.projectId==='string'&&Number.isSafeInteger(row.sales)&&row.sales>0&&Number.isFinite(row.volumeEth)&&row.volumeEth>=0)});
    }).catch(()=>{});
    return()=>controller.abort();
  },[]);
  useEffect(()=>{
    if(!market)return;
    const timer=setTimeout(()=>setMarket(null),Math.max(0,market.expiresAt-Date.now()));
    return()=>clearTimeout(timer);
  },[market]);
  const entries=market?.trends.slice(0,3).flatMap(row=>{
    const project=projects.find(p=>p.id===row.projectId);
    return project?[{project,...row}]:[];
  })??[];
  if(!market||!entries.length)return null;
  const number=new Intl.NumberFormat(language==='es'?'es-US':'en-US',{maximumFractionDigits:2});
  return <section className="discovery-pulse pulse-momentum" aria-label={t('Trending collections')}>
    <div className="pulse-heading"><div><span><TrendingUp size={14}/>{t('NFT sales activity')}</span><h2>{t('Trending collections')}</h2></div></div>
    <p>{t('Verified OpenSea sales on Robinhood Chain over the past 24 hours. Covers selected collections only.')}</p>
    <ul>{entries.map(({project,sales,volumeEth})=><li key={project.id}><a href={path('/projects/'+encodeURIComponent(project.slug))}><span>{number.format(sales)} {t('sales')} · {number.format(volumeEth)} ETH</span><strong>{project.name}</strong><ArrowUpRight size={15}/></a></li>)}</ul>
  </section>;
}

/** Optional discovery reads start near the rail, not while the user is moving to another workspace. */
export function DiscoveryMomentum({projects,marketEnabled}:{projects:Project[];marketEnabled?:boolean}){
 const marker=useRef<HTMLDivElement>(null);
 const [near,setNear]=useState(false);
 useEffect(()=>{
  const el=marker.current;
  if(!el||typeof IntersectionObserver==='undefined'){setNear(true);return;}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();setNear(true);}
  },{rootMargin:'240px 0px'});
  observer.observe(el);
  return ()=>observer.disconnect();
 },[]);
 return <div ref={marker} style={{minHeight:1}}>{near&&<><ProjectMomentumRail projects={projects}/>{marketEnabled&&<MarketMomentumRail projects={projects}/>}</>}</div>;
}
