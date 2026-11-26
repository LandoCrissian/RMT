'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight,Bookmark,ChevronDown,Radio,Search,Wallet} from 'lucide-react';
import {nextRadarOpening,radarCalendarIcs} from '../lib/mint-radar-calendar';
import {MintWalletShortcut} from './MintRadarFilters';
import {feedFilters,filterFeed,mergePublicMintRows,type FeedCard,type FeedFilter} from '../lib/mint-radar-feed';
import {genesisHolderCheck,type HolderCheck,type WalletCheck} from '../lib/lammb-mint-wallet';
import {isPublicMintDrop,type MintFinderRow} from '../lib/public-mint-finder';
import type {RadarProfiles} from '../lib/radar-directory';
import {ethPrice} from '../lib/lammb-mint-wallet';
import {priceEth} from '../lib/lammb-mint-radar';
import {useProjectLibrary,type SessionStatus} from './use-project-library';
import type {StudioSession} from './studio-shared';
import {RadarChainPulse} from './RadarChainPulse';
import {LammbMintWarmup} from './LammbMintCountdown';

const guest:StudioSession={authenticated:false,userId:null,displayName:null,isAdmin:false};
const valid=(w:string)=>/^0x[0-9a-f]{40}$/i.test(w)&&!/^0x0{40}$/i.test(w);
const key='rmt-radar-public-wallet-v1', savesKey='rmt-radar-saved-v1';
const ttl=120_000;
export function MintRadarFeed({rows:marketRows,initial,es,incomplete,profiles={},finder=false,terms=null}:{rows:FeedCard[];initial:number;es:boolean;incomplete:boolean;profiles?:RadarProfiles;finder?:boolean;terms?:MintFinderRow[]|null}){
 const t=(en:string,sp:string)=>es?sp:en, lang=es?'es-US':'en-US';
 const [filter,setFilter]=useState<FeedFilter>('all'),[query,setQuery]=useState(''),[open,setOpen]=useState<string|null>(null);
 const [now,setNow]=useState(initial),[local,setLocal]=useState(false),[wallet,setWallet]=useState(''),[remember,setRemember]=useState(false);
 const [busy,setBusy]=useState(false),[finished,setFinished]=useState(false),[err,setErr]=useState(''),[libraryMessage,setLibraryMessage]=useState('');
 const [proofs,setProofs]=useState<Record<string,WalletCheck|HolderCheck>>({});
 const [session,setSession]=useState(guest),[sessionState,setSessionState]=useState<SessionStatus>('loading'),[sessionRev,setSessionRev]=useState(0);
 const [savedMints,setSavedMints]=useState<string[]>([]),[lane,setLane]=useState<'all'|'calendar'|'active'|'saved'>('all');
 const [health,setHealth]=useState<{finalizedScan:{at:number;through:number;remaining:number|null}|null;sample:{at:number;reference:number;matched:number;from:number;through:number}|null}|null>(null);
 const [chainCheckedAt,setChainCheckedAt]=useState<number|null>(null);
 const [observations,setObservations]=useState(terms),[selected,setSelected]=useState('');
 const walletPanel=useRef<HTMLDetailsElement>(null),walletInput=useRef<HTMLInputElement>(null);
 const rows=useMemo(()=>mergePublicMintRows(marketRows,finder?observations:null,now,profiles),[marketRows,finder,observations,now,profiles]);
 const hasProfiles=rows.some(x=>x.profile?.id);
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
 useEffect(()=>{if(!hasProfiles){setSessionState('ready');return;}
  const ctrl=new AbortController();setSessionState('loading');
  fetch('/api/session',{cache:'no-store',signal:ctrl.signal}).then(async r=>{
   if(!r.ok)throw Error();const data=await r.json() as StudioSession;
   if(!ctrl.signal.aborted){setSession(data);setSessionState('ready');}
  }).catch(()=>{if(!ctrl.signal.aborted)setSessionState('error');});
  return()=>ctrl.abort();
 },[hasProfiles,sessionRev]);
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
 const shown=filterFeed(rows,query,filter,room,now).filter(row=>lane==='all'||
  (lane==='calendar'&&nextRadarOpening(row,now)!==null)||
  (lane==='active'&&row.status==='observed'&&row.ends!==null&&row.ends>now&&row.checked!==null&&now-row.checked<=7_200_000)||
  (lane==='saved'&&savedMints.includes(saveKey(row))));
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
   <div className="md-section-title"><h2 id="radar-feed-title">{t('Mint highlights','Acuñaciones destacadas')}</h2><span>Robinhood Chain</span></div>
   {finder&&<RadarChainPulse es={es}/>}
   <label className="radar-search"><Search size={17} aria-hidden="true"/><span className="sr-only">{t('Search mints','Buscar acuñaciones')}</span><input type="search" maxLength={90} placeholder={t('Search mints','Buscar acuñaciones')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className="md-filter" role="group" aria-label={t('Filter mints','Filtrar acuñaciones')}>{feedFilters.map(f=><button key={f} type="button" aria-pressed={filter===f} onClick={()=>setFilter(f)}>{filters[f]}</button>)}</div>
   <div className="md-filter" role="group" aria-label={t('Radar view','Vista del radar')}>
    {(['all','calendar','active','saved'] as const).map((view,i)=><button key={view} type="button" aria-pressed={lane===view} onClick={()=>{setLane(view);setFilter('all');}}>
     {[t('All discoveries','Todos los hallazgos'),t('Calendar','Calendario'),t('Live mints','Acuñaciones abiertas'),t('Saved on this device','Guardadas en este dispositivo')][i]}</button>)}
   </div>
   {chainCheckedAt!==null&&<p className="radar-status">{t('Last discovery snapshot','Última lectura de hallazgos')} · {date(chainCheckedAt)}{now-chainCheckedAt>=25*60_000?' · '+t('Refresh delayed','Actualización demorada'):''}</p>}
   {health?.finalizedScan&&<p className="radar-status">{t('Finalized mint scan through block','Consulta finalizada hasta el bloque')} {health.finalizedScan.through.toLocaleString(lang)} · {date(health.finalizedScan.at)}{health.finalizedScan.remaining!==null&&health.finalizedScan.remaining>0?' · '+t('Catching up','En proceso de actualización'):''}</p>}
   {health?.sample&&health.sample.reference>0&&<p className="radar-status">{t('Independent event spot check','Muestra independiente de eventos')} · {health.sample.matched}/{health.sample.reference} · {t('Blocks','Bloques')} {health.sample.from}–{health.sample.through}</p>}
   {lane==='saved'&&rows.some(x=>savedMints.includes(saveKey(x))&&nextRadarOpening(x,now)!==null)&&<div className="radar-quick-actions"><button type="button" onClick={()=>downloadReminder(rows.filter(x=>savedMints.includes(saveKey(x))))}>{t('Export upcoming saved mints (.ics)','Exportar próximas acuñaciones guardadas (.ics)')}</button></div>}
   <p className="radar-status" role="status">{shown.length} {t(shown.length===1?'mint':'mints',shown.length===1?'acuñación':'acuñaciones')}</p>
   {!shown.length&&<div className="md-card radar-empty"><p>{filter==='lammb'?t('No confirmed LAMMB holder allocation is published.','No se ha publicado una asignación confirmada para titulares de LAMMB.'):filter==='wallet'?t('No fresh public-cap matches. Check a wallet below.','No hay cupos públicos verificados. Consulta una billetera abajo.'):t('No mints match these filters.','Ninguna acuñación coincide con los filtros.')}</p>{filter==='wallet'&&<MintWalletShortcut es={es}/>}</div>}
   <div className="radar-list">{shown.map(x=>{
    const proof=x.walletKey?fresh(proofs[x.walletKey]):undefined, match=!!x.walletKey&&room.includes(x.walletKey);
    const status=x.checked&&now-x.checked>7_200_000?'stale':x.status==='observed'&&x.ends&&x.ends<=now?'unconfirmed':x.status==='upcoming'&&x.at&&x.at<=now?'unconfirmed':x.status;
    const target=x.conflict?null:status==='observed'?x.ends:status==='announced'||status==='upcoming'?x.at:null;
    const closing = status === 'observed';
    const showTimer = target !== null && target > now && (!closing || target - now <= 86_400_000);
    const timerLabel = closing ? t('Ends in', 'Termina en') : t('Starts in', 'Empieza en');
    const chainPrimary=x.onChain&&x.checked===x.onChain.timestamp*1000;
    const phase=x.kinds.find(y=>phaseLabel[y]);
    return <article key={x.id} className={'radar-row md-card'+(match?' radar-match':'')}>
     <div className="radar-row-top"><button type="button" aria-expanded={open===x.id} aria-controls={'mint-detail-'+x.id} className="radar-open" onClick={()=>setOpen(open===x.id?null:x.id)}>
      <span className="md-art">{x.artwork?<img src={x.artwork} alt="" width="42" height="42" loading="lazy"/>:<Radio size={18} aria-hidden="true"/>}</span>
      <span className="radar-name"><strong>{x.name}</strong><small>{phase?phaseLabel[phase]+' · ':''}{chainPrimary?t('On-chain public terms','Condiciones públicas en cadena'):x.chainIdentityBlock&&!x.discoveryBlock?t('Mint schedule unverified','Horario sin verificar'):x.free?t('Free + gas','Gratis + gas'):x.price!==null?x.price+' ETH':t('Price unconfirmed','Precio sin confirmar')}</small></span>
      <span className="radar-row-status"><small>{match?t('Public cap available','Cupo público disponible'):x.lammb&&x.lammb.endsAt>now?t('LAMMB holder access','Acceso para titulares LAMMB'):chainPrimary&&status==='observed'?t('Minting now','Acuñación abierta'):x.chainIdentityBlock&&status==='unconfirmed'?t('Contract found','Contrato detectado'):statuses[status]}</small>{showTimer&&<strong>{timerLabel} {countdown(target)}</strong>}</span>
      <ChevronDown size={15} aria-hidden="true"/>
     </button>{x.profile?.id&&<button type="button" className="radar-bookmark" disabled={!library.canSave} aria-pressed={library.saved.includes(x.profile.id)} aria-label={t('Save or remove in My Library','Guardar o quitar de Mi biblioteca')+' · '+x.name} onClick={()=>void library.toggle(x.profile!.id!).then(r=>{if(r)setLibraryMessage(r.removed?t('Removed from My Library','Quitado de Mi biblioteca'):t('Saved to My Library','Guardado en Mi biblioteca'));}).catch(()=>setLibraryMessage(t('Could not update My Library.','No se pudo actualizar Mi biblioteca.')))}><Bookmark size={17}/></button>}</div>
     {chainPrimary&&x.onChain&&<dl className="md-facts radar-on-chain-facts">
      <div><dt>{t('Mint price before gas','Precio sin gas')}</dt><dd>{ethPrice(x.onChain.nativePriceWei)} ETH</dd></div>
      <div><dt>{t('Collection remaining','Disponibles en la colección')}</dt><dd>{x.onChain.collectionRemaining.toLocaleString(lang)}</dd></div>
      <div><dt>{t('Public wallet cap','Cupo público por billetera')}</dt><dd>{x.onChain.walletCap}</dd></div>
     </dl>}
     <div hidden={open!==x.id} id={'mint-detail-'+x.id} className="radar-details">
      {x.profile?.claimed&&<p>{t('Creator claim verified by RMT. This is not an endorsement.','RMT verificó la titularidad del proyecto. Esto no implica un respaldo.')}</p>}
      {x.profile?.officialXProfile&&<p><a href={x.profile.officialXProfile} target="_blank" rel="noreferrer">{t('Project’s reviewed X profile','Perfil de X revisado del proyecto')}</a></p>}
      {x.conflict&&<p>{t('The creator gave conflicting times. Confirm timing at the source.','El creador publicó horarios distintos. Confirma el horario en la fuente.')}</p>}
      {!chainPrimary&&x.at!==null&&<p><time dateTime={new Date(x.at).toISOString()}>{date(x.at)}</time>{x.conflict&&x.ends?' / '+date(x.ends):''}</p>}
      {x.note&&<p>{x.note}</p>}
      {x.lammb&&x.lammb.endsAt>now&&<p>{es?x.lammb.termsEs:x.lammb.terms} · <a href={x.lammb.source} target="_blank" rel="noreferrer">{t('Creator terms','Condiciones del creador')}</a></p>}
      {x.chainIdentityBlock&&x.contract&&<p>{t('Collection contract checked on-chain. Supply and wallet eligibility are unverified.','Contrato de la colección comprobado en cadena. Disponibilidad y elegibilidad sin verificar.')} · <a href={'https://robinhoodchain.blockscout.com/address/'+x.contract} target="_blank" rel="noreferrer">{t('View contract','Ver contrato')}</a>{!x.market&&' · '+t('Marketplace pending','Mercado pendiente')}</p>}
      {x.mintActivity&&<p>{t('Finalized mint events in scanned blocks','Eventos de acuñación finalizados en bloques revisados')}: {x.mintActivity.count.toLocaleString(lang)} · {x.mintActivity.from}–{x.mintActivity.through}</p>}
      {x.chainIdentityBlock&&<p>{t('Identity checked at block','Identidad comprobada en el bloque')} <a href={'https://robinhoodchain.blockscout.com/block/'+x.chainIdentityBlock} target="_blank" rel="noreferrer">{x.chainIdentityBlock}</a> · {t('Contract checks are not a project endorsement.','La comprobación del contrato no supone un respaldo al proyecto.')}</p>}
      {x.discoveryBlock&&<p>{x.chainIdentityBlock?t('Public schedule verified on-chain','Horario público verificado en cadena'):t('Finalized public schedule matched to OpenSea','Horario público finalizado y contrastado con OpenSea')} · <a href={'https://robinhoodchain.blockscout.com/block/'+x.discoveryBlock} target="_blank" rel="noreferrer">{t('Block','Bloque')} {x.discoveryBlock}</a></p>}
      {x.announcementWindow&&<p>{t('Conflicting announced dates','Fechas anunciadas en conflicto')} · {date(x.announcementWindow[0])} / {date(x.announcementWindow[1])}</p>}
      {x.onChain&&<p>{t('Public terms verified on-chain','Condiciones públicas verificadas en cadena')} · <a href={'https://robinhoodchain.blockscout.com/block/'+x.onChain.block} target="_blank" rel="noreferrer">{t('Block','Bloque')} {x.onChain.block}</a>{!chainPrimary?' · '+ethPrice(x.onChain.nativePriceWei)+' ETH':''}{' · '}{t('Ends','Termina')} {date(x.onChain.close*1000)}</p>}
      {!chainPrimary&&!x.chainIdentityBlock&&x.checked!==null&&<p>{t('Last marketplace check','Última consulta del mercado')} · {date(x.checked)}{x.remaining!==null?' · '+x.remaining+' '+t('remaining at check','disponibles al consultar'):''}</p>}
      {proof&&<p>{'holdings' in proof?t('Original Suited Apes held: ','Suited Apes originales: ')+proof.holdings+' · '+t('Snapshot eligibility not verified','Elegibilidad del registro sin verificar'):match?t('Remaining under public cap: ','Cupo público restante: ')+proof.publicRemaining:t('No public cap availability verified','No se verificó cupo público disponible')} · <a href={'https://robinhoodchain.blockscout.com/block/'+proof.block} target="_blank" rel="noreferrer">{t('Block','Bloque')} {proof.block}</a></p>}
      {x.phases.some(p=>['gtd','allowlist','fcfs'].includes(p.kind))&&<p>{t('Phase terms are listed below. A GTD, WL or FCFS phase does not establish this wallet’s eligibility.','Consulta las fases abajo. Una fase GTD, WL o FCFS no confirma la elegibilidad de esta billetera.')}</p>}
      {!!x.phases.length&&<ul className="md-phases">{x.phases.map(p=><li key={p.id}><span>{phaseLabel[p.kind]} · {date(p.start)} – {date(p.end)}</span><strong>{priceEth(p)===null?'—':priceEth(p)+' ETH'}</strong></li>)}</ul>}
      <div className="md-links">{x.market&&<a href={x.market} target="_blank" rel="noreferrer">{t('View on OpenSea','Ver en OpenSea')} <ArrowUpRight size={13}/></a>}{x.source&&<a href={x.source} target="_blank" rel="noreferrer">{(x.calendarEvent?t('Published calendar event','Evento publicado en el calendario'):t('Creator announcement','Anuncio del creador'))} <ArrowUpRight size={13}/></a>}{x.profile&&<a href={(es?'/es':'')+'/projects/'+x.profile.slug}>{t('RMT project','Proyecto en RMT')} <ArrowUpRight size={13}/></a>}</div>
     </div>
     {(chainPrimary||open===x.id)&&<div className="radar-quick-actions">
      {chainPrimary&&x.market&&open!==x.id&&<a href={x.market} target="_blank" rel="noreferrer">{t('View on OpenSea','Ver en OpenSea')} <ArrowUpRight size={13} aria-hidden="true"/></a>}
      <button type="button" aria-pressed={savedMints.includes(saveKey(x))} onClick={()=>toggleMint(x)}><Bookmark size={14} aria-hidden="true"/>{savedMints.includes(saveKey(x))?t('Remove saved mint','Quitar acuñación guardada'):t('Save this mint','Guardar acuñación')}</button>
      {nextRadarOpening(x,now)!==null&&<button type="button" onClick={()=>downloadReminder([x])}>{t('Calendar reminder (.ics)','Recordatorio de calendario (.ics)')}</button>}
      {x.walletKey&&<button type="button" onClick={()=>openWallet(x.walletKey!)}><Wallet size={14} aria-hidden="true"/>{x.walletKey===x.id&&x.onChain?t('Check public cap','Consultar cupo público'):t('Check wallet','Consultar billetera')}</button>}
     </div>}
    </article>;
   })}</div>
   <p role="status" className="sr-only">{libraryMessage}</p>
  </section>
  <details className="md-wallet radar-wallet" id="mint-wallet" ref={walletPanel}><summary><Wallet size={16}/><strong>{t('Check a wallet','Consultar una billetera')}</strong><ChevronDown size={15}/></summary>
   <div className="md-wallet-body">
    <p>{t('Checks supported public caps and current holder balances. It does not verify private allowlists or guarantee a mint.','Consulta cupos públicos compatibles y saldos actuales. No verifica listas privadas ni garantiza una acuñación.')}</p>
    <form onSubmit={check} className="radar-wallet-form"><label>{t('Public Robinhood Chain address','Dirección pública en Robinhood Chain')}<input ref={walletInput} value={wallet} onChange={e=>edit(e.target.value)} maxLength={42} required autoComplete="off" spellCheck={false} placeholder="0x…"/></label><label>{t('Mint to check','Acuñación a consultar')}<select value={targetKey} onChange={e=>{call.current?.abort();setBusy(false);setFinished(false);setErr('');setSelected(e.target.value);}}><option value="">{t('All supported mints','Todas las compatibles')}</option>{targets.map(k=><option key={k} value={k}>{label(k)}</option>)}</select></label><button className="button button-lime" disabled={busy||(targetKey===''&&!supported.length)}>{busy?t('Checking…','Consultando…'):t('Check supported mints','Consultar acuñaciones')}</button></form>
    <label className="radar-remember"><input type="checkbox" checked={remember} onChange={e=>{setRemember(e.target.checked);if(!e.target.checked)try{localStorage.removeItem(key);}catch{}}}/> {t('Remember on this device when I check','Recordar en este dispositivo al consultar')}</label>
    <p className="md-wallet-small">{t('No wallet connection or signature. The public address is sent to a Robinhood Chain RPC and isn’t saved by RMT.','Sin conexión ni firma. La dirección pública se envía a un nodo RPC y RMT no la guarda.')}</p>
    <div role="status">{err&&<p className="md-wallet-error">{err}</p>}{finished&&targetKey&&fresh(proofs[targetKey])&&<p><strong>{label(targetKey)}</strong> · {'holdings' in fresh(proofs[targetKey])!?(fresh(proofs[targetKey]) as HolderCheck).holdings+' · '+t('Current holdings only. Snapshot eligibility not verified.','Solo saldo actual. Elegibilidad sin verificar.'):room.includes(targetKey)?t('Remaining under public cap: ','Cupo público restante: ')+(fresh(proofs[targetKey]) as WalletCheck).publicRemaining:t('No available public cap verified.','No se verificó cupo público disponible.')}</p>}{finished&&!targetKey&&<p>{t('Public-cap matches','Cupos públicos disponibles')} · {room.length} {room.length>0&&<button className="button button-outline" type="button" onClick={()=>{setFilter('wallet');setLane('all');setQuery('');document.getElementById('mint-highlights')?.scrollIntoView();}}>{t('View matches','Ver coincidencias')}</button>}</p>}{!supported.length&&<p>{t('No supported checks in this feed yet.','Todavía no hay consultas compatibles en este radar.')}</p>}</div>
   </div>
  </details>
  {incomplete&&<p className="radar-status">{t('Marketplace coverage may be incomplete.','La cobertura del mercado puede estar incompleta.')}</p>}
  <details className="md-disclosure md-builder"><summary><strong>{t('Launching a mint?','¿Preparas una acuñación?')}</strong><ChevronDown size={16}/></summary><div className="md-disclosure-body"><p>{t('Claim an existing RMT listing or submit a new project for review. Verified builders can publish mint invitations.','Reclama una ficha existente o envía un proyecto nuevo para revisión. Los equipos verificados pueden publicar invitaciones.')}</p><div className="md-actions"><a className="button button-outline" href={(es?'/es':'/')+'#discover'}>{t('Find my project','Encontrar mi proyecto')}</a><a className="button button-outline" href={(es?'/es':'/')+'?studio=add#studio'}>{t('Add a project','Añadir un proyecto')}</a></div></div></details>
 </>;
}
