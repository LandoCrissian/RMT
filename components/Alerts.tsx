import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Bell,BellRing,Check,ChevronLeft,ChevronRight,ExternalLink,Plus,RefreshCw,Search,Settings2,Activity} from 'lucide-react';
import {configure,advance,loadLedger,verified,type Input,type Ledger,type Target,type Kind,type Notice} from '../lib/tracking';
import {imageFor,pinned,safeArt,newCollections} from '../lib/nft-discovery';
import {formatFloorEth,validFloorQuote} from '../lib/directory-floor-label';
import {fresh} from '../lib/discovery-pulse';
import {Pages} from './ExplorePages';
import {stamp} from './Pulse';
import './alerts.css';

const storage='rmt.alerts.4663.v1';
const scan='https://robinhoodchain.blockscout.com/';
const clip=(v:string)=>v.slice(0,8)+'…'+v.slice(-6);
const labels={mint:['Mint activity','Acuñaciones'],transfer:['Transfers','Transferencias'],game:['Games added','Nuevos juegos'],profile:['Profile changes','Cambios de perfil'],post:['Creator updates','Novedades del creador'],floor:['Floor drop','Bajada del mínimo']};
function read(){return loadLedger(localStorage.getItem(storage))}
export function useTracking(input:Input){
 const [failed,error]=useState(false);
 const [data,set]=useState<Ledger>(()=>{try{return read()}catch{return {rules:[],inbox:[]}}});
 const {live,window:w,at,quotes}=input;
 function commit(next:(prev:Ledger)=>Ledger){
  try{
   const previous=read(),updated=next(previous);
   if(JSON.stringify(previous)!==JSON.stringify(updated))localStorage.setItem(storage,JSON.stringify(updated));
   set(updated);error(false);return true;
  }catch{error(true);return false}
 }
 useEffect(()=>{
  function sync(e:StorageEvent){if(e.key===storage||e.key===null)try{set(read());error(false)}catch{error(true)}}
  window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync)
 },[]);
 useEffect(()=>{if(!document.hidden)commit(l=>advance(l,{...input,now:Date.now()}))},[live.catalog,live.activity,at,quotes,w]);
 const mark=(key?:string)=>commit(l=>({...l,inbox:l.inbox.map(n=>!key||key===n.key?{...n,read:true}:n)}));
 const stop=(id:string)=>commit(l=>({...l,rules:l.rules.filter(r=>r.id!==id)}));
 const save=({id,name,address,art,directory}:Target,kinds:Kind[],drop:number)=>commit(l=>configure(advance(l,input),{id,name,address,art,directory},kinds,drop,{...input,now:Date.now()}));
 return {...data,failed,mark,stop,save,input,unread:data.inbox.filter(n=>!n.read).length};
}
type Tracking=ReturnType<typeof useTracking>;
export function AlertKey({es,count,open}:{es:boolean;count:number;open:()=>void}){
 const root=document.getElementById('alert-key');
 return root?createPortal(<button onClick={open} title={es?'Alertas':'Alerts'} aria-label={(es?'Alertas':'Alerts')+(count?' · '+count:'')}>{count?<BellRing size={19}/>:<Bell size={19}/>} {!!count&&<b aria-live="polite">{count}</b>}</button>,root):null;
}
type Props={es:boolean;tracker:Tracking;picks:ReturnType<typeof newCollections>;saved:string[];initial:string;open:(id:string)=>void;back:()=>void;refresh:()=>void;busy:boolean};
function art(p:Target){
 const src=safeArt(p.art);
 return <span className="al-art">{src?<img src={src} alt="" referrerPolicy="no-referrer" onError={e=>e.currentTarget.style.display='none'}/>:<Activity size={20}/>}</span>
}
export function Alerts({es,tracker,picks,saved,initial,open,back,refresh,busy}:Props){
 const t=(a:string,b:string)=>es?b:a;
 const {rules,inbox,input,unread}=tracker;
 const {live,now,window:w,quotes}=input;
 const good=verified(w,now);
 const directory:Target[]=[...(live.catalog||[]).map(p=>({id:p.id,name:p.name,art:imageFor(p),address:pinned.get(p.id)?.contract,directory:true})),...picks.map(p=>({id:p.projectId,name:p.name,art:p.image,address:p.contract,directory:false}))];
 const [active,toggle]=useState(false);
 const activeTargets:Target[]=good?w.rows.map(r=>directory.find(p=>p.address===r.contract)||{id:'chain-4663-'+r.contract.slice(2),name:clip(r.contract),address:r.contract,directory:false}):[];
 const targets=[...directory,...activeTargets.filter(t=>!directory.some(p=>p.id===t.id))];
 const [frozen,hold]=useState<Target>();
 const [tab,go]=useState(unread?'inbox':rules.length?'following':'add'),[query,search]=useState('');
 const [editing,edit]=useState(initial),[message,say]=useState('');
 const [only,filter]=useState(false);
 const stampNow=good?t('Finalized through ','Finalizado hasta ')+w.through+' · '+stamp(w.at):busy?t('Checking finalized blocks…','Consultando bloques…'):t('Recent NFT activity unavailable','Actividad NFT no disponible');
 const waitingForFloor=rules.filter(r=>r.kinds.includes('floor')&&(!validFloorQuote(quotes[r.id],now)||!fresh(quotes[r.id]?.observedAt,now))).length;
 const coverage=<>{!good&&rules.some(r=>r.kinds.some(k=>k==='mint'||k==='transfer'))&&<small className="px-warn">{stampNow}</small>}
 {!!waitingForFloor&&<small className="px-warn">{t('Waiting for fresh floor quotes','Esperando precios vigentes')} · {waitingForFloor}</small>}
 {!live.activity&&rules.some(r=>r.kinds.includes('post'))&&<small className="px-warn">{t('Creator feed unavailable','Novedades no disponibles')}</small>}</>;
 const subject=targets.find(p=>p.id===editing)||rules.find(p=>p.id===editing)||(frozen?.id===editing?frozen:undefined);
 const q=query.trim().toLowerCase();
 const order=(p:Target)=>Number(saved.includes(p.id)||saved.includes(p.address||''));
 const available=(active?activeTargets:q.startsWith('0x')?targets:directory).filter(p=>!rules.some(r=>r.id===p.id)&&(!q||p.name.toLowerCase().includes(q)||p.address===q)).sort((a,b)=>active?0:order(b)-order(a));
 const results=only?inbox.filter(n=>!n.read):inbox;
 function select(view:string){go(view);edit('');say('');search('')}
 const latest=(p:Target)=>good?w.evidence.find(e=>e.contract===p.address):null;
 function notice(n:Notice){
  const item=directory.find(v=>v.id===n.id);
  const locale=es?'es-US':'en-US';
  return <article key={n.key} className="al-notice" data-new={!n.read}>
   <div><b>{n.name}</b><small>{t('Detected','Detectado')} · {stamp(n.at)}</small></div>
   <strong>{labels[n.kind][Number(es)]}{n.count?' · '+n.count+' tx':''}</strong>
   {n.detail&&<p>{n.detail}</p>}
   {n.before&&n.after&&<p>{formatFloorEth(n.before,locale)} → {formatFloorEth(n.after,locale)} ETH · OpenSea</p>}
   {n.block&&<small>{t('Latest match','Última coincidencia')} · {n.block}</small>}
   {n.block&&n.sourceAt&&<small>{t('Window ends','Fin del intervalo')} · {stamp(n.sourceAt)}</small>}
   {n.sourceAt&&!n.block&&<small>{stamp(n.sourceAt)}</small>}
   <section>
   {n.tx&&<a href={scan+'tx/'+n.tx} rel="noreferrer" target="_blank">Blockscout<ExternalLink size={14}/></a>}
   {item&&<button onClick={()=>open(n.id)}>{t('Project','Proyecto')}<ChevronRight size={14}/></button>}
   {!n.read&&<button onClick={()=>tracker.mark(n.key)}><Check size={15}/>{t('Read','Leída')}</button>}</section></article>
 }
 return <section className="px al">
 <header><button aria-label={t('Back','Volver')} onClick={()=>editing&&!initial?edit(''):back()}><ChevronLeft/></button>
 <h2>{editing?t('Track project','Seguir proyecto'):t('Alerts','Alertas')}</h2>
 <button disabled={busy} onClick={refresh} aria-label={t('Refresh sources','Actualizar fuentes')}><RefreshCw size={18}/></button></header>
 {tracker.failed&&<p role="alert">{t('Unable to read or save alerts. Check browser storage.','No se pueden leer o guardar alertas. Revisa el almacenamiento.')}</p>}
 {subject?<Options key={subject.id} es={es} target={subject} tracker={tracker} close={stopped=>{select('following');say(stopped?t('Tracking stopped. History kept.','Seguimiento detenido. Historial conservado.'):t('Tracking saved on this browser.','Seguimiento guardado en este navegador.'))}}/>:<>
 <div className="ex-switch ex-switch-3">{[['inbox',t('Inbox','Bandeja')+(unread?' · '+unread:'')],['following',t('Tracking','Siguiendo')+' · '+rules.length],['add',t('Add','Añadir')]].map(([k,v])=><button key={k} aria-pressed={tab===k} onClick={()=>select(k)}>{k==='add'&&<Plus size={16}/>}{v}</button>)}</div>
 {message&&<small className="al-success" role="status">{message}</small>}
 {tab==='add'&&<>
 <label className="ex-search"><Search size={17}/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder={t('Project or collection address','Proyecto o dirección de colección')} aria-label={t('Find project','Buscar proyecto')}/></label>
 <div className="al-filter"><button aria-pressed={!active} onClick={()=>toggle(false)}>{t('Projects','Proyectos')}</button><button aria-pressed={active} onClick={()=>toggle(true)}>{t('Active contracts','Contratos activos')}</button></div>
 {active&&<small>{stampNow}</small>}
 {available.length?<Pages es={es} key={String(active)+query} kind="tracking" className="al-list">{available.map(p=><button key={p.id} onClick={()=>{hold(p);edit(p.id)}}>{art(p)}<span><b>{p.name}</b><small>{p.directory?'RMT':t('Unreviewed','Sin revisar')}{active&&good?' · '+w.rows.find(v=>v.contract===p.address)?.transactions+' tx':p.address?' · '+clip(p.address):''}</small></span><Plus size={17}/></button>)}</Pages>:<p>{t('No other matching projects.','No hay más coincidencias.')}</p>}</>}
 {tab==='following'&&<>
 {good&&<small className="al-check">{stampNow}</small>}{coverage}
 {rules.length?<Pages es={es} className="al-list">{rules.map(r=>{
  const p=targets.find(p=>p.id===r.id)||r,last=latest(r);
  return <button key={r.id} onClick={()=>edit(r.id)}>{art(p)}<span><b>{p.name}</b>
   <small>{r.kinds.map(k=>labels[k][Number(es)]).join(' · ')}</small>
   <small>{last?t('Latest activity · block ','Actividad · bloque ')+last.block:r.address&&good?t('No matching activity in this window','Sin coincidencias en este intervalo'):p.directory?t('Directory tracking','Seguimiento del directorio'):t('Awaiting data','Esperando datos')}</small>
   {r.gap&&<small className="px-warn">{t('Coverage gap','Cobertura parcial')}</small>}</span><Settings2 size={18}/></button>})}</Pages>:<button className="ex-lime" onClick={()=>select('add')}>{t('Choose a project','Elige un proyecto')}</button>}
 </>}
 {tab==='inbox'&&<>{coverage}
 {!!inbox.length&&<div className="px-bar"><button aria-pressed={only} onClick={()=>filter(!only)}>{t('Unread only','Solo sin leer')}</button><button disabled={!unread} onClick={()=>tracker.mark()}>{t('Mark all read','Marcar leídas')}</button></div>}
 {results.length?<Pages es={es} key={String(only)} kind="notices" className="al-inbox">{results.map(notice)}</Pages>:
 <div className="px-empty"><Bell size={26}/><h3>{only?t('No unread alerts','Sin alertas pendientes'):t('No alerts yet','Aún no hay alertas')}</h3><p>{rules.length?t('New matches will appear here after your first check.','Las coincidencias nuevas aparecerán tras la primera consulta.'):t('Pick a project and choose what matters to you.','Elige un proyecto y las novedades que te interesan.')}</p>
 <button className="ex-link" onClick={()=>select(rules.length?'following':'add')}>{rules.length?t('View tracking','Ver seguimiento'):t('Add a project','Añadir proyecto')}</button></div>}</>}
 </>}
 <details><summary>{t('How alerts work','Cómo funcionan las alertas')}</summary>
 <p>{t('Only in this browser. RMT checks while the page is visible, about every five minutes. A match means RMT observed a newly finalized block. The transaction may be older. The first available check sets a baseline. Each check covers 4,096 finalized blocks on Robinhood Chain. A transfer is not evidence of a sale. Alerts group matching transactions by type and link the latest. A single transaction can include both types.','Solo en este navegador. RMT consulta cada cinco minutos con la página visible. Se detectan bloques recién finalizados. La transacción puede ser anterior. La primera consulta establece la referencia. Se revisan 4096 bloques finalizados de Robinhood Chain. Una transferencia no prueba una venta. Se agrupan las transacciones por tipo y se enlaza la última. Una transacción puede incluir ambos tipos.')}</p>
 <p>{t('RMT compares directory records and checks the latest 12 community entries. Gaps between checks can miss activity. This browser keeps the last 60 alerts. No push or email.','RMT compara fichas y revisa las 12 entradas comunitarias más recientes. Puede haber lagunas. Este navegador guarda las últimas 60 alertas. Sin notificaciones externas ni correo.')}</p></details></section>
}
function Options({es,target,tracker,close}:{es:boolean;target:Target;tracker:Tracking;close:(stopped:boolean)=>void}){
 const {input,rules}=tracker,existing=rules.find(r=>r.id===target.id);
 const {quotes,window:w,now}=input;
 const t=(a:string,b:string)=>es?b:a;
 const [kinds,set]=useState<Kind[]>(existing?.kinds||[...target.directory?['post','game'] as Kind[]:[],...target.address?['mint'] as Kind[]:[]]);
 const [drop,change]=useState(existing?.drop??5);
 const options:Kind[]=[];
 if(target.address)options.push('mint','transfer');
 if(target.directory)options.push('post','game','profile');
 if(target.directory&&target.address)options.push('floor');
 const good=verified(w,now),latest=good?w.evidence.find(v=>v.contract===target.address):null;
 const q=quotes[target.id];
 return <>
 <section className="al-panel">
 <div>{art(target)}<span><b>{target.name}</b><small>{target.address?(target.name===clip(target.address)?'Robinhood Chain · 4663':clip(target.address)):t('RMT directory','Directorio RMT')}</small></span></div>
 {!target.directory&&target.address&&<a href={scan+'address/'+target.address} target="_blank" rel="noreferrer" className="al-contract"><span>{t('Unreviewed contract','Contrato sin revisar')}<code>{target.address}</code></span><ExternalLink size={15}/></a>}
 {target.address&&(latest?<a href={scan+'tx/'+latest.tx} target="_blank" rel="noreferrer">{t('Latest','Última')} · {labels[latest.kind][Number(es)]} · {latest.block}<ExternalLink size={14}/></a>:<small>{good?t('No match in the last 4,096 blocks.','Sin coincidencias en los últimos 4096 bloques.'):t('Waiting for verified blocks.','Esperando bloques verificados.')}</small>)}
 {existing?.gap&&<small className="px-warn">{t('Gap before block ','Laguna antes del bloque ')}{existing.gap}</small>}
 </section>
 <div className="al-options">{options.map(k=><button key={k} aria-pressed={kinds.includes(k)} onClick={()=>set(prev=>prev.includes(k)?prev.filter(x=>x!==k):[...prev,k])}>{labels[k][Number(es)]}<i>{kinds.includes(k)&&<Check size={14}/>}</i></button>)}</div>
 {kinds.includes('floor')&&<div className="al-floor"><select aria-label={t('Minimum drop','Bajada mínima')} value={drop} onChange={e=>change(Number(e.target.value))}>{[1,5,10,25].map(x=><option key={x} value={x}>≥ {x}%</option>)}</select>
 <small>{validFloorQuote(q,now)&&fresh(q.observedAt,now)?t('Compares consecutive fresh ETH quotes.','Compara precios vigentes consecutivos en ETH.'):t('Waiting for two fresh OpenSea quotes.','Esperando dos precios vigentes de OpenSea.')}</small></div>}
 {kinds.includes('post')&&!input.live.activity&&<small className="px-warn">{t('Creator feed unavailable','Novedades no disponibles')}</small>}
 <small>{t('In this browser while RMT is open. First check sets your baseline.','En este navegador con RMT abierto. La primera consulta fija tu referencia.')}</small>
 <div className="al-actions"><button className="ex-lime" disabled={!kinds.length} onClick={()=>{if(tracker.save(target,kinds,drop))close(false)}}>{existing?t('Save changes','Guardar cambios'):t('Start tracking','Empezar a seguir')}</button>
 {existing&&<button className="ex-link" onClick={()=>{if(tracker.stop(target.id))close(true)}}>{t('Stop tracking','Dejar de seguir')}</button>}</div>
 </>
}
