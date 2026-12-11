'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,ChevronRight,RefreshCw,Search,Activity} from 'lucide-react';
import {completion,rankMarkets,type Lane,type MarketRow} from '@/lib/ecosystem';
import {formatFloorEth} from '@/lib/directory-floor-label';
import type {PublicLanguage} from '@/lib/public-locales';

type Data={now:number;projects:number|null;apps:number;rows:MarketRow[];lanes:Lane[];anchor:number;
 history:{at:number;block:number}[];snapshot:number|null;covered:number|null};
export default function Intelligence({lang,data:d}:{lang:PublicLanguage;data:Data}){
 const es=lang==='es',root=es?'/es':'',t=(a:string,b:string)=>es?b:a,locale=es?'es-ES':'en-US';
 const [q,search]=useState(''),[sort,order]=useState<'floor'|'offer'|'sales'|'ratio'>('floor'),[all,expand]=useState(false),[now,setTime]=useState(d.now);
 useEffect(()=>{const tick=()=>setTime(Date.now());tick();const timer=setInterval(tick,30000);return()=>clearInterval(timer);},[]);
 const n=(x:number|null)=>x===null?'—':x.toLocaleString(locale,{maximumFractionDigits:5});
 const time=(at:number|null)=>at?new Date(at).toISOString().slice(5,16).replace('T',' ')+' UTC':'—';
 const recent=(at:number|null)=>at&&now-at<3600000&&now>=at;
 const rows=d.rows.map(r=>({...r,floor:r.floor&&r.floor.expiresAt>now?r.floor:undefined,offer:r.offer&&r.offer.expiresAt>now?r.offer:undefined,trend:d.snapshot&&now-d.snapshot<=5400000?r.trend:undefined})).filter(r=>r.floor||r.offer||r.trend);
 const ranked=rankMarkets(rows,sort,q),sales=rows.filter(r=>r.trend),bidCount=rows.filter(r=>r.offer?.kind==='offer').length;
 const h=d.history,first=h[0],last=h.at(-1),range=last&&first?last.block-first.block:0;
 const line=last&&range>0&&h.every((a,i)=>!i||a.block>=h[i-1].block)?h.map(p=>[(p.at-first.at)/(last.at-first.at)*580+10,155-140*(p.block-first.block)/range].join(',')).join(' '):'';
 const names:Record<string,string>={mints:t('NFT mints','Acuñaciones'),phases:t('Mint schedules','Calendario'),deployments:t('Contract signals','Contratos'),sales:t('Seaport sales','Ventas Seaport')};
 return <main className="intel" lang={lang}>
 <header><a href={root||'/'} className="i-logo">RMT<span>.</span></a><a href={root+'/apps'}>{t('App Center','Apps')}</a><a href={root+'/mint-radar'}>Mint Radar</a><a href={es?'/ecosystem':'/es/ecosystem'}>{es?'English':'Español'}</a></header>
 <div className="i-heading"><div><small>ROBINHOOD CHAIN　 /　 4663</small><h1>{t('Ecosystem Intelligence','Datos del ecosistema')}</h1></div>
 <button aria-label={t('Refresh data','Actualizar datos')} onClick={()=>location.reload()}><RefreshCw size={17}/>{time(d.now)}</button></div>
 <section className="i-hero">
 <div><h2><Activity size={18}/>{t('Last finalized block observed','Último bloque finalizado observado')}</h2><strong>{n(last?.block??null)}</strong>
 <p>{last?time(last.at):t('Waiting for a verified sample','Esperando una muestra verificada')}{last&&!recent(last.at)?t(' · Delayed',' · Con retraso'):''}</p>
 {line&&<p className="i-lime">+{n(range)} {t('blocks in','bloques en')} {n(Math.round((last!.at-first.at)/360000)/10)} h</p>}</div>
 {line?<div className="i-plot"><svg viewBox="0 0 600 172" role="img" aria-label={t('Finalized block height by hour','Altura de bloque finalizado por hora')}>
 <defs><linearGradient id="slope" x2="0" y2="1"><stop stopColor="#c2ff4b" stopOpacity=".38"/><stop offset="1" stopColor="#c2ff4b" stopOpacity=".01"/></linearGradient></defs>
 {[15,50,85,120,155].map(y=><path key={y} d={'M10 '+y+'H590'} stroke="#394633" strokeDasharray="4 5"/>)}
 <polygon points={'10,168 '+line+' 590,168'} fill="url(#slope)"/><polyline points={line} fill="none" stroke="#c6ff42" strokeWidth="3.5"/><circle cx="590" cy="15" r="7" fill="#c6ff42"/></svg>
 <p><span>{time(first.at)}</span><span>{time(last!.at)}</span></p></div>:<p>{t('The chart needs two distinct hourly samples.','El gráfico requiere dos muestras horarias distintas.')}</p>}
 </section>
 <nav>{[[root||'/',d.projects,t('Projects','Proyectos')],[root+'/apps',d.apps,'Apps'],['#markets',rows.filter(r=>r.floor).length||null,t('Floors','Mínimos')],['#markets',bidCount||null,t('Top offers','Ofertas')]].map(([href,count,label])=><a href={String(href)} key={label}><span>{label}</span><b>{n(count as number|null)}</b><ArrowUpRight size={16}/></a>)}</nav>
 <section id="markets"><h2>{t('Collection markets','Mercado de colecciones')}</h2>
 <p>{t('OpenSea · Floors in ETH and collection offers in WETH. Select a collection for details.','OpenSea · Mínimos en ETH y ofertas en WETH. Selecciona una colección para ver los detalles.')}</p>
 <div className="i-controls"><label><Search size={18}/><input type="search" value={q} onChange={e=>search(e.target.value)} aria-label={t('Search collections','Buscar colecciones')} placeholder={t('Search','Buscar')}/></label>
 <select aria-label={t('Sort by','Ordenar por')} value={sort} onChange={e=>order(e.target.value as typeof sort)}>
 <option value="floor">{t('Lowest floor','Menor mínimo')}</option><option value="offer">{t('Highest offer','Mayor oferta')}</option><option value="ratio">{t('Offer / floor','Oferta / mínimo')}</option><option value="sales">{t('24h sales','Ventas 24 h')}</option></select></div>
 {ranked.length?<><div className="i-row i-head"><span>{t('Collection','Colección')}</span><span>{t('Floor','Mínimo')}</span><span>{t('Top offer','Oferta')}</span><span>{t('Ratio','Relación')}</span></div>
 {ranked.slice(0,all?undefined:6).map(r=>{
 const wei=r.offer?.kind==='offer'?r.offer.wei:null,ratio=r.floor&&wei?Math.round(100*Number(wei)/Number(r.floor.wei)):null;
 return <a key={r.id} href={root+'/projects/'+encodeURIComponent(r.slug)} className="i-row">
 <div><img alt="" width="44" height="44" loading="lazy" src={r.cover}/><div>{r.name}{r.trend&&<small>{r.trend.sales} {t('sales · 24h','ventas · 24 h')}</small>}</div></div>
 <span>{r.floor?formatFloorEth(r.floor.wei,locale):'—'}<small>{r.floor?time(r.floor.observedAt).slice(6,11):''}</small></span>
 <span>{wei?formatFloorEth(wei,locale):r.offer?.kind==='none'?t('None','Sin oferta'):'—'}<small>{r.offer?time(r.offer.observedAt).slice(6,11):''}</small></span>
 <span>{ratio===null?'—':ratio+'%'}{ratio!==null&&<i style={{width:Math.min(100,ratio)+'%'}}/>}</span></a>})}
 {ranked.length>6&&<button className="i-more" onClick={()=>expand(!all)}>{all?t('Show fewer','Ver menos'):t('Show all','Ver todas')+' ('+ranked.length+')'}</button>}</>:<p>{q?t('No matching collections.','Sin resultados.'):t('No current quotes available.','No hay cotizaciones vigentes.')}</p>}
 <p>{t('Times in UTC. Ratio compares the top offer to the floor. A dash means unavailable.','Horas en UTC. La relación compara la oferta con el mínimo. Un guion indica que falta el dato.')}</p>
 </section>
 <section><h2>{t('Sales momentum','Actividad de ventas')}</h2>
 <p>{t('OpenSea · Last 24 hours versus the previous 24. Only collections meeting RMT’s sales and buyer diversity checks appear.','OpenSea · Últimas 24 horas frente a las 24 anteriores. Solo se incluyen colecciones con ventas suficientes y diversidad de compradores.')}</p>
 {sales.map(r=>{const a=r.trend!;return <a key={r.id} className="i-sale" href={root+'/projects/'+encodeURIComponent(r.slug)}><b>{r.name}</b><span>{a.priorSales} → {a.sales} {t('sales','ventas')}</span><span>{n(a.priorVolumeEth)} → {n(a.volumeEth)} ETH</span><ChevronRight size={18}/></a>})}
 <p>{sales.length?time(d.snapshot)+' · '+d.covered+t(' feeds checked',' fuentes revisadas'):t('No qualifying comparison available.','No hay comparaciones disponibles.')}</p></section>
 <section><h2>{t('Index coverage','Cobertura del índice')}</h2><p>{t('From block','Desde el bloque')} {n(d.anchor+1)}. {t('Each feed has its own checkpoint. Historical totals remain incomplete while indexing.','Cada fuente tiene su propio avance. Los totales históricos están incompletos durante la indexación.')}</p>
 <div className="i-lanes">{d.lanes.map(l=>{const pc=completion(l,d.anchor),late=!recent(l.at)||['unavailable','stale','unverified'].includes(l.state);
 return <article key={l.id}><h3>{names[l.id]}<span>{late?t('Delayed','Con retraso'):pc===null?'—':n(pc)+'%'}</span></h3>
 {pc!==null&&<progress value={pc} max={100} aria-label={names[l.id]}/>}
 <p>{t('Through','Hasta')} {n(l.through)} · {n(l.remaining)} {t('left','pendientes')}</p><small>{time(l.at)}</small></article>})}</div>
 <p>{t('Finalized RPC observations · Contract creation signals are sampled. Sales cover tracked single-item Seaport orders.','Datos RPC finalizados · Las señales de creación se muestrean. Las ventas cubren órdenes individuales de Seaport en seguimiento.')}</p></section>
 <section><h2>{t('Explore more data','Explora más datos')}</h2>
 {['defillama','growthepie','geckoterminal','blockscout'].map((id,i)=><a className="i-source" key={id} href={root+'/apps/'+id}>{['DeFiLlama','growthepie','GeckoTerminal','Blockscout'][i]}<span>{[t('Protocol TVL','TVL por protocolo'),t('Network usage','Uso de red'),t('Pool liquidity','Liquidez'),t('Transactions','Transacciones')][i]}</span><ChevronRight size={16}/></a>)}</section>
 </main>;
}
