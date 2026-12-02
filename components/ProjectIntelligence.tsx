'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,CalendarDays,ChartNoAxesCombined,Compass,Radio} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import type {ActivityItem} from '@/lib/activity';
import {chartHasCoverage,formatFloorEth,formatFloorUsd,projectProfileFloor,validFloorPoint,type FloorPoint,type ProjectFloor} from '@/lib/directory-floor-label';
import {usePublicLocale} from './PublicLocaleContext';
import './project-intelligence.css';
import CollectionOffer from './CollectionOffer';
import type {ProjectOffer} from './use-directory-floors';

type Overview={id:string;activity:ActivityItem[];events:{id:string;title:string;startsAt:number;es?:{title:string}}[];history:FloorPoint[];metrics:{asOf:number;sales:number;volumeEth:number}|null};
export default function ProjectIntelligence({project,floor,offer,onUpdates,connections}:{project:Project;floor?:ProjectFloor;offer?:ProjectOffer;onUpdates:()=>void;connections:{name:string;href:string}[]}){
 const {t,language,path}=usePublicLocale();
 const [snapshot,setSnapshot]=useState<Overview|null>(null),[momentum,setMomentum]=useState<number|null>(null);
 useEffect(()=>{
  const c=new AbortController();
  void fetch('/api/discovery/project-intelligence?id='+encodeURIComponent(project.id),{signal:c.signal,cache:'no-store'})
    .then(async r=>{if(r.ok){const d=await r.json<Overview>();if(d.id===project.id&&!c.signal.aborted)setSnapshot(d);}}).catch(()=>{});
  void fetch('/api/discovery/momentum',{signal:c.signal}).then(async r=>{if(r.ok){
   const v=await r.json<{rows?:{projectId:string;visitors:number}[]}>();const count=v.rows?.find(row=>row.projectId===project.id)?.visitors;
   if(Number.isSafeInteger(count)&&!c.signal.aborted)setMomentum(count!);
  }}).catch(()=>{});
  return()=>c.abort();
 },[project.id]);
 const d=snapshot?.id===project.id?snapshot:null,now=Date.now();
 const history=[...new Map((d?.history??[]).filter(p=>validFloorPoint(p,now)).map(p=>[p.observedAt,p])).values()].sort((a,b)=>a.observedAt-b.observedAt);
 const hasHistory=chartHasCoverage(history);
 const observation=projectProfileFloor(floor,history,now);
 const current=observation?.point,usd=observation?.usd;
 const dollars=current&&usd?formatFloorUsd(current.wei,usd.centsPerEth,language):null;
 const eth=current?formatFloorEth(current.wei,language)+' ETH':null;
 const date=(at:number)=>new Intl.DateTimeFormat(language==='es'?'es-US':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(at);
 const profile=project.classification?.primary;
 const label=profile==='gaming'?'Game brief':profile==='nft'||project.collections?.length?'Collection brief':profile==='defi'||profile==='infrastructure'?'Protocol brief':'Project brief';
 const stats=d?.metrics;
 const news=d?.activity.filter(item=>item.updateId).slice(0,4)??[];
 if(!connections.length&&!current&&!offer&&!stats&&momentum===null&&!news.length&&!d?.events.length&&!hasHistory)return null;
 return <section className="pi" aria-label={t('Project intelligence')}>
  <header className="pi-head"><h2><Compass size={16} aria-hidden="true"/>{t(label)}</h2></header>
  {(current||offer||stats||momentum!==null)&&<div className="pi-signals">
   {current&&<div className="pi-signal"><span>{t(current.stale?'Last known floor':'OpenSea floor')}</span><strong>{dollars?(dollars.startsWith('<')?dollars:'≈'+dollars):eth}</strong>
    {dollars&&usd&&<small>{eth} · {t(usd.stale?'Last known USD estimate':'USD estimate')}{usd.stale&&usd.asOf!==current.observedAt&&<> · <time dateTime={new Date(usd.asOf).toISOString()}>{date(usd.asOf)}</time></>}</small>}<small><time dateTime={new Date(current.observedAt).toISOString()}>{date(current.observedAt)}</time></small></div>}
   {offer&&<CollectionOffer offer={offer}/>}
   {stats&&<div className="pi-signal"><span>{t('Observed sales · 24h')}</span><strong>{new Intl.NumberFormat(language).format(stats.sales)}</strong><small>{new Intl.NumberFormat(language,{maximumFractionDigits:4}).format(stats.volumeEth)} ETH · OpenSea</small><small>{date(stats.asOf)}</small></div>}
   {momentum!==null&&<div className="pi-signal"><span>{t('RMT interest · 7 days')}</span><strong>{new Intl.NumberFormat(language).format(momentum)}</strong><small>{t('Unique browsers on RMT, not holders')}</small></div>}
  </div>}
  {hasHistory&&<details className="pi-history"><summary><ChartNoAxesCombined size={16} aria-hidden="true"/><span>{t('Floor history')} · ETH</span></summary>
   <FloorHistory points={history} language={language} label={t('Observed OpenSea asking prices in ETH')}/><small>{date(history[0].observedAt)} – {date(history.at(-1)!.observedAt)}</small>
  </details>}
  {!!(news.length||d?.events.length)&&<div className="pi-activity"><h3><Radio size={15}/>{t('Project pulse')}</h3>
   {d?.events.map(e=><a className="pi-row" key={e.id} href={path('/events/'+encodeURIComponent(e.id))}><CalendarDays size={15}/><span><strong>{language==='es'?e.es?.title??e.title:e.title}</strong><small>{date(e.startsAt)}</small></span><ArrowUpRight size={15}/></a>)}
   {news.map(a=><button className="pi-row" key={a.id} type="button" onClick={onUpdates}><Radio size={14}/><span><strong>{a.title}</strong><small>{date(a.publishedAt)}</small></span><ArrowUpRight size={15}/></button>)}
  </div>}
  {!!connections.length&&<div className="pi-activity"><h3><Compass size={15}/>{t('Linked by this project')}</h3>
   {connections.map(c=><a className="pi-row" key={c.href} href={c.href}><span><strong>{c.name}</strong></span><ArrowUpRight size={15}/></a>)}
  </div>}
 </section>;
}
function FloorHistory({points,label,language}:{points:FloorPoint[];label:string;language:string}){
 const data=points.map(p=>({time:p.observedAt,value:Number(p.wei)/1e18}));
 const low=Math.min(...data.map(p=>p.value)),high=Math.max(...data.map(p=>p.value)),width=360,height=84,first=data[0].time,last=data.at(-1)!.time;
 return <svg className="pi-chart" viewBox="0 0 360 84" role="img" aria-label={label} preserveAspectRatio="none">
  <path d="M8 8H352M8 42H352M8 76H352" className="pi-gridlines"/>
  {data.map((p,i)=><circle key={p.time} cx={8+(p.time-first)/(last-first)*(width-16)} cy={high===low?42:8+(high-p.value)/(high-low)*(height-16)} r="2.5"><title>{formatFloorEth(points[i].wei,language)} ETH · {new Date(p.time).toISOString()}</title></circle>)}
 </svg>;
}
