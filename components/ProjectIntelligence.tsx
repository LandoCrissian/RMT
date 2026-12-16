'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,CalendarDays,ChartNoAxesCombined,Compass,Radio} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import {marketCollectionName} from '@/lib/release003-projects';
import type {ActivityItem} from '@/lib/activity';
import {projectProfileFloor,validFloorPoint,type FloorPoint,type ProjectFloor} from '@/lib/directory-floor-label';
import {usePublicLocale} from './PublicLocaleContext';
import './project-intelligence.css';
import {MarketCurrencyControl,useMarketCurrency} from './MarketCurrency';
import {formatOfferRatio,offerFloorRatio} from '@/lib/premium-experience';
import {floorChart,marketPrice} from '@/lib/market-display';
import CollectionOffer from './CollectionOffer';
import type {ProjectOffer} from './use-directory-floors';

type Overview={id:string;activity:ActivityItem[];events:{id:string;title:string;startsAt:number;es?:{title:string}}[];history:FloorPoint[];metrics:{asOf:number;sales:number;volumeEth:number}|null};
export default function ProjectIntelligence({project,floor,offer,onUpdates,connections}:{project:Project;floor?:ProjectFloor;offer?:ProjectOffer;onUpdates:()=>void;connections:{name:string;href:string}[]}){
 const {t,language,path}=usePublicLocale(),{currency}=useMarketCurrency();
 const [range,setRange]=useState<'day'|'week'>('week'),[shown,setShown]=useState(8);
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
 const chart=floorChart(history.filter(point=>range==='week'||now-point.observedAt<86400_000),currency,now);
 const hasHistory=floorChart(history,'ETH',now).available;
 const observation=projectProfileFloor(floor,history,now);
 const current=observation?.point,usd=observation?.usd;
 const ratio=offerFloorRatio(current,offer?.observation,now);
 const display=current?marketPrice(current.wei,usd?.centsPerEth,currency,language):null;
 const eth=current&&display?.approximate?marketPrice(current.wei,undefined,'ETH',language).text:null;
 const date=(at:number)=>new Intl.DateTimeFormat(language==='es'?'es-US':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(at);
 const profile=project.classification?.primary;
 const label=profile==='gaming'?'Game brief':profile==='nft'||(!profile&&project.collections?.length)?'Collection brief':profile==='defi'||profile==='infrastructure'?'Protocol brief':'Project brief';
 const stats=d?.metrics,collection=marketCollectionName(project.id);
 const news=d?.activity.filter(item=>item.updateId).slice(0,4)??[];
 const scout=/^chain-4663-[a-f0-9]{40}$/.test(project.id)&&project.listedAt&&Date.parse(project.listedAt)>now-30*86400_000;
 if(!scout&&!connections.length&&!current&&!offer&&!stats&&momentum===null&&!news.length&&!d?.events.length&&!hasHistory)return null;
 return <section className="pi" aria-label={t('Project intelligence')}>
  <header className="pi-head"><h2><Compass size={16} aria-hidden="true"/>{t(label)}</h2>{(current||offer||hasHistory)&&<MarketCurrencyControl/>}</header>
  {collection&&(current||offer||hasHistory)&&<p className="pi-market-collection">{collection} · OpenSea</p>}
  {scout&&<a className="pi-scout-link" href={(language==='es'?'/es':'/')+'#explore/scout/'+project.id}><Radio size={18}/>{language==='es'?'Historial en Scout':'View Scout history'}</a>}
  {(current||offer||stats||momentum!==null)&&<div className="pi-signals">
   {current&&<div className="pi-signal"><span>{t(current.stale||display?.approximate&&usd?.stale?'Last known floor':'OpenSea floor')}</span><strong>{display?.text}</strong><small className="premium-observation" data-stale={current.stale||display?.approximate&&usd?.stale||false}>{t(current.stale||display?.approximate&&usd?.stale?'Last known observation':'Current observation')} · OpenSea</small>
    {eth&&usd&&<small>{eth} · {t(usd.stale?'Last known USD estimate':'USD estimate')}{usd.stale&&usd.asOf!==current.observedAt&&<> · <time dateTime={new Date(usd.asOf).toISOString()}>{date(usd.asOf)}</time></>}</small>}<small><time dateTime={new Date(current.observedAt).toISOString()}>{date(current.observedAt)}</time></small></div>}
   {offer&&<CollectionOffer offer={offer}/>}
   {stats&&<div className="pi-signal"><span>{t('Observed sales · 24h')}</span><strong>{new Intl.NumberFormat(language).format(stats.sales)}</strong><small>{new Intl.NumberFormat(language,{maximumFractionDigits:4}).format(stats.volumeEth)} ETH · OpenSea</small><small>{date(stats.asOf)}</small></div>}
   {momentum!==null&&<div className="pi-signal"><span>{t('RMT interest · 7 days')}</span><strong>{new Intl.NumberFormat(language).format(momentum)}</strong><small>{t('Unique browsers on RMT, not holders')}</small></div>}
  </div>}
  {ratio!==undefined&&<div className="premium-ratio"><span>{t('Top offer vs. floor')}</span><strong>{t('{ratio} of floor').replace('{ratio}',formatOfferRatio(ratio,language))}</strong><small>{t('Both prices are verified OpenSea observations taken within 30 minutes of each other. An offer is not a sale.')}</small></div>}
  {hasHistory&&<details className="pi-history"><summary><ChartNoAxesCombined size={16} aria-hidden="true"/><span>{t('Floor history')} · {chart.unit}</span></summary>
   <div role="group" className="premium-history-tools" aria-label={t('History range')}>{(['day','week'] as const).map(window=><button key={window} type="button" aria-pressed={range===window} onClick={()=>{setRange(window);setShown(8);}}>{t(window==='day'?'24 hours':'7 days')}</button>)}</div>
   {!chart.available?<p role="status">{t('No verified chart for this range')}</p>:<>
   <FloorHistory chart={chart} language={language} label={language==='es'?'Precios de venta observados en OpenSea':'Observed asking prices on OpenSea'}/>
   <small>{date(chart.points[0].observedAt)} – {date(chart.points.at(-1)!.observedAt)} · OpenSea</small>
   {currency==='USD'&&chart.unit==='ETH'&&<small>{language==='es'?'No hay suficientes conversiones históricas a USD. Se muestra ETH.':'Not enough historical USD conversions. Showing ETH.'}</small>}
   <details className="premium-history-table"><summary>{t('See recorded prices')}</summary><table><thead><tr><th scope="col">{t('Observation')}</th><th scope="col">{t('Recorded price')}</th></tr></thead><tbody>{[...chart.points].reverse().slice(0,shown).map(point=><tr key={point.observedAt}><td><time dateTime={new Date(point.observedAt).toISOString()}>{date(point.observedAt)}</time></td><td>{marketPrice(point.wei,point.rate,chart.unit,language).text}</td></tr>)}</tbody></table>
   {shown<chart.points.length&&<button className="button button-outline" type="button" onClick={()=>setShown(value=>value+16)}>{t('More observations')}</button>}</details>
   </>}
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
function FloorHistory({chart,label,language}:{chart:ReturnType<typeof floorChart>;label:string;language:string}){
 const {unit,points:data}=chart;
 const low=data.reduce((a,b)=>a.value<=b.value?a:b),high=data.reduce((a,b)=>a.value>=b.value?a:b);
 const first=data[0].observedAt,last=data.at(-1)!.observedAt;
 const value=(point:typeof low)=>marketPrice(point.wei,point.rate,unit,language).text;
 return <figure className="connected-history" data-no-swipe-back>
  <div className="connected-history-axis" aria-hidden="true"><span>{value(high)}</span>{high.value!==low.value&&<span>{value(low)}</span>}</div>
  <svg className="pi-chart" viewBox="0 0 360 104" role="img" aria-label={label+' · '+unit+' · '+value(low)+' – '+value(high)} preserveAspectRatio="none">
   <path d="M8 12H352M8 52H352M8 92H352" className="pi-gridlines"/>
   {data.map(p=><circle key={p.observedAt} cx={8+(p.observedAt-first)/(last-first)*344} cy={high.value===low.value?52:12+(high.value-p.value)/(high.value-low.value)*80} r="2.5">
    <title>{value(p)} · {new Date(p.observedAt).toLocaleString(language)}</title>
   </circle>)}
  </svg>
 </figure>;
}
