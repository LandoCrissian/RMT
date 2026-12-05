'use client';
import {UtilityStatus,UtilityTime} from './utility-ui';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,Bookmark,ChevronDown,Clock3,LibraryBig,Search,SlidersHorizontal,Wallet,X} from 'lucide-react';
import {nextRadarOpening,radarCalendarIcs} from '../lib/mint-radar-calendar';
import {MintWalletShortcut} from './MintRadarFilters';
import {feedFilters,filterFeed,keepEnrichedCollections,groupRadarRows,mergePublicMintRows,radarDisplayStatus,radarGroups,type FeedCard,type FeedFilter,type RadarView} from '../lib/mint-radar-feed';
import {genesisHolderCheck,type HolderCheck,type WalletCheck} from '../lib/lammb-mint-wallet';
import {isPublicMintDrop,type MintFinderRow} from '../lib/public-mint-finder';
import type {RadarProfiles} from '../lib/radar-directory';
import {ethPrice} from '../lib/lammb-mint-wallet';
import {priceEth} from '../lib/lammb-mint-radar';
import {useProjectLibrary,type SessionStatus} from './use-project-library';
import type {StudioSession} from './studio-shared';
import {RadarTestnetScheduling} from './RadarTestnetScheduling';
import {RadarIntelligence,RadarProjectTimeline,useRadarIntelligence} from './RadarIntelligence';
import {RadarArtwork,RadarCollectionEvidence} from './RadarCollectionEvidence';
import {radarAddress} from '../lib/radar-intelligence';
import {signInHref} from '../lib/account-navigation';
import {RadarChainPulse} from './RadarChainPulse';
import {LammbMintWarmup} from './LammbMintCountdown';

