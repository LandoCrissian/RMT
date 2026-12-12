import {useEffect,useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {validFloorPoint,formatFloorEth,chartHasCoverage,type FloorPoint} from '../lib/directory-floor-label';
import {validOffer,type OfferObservation} from '../lib/directory-offer';
import {pinned} from '../lib/nft-discovery';
import {projectBriefs} from '../lib/server/briefing';
import type {Project} from '../lib/catalog';
import {fresh} from '../lib/discovery-pulse';
import type {Live} from './useSources';
import {stamp} from './Pulse';
type Details={history?:{id:string;history:FloorPoint[];activity:{title:string;publishedAt:number;updateId:string}[]};holders?:{address:string;at:number;supply:number;count:number;units:number;n:number}};
export function Collection({p,live,es,offer}:{p:Project;live:Live;es:boolean;offer?:OfferObservation}){
 const [info,load]=useState<Details>(),[loading,set]=useState(true);
 const [view,show]=useState('floors');
 const pin=pinned.get(p.id)!;
 const t=(a:string,b:string)=>es?b:a;
 const now=Math.max(Date.now(),live.now);
 useEffect(()=>{
  let current=true;
  const run=async()=>{if(document.hidden)return;
   try{
    const r=await fetch('/api/discovery/collection?id='+p.id,{cache:'no-store',signal:AbortSignal.timeout(17000)});
    if(!r.ok)throw Error();const j=await r.json() as Details;
    if(current)load(j);
   }catch{if(current)load(undefined)}finally{if(current)set(false)}
  };
  void run();const interval=setInterval(run,300000);
  return()=>{current=false;clearInterval(interval)};
 },[p.id]);
 const data=info?.history?.id===p.id?info.history:null,h=info?.holders;
 const points=(Array.isArray(data?.history)?data.history:[]).filter(v=>validFloorPoint(v,now)).sort((a,b)=>a.observedAt-b.observedAt);
 const values=points.map(q=>Number(q.wei)),min=Math.min(...values),max=Math.max(...values);
 const money=(v:string)=>formatFloorEth(v,es?'es-US':'en-US');
 const tape=live.market;
 const stats=tape?.collections?.[p.id];
 const facts=tape?projectBriefs([p],tape,now).records.find(r=>r.address===pin.contract)?.facts||[]:[];
 const waiting=loading?t('Checking…','Consultando…'):t('Unavailable','No disponible');
 const posts=(Array.isArray(data?.activity)?data.activity:[]).filter(a=>a?.updateId&&typeof a.title==='string'&&a.publishedAt<=now&&a.publishedAt>0);
 return <section className="px-data">
 <div className="px-bar">{[['floors',t('Floor','Precio')],['sales',t('Sales','Ventas')],['holders',t('Holders','Titulares')],['news',t('News','Noticias')]].map(([k,n])=><button key={k} aria-pressed={view===k} onClick={()=>show(k)}>{n}</button>)}</div>
 {view==='floors'&&<>
 <small>{t('Top bid','Mejor oferta')} · {offer&&validOffer(offer,now)?(offer.kind==='offer'?money(offer.wei)+' WETH':t('No bids observed','Sin ofertas observadas'))+' · '+stamp(offer.observedAt):t('Unavailable','No disponible')}</small>
 {chartHasCoverage(points)?<>
 <h3>{t('Floor history','Historial de precios')} · OpenSea</h3>
 <small>{t('Historical range','Rango histórico')} · {money(points[values.indexOf(min)].wei)} – {money(points[values.indexOf(max)].wei)} ETH</small>
 <svg className="px-chart" viewBox="0 0 600 106" preserveAspectRatio="none" role="img" aria-label={t('Observed floor prices in ETH','Precios históricos en ETH')}>
 {points.map((v,i)=>{
 const xy=(p:FloorPoint)=>[(p.observedAt-points[0].observedAt)/(points[points.length-1].observedAt-points[0].observedAt)*590+5, max===min?53:99-(Number(p.wei)-min)/(max-min)*91];
 const [x,y]=xy(v),[x0,y0]=xy(points[i-1]||v);
 return <g key={i}><title>{money(v.wei)} ETH · {stamp(v.observedAt)}</title>
 {!!i&&v.observedAt-points[i-1].observedAt<7200000&&<line x1={x0} y1={y0} x2={x} y2={y} stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
 <circle cx={x} cy={y} r="2.5" fill="currentColor"/></g>})}
 </svg><small>{stamp(points[0].observedAt)} – {stamp(points.at(-1)!.observedAt)}</small>
 <small>{t('Last recorded','Último registro')} · {money(points.at(-1)!.wei)} ETH · {t('Gaps indicate missing observations.','Los huecos indican datos ausentes.')}</small></>:<p>{t('Floor history','Historial')} · {waiting}</p>}</>}
 {view==='sales'&&<>{tape?<>
 <h3>{t('Finalized Seaport orders','Órdenes finalizadas de Seaport')}</h3>
 <small>{t('Blocks','Bloques')} {tape.from}–{tape.through} · {stamp(tape.asOf)}</small>
 <p className="px-warn">{tape.lagBlocks?tape.lagBlocks.toLocaleString(es?"es-US":"en-US")+t(' blocks behind. Historical results only.',' bloques de retraso. Solo historial.'):t('Current at observation.','Al día al consultar.')}</p>
 {stats&&Number.isSafeInteger(stats.sales)&&stats.sales>=facts.length&&<strong>{stats.sales} {t('indexed orders','órdenes indexadas')}</strong>}
 {facts.map(f=>{const r=tape.latest.find(v=>v.orderHash===f.order) as {amount:string;asset?:string}|undefined;
 return <a className="px-order" key={f.order} href={'https://robinhoodchain.blockscout.com/tx/'+f.tx} target="_blank" rel="noopener noreferrer">#{f.item} {r&&typeof r.amount==='string'&&/^[1-9][0-9]{0,77}$/.test(r.amount)&&['ETH','WETH'].includes(r.asset||'')&&money(r.amount)+' '+r.asset}<small>{stamp(f.at)}</small><ExternalLink size={16}/></a>})}
 <small>{t('Single-item orders only. Only transactions in the recent feed have individual links.','Solo órdenes individuales. Solo se enlazan transacciones del registro reciente.')}</small>
 </>:<p>{t('Sales feed unavailable.','Ventas no disponibles.')}</p>}</>}
 {view==='holders'&&<>{h&&h.address===pin.contract&&fresh(h.at,now,600000)?<>
 <h3>{h.count} {t('holder addresses','direcciones titulares')}</h3>
 <p>Top {h.n} · {h.units} / {h.supply} ({(100*h.units/h.supply).toFixed(1)}%)</p>
 <small>Blockscout · {stamp(h.at)} · {t('Wallets may include contracts.','Puede incluir contratos.')}</small></>:<p>{t('Holder distribution','Distribución de titulares')} · {waiting}</p>}
 <a className="ex-link" target="_blank" rel="noopener noreferrer" href={'https://robinhoodchain.blockscout.com/token/'+pin.contract+'?tab=holders'}>Blockscout <ExternalLink size={15}/></a></>}
 {view==='news'&&<>{posts.length?posts.map(a=><p key={a.updateId}>{a.title}<small>{stamp(a.publishedAt)}</small></p>):<p>{data?t('No updates in the public feed.','Sin novedades publicadas.'):waiting}</p>}
 <a className="ex-link" href={'/'+(es?'es/':'')+'projects/'+p.slug} target="_blank" rel="noopener noreferrer">{t('Full profile','Perfil completo')}<ExternalLink size={15}/></a></>}
 </section>
}
