'use client';
import {Connections,QuickFind,illuminate} from './QuickFind';
import {flushSync} from 'react-dom';
import {useEffect,useState,useRef,useMemo,type ReactNode} from 'react';
import {Bell,BellRing,Bookmark,Check,Gamepad2,Layers,Search,Compass,Palette,ChevronLeft,ChevronRight,ScanLine,Globe,Copy,RefreshCw,Activity,Plus,ExternalLink,Image as ImageIcon} from 'lucide-react';
import type {Project} from '@/lib/catalog';
import type {WindowData} from '@/lib/server/nft-window';
import {newCollections,destinations,imageFor,pinned,rankNfts,game,target,visible,validWindow,type RadarData} from '@/lib/nft-discovery';
import {signInHref} from '@/lib/account-navigation';
import {listApps} from '@/lib/app-center';
import {MarketCurrencyControl} from './MarketCurrency';
import {projectCopy} from '@/lib/spanish-project-copy';
import {ArrowLeftRight,ChartNoAxesCombined} from 'lucide-react';
import DiscoveryQuote from './DiscoveryQuote';
import CompareCollections from './CompareCollections';
import Scout from './Scout';
import Highlights from './Highlights';
import {comparePair,recommendations,tileArt,type AgendaItem} from '@/lib/discovery-highlights';
import {grouped} from '@/lib/discovery-pulse';
import {discoveryIcon} from '@/lib/discovery-icons';
import {useDirectoryFloors} from './use-directory-floors';
import './explore-rmt.css';
import {Stage,Tour,useMotion} from './DiscoveryStage';
import {Pages} from './ExplorePages';
import {lineup} from '@/lib/discovery-paths';
import {ExploreChain} from './Briefing';
import {DiscoveryDesk,useLab} from './DiscoveryDesk';