const guest:StudioSession={authenticated:false,userId:null,displayName:null,isAdmin:false};
const valid=(w:string)=>/^0x[0-9a-f]{40}$/i.test(w)&&!/^0x0{40}$/i.test(w);
const key='rmt-radar-public-wallet-v1', savesKey='rmt-radar-saved-v1';
const ttl=120_000, pageSize=12;
export function MintRadarFeed({rows:marketRows,initial,es,incomplete,profiles={},finder=false,terms=null}:{rows:FeedCard[];initial:number;es:boolean;incomplete:boolean;profiles?:RadarProfiles;finder?:boolean;terms?:MintFinderRow[]|null}){
 const t=(en:string,sp:string)=>es?sp:en, lang=es?'es-US':'en-US';
 const [filter,setFilter]=useState<FeedFilter>('all'),[query,setQuery]=useState(''),[open,setOpen]=useState<string|null>(null);
 const [now,setNow]=useState(initial),[local,setLocal]=useState(false),[wallet,setWallet]=useState(''),[remember,setRemember]=useState(false);
 const [busy,setBusy]=useState(false),[finished,setFinished]=useState(false),[err,setErr]=useState(''),[libraryMessage,setLibraryMessage]=useState('');
 const [proofs,setProofs]=useState<Record<string,WalletCheck|HolderCheck>>({});
 const [session,setSession]=useState(guest),[sessionState,setSessionState]=useState<SessionStatus>('loading'),[sessionRev,setSessionRev]=useState(0);
 const [savedMints,setSavedMints]=useState<string[]>([]),[lane,setLane]=useState<RadarView>('all');
 const [limit,setLimit]=useState(pageSize),[personal,setPersonal]=useState(false);
 const moreFocus=useRef<string|null>(null);
 const searchRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(moreFocus.current){document.getElementById(moreFocus.current)?.focus();moreFocus.current=null;}},[limit]);
 const [health,setHealth]=useState<{coverage?:{id:'phases'|'mints'|'deployments';through:number|null;remaining:number|null;at:number|null;state:'unavailable'|'current'|'catching-up'}[];finalizedScan:{at:number;through:number;remaining:number|null}|null;sample:{at:number;reference:number;matched:number;from:number;through:number}|null}|null>(null);
 const [chainCheckedAt,setChainCheckedAt]=useState<number|null>(null);
 const [observations,setObservations]=useState(terms),[selected,setSelected]=useState('');
 const walletPanel=useRef<HTMLDetailsElement>(null),walletInput=useRef<HTMLInputElement>(null);
 const {intel,error:intelError}=useRadarIntelligence();
 const rows=useMemo(()=>keepEnrichedCollections(mergePublicMintRows(marketRows,finder?observations:null,now,profiles),intelError?[]:intel?.data??[],es),[marketRows,finder,observations,now,profiles,intel?.data,intelError,es]);
 useEffect(()=>{
  if(!finder)return;
  const end=new AbortController();let pending=false;
  async function refresh(){
   if(end.signal.aborted||pending||document.visibilityState!=='visible')return;
   pending=true;
   try{
    const response=await fetch('/api/mint-radar/public-mints',{cache:'no-store',signal:AbortSignal.any([end.signal,AbortSignal.timeout(8000)])});
    const data=response.ok?await response.json() as {status?:string;rows?:MintFinderRow[];chainCheckedAt?:number|null;discovery?:typeof health}:null;
    if(!end.signal.aborted&&data?.status==='ok'&&Array.isArray(data.rows)){
     setObservations(data.rows.filter(row=>isPublicMintDrop(row.key)));setChainCheckedAt(data.chainCheckedAt??null);setHealth(data.discovery??null);setNow(Date.now());
    }
   }catch{/* Existing observations still expire against the page clock. */}
   finally{pending=false;}
  }
  void refresh();
  const warm=window.setTimeout(refresh,4500),loop=window.setInterval(refresh,15_000);
  document.addEventListener('visibilitychange',refresh);
  return()=>{end.abort();clearTimeout(warm);clearInterval(loop);document.removeEventListener('visibilitychange',refresh);};
 },[finder]);
 const call=useRef<AbortController|null>(null);
 useEffect(()=>{setLocal(true);setNow(Date.now());const tick=setInterval(()=>setNow(Date.now()),15000);
  try{const address=localStorage.getItem(key);if(address&&valid(address)){setWallet(address);setRemember(true);}}catch{}
  try{const raw:unknown=JSON.parse(localStorage.getItem(savesKey)??'[]');if(Array.isArray(raw))setSavedMints(raw.filter(x=>typeof x==='string'&&x.length<=120).slice(0,50));}catch{}
  return()=>{clearInterval(tick);call.current?.abort();};
 },[]);
 useEffect(()=>{
  const ctrl=new AbortController();setSessionState('loading');
  fetch('/api/session',{cache:'no-store',signal:ctrl.signal}).then(async r=>{
   if(!r.ok)throw Error();const data=await r.json() as StudioSession;
   if(!ctrl.signal.aborted){setSession(data);setSessionState('ready');}
  }).catch(()=>{if(!ctrl.signal.aborted)setSessionState('error');});
  return()=>ctrl.abort();
 },[sessionRev]);
 const [followBusy,setFollowBusy]=useState(false);
 const [followList,setFollowList]=useState<{account:string;ids:string[]}|null>(null),[followError,setFollowError]=useState(false);
 const account=session.authenticated&&!session.suspended?session.userId:null;
 const followed=new Set(followList?.account===account?followList?.ids:[]);
 useEffect(()=>{
  if(!account)return;
  const ctrl=new AbortController();setFollowError(false);
  fetch('/api/following',{cache:'no-store',signal:ctrl.signal,headers:{'x-rmt-account':account}}).then(async res=>{
   if(!res.ok)throw Error();
   const data=await res.json() as {projectIds:string[]};
   if(!ctrl.signal.aborted)setFollowList({account,ids:data.projectIds});
  }).catch(()=>{if(!ctrl.signal.aborted)setFollowError(true);});
  return()=>ctrl.abort();
 },[account]);
 async function toggleFollow(projectId:string){
  if(!account||followBusy||followList?.account!==account)return;
  const unfollow=followed.has(projectId);
  setFollowBusy(true);setFollowError(false);
  try{
   const response=await fetch('/api/following/'+encodeURIComponent(projectId),{method:unfollow?'DELETE':'PUT',
    headers:{'x-rmt-account':account,'content-type':'application/json'},body:'{}'});
   if(!response.ok)throw Error();
   const data=await response.json() as {following:boolean};
   setFollowList(old=>old?.account===account?{account,ids:data.following?[...new Set([...old.ids,projectId])]:old.ids.filter(id=>id!==projectId)}:old);
  }catch{setFollowError(true);}finally{setFollowBusy(false);}
 }
 const monitoring=new Map((intel?.monitoring??[]).map(item=>[item.projectId,item.metrics]));
 const evidence=new Map((intel?.data??[]).map(item=>[radarAddress(item.projectId),item]));
 const library=useProjectLibrary(session,sessionState,()=>setSessionRev(n=>n+1));
 const filters={all:t('All','Todas'),free:t('Free','Gratis'),public:t('Public','Públicas'),gtd:'GTD',allowlist:'WL',fcfs:'FCFS',upcoming:t('Upcoming','Próximas'),wallet:t('Wallet matches','Con cupo'),holders:t('Holder phases','Fases para titulares'),lammb:t('LAMMB holders','Titulares LAMMB')};
 const phaseLabel:Record<string,string>={public:t('Public','Pública'),gtd:'GTD',allowlist:t('Allowlist','Lista de acceso'),fcfs:'FCFS',holders:t('Holder mint','Para titulares'),unknown:t('Unconfirmed','Sin confirmar'),unverified:t('Unconfirmed','Sin confirmar')};
 const statuses={announced:t('Announced','Anunciada'),upcoming:t('Scheduled','Programada'),observed:t('Open at last check','Abierta al consultar'),stale:t('Stale','Desactualizada'),exhausted:t('Sold out','Agotada'),unconfirmed:t('Unconfirmed','Sin confirmar'),closed:t('Closed','Cerrada')};
 const date=(stamp:number)=>new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short',...(local?{}:{timeZone:'UTC'})}).format(stamp)+(local?'':' UTC');
 const countdown=(stamp:number)=>{const m=Math.ceil((stamp-now)/60000);return m>=1440?Math.floor(m/1440)+' '+t('d','d')+' '+Math.floor(m%1440/60)+' h':m>=60?Math.floor(m/60)+' h '+m%60+' min':Math.max(1,m)+' min';};
 const supported=[...new Set(rows.flatMap(x=>x.walletKey?[x.walletKey]:[]))];
 const targets=finder?[...supported,genesisHolderCheck]:supported;
 const fresh=(p:WalletCheck|HolderCheck|undefined)=>p&&p.timestamp*1000<=now+15_000&&now-p.timestamp*1000<=ttl?p:undefined;
 const room=supported.filter(k=>{const p=fresh(proofs[k]);return p&&'publicStatus' in p&&p.publicStatus==='room'&&p.close*1000>now&&(p.publicRemaining??0)>0;});
 const saveKey=(row:FeedCard)=>row.contract??row.id;
 const filtered=filterFeed(rows,query,filter,room,now,lane==='calendar').filter(row=>!personal||savedMints.includes(saveKey(row))||
  Boolean(row.profile?.id&&followed.has(row.profile.id))||Boolean(row.walletKey&&room.includes(row.walletKey)));
 const savedUpcoming=lane==='saved'?filterFeed(rows,'','upcoming',[],now).filter(row=>savedMints.includes(saveKey(row))):[];
 const grouped=groupRadarRows(lane==='saved'?filtered.filter(x=>savedMints.includes(saveKey(x))):filtered,now);
 const groups=lane==='all'||lane==='saved'?radarGroups:[lane];
 const shown=groups.flatMap(group=>grouped[group]);
 const visible=new Set(shown.slice(0,limit).map(x=>x.id));
 const following=shown[limit];
 const lanes:RadarView[]=['all','active','calendar','discovered','saved'];
 const viewNames={all:t('All','Todas'),active:t('Open','Abiertas'),calendar:t('Upcoming','Próximas'),discovered:t('Discovered','Detectadas'),saved:t('Saved','Guardadas')};
 const groupLabels={active:t('Open at last check','Abiertas al consultar'),calendar:t('Coming up','Próximas'),discovered:t('Contract discoveries','Contratos detectados'),other:t('Other results','Otros resultados')};
 const coverageLabels={
  phases:t('Public mint schedules','Horarios de acuñación pública'),
  mints:t('Mint events','Eventos de acuñación'),
  deployments:t('Deployment signals and sampled direct contract creations','Señales de despliegue y muestra de creaciones directas de contratos'),
 };
 const coverage=health?.coverage?.filter(lane=>Object.hasOwn(coverageLabels,lane.id))??[];
 const scanBehind=health?.finalizedScan?.remaining!=null&&health.finalizedScan.remaining>0;
 const delayed=chainCheckedAt!==null&&now-chainCheckedAt>=25*60_000;
 const emptyMessage=filter==='lammb'?t('No confirmed LAMMB holder allocation is published.','No se ha publicado una asignación confirmada para titulares de LAMMB.'):
  filter==='wallet'?t('No fresh public-cap matches. Check a wallet below.','No hay cupos públicos verificados. Consulta una billetera abajo.'):
  query||filter!=='all'?t('No results match your search or filters.','No hay resultados para esta búsqueda o estos filtros.'):
  personal?t('Follow a project, save a mint, or check a wallet to see opportunities here.','Sigue un proyecto, guarda una acuñación o consulta una billetera para ver oportunidades aquí.'):
  lane==='saved'?t('Save a mint to find it here on this device.','Guarda una acuñación para verla aquí en este dispositivo.'):
  lane==='active'?t('No mint is confirmed open at the last check.','No se confirmó ninguna acuñación abierta en la última consulta.'):
  lane==='calendar'?t('No upcoming mints with a usable start time.','No hay próximas acuñaciones con una hora de inicio utilizable.'):
  lane==='discovered'?t('No contract-only discoveries in this snapshot.','No hay hallazgos que solo tengan contrato en esta lectura.'):
  t('No mint results are available yet.','Aún no hay resultados de acuñación.');
 function toggleMint(row:FeedCard){
  const id=saveKey(row),next=savedMints.includes(id)?savedMints.filter(k=>k!==id):[id,...savedMints].slice(0,50);
  setSavedMints(next);
  try{localStorage.setItem(savesKey,JSON.stringify(next));setLibraryMessage(next.includes(id)?t('Mint saved on this device.','Acuñación guardada en este dispositivo.'):t('Saved mint removed.','Acuñación guardada eliminada.'));}catch{setLibraryMessage(t('This browser could not keep the save.','El navegador no pudo guardar la acuñación.'));}
 }
 function downloadReminder(list:FeedCard[]){
  const event=radarCalendarIcs(list,Date.now(),es);if(!event)return;
  const url=URL.createObjectURL(new Blob([event],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=list.length>1?'rmt-saved-mints.ics':'rmt-mint.ics';link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const targetKey=targets.includes(selected)?selected:'';
 const label=(k:string)=>k===genesisHolderCheck?t('LAMMB Genesis holdings','Saldo de LAMMB Genesis'):rows.find(x=>x.walletKey===k)?.name??k;
 function openWallet(key:string){
  call.current?.abort();setBusy(false);setSelected(key);setFinished(false);setErr('');
  if(walletPanel.current)walletPanel.current.open=true;
  walletInput.current?.focus({preventScroll:true});walletPanel.current?.scrollIntoView({block:'center'});
 }
 function edit(value:string){call.current?.abort();setBusy(false);setFinished(false);setErr('');setProofs({});setWallet(value);if(remember)try{localStorage.removeItem(key);}catch{}}
 async function check(e:React.FormEvent){
  e.preventDefault();const address=wallet.trim();if(!valid(address)){setErr(t('Enter a valid public address.','Introduce una dirección pública válida.'));return;}
  setBusy(true);setFinished(false);setErr('');setProofs(p=>{if(!targetKey)return {};const next={...p};delete next[targetKey];return next;});
  if(remember)try{localStorage.setItem(key,address);}catch{setErr(t('This browser could not remember the address.','El navegador no pudo guardar la dirección.'));}
  const controller=new AbortController();call.current=controller;
  let failed=false;
  for(const slug of targetKey?[targetKey]:supported.slice(0,4)){
   try{
    const r=await fetch('/api/lammb-mint-wallet',{method:'POST',cache:'no-store',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify({slug,wallet:address}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(27000)])});
    if(controller.signal.aborted)return;
    if(r.status===429){failed=true;break;}
    if(!r.ok){failed=true;continue;}
    const data=await r.json() as WalletCheck|HolderCheck;
    if(controller.signal.aborted)return;
    if(Number.isSafeInteger(data.block)&&Number.isSafeInteger(data.timestamp)){setNow(Date.now());setProofs(p=>({...p,[slug]:data}));}
    else failed=true;
   }catch{if(controller.signal.aborted)return;failed=true;}
  }
  if(!controller.signal.aborted){if(failed)setErr(t('Some checks could not be verified. Try again in a minute.','No se pudieron verificar todas las consultas. Inténtalo en un minuto.'));setBusy(false);setFinished(true);}
 }
 return <>
  <section id="mint-highlights" aria-labelledby="radar-feed-title" className="radar-feed">
   <LammbMintWarmup/>
   {sessionState==='ready'&&session.authenticated&&session.provider==='firebase'&&session.emailVerified&&
    !session.suspended&&session.controlRole==='owner'&&<RadarTestnetScheduling es={es}/>}
   <div className="radar-toolbar">
    <div className="md-section-title radar-toolbar-heading">
     <h2 id="radar-feed-title">{t('Mint highlights','Acuñaciones destacadas')}</h2>
     <button type="button" className="button button-outline radar-personal" aria-pressed={personal}
      onClick={()=>{setPersonal(!personal);setLane('all');setLimit(pageSize);}}>{t('For you','Para ti')}</button>
    </div>
    {personal&&<div className="radar-personal-note">
     <p>{t('Follows, saved mints, and verified public wallet matches.','Proyectos seguidos, acuñaciones guardadas y cupos públicos comprobados.')}</p>
     {sessionState==='ready'&&!session.authenticated&&<a href={signInHref(es?'/es/mint-radar':'/mint-radar')}>{t('Sign in to follow projects','Inicia sesión para seguir proyectos')}</a>}
    </div>}
    {followError&&<p className="radar-personal-note" role="status">{t('Follows could not be updated. Reload to try again.','No se pudieron actualizar los proyectos seguidos. Recarga para volver a intentarlo.')}</p>}
    <div className="radar-views" role="group" aria-label={t('Radar view','Vista del radar')}>
     {lanes.map(view=><button key={view} type="button" aria-pressed={lane===view} onClick={()=>{setLane(view);setLimit(pageSize);}}>
      {view==='saved'&&<Bookmark size={13} aria-hidden="true"/>}{viewNames[view]}</button>)}
    </div>
    <div className="radar-search-tools">
     <div className="radar-search"><Search size={17} aria-hidden="true"/><label className="sr-only" htmlFor="radar-search">{t('Search mints','Buscar acuñaciones')}</label>
      <input id="radar-search" ref={searchRef} type="search" maxLength={90} placeholder={t('Search mints','Buscar acuñaciones')} value={query} onChange={e=>{setQuery(e.target.value);setLimit(pageSize);}}/>
      {query&&<button type="button" className="radar-clear" aria-label={t('Clear search','Borrar búsqueda')} onClick={()=>{setQuery('');setLimit(pageSize);searchRef.current?.focus();}}><X size={16} aria-hidden="true"/></button>}
     </div>
     <details className="radar-filter-panel">
      <summary><SlidersHorizontal size={15} aria-hidden="true"/>{t('Filters','Filtros')}{filter!=='all'&&<span className="radar-filter-dot" aria-hidden="true"/>}<ChevronDown size={14} aria-hidden="true"/></summary>
      <div className="md-filter" role="group" aria-label={t('Filter mints','Filtrar acuñaciones')}>{feedFilters.filter(f=>f!=='upcoming').map(f=><button key={f} type="button" aria-pressed={filter===f} onClick={()=>{setFilter(f);setLimit(pageSize);}}>{f==='all'?t('Any access','Cualquier acceso'):filters[f]}</button>)}</div>
     </details>
    </div>
   </div>
   <RadarIntelligence key={personal?'personal':'all'} intel={intel} error={intelError} es={es}
    scope={!personal?{kind:'all'}:sessionState==='loading'?{kind:'loading'}:
     sessionState==='error'||session.suspended||account&&followError&&followList?.account!==account?{kind:'unavailable'}:
     !account?{kind:'guest'}:followList?.account!==account?{kind:'loading'}:{kind:'followed',ids:followed}}/>
   <div className="radar-result-bar">
    <p className="radar-status" role="status">{following?t('Showing '+visible.size+' of '+shown.length,'Mostrando '+visible.size+' de '+shown.length):shown.length+' '+t(shown.length===1?'result':'results',shown.length===1?'resultado':'resultados')}{filter!=='all'?' · '+filters[filter]:''}</p>
    <div className="ut-status-row">
     {(delayed||scanBehind)?<UtilityStatus tone="limited">{delayed?t('Scan delayed','Consulta demorada'):t('Scan catching up','Consulta en recuperación')}</UtilityStatus>:
       incomplete?<UtilityStatus tone="limited">{t('Marketplace coverage may be incomplete','La cobertura del mercado puede estar incompleta')}</UtilityStatus>:null}
     {chainCheckedAt!==null&&<span className="radar-status">{t('Last discovery snapshot','Última lectura de hallazgos')} · <UtilityTime at={chainCheckedAt} language={es?'es':'en'}/></span>}
    </div>
   </div>
   {savedUpcoming.length>0&&<div className="radar-quick-actions"><button type="button" onClick={()=>downloadReminder(savedUpcoming)}>{t('Export upcoming saved mints (.ics)','Exportar próximas acuñaciones guardadas (.ics)')}</button></div>}
   {!shown.length&&<div className="md-card radar-empty"><p>{emptyMessage}</p>{filter==='wallet'?<MintWalletShortcut es={es}/>:query||filter!=='all'?<button className="button button-outline" type="button" onClick={()=>{setFilter('all');setQuery('');setLimit(pageSize);searchRef.current?.focus();}}>{t('Clear search and filters','Borrar búsqueda y filtros')}</button>:lane!=='all'&&<button className="button button-outline" type="button" onClick={()=>{setLane('all');setLimit(pageSize);searchRef.current?.focus();}}>{t('See all results','Ver todos los resultados')}</button>}</div>}
   <div className="radar-list">{groups.map(group=>{
    const cards=grouped[group].filter(x=>visible.has(x.id));
    if(!cards.length)return null;
    return <section className="radar-group" key={group}>
     <h3>{groupLabels[group]}</h3>
     {cards.map(x=>{
    const proof=x.walletKey?fresh(proofs[x.walletKey]):undefined;
    const status=radarDisplayStatus(x,now);
    const match=!x.conflict&&status==='observed'&&x.kinds.includes('public')&&!!x.walletKey&&room.includes(x.walletKey);
    const target=x.conflict?null:status==='observed'?x.ends:status==='announced'||status==='upcoming'?x.at:null;
    const closing = status === 'observed';
    const showTimer = target !== null && target > now && (!closing || target - now <= 86_400_000);
    const timerLabel = closing ? t('Ends in', 'Termina en') : t('Starts in', 'Empieza en');
    const chainPrimary=x.onChain&&x.checked===x.onChain.timestamp*1000;
    const phase=status==='stale'?undefined:x.kinds.find(y=>phaseLabel[y]);
    const added=group==='discovered';
    const price=added?t('Schedule unverified','Horario sin verificar'):
     status==='stale'?t('Details need a fresh check','Falta una consulta reciente'):x.free?(status==='announced'?t('Announced free + gas','Anunciada gratis + gas'):t('Free + gas','Gratis + gas')):
     x.price!==null?x.price+' ETH':t('Price unconfirmed','Precio sin confirmar');
    const saved=savedMints.includes(saveKey(x));
    const enrichment=x.contract?evidence.get(x.contract):undefined;
    const artwork=x.artwork??enrichment?.image;
    const metrics=monitoring.get(x.profile?.id??x.id);
    const hasEvidencePanel=Boolean(x.chainIdentityBlock||enrichment||metrics);
    const venue=x.market;
    return <article key={x.id} data-radar-group={group} className={'radar-row md-card'+(match?' radar-match':'')}>
     <div className="radar-row-top"><button id={'mint-row-'+x.id} type="button" aria-expanded={open===x.id} aria-controls={'mint-detail-'+x.id} className="radar-open" onClick={()=>setOpen(open===x.id?null:x.id)}>
      <RadarArtwork key={artwork??'none'} src={artwork}/>
      <span className="radar-name"><strong>{x.name}</strong><small>{phase?phaseLabel[phase]+' · ':''}{price}</small></span>
      <span className="radar-row-status"><small>{match?t('Public cap available','Cupo público disponible'):x.lammb&&x.lammb.endsAt>now?t('LAMMB holder access','Acceso para titulares LAMMB'):added?t('Contract found','Contrato detectado'):group==='active'?t('Open','Abierta'):statuses[status]}</small>{showTimer&&<strong>{timerLabel} {countdown(target)}</strong>}</span>
      <ChevronDown className="radar-row-chevron" size={15} aria-hidden="true"/>
     </button><button type="button" className="radar-bookmark" aria-pressed={saved} aria-label={(saved?t('Remove saved mint','Quitar acuñación guardada'):t('Save this mint','Guardar acuñación'))+' · '+x.name} onClick={()=>toggleMint(x)}><Bookmark size={17} aria-hidden="true"/></button></div>
     {open===x.id&&chainPrimary&&x.onChain&&<dl className="md-facts radar-on-chain-facts">
      <div><dt>{t('Mint price before gas','Precio sin gas')}</dt><dd>{ethPrice(x.onChain.nativePriceWei)} ETH</dd></div>
      <div><dt>{t('Collection remaining','Disponibles en la colección')}</dt><dd>{x.onChain.collectionRemaining.toLocaleString(lang)}</dd></div>
      <div><dt>{t('Public wallet cap','Cupo público por billetera')}</dt><dd>{x.onChain.walletCap}</dd></div>
     </dl>}
     <div hidden={open!==x.id} id={'mint-detail-'+x.id} className="radar-details">
      {x.profile?.claimed&&<p>{t('Creator claim verified by RMT. This is not an endorsement.','RMT verificó la titularidad del proyecto. Esto no implica un respaldo.')}</p>}
      {open===x.id&&hasEvidencePanel&&<RadarCollectionEvidence row={x} evidence={enrichment} metrics={metrics} es={es}/>}
      {!hasEvidencePanel&&x.profile?.officialXProfile&&<p><a href={x.profile.officialXProfile} rel="noreferrer">{t('Project’s reviewed X profile','Perfil de X revisado del proyecto')}</a></p>}
      {open===x.id&&<RadarProjectTimeline es={es} events={(intel?.timeline??[]).filter(e=>e.projectId===(x.profile?.id??x.id))}/>}
      {x.conflict&&<p>{t('The creator gave conflicting times. Confirm timing at the source.','El creador publicó horarios distintos. Confirma el horario en la fuente.')}</p>}
      {!chainPrimary&&x.at!==null&&<p><time dateTime={new Date(x.at).toISOString()}>{date(x.at)}</time>{x.conflict&&x.ends?' / '+date(x.ends):''}</p>}
      {x.note&&<p>{x.note}</p>}
      {x.lammb&&x.lammb.endsAt>now&&<p>{es?x.lammb.termsEs:x.lammb.terms} · <a href={x.lammb.source} rel="noreferrer">{t('Creator terms','Condiciones del creador')}</a></p>}
      {x.chainIdentityBlock&&x.contract&&<p>{t('Collection contract checked on-chain. Supply and wallet eligibility are unverified.','Contrato de la colección comprobado en cadena. Disponibilidad y elegibilidad sin verificar.')} · <a href={'https://robinhoodchain.blockscout.com/address/'+x.contract} rel="noreferrer">{t('View contract','Ver contrato')}</a></p>}
      {x.mintActivity&&<p>{t('Finalized mint events in scanned blocks','Eventos de acuñación finalizados en bloques revisados')}: {x.mintActivity.count.toLocaleString(lang)} · {x.mintActivity.from}–{x.mintActivity.through}</p>}
      {x.chainIdentityBlock&&<p>{t('Identity checked at block','Identidad comprobada en el bloque')} <a href={'https://robinhoodchain.blockscout.com/block/'+x.chainIdentityBlock} rel="noreferrer">{x.chainIdentityBlock}</a> · {t('Contract checks are not a project endorsement.','La comprobación del contrato no supone un respaldo al proyecto.')}</p>}
      {x.discoveryBlock&&<p>{x.chainIdentityBlock?t('Public schedule verified on-chain','Horario público verificado en cadena'):t('Finalized public schedule matched to OpenSea','Horario público finalizado y contrastado con OpenSea')} · <a href={'https://robinhoodchain.blockscout.com/block/'+x.discoveryBlock} rel="noreferrer">{t('Block','Bloque')} {x.discoveryBlock}</a></p>}
      {x.announcementWindow&&<p>{t('Conflicting announced dates','Fechas anunciadas en conflicto')} · {date(x.announcementWindow[0])} / {date(x.announcementWindow[1])}</p>}
      {x.onChain&&<p>{t('Public terms verified on-chain','Condiciones públicas verificadas en cadena')} · <a href={'https://robinhoodchain.blockscout.com/block/'+x.onChain.block} rel="noreferrer">{t('Block','Bloque')} {x.onChain.block}</a>{!chainPrimary?' · '+ethPrice(x.onChain.nativePriceWei)+' ETH':''}{' · '}{t('Ends','Termina')} {date(x.onChain.close*1000)}</p>}
      {!chainPrimary&&!x.chainIdentityBlock&&x.checked!==null&&<p>{t('Last marketplace check','Última consulta del mercado')} · {date(x.checked)}{x.remaining!==null?' · '+x.remaining+' '+t('remaining at check','disponibles al consultar'):''}</p>}
      {proof&&<p>{'holdings' in proof?t('Original Suited Apes held: ','Suited Apes originales: ')+proof.holdings+' · '+t('Snapshot eligibility not verified','Elegibilidad del registro sin verificar'):match?t('Remaining under public cap: ','Cupo público restante: ')+proof.publicRemaining:t('No public cap availability verified','No se verificó cupo público disponible')} · <a href={'https://robinhoodchain.blockscout.com/block/'+proof.block} rel="noreferrer">{t('Block','Bloque')} {proof.block}</a></p>}
      {x.phases.some(p=>['gtd','allowlist','fcfs'].includes(p.kind))&&<p>{t('Phase terms are listed below. A GTD, WL or FCFS phase does not establish this wallet’s eligibility.','Consulta las fases abajo. Una fase GTD, WL o FCFS no confirma la elegibilidad de esta billetera.')}</p>}
      {!!x.phases.length&&<ul className="md-phases">{x.phases.map(p=><li key={p.id}><span>{phaseLabel[p.kind]} · {date(p.start)} – {date(p.end)}</span><strong>{priceEth(p)===null?'—':priceEth(p)+' ETH'}</strong></li>)}</ul>}
      <div className="md-links">{!hasEvidencePanel&&venue&&<a href={venue} rel="noreferrer">{t('View on OpenSea','Ver en OpenSea')} <ArrowUpRight size={13}/></a>}{x.source&&<a href={x.source} rel="noreferrer">{(x.calendarEvent?t('Published calendar event','Evento publicado en el calendario'):t('Creator announcement','Anuncio del creador'))} <ArrowUpRight size={13}/></a>}{x.profile&&<a href={(es?'/es':'')+'/projects/'+x.profile.slug}>{t('RMT project','Proyecto en RMT')} <ArrowUpRight size={13}/></a>}</div>
     </div>
     {open===x.id&&<div className="radar-quick-actions">
      {x.profile?.id&&account&&<button type="button" disabled={followBusy||followList?.account!==account} aria-pressed={followed.has(x.profile.id)} onClick={()=>void toggleFollow(x.profile!.id!)}>{followed.has(x.profile.id)?t('Unfollow project','Dejar de seguir'):t('Follow project','Seguir proyecto')}</button>}
      {x.profile?.id&&<button type="button" disabled={!library.canSave} aria-pressed={library.saved.includes(x.profile.id)} onClick={()=>void library.toggle(x.profile!.id!).then(r=>{if(r)setLibraryMessage(r.removed?t('Removed from My Library','Quitado de Mi biblioteca'):t('Saved to My Library','Guardado en Mi biblioteca'));}).catch(()=>setLibraryMessage(t('Could not update My Library.','No se pudo actualizar Mi biblioteca.')))}><LibraryBig size={14} aria-hidden="true"/>{library.saved.includes(x.profile.id)?t('Remove project from My Library','Quitar proyecto de Mi biblioteca'):t('Save project to My Library','Guardar proyecto en Mi biblioteca')}</button>}
      {nextRadarOpening(x,now)!==null&&<button type="button" onClick={()=>downloadReminder([x])}>{t('Calendar reminder (.ics)','Recordatorio de calendario (.ics)')}</button>}
      {x.walletKey&&<button type="button" onClick={()=>openWallet(x.walletKey!)}><Wallet size={14} aria-hidden="true"/>{x.walletKey===x.id&&x.onChain?t('Check public cap','Consultar cupo público'):t('Check wallet','Consultar billetera')}</button>}
     </div>}
    </article>;
     })}</section>;
   })}</div>
   {following&&<div className="radar-more"><button type="button" className="button button-outline" onClick={()=>{moreFocus.current='mint-row-'+following.id;setLimit(limit+pageSize);}}>{t('Show more results','Mostrar más resultados')}<ChevronDown size={15} aria-hidden="true"/></button></div>}
   <p role="status" className="sr-only">{libraryMessage}</p>
  </section>
  <details className="md-wallet radar-wallet" id="mint-wallet" ref={walletPanel}><summary><Wallet size={16}/><strong>{t('Check a wallet','Consultar una billetera')}</strong><ChevronDown size={15}/></summary>
   <div className="md-wallet-body">
    <p>{t('Checks supported public caps and current holder balances. It does not verify private allowlists or guarantee a mint.','Consulta cupos públicos compatibles y saldos actuales. No verifica listas privadas ni garantiza una acuñación.')}</p>
    <form onSubmit={check} className="radar-wallet-form"><label>{t('Public Robinhood Chain address','Dirección pública en Robinhood Chain')}<input ref={walletInput} value={wallet} onChange={e=>edit(e.target.value)} maxLength={42} required autoComplete="off" spellCheck={false} placeholder="0x…"/></label><label>{t('Mint to check','Acuñación a consultar')}<select value={targetKey} onChange={e=>{call.current?.abort();setBusy(false);setFinished(false);setErr('');setSelected(e.target.value);}}><option value="">{t('All supported mints','Todas las compatibles')}</option>{targets.map(k=><option key={k} value={k}>{label(k)}</option>)}</select></label><button className="button button-lime" disabled={busy||(targetKey===''&&!supported.length)}>{busy?t('Checking…','Consultando…'):t('Check supported mints','Consultar acuñaciones')}</button></form>
    <label className="radar-remember"><input type="checkbox" checked={remember} onChange={e=>{setRemember(e.target.checked);if(!e.target.checked)try{localStorage.removeItem(key);}catch{}}}/> {t('Remember on this device when I check','Recordar en este dispositivo al consultar')}</label>
    <p className="md-wallet-small">{t('No wallet connection or signature. The public address is sent to a Robinhood Chain RPC and isn’t saved by RMT.','Sin conexión ni firma. La dirección pública se envía a un nodo RPC y RMT no la guarda.')}</p>
    <div role="status">{err&&<p className="md-wallet-error">{err}</p>}{finished&&targetKey&&fresh(proofs[targetKey])&&<p><strong>{label(targetKey)}</strong> · {'holdings' in fresh(proofs[targetKey])!?(fresh(proofs[targetKey]) as HolderCheck).holdings+' · '+t('Current holdings only. Snapshot eligibility not verified.','Solo saldo actual. Elegibilidad sin verificar.'):room.includes(targetKey)?t('Remaining under public cap: ','Cupo público restante: ')+(fresh(proofs[targetKey]) as WalletCheck).publicRemaining:t('No available public cap verified.','No se verificó cupo público disponible.')}</p>}{finished&&!targetKey&&<p>{t('Public-cap matches','Cupos públicos disponibles')} · {room.length} {room.length>0&&<button className="button button-outline" type="button" onClick={()=>{setFilter('wallet');setLane('all');setQuery('');setLimit(pageSize);document.getElementById('mint-highlights')?.scrollIntoView();}}>{t('View matches','Ver coincidencias')}</button>}</p>}{!supported.length&&<p>{t('No supported checks in this feed yet.','Todavía no hay consultas compatibles en este radar.')}</p>}</div>
   </div>
  </details>
  {(finder||incomplete)&&<details className="md-disclosure radar-source-panel"><summary><strong>{t('Sources and scan status','Fuentes y estado de la consulta')}</strong><ChevronDown size={15} aria-hidden="true"/></summary>
   <div className="md-disclosure-body">
    <p>{t('A detected contract is not a confirmed mint. Check the source for terms before taking action.','Detectar un contrato no confirma la acuñación. Consulta la fuente para verificar las condiciones.')}</p>
    {incomplete&&<p className="radar-status">{t('Marketplace coverage may be incomplete.','La cobertura del mercado puede estar incompleta.')}</p>}
    {chainCheckedAt!==null&&<p className="radar-status">{t('Last discovery snapshot','Última lectura de hallazgos')} · {date(chainCheckedAt)}{delayed?' · '+t('Refresh delayed','Actualización demorada'):''}</p>}
    {coverage.length>0&&<ul className="radar-lane-health">{coverage.map(c=><li key={c.id}>
     <strong>{coverageLabels[c.id]}</strong>
     <span>{c.state==='unavailable'?t('Latest check unavailable','Última consulta no disponible'):c.remaining===0?t('Caught up to the observed head','Al día con el último bloque observado'):
      c.remaining!==null?c.remaining.toLocaleString(lang)+' '+t('blocks remaining at check','bloques pendientes al consultar'):t('Remaining coverage unknown','Cobertura pendiente desconocida')}
      {c.at!==null?' · '+date(c.at):''}</span>
    </li>)}</ul>}
    {health?.finalizedScan&&<p className="radar-status">{t('Finalized mint scan through block','Consulta finalizada hasta el bloque')} {health.finalizedScan.through.toLocaleString(lang)} · {date(health.finalizedScan.at)}{scanBehind?' · '+t('Catching up','En proceso de actualización'):''}</p>}
    {health?.sample&&health.sample.reference>0&&<p className="radar-status">{t('Independent event spot check','Muestra independiente de eventos')} · {health.sample.matched}/{health.sample.reference} · {t('Blocks','Bloques')} {health.sample.from}–{health.sample.through}</p>}
    {finder&&<RadarChainPulse es={es}/>}
   </div>
  </details>}
  <details className="md-disclosure md-builder"><summary><strong>{t('Launching a mint?','¿Preparas una acuñación?')}</strong><ChevronDown size={16}/></summary><div className="md-disclosure-body"><p>{t('Claim an existing RMT listing or submit a new project for review. Verified builders can publish mint invitations.','Reclama una ficha existente o envía un proyecto nuevo para revisión. Los equipos verificados pueden publicar invitaciones.')}</p><div className="md-actions"><a className="button button-outline" href={(es?'/es':'/')+'#discover'}>{t('Find my project','Encontrar mi proyecto')}</a><a className="button button-outline" href={(es?'/es':'/')+'?studio=add#studio'}>{t('Add a project','Añadir un proyecto')}</a></div></div></details>
 </>;
}