import type {Live} from './useSources';
import {Pulse,PulseKey,usePulse,initialRole} from './Pulse';
import {Collection} from './Collection';
import {fresh as timely,type Role} from '../lib/discovery-pulse';
const roleShelf=(r:Role)=>r==='player'?'games':['defi','builder','tokens'].includes(r)?'apps':'nft';
export type Props={events?:AgendaItem[];recent?:Project[];onViewed?:(id?:string)=>void;floors:ReturnType<typeof useDirectoryFloors>;live:Live;es:boolean;projects:Project[];saved:string[];toggle:(p:Project)=>void;canSave:boolean;admin?:boolean;tools?:ReactNode;checks?:Record<string,number>;initial?:{radar:RadarData;window:WindowData}};
import {Alerts,AlertKey,useTracking} from './Alerts';
type Screen='scout'|'compare'|'alerts'|'pulse'|'home'|'nft'|'games'|'apps'|'saved'|'build'|'radar'|'control';
const stamp=(n:number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
const clip=(s:string)=>s.slice(0,8)+'…'+s.slice(-6);
const scan='https://robinhoodchain.blockscout.com/';
function Art({src,alt=''}:{src?:string;alt?:string}){
 const [bad,fail]=useState('');
 return src&&bad!==src?<img alt={alt} src={src} onLoad={e=>illuminate(e.currentTarget)} referrerPolicy="no-referrer" loading="lazy" onError={()=>fail(src)}/>:<span className="ex-missing"><ImageIcon size={24}/>{alt}</span>;
}
async function read<T,>(path:string,signal:AbortSignal):Promise<T>{
 const r=await fetch('/api/'+path,{signal,cache:'no-store'});
 if(!r.ok){
  if(r.status===503&&(await r.json<{reason?:string}>().catch(()=>null))?.reason==='rate-limited')throw Error('limited');
  throw Error();
 }
 return await r.json() as T;
}
export default function ExploreRmt({events=[],recent=[],onViewed,floors,live,es,projects,saved,toggle,canSave,admin=false,initial,checks={},tools}:Props){
 const t=(a:string,b:string)=>es?b:a;
 const base=es?'/es':'';
 const [page,go]=useState<Screen>('home'),[id,select]=useState(''),[query,search]=useState('');
 const [area,choose]=useState('chain'),[pageIndex,turn]=useState(0);
 const [shelf,showShelf]=useState('projects');
 const [part,focus]=useState('about');
 const motion=useMotion(),lab=useLab(admin,saved);
 const [personal,choosePersonal]=useState(false);
 const [comparison,pair]=useState<string[]>([]);
 const rail=useRef<HTMLDivElement>(null);
 const [hero,setHero]=useState(0),[feed,setFeed]=useState(()=>roleShelf(initialRole()) as string);
 const [destination,showDestination]=useState('');
 const [guide,resume]=useState(false);
 const [now,tick]=useState(0),[w,windowData]=useState<WindowData|null>(initial?.window??null),[intel,radar]=useState<RadarData|null>(initial?.radar??null);
 const [limited,setLimited]=useState(false);
 const [busy,loading]=useState(true),[reload,refresh]=useState(0),[old,delayed]=useState(!!initial),[notice,report]=useState('');
 const [filter,mode]=useState('all'),[newest,sort]=useState(false);
 const {floorFor,offerFor,quotes}=floors;
 const root='rmt-explore';
 useEffect(()=>{
  let controller:AbortController|undefined;
  const run=async()=>{
   if(document.hidden)return;
   tick(Date.now());
   controller?.abort();const c=new AbortController();controller=c;
   loading(true);
   const timeout=setTimeout(()=>c.abort(),22000);
   // A slow Radar response must not hold back the activity ranking or vice versa.
   const [a,b]=await Promise.all([
    read<WindowData>('discovery/nft-window',c.signal).then(data=>{
     if(controller===c)setLimited(false);
     return data;
    }).catch(error=>{if(controller===c)setLimited(error instanceof Error&&error.message==='limited');return null}).then(value=>{
     const valid=validWindow(value,Date.now());
     if(controller===c){windowData(valid?value:null);tick(Date.now())}
     return valid;
    }),
    read<RadarData>('mint-radar/intelligence',c.signal).catch(()=>null).then(value=>{
     const valid=value?.status==='ok'&&Array.isArray(value.timeline)&&Array.isArray(value.data);
     if(controller===c){radar(valid?value:null);tick(Date.now())}
     return valid&&value.collector?.state==='observed'&&timely(value.collector.at,Date.now());
    }),
   ]);
   clearTimeout(timeout);
   if(controller!==c)return;
   delayed(!a||!b);
   tick(Date.now());loading(false);
  };
  tick(Date.now());void run();
  document.addEventListener('visibilitychange',run);
  const minute=setInterval(()=>tick(Date.now()),30000),timer=setInterval(run,300000);
  return()=>{document.removeEventListener('visibilitychange',run);controller?.abort();controller=undefined;clearInterval(timer);clearInterval(minute);};
 },[reload]);
 const all=useMemo(()=>visible(projects),[projects]);
 const fresh=validWindow(w,now);
 const list=rankNfts(all,w,now);
 const radarOk=intel?.collector?.state==='observed'&&timely(intel.collector.at,Math.max(now,Date.now()));
 const picks=newCollections(radarOk?intel:null,w,now);
 const key='rmt.radar.watch.4663';
 const [watch,track]=useState<string[]>([]),[storageError,warn]=useState(false);
 const tracker=useTracking({live,at:live.at.catalog,now:Math.max(Date.now(),live.now),window:w,quotes});
 const pulse=usePulse(live,radarOk?intel?.timeline:undefined,saved,watch);
 useEffect(()=>{
  try{const entries=JSON.parse(localStorage.getItem(key)??'[]');
   if(Array.isArray(entries))track(entries.filter(c=>typeof c==='string'&&/^0x[a-f0-9]{40}$/.test(c)));
  }catch{warn(true)}
 },[]);
 function follow(contract:string,name:string){
  const on=watch.includes(contract);
  return <button className="ex-save" aria-label={(on?t('Unfollow ','Dejar de seguir '):t('Follow ','Seguir '))+name} aria-pressed={on} onClick={()=>{
   const next=on?watch.filter(v=>v!==contract):[contract,...watch];
   try{localStorage.setItem(key,JSON.stringify(next));track(next);warn(false)}catch{warn(true)}
  }}>{on?<Check size={18}/>:<Bookmark size={18}/>}</button>;
 }
 const active=list.filter(v=>v.r);
 const playable=all.flatMap(p=>destinations(p).filter(l=>game(l.type)).map(l=>({p,l})));
 const entries=all.flatMap(p=>destinations(p).filter(l=>!game(l.type)&&/tool|wallet|gallery|studio|software|experience|application|app directory|guide/i.test(l.type??'')).map(l=>({p,l})));
 const selected=all.find(p=>p.id===id);
 useEffect(()=>{
  onViewed?.(selected?.id);
  return ()=>onViewed?.(undefined);
 },[selected?.id,onViewed]);
 const recentIds=recent.map(p=>p.id);
 const current=picks.find(p=>p.projectId===id);
 const tabs=[['home',Compass,t('Discover','Inicio')],['nft',Layers,'NFTs'],['games',Gamepad2,t('Games','Juegos')],['apps',ScanLine,t('Explore','Explorar')],['saved',Bookmark,t('Saved','Guardado')],['build',Palette,t('Create','Crear')]] as const;
 function top(){requestAnimationFrame(()=>{const el=document.getElementById(root);if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});});}
 function jump(to:Screen,project='',link='',section=link?'use':'about'){
  showDestination(link);if(to==='alerts')focus(section);
  if(to==='control'&&!admin)return;
  if(project){if(all.some(p=>p.id===project))lab.visit(project);focus(section);}
  if(!project&&to!==page){turn(0);search('');mode('all');choose('chain');}
  history.pushState({rmt:true,page:to,id:project,link,section},'',location.pathname+'#explore/'+to+(project?'/'+encodeURIComponent(project):''));
  go(to);select(project);report('');top();
 }
 useEffect(()=>{

  const restore=()=>{const [route,params]=location.hash.replace(/^#explore\//,'').split('?');
   const [to,project]=route.split('/');
   if(to==='compare'&&!project){pair(new URLSearchParams(params).getAll('id').slice(0,2));}
   if((to!=='control'||admin)&&['home','scout','compare','nft','games','apps','saved','build','radar','control','pulse','alerts'].includes(to)){go(to as Screen);select(project??'');}else if(/^0x[a-f0-9]{40}$/i.test(to)||to==='briefing'){go('apps');select('');}else{go('home');select(''); }const link=history.state?.link||'';showDestination(link);focus(history.state?.section||'about');report('');};
  const showAdmin=()=>jump('control');
  window.addEventListener('rmt-open-desk',showAdmin);
  restore();window.addEventListener('popstate',restore);window.addEventListener('rmt-home',restore);return()=>{window.removeEventListener('rmt-home',restore);window.removeEventListener('popstate',restore);window.removeEventListener('rmt-open-desk',showAdmin)};
 },[admin,page]);
 function expand(p:Project,button:HTMLElement){
  const art=button.querySelector<HTMLElement>('.ex-art');
  if(!art||motion.off||!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){jump(page,p.id);return}
  art.style.viewTransitionName='artwork';
  const tx=document.startViewTransition(()=>{
   flushSync(()=>jump(page,p.id));
   const cover=document.querySelector<HTMLElement>('.ex-cover');
   if(cover)cover.style.viewTransitionName='artwork';
  });
  tx.finished.finally(()=>{art.style.viewTransitionName='';document.querySelector<HTMLElement>('.ex-cover')?.style.removeProperty('view-transition-name')});
 }
 const back=()=>history.state?.rmt?history.back():jump(!id&&(page==='radar'||page==='compare')?'nft':page);
 const path=(s:string)=>base+s;
 const heading=(title:string,to?:Screen)=><div className="ex-heading"><h2>{title}</h2>{to&&<button onClick={()=>{if(to==='apps'){choose('chain');turn(0);search('')}jump(to)}}>{t('See all','Ver todo')}<ChevronRight size={16}/></button>}</div>;
 const save=(p:Project)=>{const on=saved.includes(p.id);return <button className="ex-save" aria-label={(on?t('Unsave ','Quitar '):t('Save ','Guardar '))+p.name} aria-pressed={on} disabled={!canSave} onClick={()=>{toggle(p);if(!on)pulse.chime();}}>{on?<Check size={19}/>:<Bookmark size={18}/>}</button>};
 const q=query.trim().toLowerCase();
 const matches=(p:Project)=>[p.name,p.tagline,p.slug,...destinations(p).map(l=>l.label)].some(v=>v.toLowerCase().includes(q))||pinned.get(p.id)?.contract===q;
 const box=(label:string)=><label className="ex-search"><Search size={18}/><input type="search" value={query} placeholder={label} aria-label={label} onChange={e=>{search(e.target.value);turn(0)}} autoCapitalize="none"/></label>;
 function price(p:Project,fallback?:ReactNode){
  return <DiscoveryQuote es={es} id={p.id} now={Math.max(now,Date.now())} floors={floors} fallback={fallback}/>;
 }
 const suggestions=page==='saved'&&shelf==='more'?recommendations(all,saved,recentIds):[];
 const canCompare=list.filter(({p})=>pinned.has(p.id)).length>=2;
 function choosePair(ids:string[]){
  const params=new URLSearchParams();
  ids.forEach(id=>params.append('id',id));
  history.replaceState(history.state,'',location.pathname+'#explore/compare?'+params);
  pair(ids);
 }
 function compare(id?:string){
  const ids=list.filter(({p})=>pinned.has(p.id)).map(({p})=>p.id);
  jump('compare');
  choosePair(comparePair(ids,id?[id,...comparison]:comparison,saved));
 }
 function card(p:Project){
  const row=active.find(v=>v.p.id===p.id)?.r,gameCount=playable.filter(v=>v.p.id===p.id).length;
  return <article className="ex-card" key={p.id}>
   <button onClick={e=>expand(p,e.currentTarget)}><span className="ex-art"><Art src={tileArt(p)}/>{row&&<span className="ex-count"><Activity size={14}/>{row.transactions} tx</span>}</span>
   <strong>{p.name}</strong>{price(p,<small>{gameCount?gameCount===1?t('1 game link','1 enlace de juego'):gameCount+t(' game links',' enlaces de juegos'):p.listedAt&&newest?t('Listed ','En RMT ')+p.listedAt.slice(0,10):projectCopy(p,'tagline',es?'es':'en')}</small>)}</button>{save(p)}</article>;
 }
 function action({p,l}:typeof playable[number]){
  const checked=checks[l.url];
  return <article key={p.id+l.url} className="ex-action">
   <button onClick={()=>jump(page,p.id,l.url)}><span className="ex-picture"><Art src={imageFor(p,l.url)}/></span>
   <strong>{l.label}</strong><small>{p.name} · {l.type}</small></button>
   <a href={l.url} target="_blank" rel="noopener noreferrer" aria-label={l.label+' · '+target(l.url)?.hostname} title={checked?stamp(checked):undefined}>{target(l.url)?.hostname}<ExternalLink size={14}/></a>
  </article>;
 }
 function findCard(d:typeof picks[number]){
  return <article key={d.projectId} className="ex-card"><button onClick={()=>jump(page,d.projectId)}><span className="ex-art"><Art src={d.image}/>{d.recent&&<span className="ex-count"><Activity size={14}/>{d.recent.transactions} tx</span>}</span><strong>{d.name}</strong>
  <small>{d.minted?t('Mint observed','Acuñación detectada'):t('Found','Detectado')} · {stamp(d.at).slice(5,10)}</small></button>{follow(d.contract,d.name)}</article>;
 }
 const collectionOrder=newest?[...list].sort((a,b)=>(Date.parse(b.p.listedAt??'')||0)-(Date.parse(a.p.listedAt??'')||0)):list;
 const showNft=collectionOrder.filter(({p})=>matches(p)&&(!newest||!!p.listedAt&&Date.parse(p.listedAt)<=now));
 const games=playable.filter(({p,l})=>(!q||p.name.toLowerCase().includes(q)||l.label.toLowerCase().includes(q))&&(filter==='all'||(filter==='access'?/wallet|holders/i.test(l.type??''):!/wallet|holders/i.test(l.type??''))));
 const heroes=lineup(all,admin?lab.ids:[]);
 const slice=(nodes:ReactNode[],style:'grid'|'wide'|'tiles'='grid')=>nodes.length===0?<p>{t('No results','Sin resultados')}</p>:<Pages value={pageIndex} change={turn} es={es} kind={style} className={style==='tiles'?'ex-dests':style==='wide'?'ex-grid ex-wide':'ex-grid'}>{nodes}</Pages>;
 const note=<details className="ex-window"><summary><Activity size={16}/>{fresh?t('4,096 finalized blocks','4096 bloques finalizados')+' · '+stamp(w.at).slice(11):busy?t('Checking activity…','Consultando actividad…'):limited?t('Activity rate limited','Límite de consultas'):t('Activity unavailable','Actividad no disponible')}</summary>
 <p>{fresh?stamp(w.start)+' – '+stamp(w.at)+' · '+w.from+'–'+w.through+'. ':''}{t('Activity counts distinct transactions with ERC-721 transfer events. Reviewed collections and Radar candidates have separate lists. Ties use recipient count, then latest block. Mints count, burns and self-transfers do not. This measures activity, not sales or unique people. Robinhood and Pinax must agree.','Transacciones distintas con eventos ERC-721. Listas separadas de colecciones revisadas y candidatos. Desempate por destinatarios y bloque. Incluye acuñaciones y excluye quemas y autoenvíos. No mide ventas ni personas. Robinhood y Pinax deben coincidir.')}</p>
 <p>{t('Last floor shows a past OpenSea price from the last 24 hours. Bids and current floors expire separately.','Último mínimo muestra un precio anterior de OpenSea de las últimas 24 horas. Las ofertas y los mínimos vigentes caducan por separado.')}</p></details>;
 const row=selected?active.find(v=>v.p.id===selected.id)?.r:current?.recent;
 const pin=selected?pinned.get(selected.id):null;
 const address=pin?.contract??current?.contract;
 const features=selected?destinations(selected).sort((a,b)=>Number(b.url===destination)-Number(a.url===destination)):[];
 const limitNote=t('Network rate limit. Activity checks resume automatically.','Límite de la red. Las consultas se reanudan automáticamente.');
 const backBtn=<button className="ex-back" onClick={back}><ChevronLeft size={17}/>{t('Back','Volver')}</button>;
 const radarNote=<p>{t('Detected by RMT in the past seven days and matched to OpenSea by contract. Detection time can trail launch. Candidates await review. Recent transactions come first, followed by observed mints and detection date.','Detectados por RMT en siete días y vinculados a OpenSea por contrato. La detección puede ser posterior al lanzamiento. Pendientes de revisión. Orden por transacciones recientes, acuñaciones y fecha de detección.')}</p>;
 const external=(href:string,label:string)=><a className="ex-link" href={href} target="_blank" rel="noopener noreferrer">{label}<ExternalLink size={15}/></a>;
 return <section className="ex" data-still={motion.off} data-view={page} data-focus={!!id} id={root} lang={es?'es':'en'}>
 <AlertKey es={es} count={tracker.unread} open={()=>jump('alerts')}/>
 <PulseKey state={pulse} es={es} open={()=>jump('pulse')}/>
 <nav aria-label={t('Discovery','Descubrimiento')}>{tabs.map(([to,Icon,label])=><button key={to} aria-current={to===page&&!id?'page':undefined} onClick={()=>jump(to)}><Icon size={19}/>{label}</button>)}</nav>
 <div className="ex-body">
 {admin&&lab.variant&&page!=='control'&&<div className="ex-trial">{lab.variant==='plain'?t('Testing free browse','Prueba libre'):t('Testing tour','Prueba con guía')}<button onClick={()=>jump('control')}>{t('View test','Ver prueba')}</button></div>}
 {storageError&&<p role="alert">{t('Check browser storage to follow collections.','Revisa el almacenamiento del navegador para seguir colecciones.')}</p>}
 {old&&!busy&&(['nft','radar','saved'].includes(page)||page==='compare'&&!fresh||!!id&&part==='proof')&&<div role="status" className="ex-status">{limited?limitNote:t('Some feeds are delayed. Check observation times.','Hay datos con retraso. Revisa las horas.')}<button onClick={()=>refresh(reload+1)}><RefreshCw size={15}/>{t('Retry','Reintentar')}</button></div>}
 {((page==='home'&&!id)||page==='scout')&&<Scout full={page==='scout'} selected={id} projects={all} intel={intel} live={live} es={es} now={live.now}
  show={key=>jump('scout',key)} home={()=>jump('home')} loading={busy} refresh={reload} retry={()=>{live.refresh();refresh(v=>v+1)}}/>}
 {page==='scout'?null:page==='alerts'?<Alerts key={part} tracker={tracker} picks={picks} es={es} saved={[...saved,...watch]} initial={part.startsWith('track-')?part.slice(6):''} open={target=>jump('saved',target)} back={()=>history.state?.rmt?history.back():jump('home')} refresh={()=>{live.refresh();refresh(v=>v+1)}} busy={busy||live.busy}/>:page==='pulse'&&!id?<Pulse picks={picks} live={live} state={pulse} es={es} pick={r=>{pulse.personalize(r);setFeed(roleShelf(r))}} open={id=>jump('pulse',id)} matches={[...saved,...watch]} refresh={()=>{live.refresh();refresh(v=>v+1)}} back={()=>history.state?.rmt?history.back():jump('home')} shortcut={()=>{
   const r=pulse.role;
   jump(r==='player'?'games':r==='collector'?'nft':r==='builder'?'build':'apps');
   if(r==='defi'||r==='tokens')history.replaceState({...history.state,chainView:{query:'',category:r==='defi'?'defi':'launch',details:'',tab:false,page:0}},'');
 }}/>:admin&&page==='control'?<DiscoveryDesk live={live} radarAt={radarOk?intel?.collector?.at:undefined} review={()=>jump('radar')} es={es} projects={all} lab={lab} saved={saved} reload={()=>{live.refresh();refresh(reload+1)}} busy={busy||live.busy} metrics={{ranked:fresh?active.length:null,through:fresh?w.through:null,at:fresh?w.at:null,candidates:radarOk?picks.length:null,prices:all.filter(p=>floorFor(p.id)?.stale===false).length||null,bids:all.filter(p=>offerFor(p.id).observation?.kind==='offer').length||null,limited}} open={(p)=>jump('home',p.id)} exit={()=>jump('home')}/>:id?<>{backBtn}{selected||current?<div className="ex-detail" key={id}>
 <div className="ex-cover"><Art src={selected?imageFor(selected,destination):current?.image}/></div>
 <div className="ex-heading"><h2>{selected?.name??current?.name}</h2><button className="al-start" aria-label={t('Track project','Seguir proyecto')} onClick={()=>jump('alerts','','','track-'+id)}>{tracker.rules.some(r=>r.id===id)?<><BellRing size={16}/>{t('Tracking','Siguiendo')}</>:<><Bell size={16}/>{t('Track','Seguir')}</>}</button>{selected&&save(selected)}{current&&follow(current.contract,current.name)}</div>
 {selected&&<div className="ex-switch ex-part">{[['about',t('Overview','Resumen')],...(pin?[['stats',t('Stats','Datos')]]:[]),['use',t('Links','Enlaces')],...(address?[['proof',t('Contract','Contrato')]]:[]),['more',t('Related','Afines')]].map(([k,n])=><button key={k} aria-pressed={part===k} onClick={()=>{focus(k);history.replaceState({...history.state,section:k},'')}}>{n}</button>)}</div>}
 {part==='stats'&&selected&&pin&&<Collection key={selected.id} p={selected} live={live} es={es} offer={offerFor(selected.id).observation??undefined}/>}
 {part==='about'&&selected&&features.some(l=>game(l.type))&&<div className="ex-quick">{features.filter(l=>game(l.type)).map(l=><a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer"><Gamepad2 size={21}/><span><b>{l.label}</b><small>{l.type} · {target(l.url)?.hostname}</small></span><ExternalLink size={16}/></a>)}</div>}
 {current&&<p>{t('Unreviewed discovery','Detección sin revisar')} · {stamp(current.at)}<br/>OpenSea · {stamp(current.checkedAt)}</p>}
 {current&&<small>{t('Follow on this browser to find it in Saved.','Síguelo en este navegador para verlo en Guardado.')}</small>}
 {part==='about'&&selected&&<><p>{projectCopy(selected,'description',es?'es':'en')}</p>{price(selected,pin&&<small>{t('No current OpenSea quote.','Sin cotización vigente de OpenSea.')}</small>)}
 {pin&&canCompare&&<div className="compare-heading"><button className="compare-start" onClick={()=>compare(selected.id)}><ArrowLeftRight size={16}/>{t('Compare NFTs','Comparar NFT')}</button><MarketCurrencyControl/></div>}
 <div className="ex-links">{external(path('/projects/'+selected.slug),t('Full project profile','Perfil completo'))}{!selected.claimed&&external(path('/#claim/'+selected.slug),t('Claim project','Reclamar proyecto'))}</div></>}
 {(!selected||part==='proof')&&row&&<><div className="ex-metrics">{[[row.transactions,'Tx'],[row.mints,t('Mints','Acuñaciones')],[row.transfers,t('Transfers','Envíos')],[row.recipients,t('Recipients','Destinatarios')]].map(([n,label])=><div key={label}><b>{n}</b><small>{label}</small></div>)}</div>{note}
 {external(scan+'tx/'+row.tx,t('Inspect transaction','Ver transacción')+' · '+row.last)}</>}
 {(!selected||part==='proof')&&address&&<><div className="ex-address"><code>{address}</code><button aria-label={t('Copy address','Copiar dirección')} onClick={async()=>{try{await navigator.clipboard.writeText(address);report(t('Copied','Copiado'));}catch{report(t('Select the address to copy','Selecciona la dirección para copiar'));}}}><Copy size={17}/></button></div>
 <small role="status">{notice}</small><div className="ex-links">{external(scan+'address/'+address,'Blockscout')}{external(current?.marketplace??'https://opensea.io/collection/'+pin?.slug,'OpenSea')}</div></>}
 {current&&<><button className="ex-link" onClick={()=>jump('scout','chain-4663-'+current.contract.slice(2))}>{t('View Scout history','Historial en Scout')}</button>{radarNote}{external(path('/mint-radar'),t('Check Mint Radar','Ver Mint Radar'))}</>}
 {part==='use'&&selected&&<>{heading(t('What you can do','Qué puedes hacer'))}
 <Pages es={es} kind="tiles" className="ex-dests">{[...features,...(!features.some(l=>l.url===selected.launchUrl)&&target(selected.launchUrl)?[{label:selected.launchLabel,url:selected.launchUrl,type:''}]:[])].filter(l=>!pin||l.url!=='https://opensea.io/collection/'+pin.slug).map(l=><a className={destination===l.url?'xf-chosen':''} key={l.url+l.label} href={l.url} target="_blank" rel="noopener noreferrer"><Art src={imageFor(selected,l.url)}/><span><b>{l.label}</b><small>{l.type} · {target(l.url)?.hostname}</small>{checks[l.url]&&<small>{t('Page reached','Página consultada')} · {stamp(checks[l.url])}</small>}</span><ExternalLink size={15}/></a>)}</Pages></>}
 {selected&&part==='more'&&<Connections es={es} projects={all} selected={selected} open={p=>jump(page,p.id)}/>}
 {!selected&&<>{heading(t('Keep exploring','Sigue explorando'))}<div className="ex-rail">{all.filter(p=>p!==selected).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,6).map(card)}</div></>}</div>:<p>{busy?t('Checking…','Consultando…'):t('This entry is outside the current results.','La entrada no figura en los resultados actuales.')}</p>}</>:<>
 {page==='home'&&<>
 <div className="xf-layout">
 <Stage key={heroes.map(p=>p.id).join()} i={hero} set={setHero} items={heroes} es={es} motion={motion} open={p=>jump('home',p.id)}/>
 <Highlights personal={personal} choose={choosePersonal} projects={all} events={events} unread={pulse.unread} count={grouped(pulse.unread).length}
   hero={heroes[hero%heroes.length]?.id} window={w} now={live.now} es={es} saved={saved} recent={recentIds}
   open={p=>jump('home',p.id)} pulse={()=>jump('pulse')}/>
 </div>
 <div className="rmt-actions">
   {canCompare&&<button onClick={()=>compare()}><ArrowLeftRight size={18}/>{t('Compare NFTs','Comparar NFT')}</button>}
   <a href={path('/mint-radar')}><ScanLine size={18}/>Mint Radar</a>
   <a href={path('/ecosystem')}><ChartNoAxesCombined size={18}/>{t('Markets','Mercados')}</a>
   <a href={path('/apps')}><Layers size={18}/>{t('App Center','Centro de apps')}</a>
 </div>
 <div className="xf-shelf">
 <div className="xf-tabs">{[['nft','NFTs'],['radar','Radar'],['games',t('Games','Juegos')],['apps',t('Tools','Útiles')]].map(([k,v])=><button key={k} aria-pressed={feed===k} onClick={()=>setFeed(k)}>{v}</button>)}
 <div className="rmt-scroll">
 {[ -1,1 ].map(n=><button key={n} aria-label={n<0?t('Previous cards','Fichas anteriores'):t('Next cards','Fichas siguientes')} onClick={()=>{const el=rail.current;if(el)el.scrollBy({left:n*el.clientWidth*.88,behavior:motion.off?'instant':'smooth'})}}>{n<0?<ChevronLeft size={20}/>:<ChevronRight size={20}/>}</button>)}
 </div>
 <button onClick={()=>{if(feed==='apps'){jump('apps');choose('tools')}else jump(feed as Screen)}}>{t('See all','Ver todo')}</button></div>
 {feed==='nft'&&<div className="compare-heading">{note}<MarketCurrencyControl/></div>}
 {feed==='radar'&&<small>{t('Detected within 7 days · Awaiting review','Últimos 7 días · Sin revisar')}</small>}
 {feed==='apps'||feed==='games'?<div ref={rail} key={feed} className="ex-rail ex-wide">{(feed==='apps'?entries:playable).map(action)}</div>:
 feed==='nft'?<div ref={rail} key={feed} className="ex-rail">{list.slice(0,10).map(({p})=>card(p))}</div>:
 picks.length?<div ref={rail} key={feed} className="ex-rail">{picks.slice(0,10).map(findCard)}</div>:<p>{busy?t('Checking Radar…','Consultando Radar…'):t('No current results available.','Sin resultados disponibles.')}</p>}
 </div>
 <div className="rmt-more">
 <QuickFind projects={all} es={es} open={r=>jump('home',r.p.id,r.link.url)}/>
 {(!admin||lab.variant!=='plain')&&<Tour projects={all} es={es} initialOpen={guide} open={id=>{resume(true);jump('home',id,'',id==='lammbs'&&pinned.has(id)?'proof':'use')}} finish={()=>jump('saved')} full={()=>jump('build')}/>}</div>
 {old&&!busy&&<div role="status" className="ex-status">{limited?limitNote:t('NFT activity or Radar is delayed.','Retraso en la actividad NFT o Radar.')}<button onClick={()=>refresh(reload+1)}><RefreshCw size={15}/>{t('Retry','Reintentar')}</button></div>}
 </>}
 {page==='compare'&&<>{backBtn}<CompareCollections es={es} now={Math.max(now,Date.now())} saved={saved} ranked={list.map(v=>v.p)}
   window={w} choices={comparison} change={choosePair} open={p=>jump('compare',p.id)} save={save} floors={floors} note={note}/></>}
 {page==='nft'&&<><div className="compare-heading">{heading(t('NFT collections','Colecciones NFT'))}<MarketCurrencyControl/></div>
 {canCompare&&<button className="compare-start" onClick={()=>compare()}><ArrowLeftRight size={17}/>{t('Compare NFTs','Comparar NFT')}</button>}{box(t('Find a collection or paste a contract','Busca una colección o contrato'))}
 <div className="ex-tabs"><button aria-pressed={!newest} onClick={()=>{sort(false);turn(0)}}>{t('Most active','Actividad')}</button><button aria-pressed={newest} onClick={()=>{sort(true);turn(0)}}>{t('Added to RMT','En RMT')}</button><button onClick={()=>jump('radar')}>Mint Radar</button></div>
 {newest?<p>{t('First listing date on RMT. Only dated listings appear.','Fecha de alta en RMT. Solo se muestran fichas con fecha.')}</p>:<>{note}<p>{t('Ranked cards show a transaction count. Other collections follow in directory order.','Las fichas clasificadas muestran transacciones. Luego se muestra el directorio.')}</p></>}
 {!!showNft.length&&slice(showNft.map(({p})=>card(p)))}{!showNft.length&&<p>{t('No reviewed match. Try Mint Radar.','Sin coincidencias revisadas. Prueba Mint Radar.')}</p>}</>}
 {page==='radar'&&<>{backBtn}{heading(t('New on Radar','Nuevos en Radar'))}{radarNote}{box(t('Search candidates','Buscar candidatos'))}
 {slice(picks.filter(d=>d.name.toLowerCase().includes(q)||d.contract===q).map(findCard))}
 {!picks.length&&<p>{t('No recent matches with artwork available.','No hay resultados recientes con imágenes.')}</p>}{external(path('/mint-radar'),t('Full Mint Radar','Mint Radar completo'))}</>}
 {page==='games'&&<>{heading(t('Community games','Juegos de la comunidad'))}{box(t('Search games or projects','Busca juegos o proyectos'))}
 <div className="ex-tabs">{[['all',t('All','Todos')],['open',t('No gate listed','Sin requisito indicado')],['access',t('Wallet or holder','Cartera o titular')]].map(([k,v])=><button key={k} aria-pressed={filter===k} onClick={()=>{mode(k);turn(0)}}>{v}</button>)}</div>
 <p>{t('Access details come from listings. A game may still ask you to sign in.','Los requisitos proceden de las fichas. Puede ser necesario iniciar sesión.')}</p>{!!games.length&&slice(games.map(action),'wide')}
 {!games.length&&<p>{t('No games match your filters.','No hay juegos con esos filtros.')}</p>}</>}
 {page==='apps'&&<>
 <div className="ex-switch">{[['chain',t('Chain','Red')],['apps','Apps'],['tools',t('Tools','Utilidades')],['all',t('Projects','Proyectos')]].map(([k,n])=><button key={k} aria-pressed={area===k} onClick={()=>{choose(k);turn(0);search('')}}>{n}</button>)}</div>
 {area==='chain'?(tools??<ExploreChain es={es}/>):<>
 {box(area==='apps'?t('Find an app','Buscar app'):area==='tools'?t('Find a tool','Buscar utilidad'):t('Search projects','Buscar proyectos'))}
 {area==='apps'?slice(listApps().filter(a=>(a.name+' '+a.subtitle[es?'es':'en']).toLowerCase().includes(q)).map(a=><a href={path('/apps/'+a.slug)} key={a.slug} target="_blank" rel="noopener noreferrer"><Art src={discoveryIcon(a.slug)}/><span><b>{a.name}</b><small>{a.subtitle[es?'es':'en']}</small></span><ExternalLink size={16}/></a>),'tiles'):
 area==='tools'?slice(entries.filter(({l,p})=>(l.label+' '+p.name).toLowerCase().includes(q)).map(action),'wide'):slice(all.filter(matches).map(card))}
 </>}</>}
 {page==='saved'&&<>
 <div className="ex-switch ex-switch-3">{[['projects',t('Projects','Proyectos')],['radar','Radar'],['more',t('For you','Para ti')]].map(([k,label])=><button key={k} aria-pressed={shelf===k} onClick={()=>{showShelf(k);turn(0)}}>{label}</button>)}</div>
 {shelf==='projects'&&<>{heading(t('Saved projects','Proyectos guardados'))}
 <p>{t('From your RMT library.','De tu biblioteca de RMT.')}</p>
 {all.some(p=>saved.includes(p.id))&&slice([...new Set([...active.map(a=>a.p),...all])].filter(p=>saved.includes(p.id)).map(card))}
 {!all.some(p=>saved.includes(p.id))&&<button className="ex-lime" onClick={()=>jump('nft')}>{t('Choose a collection','Elige una colección')}</button>}
 </>}
 {shelf==='radar'&&!watch.length&&<button className="ex-lime" onClick={()=>jump('radar')}>{t('Find collections on Radar','Buscar colecciones en Radar')}</button>}
 {shelf==='radar'&&!!watch.length&&<>{heading(t('Following on Radar','Siguiendo en Radar'))}<p>{t('Stored on this browser. Entries outside the current results keep an explorer link.','Guardado en este navegador. Fuera de los resultados se conserva el enlace al explorador.')}</p>
 {picks.some(d=>watch.includes(d.contract))&&slice(picks.filter(d=>watch.includes(d.contract)).map(findCard))}
 {watch.filter(c=>!picks.some(d=>d.contract===c)).map(c=>{
  const match=all.find(p=>pinned.get(p.id)?.contract===c);
  return <div key={c} className="ex-links">{match?<button className="ex-link" onClick={()=>jump(page,match.id)}>{match.name}</button>:external(scan+'address/'+c,clip(c)+' · Blockscout')}{follow(c,clip(c))}</div>
 })}</>}
 {shelf==='more'&&<>{heading(t('More like your picks','Más como tus favoritos'))}
 {suggestions.length?<><p>{t('Based on your saved and recently viewed projects.','Según tus proyectos guardados y vistos recientemente.')}</p>
 {slice(suggestions.map(({p})=>card(p)))}</>:<>
 <p>{t('Save or explore a project for suggestions.','Guarda o explora un proyecto para ver sugerencias.')}</p>
 <button className="ex-lime" onClick={()=>jump('home')}>{t('Discover','Descubrir')}</button></>}</>}
 <button className="ex-banner" onClick={()=>jump('apps')}>{t('Open contract search and Following','Buscar contratos y ver Siguiendo')}</button></>}
 {page==='build'&&<StudioStart es={es} base={base} projects={all}/>}
 </>}
 </div></section>;
}
function StudioStart({es,base,projects}:{es:boolean;base:string;projects:Project[]}){
 const t=(a:string,b:string)=>es?b:a;
 const [choice,set]=useState('profile'),[q,search]=useState('');
 const path=es?'/es':'',host=base.slice(0,base.length-path.length);
 const step=choice==='profile'?'/#profile':choice==='manage'?'/?studio=projects#studio':'/?studio=add#studio';
 const matches=q.trim()?projects.filter(p=>p.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0,6):[];
 return <><div className="ex-heading"><h2>{t('Creator studio','Estudio de creadores')}</h2></div>
 <div className="ex-tabs">{[['profile',t('Profile','Perfil')],['game',t('Game','Juego')],['list',t('Project','Proyecto')],['claim',t('Claim','Reclamar')],['manage',t('Manage','Gestionar')]].map(([k,label])=><button key={k} aria-pressed={choice===k} onClick={()=>set(k)}>{label}</button>)}</div>
 <div className="ex-studio">{choice==='claim'?<>
 <h3>{t('Find your listing','Busca tu ficha')}</h3><label className="ex-search"><Search size={18}/><input value={q} onChange={e=>search(e.target.value)} placeholder={t('Project name','Nombre del proyecto')} aria-label={t('Project name','Nombre del proyecto')}/></label>
 {matches.map(p=><a className="ex-link" key={p.id} href={base+(p.claimed?'/projects/':'/#claim/')+p.slug}>{p.name} · {p.claimed?t('Claimed','Reclamado'):t('Start claim','Reclamar')}</a>)}
 {!matches.length&&q&&<button onClick={()=>set('list')}>{t('No match. Submit a project','Sin coincidencias. Envía un proyecto')}</button>}</>:<>
 <h3>{choice==='profile'?t('Make your work easy to find','Muestra tu trabajo'):choice==='game'?t('List a game','Publica un juego'):choice==='manage'?t('Manage your listings','Gestiona tus fichas'):t('List your project','Publica tu proyecto')}</h3>
 <p>{choice==='profile'?t('Choose a handle, upload an avatar and banner, and add your links. Your profile stays private until you publish it.','Elige un usuario, sube tu avatar y portada y añade enlaces. Tu perfil es privado hasta que lo publiques.'):choice==='manage'?t('Update your artwork, destinations and community news in Builder Studio.','Actualiza imágenes, destinos y noticias en Builder Studio.'):choice==='game'?t('Choose Gaming in Builder Studio. Include a playable URL, artwork, supported devices and any login, wallet or holder requirements. RMT reviews submissions.','Elige Gaming en Builder Studio. Incluye URL del juego, imágenes, dispositivos y requisitos de acceso. RMT revisa los envíos.'):t('Check for an existing listing first. Submit your artwork and project link for free review.','Comprueba si ya hay una ficha. Envía tus imágenes y enlace para revisión gratuita.')}</p>
 <div className="ex-links"><a className="ex-lime" href={host+signInHref(path+step)}>{t('Register or sign in','Registro o acceso')}</a><a className="ex-link" href={base+step}>{t('Already signed in','Ya tengo sesión')}</a></div></>}
 <p>{t('Account and publishing steps open on RMT. Browsing here needs no wallet.','La cuenta y la publicación se gestionan en RMT. Puedes explorar sin cartera.')}</p></div></>;
}
